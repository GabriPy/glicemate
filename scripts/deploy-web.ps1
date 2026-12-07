param(
  [string]$RemoteHost = "gabserv",
  [string]$RemotePath = "/home/gabuser/glicemate/apps/web/dist",
  [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"

if (-not $SkipBuild) {
  Write-Host "Building web..."
  npm run build:web
  if ($LASTEXITCODE -ne 0) { throw "Build web fallita" }
}

if (-not (Test-Path ".\apps\web\dist\index.html")) {
  throw "apps/web/dist/index.html non trovato: build non riuscita"
}

Write-Host "Preparing remote directory $RemotePath ..."
ssh $RemoteHost "mkdir -p '$RemotePath'"

Write-Host "Copying static files to ${RemoteHost}:$RemotePath ..."
scp -r .\apps\web\dist\* "${RemoteHost}:${RemotePath}/"
if ($LASTEXITCODE -ne 0) { throw "Trasferimento scp fallito" }

Write-Host "Done. Caddy serves the updated files from the bind mount (no restart needed)."
