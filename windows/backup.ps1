# Click: save a copy of the database and uploaded files into the backups folder.
# Keeps the 14 newest backups. Run by double-clicking backup.bat, or nightly (see schedule-backup.bat).
param([switch]$Quiet)
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Force -Path "backups" | Out-Null
$stamp = Get-Date -Format "yyyy-MM-dd_HHmm"
$sql = "backups\click-$stamp.sql"
docker compose exec -T db pg_dump -U postgres bonfire_db | Set-Content -Encoding utf8 $sql
if ((Get-Item $sql).Length -lt 1000) { Write-Host "Backup failed: is Click running?" -ForegroundColor Yellow; Remove-Item $sql; if (-not $Quiet) { Read-Host "Press Enter to close" }; exit 1 }
Compress-Archive -Force -Path "data\uploads" -DestinationPath "backups\uploads-$stamp.zip" -ErrorAction SilentlyContinue
Get-ChildItem backups -Filter "click-*.sql" | Sort-Object Name -Descending | Select-Object -Skip 14 | Remove-Item
Get-ChildItem backups -Filter "uploads-*.zip" | Sort-Object Name -Descending | Select-Object -Skip 14 | Remove-Item
Write-Host "Backup saved: $sql" -ForegroundColor Green
if (-not $Quiet) { Read-Host "Press Enter to close" }
