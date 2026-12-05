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
