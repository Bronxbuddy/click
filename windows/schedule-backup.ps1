# Click: make Windows run backup.ps1 every night at 03:00.
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$PSScriptRoot\backup.ps1`" -Quiet"
$trigger = New-ScheduledTaskTrigger -Daily -At 3am
Register-ScheduledTask -TaskName "Click nightly backup" -Action $action -Trigger $trigger -Description "Backs up the Click database and uploads" -Force | Out-Null
Write-Host "Nightly backup scheduled for 03:00." -ForegroundColor Green
Read-Host "Press Enter to close"
