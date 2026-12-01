# v100.402: sarcina programata "Crypto Radar paza cojii" pe VPS - dimineata la 07:46 (inaintea pazei paginilor de la 07:50 si a
# deschiderii magazinelor: gestiunea e pe acelasi VPS) si la cerere (schtasks /Run /TN "Crypto Radar paza cojii").
# Ruleaza scripts\vps\paza-coaja.mjs cu prioritate joasa, cel mult 12 minute (doua masuratori de cel mult 3 minute, cu un minut intre
# ele, plus anuntul), o singura instanta. Idempotent: o rulare noua
# inlocuieste sarcina cu aceleasi setari. Fara diacritice dinadins (PowerShell 5.1 citeste gresit UTF-8 fara BOM).
#   powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\Cimin\crypto\scripts\vps\paza-coaja-sarcina.ps1
$ErrorActionPreference = 'Stop'
$rad = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$node = (Get-Command node).Source
$act = New-ScheduledTaskAction -Execute $node -Argument ('"' + (Join-Path $rad 'scripts\vps\paza-coaja.mjs') + '" --motiv=dimineata') -WorkingDirectory $rad
$cand = New-ScheduledTaskTrigger -Daily -At '07:46'
$set = New-ScheduledTaskSettingsSet -ExecutionTimeLimit (New-TimeSpan -Minutes 12) -MultipleInstances IgnoreNew -Priority 7 -StartWhenAvailable:$false -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
# contul din COMPUTERNAME: pe ssh, USERDOMAIN e "WORKGROUP" => 0x80070534 (ca la paza-pagini-sarcina.ps1)
$cine = New-ScheduledTaskPrincipal -UserId ($env:COMPUTERNAME + '\' + $env:USERNAME) -LogonType S4U -RunLevel Limited
Register-ScheduledTask -TaskName 'Crypto Radar paza cojii' -Action $act -Trigger $cand -Settings $set -Principal $cine -Description 'v100.402: pagina deschisa in Chrome sub un nume de gazda legat de 127.0.0.1 - codul vine din coaja service worker-ului si pagina porneste; abaterile repetate pleaca pe Discord. Jurnal: data\paza-coaja.log' -Force | Out-Null
$t = Get-ScheduledTask -TaskName 'Crypto Radar paza cojii'
'sarcina: ' + $t.TaskName + ' | ' + $t.State + ' | ' + ($t.Triggers | ForEach-Object { $_.StartBoundary }) + ' | ' + $t.Actions.Execute + ' ' + $t.Actions.Arguments
