# „Pe ce aș porni” · registrul „toată lista” (I-995, v100.405) · pre-înregistrare

Scris pe 05.12.2026, înainte de orice notare judecată de regula de aici. El, 05.12.2026 ~09:50: „5 fa”, la ciorna arătată la demo-ul v100.404. Regulile de mai jos se aplică doar zilelor notate DUPĂ livrarea v100.405. După prima zi judecată nu se mai schimbă nimic; o schimbare înseamnă registru nou, cu altă cheie, de la zero.

## 1. De ce

Registrul de azi, porn2 (regula 2, „Costuri de acum”, din 16.11.2026; verdict la 26 de ferestre de 7 zile, t ≥ 2), judecă o notare doar dacă moneda are bare de 1 h în depozitul colectorului (`data/retea/ore` + `data/istoric-1h`). Depozitul ține doar monedele boților lui (porniți și cei închiși în ultimele 60 de zile).

Pe VPS, tura din 04.12 06:00 UTC: 28 de notări judecate, 20 nejudecate (41,7% din cele ajunse la termen).

Piața lui porn2 e MEDIANA tuturor monedelor din depozit, nu a pieței. Verdictul lui spune deci ceva despre „lista, pe monedele pe care am avut boți”, nu despre toată lista.

## 2. Ce NU se schimbă

porn2 rămâne cum e:
- `urmarireFixa`, `alegePorn` și linia `urm.porn = urmarireFixa(pa.nou, …registruPe(d, "porn2"))` din `scripts/lib/tura-sugestii.mjs`;
- `scripts/lib/verdict-ferestre.mjs`, întreg;
- regula listei din `public/lib/idei.js`;
- `simboluriDepozit` și `bare1h` din colector;
- niciun fișier nou în `data/retea/ore` sau `data/istoric-1h`.

**Abatere deja făcută, de știut:** din v100.404 (livrată 05.12.2026), ideile de bot sar acțiunile tokenizate pe care GridCalcul le știe, prin `Idei.eCryptoSim`; pe 04.12, ANT era a 4-a în listă. Asta schimbă lista porn2 doar prin scoaterea acțiunilor, nu ordinea. Nu atinge judecata.

## 3. Registrul nou: „toată lista” (cheia `pornTot`)

1. **Ce intră.**
   - Toate notările „porn” din regula 2 ale unei zile care are fișierul coșului (`data/toata-lista/<zi>.json`).
   - Fișierul îl scrie doar codul v100.405, o dată pe zi, după trimiterea reușită a notărilor.
   - Zilele de dinainte nu intră niciodată.
   - Notările se iau din fișier, nu din KV.
2. **Coșul zilei.**
   - Se ia din același răspuns `pionex_tickers` (PERP) pe care tura de sugestii îl cere deja: primele 100 de perpetue după volumul pe 24 h (`amount`).
   - Înainte se scot, pe lista simbolurilor Pionex:
     - acțiunile după formă (X + preț cu 2 zecimale);
     - acțiunile după bază (de exemplu ANT, cu baza ANTX);
     - perpetuele „de verificat” (santinela v100.404);
     - lista de rezervă, când lista simbolurilor lipsește;
     - stabilele și metalele (`EXCLUSE` din `scripts/lib/tura-caderi.mjs`).
   - Ce s-a scos, și de ce, se scrie în fișier.
   - Fișierul nu se rescrie.
3. **Ora.**
   - Intrarea e închiderea barei de 1 h deschise la `zi 06:00Z`, cu aceeași regulă ca porn2: prima bară cu `t ≥ ținta`, cel mult 2 h după, `c > 0`.
   - Ieșirea e la `+7 zile`, cu aceeași regulă.
   - Un coș luat după închiderea barei de intrare (`la ≥ zi 07:00Z`) face ziua „coș târziu”: se numără și nu intră (volumul ar cuprinde minute de după intrare).
