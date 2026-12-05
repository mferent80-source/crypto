# Proba „Trend puternic acum” (v100.403): trendurile cu scor mare continuă 7 zile?

**Regulile sunt scrise pe 02.12.2026, la 22:42 (ceasul), înainte de orice calcul pe date.** Datele au fost descărcate între 21:50 și 22:38
cu `scripts/studiu-v100403-date.mjs`, care e orb la rezultat: aduce bare și rate și verifică golurile. Din ele n-am calculat încă nimic: niciun ER,
nicio listă, niciun câștig.

Amprentele datelor (sha256):

| fișierul | sha256 |
|---|---|
| `scripts/studiu-v100403-date.mjs` | `2dcca8a73eeef1256647b7cfe0b17f72e02cafcc4d3acfe9124e3e5d13be998a` |
| `data/studiu-tp-cache/manifest.json` (sha256-ul fiecăruia din cele 699 de fișiere e înăuntru) | `58281d70867a357a46c78bfc4d5e00522a973ca0e71f49a01bb0e8b595760ed4` |
| `data/studiu-tp-cache/harta.json` | `1162708614d7aa192e5a6906265c86a575161a9dc216af87a70d6e56d559f1a8` |

Scriptul probei (`scripts/studiu-v100403-trend-puternic.mjs`) e scris după regulile de mai jos. Amprenta lui se trece la capitolul 15, „Rândurile rulărilor”, înainte de prima rulare pe date. Până atunci a rulat doar pe lumi prefăcute.

**Cuprinsul cerut de planul de lucru** (capitolul → unde e în jurnal):

| capitolul | secțiunea |
|---|---|
| 1. Ipoteza și priorul | „De unde vine întrebarea”, „Ipoteza și cine e de partea cealaltă” |
| 2. Datele, strâmbătura supraviețuitoarelor | „Datele” |
| 3. Universul pe zi | „Universul pe zi” + Lămuriri (ordinea) |
| 4. Măsura și lista | „Măsura, scorul, lista” |
| 5. Tranzacția | „Ziua de decizie și tranzacția” + Lămuriri (fereastra funding-ului, piața) |
| 6. Jumătățile, embargoul, joile | „Jumătățile și eșantionul” |
| 7. Verdictul | „E, M și intervalul”, „Verdictul (unul pe parte)”, „Cifrele de pe pagină” |
| 8. Puterea | „Puterea” |
| 9. Placebo și rezerva | „Calibrarea (placebo)” + Lămuriri (p empiric) |
| 10. Sensibilitatea | „Sensibilitatea” |
| 11. Verificarea funding-ului | „Verificarea funding-ului Pionex față de Binance” |
| 12. Auditul | „Auditul” |
| 13. Încercările | „Încercările” |
| 14. Ce oprește rularea | „14. Ce oprește rularea” |
| 15. Rândurile rulărilor | „15. Rândurile rulărilor” |

## De unde vine întrebarea

Cererea lui (02.12.2026, 19:45:35): „in radar vreau sa pui in sugestii cu scor de la 1-10 primele 20 de monezi in trend puternic de pe pionex si
directia lui”. Pe 20:16:30 a ales varianta B: lista plus o probă istorică, cu cifra probei lângă fiecare scor. Designul a fost aprobat la 20:45:12
(`docs/superpowers/specs/2026-12-02-trend-puternic-design.md`). Lista îl ajută să aleagă moneda și partea pentru un bot Pionex.

## Ipoteza și cine e de partea cealaltă

**Mecanismul:** momentum pe serie, pe 1–4 săptămâni. O monedă care a mers drept 14 zile ar continua încă 7 zile, pentru că:
- cine prinde vârful sau fundul vinde, respectiv cumpără, prea devreme;
- lichidările în lanț împing prețul în aceeași parte;
- informația se răspândește încet.

Cei de partea cealaltă sunt cei care merg contra trendului și cei forțați să închidă.

**Priorul e slab.** Pe datele lui, ideea a ieșit ban de mai multe ori:
- 03.11, momentum pe 28 / 91 / 182 de zile: nedovedit, 6 încercări din 6;
- 07.11, direcția pe 7 zile: n-am aflat, 4 încercări;
- 26.11, „Monede de bot”: la ER ≥ 0,25 a continuat 43 din 100, 6 încercări.

Un „n-am aflat” sau un „nu ajută” e deci un rezultat la fel de bun ca un „merge”. Scorul de pe pagină măsoară cât de drept merge prețul ACUM, nu
șansa de câștig, oricare ar fi verdictul.

## Datele

- **Prețurile:** barele de 4 h Pionex PERP (închiderile), de la 18.11.2024 00:00 până la 02.12.2026 04:00 UTC (ora deschiderii). Acolo rulează boții lui.
- **Funding-ul:** istoricul Binance USDT-M, de la 25.11.2024. Pionex păstrează doar ultimele 100 de rate (~16 zile).
- **Universul de pornire:** perpetuele Pionex de AZI. Din cele 498 au fost scoase:
  - 142 nu sunt crypto (acțiuni și mărfuri tokenizate);
  - 19 n-au perpetuă pe Binance;
  - 1 stabilă;
  - 4 au nume ne-ASCII.

  Rămân **332 de perechi**. Toate au barele complete, fără niciun gol. 175 dintre ele încep după 18.11.2024, adică au fost listate mai târziu.
- **Volumul barei** Pionex e în monedă: volume × close ≈ `amount` din ticker pe primele 5 (raport 0,68–1,18). Volumul în USDT = volume × close.
- **Volumul raportat** (scris la 03.12.2026 00:44:52, înainte de amprentă): volumul e cel raportat de Pionex; în crypto poate fi umflat (wash trading), deci universul (top 100), filtrul de 1 M și raportul de umplere de la audit sunt optimiste.
- **Strâmbătura supraviețuitoarelor:** intră doar monedele care sunt AZI pe Pionex. Cele delistate între timp (de regulă cele care au căzut) lipsesc.
  - La **Short** cifra iese mai proastă decât a fost: lipsesc tocmai monedele care au căzut până la capăt.
  - La **Long** cifra iese mai bună.

  Pagina spune asta.

## Regulile (fixate ACUM, fără variante)

### Măsura, scorul, lista

Formulele sunt cele din designul aprobat, §5, aplicate pe închiderile barelor.

**Măsura**
- **ER 14 z** = (ultima − prima) / Σ|pași| pe ultimele 85 de închideri, consecutive, cu pas fix de 4 h. Dacă au un gol, moneda nu se măsoară în ziua aceea.
- **ER 3 z** = aceeași formulă pe ultimele 19 închideri.
- **Partea** = semnul lui ER 14 z (+ Long, − Short).
- **„În trend”** = semn(ER 14 z) × ER 3 z ≥ 0.

**Scara scorului**
- Are 9 praguri: `GridCalcul.percentila(v, p)` (interpolare liniară), pentru p = 0,1 … 0,9.
- v = |ER 14 z| al TUTUROR perechilor (zi, monedă) din universul zilelor de decizie din EXPLORARE, adică toate zilele < mij, nu doar joile.
- Lămurire: „primul an” din design înseamnă această jumătate.
- Scorul = 1 + câte praguri ≤ |ER 14 z|. Ia valori de la 1 la 10.

**Lista zilei**
- Intră monedele „în trend”, cu scor ≥ 8 și volumul ultimelor 6 bare ≥ 1 M USDT.
- Se ordonează după |ER 14 z| descrescător, apoi după simbol.
- Se iau primele 20, din ambele părți la un loc.

### Universul pe zi

O monedă intră în universul zilei dacă îndeplinește toate condițiile:
- e crypto (`GridCalcul.eCrypto`, după `invataNuCrypto(nuCryptoDupaForma(simboluri))`);
- nu e stabilă (`Agitate.STABILE` și `EXCLUSE` din `tura-caderi.mjs`);
- are perpetuă Binance (lista de azi);
- are 85 de bare închise consecutive care se termină la bara de decizie;
- e pe locul ≤ 100 după Σ (volume × close) pe ultimele 42 de bare;
- volumul ultimelor 6 bare e ≥ 1 M USDT.

Scris la 03.12.2026 00:44:52, înainte de amprentă: volumul e cel raportat de Pionex; în crypto poate fi umflat (wash trading), deci universul (top 100), filtrul de 1 M și raportul de umplere de la audit sunt optimiste.

### Ziua de decizie și tranzacția

**Ziua de decizie** e bara care se deschide la 00:00 UTC. Decizia se ia la închiderea ei, la 04:00 UTC. Zilele merg din 02.12.2024 până în 25.11.2026, adică 724 de zile.

**Intrarea** = închiderea barei de decizie.

**Ieșirea** = închiderea barei cu t = t_dec + 42 × 4 h, EXACT.
- Dacă bara lipsește, se ia cea mai apropiată bară de dinainte, cel mult 6 bare în urmă și după intrare.
- Dacă nici ea nu există, tranzacția se scoate și se numără.

**Rezultatul pe preț:** r_preț = s × (C₄₂ / C₀ − 1) − 0,0013, cu s = +1 la Long și −1 la Short. Costul de 0,13% e cel al casei (Proba 13, `PROBA_REGULA.cost`).

**Funding-ul:** fund = Σ ratele Binance cu fundingTime în (t0, t0 + 7 z], unde t0 e ora închiderii barei de decizie.
- fundingTime se rotunjește la ora întreagă înainte de comparație.
- Rezultatul după funding: r_tot = r_preț − s × fund.
- **„Acoperit”:** istoria Binance a monedei are o rată cu fundingTime ≤ t0 ȘI una cu fundingTime ≥ t0 + 7 z − 8 h. Plus regula golului, scrisă la 03.12.2026 00:36:09 („Lămuriri”).
- O tranzacție neacoperită intră în E (doar preț), iese din M și din cifrele „după funding” și se numără.

**„A continuat”** = r_tot > 0.

**Piața**, pe zi și parte: m_zi = media lui r_preț, cu semnul părții, pe TOT universul zilei. Dacă universul e gol, ziua sare și se numără.

### Jumătățile și eșantionul

- **mij** = zile[floor(724 / 2)] = zile[362] = **29.11.2025**.
- **EXPLORARE** = zilele < mij.
- **TEST** = zilele ≥ mij.
- **Eșantionul** pentru cifre și verdict = zilele cu ziua epocii % 7 = 0 (joile), ca la studiul din 26.11, separat pe fiecare jumătate.
  - EXPLORARE: 52 de joi. Prin embargo se scot joile a căror ieșire (zi + 7 z) trece de mij; se numără și se scriu.
  - TEST: 51 de joi.

### E, M și intervalul

Pe fiecare parte și pe fiecare joi k din eșantion se socotesc trei mărimi:
- S_E,k = Σ (r_preț − m_zi) pe tranzacțiile listei din ziua aceea;
- S_M,k = Σ r_tot, doar pe tranzacțiile acoperite;
- n_k = numărul tranzacțiilor.

Din ele ies cele două cifre:
- **E** = Σ S_E / Σ n, cât a fost lista peste piață pe tranzacție;
- **M** = Σ S_M / Σ n_acoperite, banii listei pe tranzacție.

