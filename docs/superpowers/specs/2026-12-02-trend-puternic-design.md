# Trend puternic acum — design (Radar v100.403 / colector v101.219)

Data: 02.12.2026, seara. Stare: **aprobat** („ok”-ul lui, 02.12.2026 20:45:12, pe design și pe hotărârile 1–9). Documentul pleacă
în singurul commit al livrării.

## 1. Cererea și de ce

Cuvintele lui (02.12.2026, ~19:45): „in radar vreau sa pui in sugestii cu scor de la 1-10 primele 20 de monezi in trend puternic de pe pionex
si directia lui”. La alegerea variantelor a răspuns „b” (lista + proba istorică a scorului, vezi §4).

Pentru ce: să aleagă moneda și partea (Long / Short) pentru un bot pe Pionex. El n-a spus altă folosință.

Ce știm dinainte, de pe datele lui: că un trend puternic **continuă** n-a ieșit dovedit de mai multe ori.
- 03.11, momentum pe 28 / 91 / 182 de zile: nedovedit pe 6 din 6.
- 07.11, direcția pe 7 zile: n-am aflat.
- 26.11, „Monede de bot”: la ER ≥ 0,25 a continuat 43 din 100.

De aceea scorul măsoară **cât de drept merge prețul acum**. Nu e șansa de câștig. Asta se spune pe pagină.

## 2. Ce vede el

Pe pagina Sugestii apare un grup nou, al treilea, după „Pe ce aș porni un bot” și „Monede de bot”:

```
🧭 Monede Pionex · trend puternic acum (scor 1–10)                  [MĂSURĂTOARE · <verdictul probei>]
tura de la 08:12 · 27 din primele 100 Pionex au trend puternic (scor ≥ 8) · arătate primele 20 · scorul = cât de drept merge acum, nu șansa de câștig
  SOL      Short ↓ · scor 10/10     142,3     14 z −18,6% · 3 z −4,2% · funding 7 z +0,3% (primești)
  ENA      Long ↑  · scor 9/10      0,8123    14 z +31,0% · 3 z +6,8% · funding 7 z −0,9% (plătești)
  …  (5 la vedere)
  [Arată încă 15]
```

Fișa rândului ales (în dreapta pe 1440, dedesubt pe telefon) are trei părți:

**Faptele**
- 14 zile: mișcarea în % și ER 14 z. Scorul se explică cu intervalul lui de ER pe scara probei.
- 3 zile: mișcarea în % și ER 3 z.
- Mișcarea medie pe zi și volumul pe 24 h pe Pionex.
- Funding-ul pe 7 zile pe partea trendului: plătești sau primești.

**„Înainte să intri”, avertismentele**
- „Pe ce aș porni” (4h + 1z) sau „Monede de bot” arată altă direcție pentru aceeași monedă.
- Ai deja un bot pe moneda asta. E același pariu, sau e contra trendului.
- Funding-ul pe partea ta e mare: peste 0,5% pe 7 zile.
- Fraza fixă: „scorul spune cât de drept a mers, nu că merge mai departe”.

**Dovada**
- Cifra probei pentru scorul și partea monedei, de exemplu: „după scor 9 pe Long: N din 100 au continuat 7 zile după cost și funding · câștig mediu X% pe tranzacție · toate monedele, aceeași parte, aceleași zile: M din 100, Y%”.
- Verdictul probei și puterea ei, adică de la ce efect vede.
- Urmărirea înainte (§9).

Fără grafic nou. Fișa folosește graficul de monedă pe care îl are deja pagina pentru rândul ales.

## 3. Ce NU face

**Nu face:**
- Nu e predicție și nu e semnal.
- Fără Discord, fără Poartă, fără sume și fără ordine. Nu pornește și nu oprește boți.
- Nu schimbă „Monede de bot”, „Pe ce aș porni” și nicio altă listă sau tură.
- Nu apare pe pagina Probe.

**Ar fi un eșec, chiar dacă merge tehnic:**
- Două direcții opuse pentru aceeași monedă pe aceeași pagină, fără avertisment.
- Un scor care se citește drept probabilitate.
- O cifră fără dovada ei lângă ea.
- O listă care cere Pionex-ului lumânări în plus. Bugetul Pionex de pe VPS e de ~10.000 de cereri pe zi și e comun cu Busola.
  - Lista își citește barele de pe disc.
  - Singura excepție e în §9: coada barelor pentru monedele urmărite care au ieșit între timp din primele 100. Estimez cel mult ~20 de cereri pe zi.