4. **Barele.**
   - Singura sursă e `data/pionex-1h` (`klines1hDisc`, ~20,8 zile).
   - Tura de sugestii cere bara lipsă doar pentru monedele din coșuri și din notări care așteaptă judecata, cel mult 150 de cereri pe tură.
   - Nu cere nimic cât rulează Oscilo.
5. **Rangul unei notări.**
   - Formula: `rang = (#{j ≠ moneda : s·r_j < s·r − 0,001} + ½·#{egale}) / n`.
   - `r` e randamentul pe 7 zile, de la închiderea de intrare la cea de ieșire.
   - `s` = −1 pe Short; +1 pe Long, pe neutru și fără direcție.
   - Costul 0,001 se scade doar din moneda notată.
   - `n` = monedele coșului, fără moneda însăși, care au ambele prețuri.
   - Cu `n < 50`, ziua nu intră („coș subțire”).
   - 0,5 înseamnă „ca o monedă oarecare din top 100”.
6. **Ziua.**
   - `e = media rangurilor notărilor ei − 0,5`.
   - Ziua e gata când toate monedele ei (notări și coș) au bara de ieșire, sau când trec 72 h de la `t1 + 1 h`. Până atunci ziua vine cu `gata:false`, iar registrul se oprește la ea.
   - După termen, o monedă cu intrare, dar fără ieșire, ia ultima închidere dinainte de `t1` (delistată: de regulă prăbușită). Moneda trebuie să fi fost cerută cel puțin o dată după `t1 + 1 h`, într-o tură în care cererea tickerelor Pionex a reușit (rețeaua mergea). Ora cererii se ține în `data/toata-lista/cerute.json`. Până atunci ziua așteaptă.
   - O notare fără bară la intrare e „fără bare”: se numără, iar ziua merge cu restul.
   - O zi fără nicio notare judecabilă nu intră.
7. **Verdictul.**
   - Aceeași regulă ca la porn2 (`registruFerestre`, `REG_VERDICT`): ferestre la ≥ 7 zile una de alta, `t = Date.parse(zi + "T06:00:00Z")`.
   - Verdictul se dă o singură dată, la 26 de ferestre:
     - t ≥ 2 și medie > 0: „mai bine”;
     - t ≤ −2: „mai slab”;
     - altfel: „n-am aflat”.
   - Sub 26 de ferestre: „prea devreme”.
8. **Pe pagină.**
   - porn2 și „toată lista” se arată împreună; hotărârea ține de „toată lista”.
   - „Se contrazic” = unul spune „mai bine”, iar celălalt „mai slab”. Pagina scrie asta pe față și nu alege singură.

## 4. Calibrarea, înainte de reguli (`scripts/cercetare-v100405-rang-placebo.mjs`)

**Datele:** barele de 4 h ale probei trend (`data/studiu-tp-cache/pionex-4h`, 332 de perechi, 19.11.2024–25.11.2026, 737 de zile).
- Coșul: top 100 după volumul pe 24 h din bare.
- Intrarea: bara deschisă la 04:00Z; ieșirea: +7 zile.
- Listele la întâmplare: 10.000 de rulări, câte 5 monede pe zi, cu mulberry32 (sămânța 405).
- Fiecare listă trece prin registrul real de 26 de ferestre.
- Ieșirea completă: `docs/cercetare/2026-12-05-toata-lista-calibrare.json`.

| listă la întâmplare | „toată lista” (rang): mai bine | mai slab | ca porn2 (față de mediană): mai bine | mai slab | deplasarea porn2 pe notare |
|---|---|---|---|---|---|
| doar Long | 2,1% | 3,5% | 10,2% | 0,5% | +2,3 pp |
| doar Short | 2,1% | 3,9% | 0,2% | 12,9% | −2,6 pp |
| amestec (2 Long, 2 Short, 1 neutru) | 1,8% | 4,1% | 2,7% | 1,9% | +0,4 pp |

