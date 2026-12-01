# CRYPTO RADAR pe VPS - repornirea de noapte a serverului (sarcina "Crypto Radar repornire de noapte", zilnic 04:34).
# De ce (masurat 01.12.2026): serverul (wrangler dev) se uzeaza la mers lung. Dupa ~62 h fara repornire, deschiderea paginii
# (111 fisiere) tinea 4,5-5,0 s; la 10 minute dupa repornire, 1,8-2,1 s; o cerere de sanatate 23,7 -> 13,3 ms.
# Pasii sunt cei din vps-livrare-318.ps1 (dovediti la fiecare livrare), fara git pull si fara versiune asteptata:
#   1. semnalul de iesire al colectorului (iese curat, fara alarme false cat serverul e oprit);
#   2. serverul wrangler oprit DUPA CE ESTE (nume + linia de comanda), niciodata dupa arbore; peste 15 procese sau un nume strain => nu opresc;
#   3. sarcina "Crypto Radar pornire" (lansatorul) porneste totul la loc; astept sanatatea si colectorul;
#   4. baza KV verificata (kvdiag.py), viteza masurata inainte si dupa, totul scris in radar-server\repornire-noapte.log.
# Sare peste noapte daca: serverul nu raspunde (il porneste paza de 10 minute), a fost pornit de mai putin de 6 ore,
# lansatorul sau o livrare ruleaza chiar atunci. Daca se opreste la jumatate, paza de 10 minute porneste ce lipseste.
# Fara diacritice dinadins: PowerShell 5.1 citeste gresit UTF-8 fara BOM.
param([int]$OreMinime = 6)
$ErrorActionPreference = 'Continue'
$rad = 'C:\Users\Cimin\crypto'
$dir = 'C:\Users\Cimin\radar-server'
$jurnal = Join-Path $dir 'repornire-noapte.log'
$kv = Join-Path $rad '.wrangler\state\v3\kv\miniflare-KVNamespaceObject\e401de0197b8f42afc8d369132b3d21f3a2aed40ae93d35b5f66d7200c395799.sqlite'
$kvdiag = 'C:\Users\Cimin\kv-reparare\kvdiag.py'
function scrie($t) { "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $t" | Out-File -Append -Encoding utf8 $jurnal }
if ((Test-Path $jurnal) -and (Get-Item $jurnal).Length -gt 1MB) { Move-Item $jurnal ($jurnal + '.vechi') -Force }

function versiunea {
  try { $r = Invoke-RestMethod -Uri 'http://127.0.0.1:8788/api/market?type=health' -TimeoutSec 5 -ErrorAction Stop; if ($r -and $r.ok -eq $true -and $r.service -eq 'crypto-radar') { return [string]$r.version } } catch { }
  return ''
}
# medianul a 15 cereri de sanatate, in ms (0 = nu a raspuns)
function vitezaMs {
  $t = @()
  for ($i = 0; $i -lt 15; $i++) {
    $sw = [Diagnostics.Stopwatch]::StartNew()
    try { $c = [System.Net.HttpWebRequest]::Create('http://127.0.0.1:8788/api/market?type=health'); $c.Timeout = 10000; $r = $c.GetResponse(); $r.Close(); $t += $sw.Elapsed.TotalMilliseconds } catch { }
  }
  if (-not $t.Count) { return 0 }
  $s = @($t | Sort-Object); return [math]::Round($s[[int][math]::Floor($s.Count / 2)], 1)
}
function colectorul { @(Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.ProcessId -ne $PID -and ([string]$_.CommandLine) -match 'colector\.mjs' }) }
function serverulWorkerd { @(Get-CimInstance Win32_Process -Filter "Name='workerd.exe'" | Where-Object { ([string]$_.CommandLine) -match 'npm-cache\\_npx\\[0-9a-f]+\\node_modules\\@cloudflare\\workerd-windows-64\\' }) }
# ATENTIE: fiecare apel se inveleste in @( ): o functie care intoarce UN SINGUR proces da obiectul gol de .Count in PowerShell 5.1
# (proba din 01.12: cu un colector pornit, numaratoarea iesea goala si serverul era oprit inainte ca el sa iasa)
# Un esec al repornirii nu ramane doar in jurnal: pleaca pe canalul de alerte (textele, cu diacritice, stau in scriptul .mjs din depozit).
$anunt = Join-Path $rad 'scripts\vps\repornire-noapte-anunt.mjs'
function anunta($fel, $amanunt) {
  if (-not (Test-Path -LiteralPath $anunt)) { scrie "anunt ($fel) netrimis: lipseste $anunt"; return }
  try { $o = (& node $anunt $fel $amanunt 2>&1 | Out-String).Trim(); scrie "anunt ($fel): $o" } catch { scrie "anunt ($fel) picat: $($_.Exception.Message)" }
}
function memoriaMB { $w = @(serverulWorkerd); if ($w.Count) { return [int](($w | Measure-Object WorkingSetSize -Sum).Sum / 1MB) } else { return 0 } }