**Abaterea** se ia prin metoda delta: Var = Σ (S_k − est × n_k)² / ((K − 1) × K × n̄²), cu n̄ = Σ n / K.
- K = joile cu n_k ≥ 1 pe partea aceea. Zilele cu n_k = 0 nu intră.
- Gradele de libertate = K − 1.
- Dacă K < 5: fără interval, verdict „n-am aflat”, cu motivul „prea puține zile”.

**Intervalul:** IC 97,5% pe două părți = est ± cuantilaT(0,9875; K − 1) × SE.
- cuantilaT e cuantila Student EXACTĂ: bisecție pe funcția de repartiție, prin beta incompletă.
- Sunt 2 încercări (Long și Short), deci alfa 0,025 pe parte.

### Verdictul (unul pe parte)

| verdict | condiția |
|---|---|
| „merge” | IC(E) > 0 și IC(M) > 0 pe TEST, iar E > 0 pe EXPLORARE |
| „ajută, dar pierde” | IC(E) > 0, IC(M) nu e peste 0, iar E > 0 pe EXPLORARE |
| „nu ajută” | IC(E) < 0 pe TEST și E < 0 pe EXPLORARE |
| „n-am aflat” | orice altceva |

### Puterea

**Pragul pe bani: 0,13 pp pe tranzacție**, adică un comision. E același prag ca la proba regulii din 27.11.

mde = (cuantilaT(0,9875; nT − 1) + cuantilaT(0,80; nT − 1)) × SE × √(K / nT), cu **nT = K**, adică joile de TEST ale probei. Designul, §8, cere puterea lui E din probă.

> **Îndreptat la 22:55, înainte de orice calcul.** La 22:42 scrisesem „nT = 26 de ferestre ale urmăririi”. Aceea e puterea urmăririi pe viu (design §9), pe care o socotește tura din datele ei, nu puterea probei.

Intervalul lui mde:
- lo = mde × √((K − 1) / χ²₀,₉₇₅;K−1);
- hi = mde × √((K − 1) / χ²₀,₀₂₅;K−1);
- χ² se ia prin aproximația Wilson–Hilferty.

Rezultatul:
- „poate” dacă hi ≤ 0,0013;
- „nu poate” dacă lo > 0,0013;
- altfel „la limită”.

### Cifrele de pe pagină (descriptive, NU verdicte)

Sunt 6 celule: partea (Long, Short) × scorul (8, 9, 10), doar pe TEST, doar pe joi. Pentru fiecare celulă se arată:
- câte din 100 au continuat (r_tot > 0);
- câștigul mediu r_tot pe tranzacție;
- **piața în aceleași zile:** aceleași două cifre pentru tot universul zilei, pe aceeași parte, ponderate cu tranzacțiile celulei din fiecare zi (la fel ca celula);
- IC 95%, cu același estimator pe joi și cuantilaT(0,975; K − 1). Dacă celula are K < 5, fără interval.

### Calibrarea (placebo), ÎNAINTE de prima privire la listă

**Cum se rulează**
- Comanda: `--doar-placebo`, 1.000 de rulări, mulberry32 din `scripts/lib/mc-regim.mjs`, sămânța 20261202.
- În fiecare rulare se trag la întâmplare listele pentru TOATE joile din AMBELE jumătăți: aceeași zi, aceeași parte și același n_parte(zi) ca lista reală, fără întoarcere, din universul zilei.
- Se aplică ACEEAȘI funcție de verdict.

**Ce iese**
- Comanda tipărește doar calibrarea, nu cifrele listei.
- Rata pe parte = rulările cu verdict ≠ „n-am aflat”, împărțite la 1.000. Trece dacă e **≤ 3,5%** pe fiecare parte: 2,5% plus două abateri ale simulării.
- **Rezerva**, doar dacă o parte pică: verdictul acelei părți se ia din p empiric pe două părți pentru t_E pe TEST (|t_E placebo| ≥ |t_E real|). M rămâne pe IC-ul t. Asta se scrie aici, cu ora.

**Pentru ce trebuie n_parte(zi) înainte de rulare**
- Placebo are nevoie de numărul tranzacțiilor listei reale pe zi și parte. Rularea îl socotește intern, dar tipărește doar calibrarea.
- Numărul acesta nu e un rezultat pe bani: spune câte monede sunt în trend puternic, nu ce au făcut după.

### Sensibilitatea (una singură, fără verdict)

Intrarea la bara +1 (închiderea de la 08:00 UTC) și ieșirea la +43. Restul rămâne neschimbat. Se scriu E, M și IC-urile, ca să se vadă dacă rezultatul ține și fără intrarea pe loc.

### Verificarea funding-ului Pionex față de Binance

**Monedele:** primele 30 după `amount` pe 24 h, cu ultimele 100 de rate Pionex.

**Cifra unei monede**
1. Se ia intervalul acoperit de ratele Pionex.
2. Se taie în ferestre întregi de 7 zile (a, a + 7 z], socotite înapoi de la ultima oră comună celor două surse: min(ultima rată Pionex, ultima rată Binance). Fiecare fereastră are a ≥ max(prima rată Pionex, prima rată Binance).

   > **Îndreptat la 22:55, înainte de orice calcul.** La 22:42 scria „înapoi de la ultima rată”. Ratele Pionex merg până la 02.12 16:00–20:00 UTC, iar cele Binance se opresc la 08:00, capătul cache-ului. O fereastră care trece de 08:00 ar fi avut ratele Pionex fără perechea lor Binance. Pașii Pionex văzuți în date sunt de 8 h la monedele mari (100 de rate ≈ 33 de zile), de 4 h la celelalte (≈ 16 zile) și de 1 h la EUL (≈ 9 zile). Toate 30 au cel puțin o fereastră întreagă.
3. În fiecare fereastră se face diferența |Σ Pionex − Σ Binance|, din aceleași ore.
4. Cifra monedei = media acestor diferențe.

Monedele fără nicio fereastră întreagă se scot și se numără.

**Pragul:** dacă mediana pe cele 30 de monede trece de 0,0013, cifrele probei poartă pe pagină avertismentul „funding-ul Pionex diferă de cel din probă”.

**Ce se mai scrie:** mediana diferenței cu semn și potrivirea semnului ratelor.

### Auditul (`--audit`), după rularea întreagă

| verificarea | ce se face / ce se scrie |
|---|---|
| Trunchierea | tăietura imediat după închiderea barei de decizie din 2025-06-01, 2025-12-01 și 2026-06-01 (ziua + 4 h): universul, scorurile și listele zilelor până la tăietură, inclusiv ziua ei, și rezultatele închise înainte sunt identice |
| Viitorul stricat | barele de după 2026-09-01 se umplu cu valori la întâmplare; tot ce era înainte rămâne identic (de la 04:00 UTC, ziua + 4 h: lămurirea de la 03.12.2026 00:36:09) |
| Fiecare joi tăiată | adăugat la 03.12.2026 00:36:09 („Lămuriri”): fiecare joi refăcută din barele închise până la decizia ei; universul, volumele, scorurile și lista ies identice |
| Scara | refăcută doar din barele închise până la mij, iese identică: jumătatea de TEST n-a intrat în scară |
| Îmbinarea funding-ului | pe ora `fundingTime` |
| Barele cu volum 0 | se numără |
| Umplerile | doar la închidere, fără stop sau limită; se scrie cel mai mare raport dintre 10.000 USDT și volumul barei de intrare |
| OHLC | doar închiderile contează; drumul din interiorul barei nu se folosește, pentru că nu există stop |
| Reconcilierea cu umpleri reale | nu se aplică: lista nu dă ordine |

Scris la 03.12.2026 00:44:52, înainte de amprentă: volumul e cel raportat de Pionex; în crypto poate fi umflat (wash trading), deci universul (top 100), filtrul de 1 M și raportul de umplere de la audit sunt optimiste.

### Încercările

- Pe aceeași idee, înainte: 03.11 — 6 · 07.11 — 4 · 26.11 — 6.
- Acum: **2 verdicte** (Long, Short) și **1 sensibilitate fără verdict**.

**Ce nu se încearcă:**
- alt prag de scor;
- alt orizont;
- alt univers;
- alt cost;
- altă metodă a scării.

Orice abatere se scrie cu ora, inclusiv variantele care pică: cele de dinainte de amprentă aici, la „Abateri”; cele de după, ca rânduri la capitolul 15.

## Abateri

- 02.12.2026 22:55:50 · două îndreptări de text, ambele ÎNAINTE de orice calcul (încă nu există niciun ER, nicio listă, niciun câștig):
  1. Puterea: nT = K, joile de TEST. Așa cere designul §8; la 22:42 scrisesem din greșeală nT = 26.
  2. Verificarea funding-ului: ferestrele se socotesc înapoi de la ultima oră COMUNĂ celor două surse. Binance se oprește la capătul cache-ului, 08:00.

  Niciuna nu atinge regula verdictului.

## Lămuriri față de planul de lucru (`docs/superpowers/plans/2026-12-02-trend-puternic.md`)

**Ordinea universului.** Întâi locul ≤ 100 după volumul pe 42 de bare, printre perechile cu bara zilei. Apoi volumul ultimelor 6 bare ≥ 1 M. Apoi cele 85 de închideri consecutive. E ordinea turei pe viu (primele 100 după volum, apoi filtrele). Regulile de mai sus nu spuneau ordinea.

**Scara** se rotunjește la 4 zecimale înainte de folosire. Aceleași numere intră în modul, ca pagina și proba să dea același scor.

**Ce ține de jurnalul acesta, nu de plan:**
- Piața celulelor e ponderată cu tranzacțiile celulei din fiecare zi. Planul spune doar „aceleași pe tot universul acelor zile”; o tranzacție a celulei se compară cu piața din ziua ei.
- `difFunding` = media pe monedă a lui |ΣP − ΣB|, apoi mediana pe cele 30 de monede.

**Amprentele scripturilor** se socotesc pe textul cu sfârșit de rând LF (CRLF normalizat). Astfel aceeași sursă dă aceeași amprentă în orice copie.