Eticheta promite ~2,8% pe o parte (t cu 25 de grade, pragul 2).
- **Pe rang**, o listă fără avantaj iese „mai bine” sub cât promite eticheta, deci regula e prudentă. Iese „mai slab” puțin mai des (3,5–4,1%), pentru că plătește costul, iar coșul nu.
- **Față de mediană**, regula lui porn2 dă un „mai bine” fals la o listă numai pe Long de ~3,6 ori mai des decât promite eticheta, iar un „mai slab” fals la una numai pe Short de ~4,6 ori.

Pragul rămâne t = 2; nu e nevoie de unul mai sus, ca la I-994.

**Puterea** (cât de bună trebuie să fie o listă ca să se vadă): o listă care ia din treimea de sus a coșului în 20% din alegeri ajunge în medie la rangul 0,563 și dă „mai bine” în 67,7% din cazuri. În 30% din alegeri: rangul 0,597 și 96,3%. În 10%: rangul 0,53 și 22,1%.

## 5. Nota pentru porn2 (scrisă înainte de verdictul lui)

porn2 judecă față de mediana monedelor boților. O listă fără niciun avantaj iese acolo, în medie, cu ~+2,3 pp „peste piață” pe o notare Long și cu ~−2,6 pp pe una Short: randamentele pe 7 zile au coada lungă în sus, deci media unei monede trage peste mediană.

Pe istoric, față de mediana top 100, verdictul porn2 ar fi ieșit fals „mai bine” la o listă numai pe Long în ~10% din cazuri, iar fals „mai slab” la una numai pe Short în ~13%. Cifrele sunt orientative, pentru că depozitul porn2 nu e top 100.

## 6. Ce nu se poate afla de aici

- Rangul spune dacă lista bate o monedă oarecare din top 100 pe direcție, pe 7 zile. Nu spune cât câștigă un bot grid pe ea: gridul câștigă din oscilație.
- Verdictul cere 26 de ferestre noi, adică ~6 luni.
- Barele vin doar de pe Pionex. O cădere lungă a colectorului (peste ~13 zile) pierde intrările zilelor din urmă („fără bare”).

## 7. Rândurile rulărilor

Forma unui rând: `- zz.LL.aaaa HH:mm:ss · <pasul> · <rezultatul>` (ora din ceas).

- 05.12.2026 10:17:33 · calibrarea, prima rulare (2.000 de liste), înaintea regulilor · cifrele de la § 4 în aceeași direcție
- 05.12.2026 10:18:54 · calibrarea, 10.000 de liste + puterea · § 4; pragul rămâne t = 2
- 05.12.2026 10:20:08 · regulile § 3 și nota § 5 scrise, înainte de orice zi judecată pe viu 
- 05.12.2026 10:21:16 · îndreptare la § 3.6, înainte de orice cod și orice zi judecată: „cerută după t1” se ține în `data/toata-lista/cerute.json`, nu în câmpul `la` al fișierului de bare (pentru o pereche delistată, Pionex întoarce o coadă goală, iar fișierul nu se rescrie, deci `la` nu se mișcă: `scripts/lib/lumanari-disc.mjs`, `klinesIncrementale`)
- 05.12.2026 10:26:41 · a doua îndreptare la § 3.6, tot înainte de orice zi judecată: dovada că „rețeaua mergea” = cererea tickerelor Pionex reușită în aceeași tură, nu „o cerere de bare care a adus bare” (o zi la care lipsește doar o pereche delistată n-ar fi avut niciodată o astfel de cerere și ar fi așteptat la nesfârșit; găsit la scrierea probei T3)
- 05.12.2026 10:57:30 · a treia îndreptare, după revizia adversarială (4 unghiuri, fiecare constatare verificată de un sceptic), tot înainte de orice zi judecată pe viu. (a) § 3.6: ora cererii se notează doar pentru cererile care au primit RĂSPUNS (o coadă goală e răspuns, un 429 / timeout nu). O pereche care crapă în 3 ture, în care alte cereri au mers, se socotește că a răspuns. 3 erori la rând sau 3 minute opresc cererile, restul la tura următoare. (b) § 3.6: bara de intrare se cere din t0 + 1 h, cât perechea e încă listată (fără să se noteze ora), ca o pereche delistată în cele 7 zile să ia ultima închidere, nu „fără bare”. Plafonul de 150 rămâne comun. (c) O zi ieșită gata se îngheață în `data/toata-lista/judecate.json` și nu se mai rejudecă: barele de 1 h stau pe disc ~20 de zile, apoi ziua ar fi trecut pe „fără bare”. (d) Textul și registrul se socotesc pe aceleași zile (toate, cel mult 400). Regula de rang, valoarea zilei, pragul și registrul nu se schimbă.
- 05.12.2026 11:53:15 · § 8 scris (acordul surselor, v100.406), înainte de cod și de orice zi judecată pe viu