scrie '--- repornirea de noapte ---'
# cerere de mana (proba sau nevoie): fisierul radar-server\repornire-noapte.acum scoate pragul de ore pentru o singura rulare
$acum = Join-Path $dir 'repornire-noapte.acum'
if (Test-Path -LiteralPath $acum) { Remove-Item -LiteralPath $acum -Force -ErrorAction SilentlyContinue; $OreMinime = 0; scrie 'cerere de mana (repornire-noapte.acum) - fara pragul de ore' }
# proba FARA oprire: fisierul radar-server\repornire-noapte.proba face toate verificarile (si intrebarea catre GitHub, din contextul
# sarcinii) si iese inainte sa opreasca ceva - ca drumul sa poata fi dovedit fara inca o repornire
$doarProba = $false
$proba = Join-Path $dir 'repornire-noapte.proba'
if (Test-Path -LiteralPath $proba) { Remove-Item -LiteralPath $proba -Force -ErrorAction SilentlyContinue; $OreMinime = 0; $doarProba = $true; scrie 'proba fara oprire (repornire-noapte.proba)' }
$v0 = versiunea
if (-not $v0) { scrie 'serverul nu raspunde - nu ma bag, il porneste paza de 10 minute'; exit 0 }
$w = @(serverulWorkerd)
if (-not $w.Count) { scrie 'nu gasesc workerd-ul serverului - nu opresc nimic'; exit 0 }
$pornit = ($w | Sort-Object CreationDate | Select-Object -First 1).CreationDate
$ore = [math]::Round(((Get-Date) - $pornit).TotalHours, 1)
if ($ore -lt $OreMinime) { scrie "serverul merge de $ore h (sub $OreMinime h) - sar peste noaptea asta"; exit 0 }
$alta = @(Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and ([string]$_.CommandLine) -match 'vps-livrare|porneste-radar\.ps1' })
if ($alta.Count) { scrie 'lansatorul sau o livrare ruleaza chiar acum - sar peste noaptea asta'; exit 0 }
# Nu livrez eu noaptea (revizia din 01.12): lansatorul face git pull la pornire, deci daca pe GitHub e alt cod decat pe disc,
# repornirea l-ar aduce pe server fara sa se uite cineva. Atunci sar; codul nou il aduce livrarea, care oricum reporneste serverul.
Set-Location $rad
& git fetch --quiet origin main 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { scrie 'nu pot intreba GitHub (git fetch a picat) - sar peste noaptea asta, ca sa nu pornesc o livrare nevazuta'; exit 0 }
$aici = ([string](& git rev-parse HEAD 2>$null)).Trim(); $acolo = ([string](& git rev-parse origin/main 2>$null)).Trim()
if (-not $aici -or -not $acolo -or $aici -ne $acolo) {
  $a8 = if ($aici.Length -ge 8) { $aici.Substring(0, 8) } else { '?' }; $g8 = if ($acolo.Length -ge 8) { $acolo.Substring(0, 8) } else { '?' }
  scrie "pe GitHub e alt cod decat pe server (GitHub $g8, server $a8) - NU repornesc: l-as livra eu, noaptea; il aduce livrarea"; exit 0
}
$ms0 = vitezaMs; $mb0 = memoriaMB
if ($doarProba) {
  $are = if (Test-Path -LiteralPath $anunt) { 'gasit' } else { 'lipseste (vine cu livrarea)' }
  scrie "PROBA: toate verificarile trec si as fi repornit - GitHub = server ($($aici.Substring(0, 8))), $v0, merge de $ore h, sanatatea $ms0 ms, workerd $mb0 MB, colector $(@(colectorul).Count), scriptul de anunt: $are"
  exit 0
}
scrie "inainte: $v0, merge de $ore h, sanatatea $ms0 ms (median din 15), workerd $mb0 MB"
$start = Get-Date

