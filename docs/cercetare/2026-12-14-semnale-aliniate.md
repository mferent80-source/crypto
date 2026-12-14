# Semnale aliniate: regulile, scrise înainte de rezultate (14.12.2026)

Cererea lui: „o zonă cu semnale aliniate, coin cu time frame-uri aliniate”. Pe demo: „da e ok”.

## Ipoteza
Când 4h, 1h și 15m merg în același sens, cei care au rămas pe dinafară intră la prima retragere scurtă sau la reluare, iar cei prinși pe partea
opusă închid. Pe partea cealaltă stau ei și cei care iau profit. Ipoteza poate fi falsă: o altă formă de aliniere din Radar a ieșit 47% față de 50%.

## Regula
- Direcția unui interval: închiderea față de EMA 50 și panta EMA pe 3 bare; doar bare închise. EMA 50 = valoarea obișnuită, neoptimizată.
- Aliniere = 4h, 1h, 15m în același sens. Vechimea și mersul se numără de la începutul ei. 5m de acord = Proaspăt sau Târziu; 5m contra = Retragere
  (vechimea ei = de la întoarcerea lui 5m); 5m nehotărât = doar numărat. 1m nu contează.
- Târziu: aliniat de peste 2 h, SAU prețul a mers cel puțin 1 ATR(1h), SAU e la cel puțin 3 ATR(1h) de EMA 50 pe 1h.
- O aliniere ajunsă la Târziu nu mai devine Proaspăt până nu se rupe; o ezitare pe 5m nu o întinerește.
- Universul: primele 100 de monede cripto după rulajul pe 24 h pe Pionex, cu spread Pionex de cel mult 0,15%.
- Lumânările vin de la Binance Futures; prețul, rulajul și spreadul de la Pionex. Moneda cu preț diferit cu peste 3% între burse nu se măsoară.

## Jurnalul (măsurat înainte, pe viitor)
- Se notează intrarea în „Proaspăt aliniat” și intrarea în „Retragere”, doar văzute pe viu (cel mult 10 minute de când 5m a trecut în
  starea asta). Aceeași monedă, parte și tip: cel mult o notare la 4 ore (orizontul verdictului).
- Intrarea = închiderea ultimei bare de 5m la ora notării. Ieșirile = închiderea la 1 h, 4 h și 24 h.
- M = câștigul în partea semnalului, minus 0,13% cost. E = câștigul în partea semnalului, minus media monedelor măsurate LA NOTARE, pe aceeași parte și
  aceeași fereastră. Funding-ul nu e scăzut (se spune).
- Verdictul: DOUĂ încercări (Proaspăt, Retragere), doar pe 4 h; 1 h și 24 h sunt descriptive. Unitatea = ziua (UTC), raportul sumelor, interval 97,5%.
- O monedă scoasă de pe Binance se închide la ultimul ei preț. După o oprire, cazurile se judecă din istoric până la 5 zile; peste = pierdute, numărate pe pagină.
- Doar zile UTC încheiate și judecate până la capăt. Se citește O dată, la 60 de zile cu intrări, și cel puțin 200 de intrări pe tip. Până atunci pagina arată doar numărătoarea, nu câștigul.
- MERGE = intervalul lui M și intervalul lui E sunt peste 0. NU AJUTĂ = intervalul lui E sub 0. Altfel N-AM AFLAT.
- Pragurile nu se schimbă după cifre. O regulă nouă = un jurnal nou, de la zero.

## Încercări
| Data | Ce | Rezultat |
|---|---|---|
| 14.12 | demo, 100 de monede, bare Pionex | 66 aliniate; calcul separat în Python: 0 nepotriviri |
| 14.12 | pragul de rulaj 1 M USDT | 24 de monede ⇒ înlocuit cu primele 100 + eticheta „rulaj mic”, înaintea oricărui rezultat |
| 14.12 | Binance față de Pionex, aceeași clipă | 97 din 97 pe aceeași parte; 96 din 97 și aceeași stare; CRO și OKB lipsesc de pe Binance |
| 14.12 | revizie, înaintea oricărei notări | vechimea de la 4h + 1h + 15m; o notare la 4 ore; piața de la notare; contractele scoase se judecă |
| 14.12 | Târziu fără memorie | BTC a trecut Târziu ⇒ Proaspăt în 3 minute ⇒ Târziu ține cât ține alinierea |