## 4. Variantele (alese de el: B)

**A: doar lista.** Scorul, direcția, funding-ul și urmărirea înainte, cu dovezile vechi lângă (03.11, 07.11, 26.11). Merge mai repede, dar cifrele de lângă scor ar fi luate din alte probe, cu alte reguli.

**B (ALEASĂ): A plus o probă nouă, pe 2 ani.** Pentru fiecare scor și parte arată câte trenduri au continuat 7 zile după cost și funding, comparat cu piața în aceeași parte și în aceleași zile. Lângă fiecare scor stă cifra lui. Costă ~1,5 ore în plus.

**C: scorul ca „șansă de câștig”.** Respinsă: direcția a ieșit ban de 8 ori pe datele lui, deci ar promite mai mult decât arată ele.

## 5. Măsura, scorul și lista (fixate ACUM, înainte de probă)

Aceeași formulă ca `MonedeBot.masoara`, aplicată pe barele Pionex:

- **Barele:** lumânările Pionex de 4 h ÎNCHISE. Bara în formare nu intră, deci scorul se schimbă doar la închiderea unei bare.
- **ER 14 z** = (ultima − prima) / Σ|pași| pe ultimele 85 de închideri de 4 h.
- **ER 3 z:** aceeași formulă pe ultimele 19 închideri.
- **Direcția** = semnul ER 14 z. Minus înseamnă „Short ↓”, plus înseamnă „Long ↑”.
- **„În trend”**: ultimele 3 zile nu merg înapoi, adică semn(ER 14 z) × ER 3 z ≥ 0. E aceeași regulă ca „Direcție” la Monede de bot; cele care revin sunt acolo la „Revenire” și aici nu intră.
- **Scorul 1–10** = decila lui |ER 14 z| pe scara înghețată.
  - Scara = cele 9 praguri ale decilelor lui |ER 14 z|, socotite pe toate monedele-zile din primul an al probei (§8), fără să se uite la rezultate.
  - Scor 10 înseamnă printre cele mai drepte 10% din toate situațiile. Pragurile se scriu în modul ca o constantă, la fel ca `MonedeBot.PROBABIL`.
- **Lista:**
  1. Intră monedele „în trend” cu scor ≥ 8, adică printre cele mai drepte 30%. Pragul e o definiție a lui „puternic”, nu e ales după rezultate.
  2. Se ordonează după |ER 14 z|, apoi după simbol.
  3. Se iau primele 20, din ambele părți la un loc.
  4. Dacă sunt mai puține, pagina spune „azi doar N”.
- **Paritatea:** proba nouă verifică funcția ER pe serii întâmplătoare. Modulul nou are funcția lui ER, identică cu `MonedeBot.er`, ca să nu depindă de ordinea în care se încarcă scripturile.

## 6. Universul și datele pe viu

- **Universul:** monedele Pionex PERP, primele 100 după volumul pe 24 h.
  - Se aleg cu `GridClasament.topDupaVolum`, care scoate deja acțiunile și mărfurile tokenizate. Sunt scoase și stabilele.
  - Moneda trebuie să aibă volum ≥ 1 M USDT pe zi (pragul de lichiditate de la „Pe ce aș porni”) și ≥ 85 de bare închise.
- **Barele:** se citesc DOAR de pe discul colectorului (`data/pionex-4h/<SIMBOL>.json`, câmpul `inchise`). Discul îl ține la zi clasamentul, la fiecare oră.
  - Tura nouă nu cere nicio lumânare.
  - Dacă discul n-are încă bara de 4 h închisă cel mai recent, tura așteaptă și încearcă din nou la tura următoare.
  - Dacă după 90 de minute de la închidere ≥ 20% din monede tot n-au bara, tura publică ce are și spune câte au lipsit, ca la clasament.
- **Tickerul PERP** (volum și preț): o singură cerere pe toată piața la fiecare calcul, adică o dată la 4 h. Clasamentul face la fel (`/api/market?type=pionex_tickers&market=PERP`). Memo-ul `preturiPerpTicker` nu ajunge, pentru că ține doar prețurile, fără volum.
- **Funding-ul** se cere doar pentru cele ≤ 20 de monede din listă, cu `/api/market?type=pionex_funding` și `GridSim.rataFunding`, ca la clasament.
  - Valoarea se ține 4 ore pe monedă, deci cel mult ~120 de cereri Pionex pe zi.
  - Dacă cererea pică, pe pagină apare „funding necitit”.