## 8. Acordul surselor (v100.406, scris 05.12.2026 11:53:15, înainte de cod)

**De ce.** porn2 și „toată lista” judecă aceeași notare (aceeași monedă, aceeași zi, intrarea la t0 = zi 06:00Z, ieșirea la t1 = t0 + 7 zile), dar din două căi de date: porn2 din `data/retea/ore` + `data/istoric-1h` (îmbinate, `istoric-1h` peste `ore`), „toată lista” din `data/pionex-1h`. Verdictul vine abia la 26 de ferestre (~6 luni). O cale stricată (bare vechi, simbol amestecat, bară salvată neîncheiată) ar strica tot acest timp verdictul pe care pornești boți, fără să se vadă. Verificarea de acord o arată în 7 zile. **Nu e un test al listei**: nu spune care registru are dreptate despre monede, ci doar dacă cele două văd aceleași prețuri.

**Calibrarea (din datele LUI, copia VPS din 05.12.2026 ~02:30 UTC, doar citită; două măsurători independente + o comparație, workflow `wf_a646313e-619`).**
- Pe grila de 06:00Z: 658 de perechi monedă-zi (54 de monede, t0 între 28.10 și 27.11). **657 au randamentul la 7 zile identic, la zecimală.** Una diferă: MEME, 26.11 (+79,2% din `pionex-1h`, +83,3% din calea porn2, 4,1 pp).
- Pe toate orele (15.646 de perechi): cele 15.482 cu aceeași bară în ambele surse și fără bară suspectă au **0 diferențe** la orice prag peste 0.
- Pe bare: 24.910 ore comune, 24.880 de închideri egale. Toate cele 30 diferite sunt ultima bară a unui fișier din calea porn2 (26 în `istoric-1h`, 4 în `ore`), salvată NEÎNCHEIATĂ și nerescrisă (volum mai mic, închiderea ≠ deschiderea barei următoare, care în `pionex-1h` se potrivește în 30 din 30). La MEME 03.12 06:00Z (= t1 al zilei 26.11) e exact acest caz. **Diferența de 4,1 pp e deci un defect real al căii porn2, nu zgomot.**

**Regula.**
- Perechile: notările din fișierul coșului zilei (`notari`), cu t1 + 1 h ≤ acum < t1 + 10 zile (fereastra în care barele de la t0 sunt încă pe disc în ambele căi: `pionex-1h` ține ~20,8 zile).
- Pe fiecare sursă, bara de la t0 și de la t1 după aceeași regulă ca registrele (prima bară cu ora ≥ t, cel mult 2 h după, închidere > 0; în `pionex-1h` doar barele închise).
- O pereche fără bară într-o sursă = „fără bare” (nemăsurabilă), nu dezacord. Dacă sursele aleg bare de ore diferite (la t0 sau la t1) = „altă bară” (nemăsurabilă).
- Altfel, rA și rB = randamentul brut al monedei (fără semn, fără cost). **Dezacord = |rA − rB| > 0,1 pp.** Rata falsă pe date: 0 din 15.482 de perechi curate (limita de 95% ≈ 0,02%, optimistă: perechile nu sunt independente). Pragul prinde 21 din 22 de bare neîncheiate din eșantionul extins (3 pp ar fi prins 9).
- Pe pagină: în fișă, mereu când există perechi măsurate („Acordul surselor: X din Y notări cu același randament…”); în celulă, eticheta „SURSELE DIFERĂ” doar când există cel puțin un dezacord, cu monedele. În jurnalul colectorului: un rând la fiecare tură cu dezacord.
- Ce NU face: nu schimbă niciun registru, niciun verdict, nicio cifră a lui porn2 sau a „toată lista”. Reparația căii porn2 (barele neîncheiate) e o hotărâre separată, a LUI.