**Scrise la 02.12.2026 23:16:30, tot înainte de orice calcul pe date** (încă niciun ER, nicio listă, niciun câștig din cache-ul real):
- **Fereastra funding-ului** se termină la închiderea barei de ieșire folosite efectiv. Așa e în plan; regula de la 22:42 spunea t0 + 7 z. Datele au 0 goluri, deci ieșirea e mereu bara +42 și fereastra e mereu (t0, t0 + 7 z]. Acoperirea se judecă pe aceeași fereastră.
- **Piața zilei** = media lui r_preț pe monedele universului care AU ieșire. O monedă fără ieșire n-are r_preț. Cu 0 goluri, sunt toate monedele universului. Placebo trage din aceleași monede.
- **p empiric** (rezerva placebo) = (1 + câte |t_E placebo| ≥ |t_E real|) / (1 + rulările care au t_E). Nu iese niciodată 0 (Phipson și Smyth, 2010). Planul scria „câte / 1.000”; varianta asta e cel mult la fel de îngăduitoare.
- **Trunchierea din audit** taie imediat după închiderea barei de decizie a zilei (ziua + 4 h), cum cere planul. Probat pe o lume prefăcută: cu tăietura la 00:00, o măsură care vede bara de DUPĂ decizie scapă; cu tăietura la ziua + 4 h, e prinsă.
- **Auditul verifică și scara:** refăcută doar din barele închise până la mij, trebuie să iasă identică.
- **Funding-ul socotit de mână:** 20 de tranzacții DIFERITE ale listei (din joi), trase cu mulberry32(404) fără întoarcere.
- **Scara în EXPLORARE** e făcută din toată jumătatea, deci și din zile de după ziua scorului. Nu folosește niciun rezultat (doar |ER 14 z|) și servește doar semnului lui E pe EXPLORARE. Verdictul se judecă pe TEST, unde scara e în întregime de dinainte.
- **Proba cap-coadă pe o lume PREFĂCUTĂ** (scratchpad-ul sesiunii, `e2e-lume.mjs`: 26 de perechi mulberry32, nicio dată reală): toate modurile merg, iar porțile opresc unde trebuie. Timpii: întreagă 10 s, placebo 16 s, audit 95 s. Placebo calibrat: 1,3% Long, 1,9% Short. Cifrele lumii prefăcute nu spun nimic despre listă: arată doar că lanțul merge.

**Scrise la 03.12.2026 00:36:09, după revizia adversarială a scriptului (3 revizori pe unghiuri diferite + un sceptic care le-a verificat; doar pe lumi prefăcute), tot înainte de amprentă și de orice calcul pe date.** Au fost 13 constatări: 12 confirmate, una respinsă de sceptic (11). Niciuna n-a găsit o cifră greșită: toate țineau de pază sau de afișare. Ce s-a schimbat:
- **Auditul vede și volumele** (constatarea 1). Universul se compară cu tot cu volumul pe 6 bare și pe 42. O fereastră de volum mutată cu o bară în viitor trecea până acum. Pe lumi prefăcute, auditul spunea TRECE în 2 din 10, deși greșeala schimba 14–22 din 103 joi.
- **Fiecare joi se taie la ziua + 4 h** (constatarea 1, varianta tare). Pe lângă cele 3 tăieturi, fiecare joi se reface din barele închise până la decizia ei, iar universul, volumele, scorurile și lista trebuie să iasă identice. Până acum, o privire de o bară se vedea doar în cele 3 zile ale tăieturilor.
- **Viitorul stricat începe la 01.09.2026, 04:00 UTC**, adică ziua + 4 h (constatarea 2), nu la 00:00. Altfel ultimele 5 bare de după decizia din 31.08 rămâneau adevărate, iar o privire de 1–5 bare trecea.
- **Bara de ieșire cu volum 0 se numără** (constatarea 4), lângă bara de intrare și ferestrele de 42 de bare.
- **„Acoperit” cere și să nu fie niciun gol** (constatarea 12). Două rate la rând la peste 8 h 30 min, cu a doua după t0 și prima cel târziu la t1 − 8 h ⇒ neacoperit: tranzacția iese din M și se numără. Până acum, un gol din mijlocul ferestrei trecea drept acoperit, cu suma funding-ului prea mică. Regula stă în modul (`fundingFereastra`, `PRAGURI.golFunding`), deci o folosește și urmărirea pe viu. `--date` numără orb golurile Binance (doar orele ratelor). Tabelul verdictelor (§8) rămâne același.
- **Potrivirea semnului se socotește pe rate, oră cu oră** (constatările 3 și 13), cum scrie la „Verificarea funding-ului”. Codul o socotea pe sumele de 7 z. Cifra e doar descriptivă.
- **Amprentele acoperă și modulul, și `grid-calcul.js`** (constatarea 10). O parte din reguli stă acolo: costul, ER-ul, lista, ieșirea, funding-ul, raportul, verdictul, puterea, percentila scării. Din modul rămân afară doar două lucruri, pentru că nu ating nicio cifră a probei: rândurile SCARA / PROBA (înghețarea din Sarcina 3) și textele paginii. Modulele se încarcă doar din copia scriptului, deci o variabilă RAD_PROBA rămasă în shell nu le mai poate muta.
- **Amprenta datelor** = lista ordonată [fișier, sha256] din manifest (constatările 6 și 9). Poarta 3 o compară cu jurnalul. Placebo-ul, rularea întreagă și auditul o poartă cu ele, iar porțile 4–5 cer aceleași amprente și aceleași date („… lipsă (alt cache)”, „… lipsă (alt modul)”).
- **Rândurile amprentelor** (constatarea 5): întâi rândul datat al capitolului 15, apoi fiecare amprentă singură pe rând. Rândurile sunt, în ordine: `- sha256 studiu:`, `- sha256 modulul trend-puternic.js:`, `- sha256 grid-calcul.js:`, `- sha256 fișierele datelor:`, `- sha256 scriptul de date:`, `- sha256 manifest:`. Ultimul e `- sha256 jurnal (până la rândul ăsta):`, socotit pe tot textul de deasupra lui. Poarta 3 citește ULTIMUL rând al fiecărei amprente.
- **Consola tipărește în plus** IC-ul lui M la sensibilitate și joile: EXPLORARE, TEST și embargoul cu data (constatarea 8). E doar afișare.
- **Placebo: o cifră în plus, doar descriptivă** (constatarea 11, respinsă de sceptic ca defect). Se tipărește și cât de des IC(E) pe TEST exclude 0, adică calibrarea intervalului (nominal 2,5%). Poarta rămâne exact cea scrisă: verdictele ≠ „n-am aflat” ≤ 3,5% pe parte. Nominalul verdictului e mai mic (~1,25%), pentru că verdictul cere și semnul de pe EXPLORARE. Poarta mărginește tocmai rata de fals pozitive a verdictului, care e cea care contează pentru bani. Calea verdictului nu se schimbă.
- **Textul paginii pe o parte cu K < 2** (constatarea 7) e în modul, nu în studiu. Îl repară pasul 1.9 al planului (testul A14b).
- **Proba: 30 / 30.** Teste noi: A16b, A22b, A26b, A26c, A27b. A24 are o aserțiune în plus. A16 are în fereastră rate de 0 la 8 h, ca să nu aibă gol; suma rămâne 0,006. Lumea prefăcută, rulată cap-coadă, dă aceleași cifre ca la 23:16 (amprenta PROBA 2d606e011f3d79ed).

**Scrise la 03.12.2026 00:44:52, tot înainte de amprentă și de orice calcul pe date** (pașii planului 1.9, 2.1b, 2.4b și 2.5, care cer să fie gata înainte de amprentă):
- **Textele modulului** (pasul 1.9, doar partea de texte, deci amprenta regulilor modulului rămâne aceeași):
  - verdictul unei părți fără E spune verdictul („N-AM AFLAT - prea puține zile”), nu „în lucru”;
  - urmărirea pe viu spune cum e socotită piața și puterea la 26 de ferestre și numără monedele pieței fără preț;
  - `cate` are, fără TextRo, aceeași formă ca TextRo.cate.
- **Testele noi:**
  - A14b și A14c pentru texte;
  - A28 pentru media pe tranzacție, numitorul lui M și piața celulelor ponderată.
  - A28 a trecut din prima: studiul era deja corect.
- **Proba: 33 / 33.**
- **Mutațiile** (`scripts/date/mutatii-v100403.json`): 13 greșeli plantate dinadins, 10 în modul și 3 în studiu. Toate 13 au fost prinse, fiecare de testul prevăzut de plan. Amprentele codului sunt aceleași înainte și după.
- **Volumul raportat:** fraza despre wash trading e scrisă la capitolele 2, 3 și 12.
- **Poarta 4** se judecă acum înaintea socotelilor, deci o rulare întreagă fără placebo se oprește imediat. Regula e aceeași, doar se aplică mai devreme.
- **Rândurile amprentelor** poartă etichetele planului (2.6): `- sha256 scriptul de date (text LF):` și, ultimul, `- sha256 jurnal (până la rândul ăsta, text LF):`. Celelalte rânduri sunt cele scrise la 00:36:09.

## 14. Ce oprește rularea

**Porțile scriptului** (codul 2, cu motivul tipărit):
1. `manifest.json` lipsă ⇒ „manifest lipsă”; `complet` ≠ adevărat ⇒ „cache incomplet”.
2. Un fișier al cache-ului cu alt sha256 decât în manifest ⇒ „cache schimbat”.
3. Amprenta scriptului ≠ ultimul rând „- sha256 studiu:” din jurnalul acesta ⇒ „scriptul s-a schimbat după pre-înregistrare”. Poarta privește toate modurile, afară de `--date` (inventarul, orb la rezultat). Lărgită la 03.12.2026 00:36:09, după revizie: la fel pentru partea de reguli a modulului, pentru `grid-calcul.js` și pentru fișierele datelor; un rând lipsă ⇒ „lipsește rândul …”.
4. Rularea întreagă fără placebo, sau cu un placebo făcut de alt script ⇒ „placebo lipsă”. Lărgită la 03.12.2026 00:36:09: și placebo-ul făcut cu alt modul sau pe alte date.
5. `--audit` fără rularea întreagă, sau cu una făcută de alt script ⇒ „rularea întreagă lipsă”. Lărgită la 03.12.2026 00:36:09: și rularea făcută cu alt modul sau pe alte date.

Porțile 1–2 ⇒ se așteaptă datele, nu se rulează nimic.

**De la primul rând „- sha256 studiu:”, jurnalul se scrie DOAR la capăt** (rânduri noi la capitolul 15), ca amprentele de deasupra să rămână verificabile.

**Orice schimbare a studiului după rândul „- sha256 studiu:”** e o ABATERE:
- un rând la capitolul 15, care începe cu „ABATERE”: ce, de ce, ora din ceas;
- amprentele noi, tot acolo;
- reluarea de la `--doar-placebo`;
- rularea veche intră la „Încercările”.

**Auditul picat**, sau o revizie care găsește o privire în viitor ori o regulă greșită ⇒ cifrele NU se îngheață în modul. Reparația se face ca abatere. Dacă reparația schimbă o regulă de verdict, întâi se întreabă el: e vorba de bani.

**Verdictul, oricare ar fi, NU oprește lucrul.** Pagina îl arată lângă listă (design §2).

## Ordinea (fiecare pas cu ora, la capitolul 15)

1. Regulile de mai sus; o revizie adversarială a scriptului ÎNAINTE de amprentă (doar pe lumi prefăcute); amprentele.
2. `--date` ⇒ inventarul, orb la rezultat.
3. `--doar-placebo` ⇒ calibrarea.
4. Rularea întreagă ⇒ cifrele și verdictele.
5. `--audit`.
6. O revizie independentă a studiului (agent nou).
7. Abia apoi cifrele se îngheață în `public/lib/trend-puternic.js` (SCARA, PROBA).

## 15. Rândurile rulărilor

Forma unui rând: `- zz.LL.aaaa HH:mm:ss · <pasul> · <rezultatul>` (ora din ceas).