## 7. Colectorul, ruta, cheia

- **Tura** e un modul nou, `scripts/lib/tura-trend-puternic.mjs`, după rețeta casei:
  - un rând nou `if (val.grele) …` în colector, cu `COLECTOR_FARA_TREND_PUTERNIC`, steagul „în lucru” și starea în `data/`;
  - colectorul trece la v101.219.
- **Ritmul:** tura pornește la fiecare tură grea (o dată pe oră), dar calculează și trimite doar când a apărut o bară de 4 h închisă nouă. A doua tură din aceeași fereastră întoarce `null`.
- **Modulul pur** e nou, în `public/lib/` (de exemplu `trend-puternic.js`, obiect global, fără DOM). Același cod rulează în colector, cu `incarca`, și pe pagină. Conține măsura, scorul, lista, textele și pragurile înghețate ale probei.
- **Ruta** este `functions/api/istoric-bot.js` cu `action=trendPuternic`:
  - GET pentru pagină;
  - POST cu autentificare pentru colector;
  - validare: cel mult 20 de rânduri, numere finite, simboluri după regex;
  - plafonul de 64 KB (corpul estimat e ~10 KB);
  - cheia KV e `trend-puternic`.
  - `ACTIUNI_PERMISE` din `app.js` primește acțiunea nouă.
- **Lista e VECHE** dacă n-a fost scrisă de 5 ore: 4 ore de ritm plus o oră de rezervă.

## 8. Proba istorică (varianta B) — REGULILE, scrise înainte de prima rulare

Scriptul e `scripts/studiu-v100403-trend-puternic.mjs`. Regulile stau în capul fișierului, cu data, înainte de prima rulare. Probele grele se rulează ACASĂ (regula lui), din cache pe disc.

- **Ipoteza (mecanismul):** momentum pe serie pe 1–4 săptămâni. De partea cealaltă sunt cei care prind vârful sau fundul, lichidările în lanț și informația care se răspândește încet. Priorul e slab: ban de 8 ori pe datele lui, deci un „nedovedit” e un rezultat la fel de bun.
- **Datele:** barele de 4 h ale **Pionex PERP**, adică prețurile pe care rulează boții lui. Recunoașterea din 02.12 a arătat că API-ul public Pionex dă bare de 4 h pe perpetue cu `endTime`, înapoi cel puțin până în 06.2024. O bară are time, open, close, high, low și volume (în monedă), iar volumul în USDT se socotește ca volume × close.
  - **Funding-ul pe 2 ani** vine din istoricul ratelor **Binance** USDT-M. Pionex dă doar ultimele 100 de rate, adică ~16 zile.
  - Proba are deci prețurile Pionex și funding-ul Binance, iar pagina spune asta.
  - **Verificarea funding-ului:** pe primele 30 de monede, ultimele 100 de rate Pionex față de ratele Binance din aceleași ore, cu diferența tipică pe 7 zile. Dacă diferența e mai mare decât costul de 0,13%, cifrele probei poartă pe pagină avertismentul „funding-ul Pionex diferă de cel din probă”.
  - **Perioada:** deciziile din 02.12.2024 până în 25.11.2026, cu 14 zile de încălzire înainte și 7 zile de rezultat după.
  - Toate cererile pleacă de acasă, cu pauză între ele. Nu se atinge bugetul Pionex al VPS-ului.
- **Universul pe zi:** monedele crypto care sunt AZI pe Pionex PERP, adică filtrul `GridCalcul.eCrypto`, fără acțiuni și mărfuri tokenizate. Trebuie să fie și perpetue USDT-M pe Binance, pentru funding. În ziua respectivă moneda trebuie să fi fost în primele 100 după volumul Pionex pe 7 zile, cu volumul pe ultima zi ≥ 1 M USDT și cu ≥ 85 de bare.
  - Sunt doar supraviețuitoarele. Pagina spune asta și spune în ce parte strâmbă: la short cifra iese mai proastă decât a fost, la long mai bună.
  - Se numără și se spune câte monede Pionex au fost scoase pentru că nu au perpetuă pe Binance.
