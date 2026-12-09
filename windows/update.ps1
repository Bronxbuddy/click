# Click: get the newest version and restart. Run by double-clicking update.bat.
Set-Location $PSScriptRoot
docker info *> $null
if ($LASTEXITCODE -ne 0) { Write-Host "Open Docker Desktop first, then try again." -ForegroundColor Yellow; Read-Host "Press Enter to close"; exit 1 }
Write-Host "Making a backup first..."
& "$PSScriptRoot\backup.ps1" -Quiet
Write-Host "Downloading the newest Click..."
docker compose pull
docker compose up -d
docker image prune -f | Out-Null
Write-Host "Click is updated and running at http://localhost:4000" -ForegroundColor Green
Read-Host "Press Enter to close"
