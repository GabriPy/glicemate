param(
  [string]$RemoteHost = "192.168.1.147",
  [string]$RemoteUser = "radxa",
  [string]$RemoteProjectPath = "/mnt/hdd/services.docker/glicemate.it",
  [string]$RemotePath = "/mnt/hdd/services.docker/glicemate.it/apps/web/dist",
  [string]$Version = "",
  [string]$Commit = "",
  [string]$Password = "",
  [string]$HostKey = "SHA256:h4NxINC/3m9oORdl0tgShx3NmorCss7WBZ9nkLMVGSo",
  [switch]$SkipBuild,
  [switch]$NoRestart,
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"

# Funziona anche lanciato da fuori repo:
#   powershell ... -File .\glicemate\scripts\deploy.ps1
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $repoRoot

# La password non viene salvata: se non passata con -Password viene chiesta
# a runtime. Meglio ancora: configura una chiave SSH e lascia il prompt vuoto.
#
# L'host key e' quella attuale del Radxa. Se cambia, aggiorna -HostKey.

if (-not $Commit) {
  $Commit = (git rev-parse --short HEAD)
}
if (-not $Commit) { throw "Impossibile determinare il commit git" }
$BuildTime = (Get-Date).ToUniversalTime().ToString("o")

if (-not $Version) {
  $packagePath = Join-Path $PSScriptRoot "..\package.json"
  if (Test-Path $packagePath) {
    $Version = (Get-Content $packagePath -Raw | ConvertFrom-Json).version
  }
}
if (-not $Version) { $Version = "0.1.0" }

$target = "$RemoteUser@$RemoteHost"
$plink = (Get-Command plink.exe -ErrorAction SilentlyContinue).Source
$pscp = (Get-Command pscp.exe -ErrorAction SilentlyContinue).Source
$canUsePuTTY = [bool]($plink -and $pscp)

if (-not $Password -and $canUsePuTTY -and -not $DryRun) {
  Write-Host "Password SSH per $target (non verra' salvata):"
  $securePassword = Read-Host -AsSecureString
  $credential = [System.Net.NetworkCredential]::new('', $securePassword)
  $Password = $credential.Password
}

$usePuTTY = [bool]($Password -and $canUsePuTTY)

function Invoke-Remote([string]$RemoteCommand) {
  if ($DryRun) {
    Write-Host "[dry-run] remote: $RemoteCommand"
    return
  }
  if ($usePuTTY) {
    & $plink -ssh -batch -pw $Password -hostkey $HostKey $target $RemoteCommand
  } else {
    & ssh $target $RemoteCommand
  }
  if ($LASTEXITCODE -ne 0) { throw "Comando remoto fallito: $RemoteCommand" }
}

function Copy-WebDist {
  if ($DryRun) {
    Write-Host "[dry-run] pscp/scp .\apps\web\dist\* -> ${target}:$RemotePath/"
    return
  }
  if ($usePuTTY) {
    & $pscp -batch -pw $Password -hostkey $HostKey -r ".\apps\web\dist\*" "${target}:${RemotePath}/"
  } else {
    & scp -r .\apps\web\dist\* "${target}:${RemotePath}/"
  }
  if ($LASTEXITCODE -ne 0) { throw "Trasferimento dist fallito" }
}

if (-not $SkipBuild) {
  Write-Host "Building web (version $Version, commit $Commit)..."
  $env:APP_VERSION = $Version
  $env:GIT_COMMIT = $Commit
  npm run build:web
  if ($LASTEXITCODE -ne 0) { throw "Build web fallita" }
}

if (-not (Test-Path ".\apps\web\dist\index.html")) {
  throw "apps/web/dist/index.html non trovato: build non riuscita"
}

if ($DryRun) {
  Write-Host "Target: ${target}"
  Write-Host "Project: $RemoteProjectPath"
  Write-Host "Dist: $RemotePath"
  $transport = if ($usePuTTY) {
    'plink/pscp'
  } elseif ($canUsePuTTY) {
    'plink/pscp (password prompt)'
  } else {
    'ssh/scp (password prompt)'
  }
  Write-Host "Transport: $transport"
}

Write-Host "Preparing remote directories..."
Invoke-Remote "mkdir -p '$RemotePath'"

Write-Host "Copying dist to ${target}:$RemotePath ..."
Copy-WebDist

if (-not $NoRestart) {
  Write-Host "Updating server source (git pull --ff-only)..."
  Invoke-Remote "cd '$RemoteProjectPath' && git pull --ff-only"
  if (-not $DryRun) {
    $remoteHead = (Invoke-Remote "cd '$RemoteProjectPath' && git rev-parse --short HEAD" | Select-Object -Last 1).Trim()
    if ($remoteHead -ne $Commit) {
      throw "Il server e' a $remoteHead, ma stai deployando $Commit. Fai prima 'git push origin main'."
    }
  }

  Write-Host "Building images with version $Version / $Commit ..."
  Invoke-Remote "cd '$RemoteProjectPath' && GIT_COMMIT='$Commit' APP_VERSION='$Version' BUILD_TIME='$BuildTime' docker compose build"

  Write-Host "Restarting Docker stack (down + up, no rebuild)..."
  Invoke-Remote "cd '$RemoteProjectPath' && docker compose down"
  Invoke-Remote "cd '$RemoteProjectPath' && GIT_COMMIT='$Commit' APP_VERSION='$Version' BUILD_TIME='$BuildTime' docker compose up -d --no-build"

  if (-not $DryRun) {
    Start-Sleep -Seconds 8
    $buildInfo = (
      Invoke-Remote "cd '$RemoteProjectPath' && docker compose exec -T api curl -fsS http://127.0.0.1:3000/health" |
        Select-Object -Last 1
    ).Trim()
    if ($buildInfo -notmatch [regex]::Escape($Commit) -or $buildInfo -notmatch [regex]::Escape($Version)) {
      throw "L'API non espone la versione attesa. Build info: $buildInfo. Controlla i build args di docker compose."
    }
    Write-Host "API build info: $buildInfo"
  }

  Invoke-Remote "cd '$RemoteProjectPath' && docker compose ps"
}

if ($DryRun) {
  Write-Host "Dry run complete: no files were copied and no containers were restarted."
} else {
  Write-Host "Done: web $Commit deployed to $target."
}