- **Punctele:** o decizie pe zi, la închiderea barei de 00:00 UTC (04:00 UTC).
- **Tranzacția:** intrarea la închiderea barei de decizie, ieșirea după 42 de bare (7 zile).
  - Rezultatul = s × (C₊₄₂ / C − 1) − 0,13% − funding-ul plătit în cele 7 zile.
  - Costul de 0,13% e cel al casei: Proba 13 și `PROBA_REGULA.cost`.
  - Funding-ul = suma ratelor din (t, t + 7 z], cu semnul părții: long plătește rata pozitivă, short o primește.
- **„A continuat”** = rezultatul > 0.
- **„Piața”** sau „de obicei” = media rezultatelor tuturor monedelor din univers în aceeași zi și în aceeași parte.
- **Împărțirea:** EXPLORARE = prima jumătate a zilelor, de pe care se fixează și scara scorului. TEST = a doua jumătate. Pe pagină apar cifrele de TEST.
- **Eșantionul:** cifrele de pe pagină și verdictul vin din ACELAȘI eșantion, pe fiecare jumătate. Intră doar zilele de decizie care nu se suprapun: ziua epocii % 7 = 0, ca la studiul din 26.11. Asta dă ~52 de zile pe TEST și ~52 pe EXPLORARE.
- **Celulele descriptive** sunt 6: partea (short / long) × scorul (8, 9, 10). Pentru fiecare se arată:
  - câte din 100 au continuat;
  - câștigul mediu pe tranzacție;
  - aceleași două cifre pentru piață;
  - intervalul de încredere 95%.

  Acestea NU sunt verdicte.
- **Verdictul**, unul pe parte (2 încercări, alfa 0,025 pe parte), după regula lui din 23.11: media se ia PE TRANZACȚIE, iar nesiguranța se socotește pe SUMA zilei.
  - Lista se judecă „așa cum ar fi fost”: primele 20 pe zi după regula de la §5.
  - Pentru fiecare zi din eșantion se socotesc trei sume:
    - S_E = Σ(r_i^preț − m_zi^preț), adică prețul după cost minus piața din aceeași parte, ambele fără funding;
    - S_M = Σ r_i, după cost ȘI funding;
    - n = numărul de tranzacții.
  - Din ele ies cele două cifre:
    - **E** = ΣS_E / Σn, cât a fost lista peste piață pe tranzacție;
    - **M** = ΣS_M / Σn, banii listei pe tranzacție.
  - **Intervalul (IC 97,5% pe două părți):** raportul sumelor, cu abaterea pe zile (metoda delta) și t cu (zile − 1) grade.
  - **„merge”:** IC(E) > 0 și IC(M) > 0 pe TEST, iar E > 0 pe EXPLORARE.
  - **„ajută, dar pierde”:** IC(E) > 0, IC(M) nu e peste 0, iar E > 0 pe EXPLORARE.
  - **„nu ajută”:** IC(E) < 0 pe TEST și E < 0 pe EXPLORARE.
  - **Altfel „n-am aflat”.**
  - **Puterea:** efectul minim pe care E îl poate vedea la 80% putere, socotit din abaterea pe zile. Se compară cu pragul pe bani scris ACUM: **0,13 pp pe tranzacție**, adică un comision, același prag ca la proba regulii din 27.11. Rezultatul se scrie „poate”, „nu poate” sau „la limită”.
- **Calibrarea, înainte de prima privire la listă:**
  - Pasul 1 rulează scriptul cu `--doar-placebo`, care tipărește doar calibrarea. Sunt 1.000 de liste placebo pe TEST: aceleași zile, aceeași parte și același număr de monede, alese la întâmplare din universul zilei (mulberry32, cu sămânța scrisă).
  - Rata verdictelor diferite de „n-am aflat” trebuie să iasă pe fiecare parte ≤ 3,5%, adică 2,5% plus două abateri ale simulării.
  - Dacă pe o parte rata trece de 3,5%, verdictul acelei părți se ia din distribuția placebo: p empiric = câte din placebo au |t| ≥ |t| al listei. Asta se scrie în jurnal.
  - Abia după pasul 1 vine rularea întreagă.
- **O singură verificare de robustețe, fără verdict:** intrarea la bara următoare (+4 h), ca să se vadă dacă rezultatul ține fără intrare pe loc.
- **Fără alte variante.** Orice abatere se scrie în jurnalul probei, cu ora, inclusiv variantele care pică (`docs/cercetare/2026-12-02-trend-puternic.md`).
- **După rulare:** auditul de autenticitate (privire în viitor, supraviețuire, costuri, umpleri), apoi o revizie independentă. Abia după ele cifrele se îngheață în modul.