# 1. colectorul iese curat la semnal
New-Item -ItemType File -Force (Join-Path $rad 'data\colector-iesi.semnal') | Out-Null
$c = @()
for ($i = 0; $i -lt 40; $i++) { $c = @(colectorul); if (-not $c.Count) { break }; Start-Sleep -Seconds 1 }
if (-not $c.Count) { scrie "colectorul a iesit curat dupa $i s" }
if ($c.Count) {
  Remove-Item -LiteralPath (Join-Path $rad 'data\colector-iesi.semnal') -Force -ErrorAction SilentlyContinue
  scrie 'colectorul NU s-a oprit in 40 s - renunt in noaptea asta (semnalul sters, serverul neatins)'; exit 1
}

# 2. serverul wrangler, dupa linia de comanda (fara arbore) - la fel ca vps-livrare-318.ps1
$eu = $PID; $parinte = (Get-CimInstance Win32_Process -Filter "ProcessId=$PID").ParentProcessId
$toate = @(Get-CimInstance Win32_Process)
$baza = @($toate | Where-Object { $_.ProcessId -ne $eu -and $_.ProcessId -ne $parinte -and $_.Name -match '^(cmd|node)\.exe$' -and ([string]$_.CommandLine) -match 'radar-local\.toml' -and ([string]$_.CommandLine) -notmatch 'vps-livrare|vps-lista|repornire-noapte' })
$cli = @($baza | Where-Object { $_.Name -eq 'node.exe' -and ([string]$_.CommandLine) -match 'wrangler-dist\\cli\.js' } | Sort-Object CreationDate)
$extra = @($toate | Where-Object { $_.Name -match '^(workerd|esbuild)\.exe$' -and ([string]$_.CommandLine) -match 'npm-cache\\_npx\\[0-9a-f]+\\node_modules\\(@cloudflare\\workerd-windows-64|@esbuild\\win32-x64)\\' -and ((-not $cli.Count) -or $_.CreationDate -ge $cli[0].CreationDate) })
$tinta = @($baza) + @($extra)
$straine = @($tinta | Where-Object { $_.Name -notmatch '^(node|workerd|cmd|esbuild)\.exe$' })
if (-not $tinta.Count -or $tinta.Count -gt 15 -or $straine.Count) {
  scrie "de oprit: $($tinta.Count) procese, straine $($straine.Count) - NU opresc nimic; colectorul il porneste paza de 10 minute"; exit 1
}
foreach ($p in $tinta) { try { Stop-Process -Id $p.ProcessId -Force -ErrorAction Stop } catch { } }
Start-Sleep -Seconds 3
if (Get-NetTCPConnection -LocalPort 8788 -State Listen -ErrorAction SilentlyContinue) { scrie "8788 inca asculta dupa oprirea a $($tinta.Count) procese - ma opresc aici, paza de 10 minute hotaraste"; anunta 'port' "$($tinta.Count) procese oprite"; exit 1 }
scrie "oprite $($tinta.Count) procese ale serverului, 8788 liber"

# 3. lansatorul porneste totul la loc
& schtasks /Run /TN 'Crypto Radar pornire' | Out-Null
$v1 = ''
for ($i = 0; $i -lt 60; $i++) { Start-Sleep -Seconds 5; $v1 = versiunea; if ($v1) { break } }
if (-not $v1) { scrie 'SERVERUL NU A RASPUNS in 5 minute dupa pornire - paza de 10 minute reincearca'; anunta 'server' "oprit la $($start.ToString('HH:mm:ss'))"; exit 2 }
$pauza = [int]((Get-Date) - $start).TotalSeconds
$col = @()
for ($i = 0; $i -lt 18; $i++) { $col = @(colectorul); if ($col.Count) { break }; Start-Sleep -Seconds 5 }

# 4. baza KV + viteza dupa
$kvStare = 'neverificata'
if ((Test-Path $kvdiag) -and (Test-Path $kv)) {
  $o = (& python -I $kvdiag $kv 2>&1 | Out-String)
  if ($o -match "felul: \{'ok': 1\}" -and $o -match 'duble: 0 ') { $kvStare = 'ok' } else { $kvStare = 'ATENTIE - kvdiag nu spune ok' }
}
Start-Sleep -Seconds 20
$ms1 = vitezaMs; $mb1 = memoriaMB
$rez = "GATA: $v1, pauza $pauza s, sanatatea $ms0 -> $ms1 ms, workerd $mb0 -> $mb1 MB, colector $($col.Count) proces(e), KV $kvStare"
scrie $rez
if ($kvStare -ne 'ok') { anunta 'kv' $kvStare; exit 3 }
if (-not $col.Count) { anunta 'colector' "serverul raspunde cu $v1"; exit 3 }
exit 0
