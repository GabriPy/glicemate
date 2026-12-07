param(
  [string]$RemoteHost = "gabserv",
  [string]$RemoteProjectPath = "/home/gabuser/glicemate",
  [string]$RemotePath = "/home/gabuser/glicemate/apps/web/dist",
  [string]$Version = "0.1.0",
  [string]$Commit = "",
  [switch]$SkipBuild,
  [switch]$NoRestart
)

$ErrorActionPreference = "Stop"

if (-not $Commit) {
  $Commit = (git rev-parse --short HEAD)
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

Write-Host "Preparing remote directories..."
ssh $RemoteHost "mkdir -p '$RemotePath'"

Write-Host "Copying dist to ${RemoteHost}:$RemotePath ..."
scp -r .\apps\web\dist\* "${RemoteHost}:${RemotePath}/"
if ($LASTEXITCODE -ne 0) { throw "Trasferimento scp fallito" }

if (-not $NoRestart) {
  Write-Host "Updating server source (git pull --ff-only)..."
  ssh $RemoteHost "cd '$RemoteProjectPath' && git pull --ff-only"
  if ($LASTEXITCODE -ne 0) { throw "git pull remoto fallito" }

  Write-Host "Restarting Docker stack (down + up --build)..."
  ssh $RemoteHost "cd '$RemoteProjectPath' && docker compose down"
  if ($LASTEXITCODE -ne 0) { throw "Arresto Docker fallito" }
  ssh $RemoteHost "cd '$RemoteProjectPath' && GIT_COMMIT='$Commit' APP_VERSION='$Version' docker compose up -d --build"
  if ($LASTEXITCODE -ne 0) { throw "Riavvio Docker fallito" }
  ssh $RemoteHost "cd '$RemoteProjectPath' && docker compose ps"
}

Write-Host "Done: web $Commit deployed to $RemoteHost."