## 9. Urmărirea înainte (pe viu)

Urmează tiparul `tura-monede-bot` (urmărirea și proba regulii), cu reparațiile din auditul de pe 26.11.

- **Notarea:** o dată pe zi, cu lista socotită pe bara de 00:00 UTC, care se închide la 04:00 UTC (06:00 ora României, iarna). E același moment ca în probă. Dacă lista acelei bare n-a apucat să fie socotită până la 08:00 UTC, ziua se sare și se numără.
  - Se notează lista (≤ 20: moneda, partea, scorul, prețul de intrare = închiderea barei de decizie) și prețurile de intrare ale întregului univers.
  - Totul se ține pe discul colectorului (`data/trend-puternic-urmarire.json`), cel mult 400 de zile judecate.
- **Judecata la 7 zile:**
  - Prețul de ieșire e închiderea barei de la +42, citită de pe discul de bare, nu „prețul din momentul judecății”.
  - **Moneda ieșită între timp din primele 100:** discul ei nu mai e ținut la zi de clasament. Tura îi aduce coada cu `klines4h` din colector, care face o cerere incrementală. Pentru asta e excepția de la §3: estimez cel mult ~20 de cereri Pionex pe zi.
  - **Moneda delistată**, adică lipsă din tickerul PERP, folosește ultima închidere văzută. Se numără și se spune.
  - Funding-ul listei vine din istoricul Pionex al monedei (ultimele 100 de rate), cu cel mult 20 de cereri pe zi. Funding necitit 48 h înseamnă că rândul e „fără funding”, numărat.
- **Pe zi și parte** se țin sumele zilei și numărul de tranzacții, ca media să se poată lua pe tranzacție (regula lui din 23.11):
  - suma listei pe preț, după 0,13%;
  - aceeași sumă după funding;
  - media pieței în aceeași parte, pe preț, după 0,13%, fără funding (spus pe pagină);
  - S_E, la fel ca în §8.
- **Verdictul:** se dă o singură dată, la 26 de ferestre care nu se suprapun (≥ 7 zile una de alta, ~6 luni), și se îngheață.
  - Se socotesc aceleași E și M ca în probă (§8), pe tranzacție, cu IC 97,5% din sumele pe ferestre (metoda delta, t cu 25 de grade).
  - Cele patru verdicte sunt la fel ca în probă: „merge”, „ajută, dar pierde”, „nu ajută” și „n-am aflat”.
  - **Hotărârea lui după demo (04.12.2026, „ok”, scrisă înainte de prima notare): fără poartă.** Condiția de pe EXPLORARE din §8 nu intră pe viu, iar verdictul stă doar pe cele 26 de ferestre. Pe Short, un „merge” sau un „ajută, dar pierde” pe viu cerea atunci o confirmare în plus, scrisă doar ca notă pe pagină (în placebo, IC-ul de pe Short a ieșit puțin prea îngust); din 05.12.2026 e regula de mai jos.
  - **Regula de Short (I-994, el: „fa tot”, 05.12.2026; scrisă în jurnalul cercetării după prima notare pe viu și înainte de prima judecată pe viu, cel mai devreme 12.12.2026).** La 26 de ferestre, pe Short, „merge” și „ajută, dar pierde” se țin doar cu t = Ê / SE peste 3,1, pe aceleași 26 de ferestre ca verdictul (cuantila 98,75% a placebo-ului înghețat pe câte 26 de joi de test, 3,057, rotunjită în sus; la t-ul obișnuit de 2,385 placebo-ul dă un astfel de verdict pe Short în 4,2% din liste, față de nominalul de 1,25%; cu 3,1, în 1,2% în medie, dar pe blocurile din 2026 până la 2,8%, mai ales „ajută, dar pierde”; „merge” singur, verdictul pe bani, sub 1% în fiecare bloc; varianta 3,5, cu fiecare bloc sub 1,25%, i se arată lui la demo, cu prețul ei). Verdictul brut rămâne scris; tura îngheață lângă el t-ul și pragul, iar pagina arată sub el „NECONFIRMAT PE SHORT” (de ținut drept „n-am aflat”) sau că regula e trecută. Prețul: efectul minim pe care îl vede verdictul pe Short crește de 1,22 ori. Pe Long nicio schimbare („peste 0” fals 0,5%, sub nominal). Cifrele: scripts/cercetare-v100404-prag-short-26.mjs și rândul I-994 din docs/cercetare/2026-12-02-trend-puternic.md.
  - Până atunci apar doar cifrele și puterea la 26 de ferestre, față de același prag de 0,13 pp.