## 9. Acordul pe toată ora și reparația căii porn2 (v100.407, scris 05.12.2026 15:19, după calibrare, înainte de livrare)

**De ce.** § 8 compara doar randamentul din închideri. O oră salvată neîncheiată poate avea aceeași închidere și alt maxim / volum (ICP 26.11 00:00) - nevăzută. Cauza barelor neîncheiate e găsită: trei ture ale colectorului (profilul, probabilitățile, rețeaua) scriau pe disc și ora abia începută din pagina cea nouă (60M fără endTime, uneori din memoria serverului, 90 s).

**Calibrarea (copia VPS din 05.12, doar citită).** 658 de perechi monedă × zi 06:00Z cu ore în ambele căi: cu pragurile de mai jos, **o singură** pereche are ora diferită (MEME 26.11, ieșirea 03.12 06:00 = bara neîncheiată cunoscută). Pe toate orele comune, doar barele stricate cunoscute; restul identice.

**Regula (acordul).**
- Pe cele două ore folosite (intrare și ieșire), dacă ambele surse dau deschidere / maxim / minim: abaterea relativă > 0,1% pe oricare dintre deschidere / maxim / minim / închidere, sau > 1% pe volum (doar dacă ambele îl au; calea porn2 nu-l are) ⇒ notarea intră în „ore diferite” (`bareDiferite`), separat de dezacordurile de randament din § 8, care rămân neschimbate.
- O sursă fără deschidere / maxim / minim ⇒ se compară doar randamentul, ca în § 8.
- Unde se vede: fraza din fișă („· K cu bara diferită (aceeași oră, alte valori)”), ruta (numărul și primele 10 ore, curățate) și jurnalul colectorului („toată lista: ORELE DIFERĂ la …”). Eticheta „SURSELE DIFERĂ” din celulă rămâne doar pentru dezacordul de randament.

**Regula (pe disc).** Pe disc ajung doar orele încheiate: ora + 1 h + 150 s ≤ momentul cererii paginii celei noi (90 s memoria serverului + 60 s ceasul). Când două fișiere au aceeași oră, câștigă cea cu volumul mai mare - doar în datele rețelei (`tura-retea`, `retea/date.mjs`); `bare1h` (porn2) și `grid-calcul.js` neatinse.

**Reparația o singură dată (`scripts/repara-bare-neincheiate.mjs`), doar cu hotărârea LUI.** Pe copie: 142 de ore suspecte pe 92 de monede (ruptură 50 · diferă de pionex-1h 25 · scrisă în curs 67); 64 reparabile din pionex-1h, 78 de cerut la Pionex cu endTime. MEME 26.11 → 03.12 pe calea porn2: +83,3% înainte, **+79,2% după** (cât dă și pionex-1h). Rulată pe VPS doar cu colectorul oprit, sarcina de pornire dezactivată și backup recitit; termen: înainte de 10.12 07:00Z (MEME 03.12 iese din fereastra de 7 zile a lui porn2).

**Ce NU face.** Nu schimbă nicio regulă de verdict, niciun prag al lui porn2 sau al „toată lista”. După reparație, cifrele lui porn2 se pot mișca acolo unde judecau pe o oră neîncheiată (MEME 26.11: −4,1 pp) - e cifra corectă, nu o regulă nouă.
