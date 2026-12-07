param(
  [string]$RemoteHost = "192.168.1.147",
  [string]$RemoteUser = "radxa",
  [string]$RemoteProjectPath = "/mnt/hdd/services.docker/glicemate.it",
  [string]$RemotePath = "/mnt/hdd/services.docker/glicemate.it/apps/web/dist",
  [string]$Version = "0.1.0",
  [string]$Commit = "",
  [string]$Password = $env:GLICEMATE_SSH_PASSWORD,
  [string]$HostKey = "SHA256:h4NxINC/3m9oORdl0tgShx3NmorCss7WBZ9nkLMVGSo",
  [switch]$SkipBuild,
  [switch]$NoRestart,
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"

# La password non va salvata nel repository: passala da ambiente, ad esempio
#   $env:GLICEMATE_SSH_PASSWORD = "radxa"
# Meglio ancora: configura una chiave SSH e lascia Password vuota.
#
# L'host key e' quella attuale del Radxa. Se cambia, aggiorna -HostKey.

if (-not $Commit) {
  $Commit = (git rev-parse --short HEAD)
}
if (-not $Commit) { throw "Impossibile determinare il commit git" }

$target = "$RemoteUser@$RemoteHost"
$plink = (Get-Command plink.exe -ErrorAction SilentlyContinue).Source
$pscp = (Get-Command pscp.exe -ErrorAction SilentlyContinue).Source
$usePuTTY = [bool]($Password -and $plink -and $pscp)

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
  Write-Host "Transport: $(if ($usePuTTY) { 'plink/pscp' } else { 'ssh/scp (password prompt)' })"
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

  Write-Host "Restarting Docker stack (down + up --build)..."
  Invoke-Remote "cd '$RemoteProjectPath' && docker compose down"
  Invoke-Remote "cd '$RemoteProjectPath' && GIT_COMMIT='$Commit' APP_VERSION='$Version' docker compose up -d --build"
  Invoke-Remote "cd '$RemoteProjectPath' && docker compose ps"
}

if ($DryRun) {
  Write-Host "Dry run complete: no files were copied and no containers were restarted."
} else {
  Write-Host "Done: web $Commit deployed to $target."
}