- **Abaterea de la probă (prag scris acum):** de la 8 ferestre, dacă media probei pentru listă iese din IC 95% al urmăririi, apare rândul „lista pe viu se abate de la probă”.

## 10. Constrângerile casei

- **Lucrul:** în copia de lucru a sesiunii (`copie-de-lucru.mjs porneste trend-puternic`), niciodată în principal. Un singur commit și o singură livrare.
- **Versiunea:** BUILD_INFO `li403`, `versiune.js`, `package.json`, `index.html` de 4 ori, `sw.js` CACHE și APP_SHELL. Colectorul trece la v101.219.
- **Ordinea lucrului:**
  - testele întâi (`proba-v100403-trend-puternic.mjs`, văzută picând), apoi mutațiile (`mutatii-v100403.json`);
  - probele vechi potrivite (grupurile, `pas()`, versiunea pe sută);
  - lanțul întreg o singură dată, înainte de commit.
- **Textele:** în română, cu „Long / Short”, o zecimală, virgulă și „−”. Numărătorile se scriu prin `TextRo.cate`.
- **Livrarea:**
  - DEMO cu poze la 412 și 1440, înainte și după, aștept „ok”-ul lui și abia apoi fac commit-ul;
  - livrarea între 19:00 și 22:15, cu `livreaza` și serverul copiei pe 8788;
  - pe VPS cu `vps-livrare-318.ps1`, apoi verificarea pe viu.
- **Rândurile noi din Sugestii** se pun la coada lui `sugRanduri`. Funcțiile noi NU intră în felia dintre `sugDeseneaza` și `sugPorneste`, iar cheile `trend`, `dir` și `mbot` sunt ocupate. Cheia propusă e `trp`.

## 11. Hotărârile mele (le poate schimba)

1. Pragul „puternic” = scor ≥ 8, adică printre cele mai drepte 30% din istoric.
2. Cele 20 de rânduri sunt din ambele părți la un loc, nu 10 pe parte. Într-o piață care cade toată, pot fi 20 de Short.
3. Monedele care revin pe 3 zile nu intră.
4. Universul e format din primele 100 Pionex PERP după volum, cu cel puțin 1 M pe zi.
5. Avertismentul „ai deja un bot pe moneda asta”, ca la Monede de bot.
6. Proba pe prețurile Pionex, cu funding-ul Binance (Pionex nu păstrează funding pe 2 ani) și verificarea funding-ului pe ultimele ~16 zile.
7. Verdictul pe bani se ia pe tranzacție, nu pe media zilei, după regula ta din 23.11. Partea „peste piață” se socotește pe preț, fără funding, pentru că lista și piața plătesc același cost. Partea „banii listei” se socotește cu funding.
8. Pragul care ar conta pe bani e de 0,13 pp pe tranzacție, adică un comision, ca la proba regulii din 27.11. Sub prag, proba spune „așa nu poate răspunde”.
9. La urmărire, monedele ieșite din primele 100 își iau prețul de ieșire cu o cerere de bare. Estimez ~20 de cereri pe zi.

**Verificarea constructorului (02.12, ~21:15)** a pus 4 întrebări. Toate s-au rezolvat cu regulile casei sau cu hotărârile 7–9 de mai sus. Niciuna nu cerea o alegere de-a lui.
- **Prețul de ieșire pentru monedele ieșite din top:** hotărârea 9.
- **Regula verdictului spusă exact, cu semnul, „sub piață” și calibrarea:** §8.
- **Verdictul pe săptămâni egale sau pe tranzacție:** hotărârea 7, adică regula lui.
- **Pragul pentru putere:** hotărârea 8.

## 12. Rămân la latitudinea celui care construiește

- numele exacte ale funcțiilor;
- forma JSON a cheii KV și a fișierului de urmărire;
- textele exacte, în convențiile casei;
- emoji-ul titlului;
- cum se împart probele pe secțiuni.

Orice alegere care schimbă ce vede el sau o cifră pe bani se întoarce la el.