- 02.12.2026 22:42 (fără secunde) · capul și regulile scrise · îndreptările de la 22:55:50 („Abateri”) și lămuririle de la 23:16:30 („Lămuriri”) sunt mai sus, toate înainte de orice calcul pe date
- 03.12.2026 00:46:41 · revizia adversarială a scriptului, înainte de amprentă (3 unghiuri + un sceptic, doar lumi prefăcute) și pașii 1.9, 2.1b, 2.4b, 2.5 ai planului · 13 constatări: 12 confirmate și reparate, 1 respinsă (Lămuriri, 00:36:09); textele, A28 și mutațiile la Lămuriri (00:44:52); proba 33 / 33; mutațiile 13 / 13 prinse; lumea prefăcută cap-coadă dă aceleași cifre, iar porțile opresc unde trebuie
- 03.12.2026 00:46:41 · amprentele, înainte de prima rulare pe date · studiul și grid-calcul.js = sha256 pe textul cu LF; modulul = sha256 pe partea lui de reguli (fără rândurile SCARA / PROBA și fără textele paginii, `partileDeReguli`), cu LF; fișierele datelor = sha256 pe lista ordonată [fișier, sha256] din manifest; scriptul de date și manifestul = pe octeții fișierului; jurnalul = pe tot textul de deasupra rândului lui
- sha256 studiu: 8419880a57b4ba1b2f3852a9dd3413503c192b2c6af95d9c0696cc02a365b4d7
- sha256 modulul trend-puternic.js: 398a03735e377ca2c66cb850b926c9e09454ae7dac7e1b5f3e4046196f1b0144
- sha256 grid-calcul.js: e623cbb29232d4621b6dfe6bd112320e8ad91b6c3988586c12cef7e37fd1180a
- sha256 fișierele datelor: e0c513a379780bf6dc264f913854723e1e1d618fbe0a836fd227c37df324d2f0
- sha256 scriptul de date (text LF): 2dcca8a73eeef1256647b7cfe0b17f72e02cafcc4d3acfe9124e3e5d13be998a
- sha256 manifest: 58281d70867a357a46c78bfc4d5e00522a973ca0e71f49a01bb0e8b595760ed4
- sha256 jurnal (până la rândul ăsta, text LF): 511dc7bff42fb25265c36a2ae3600de8edd01432cc003da599d14e0f36172507
- 03.12.2026 00:46:49 · --date (inventarul, orb la rezultat), codul 0, 1,6 s · 332 de perechi · 1.161.391 de bare de 4 h (prima 18.11.2024, ultima deschisă 2026-12-02 04:00 UTC) · goluri de bare 0 · fără bare 0 · funding Binance complet 332 / 332 (25.11.2024 … 2026-12-02 08:00 UTC) · goluri de funding Binance peste 8 h 30 min: 2, la 2 perechi (tranzacțiile cu golul în fereastră ies din M, numărate) · volumul în monedă (volume × close ≈ amount)
- 03.12.2026 00:47:25 · --doar-placebo (1.000 de liste la întâmplare, mulberry32(20261202)), codul 0, 27,5 s · verdictele placebo ≠ 
- 03.12.2026 00:48:01 · rularea întreagă, codul 0, 23,8 s · VERDICT Long: N-AM AFLAT (E pe TEST −2,4% pe tranzacție, IC 97,5% −6,4% … +1,6%, K 50, n 291; M −2,7%, −8,4% … +3,0%; E pe EXPLORARE +0,8%; continuate 37 din 100; puterea: mde 5,5%, 4,6% … 6,9% ⇒ nu vede un efect de 0,13%; placebo 0,9%) · VERDICT Short: N-AM AFLAT (E +2,1%, −2,3% … +6,4%, K 40, n 202; M +3,6%, −1,1% … +8,4%; E pe EXPLORARE −1,2%, semn opus; continuate 63 din 100; mde 5,9%, 4,8% … 7,6% ⇒ nu; placebo 2,3%) · celulele (descriptive, fără verdict; IC 95%): Long 8 n 72 −9,4% (−16,3% … −2,6%), piața −0,1% · Long 9 n 69 +0,9% (−5,8% … +7,6%), piața −1,9% · Long 10 n 150 −1,1% (−9,0% … +6,9%), piața −1,8% · Short 8 n 43 +4,8% (−1,7% … +11,3%), piața −0,5% · Short 9 n 70 +4,3% (−1,7% … +10,4%), piața −0,2% · Short 10 n 89 +2,5% (−6,4% … +11,3%), piața +2,7% · sensibilitatea (+1 bară): Long E −2,3%, M −2,8% · Short E +2,0%, M +3,3% · funding Pionex față de Binance: difFunding 0,016% pe 7 z (30 de monede), semnul ratelor potrivit în 97 din 100 oră cu oră, fără avertisment · universul pe zi 40,7 (19 … 98), fundNeacoperit 10, faraIesire 0 · scara [0,0201 0,0402 0,061 0,0824 0,1025 0,1262 0,1528 0,1854 0,2328] · amprenta PROBA a7208eca6a27e890
- 03.12.2026 00:52:44 · --audit (pornit 00:48:32), codul 0, 252,6 s · AUDIT: TRECE · trunchierea la ziua + 4 h: 2025-06-01: 182 de zile comparate (diferite 0) · 174 de rezultate închise (diferite 0) | 2025-12-01: 365 de zile (0) · 357 de rezultate (0) | 2026-06-01: 547 de zile (0) · 539 de rezultate (0) · fiecare joi tăiată la ziua + 4 h: 103 joi (diferite 0) · viitorul stricat de la 2026-09-01 04:00 UTC: 639 de zile (diferite 0) · 631 de rezultate închise (diferite 0) · scara refăcută din barele de dinainte de 2025-11-29: identică · funding-ul socotit de mână: 20 verificate, 0 diferite, 26 de rate la ±1 min de capete (rotunjite la oră) · volum 0: la intrare 0, la ieșire 0, în ferestrele de 42 de bare 0 (pe 936 de tranzacții ale listei, în joi) · umplerea a 10.000 USDT față de volumul barei de intrare: maxim 97,4%, median 1,8%, peste 1%: 612 din 936 (proba presupune umplerea la închidere, fără impact: pentru sume mari pe monedele subțiri, cifra e optimistă) · ohlc: „doar închiderile barelor contează (intrare și ieșire la închidere, fără stop sau limită); drumul din interiorul barei nu se folosește” · reconcilierea: „nu se aplică: lista nu dă ordine, nu există umpleri reale de comparat” · amprentele auditului = cele din jurnal (studiu 8419880a…, fișierele datelor e0c513a3…)
- 03.12.2026 00:54:08 · îndreptarea rândului placebo de la 00:47:25: e tăiat după „≠ ”, pentru că PowerShell a luat ghilimelele românești drept capăt de șir. Rândul rămâne cum e (după amprentă jurnalul se scrie doar la capăt); de acum rândurile se scriu din fișier (randuri-din-json.mjs) · textul întreg al rândului de la 00:47:25: --doar-placebo (1.000 de liste la întâmplare, mulberry32(20261202)), codul 0, 27,5 s · verdictele placebo ≠ „n-am aflat”: Long 0,9% · Short 2,3% ⇒ amândouă sub pragul de 3,5%, deci verdictul se judecă pe IC (fără rezerva p empiric) · Long {n-am-aflat 991, ajută-dar-pierde 3, nu-ajută 6} · Short {n-am-aflat 977, merge 17, ajută-dar-pierde 3, nu-ajută 3} · doar descriptiv: IC(E) pe TEST exclude 0 în Long 1,9% · Short 4,2% din rulări (nominal 2,5%): pe Short intervalul e ceva mai îngust decât ar trebui, de spus la revizia 2.11
- 03.12.2026 02:07:40 · 2.11 — revizia independentă (fluxul wi0bix7fj, run wf_27803b7a-3e6, ~62 min; 4 unghiuri — reproducerea independentă cu cod propriu, privirea în viitor și datele, statistica, regulile și amprentele —, fiecare cu un sceptic care a încercat să răstoarne constatările; autoritatea: designul §8 și brief-ul §6, „planul și jurnalul pot să fi pierdut ceva”) · NIMIC BLOCANT: nicio privire în viitor, regulile = cele de dinainte de amprentă, nicio cifră greșită. Răspunsurile la întrebările planului (fiecare cu dovada în dosarele revizorilor): 1 privire în viitor: NU (volumele pe 42 și 6 bare, ER-ul, scara doar din zilele < mij, embargoul, funding-ul doar în (t0, t1], piața aceleiași zile, placebo pe universul aceleiași zile) · 2 supraviețuirea: există și e scrisă (universul = cele 332 de perechi listate azi) · 3 costul: DA, 0,0013 ca fracție, o dată pe tranzacție, și în listă, și în piață · 4 funding-ul pe fereastra corectă: DA ((t0, t1], ora rotunjită, semnul pe parte, regula golului) · 5 regulile = cele de dinainte de sha: DA (toate cele 7 amprente de la 00:46:41 refăcute cu cod propriu, egale) · 6 media pe tranzacție (regula din 23.11) și numitorul lui M = n_M: DA · 7 K = joile cu n ≥ 1, df = K − 1: DA (Long K 50, Short K 40) · 8 SE prin metoda delta, fără altă corecție: DA · 9 t exact: DA · 10 piața din celule ponderată cu tranzacțiile celulei: DA · 11 placebo după §6.7, rata sub prag: DA (Long 0,9%, Short 2,3%, prag 3,5%) · 12 p empiric (1 + c) / (1 + N): DA (nefolosit, placebo a trecut) · 13 verificarea funding-ului pe ora comună: DA · 14 fiecare punct din „Lămuriri” și „Abateri”: conform sau precizare care nu schimbă regula. Reproducerea: 3.949 de mărimi comparate cu ieșirile (studiul + placebo): 3.907 identice la bit, 38 sub 1e-9, 4 peste (marginile puterii: constanta z 0,975 = 1,959964 din modul față de cuantila exactă; cu aceeași constantă diferența e 1,7e-13); rulările oficiale ale revizorilor (--doar-placebo, apoi întreagă, cu ieșirile în dosarele lor) dau aceleași fișiere și amprenta PROBA a7208eca6a27e890. Constatările confirmate: rândul următor.
- 03.12.2026 02:07:40 · 2.11 — cele 14 constatări confirmate de sceptici (4 importante, 10 mici; NICIUNA nu schimbă un verdict) și ce se face cu ele · [important] LICHIDAREA lipsește din formula scrisă (r = s·(C42/C0 − 1) − 0,13% − funding, fără plafon; pe Long pierderea se oprește la −100%, pe Short nu): în TEST, 3 din 202 Short-uri au trecut pe drum de +100% contra — LYN 12.03.2026 (scor 8, maxim 2,03× pe închideri, a închis la 0,557×, r_tot +9,8%), AKE 05.11.2026 (scor 9, 2,435×, a închis la 1,028×, r_tot −4,5%), AKE 12.11.2026 (scor 10, 5,257× pe închideri, 7,131× pe extreme, a închis la 4,195× ⇒ r_preț −319,6%, r_tot −320,4%; singură trage E și M pe Short cu −1,6 pp și celula short:10 cu −3,6 pp); peste +50% contra: TEST Short 7 (închideri și extreme), TEST Long 25 pe închideri / 30 pe extreme (−50%), EXPLORARE Short 0 peste +100% și 3 / 9 peste +50%, EXPLORARE Long 5 / 8. Verificat și de mine (scratchpad\verif-drum-umplere.mjs: exporturile studiului, cache-ul real, scara din ieșire, 12,7 s): aceleași cifre. Regula NU se schimbă (un plafon ar fi o încercare nouă: doar ca abatere și întâi întrebat el); pe pagină, lângă cifrele probei, fraza despre lichidare; aceeași limită la urmărirea pe viu (§9), de spus la demo. · [important] CELULELE descriptive apar pe pagină ca rezultate: long:8 −9,4% (IC 95% −16,3% … −2,6%) e singura care exclude 0, iar p-ul ei (0,0086) nu trece corecția pe 6 celule (Bonferroni 0,0083, Šidák 0,0085); cu 6 intervale de 95%, 1 − 0,95⁶ = 26,5% ⇒ textDovada spune la TOATE cele 6 celule „cifră descriptivă, nu verdict” și „joi” în loc de „zile” (regiunea textelor, în afara amprentei: fără abatere). · [important ⇒ mic] SUPRAVIEȚUIREA: direcția e sigură pe câștigul listei și pe cifra pieței (la Short mai proaste decât au fost, la Long mai bune), NU pe diferența față de piață (E), care poate fi strâmbată în orice parte ⇒ textul paginii îndreptat. · [important ⇒ mic] UMPLERILE: intrare și ieșire la prețul de închidere, fără impact; 1.000 USDT sunt sub 1% din volumul barei de intrare în 877 din 934 de tranzacții ale listei (93,9%; TEST 92,3%); 10.000 USDT trec de 10% în TEST 38 din 493 și EXPLORARE 19 din 441; maximul 97,4% (APT, Short, 19.11.2026); pragul scris de acum: peste 10% din bara de intrare la 10.000 USDT = cifră optimistă; pe pagină, fraza despre sume. · [mic] SCARA rotunjită la 4 zecimale (Lămuririle): 2 intrări mai puțin în listele EXPLORĂRII (LDO 27.02.2025 Short, UNI 27.03.2025 Long: scor 7 în loc de 8), 0 pe TEST. · [mic] consola studiului scrie „avertisment: nu” și când verificarea funding-ului n-a avut nicio monedă; JSON-ul pune corect null, iar pe datele reale cazul nu apare (30 de monede) ⇒ se repară doar la o eventuală abatere; pagina citește JSON-ul. · [mic] AUDITUL nu prinde o fereastră de funding mutată consecvent (t0 / t1 luate din rulare) și nici îmbinările statice (lista Pionex și Binance de azi, potrivirea pe prețul de azi, ordinea hărții) = strâmbătura cunoscută, pe care tăieturile n-o văd. · [mic] „19 fără perpetuă Binance” = după cheia casei; cel puțin 2 au una sub alt simbol (DODO ↔ DODOXUSDT, RAY ↔ RAYSOLUSDT; probabil și BROCCOLI ↔ BROCCOLI714USDT, DATA ↔ DATAIPUSDT); cele 4 cu nume ne-ASCII (scoase ca pe viu) nu intră în proba.scoase ⇒ textul paginii. · [mic] „fundNeacoperit 10” = monede-zile ale universului (HYPE, 10 joi din EXPLORARE, 27.03–29.05.2025, înainte de prima rată Binance, 30.05.2025), dintre care 4 tranzacții Long ale listei, scoase din M (EXPLORARE Long: E n 271, M n 267); în TEST 0; cele 2 goluri Binance (PUMP, CVX, 06–07.2025) nu ating nicio joi. · [mic] CALIBRAREA IC(E) pe Short e strâmbă pe o parte: în placebo 36 din 1.000 de intervale stau peste 0 (nominal 1,25%) și 6 sub; un verdict pozitiv pe Short ar fi ieșit din întâmplare în 2,0% din rulări (CP 1,23–3,07%), față de ~0,6% nominal; poarta pe total (≤ 3,5%) nu vede direcția; verdictul real nu se schimbă (t +1,11, EXPLORARE cu semn opus) ⇒ la urmărirea pe viu, un MERGE / AJUTĂ pe Short cere o confirmare în plus (notă, nu regulă). · [mic] AMPRENTA modulului nu vede cod pus în regiunile scoase (rândurile SCARA / PROBA, regiunea textelor) ⇒ un test nou în secțiunea A (Sarcina 3): exact 2 rânduri „var SCARA|PROBA = <JSON sau null>;”, iar în regiunea textelor doar declarații de funcții cu nume care nu apar în partea de reguli; mc-regim.mjs și motor-pagina.mjs: amprentele lor mai jos. · [mic] lipsea rândul „- amprenta PROBA: …” (planul 2.9) ⇒ scris mai jos. · [mic] rândul rulării întregi (00:48:01) n-avea IC-urile sensibilității și joile embargoului ⇒ scrise mai jos. · [mic] rândul cu metoda (00:46:41) spune „scriptul de date … pe octeții fișierului”, iar eticheta „(text LF)” ⇒ îndreptarea mai jos.
- 03.12.2026 02:07:40 · completarea rândului rulării întregi de la 00:48:01 (cerută de reguli; cifrele din data/studiu-trend-puternic.json, chei „sensibilitate” și „joi”) · sensibilitatea (+1 bară, fără verdict, IC 97,5%): Long E −2,3% (−5,9% … +1,4%) · M −2,8% (−8,2% … +2,7%) | Short E +2,0% (−2,2% … +6,2%) · M +3,3% (−1,3% … +8,0%) (K 50 / 40, n 291 / 202) · joile: EXPLORARE 51 (05.12.2024 … 20.11.2025), TEST 51 (04.12.2025 … 19.11.2026), scoase prin embargo 1 (27.11.2025) · mij 29.11.2025
- 03.12.2026 02:07:40 · îndreptarea rândului cu metoda de la 00:46:41 · scriptul de date = sha256 pe textul cu LF, ca în eticheta rândului lui (azi octeții = textul LF: 0 CRLF, același 2dcca8a7…, verificat de amprente.mjs la scriere); pe octeți sunt doar manifestul și fișierele datelor
- 03.12.2026 02:07:40 · amprentele modulelor ajutătoare ale studiului (neamprentate până acum; le păzește și git, de la 59a3adca) · sha256 pe textul cu LF: scripts/lib/mc-regim.mjs 901a69a570326f7632738ef5cc88cf59598283434da3d9cf71c453d5c4879b85 · scripts/lib/motor-pagina.mjs 314475504be41e679fab1cc0db4a9a51b39f2536e2f1e511acca60abe4ec5a75 (refăcute și de scepticul reviziei, aceleași)
- amprenta PROBA: a7208eca6a27e890
- 03.12.2026 02:14:17 · 2.11 — poarta placebo (punctul B7 al criticilor planului, 02:06): ce se scrie, fără ca poarta să se schimbe · Poarta de 3,5% (§6.7) e socotită ca 2,5% + 2 abateri ale simulării la 1.000 de rulări, adică pe nominalul IC-ului (2,5%). Nominalul VERDICTULUI e ~1,25%, pentru că cere și semnul de pe EXPLORARE (Lămuririle de la 00:36:09 o spun). Socotită la fel pe nominalul verdictului, poarta ar fi fost ~1,95% (1,25% + 2·√(0,0125·0,9875/1.000)). Pe Short, rata verdictelor placebo (2,3%) trece de ~1,95%, iar rata „IC(E) exclude 0” (4,2%) trece de 3,5%: cu poarta socotită pe nominalul verdictului, Short ar fi mers pe rezerva p empiric. P empiric din tE (refăcut de criticul planului): Long 0,162, Short 0,312 ⇒ aceleași verdicte. Poarta NU se schimbă după rezultat (pre-înregistrare). Regula pentru probele viitoare: poarta placebo se socotește pe nominalul statisticii pe care o mărginește, p0 + 2·√(p0·(1 − p0)/N); pentru un verdict cu condiția pe EXPLORARE, p0 ≈ 1,25%. Lui i se spune la 11.5, pe scurt: poarta a fost puțin prea largă pe Short, iar rezerva ar fi dat același verdict.
- 03.12.2026 02:14:17 · 2.12 — ce oprește · nimic: auditul TRECE (00:52:44), revizia 2.11 n-a găsit nicio privire în viitor și nicio regulă greșită; cele 4 constatări importante nu schimbă nicio regulă de verdict. Ce se face: textele paginii (celulele „nu verdict”, „joi”, supraviețuirea, lichidarea, umplerile, monedele fără perpetuă Binance) se îndreaptă în regiunea textelor a modulului și în sugestii-ecran.js, ambele în afara amprentei (fără ABATERE); un plafon de lichidare ar fi o încercare nouă ⇒ doar dacă vrea el, ca ABATERE scrisă.
- 03.12.2026 02:14:17 · 2.13 — proba rămâne verde · 54 / 54, codul 0 (02:07:54; A1–A28 cu variantele lor, T1–T14 + T11b, C1–C6); --amprenta după rândurile 2.11: aceleași 3 valori ca la :368–370 (8419880a… / 398a0373… / e623cbb2…).
- 03.12.2026 02:14:17 · fapt pentru urmărirea pe viu (funding-ul la pasul de 1 h; hotărârea rămâne deschisă până la demo) · în cache-ul studiului, pe primele 30 de perechi (pionex-funding, ultimele 100 de rate Pionex): pasul median 8 h la 16 monede, 4 h la 13, 1 h la 1 (EUL; ratele ei acoperă totuși 216 h, pentru că pasul s-a schimbat pe drum); niciuna nu acoperă sub 7 zile + 8 h. Pe Binance, în ultimele 60 de zile, 13 din 332 de perechi au avut măcar un pas sub 4 h (3 cu pasul median de 1 h: ERA, HUMA, INIT). Pe viu, o singură cerere la judecată (ultimele 100 de rate, design §9) nu acoperă fereastra de 168 h la pasul de 1 h ⇒ tranzacția iese „incompletă” și e scoasă din M tocmai unde funding-ul e extrem ⇒ M pe viu poate ieși optimist. Acum: numărare separată pe pagină (citirea literală a designului); propunerea pentru el la demo: ratele ținute de la notare și cerute din nou la ~72 h pentru monedele cu pasul sub 4 h (≤ 20 de cereri în plus pe zi), ca M să rămână întreg.
- 03.12.2026 02:18:29 · înghețat în public/lib/trend-puternic.js · amprenta a7208eca6a27e890 · Sarcina 3: testele A30–A34 scrise întâi (55 / 60, A30–A34 PICĂ pe SCARA / PROBA null), plus A35 din revizia 2.11 (paza regiunilor din afara amprentei: exact 2 rânduri „var SCARA|PROBA = <JSON>;”, în textele paginii doar funcții cu nume care nu sunt în partea de reguli; martorii: cele două atacuri ale scepticului, o instrucțiune, o funcție chemată pe loc și un al treilea rând var, toți prinși); A26c îndreptat (înlocuirea pe regex, cu martorul că a găsit rândurile). Apoi `scratchpad\ingheata.mjs` (assert pe fiecare pas; LF păstrat): SCARA [0,0201 … 0,2328] și PROBA (1.659 de semne) pe câte UN rând, comentariile rămase. În regiunea textelor (în afara amprentei, fără abatere): textDovada numără celula în joi (nu „zile”), piața „aceleași joi” și se încheie cu „cifră descriptivă, nu verdict (6 cifre ca ea, fiecare la 95%: una poate ieși din întâmplare; verdictul e mai jos)” (revizia 2.11, statistica c1 + regulile c1). Rândul „- amprenta PROBA: a7208eca6a27e890” e deja la capăt (02:07:40). Verificări: proba 60 / 60, codul 0; deepStrictEqual pe plain(SCARA) / plain(PROBA) față de data/studiu-trend-puternic.json, fără eroare (`scratchpad\verif-inghetare.mjs`); --amprenta = aceleași 3 valori (8419880a… / 398a0373… / e623cbb2…); garda-comentarii PASS.
- 04.12.2026 10:24:52 · 4.0 — regulile urmăririi pe viu (design §9 + hotărârile H1–H14 ale turei refăcute + îndreptările celor două revizii independente și ale verificării de pe 04.12), scrise ÎNAINTEA primei notări (prima listă de la 04:00 UTC de după livrare); codul lor = scripts/lib/tura-trend-puternic.mjs din commitul livrării · 1/3: notarea · o dată pe zi, lista socotită pe bara de 00:00 UTC (închisă la 04:00 UTC), notată la prima tură care trece de paze între 04:00 și 08:00 UTC; o zi nenotată până la 08:00 se numără „sărită” la notarea următoare · se notează lista (≤ 20: moneda, partea, scorul, c0 = închiderea barei de decizie de pe disc) și c0 al universului măsurat (primele 100 după volumul din tickerul PERP, fără stabile, indici, aur / argint și acțiuni tokenizate — după numele simbolului și după moneda de bază: ANT_USDT_PERP are baza ANTX —, fără numele care nu trec forma, ≥ 1 M, cu cele 85 de închideri pe disc) · monedele universului fără c0 la notare stau în afara pieței, numărate pe două rânduri: „lipsă la notare” = golul adevărat (fără fișier; cu bare pe disc, dar ultima nu e cea de la 00:00; sau cu bare lipsă în cele 85) și „noi” = în rest sub 85 de bare de 4 h pe disc („bare puține”: listări noi, scoase din piață și din listă ca în studiu) · așteptarea: ≥ 20% din univers fără bara de la 00:00 pe disc și < 90 min de la închiderea ei ⇒ tura așteaptă · paza de repornire: sub jumătate din univers măsurat ⇒ nu publică, nu notează, nu judecă (reîncearcă la 10 min) · tickerul o dată pe bară (primul reușit al barei se refolosește la reîncercările ei); tickerul gol (tablou gol sau univers 0) ⇒ nimic notat · starea: data/trend-puternic-urmarire.json (+ .bak), cel mult 400 de zile judecate
- 04.12.2026 10:24:52 · 4.0 · 2/3: judecata la 7 zile · ieșirea = închiderea barei +42 (t1 = închiderea ei), în ordinea: (1) +42 exact pe disc; (2) moneda lipsă din tickerul PERP al barei ⇒ ultima închidere de pe disc până la +42 inclusiv, numărată „delistată”; (3) în ticker, fără +42 ⇒ coada klines4h (cel mult o cerere pe monedă la o judecată, ≤ 20 pe zi UTC, întâi monedele listelor TUTUROR zilelor scadente, apoi universul, zilele de la cea mai veche; o cerere care aruncă intră în buget), apoi discul recitit; (4) gol adevărat (o bară închisă după +42 pe disc, dar +42 lipsește) sau „târziu” (48 h după închiderea barei +42) ⇒ rezerva: cea mai apropiată bară de dinainte de +42, cel mult 6 bare înapoi și după bara de intrare, numărată „ieșire de rezervă”; altfel moneda așteaptă tura următoare · nimic nici la „târziu” ⇒ „fără preț” (lista: tranzacția scoasă) / „fără preț al pieței” (în afara mediei pieței) · tranzacția: r_preț = s·(c1/c0 − 1) − 0,13%; r_tot = r_preț − s·Σ funding în (t0, t1] (t0 = închiderea barei de decizie), din ultimele 100 de rate Pionex ale monedei, cu ora rotunjită · funding-ul: o cerere pe moneda listei cu preț, cel mult 20 la o judecată (plafonul e pe judecată, nu pe toată viața zilei: o monedă fără rata de la t1 se cere din nou la judecata următoare), 1,6 s între cereri; „gata” doar cu o rată ≥ t1 (altfel ziua așteaptă) și „acoperit” după fundingFereastra (o rată ≤ t0, una ≥ t1 − 8 h, niciun gol > 8,5 h) · la închiderea zilei: fără rata de la t1 (nici la „târziu”, sau cererea picată) ⇒ „fără funding”; cu ea, dar fereastra neacoperită ⇒ „incomplete” (sau „incompletePas”, când pasul median al ratelor e sub 4 h: Pionex păstrează doar ultimele 100 de rate); toate trei rămân în E și ies din M · piața = media universului cu preț pe aceeași parte, pe preț, după 0,13%, fără funding · ziua se închide când are toate prețurile și funding-ul „gata” al listei, sau la „târziu” · o zi stricată pe disc, o zi care aruncă sau o zi fără nicio monedă a universului cu preț ⇒ „nejudecată”, numărată o singură dată; celelalte merg mai departe
- 04.12.2026 10:24:52 · 4.0 · 3/3: verdictul și abaterea · pe zi și parte se țin nE, sE (Σ r_preț − piața), sP (Σ r_preț), nM, sM (Σ r_tot, doar tranzacțiile cu funding acoperit), cont (câte dintre ele au r_tot > 0), m (piața) și nPiata; pe zi, lipsa și monedele noi de la notare · ferestrele = zilele judecate cu cel puțin o tranzacție pe partea aceea, luate în ordine, ≥ 7 zile una de alta · verdictul: o singură dată, pe primele 26 de ferestre, înghețat; E și M pe tranzacție ca în probă (§8): raportul sumelor pe ferestre, IC 97,5% (metoda delta, t cu 25 de grade), aceleași 4 verdicte; poarta „E > 0 pe EXPLORARE” ia E-ul din EXPLORAREA probei (PROVIZORIU: întrebarea EXPLORARE / TEST / fără poartă e la el, la demo) · până atunci pagina arată doar cifrele (lista pe preț, piața, E, M, câte au continuat) și puterea la 26 de ferestre față de 0,13 pp · abaterea: de la 8 ferestre, la fiecare tură, dacă M-ul probei pe TEST iese din IC 95% al lui M pe viu ⇒ rândul „lista pe viu se abate de la probă” (fără corecție pentru privirile repetate: semnal, nu verdict; nu oprește nimic)
- 04.12.2026 14:43:53 · Sarcina 9 — mutațiile (scripts/date/mutatii-v100403.json) · 53 / 53 prinse, codul 0 (rularea 04.12.2026 10:31:23–10:37:43) · 25 ale modulului, studiului, rutei și paginii (1–10, 17–21, 23–25, 30–36) + 28 ale turei și colectorului (11–16, 22, 26–29, 37–53: ritmul, așteptarea și paza discului, notarea, POST-ul, funding-ul, judecata, rezumatul, tickerul, rezerva, F16, F17 — acțiunile după moneda de bază —, lipsa de la notare față de monedele noi, ferestrele de după verdict, garda inLucru, zilele judecate stricate) · --doar-tiparele 670 / 670 · --amprenta după ele: aceleași 3 valori (8419880a… / 398a0373… / e623cbb2…)
- 04.12.2026 14:43:53 · Sarcina 10.2 — lanțul întreg, o dată (lant-fara-oprire.mjs, 494 de frunze) · 04.12.2026 10:38:08–10:51:15 (13,1 min) · PICATE 1 din 494: pasul 481, proba-v100392 G („nicio probă nu mai citește app.js fără modulele Tabloului”) — proba v100403 citea app.js fără modulele Tabloului în B10c (rândul escapeHtml) și B12 (ACTIUNI_PERMISE) ⇒ reparată cu cuTablou (scripts/lib/sursa-app.mjs), ca celelalte probe; reluate doar cele atinse: v100392 9 / 9, v100403 110 / 110 (10:52) · --amprenta după lanț: aceleași 3 valori
- 04.12.2026 14:43:53 · Sarcina 10.3 — revizia ramurii (fluxul wqatiz8pp: patru lentile — potrivirea cu planul și §8–§9, banii, pagina, pe viu —, fiecare cu un sceptic care încearcă s-o respingă, plus un critic al întregului; 9 agenți, fără rețea, fără să atingă copia) · 04.12.2026 ~10:40–12:05 · 13 constatări confirmate de sceptici și 2 noi ale criticului; respinse de sceptici: potrivirea-1, pagina-8, pagina-9, pe-viu-1 · fiecare constatare verificată apoi de Claude pe cod (12:05–12:15), critic-1 și cu simularea lui reluată · nicio privire în viitor, nicio regulă a probei atinsă, nimic în partea cu amprentă
- 04.12.2026 14:43:53 · critic-1 [important, pe bani] — funding-ul la pasul de 1 h în urmărirea pe viu · o singură cerere la judecată (ultimele 100 de rate Pionex) nu acoperă fereastra de 168 h la pasul de 1 h, deci tranzacția ieșea din M · simularea criticului pe cei 2 ani (c4; studiul și modulul doar importate, fundingFereastra adevărată), reluată de Claude la 12:13 cu aceleași cifre: Long 206 din 3.822 de tranzacții scoase, toate pe monede cu pasul median sub 4 h, care ÎNCASAU funding (+24,0% pe tranzacție, pe partea listei) ⇒ M Long pe viu −2,07% față de +0,16% pe toate (−2,2 pp, față de pragul de 0,13%); Short 25 din 2.827, M +1,50% față de +1,51% · direcția din rândul de la 03.12.2026 02:14:17 („M pe viu poate ieși optimist”) era greșită pe Long: ieșea PESIMIST · cu o cerere în plus la mijlocul ferestrei (prima tură de la t0 + 84 h) și ratele îmbinate după oră: 0 scoase pe ambele părți, M egal cu cel întreg; 6.649 de cereri în plus în 724 de zile (cel mult 20 pe zi) · hotărârea: reparat în tură înaintea primei notări, deci nu mai e o întrebare pentru demo; probele T11m, T11n, T11o și mutațiile 54–61 (regula de mai jos e cea de după revizia reparațiilor, 10.4)
- 04.12.2026 14:43:53 · 4.0 · îndreptare 1/2 (revizia ramurii, critic-1; rescrisă după revizia reparațiilor, 10.4, înainte să intre în jurnal; scrisă înaintea primei notări) — funding-ul judecății · în locul frazei „din ultimele 100 de rate Pionex ale monedei” din 2/3: (1) cererea de la mijloc — la judecățile din [t0 + 84 h, t0 + 100 h) (după t0 + 100 h, la pasul de 1 h, ultimele 100 de rate nu mai au nicio rată ≤ t0), tura cere ratele fiecărei monede a listei zilei și le ține lângă zi de la ultima rată cu ora ≤ t0 încolo (perechi oră rotunjită – rată); un răspuns picat sau fără nicio rată ≤ t0 (gol, scurt) nu se ține și se reia la judecata următoare din fereastră, cel reușit nu se repetă; cel mult 20 de cereri noi de acest fel la o judecată (zilele sunt la 24 h una de alta, deci în fereastră stă cel mult o zi); o monedă deja cerută la aceeași judecată (și cea picată) vine din răspunsul ținut și nu se numără · (2) la judecată, ratele primite se îmbină după oră cu cele ținute (la aceeași oră rămâne rata judecății), apoi fundingFereastra ca până acum, plus cusătura: când răspunsul judecății singur nu ajunge la t0, golul dintre ultima oră ținută la mijloc și prima oră a judecății nu poate trece de 1,5 pași ai răspunsului judecății, altfel tranzacția e neacoperită, numărată la „incompletePas” și scoasă din M · ⇒ la pasul de 1 h, cu cererea de la mijloc făcută la începutul ferestrei ei, fereastra e acoperită dacă funding-ul judecății se citește până la ~t1 + 16 h (cu cât cererea de la mijloc vine mai târziu în fereastra ei, cu atât mai mult); „incompletePas” rămâne când cererea de la mijloc lipsește (tura oprită toată fereastra [t0 + 84 h, t0 + 100 h) sau toate răspunsurile picate / fără nicio rată ≤ t0) ori când cusătura se rupe (judecata citită mai târziu) · (3) funding-ul de la judecată: o monedă se cere o singură dată la o judecată, oricâte zile o au în listă (răspunsul ținut până la sfârșitul judecății); cel mult 20 de cereri pe zi judecată (cât lista), fără plafon peste zile: după o pană de k zile, o judecată face până la 20·k cereri — un plafon pe toată judecata ar lăsa zilele trecute de 48 h fără funding, deci scoase din M; „cel mult 20 la o judecată” din 2/3 se citește „pe zi judecată” · la pasul de 4 h și de 8 h suma nu se schimbă (judecata are deja toată fereastra)
- 04.12.2026 14:43:53 · 4.0 · îndreptare 2/2 (revizia ramurii, potrivirea-3; codul urmează planul și §8 și rămâne cum e) — trei locuri în care textul din 4.0 spunea altceva decât codul · (a) 1/3, așteptarea: „≥ 20% din univers cu fișierul rămas în urmă (ultima bară nu e cea de la 00:00)”; monedele fără fișier nu se așteaptă și intră la „lipsă la notare” · (b) 3/3, IC-ul: t cu K − 1 grade, K = ferestrele cu cel puțin o tranzacție: la E 26 ⇒ 25; la M pot fi mai puține, dacă o fereastră n-are nicio tranzacție cu funding complet (ca în probă) · (c) 2/3, pasul (2): moneda ieșită din ticker fără nicio închidere pe disc între intrare și +42 așteaptă, iar la „târziu” iese „fără preț” (lista) / „fără preț al pieței”, nu „delistată”
- 04.12.2026 14:43:53 · Revizia ramurii — textele paginii, ruta de citire și colectorul (toate în afara amprentei; fiecare cu proba scrisă întâi) · banii-1 + pagina-2: numărătorile întregii urmăriri (ambele părți, toate zilele) stăteau în fraza fiecărei părți, lângă M ⇒ acum o frază a lor, „Pe toată urmărirea, ambele părți: …”, iar lângă M stă câte tranzacții ale ferestrelor părții au ieșit din M (rezumatul duce nM pe parte) și „au continuat” are baza lui M · banii-2: monedele pieței / universului numărate pe zi ⇒ „de N ori”, delistatele ⇒ „ieșiri” · banii-3: „4 din primele 100 Pionex” ⇒ „4 din cele 35 de monede cu ≥ 1 M USDT pe zi (din primele 100 Pionex)”; lista goală ⇒ „La ultima tură, nicio monedă cu ≥ 1 M …” (și pagina-6, lista goală și VECHE) · pagina-1: un preț pozitiv sub ~1e-97 dărâma Sugestiile, „Azi:” și Probe ⇒ rândul cere prețul între 1e-12 și 1e12 · pagina-3 + potrivirea-2: „fără bara de 00:00” ⇒ „fără cele 85 de bare întregi pe disc”; monedele noi separat de cele nemăsurate sub titlu · pagina-4: acordul la 1 („scoasă”, „are”) · pagina-5: pe Short, intervalul scorului și capătul scării ER cu semnul minus · pagina-7: verdictul doar unul din cele patru (nu „toString” moștenit), puterea doar cu mde număr, abaterea doar true · pe-viu-2: rândul F17 doar la începutul căderii și la revenire · critic-2: BUILD_INFO li403 spune coada de la judecată și cererea de funding de la jumătate · observația scepticului potrivirii (aceeași monedă cerută de k ori după o pană): răspunsul ținut la o judecată · neatinse, cu motiv: bazele numărătorilor după 400 de zile judecate (peste ~13 luni; observația banii), grupul vechi „Monede de bot” cu același „Acum nicio monedă” (alt grup), salturile de ceas (cod vechi al colectorului), r14 / r3 fără plafon de mărime (doar cu KV stricat, fără aruncare)
- 04.12.2026 14:43:53 · Reparațiile reviziei ramurii — verificarea · 04.12.2026 · proba v100.403 115 / 115 · mutațiile 70 / 70 prinse (12:32:59–12:41:48; 54–61 și 62–70 noi) · amprenta neschimbată (studiul 8419880a…, modulul 398a0373…, grid-calcul e623cbb2…) · garda-comentarii PASS · probele vechi care ating colectorul: v100308 37 / 37, v100311 22 / 22, v100312 23 / 23 · perechea de poze 3 (12:56:29–13:02:02, ÎNAINTE = paginile de la 59a3adca, DUPĂ = discul copiei, aceleași date): comparația 0 abateri, convențiile 0 în cele 7 stări DUPĂ, lățimile 360–2560 încap, excepții 0, ținte sub 44 px la 412: 1 (ca ÎNAINTE)
- 04.12.2026 14:43:53 · Sarcina 10.4 — revizia reparațiilor (fluxul w69el03kp: trei lentile — funding-ul de la mijloc, textele paginii, probele / mutațiile / rândurile de jurnal —, fiecare cu un sceptic care încearcă s-o respingă, plus un critic al întregului; 7 agenți, fără rețea, fără să atingă copia) · 04.12.2026 ~13:05–14:15 · 15 constatări: 14 confirmate, 1 respinsă (probe-7: T11c prinde deja capătul de sus al ferestrei de la mijloc); după sceptici niciuna gravă (mic sau observație) · fiecare verificată apoi de Claude pe cod (14:15–14:20) · nicio privire în viitor, nicio regulă a probei atinsă, nimic în partea cu amprentă · rândul „4.0 · îndreptare 1/2” (încă neintrat în jurnal) spunea despre acoperire și „incompletePas” altceva decât codul (probe-2) ⇒ rescris înainte de adăugare, cu regula de mai jos
- 04.12.2026 14:43:53 · Revizia reparațiilor — funding-ul în tură (fiecare cu proba scrisă întâi) · funding-1 / probe-1 / critic-1 [mic, pe bani]: la pasul de 1 h, cele două răspunsuri (mijlocul, până la ~t0 + 84 h; judecata, 100 h înapoi de la ora ei) se ating doar dacă judecata e citită până la ~t1 + 16 h; mai târziu rămânea între ele o gaură de 2–8 h, sub golul de 8,5 h al lui fundingFereastra (făcut pentru pasul de 8 h), iar tranzacția intra în M cu 1–7 plăți orare lipsă, fără urmă (declanșatorul e rar: o pană de la 04:00 până după ~20:00 UTC sau bugetul cozilor consumat în ziua lui t1; iar ziua trebuie să aibă în listă o monedă cu funding la sub 4 h: ~0,3 tranzacții pe zi, pe ambele părți — 231 în 724 de zile, 206 Long și 25 Short, după simularea critic-1; pe tranzacția atinsă lipsesc cel mult 7 din 168 de plăți) ⇒ verificarea cusăturii (golul dintre ultima oră de la mijloc și prima oră a judecății ≤ 1,5 pași ai răspunsului judecății, altfel neacoperită, „incompletePas”, scoasă din M; T11q, mutațiile 72–73) · funding-2 [observație]: după t0 + 100 h cererea de la mijloc nu mai poate ajunge la t0 la 1 h, dar se făcea până la t1 ⇒ fereastra ei e [t0 + 84 h, t0 + 100 h) (T11 și T11o refăcute, mutația 71) · funding-3 / probe-3 [observație]: răspunsul reușit, dar gol sau scurt, era ținut ca [] și nu se mai cerea ⇒ se ține doar cu o rată ≤ t0, altfel se reia (T11p, mutația 57 refăcută) · probe-5 [observație]: plafonul de 20 al funding-ului de la judecată e pe zi, nu pe judecată ⇒ codul rămâne (un plafon pe judecată ar scoate din M zilele trecute de 48 h după o pană), textul îndreptat în rândul 1/2 și în comentariul turei · probe-4 / probe-6 / probe-8 [mic / observație]: T11o rescrisă (moneda deja cerută și răspunsul picat ținut la judecată), T11r (la aceeași oră rămâne rata judecății), mutațiile 74–77 și 75 (mijlocul fără ultima rată ≤ t0, care pică pe bani, nu doar pe forma stării)
- 04.12.2026 14:43:53 · Revizia reparațiilor — textele paginii și poza urmăririi (în afara amprentei; fiecare cu proba scrisă întâi) · texte-1 [mic]: „X din cele N” și „nicio monedă … nu era” vorbeau și despre monedele pe care tura nu le-a măsurat (tura publică și cu până la jumătate din univers rămas în urmă) ⇒ baza e ce a măsurat tura: „din cele M monede măsurate (din N cu ≥ 1 M USDT pe zi în primele 100 Pionex)” și „nicio monedă dintre cele M măsurate”, iar cu tot universul măsurat forma rămâne cea de până acum (B6d, mutațiile 78, 81) · texte-2 [observație, doar cu KV stricat]: universul necunoscut sau sub cele puternice ⇒ forma fără cifră, nu „din cele 0”; lista goală fără numărători ⇒ „nu știu câte monede a măsurat” (B6d, mutațiile 79–80) · texte-3 [observație]: etichetele spun condiția verificată de cod, nu o cauză presupusă: „zile încă în așteptare (cele 7 zile, apoi prețul de ieșire și funding-ul)”, „(bara +42 lipsă pe disc)”, „cereri de bare pentru monedele fără bara de ieșire pe disc (de regulă ieșite din top)” · texte-4 [observație, doar cu KV stricat]: tranzacțiile doar întregi lângă M, „au continuat” doar între 0 și 1, puterea doar cu mde > 0 și „poate” știut, pragul verdictului al modulului (A14g, mutațiile 82–85) · critic-2 [mic]: paragraful urmăririi cu cifre, rescris azi, nu apăruse în nicio poză (toate corpurile aveau 0 ferestre) ⇒ o stare de demo cu urmărirea PLINĂ, INVENTATĂ (tp-urmarire-demo.mjs: zile sintetice trecute prin rezumat() al turei adevărate), pozată în fișa Long la 412 / 768 / 1440 / 2560 și în fișa Short la 412, cu garda convențiilor pe fiecare · neatins, cu motiv: corpul real al probei de telefon rămâne cu 0 ferestre (e corpul real al turei; garda demo-ului citește același text, cu același cod, la aceleași lățimi)
- 04.12.2026 14:53:55 · Revizia reparațiilor — rezultatele verificării (proba, mutațiile, amprenta) · proba 120 / 120 (04.12.2026 14:37:58) · mutațiile, rularea întreagă 14:27:00–14:37:07: 84 / 85 prinse — 59 (plafonul de 20 de cereri noi de la mijloc pe judecată) scăpase, fiindcă ziua D2 din T11o avea fix 20 de monede noi și plafonul nu se vedea ⇒ T11o cu 21 de monede noi (a 21-a nu se cere la judecata aceea; s-a întărit proba, nu codul); apoi 59, 76 și 77 prinse · 86 nouă (capătul de sus al ferestrei de la mijloc scos de tot; nota scepticului la probe-7) prinsă ⇒ 86 / 86 · tiparele, fiecare exact o dată, fără resturi „.copie-mutatie” · amprenta neschimbată (studiu 8419880a…, trend-puternic.js 398a0373…, grid-calcul.js e623cbb2…) · garda comentariilor PASS
- 04.12.2026 14:53:55 · Perechea de poze 4 (garda demo-ului) — minusul din „Detaliile indicatorilor” (cod vechi, comun; proba scrisă întâi) · perechea 4 (ÎNAINTE 14:40:17, DUPĂ până la 14:46:40): DUPĂ a ieșit cu codul 1 — garda convențiilor a găsit „-23%” (cratimă) în fișa Short BTC pe telefon (412), cu detaliile deschise: poziția în banda Bollinger sub banda de jos, din public/lib/indicatori-bot.js:75; tabelul e comun Tabloului botului, fișelor din Sugestii și fișei unei poziții Trading 212 (tablou-kpi.js tbIndTabelHtml), iar textul nu-l citește înapoi niciun cod · Short-urile în trend puternic stau tocmai sub banda de jos, deci grupul nou l-ar fi scos des la vedere ⇒ B13 scrisă întâi (roșie: 120 / 121, 14:48:34), apoi reparația de o linie: semnul luat din valoarea rotunjită, „−23%”, iar −0,4 ⇒ „0%”, nu „−0%”; culoarea și pragurile neschimbate ⇒ 121 / 121 (14:48:50) · mutațiile 87 (cratima înapoi) și 88 (semnul din valoarea nerotunjită) prinse ⇒ 88 / 88 · cele 23 de probe vechi care încarcă indicatori-bot.js, plus garda textelor, garda comentariilor și garda versiunii paginii: 26 / 26 (14:49:47) · proba-v100138 tipărește o stivă „tbCitGri is not defined” dar iese cu 0 și 10 / 10; la fel cu modulul comis (fișierul pus temporar la HEAD, apoi pus la loc cu sha256 identic) ⇒ nu vine din reparație · amprenta neschimbată și după reparație (14:52)
- 04.12.2026 15:31:55 · Perechile de poze 5–9 (demo; s-a schimbat doar unealta pozelor, nu pagina) · perechea 5 (14:51:17–14:57:40): ÎNAINTE / DUPĂ cod 0, comparația 0, garda 0 pe toate stările (și fișa Short cu detaliile deschise ⇒ „−23%” ține) · la 1440 / 2560 fișa e panoul lipicios cu derulare proprie, iar poza urmăririi prindea doar capul fișei ⇒ unealta: a doua etichetă DEMO chiar deasupra paragrafului „Urmărirea pe viu” (și decupajele o păstrează) și panoul derulat până la ea (perechea 6) · la 1440 eticheta ieșea tăiată sus (~43 px); nici derularea instant n-a ajutat (html are scroll-behavior:smooth; perechea 7); cauza: captureBeyondViewport ascunde barele de derulare cât face poza ⇒ conținutul panoului se lățește și textul de deasupra se reașază ⇒ dreptunghiul care încape în fereastră se pozează fără captureBeyondViewport (perechea 8: eticheta întreagă, bara de derulare la vedere), dar doar la scara 1 — în fereastră scara 2 a telefonului nu se aplică (412 ieșea 378 px lat) · perechea 9 (15:23:44–15:29:38) = setul final: ÎNAINTE / DUPĂ cod 0, comparația 0 („nimic pierdut”), garda convențiilor 0 în 18 stări, lățimile 360–2560 încap, excepții 0, ținte sub 44 px la 412: 1, ca înainte · proba 121 / 121 (15:23:33, cu V după completarea BUILD_INFO) · amprenta neschimbată (15:31)
- 04.12.2026 18:46:16 · Hotărârea lui după demo („ok”, 04.12.2026 ~18:40) — scrisă ÎNAINTE de prima notare pe viu (prima notare: 04:00 UTC de după livrare) · (1) verdictul pe viu FĂRĂ POARTĂ, în locul lui H12 (semnul de pe EXPLORAREA probei): la 26 de ferestre, „merge” = IC 97,5%(E) > 0 și IC(M) > 0; „ajută, dar pierde” = IC(E) > 0, iar IC(M) nu e peste 0; „nu ajută” = IC(E) < 0; altfel „n-am aflat”; semnul probei nu mai intră, iar modulul amprentat rămâne neatins (tura îi dă drept semn pe Et; tura-trend-puternic.mjs, rezumat) · pe Short, un „merge” / „ajută” pe viu cere o confirmare în plus: notă, nu regulă (în placebo, IC(E) pe Short a ieșit prea îngust, 2.11) · (2) grupul NU intră în „Azi:” / „De unde știu” până la verdictul pe viu (neschimbat) · TDD: T13 cu lumea de semn opus pe EXPLORARE și cu lumea fără probă ⇒ pe codul vechi 120 / 121 (T13 pică: „n-am-aflat”), după rând 121 / 121 · mutațiile 89 (poarta veche înapoi) și 90 (poarta mereu închisă) prinse · amprenta neschimbată (8419880a… / 398a0373… / e623cbb2…) · designul §9 + BUILD_INFO li403 au fraza
- 05.12.2026 08:23:11 · I-994 — regula de Short la verdictul pe viu (el: „fa tot”, 05.12.2026 ~06:50, pe backlogul I-994, varianta (a), recomandată acolo; scrisă după prima notare pe viu, 05.12.2026 04:00 UTC, și înaintea primei judecăți pe viu, cel mai devreme 12.12.2026; înlocuiește fraza „pe Short, un „merge” / „ajută” pe viu cere o confirmare în plus: notă, nu regulă” din hotărârea de la 04.12.2026 18:46:16. Nu e ABATERE în sensul capitolului 15: studiul, modulul și amprentele rămân neatinse; e o regulă de verdict, ca hotărârea din 04.12, și i se arată lui la demo înainte de livrare) · pragul t pe Short la 26 de ferestre = 3,1 (t = Ê / SE al lui E pe aceleași 26 de ferestre ca verdictul, rotunjit la 6 zecimale): „merge” și „ajută, dar pierde” pe Short se țin doar cu t peste 3,1; altfel verdictul brut rămâne scris, dar pagina îl arată NECONFIRMAT PE SHORT, de ținut drept „n-am aflat”; t-ul și pragul se îngheață în KV lângă verdict. De unde (scripts/cercetare-v100404-prag-short-26.mjs, rulat 05.12.2026 la 08:20, 93,2 s, cu amprentele fișierelor verificate față de rândurile „- sha256” de mai sus; datele data/studiu-tp-cache și data/studiu-trend-puternic-placebo.json, ale probei din 02.12; scriptul numit în backlog, cercetare-v100404-placebo-short.mjs, citește doar tE și nu poate face blocuri de 26): A. lumea refăcută = placebo-ul înghețat (t identic în 1.000 / 1.000 pe ambele părți; pe cele 40 de joi de test ale probei, la t critic 2,331, 36 din 1.000 pe Short, ca nota din 04.12); B. aceleași 1.000 de liste, pe blocuri glisante de câte 26 de joi de TEST (15 pe Short; două vecine au 25 de joi comune, deci cam 1,5 independente): la t(0,9875; 25) = 2,385, „merge” sau „ajută” fals 4,2% (42 din 1.000) față de nominalul de 1,25%; cuantila 98,75% = 3,057, rotunjită în sus = 3,1 ⇒ 1,2% în medie (prin construcție); pe bloc însă cuantila merge de la 2,724 la 3,414, iar la 3,1 trec de 1,25% 5 din 15 blocuri, toate din 12.02.2026 încoace, cel mult 2,8% (12.03–12.11.2026); doar „merge” (IC(E) și IC(M) peste 0, verdictul pe bani) rămâne la 3,1 sub 1% în fiecare bloc (0,6% în medie, cel mult 0,9%), depășirile vin din „ajută, dar pierde” (cel mult 2,3%); C. verificarea ca pe viu (toate cele 724 de zile, ferestre lacome la ≥ 7 zile, primele 26 de la fiecare din cele 346 de starturi, 1.000 de liste noi, mulberry32(20261205)): la 2,385 fals 2,0% (starturi în TEST 2,9%), la 3,1 0,5% (în TEST 0,8%); pe trimestrul startului, la 3,1, de la 0,0% (2025-T2) la 1,1% (2026-T2), doar „merge” cel mult 0,9%: rata crește spre zilele noi. Încercările: 3 construcții (A, B, C), 9 praguri citite (2,4…3,2) și regula de alegere fixată înaintea cifrelor (cuantila 98,75% a lui B, rotunjită în sus); calibrările cântărite, toate pe placebo, niciuna pe date de pe viu: B 3,057, C 2,605 (în TEST 2,849), cele 40 de joi ale probei 2,818, „fiecare bloc sub 1,25%” 3,5. Prețul (SE la 26 de ferestre ≈ 2,3% pe tranzacție, din IC-ul probei pe Short): verdictul cere un câștig estimat față de piață de cel puțin 5,5% la 2,385, 7,1% la 3,1 și 8,1% la 3,5; un câștig adevărat de 7,5% trece cu 80%, 56% și 40%. Varianta 3,5 i se arată lui la demo, cu prețul ei. Limita: placebo-ul trage monede la întâmplare, nu cu asimetria listei Short, deci 3,1 poate proteja mai puțin decât arată simularea. Pe Long nimic: la 2,385, „merge” sau „ajută” fals 0,5% (cel mult 0,8% pe bloc, „merge” singur 0,0%), iar „nu ajută” fals 2,1% nu cere bani. Harta fluxului wf_69ae11e7-fe9 (05.12.2026 07:01–07:08) și scepticul ei, refăcute identic. Proba v100.404 P10, P33–P35.
