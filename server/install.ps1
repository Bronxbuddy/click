# Click: first-time setup on Windows. Run by double-clicking install.bat.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

function Pause-Exit($msg) { Write-Host ""; Write-Host $msg -ForegroundColor Yellow; Read-Host "Press Enter to close"; exit 1 }

Write-Host "== Click setup ==" -ForegroundColor Cyan

# 1. Docker Desktop must be running
docker info *> $null
if ($LASTEXITCODE -ne 0) { Pause-Exit "Docker Desktop is not running. Open Docker Desktop, wait until it says 'Engine running', then double-click install.bat again." }

# 2. Settings file with random passwords (only made once, never overwritten)
if (-not (Test-Path ".env")) {
  function New-Secret([int]$bytes) { $b = New-Object byte[] $bytes; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); ($b | ForEach-Object { '{0:x2}' -f $_ }) -join '' }
  @"
# Click settings. Keep this file private: it holds your server's passwords.
HOSTNAME=localhost
PUBLIC_PORT=4000
SERVER_PORT=4000
POSTGRES_USER=postgres
POSTGRES_DB=bonfire_db
POSTGRES_PASSWORD=$(New-Secret 32)
SECRET_KEY_BASE=$(New-Secret 64)
SIGNING_SALT=$(New-Secret 32)
ENCRYPTION_SALT=$(New-Secret 32)
RELEASE_COOKIE=$(New-Secret 32)
MAIL_BACKEND=none
SEARCH_ADAPTER=none
FEDERATE=no
ENABLE_SSO_PROVIDER=true
DB_MIGRATE_INDEXES_CONCURRENTLY=false
LANG=en_US.UTF-8
"@ | Set-Content -Encoding ascii ".env"
  Write-Host "Created your settings file (.env) with new passwords."
} else {
  Write-Host "Keeping your existing settings file (.env)."
}

New-Item -ItemType Directory -Force -Path "data\uploads", "backups" | Out-Null

# 3. Download and start Click
Write-Host "Downloading Click (the first time takes a few minutes)..."
docker compose pull
if ($LASTEXITCODE -ne 0) { Pause-Exit "Could not download Click. Check your internet connection and try again. If it says unauthorized, the Click package on GitHub is not public yet (see LEESMIJ.md, step 1)." }
docker compose up -d
if ($LASTEXITCODE -ne 0) { Pause-Exit "Click could not start. Send a screenshot of this window to whoever helps you with Click." }

# 4. Wait until it answers, then open it
Write-Host "Starting up (this can take 2 minutes the first time)..."
$ok = $false
for ($i = 0; $i -lt 60; $i++) {
  try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 "http://localhost:4000/"; if ($r.StatusCode -eq 200) { $ok = $true; break } } catch {}
  Start-Sleep -Seconds 5
}
if (-not $ok) { Pause-Exit "Click is taking longer than usual. Wait a few minutes, then open http://localhost:4000 in your browser." }

Write-Host ""
Write-Host "Click is running at http://localhost:4000" -ForegroundColor Green
Write-Host "1. Make your account on the page that opens now (the first account becomes the admin)."
Write-Host "2. Then open the Click app at http://localhost:4000/app/"
Start-Process "http://localhost:4000/signup"
Read-Host "Press Enter to close"
