# CRYPTO RADAR pe VPS - instaleaza sarcina programata "Crypto Radar repornire de noapte" (zilnic 04:34; nu fix la si jumatate,
# ca sa nu se calce cu paza de 10 minute a lansatorului). Copiaza repornire-noapte.ps1 langa lansator (radar-server), ca sarcina
# sa nu ruleze un fisier pe care un git pull il poate schimba sub ea. Idempotent: o rulare noua inlocuieste sarcina.
#   powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\Cimin\crypto\scripts\vps\repornire-noapte-sarcina.ps1
# Nivelul "Highest": aceleasi drepturi ca sesiunea ssh din care rulez vps-livrare-318.ps1 (opreste procesele, porneste sarcina lansatorului).
param([string]$Ora = '04:34')
$ErrorActionPreference = 'Stop'
$dir = 'C:\Users\Cimin\radar-server'
$sursa = Join-Path $PSScriptRoot 'repornire-noapte.ps1'
$tinta = Join-Path $dir 'repornire-noapte.ps1'
if ((Resolve-Path $sursa).Path -ne $tinta) { Copy-Item -LiteralPath $sursa -Destination $tinta -Force }
$act = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $tinta + '"') -WorkingDirectory $dir
$cand = New-ScheduledTaskTrigger -Daily -At $Ora
$set = New-ScheduledTaskSettingsSet -ExecutionTimeLimit (New-TimeSpan -Minutes 15) -MultipleInstances IgnoreNew -StartWhenAvailable:$false -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
# contul din COMPUTERNAME: pe ssh, USERDOMAIN e "WORKGROUP" => 0x80070534 (ca la paza-pagini-sarcina.ps1)
$cine = New-ScheduledTaskPrincipal -UserId ($env:COMPUTERNAME + '\' + $env:USERNAME) -LogonType S4U -RunLevel Highest
Register-ScheduledTask -TaskName 'Crypto Radar repornire de noapte' -Action $act -Trigger $cand -Settings $set -Principal $cine -Description 'Serverul Radarului (wrangler dev) se uzeaza la mers lung (masurat 01.12.2026): repornire zilnica. Jurnal: radar-server\repornire-noapte.log' -Force | Out-Null
$t = Get-ScheduledTask -TaskName 'Crypto Radar repornire de noapte'
'sarcina: ' + $t.TaskName + ' | ' + $t.State + ' | ' + ($t.Triggers | ForEach-Object { $_.StartBoundary }) + ' | ' + $t.Principal.LogonType + ' ' + $t.Principal.RunLevel + ' | ' + $t.Actions.Execute + ' ' + $t.Actions.Arguments
