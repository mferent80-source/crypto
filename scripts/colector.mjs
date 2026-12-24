// Colectorul de acasa: il porneste lansatorul (PORNESTE-*.bat), ascuns, dupa ce
// serverul raspunde. O data pe minut citeste botii de la serverul local si:
//   1) pune o intrare in istoricul de pe server (/api/istoric-bot), ca Tabloul
//      sa aiba ore de istoric oricand il deschizi, pe orice dispozitiv;
//   2) judeca alertele (public/lib/alerte.js) si le trimite pe telefon prin ntfy.
// Doar CITIRE de la Pionex (prin rutele serverului, care sunt read-only).
// Daca serverul nu mai raspunde ~15 minute la rand (MAX_ESECURI), anunta pe Discord si ASTEAPTA, cu pauze tot mai lungi
// (cel mult 5 min); nu mai iese singur (v100.259: serverul si colectorul pornesc ascunsi, din sarcina S4U, si nu-l mai repornea nimeni).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { turaClasament as turaClasamentModul } from "./lib/tura-clasament.mjs";
import { verificaCorp, deAnuntatAproape, mesajAproape, deAnuntatPrea, mesajPrea } from "./lib/marime-corp.mjs";   // v101.150: corpul măsurat pe plafonul rutei înainte de trimitere
import { plafonIstoricBot } from "../functions/_shared/plafon-corp.js";   /* v101.220 (Radar v100.404): ținta tăierii pachetului perechiEst */
import { pasClasament, stareDeUrcat } from "./lib/stare-clasament.mjs";   // v101.150: de ce lipsește clasamentul + alerta după 3 ture picate
import { trimiteDiscord, esteWebhookDiscord } from "./lib/canal-discord.mjs";
import { turaFuturesProba } from "./lib/futures-proba.mjs";   // v101.142 (F7): proba pe date noi a etichetei „înghesuit”
import { taieCoada } from "./lib/canal-discord.mjs";   // v100.175: plafonul cozii taie întâi alertele „info”
import * as MesajeColector from "./lib/mesaje-colector.mjs";
import * as AsteptareAlerta from "./lib/asteptare-alerta.mjs";   // v101.177 (Radar v100.337): poziția T212 sub stopul calculat de 5 / 10 / 20 / 40 de ședințe ⇒ Discord
import * as Comportament from "./lib/comportament.mjs";   // v101.153 (el, 31.10): evaluarea deciziilor fiecărui bot închis, pornirile cu frâna trasă, săptămâna frânei
import * as Profit from "./lib/profit-real.mjs";   // v101.156 (el, 31.10): profitul REAL duminica - boți și T212, doar închise
import * as PaginaComportament from "./lib/pagina-comportament.mjs";   // v101.158 (el, 31.10–01.11): pagina „Comportament” din Radar - raportul ei, socotit aici
import * as ComportamentDovezi from "./lib/comportament-dovezi.mjs";   // Radar v100.360 (auditul din 18.11): regulile pe bot cu starea lor + evaluarea pe două axe
import { creeazaCanal } from "./lib/canal-separat.mjs";   // v101.153: canalul LUI separat pentru evaluări (alt webhook, coada lui)
import { turaLaborator as turaLaboratorModul } from "./lib/tura-laborator.mjs";
import { turaContrafactual } from "./lib/tura-contrafactual.mjs";
import { turaDimineata as turaDimineataModul, liniiBecuri, etichetaIeri } from "./lib/tura-dimineata.mjs";
import { liniaRangeFilterBoti } from "./lib/rf-dimineata.mjs";   // v101.164 (I-810): „📏 Range Filter 1h” - boții cu RF întors contra în ultimele 24 h, doar informație
import { turaTradeZilei } from "./lib/tura-trade-zilei.mjs";   // v101.162: „🎯 Trade-ul zilei” pe Discord, după rezumatul de dimineață
import { turaProbaA, liniaProbaA, stadiuProbaA } from "./lib/tura-proba-a.mjs";
import { turaPareri } from "./lib/tura-pareri.mjs";   // v101.170 (I-843): caietul de păreri judecate (prețul la notare și la termen, din Binance)
import { cuPanouZilnic } from "./lib/panou-binance.mjs";   // v101.170 (I-847): barele zilnice cerute o singură dată pe zi pentru căderi + direcție
import { turaAgitate } from "./lib/tura-agitate.mjs";
import { turaSemnaleAliniate } from "./lib/tura-semnale-aliniate.mjs";   /* v101.224 */
import { citesteStare } from "./lib/tura-agitate.mjs";
import { turaMonedeBot } from "./lib/tura-monede-bot.mjs";   // v101.214 (Radar v100.395): monedele de bot direcțional, o dată pe oră
import { turaTrendPuternic, excluseCuBaza } from "./lib/tura-trend-puternic.mjs";
import * as SM from "./lib/semnal-monede.mjs";   /* v101.223 (Radar v100.407): moneda boților de semnal închiși (arhiva le dă base „-”) */
import { EXCLUSE } from "./lib/tura-caderi.mjs";
import { spark } from "./lib/spark.mjs";
import { turaLargimeCrypto } from "./lib/tura-largime-crypto.mjs";   // v101.174 (Radar v100.331): lărgimea crypto a Piața azi, la 30 min, pe server
import { turaCurbaStop } from "./lib/tura-curba-stop.mjs";   // v101.171 (Radar v100.313): curba stopului, la 6 ore, 21 de perechi Binance 1h
import { liniiProbeRaport, zileLipsa } from "./lib/probe-raport.mjs";   // v101.170 (I-844): probele înainte în raportul de duminică   // v101.163: proba PROSPECTIVĂ a spargerii A (ziua UTC închisă, o dată; verdict după 2027-02-01)
import { turaIdei as turaIdeiModul, regimProaspat } from "./lib/tura-idei.mjs";
import { CalendarBursa } from "./lib/calendar-bursa.mjs";
import { bareZi } from "./lib/bare-zi.mjs";
import { turaIngust as turaIngustModul } from "./lib/tura-ingust.mjs";
import { turaVarianteNoapte as turaVarianteNoapteModul, mcsDinPagina } from "./lib/tura-variante-noapte.mjs";   // v101.88 (el: „fa idei”)
import { turaMonteCarloBot as turaMonteCarloBotModul, gridSimDinPagina, liniaMonteCarlo } from "./lib/tura-monte-carlo-bot.mjs";
import { firGridSim } from "./lib/fir-gridsim.mjs";   // v100.356 (I-892): calculul turei Monte Carlo pe un fir separat (bucla nu mai stă 6–19 s)   // v101.89 (el 08.10: „fa ideile” - B); v101.90: + rândul de dimineață
import { turaPiata as turaPiataModul } from "./lib/tura-piata.mjs";
import { turaNotaTv, verdictDinLumanari, zileDinJurnal, imbinaZile, bilantDinZile, judecataDinZile } from "./lib/tura-nota-tv.mjs";   // v101.178 (I-875, Radar v100.339): jurnalul notei TradingView cu bara în curs
import { incarcaMotor } from "./lib/motor-pagina.mjs";   // v101.179: motorul paginii (calc), pentru verdictul scris lângă nota TradingView
import { turaScan as turaScanModul } from "./lib/tura-scan.mjs";
import { faCopie } from "./lib/copie.mjs";
import os from "node:os";
import { execFile, spawn } from "node:child_process";
import { adresaTailscale } from "./lib/adresa-radar.mjs";
import { turaT212 as turaT212Modul, turaPlanuri as turaPlanuriModul, turaCfActiuni as turaCfActiuniModul } from "./lib/tura-t212.mjs";
import { turaT212Exec, itemeUmplute } from "./lib/tura-t212.mjs";   // v100.259 (punctul 18): + umplerile ordinelor parțiale   // v101.102: completarea o dată a istoricului (tipul ordinului, ora) - jurnalul de execuție
import { ziSesiune, construiestePoza, alerteSLTP, fxDinPozitii, costLeiDinLoturi, monedaBursa, nivDinNiveluri, prevClose, prevSimbol, cadentaPoza, alerteSimboluri, alerteT212Pasi, alertaBotPas, bataieNecesara, paznicLaDupaEsec, amprentaPoza, urcaPoza, planTuraPoza, pret30DinIstoric, pret24hDinIstoric, ziDinKlines } from "./lib/poza.mjs";
import { creeazaYahooExtra } from "./lib/yahoo-extra.mjs";
import { strangeBoti } from "./lib/tura-arhiva-boti.mjs";
import { avertizariPornire } from "./lib/tura-pornire.mjs";
import { turaProfil as turaProfilModul, eNoapte } from "./lib/tura-profil.mjs";   // v101.26 (pachetul 1)
import { turaArhivaOre as turaArhivaOreModul, planArhiva } from "./lib/tura-arhiva-ore.mjs";   // v101.69 (el: „fă 5”): barele de 1 h ale arhivei boților
import { turaProbabilitati as turaProbabilitatiModul } from "./lib/tura-probabilitati.mjs";   // v101.27 (pachetul 2a)
import { turaRetea as turaReteaModul } from "./lib/tura-retea.mjs";   // v101.56 (rețeaua neuronală, livrarea 1)
import { doarIncheiate, ceasCereri } from "./lib/bare-incheiate.mjs";   /* v100.407 (R1): pe disc doar barele de 1 h încheiate (profilul, probabilitățile, rețeaua), socotite de la cererea paginii celei noi */
import { bilantDinBusola } from "./lib/din-busola.mjs";   // v101.65 (ideea 1): bilanțul Busolei despre predicțiile 🧠
import { unesteZile, randuriInchise } from "../retea/date-t212.mjs";   // v101.64 (L2, revizia 🟡6): barele zilnice se adună peste 2 ani
import { sugestiiDimineata } from "./lib/tura-sugestii-actiuni.mjs";   // v101.81 (pagina Sugestii): acțiunile US + EU
import { universEU } from "./lib/univers-eu.mjs";
import { turaSalt as turaSaltModul } from "./lib/tura-salt.mjs";   // v101.82 (pagina Salt)
import { turaSaltPozitii as turaSaltPozitiiModul, alertaFaraPreturi, liniaDimineataSalt } from "./lib/tura-salt-pozitii.mjs";   // v101.84: alerta la stop + rezumatul Salt; v101.85: „n-am prețuri” + rândul de dimineață
import { adaugaInJurnal, alertePentruPoza, pozaInLimita } from "./lib/alerte-zi.mjs";   // v101.86 (el 07.10): pagina alerts în două - alertele de azi
import { aplicaCereriSalt, listaSaltSigura } from "./lib/salt-cereri.mjs";   // v101.86: pozițiile Salt adăugate de pe pagina alerts
import { turaSugestii as turaSugestiiModul } from "./lib/tura-sugestii.mjs";   // v101.58 (reveniri + short)
import { depoziteToataLista } from "./lib/toata-lista-disc.mjs";   /* v101.221 (I-995): discul registrului „toată lista” */
import { turaLatime as turaLatimeModul, cereBinance } from "./lib/tura-latime.mjs";   // v101.93 (I-583): lățimea pieței pe 150 perp-uri Binance
import { pazaPas, notaVeche, pentruServer, cheiaBot } from "./lib/paza-boti.mjs";
import { turaCont as turaContModul } from "./lib/tura-cont.mjs";
import { turaVerdicte as turaVerdicteModul } from "./lib/tura-verdicte.mjs";
import { turaTrend as turaTrendModul } from "./lib/tura-trend.mjs";   // v101.111: „Trend 12 luni” din robotul premarket_scanner, în KV + jurnalul verdictelor
import { turaProbaGrid as turaProbaGridModul } from "./lib/proba-grid.mjs";   // v101.182 (16.11): proba gridului - lista „Pe ce aș porni” față de monede alese la întâmplare, la 7 zile, pe bare de 1 minut
import { turaCaderi as turaCaderiModul } from "./lib/tura-caderi.mjs";   // v101.168 (07.11): „📉 După o cădere mare (în probă)” - căderile de ieri pe Binance + urmărirea înainte (proba din 07.11)
import { turaDirectie as turaDirectieModul } from "./lib/tura-directie.mjs";   // v101.169 (07.11): „🎯 Direcția pe 7 zile (în probă)” - primele 10 monede Pionex, M1 / M2, urmărirea la 7 zile (proba din 07.11)
import { turaSectoare as turaSectoareModul } from "./lib/tura-sectoare.mjs";   // v101.105: topul pe sectoare + DVOL   // v101.103 (jurnalul verdictelor + corecția pentru teste multiple)   // v101.102 (contul întreg): risc agregat, stres, reconciliere, randament
import { cuSansa, sansaLaMargine } from "./lib/sansa-margine.mjs";   // v101.226: șansa din mesajul de margine
import { lipsaConfirmata } from "./lib/paza-boti.mjs";
import * as S from "./lib/sanatate-colector.mjs";
import { ponderiT212 } from "./lib/ponderi-t212.mjs";   /* v101.116 (auditul sever, 🔵7): ponderile pe aceeași monedă */   /* v101.116 (auditul sever): căderea pe parolă (S1), lista goală a boților (C3) */
import { bilantNoteaza, pandaJudeca, bilantAlerte } from "./lib/paza-boti.mjs";   // v101.108/109: bilanțul alertelor de direcție (pânda, Busola, vocile, BTC)   // v100.173 (auditul Opus): botul „dispărut” confirmat 3 ture
import { noteazaHotarare, judecaHotarari, raportHotarari, actualizeazaBilant, verdictDinRegistru, anuntBilant } from "./lib/tura-monte-carlo-bot.mjs";   /* v100.356 (I-894): + anuntBilant */   /* v100.355: + registrul regulii B */   /* v101.189: „Ce fac cu botul ăsta?” urmărit pe barele reale */
import { vociBot, schimbareVoci, judecaVoci, ferestreRegim, noteazaMc, judecaMc, judecaMcLaInchidere, raportMc, noteazaScurtBoti, judecaScurt, judecaScurtLaInchidere, raportScurt } from "./lib/tura-monte-carlo-bot.mjs";   /* v101.118: + calibrarea verdictului; v100.271: + riscul pe termen scurt verificat */   // v101.92 (I-577, I-579)   // v101.59 (Busola 1.36, §2 „paza boților”); v101.60: + pentruServer (I-513); v101.62: + cheiaBot (I-523)
import { titluDimineata } from "./lib/dimineata-titlu.mjs";   // v101.62 (I-526): rândul-verdict din capul rezumatului de dimineață
import * as SR from "./lib/sanatate-rute.mjs";   // v101.166 (I-833): erorile 5xx pe rută, turele fără reușită 24 h, cauza reală a unui „fetch failed”
import { creeazaCacheBoti, creeazaMemo } from "./lib/cache-pionex.mjs";   // v101.166 (I-838): lista boților la 30 s, lumânările de 1 h de dimineață o dată
import { klinesIncrementale } from "./lib/lumanari-disc.mjs";   // v101.166 (I-838): lumânările de 4h / 1 zi de pe disc, doar coada
import { pornesteMartorBucla } from "./lib/martor-bucla.mjs";   // v101.167 (06.11): o notă când bucla stă blocată peste 5 s
import * as POL from "./lib/politica-alerte.mjs";   // v101.166 (I-831): politica alertelor - noaptea, treptele, critic o dată pe episod; pragurile ALESE, într-un loc
import { alcatuieste as pentruBusola, intrariRetea, trimiteBusolei, cheiaBotilorBusola, secretScriereBusola, inchisiProaspeti } from "./lib/pentru-busola.mjs";   // v101.60 (I-515 + I-498): fișierul local pentru Busola
/* v101.132 (20.10, el: „fa idei”): candidatul neconfirmat pleacă lângă regimul ținut, nu în locul lui */
/* v101.207 (20.11, Radar v100.373): Tabloul - șansele marginii pe 1 h și 4 h în jurnalul de calibrare, registrul sfaturilor cu un sfat o dată pe bot și banii peste reper, motivul „aruncării de ban” păstrat */
/* v101.208 (21.11, Radar v100.374): proba marginii (drumul boților închiși din KV, bilanțul în proba:margine, drumul rărit în drum:<bot>) + Consilierul: botul fără stop, afară din grid, pe minus = roșu */
const VERSIUNE_COLECTOR = "v101.228";   /* v101.228 (24.12.2026): „nu mai poate citi botul” spune pe românește când cheia Pionex a expirat și ce e de făcut */   /* v101.227 (16.12.2026): șansa din mesajul de margine - limita vârstei barelor 3,5 ore (2 ore tăcea cifrele o parte din oră) */   /* v101.226 (16.12.2026): mesajul „prețul e la X% de marginea…” spune și cât de des e atinsă în 1 h / 4 h (scripts/lib/sansa-margine.mjs) */   /* v101.225 (15.12.2026, Busola 1.91): Busola măsoară doar la cerere ⇒ nota „n-a mai măsurat” tace */   /* v101.224 (14.12.2026, Radar v100.408): tura „Semnale aliniate” la 5 minute */   /* v101.221 (05.12.2026, Radar v100.405, I-995, el: „5 fa”): registrul „toată lista” al listei „Pe ce aș porni” (data/toata-lista, barele din data/pionex-1h), lângă porn2 neatins */   /* v101.220 (04.12.2026, Radar v100.404): pachetul perechiEst tăiat după mărime (urmele boților închiși 72 h,
   Perechi.taie la 70% din plafonul de 256 KB) + acțiunile cu numele ≠ baza Pionex (ANT) învățate la pornire și în tura de clasament.
   05.12 (I-993, el: „fa tot”): pornirea perechilor doar dintr-o citire sigură (citit:false ⇒ nu de la zero; KV gol ⇒ copia de pe disc
   data/perechi-est-copie.json), alerta „peste plafon” o dată la 24 h, tura de perechi în sănătate, plasa scrierilor pe acțiune (SR.pasScrieri)
   și plafonul clasamentului de 128 KB; revizia scepticului: sănătatea pe Discord, stările stricate nu opresc tura, „nu confirmă” la expirare,
   expirările tac cât citirea boților pică, 429 numărat, pragul plafonat la 72 h. I-996: lista de rezervă când lista Pionex pică, santinela pe
   contract (perpetue noi „de verificat”, data/actiuni-de-verificat.json cu .bak, reînvățate la pornire). I-994: tura trend îngheață t-ul regulii de Short.
   v101.219 (02.12.2026, Radar v100.403): tura „Trend puternic acum” (scripts/lib/tura-trend-puternic.mjs) */ /* v101.216 (28.11, Radar v100.398, I-972): tura „Agitate acum” - lista Pionex o dată pe minut, mesajul „s-a aprins” (scripts/lib/tura-agitate.mjs) */ /* v101.215 (27.11, Radar v100.396, auditul 26.11): alertele pe episod (politica-alerte), paza boților de semnal (lichidarea estimată, pierderea, poziția veche), monedele de bot cu ultimul preț văzut */ /* v101.214 (26.11, Radar v100.395): tura monedelor de bot direcțional (tura-monede-bot.mjs, o dată pe oră; KV monede-bot; Discord: monedă nouă în primele 3, bot pe monedă junk, lista care nu se mai reface) */ /* v101.213 (24.11, Radar v100.384, I-935): Monte Carlo pe bot ține ultimele 48 de socotiri (istoric) în KV */
/* v101.212 (24.11, Radar v100.383): Monte Carlo pe bot pornește din banii din Pionex (totalPionex) - stopul / ținta în procente cad la banii lui */
/* v101.211 (23.11, Radar v100.380): tura boților de SEMNAL (turaSemnale) - intrările / ieșirile lor și oprirea, poza câmpurilor Pionex pe disc */
/* v101.210 (22.11, Radar v100.377): raportul de risc duce și plata boților pe vârsta atinsă (RiscLuna.plataPeVarste, I-907); tura probei pierderii („închid la −5% din sumă”, pre-înregistrată); alerta „a trecut de 4 ore și e pe minus” · v101.209 (21.11, Radar v100.376): riscul scurt din Monte Carlo (1 h / 4 h / 24 h) duce și șansa take-profit-ului (pTp, din GridSim.riscScurt) · v101.206 (20.11, Radar v100.370): Contul întreg - crizele cu mișcarea leului, pragul de risc „de acum” ținut pe rândul zilei (proba pe zilele reale), riscul pe 250 de zile de bursă și cu un bot în cont. */ /* v101.205 (20.11, Radar v100.369): Contul întreg - boții în lei net pe bucăți (fără procent), riscul pe agitația de acum + proba pe zilele reale, toate perechile corelate, Salt necitit = lipsă, ziua valorii = închiderea (rescrisă la fiecare tură, cu ora citirii), lecția pe săptămâna României, seriile celor 4 grafice. */ /* v101.204 (19.11, Radar v100.367): alertele - repetările doar în Radar (și pe Discord), coada KV orice ar face Discordul, registrul alertelor judecat față de piață. v101.203 v101.203 (19.11, Radar v100.366): ideile T212 urmărite față de Nasdaq-100 din aceeași zi, la 20 de zile (Idei.urmarireZi). v101.202 v101.202 (19.11, Radar v100.365): Salt - poza zilnică a ideilor (data/salt-poze.jsonl), urmărirea lor și dovada listelor față de aceeași zi. v101.201 v101.201 (19.11, Radar v100.364): tura de laborator închide ofertele carnetului pe monede scoase de pe bursă. v101.200 (18.11, Radar v100.363): Scannerul - poza zilnică (data/scan-poze.jsonl), răcirea alertelor de rețetă (12 h), prețul formatat pe Discord, istoricul rețetelor față de aceeași zi. */ /* v101.199 (18.11, Radar v100.362): Carnetul fișei - laboratorul noaptea la oră fixă (05:00–09:00 RO), carnetul doar din tură întreagă, ofertele păstrate toate, raportul cu analiza nouă (față de „mereu LARG”, media pe cazuri cu interval, „aștept” ⇒ stopul, calibrarea cu interval). */ /* v101.198 (18.11, Radar v100.361): Trade-ul zilei pe Discord - prețul 1–10 USDT cu 3 zecimale, mediana mișcării, sursa benzii după 15 UTC; seara Comportament: închiderea în minute nu mai e regulă încălcată, sfatul despre minute după datele lui. */ /* v101.197 (18.11, Radar v100.360): pagina Comportament cinstită - regulile judecate pe bot (comportament-dovezi.mjs), evaluarea pe două axe (față de ziua lui + regulile atinse), grafice, botiActivi; proba „3 la rând” (tura-trei-la-rand.mjs). */ /* v101.196 (18.11, Radar v100.359): raportul de duminică cinstit - „ce s-a întâmplat” descriptiv, greșeala doar dovedită (JurnalDovezi, în aceeași zi) */   /* v101.195 (17.11, Radar v100.357): alerta refuzată de Discord, pusă la coadă, nu se mai pune încă o dată la tura următoare; fișa probelor de bot (H = 2, fără fișierul de 1 h) cel mult AȘTEAPTĂ (I-896) */   /* v101.194 (17.11, Radar v100.356, el: „fă tot”): tura Monte Carlo pe un fir separat (I-892), verdictul bilanțului pe Discord o dată (I-894), calibrarea tabelului «Ce fac» în registru (I-893), partea nevăzută re-măsurată lunar, noaptea, proces separat (I-895) */   /* v101.193 (17.11, Radar v100.355): bilanțul hotărârilor cu verdict (regula B: la 30 / 60 de zile, Hall 2,6, registrul data/hot-bilant.json; «au pierdut» ⇒ nicio recomandare «altceva»), acțiunile tokenizate învățate la pornire (I-889) */   /* v101.192 (17.11, Radar v100.354): „Ce fac cu botul ăsta?” primește lichidarea din Pionex (stopurile propuse niciodată dincolo de ea) */   /* v101.191 (17.11, Radar v100.353, el: „continuă” pe Oscilo): tura „🔁 Oscilo (în probă)” - o dată pe zi după 00:30 UTC, primele 100 PERP Pionex pe bare de 1 h (data/pionex-1h, doar coada), canalul de ±5–10% pe 14 zile notat (data/oscilo/<zi>.json) și judecat la 7 zile (canalul ține? + gridul în 3 variante fixate înainte), lista + urmărirea în KV sugestii:oscilo */   /* v101.190 (17.11, Radar v100.352, auditul): nota hotărârii = ce s-a afișat + versiunea, Discord la 2 h / histerezis pe 3 / ≤ 4 pe zi / noaptea, bilanțul pe ferestre fără suprapunere, jurnalul hotărârilor în hot-jurnal.json (+ .bak), lumânările 15M după vârsta cache-ului, urmărirea Simulatorului cu coada rotită și ≤ 3 monede noi */   /* v101.189 (16.11, Radar v100.351): „Ce fac cu botul ăsta?” la 30 de minute pe boții activi (Discord la schimbare confirmată, ≤ 1/oră), jurnalul hotărârilor judecat pe barele reale; verdictele Simulatorului pentru un bot nou judecate după 7 zile */   /* v101.188 (16.11, Radar v100.350): Discordul Monte Carlo cu poziția Pionex și regula mediei (laboratorul rămâne pe volum: lista paginii e aleasă pe rezultat) */   /* v101.187 (16.11, Radar v100.349, auditul paginii Grid): urmărirea fișelor pe 1 minut (tura-fise.mjs), laboratorul înghețat pe blocuri de 60 de zile (registrul) */   /* v101.186 (16.11, Radar v100.348, revizia 2): în registru doar zile întregi (registrul se oprește la prima zi negata); fișierul registrului sigur (.stricat-, .bak, fsync); proba gridului cu verdictul înghețat în stare */   /* v101.185 (16.11, Radar v100.347, revizia v100.346): registrele de ferestre pe disc (data/verdict-registre.json) - verdictul la 26 se poate atinge și rămâne; sectoare: hărți de index, membrii de la notare, barele firmelor ieșite, intrarea la deschiderea următoare; spark doar primii 40 */   /* v101.184 (16.11, Radar v100.346): seria `spark` (30 de închideri zilnice) lângă rândurile Sugestiilor - clasament (lichizii), reveniri US / EU, topul pe sectoare; verdictul listelor calculat (verdict-ferestre.mjs) + urmărirea înainte a sectoarelor */   /* v101.183 (16.11, Radar v100.345): notările gridului îngust poartă reg 2 (lista de la 16.11); sugestiiIntraday scoasă */   /* v101.182 (16.11, Radar v100.344, auditul Sugestiilor): funding-ul pe 7 zile în clasament, urmărirea revenirii US / EU față de reper, notările regulii noi a boților, proba gridului, fără tura intraday și listele scoase */   /* v101.181 (14.11, Radar v100.343, I-887): tura de clasament scoate perpetuele noi cu formă de acțiune tokenizată (lista simbolurilor Pionex, ținută 6 ore) */   /* v101.180 (14.11, Radar v100.341, I-878): bilanțul pe zile al jurnalului notei TradingView ajunge la pagină; judecata unică de la 90 de zile, ținută pe disc */   /* v101.179 (14.11, Radar v100.340, restul I-875): jurnalul notei TradingView notează și verdictul Radarului (calc-ul paginii pe bare închise, 4 ore și 1 zi) */   /* v101.178 (13.11, Radar v100.339, auditul Tabloului): jurnalul notei TradingView cu bara în curs (I-875: o notare pe bară de 4 ore pentru monedele boților, judecată după 4 bare; doar citire) + Monte Carlo cu stopul și ținta socotite de aici încolo când reluarea oprește un bot care rulează (I-868), iar verdictele oarbe nu mai intră la scor · v101.177 (13.11, Radar v100.337): pe Discord, poziția T212 sub stopul calculat de 5 / 10 / 20 / 40 de ședințe (o alertă pe treaptă și pe episod, cifra în lei ca pe pagina T212) · v101.176 (13.11, Radar v100.333): tura sugestiilor respiră între monede și se reia în aceeași zi, seria pe zile (peZile), cere() reîncearcă o dată un GET cu „fetch failed”; trendul Nasdaq pe ziua închisă, frâna 2 h după eveniment · v101.175 (12.11, Radar v100.332): calendarul căzut = eveniment necunoscut (nu „fără eveniment”), lățimea Nasdaq > 30 h nu intră în verdict, verdictul bursei fără lățime nu mai e „larg” · v101.174 (12.11, Radar v100.331): listele de monede față de piață (revenireFata / shortFata), lărgimea crypto la 30 min · v101.173 (12.11, Radar v100.330): „botul a ajuns pe zero” doar după o pierdere de cel puțin 1% (_subZero) · v101.172 (08.11, Radar v100.314): alertele T212 de stop / țintă cu $ cu virgulă, pasul Trade-ului zilei cu o zecimală de la 1% · v101.171 (08.11, Radar v100.313): curba stopului la 6 ore (21 de perechi Binance 1h ⇒ KV curbaStop) + atr1h în prob:<bot> · v101.170 (07.11, el: „fă tot” pe I-842..I-847): tura probelor o dată pe oră (caietul de păreri judecat din Binance, stadiul probei A pentru pagina Probe), un singur panou zilnic Binance pentru căderi + direcție (aceleași bare, cerute o dată), probele înainte în raportul de duminică */   /* v101.169 (07.11): tura „direcție” (direcția pe 7 zile a primelor 10 monede Pionex, în probă: istoricul n-a aflat nimic, urmărirea înainte), după tura căderilor; v101.168 (07.11): tura „căderi” (sugestiile după o cădere mare, în probă: proba pre-înregistrată A / B / C = n-am aflat, urmărirea înainte + proba P); v101.167 (06.11): colectorul fără blocaje (disciplina banda 44 s ⇒ 0,14 s, cache pe monedă, martorul buclei) + P3 cu ziua făcută (I-841); v101.166 (05.11, auditul final, I-827/I-828/I-830..I-833/I-838): evaluările la zero boți, alerte mai puține, sănătatea colectorului, textele spre VPS, cache Pionex, paza Busolei cinstită; v101.165 (05.11, auditul Busolei 🔴 2 + I-823): alarma „Busola n-a mai măsurat” după programul REAL de pe VPS (rezumat.program; fără cea falsă de la 23:02), titlul „trebuia la HH:MM”, mesajul trimite la VPS, fără wrangler login acasă */   /* v101.164 (05.11, el: „fa toate” - ideea I-810): în rezumatul de dimineață, o linie „📏 Range Filter 1h” cu boții al căror RF 1h s-a întors CONTRA în ultimele 24 de bare (scripts/lib/rf-dimineata.mjs, aceeași citire ca pagina Range Filter; RF nedovedit ⇒ doar informație, fără alertă) */   /* v101.163 (03.11, el: „alte idei?” → „fă”): proba PROSPECTIVĂ a spargerii A (scripts/lib/tura-proba-a.mjs: ziua UTC închisă judecată o dată pe 21 de perechi, data/proba-a.jsonl, rândul de duminică fără verdict înainte de 2027-02-01); capul mesajului „Trade-ul zilei” spune cât s-a format din mișcarea zilei și weekendul */   /* v101.162 (03.11, el: „pagina, ca să fie de folos dimineața”): „🎯 Trade-ul zilei” pe Discord după rezumatul de dimineață (scripts/lib/tura-trade-zilei.mjs: boții + BTC/ETH/SOL, aceleași calcule ca pagina) */   /* v101.161 (02.11, el: „da scoate-le și de pe Discord”): rezumatul de dimineață fără ideile T212 (Consilier.rezumatDimineata), doar „Pe ce aș porni un bot” */   /* v101.160 (02.11, el: „gata?”): clasamentul trimite și s24h + mr (mișcarea pe 24 h, cu semn, și cât din pragul ei de „mișcare mare”), r4h / r24h la 4 zecimale; tura Idei trimite câte acțiuni trec regula revenirii (nReveniri) */   /* v101.159 (01.11, Sugestii v100.292): urmărirea „Pe ce aș porni” la orizont fix, pe zile, față de piață */   /* v101.158 (01.11, el: „pagina dedicată în Radar pe comportament”): raportul paginii Comportament la fiecare tură a frânei (KV comportament:raport); evaluările țin și textul de pe Discord, pornirile moneda și direcția */   /* v101.156 (31.10, el: „duminica, raport de profitabilitate real”): profitul REALIZAT pe săptămână / lună / an / total, boți și Trading 212 separat, doar închise - în canalul evaluărilor */   /* v101.155 (31.10, el: „ok, fă” - ideile 1, 2, 6): seara pe scurt (22:00) și oglinda lunii (pe 1, de la 9) în canalul evaluărilor; JurnalTrade.din liniar */   /* v101.154 (31.10, el: „fa” - ideile evaluării): luna asta pe regulile încălcate în fiecare evaluare; regulile pe date noi în raportul de duminică (descriptiv, fără verdict); nota din Radar când webhook-ul evaluărilor nu merge; ziua României corectă și în zilele schimbării orei */   /* v101.153 (31.10, el: „mesaj după fiecare bot închis: ce am greșit, ce am făcut bine, sfaturi”): evaluarea deciziilor fiecărui bot închis, pornirile cu frâna trasă și întrebarea despre pragul pe 7 zile - în canalul lui separat (DISCORD_WEBHOOK_EVALUARI); săptămâna frânei în raportul de duminică */   /* v101.152 (30.10, el: „fă tot”): frâna contului cu pragul „boți porniți azi” (implicit 7); treapta timpurie a alertei de bandă (sub jumătate întoarse) */   /* v101.151 (30.10, el: „față de ieri pare blocat”): poza de dimineață ține și ora ei (boții închiși după ea intră în „față de ieri”) */   /* v101.150 (30.10, el: „ok fă idei”): starea turelor de clasament pe server + alerta după 3 picate; corpul măsurat pe plafonul rutei înainte de trimitere, alertă de la 75% */   /* v101.149 (30.10, el: „piața azi nu arată nimic”): clasamentul trimis doar cu câmpurile pe care ruta le păstrează - cu `regim.mare` trecea de 64 KB (413 din 29.10 19:24) */   /* v101.148 (30.10): actiuni-semnale.js - eticheta grupelor orare cu pragul din săptămânile cu decalaj */   /* v101.147 (30.10): restul auditului - starea alertelor scrisă amânat, Discord fără dubluri, proba futures, lichidarea întâi, motivul închiderii în arhivă */   /* v101.146 (29.10): Monte Carlo pe 7 zile, regimul o dată pe oră, jurnalul riscului pe 1 h / 4 h / 1 zi */   /* v101.145 (29.10): scorul și riscul scurt Monte Carlo în KV, baza egală la închidere, fișa pe bare de 1 h, „mișcare mare” unică, alertele planului */   /* v101.144 (29.10): alerta „vremii” BTC–bursă pe pragurile din Macro.PRAGURI (urmează peste 0,6, pe drumul lui de la 0,2 în jos) */   /* v101.143 (29.10, auditul aplicației): pulsul paznicului doar cu boții citiți, anunțul căderii serverului prin drumul alertelor, coada veche înaintea mesajelor noi */   /* v101.142 (29.10, el: „fa ideile”): F6 alerta „funding-ul s-a întors” (alerte.js) + F7 proba futures pe date noi (lib/futures-proba.mjs) */   /* v101.141 (23.10, „hai să facem tot”): alertele pe 7 zile, stopurile T212 cu vârstă, poza mai rară, nu iese fără server, semnalul de ieșire, CMG_CA, pornește doar din dosarul principal, fișa cu Monte Carlo, poarta gridului pe bani. Procesul pornit rămâne pe build-ul cu care a pornit până îl repornești */   /* v101.140 (23.10, auditul „absolut tot”): „mută gridul” fără setări când fișa zice NU / piața în mișcare; PORNEȘTE cere media pe test peste zero. Procesul pornit rămâne pe build-ul cu care a pornit până îl repornești */   /* v101.139 (23.10, el: „fa idei”): la short, Consilierul vorbește despre marginea de sus; pe Discord, moneda instrumentului rămâne cea a lui (GBp, £), fără conversie. Procesul pornit rămâne pe build-ul cu care a pornit până îl repornești */   /* v101.138 (23.10, el: „fa idei”): pe Discord, sub prețul 10, bucățile ies întregi; de la 10 rămân două zecimale. Procesul pornit rămâne pe build-ul cu care a pornit până îl repornești */   /* v101.137 (23.10, el: „fa tot”): prețul 0 nu intră în seria de 30 și nu pornește „în afara gridului”; procesul pornit rămâne pe versiunea veche până îl repornești */   /* v101.136 (21.10, el: „code și design”): cont:zile ține semnul funding-ului, long sau short, doar când pauza și evenimentul s-au citit */   /* v101.135 (21.10, el: „fa tot”): cont:zile ține și la, o dată pe zi, doar când pauza și evenimentul s-au citit */   /* v101.134 (21.10, el: „amprenta”): gura care invită aude semnul funding-ului deja măsurat */   /* v101.133 (21.10, el: „fa idei”): cont:zile ține pauza, VaR-ul și evenimentul, o dată pe zi */   /* v101.131 (20.10, el: „regimul macro mereu actualizat”): citirea picată sau parțială eliberează la_macro, tura următoare reia */   /* v101.130 (20.10, el: „fa idei”): dimineața primește regimul macro ținut dacă e proaspăt (≤ 2 h); bara zilnică EU se scoate până la închiderea bursei ei */   /* v101.129 (19.10, auditul scorului): turaScor la 10 minute (rula la fiecare minut), țintele ridicate anunțate iar */   /* v101.128 (19.10): scorul sezonului și pentru Trading 212 (pauza, țintele), nimic cât sezonul e oprit */   /* v101.127 (19.10, scorul sezonului, ideea 2): pe Discord pauza la N pierderi la rând și țintele atinse (turaScor, după arhiva boților) */   /* v101.126 (19.10, auditul din toate direcțiile): alerta „nu mai pot judeca lichidarea”, contrafactualul fără roată, timeout ≠ server oprit, hărțile curățate */   /* v101.125 (17.10): pentru-busola.json duce și episoadele alertelor + martorii (Busola le judecă la date fixe) */   /* v101.124 (17.10): pentru-busola.json duce și banii Pionex ai botului (grile, comisioane, funding, suma pusă) — Busola: „unde pleacă banii” */   /* v101.123 (16.10): omul mort — Busola n-a mai măsurat ⇒ Discord, pragul după programul ei */   /* v101.122 (16.10, auditul Busolei): distanța până la lichidare pe botul deschis în pentru-busola.json */   /* v101.121 (15.10, Busola I-636): boții merg și DIRECT în Busola (POST la worker-ul ei, după fiecare scriere a pentru-busola.json) */   /* v101.120 (15.10): profitul de acum al botului deschis în pentru-busola.json */   /* v101.119 (15.10): prețul de acum al botului în pentru-busola.json */   /* v101.118 (15.10, „fă tot” B1): verdictul Monte Carlo pe boți verificat pe ce a urmat (Brier, cutiile) */   /* v101.117 (15.10): intervalul gridului (jos/sus) + tipul botului în pentru-busola.json, pentru „IEȘIT DIN GRID” din Busola „Acum” */   /* v101.116 (14.10 noaptea, „repară și fă tot”): auditul sever reparat pe toate zonele */   /* v101.115 (14.10 seara, „repară toate”): coșurile judecate pe zi, bilanțul Trend cu t și abaterea */   /* v101.114 (14.10): Scorul zilei din „Piața azi” în jurnalul verdictelor */   // v101.113 (14.10, „fă tot”): rigla Trend peste SPY + 20/60 z, proba PAZNIC–lățime zilnic, rândul Trend în raportul de duminică; v101.112: saltul într-o zi din robot ajunge în Sugestii; v101.111 (el 14.10: „integrează cum ai zis”): tura Trend 12 luni, tura-trend.mjs; v101.110 (el 13.10: „fă idei”): bilanțul judecă și la 24 h + episoadele (ultimele 30) trimise cu starea pazei, pentru pagina Alerts; v101.109 v101.109 (el 13.10: „fă idei”): bilanțul cu martor și pe alertele Busolei (invers, vocile, BTC) + trimis cu starea pazei, ca Tabloul să-l arate; v101.108 v101.108 (el 13.10: „fă idei”): alerta „contra” spune lichidarea în zile obișnuite + bilanțul ei (episoade vs martor, la 72 h) în raportul de duminică; v101.107 (el 13.10: „fă idei”): paza boților anunță botul CONTRA direcției monedei din pândă (o dată pe episod, cel mult la 24 h); v101.106 v101.106 (disciplina): statistica ieșirii din bandă zilnic, alerta pe viu, gărzile și lecția săptămânii în tura contului; v101.105 (factori și sectoare): universul SUA din screenerul Nasdaq, topul pe sectoare o dată pe zi, DVOL la o oră, factorii / atribuirea / MAE / volatilitatea în raportul contului; v101.104 (revizia contului întreg): monedele T212, fitilurile crizelor, pauza după eșec, loturile verdictelor, cursorul completării pe pagină; v101.103 (contul întreg + jurnalul verdictelor): riscul agregat, crizele, reconcilierea, randamentul, execuția, verdictele cu corecția pentru teste multiple, completarea istoricului T212; v101.102 (contul întreg, prima formă); v101.101 (reparațiile rămase): calendarul burselor, coada Discord pe niveluri, poza în trepte, frâna fără arhivă, cursul BNR, arhiva după 2 pagini știute; v101.100 (revizia reparațiilor): socoteala deblocată, lista goală nu mai e „dispărut”, arhiva completă cerută, macro publicat la fiecare citire; v101.99 (auditul Opus): botul „dispărut” confirmat 3 ture, arhiva cerută la raport/frână/socoteală, simbolurile goale nu se țin minte, cursul doar din SUA; v101.98: regimul macro ținut se trimite acasă (Dashboard = Discord)
// v101.97 (revizia Opus): alerta de regim macro confirmată + cel mult o dată la 3 ore

const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(RAD, "data");
const BAZA = process.env.RADAR_URL || "http://127.0.0.1:8788";
const PAS_MS = Number(process.env.COLECTOR_PAS_MS) || 60000;
const DIRECTIE_MS = 5 * 60000;
const MAX_ESECURI = 15; // ~15 minute fara server -> anunt, apoi asteptare cu pauze tot mai lungi (v100.259: nu mai iese)
fs.mkdirSync(DATA, { recursive: true });

const LOG = path.join(DATA, "colector.log");
function jurnal(...a) {
  const linie = new Date().toISOString() + " " + a.join(" ") + "\n";
  // v100.40: rotirea si scrierea separat - o rotire picata (fisier tinut deschis de `tail -f`) nu mai lasa jurnalul mut
  // v100.259 (auditul 23.10, punctul 16): 3 rotiri (colector.log.1 … .3), nu una singură (.vechi)
  S.rotesteJurnal(fs, LOG);
  try { fs.appendFileSync(LOG, linie); } catch {}
  if (process.env.COLECTOR_CONSOLA) process.stdout.write(linie);
}
// v101.55 (ideea 2): numărătorile din jurnal - „1 bot”, „25 de boți” (TextRo.cate; rezerva știe aceeași regulă)
function cate(n, sg, pl) { if (typeof TextRo !== "undefined" && TextRo.cate) return TextRo.cate(n, sg, pl); var k = Math.round(Number(n)), r = Math.abs(k) % 100; return !isFinite(k) ? "— " + pl : k === 1 ? "1 " + sg : k + (r >= 20 || (r === 0 && Math.abs(k) >= 100) ? " de " : " ") + pl; }

// v100.259 (auditul 23.10, punctul 16): după o oprire bruscă jurnalul are octeți NUL - ies la pornire
if (!process.env.COLECTOR_DOAR_INCARCA) { const nul = S.curataNulJurnal(fs, LOG); if (nul) jurnal("jurnalul avea " + cate(nul, "octet NUL", "octeți NUL") + " (oprire bruscă a PC-ului) - curățat la pornire"); }
// v100.259 (auditul 23.10, punctul 17): repornirea fără administrator - livrarea (copie-de-lucru.mjs) lasă data\colector-iesi.semnal; mai nou decât
// pornirea ⇒ ies curat (bucla și ceasul de 10 s îl verifică), apoi sarcina „Crypto Radar pornire” pornește colectorul nou
const SEMNAL_IESIRE = path.join(DATA, "colector-iesi.semnal"), PORNIT_LA = Date.now();
// O singura instanta. Fisierul pid are si o "bataie de inima" (ora ultimei ture):
// un pid ramas dupa o oprire brusca a PC-ului poate fi refolosit de Windows pentru
// alt program, iar colectorul ar crede ca mai ruleaza unul si n-ar porni niciodata.
// Deci: alt colector conteaza ca viu doar daca procesul exista SI a batut recent.
const PID = path.join(DATA, "colector.pid");
const BATAIE_MS = 3 * PAS_MS;
// In modul de proba (COLECTOR_DOAR_INCARCA) nu se atinge pornirea unica: nici nu iese pentru
// ca ruleaza deja unul, nici nu scrie / sterge colector.pid-ul colectorului adevarat.
const DOAR_INCARCA = !!process.env.COLECTOR_DOAR_INCARCA;
// v101.141 (23.10): colectorul pornește DOAR din dosarul principal. Pornit dintr-o copie de lucru (crypto-lucru-*) are alt data\colector.pid,
// deci paza de PID de mai jos nu vede colectorul adevărat ⇒ alertele pleacă de două ori (azi 28 de mesaje duplicate pe Discord în ~2 minute).
const RAD_PRINCIPAL = process.env.COLECTOR_RADACINA || "C:\\Users\\Cimin\\crypto";
if (!DOAR_INCARCA && path.resolve(RAD).toLowerCase() !== path.resolve(RAD_PRINCIPAL).toLowerCase()) {
  console.log("colectorul pornește doar din dosarul principal (" + RAD_PRINCIPAL + "), nu din " + RAD + " - ies"); process.exit(0);
}
let pidVerificat = 0;   // v101.140: EPERM contează doar de la kill(…, 0), nu de la citirea fișierului
if (!DOAR_INCARCA) try {
  const [vechi, la] = fs.readFileSync(PID, "utf8").split(/\s+/).map(Number);
  if (vechi && vechi !== process.pid && Date.now() - (la || 0) < BATAIE_MS) {
    pidVerificat = vechi; process.kill(vechi, 0);
    jurnal("mai rulează un colector (PID " + vechi + ") - ies"); process.exit(0);
  }
  // v101.140 (auditul 23.10): colectorul pornit de sarcina S4U stă în sesiunea 0 ⇒ din sesiunea lui kill(…, 0) dă EPERM = rulează, nu „a murit”
} catch (e) { if (pidVerificat && e && e.code === "EPERM") { jurnal("mai rulează un colector (PID " + pidVerificat + "), în altă sesiune - ies"); process.exit(0); } }
// v101.215 (Radar v100.396, I-951, auditul 26.11): PID-ul se verifica si la FIECARE bataie, nu doar la pornire. Un colector agatat peste 3 pasi
// (tura lunga) lasa bataia sa imbatraneasca, al doilea porneste si scrie PID-ul lui; primul isi revine si il suprascria ⇒ doua colectoare pentru
// totdeauna (alerte dublate). Acum: in fisier e ALT proces, viu, cu bataie proaspata ⇒ acela a preluat ⇒ eu ies, fara sa-i scriu peste stare.
var iesireDublura = false;
function altColectorViu(txt, eu, acum) {
  const [p, la] = String(txt || "").split(/\s+/).map(Number);
  if (!p || p === eu || !(acum - (la || 0) < BATAIE_MS)) return 0;
  try { process.kill(p, 0); return p; } catch (e) { return e && e.code === "EPERM" ? p : 0; }
}
const bate = () => {
  if (DOAR_INCARCA || iesireDublura) return;
  let txt = ""; try { txt = fs.readFileSync(PID, "utf8"); } catch {}
  const alt = altColectorViu(txt, process.pid, Date.now());
  if (alt) { iesireDublura = true; try { process.removeListener("exit", golesteStarea); } catch {} /* nu scriu peste starea celui care a preluat */ jurnal("alt colector (PID " + alt + ") a preluat între timp - ies, ca alertele să nu plece de două ori"); process.exit(0); }
  try { fs.writeFileSync(PID, process.pid + " " + Date.now()); } catch {}
};
// v100.272 (revizia independentă): semnalul văzut în mijlocul turei ⇒ ieșirea la capătul ei (bucla cheamă iesiLaSemnal după tură), cel mult
// S.IESIRE_MAX_MS după semnal; var: citite din ceasul de 10 s, fără TDZ
var turaInCurs = false, iesireCerutaLa = 0;
function iesiLaSemnal() { if (DOAR_INCARCA) return; const semnal = S.verificaSemnal(fs, SEMNAL_IESIRE, PORNIT_LA) === "iesi", dec = S.decizieIesire({ semnal, turaInCurs, cerutaLa: iesireCerutaLa, acum: Date.now() });
  if (!semnal) iesireCerutaLa = 0;
  if (dec === "asteapta") { if (!iesireCerutaLa) { iesireCerutaLa = Date.now(); jurnal("semnal de ieșire (de la livrare) - ies la capătul turei, cel mult peste " + Math.round(S.IESIRE_MAX_MS / 1000) + " s"); } return; }
  if (dec === "iesi") { jurnal("semnal de ieșire (data\\colector-iesi.semnal, de la livrare) - ies curat, sarcina „Crypto Radar pornire” mă pornește din nou"); golesteStarea(); process.exit(0); } }   /* v100.272: starea amânată scrisă pe loc, înainte de repornire */
bate();
const curataPid = () => { if (DOAR_INCARCA) return; try { if (Number(fs.readFileSync(PID, "utf8").split(/\s+/)[0]) === process.pid) fs.unlinkSync(PID); } catch {} };
process.on("exit", curataPid);
process.on("SIGINT", () => process.exit(0));
process.on("SIGTERM", () => process.exit(0));
process.on("SIGHUP", () => process.exit(0));   // v100.272 (ideile auditului 29.10): consola închisă (Windows) ⇒ ieșire curată, cu starea scrisă (process.on("exit"))

function citesteVars() {
  const f = path.join(RAD, ".dev.vars");
  const o = {};
  for (const l of fs.readFileSync(f, "utf8").split(/\r?\n/)) { const i = l.indexOf("="); if (i > 0) o[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
  return o;
}
const TOKEN = citesteVars().APP_API_TOKEN;
if (!TOKEN) { jurnal("lipsește APP_API_TOKEN în .dev.vars - ies"); process.exit(1); }

// v79.1: canalul extern e OPRIT implicit (omul nu lucreaza cu ntfy). Alertele merg mereu
// in KV-ul de acasa (istoric-bot?action=alerte) si se vad in Radar; ALERTE_CANAL=ntfy le
// trimite si pe ntfy. Alt canal (telegram etc.) se leaga in trimiteAlerta(), o singura data.
// ALERTE_CANAL si DISCORD_WEBHOOK se citesc din .dev.vars (sau din mediu).
const VARS = citesteVarsSigur();
const CANAL = (process.env.ALERTE_CANAL || VARS.ALERTE_CANAL || (VARS.DISCORD_WEBHOOK ? "discord" : "radar")).toLowerCase();
const DISCORD_WEBHOOK = process.env.DISCORD_WEBHOOK || VARS.DISCORD_WEBHOOK || "";
// v101.153 (el, 31.10: „vreau să trimiți evaluările aici, să nu se amestece cu restul mesajelor”): canalul evaluărilor, cu coada lui pe disc
const canalEvaluari = creeazaCanal({ nume: "evaluări", webhook: process.env.DISCORD_WEBHOOK_EVALUARI || VARS.DISCORD_WEBHOOK_EVALUARI || "", fis: path.join(DATA, "de-trimis-evaluari.json"), fetch, jurnal, cheie: "DISCORD_WEBHOOK_EVALUARI" });
function citesteVarsSigur() { try { return citesteVars(); } catch { return {}; } }
// Canalul ntfy: nume secret, generat o data si pastrat in data/ntfy.json (doar cand e cerut).
const NTFY_FIS = path.join(DATA, "ntfy.json");
function canalNtfy() {
  try { const c = JSON.parse(fs.readFileSync(NTFY_FIS, "utf8")); if (/^[A-Za-z0-9_-]{8,64}$/.test(c.topic)) return { topic: c.topic, nou: false }; } catch {}
  const topic = "radar-" + crypto.randomBytes(12).toString("hex");
  fs.writeFileSync(NTFY_FIS, JSON.stringify({ topic, facut: new Date().toISOString() }, null, 2));
  return { topic, nou: true };
}
const NTFY = CANAL === "ntfy" ? canalNtfy() : { topic: null, nou: false };

function incarca(fisier, nume) {
  const src = fs.readFileSync(path.join(RAD, "public", "lib", fisier), "utf8");
  return new Function(src + "; return " + nume + ";")();
}
incarca("text-ro.js", "TextRo");   // v101.41 (sfaturi concise): cifrele textelor (globalThis.TextRo), inaintea modulelor care scriu sfaturi
const Alerte = incarca("alerte.js", "Alerte");
const IndicatoriBot = incarca("indicatori-bot.js", "IndicatoriBot");
const FuturesCitire = incarca("futures-citire.js", "FuturesCitire");   // v101.142 (F7): aceleași reguli ca pagina Futures
const Caiet = incarca("caiet.js", "Caiet");
const Agitate = incarca("agitate.js", "Agitate");
const SemnaleAliniate = incarca("semnale-aliniate.js", "SemnaleAliniate");   /* v101.224: aceeași regulă ca pagina */
const MonedeBot = incarca("monede-bot.js", "MonedeBot");   // v101.214 (Radar v100.395): monedele de bot direcțional - aceleași formule ca pagina
const TrendPuternic = incarca("trend-puternic.js", "TrendPuternic");   /* v101.219 (Radar v100.403): „Trend puternic acum” - același scor și aceeași scară înghețată ca pagina */
const RegulaLui = incarca("regula-lui.js", "RegulaLui");   // v101.215 (Radar v100.396, I-949): regula lui (MACD Expo + PPST 60 %), proba listei
const LargimeCrypto = incarca("largime-crypto.js", "LargimeCrypto");   // v101.174: aceleași formule ca Piața azi (paritatea: proba-v100331-largime)
const CapMargine = incarca("cap-margine.js", "CapMargine");   // Radar v100.377: regula „stopul e chiar pe margine” și dovada ei din boții închiși (alerta stop-pe-margine)
const BotSemnal = incarca("bot-semnal.js", "BotSemnal");   // Radar v100.380: botul de semnal (Pionex „smart_copy”) - textele și schimbările de poziție, ca pagina
const CurbaStop = incarca("curba-stop.js", "CurbaStop");   // v101.171: curba stopului (aceeași ca pe pagină)   // v101.170 (I-843): scorul caietului, același ca pe pagina Probe
globalThis.CalendarBursa = CalendarBursa;   // v100.333 (revizia Opus 🔵1): acasa.js judecă ziua scurtă de bursă (13:00) ca pagina - fără el cădea pe 9:30–16:00 fix
const Acasa = incarca("acasa.js", "Acasa");   // v93: rezumatul zilnic al actiunilor Nasdaq 100 (Home)   // v91.11: "Mediul botului" (acelasi ca in Tablou)
const Directie = incarca("directie.js", "Directie");
const Scan = incarca("scan.js", "Scan");   // v96: rezumatul zilnic pentru pagina Scan
const TabloBot = incarca("tablou-bot.js", "TabloBot");
const GridCalcul = incarca("grid-calcul.js", "GridCalcul");
const RangeFilter = incarca("range-filter.js", "RangeFilter");   // v101.164 (I-810): aceeași citire ca pagina Range Filter, pentru linia de dimineață
const TradeZilei = incarca("trade-zilei.js", "TradeZilei");   // v101.162: P3 / P1 / mișcarea așteptată, aceleași ca pagina „Trade-ul zilei”
function bareTicker(rd, tk, acum) { return bareZi(GridCalcul, CalendarBursa, rd, acum || Date.now(), tk); }   /* v101.130: EU până la închiderea ei; SUA rămâne bareBursa */
const GridClasament = incarca("grid-clasament.js", "GridClasament");
const JurnalTrade = new Function("GridCalcul", fs.readFileSync(path.join(RAD, "public", "lib", "jurnal-trade.js"), "utf8") + "; return JurnalTrade;")(GridCalcul);
const Contrafactual = new Function(fs.readFileSync(path.join(RAD, "public", "lib", "contrafactual.js"), "utf8") + "; return Contrafactual;")();
const SemnaleBot = new Function("GridCalcul", fs.readFileSync(path.join(RAD, "public", "lib", "semnale-bot.js"), "utf8") + "; return SemnaleBot;")(GridCalcul);
const TabloExtra = new Function("GridCalcul", fs.readFileSync(path.join(RAD, "public", "lib", "tablou-extra.js"), "utf8") + "; return TabloExtra;")(GridCalcul);
const GridProba = new Function("GridCalcul", fs.readFileSync(path.join(RAD, "public", "lib", "grid-proba.js"), "utf8") + "; return GridProba;")(GridCalcul);
// v101.88: pagina Monte Carlo pe simbol (aceleași funcții: variantele, țintele TP, regulile „sigur”) pentru verificarea de noapte
const Mcs = mcsDinPagina(fs.readFileSync(path.join(RAD, "public", "lib", "monte-simbol.js"), "utf8"), fs.readFileSync(path.join(RAD, "public", "lib", "monte-simbol-ecran.js"), "utf8"), GridCalcul, GridProba);
const GridSim = gridSimDinPagina(fs.readFileSync(path.join(RAD, "public", "lib", "grid-sim.js"), "utf8"), GridCalcul, GridProba, Mcs.MonteSimbol);   // v101.89: Simulatorul grid al paginii (Monte Carlo pe bot)
const FirGS = process.env.COLECTOR_FARA_FIR ? null : firGridSim({ RAD, GridSim, jurnal });   // v100.356 (I-892): același motor, pe un fir; căzut ⇒ pe loc, ca înainte
const Valoare = incarca("valoare.js", "Valoare");   // v101.30 (I-470): zona de valoare + pivotii (laboratorul)
const GridLaborator = new Function("GridCalcul", "GridProba", "Valoare", fs.readFileSync(path.join(RAD, "public", "lib", "grid-laborator.js"), "utf8") + "; return GridLaborator;")(GridCalcul, GridProba, Valoare);
const GridPlan = new Function("GridCalcul", "GridProba", fs.readFileSync(path.join(RAD, "public", "lib", "grid-plan.js"), "utf8") + "; return GridPlan;")(GridCalcul, GridProba);   // v101.9
const T212 = incarca("t212.js", "T212");
// v100.259 (auditul 23.10, punctul 18 - CMG_CA): și umplerea unui ordin PARTIALLY_FILLED / CANCELLED (vânzarea de 9,38 CMG_CA lipsea din jurnal)
const umpleriT212 = (items) => T212.umpleri(itemeUmplute(items));
const ActiuniSemnale = new Function("GridCalcul", fs.readFileSync(path.join(RAD, "public", "lib", "actiuni-semnale.js"), "utf8") + "; return ActiuniSemnale;")(GridCalcul);
const Consilier = new Function("ActiuniSemnale", fs.readFileSync(path.join(RAD, "public", "lib", "consilier.js"), "utf8") + "; return Consilier;")(ActiuniSemnale);
const Idei = new Function("ActiuniSemnale", fs.readFileSync(path.join(RAD, "public", "lib", "idei.js"), "utf8") + "; return Idei;")(ActiuniSemnale);
const Reveniri = incarca("reveniri.js", "Reveniri");   // v101.58 (reveniri + short): regulile, istoricul, urmărirea
const Busola = incarca("busola.js", "Busola");   // v101.59 (§2 „paza boților”): rezumatul Busolei și starea pe 4h a monedei fiecărui bot
// Nasdaq-100 din aplicatie (o singura sursa: public/app.js, NDX_UNIVERSE)
const NDX = (() => { try { const m = fs.readFileSync(path.join(RAD, "public", "app.js"), "utf8").match(/const NDX_UNIVERSE=(\[[^\]]*\])/); return m ? JSON.parse(m[1]) : []; } catch { return []; } })();
const ProfilMoneda = incarca("profil-moneda.js", "ProfilMoneda");
const Probabilitati = new Function("GridCalcul", "ActiuniSemnale", fs.readFileSync(path.join(RAD, "public", "lib", "probabilitati.js"), "utf8") + "; return Probabilitati;")(GridCalcul, ActiuniSemnale);   // v101.32: + starea actiunilor   // v101.27 (pachetul 2a)
const JurnalDovezi = incarca("jurnal-dovezi.js", "JurnalDovezi");   // v101.196 (Radar v100.359): greșelile din raportul de duminică, cu / fără, în aceeași zi
const Obiceiuri = new Function("GridCalcul", "GridProba", "JurnalTrade", "Probabilitati", "SemnaleBot", fs.readFileSync(path.join(RAD, "public", "lib", "obiceiuri.js"), "utf8") + "; return Obiceiuri;")(GridCalcul, GridProba, JurnalTrade, Probabilitati, SemnaleBot);   // v101.30 (I-478): dupa Probabilitati - autopsia ia etichetele starilor
const GraficBot = new Function(fs.readFileSync(path.join(RAD, "public", "lib", "grafic-bot.js"), "utf8") + "; return GraficBot;")();   // v101.28 (pachetul 2b): RSI/EMA/Bollinger pentru Dovada
const Dovada = new Function("GridCalcul", "GraficBot", "Probabilitati", fs.readFileSync(path.join(RAD, "public", "lib", "dovada.js"), "utf8") + "; return Dovada;")(GridCalcul, GraficBot, Probabilitati);   // v101.28 (I-471)
const Scenariu = incarca("scenariu.js", "Scenariu");   // revizia 01.10 (I2): sfaturile si in colector, din aceleasi intrari ca Tabloul
const Sfaturi = new Function("Alerte", "Scenariu", "TabloExtra", fs.readFileSync(path.join(RAD, "public", "lib", "sfaturi.js"), "utf8") + "; return Sfaturi;")(Alerte, Scenariu, TabloExtra);   // Alerte ca parametru: altfel „pericol” dispare tacut
const Perechi = new Function("GridCalcul", "GridProba", fs.readFileSync(path.join(RAD, "public", "lib", "perechi.js"), "utf8") + "; return Perechi;")(GridCalcul, GridProba);   // v101.30 (I-477)
const Consiliu = new Function("SemnaleBot", fs.readFileSync(path.join(RAD, "public", "lib", "consiliu.js"), "utf8") + "; return Consiliu;")(SemnaleBot);   // v101.29 (I-474): o singura voce
const Asemanatoare = new Function("Probabilitati", "GraficBot", fs.readFileSync(path.join(RAD, "public", "lib", "asemanatoare.js"), "utf8") + "; return Asemanatoare;")(Probabilitati, GraficBot);   // v101.68 (I-530): + GraficBot ⇒ ADX la pornire în fiecare caz   // v101.28 (I-469)   // v101.26 (pachetul 1): profilul monedei din barele de 1 h
const RiscLuna = incarca("risc-luna.js", "RiscLuna");   // v101.76: riscul boților și al acțiunilor + comportamentul (raportul de noapte)
const Carnet = incarca("carnet.js", "Carnet");
const SugestiiActiuni = incarca("sugestii-actiuni.js", "SugestiiActiuni");
const Latime = incarca("latime.js", "Latime");   // v101.93 (I-583): formulele lățimii pieței (aceleași ca în pagină); TextRo e deja global
const LatimeUS = incarca("latime-us.js", "LatimeUS");   // v101.94 (Weekly Review mutat in raport): lățimea US în „Săptămâna pieței”, cu textul din pagină
const Sectoare = incarca("sectoare.js", "Sectoare");   // v101.95 (sector-rotation mutat în Radar): alerta la schimbarea regimului sectoarelor US
const Macro = incarca("macro.js", "Macro");
const ScorZi = incarca("scor-zi.js", "ScorZi");   // v101.114 (demo „Piața azi” aprobat 14.10): Scorul zilei în jurnalul verdictelor   // v101.96 (macro-dashboard mutat în Radar): regimul macro + evenimentele mari din SUA, pe Discord
const ContIntreg = incarca("cont-intreg.js", "ContIntreg");
const Verdicte = incarca("verdicte.js", "Verdicte");
const Factori = incarca("factori.js", "Factori");
const StatisticaTrade = incarca("statistica-trade.js", "StatisticaTrade");   // v101.127: trade-urile NET ale boților (dinPionex / dinPionexAlte), ca în Jurnal
const ScorSezon = incarca("scor-sezon.js", "ScorSezon");   // v101.127: scorul sezonului - pauza și țintele, anunțate pe Discord
const Disciplina = incarca("disciplina.js", "Disciplina");   // v101.106: banda după istoria lui, gărzile, lecția săptămânii   // v101.105: factorii, atribuirea, MAE / MFE, ținta de volatilitate, opțiunile, topul pe sectoare   // v101.103: jurnalul verdictelor (aceleași reguli ca pagina)   // v101.102: contul întreg (aceleași formule ca pagina)
const AlReg = incarca("alerte-registru.js", "AlReg");   // v101.204 (Radar v100.367): registrul alertelor - fiecare caz nou judecat după orizont, față de piață
const Salt = incarca("salt.js", "Salt");   // v101.82 (pagina Salt): tabelul instrumentelor Salt Bank (trendul, ziua de ieri)   // v101.81 (pagina Sugestii): regulile „early” + istoricul lor (verdictul din Carnet)
const SUG_IST_FIS = path.join(DATA, "sugestii-istoric.json");   // v101.182: sugestii-baza.json (baza intraday) nu se mai scrie   // v101.80 (I-561): carnetul fișei - după GridPlan / GridProba / RiscLuna (le ia de pe globalThis)
const CARNET_FIS = path.join(DATA, "carnet-oferte.json");

const Retea = new Function("Probabilitati", fs.readFileSync(path.join(RAD, "public", "lib", "retea.js"), "utf8") + "; return Retea;")(Probabilitati);   // v101.56 (rețeaua neuronală, livrarea 1)
const Arbori = new Function("Retea", "Probabilitati", fs.readFileSync(path.join(RAD, "public", "lib", "arbori.js"), "utf8") + "; return Arbori;")(Retea, Probabilitati);   // v101.63: arborii (aceleași intrări ca rețeaua)

// Proba de incarcare (scripts/colector-v77.mjs): toate modulele s-au incarcat, fara retea.
if (process.env.COLECTOR_DOAR_INCARCA) { console.log("INCARCAT", [Alerte, IndicatoriBot, Acasa, Directie, Scan, TabloBot, GridCalcul, GridClasament, JurnalTrade, Contrafactual, SemnaleBot, TabloExtra, GridProba, GridLaborator, Obiceiuri, T212, ActiuniSemnale, Consilier, Idei, ProfilMoneda, Probabilitati, GraficBot, Dovada, Asemanatoare, Consiliu, Scenariu, Sfaturi, Valoare, Perechi, Retea, Busola].every(Boolean) && NDX.length > 90); process.exit(0); }
// v101.40 (el, 01.10: „rezolvă colectorul și limita”): colectorul se prezinta - dupa tokenul valid are galeata lui (pagina nu mai primeste
// RATE_LIMITED cand colectorul citeste mult, de ex. dupa o repornire)
const ANTET = { authorization: "Bearer " + TOKEN, accept: "application/json", "x-radar-client": "colector" };
// v91.11 (1): pe tura, cate cereri de PRETURI Pionex au mers / au picat (26.09: 1 ora de preturi moarte fara nicio alerta)
let preturiTura = { ok: 0, rau: 0, eroare: null };
// v101.72 (I-536): pragul lui de ieșire (% din sumă), din config - citit cel mult o dată la 10 min
let pragMemo = { la: 0, v: null };
async function pragDinConfig() {
  if (Date.now() - pragMemo.la < 10 * 60000) return pragMemo.v;
  try { const c = await cere("/api/istoric-bot?action=config"); pragMemo = { la: Date.now(), v: c && c.config && c.config.prag || null }; } catch (e) { pragMemo = { la: Date.now(), v: pragMemo.v }; }
  return pragMemo.v;
}
// v101.73 (I-538): ferestrele arătate de fișă, de pe server - citite cel mult o dată la 5 min
let ferestreMemo = { la: 0, v: [] };
// v101.78: raportul de risc (RiscLuna, scris de colector noaptea, citit de pe server) ținut o oră - pentru mesajele cu cifrele lui (I-563, I-565)
let riscMemo = { la: 0, r: null };
async function riscRaport() {
  if (Date.now() - riscMemo.la < 3600000) return riscMemo.r;
  riscMemo.la = Date.now();
  // revizia (I2): o citire ratată se reîncearcă în 5 minute (nu o oră), iar alerta de 24 h așteaptă cifrele până la 26 h
  try { const d = await cere("/api/istoric-bot?action=risc"); riscMemo.r = d && d.risc || null; riscMemo.eroare = false; } catch (e) { riscMemo.eroare = true; riscMemo.la = Date.now() - 3600000 + 300000; jurnal("risc (citire)", e.message); }
  return riscMemo.r;
}
async function ferestreServer() {
  if (Date.now() - ferestreMemo.la < 5 * 60000) return ferestreMemo.v;
  try { const d = await cere("/api/istoric-bot?action=ferestre"); ferestreMemo = { la: Date.now(), v: d && Array.isArray(d.ferestre) ? d.ferestre : [] }; } catch (e) { ferestreMemo = { la: Date.now(), v: ferestreMemo.v }; }
  return ferestreMemo.v;
}
// v101.116 (auditul sever, C6): după un 429 de ritm turele GRELE (profil, ore, clasament, laborator) stau 60 s - colectorul nu-și mai mănâncă singur
// limita din care trebuie să plece alertele (var: citit în buclă)
var ritmPauzaPana = 0;
async function cere(cale, opt = {}, reluat) {
  /* v101.216 (revizia 28.11): tura „Agitate acum” cere lista o dată pe minut (de regulă din memoria serverului) - cu ea la numărătoare, alarma
     „prețuri moarte” a boților nu mai suna niciodată ⇒ cererile ei nu se numără (faraContorPret) */
  const ePret = !opt.faraContorPret && cale.startsWith("/api/market?type=pionex_");
  try {
    let r;
    try { r = await fetch(BAZA + cale, { ...opt, headers: { ...ANTET, ...(opt.headers || {}) }, signal: AbortSignal.timeout(20000) }); }
    catch (eR) {
      // v100.333 (13.11: „sugestii ESEC fetch failed” două dimineți la rând): după ce bucla a stat blocată, socket-ul ținut deschis de server
      // poate fi deja închis ⇒ „fetch failed” fără ca serverul să fi văzut cererea. Un GET se mai încearcă O dată; un POST nu (s-ar dubla scrierea).
      const get = !opt.method || String(opt.method).toUpperCase() === "GET";
      if (!reluat && get && eR && eR.name === "TypeError" && /fetch failed/i.test(String(eR.message))) return await cere(cale, opt, true);
      throw eR;
    }
    try { SR.noteazaRaspuns(sanatate(), cale, r.status, Date.now()); } catch {}   // v101.166 (I-833): 5xx continue pe o rută ⇒ un mesaj (turaSanatate)
    const text = await r.text(); let d = null; try { d = JSON.parse(text); } catch {}
    if (!r.ok) throw Object.assign(new Error((d && (d.error + (d.detail ? " · " + d.detail : ""))) || "HTTP " + r.status), { status: r.status, cod: d && d.error || null });
    if (ePret) { if (d && d.result === false) { preturiTura.rau++; preturiTura.eroare = String((d.error || "Pionex") + (d.detail ? " · " + d.detail : "")); } else preturiTura.ok++; }
    return d;
  } catch (eroare) {
    if (S.eLimitaDeRitm(eroare)) ritmPauzaPana = Date.now() + 60000;
    if (ePret) { preturiTura.rau++; preturiTura.eroare = String(eroare && eroare.message || eroare); }
    throw eroare;
  }
}
// v101.150 (30.10, el: „ok fă idei” - ideea 3 după v100.275): corpul măsurat pe plafonul rutei (functions/_shared/plafon-corp.js) ÎNAINTE de
// trimitere. Peste plafon nu pleacă - eroarea spune „X KB din Y KB” (înainte doar „Corp prea mare”, de la server, 68 de ori pe 30.10);
// de la 75% o alertă pe acțiune, cel mult o dată la 24 h, ținută minte în data/marime-corp.json (var-uri: citite la prima trimitere).
var MARIME_FIS = path.join(DATA, "marime-corp.json"), marimeAnuntata = null;
function marimeVazuta() { if (!marimeAnuntata) { try { marimeAnuntata = JSON.parse(fs.readFileSync(MARIME_FIS, "utf8")) || {}; } catch { marimeAnuntata = {}; } } return marimeAnuntata; }
function trimite(cale, corp) {
  const body = JSON.stringify(corp), v = verificaCorp(cale, body.length);
  /* v101.220 (I-993 (2)): peste plafon ⇒ și o alertă, cel mult o dată la 24 h pe acțiune (înainte doar „ESEC” în jurnal, 992 de ori pe perechiEst) */
  if (v && v.prea) { if (deAnuntatPrea(v, marimeVazuta()[v.actiune + ":prea"], Date.now())) { marimeVazuta()[v.actiune + ":prea"] = Date.now(); try { scrieAtomic(MARIME_FIS, marimeAnuntata); } catch {} jurnal("corp PESTE plafon:", v.text); anuntaMesaj(mesajPrea(v)).catch((e) => jurnal("alerta plafon", e.message)); }
    return Promise.reject(Object.assign(new Error("Corp prea mare: " + v.text + ", netrimis"), { status: 413, cod: "Corp prea mare", local: true })); }
  if (v && deAnuntatAproape(v, marimeVazuta()[v.actiune], Date.now())) {
    marimeVazuta()[v.actiune] = Date.now(); try { scrieAtomic(MARIME_FIS, marimeAnuntata); } catch {}
    jurnal("corp aproape de plafon:", v.text);
    anuntaMesaj(mesajAproape(v)).catch((e) => jurnal("alerta plafon", e.message));
  }
  /* v101.220 (I-993 (4)): rezultatul fiecărei scrieri, pe acțiune (SR.noteazaScriere) ⇒ „🩺” când una nu mai intră în Radar (turaSanatate) */
  return cere(cale, { method: "POST", body, headers: { "content-type": "application/json", origin: BAZA } }).then((r) => { SR.noteazaScriere(sanatate(), cale, true, Date.now()); return r; }, (e) => { SR.noteazaScriere(sanatate(), cale, false, Date.now(), e); throw e; });
}

// v100.40 (audit 30.09): Discord refuzat (429/5xx/fara retea) -> alerta intra in COADA pe disc (data/de-trimis.json) si se
// reincearca la fiecare tura, cel mult 12 ore; inainte se pierdea (era „trimisa” daca ajunsese doar in KV).
const COADA_FIS = path.join(DATA, "de-trimis.json");
let coadaDiscord = citesteCuBak(COADA_FIS, []); if (!Array.isArray(coadaDiscord)) coadaDiscord = [];
// v101.215 (Radar v100.396, auditul 26.11 🟡): scrierea atomică ajunge pe DISC înainte de redenumire (fsync) - o cădere de curent lăsa un fișier
// gol / tăiat sub numele bun (starea alertelor ⇒ fișele de închidere pierdute, coada ⇒ alerte pierdute). Citirea: un fișier stricat se păstrează
// ca .stricat-<t> și se ia copia .bak (scrisă după fiecare scriere bună, la stare cel mult o dată la 10 minute); fără ea, implicitul, spus în jurnal.
function scrieAtomic(fis, obj) { const tmp = fis + ".tmp", fd = fs.openSync(tmp, "w"); try { fs.writeSync(fd, JSON.stringify(obj)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } fs.renameSync(tmp, fis); }
function copieBak(fis) { try { fs.copyFileSync(fis, fis + ".bak"); } catch {} }
function citesteCuBak(fis, implicit) {
  let txt = null; try { txt = fs.readFileSync(fis, "utf8"); } catch { txt = null; }
  if (txt !== null) { try { return JSON.parse(txt); } catch (e) { try { fs.renameSync(fis, fis + ".stricat-" + Date.now()); } catch {} try { jurnal("STRICAT la pornire: " + path.basename(fis) + " (păstrat ca .stricat-…), iau copia .bak"); } catch {} } }
  try { const v = JSON.parse(fs.readFileSync(fis + ".bak", "utf8")); if (txt !== null) { try { jurnal("refăcut din .bak: " + path.basename(fis)); } catch {} } return v; } catch {}
  return implicit;
}
// v101.215 (Radar v100.396, I-951): de când refuză Discordul (prima trimitere picată de la ultima reușită) și codul - merg în capul pozei, ca
// paznicul să anunțe de pe webhook-ul LUI un webhook mort (înainte: tăcere totală, doar jurnal). `var`: trimiteAlerta poate veni înaintea rândului.
var discordEsecDe = 0, discordCod = "";
function notaDiscord(ok, info) {
  if (ok) { discordEsecDe = 0; discordCod = ""; return; }
  if (!discordEsecDe) discordEsecDe = Date.now();
  discordCod = info && info.status ? String(info.status) : info && info.nesigur ? "fara-raspuns" : esteWebhookDiscord(DISCORD_WEBHOOK) ? "retea" : "webhook-lipsa";
}
function discordInPoza() { return discordEsecDe ? "esec:" + discordEsecDe + ":" + discordCod + ":" + Math.min(999999, coadaDiscord.length) : "ok"; }
// v101.185 (revizia v100.346, 🔴1): registrele de ferestre ale listelor (verdict-ferestre.mjs) - pe disc, doar cresc; verdictul la a 26-a fereastră
// rămâne. `var` + citire leneșă: chemat și dacă o tură pornește înainte de rândul ăsta (fără TDZ).
// v101.186 (revizia 2, 🟡2): un fișier stricat (oprire necurată) NU se golește în tăcere - se păstrează ca .stricat-<t>, se citește copia .bak;
// dacă nici ea nu se citește, nu se mai scrie (verdictul nu se pierde peste el) și se spune în jurnal. Scrierea: fsync, apoi și copia .bak.
function scrieSigur(fis, obj) { const tmp = fis + ".tmp", fd = fs.openSync(tmp, "w"); try { fs.writeSync(fd, JSON.stringify(obj)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } fs.renameSync(tmp, fis); }
var registruVf = { _d: null, _blocat: false, _f: () => path.join(DATA, "verdict-registre.json"),
  _c() {
    if (this._d) return this._d; const f = this._f(); let v = null, stricat = false;
    if (fs.existsSync(f)) { try { v = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { stricat = true; try { fs.renameSync(f, f + ".stricat-" + Date.now()); } catch {} jurnal("registrul verdictelor STRICAT (păstrat ca .stricat-…), încerc copia .bak", e.message); } }
    if ((!v || typeof v !== "object") && fs.existsSync(f + ".bak")) { try { v = JSON.parse(fs.readFileSync(f + ".bak", "utf8")); jurnal("registrul verdictelor refăcut din .bak"); } catch (e) { if (stricat) { this._blocat = true; jurnal("registrul verdictelor: nici .bak nu se citește - NU mai scriu până se repară (data/verdict-registre.json*)", e.message); } } }
    this._d = v && typeof v === "object" ? v : {}; return this._d;
  },
  citeste(k) { return this._c()[k] || null; },
  scrie(k, r) { const d = this._c(); if (this._blocat) return; d[k] = r; try { scrieSigur(this._f(), d); scrieSigur(this._f() + ".bak", d); } catch (e) { jurnal("registrul verdictelor nescris", e.message); } } };
// v100.175 (auditul Opus, M18): plafonul taie întâi alertele „info” (cele mai vechi), apoi restul - și spune în jurnal ce a pierdut
function salveazaCoada() { try { const t = taieCoada(coadaDiscord, 200); if (t.taiate) { jurnal("coada discord: plafon 200, am renunțat la " + cate(t.taiate, "alertă", "alerte") + " (întâi cele info)"); coadaDiscord = t.coada; } scrieAtomic(COADA_FIS, coadaDiscord); copieBak(COADA_FIS); } catch (e) { jurnal("coada discord nescrisa", e.message); } }
// v101.116 (auditul sever, 🔵3): gardă de reintrare (o coadă mare, ~1 s pe mesaj, se suprapunea cu bucla următoare și dubla mesaje);
// alertele CRITICE se mai încearcă 24 h (înainte: renunțat tăcut la 12 h, ca la info); ce intră în coadă cât se golește rămâne la coadă
// v100.267 (auditul 29.10): lângă steag, PROMISIUNEA golirii în curs - cine vine cât se golește (trimiteAlerta) o așteaptă, nu primește „gata”
// pe loc și nu se strecoară printre mesajele cozii
// v100.272 (ideile auditului 29.10): discordPauzaPana = Discord a cerut pauză (429, retry_after) - până atunci nicio cerere: mesajele noi intră la
// coadă, în ordine, iar golirea așteaptă; înainte fiecare mesaj și fiecare tură băteau din nou la ușă
let golireDiscord = false, golireDiscordP = null, discordPauzaPana = 0;
async function golesteCoada() {
  if (golireDiscord) return golireDiscordP;
  if (CANAL !== "discord" || !coadaDiscord.length) return;
  golireDiscord = true;
  golireDiscordP = (async () => {
    try {
      const acum = Date.now(), lot = coadaDiscord.slice(); let marcat = false;
      // v100.272: trimiterea fără confirmare (timeout, conexiune ruptă) poate să fi ajuns - webhook-ul n-are nonce, nu se poate verifica ⇒
      // reîncercată (o alertă pierdută e mai rea decât una dublă), cu „poate e o dublură” în titlu; un 429 oprește golirea până la retry_after
      const r = await S.golesteCoadaPas(lot, { acum, maxMs: (x) => (x.m && x.m.nivel === "critic" ? 24 : 12) * 3600000,
        trimite: async (x) => {
          if (Date.now() < discordPauzaPana) return false;
          let info = null; const titlu = MesajeColector.intarziat(x.m.titlu, Math.round((acum - x.t) / 60000));
          const ok = await trimiteDiscord({ ...x.m, titlu: x.nesigur ? S.cuPoateDublura(titlu) : titlu }, { fetch, webhook: DISCORD_WEBHOOK, jurnal, laRezultat: (z) => { info = z; } });
          notaDiscord(ok, info);
          if (!ok && info && info.reiaDupaMs > 0) discordPauzaPana = Date.now() + info.reiaDupaMs;
          if (!ok && info && info.nesigur && !x.nesigur) { x.nesigur = Date.now(); marcat = true; }
          return ok;
        } });
      for (const x of r.renuntate) jurnal("coada discord: renunț (" + (x.m && x.m.nivel === "critic" ? "critică, peste 24 h" : "peste 12 h") + ")", x.m && x.m.titlu);
      if (r.ramase.length !== lot.length || marcat) { coadaDiscord = r.ramase.concat(coadaDiscord.filter((x) => !lot.includes(x))); salveazaCoada(); }
    } finally { golireDiscord = false; }
  })();
  return golireDiscordP;
}
// v101.116 (auditul sever, C6): alerta plecată pe Discord dar respinsă de KV-ul Radarului (429 la 16:30 / noaptea) lipsea din Radar și din
// „ce a urmat după 24 h” ⇒ coada ei pe disc (data/de-trimis-kv.json), reîncercată la fiecare tură, cel mult 24 h, cu ora ei
const COADA_KV_FIS = path.join(DATA, "de-trimis-kv.json");
let coadaKv = citesteCuBak(COADA_KV_FIS, []); if (!Array.isArray(coadaKv)) coadaKv = [];   /* v101.215: fsync + .bak */
function salveazaCoadaKv() { try { if (coadaKv.length > 300) { jurnal("coada kv: plafon 300, renunț la " + cate(coadaKv.length - 300, "alertă", "alerte") + " (cele mai vechi)"); coadaKv = coadaKv.slice(-300); } scrieAtomic(COADA_KV_FIS, coadaKv); copieBak(COADA_KV_FIS); } catch (e) { jurnal("coada kv nescrisă", e.message); } }
let golireKv = false;
async function golesteCoadaKv() {
  if (golireKv || !coadaKv.length) return;
  golireKv = true;
  try {
    const lot = coadaKv.slice();
    const r = await S.golesteCoadaPas(lot, { acum: Date.now(), maxMs: () => 24 * 3600000, trimite: async (x) => { const d = await trimite("/api/istoric-bot?action=alerte", { alerta: x.m }); return !!(d && d.ok); } });
    for (const x of r.renuntate) jurnal("coada kv: renunț (peste 24 h)", x.m && x.m.titlu);
    if (r.trimise.length) jurnal("coada kv: " + cate(r.trimise.length, "alertă urcată", "alerte urcate") + " în Radar cu întârziere");
    if (r.ramase.length !== lot.length) { coadaKv = r.ramase.concat(coadaKv.filter((x) => !lot.includes(x))); salveazaCoadaKv(); }
  } finally { golireKv = false; }
}
// Alerta pleaca INTAI in KV (se vede in Radar, pe orice dispozitiv de acasa); apoi, daca e
// cerut, pe canalul extern. "Trimisa" = a ajuns macar in KV (v100.40: iar Discord refuzat -> coada, reincercata).
// v101.92 (I-581): prețul botului la alertă (din ultima listă de boți) - ca „ce a urmat” după 24 h să aibă de la ce porni
// v101.204 (Radar v100.367): registrul alertelor (data/alerte-registru.jsonl, doar adăugat) + judecățile (alerte-registru-judecate.json)
const REG_FIS = path.join(DATA, "alerte-registru.jsonl"), REG_JUD = path.join(DATA, "alerte-registru-judecate.json");
function dirBot(id) { const b = (ultimiiBoti || []).find((x) => x && String(x.id) === String(id)), d = String(b && b.directie || "").toLowerCase(); return d === "long" ? 1 : d === "short" ? -1 : 0; }
function pretBot(id) { const b = (ultimiiBoti || []).find((x) => x && String(x.id) === String(id)), p = b ? Number(b.pretCurent) : NaN; return Number.isFinite(p) && p > 0 ? p : null; }
// revizia Opus: și simbolul, ca „ce a urmat” să se judece și pe boții opriți după avertizare (altfel bilanțul ar număra doar supraviețuitorii)
function simbolBot(id) { const b = (ultimiiBoti || []).find((x) => x && String(x.id) === String(id)); try { return b ? TabloBot.simboluri(b.baza, b.quote, b.simbolPionex).pionex : null; } catch { return null; } }
let regLa = 0, regInLucru = false;
async function turaRegistruAlerte() {
  if (regInLucru || Date.now() - regLa < 3600000) return;
  regLa = Date.now(); regInLucru = true;
  try {
    let l = []; try { l = fs.readFileSync(REG_FIS, "utf8").split("\n").filter(Boolean).map((x) => { try { return JSON.parse(x); } catch { return null; } }).filter(Boolean); } catch { l = []; }
    let jud = {}; try { jud = JSON.parse(fs.readFileSync(REG_JUD, "utf8")) || {}; } catch { jud = {}; }
    const ora = (k) => (k && k.data && Array.isArray(k.data.klines) ? k.data.klines : []).map((x) => ({ t: Number(x.time), c: Number(x.close) })).filter((x) => x.t > 0 && x.c > 0).sort((a, b) => a.t - b.t);
    const zi = (d) => (d && Array.isArray(d.randuri) ? d.randuri : []).map((x) => ({ t: Number(x.time), c: Number(x.close) })).filter((x) => x.t > 0 && x.c > 0).sort((a, b) => a.t - b.t);
    const cache = {}, adu = async (k, f) => { if (!(k in cache)) { try { cache[k] = await f(); } catch { cache[k] = null; } await new Promise((r) => setTimeout(r, 1100)); } return cache[k]; };
    const maxH = (e) => (e.piata === "crypto" ? 72 * 3600000 + 2 * 3600000 : 16 * 86400000);
    let n = 0;
    for (const e of l) {
      const k = AlReg.cheie(e), j = jud[k] || {}, ORZ = AlReg.ORIZ[e.piata] || [];
      if (ORZ.every((h) => j[h]) || Date.now() - e.t < 3600000 || Date.now() - e.t > maxH(e) + 7 * 86400000 || n >= 60) continue;
      n++;
      const b = e.piata === "crypto" ? await adu("c:" + e.simbol, async () => ora(await cere("/api/market?type=pionex_klines&symbol=" + encodeURIComponent(e.simbol) + "&interval=60M&limit=500")))
        : await adu("a:" + (e.ticker || e.yahoo), async () => zi(await cere("/api/t212?action=preturi&interval=1d&" + (e.ticker ? "ticker=" + encodeURIComponent(e.ticker) : "yahoo=" + encodeURIComponent(e.yahoo)))));
      const q = e.piata === "crypto" ? await adu("c:BTC", async () => ora(await cere("/api/market?type=pionex_klines&symbol=BTC_USDT_PERP&interval=60M&limit=500")))
        : await adu("a:QQQ", async () => zi(await cere("/api/t212?action=preturi&interval=1d&ticker=QQQ_US_EQ")));
      jud[k] = Object.assign({}, j, AlReg.judeca(e, b, q));
    }
    scrieAtomic(REG_JUD, jud);
    // v101.215 (Radar v100.396, I-946): verdictele date se îngheață pe disc o singură dată și se dau înapoi la fiecare rezumat
    const REG_ING = path.join(DATA, "alerte-registru-inghetate.json");
    let ing = citesteCuBak(REG_ING, {}); if (!ing || typeof ing !== "object" || Array.isArray(ing)) ing = {};   /* revizia: .bak - verdictele înghețate nu se pierd tăcut */
    const rez = AlReg.rezumat(l, jud, Date.now(), ing), noi = AlReg.deInghetat(rez, ing);
    if (Object.keys(noi).length) { Object.assign(ing, noi); scrieAtomic(REG_ING, ing); copieBak(REG_ING); jurnal("registrul alertelor: verdict înghețat pentru " + Object.keys(noi).join(", ")); }
    await trimite("/api/istoric-bot?action=alerteRegistru", { rezumat: rez });
    if (n) jurnal("registrul alertelor: " + cate(n, "caz judecat", "cazuri judecate") + " · " + cate(l.length, "caz", "cazuri") + " în registru");
  } catch (e) { jurnal("registrul alertelor ESEC", e.message); }
  finally { regInLucru = false; }
}
// v101.208: mesajul „ai mutat gridul” din botul de acum și gridul de dinainte („jos|sus”); cifrele = aceleași funcții ca pagina
// Radar v100.377 („o singură propunere de stop”): același preț „~20 din 100 într-o zi” ca pe pagină, din curba de pe disc și ATR-ul barelor de 1 h
// prețul unui stop într-o alertă: fără notație științifică la monedele foarte mici (0.00000081, nu 8.1e-7)
function pretAlerta(v) { v = Number(v); if (!(v > 0)) return "?"; const s = v >= 1 ? String(Number(v.toPrecision(6))) : v.toFixed(Math.min(14, Math.max(4, 5 - Math.floor(Math.log10(v))))); return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s; }
function stopZgomotColector(b, b1h, dir, acum) {
  try {
    if (!Array.isArray(b1h) || !b1h.length) return null;
    const c = JSON.parse(fs.readFileSync(path.join(DATA, "curba-stop.json"), "utf8")), z = CurbaStop.pretLa({ curba: c, atr: CurbaStop.atr14(b1h), pret: Number(b.pretCurent), dir, acum });
    return z ? { pret: z.pret, sursa: (z.perechi > 0 ? cate(z.perechi, "monedă", "monede") : "monedele mari") + (z.zile > 0 ? ", " + cate(z.zile, "zi", "zile") : "") } : null;   /* auditul 22.11: lipsa rămâne lipsă */
  } catch { return null; }
}
function gridMutatDinBot(b, vechi) {
  const v = String(vechi || "").split("|").map(Number), dir = String(b.directie || "").toLowerCase(), parte = dir === "long" ? "jos" : dir === "short" ? "sus" : null;
  const jos = Number(b.gridJos), sus = Number(b.gridSus), niv = parte === "jos" ? jos : parte === "sus" ? sus : null, nivL = parte === "jos" ? sus : parte === "sus" ? jos : null;
  let stop = null, pas = null, zero = null; try { stop = SemnaleBot.pretStopEcran(b); } catch { stop = null; } try { const g = SemnaleBot.pasBot(b); pas = g && g.pas > 0 ? g.pas : null; } catch { pas = null; } try { zero = TabloExtra.dacaInchizi(b); } catch { zero = null; }
  const num = (x) => (x === null || x === undefined || !Number.isFinite(Number(x)) ? null : Number(x)), s = num(stop);
  return MesajeColector.gridMutat({ nume: String(b.baza || b.simbol || "botul").replace(/\.PERP$/, ""), jos0: v[0], sus0: v[1], jos, sus, parte,
    laMargine: niv !== null ? num(TabloExtra.totalCuGridLa(b, niv)) : null, stopPeMargine: niv !== null && s !== null && Math.abs(s - niv) / niv <= 0.002,
    zeroNeatins: !!(zero && zero.zeroNeatins), laMargineaLui: nivL !== null ? num(TabloExtra.totalCuGridLa(b, nivL)) : null });
}
async function trimiteAlerta(m, bot, cheie) {
  // v101.166 (I-831, auditul final 05.11): noaptea (23–07, ora României) treptele, „% azi”, gărzile contului și „altă setare” stau doar în
  // Radar (pagina Alerte) și intră în rezumatul de la 08:00 (turaRezumatNoapte); lichidarea, stopul, boții nevăzuți și orice critic pleacă
  m = POL.politicaNoapte(m, cheie, Date.now());
  m = POL.politicaRezumat(m, cheie);   // v101.215 (Radar v100.396, I-960): ziua, informările dese (trepte, perechi, grile) ⇒ în Radar + rezumatul la 3 h
  // v100.367 (el 19.11: zgomotul „și pe Discord”): aceeași cheie + bot sub 24 h, fără escaladare ⇒ doar în Radar (lichidarea, stopul, frâna, evenimentele mari: mereu)
  if (m && !m.doarRadar) { const mR = meta(); if (POL.repetare(mR.repetari || (mR.repetari = {}), m, cheie, bot, Date.now())) m = { ...m, doarRadar: true, repetare: true }; POL.curataRepetari(mR.repetari, Date.now()); scrieStare(); }
  /* revizia valului 4 (27.11, 🟡): și alerta strânsă în rezumat își primește steagul de repetare (doar pentru registru și pagină - drumul ei nu se
     schimbă): registrul ia „fiecare caz NOU, nu repetările”; fără steag, toate treptele și perechile unei zile intrau drept cazuri noi */
  else if (m && m.rezumat) { const mR = meta(); if (POL.repetare(mR.repetari || (mR.repetari = {}), m, cheie, bot, Date.now())) m = { ...m, repetare: true }; POL.curataRepetari(mR.repetari, Date.now()); }
  if (m && m.noapte) { try { const mN = meta(); POL.noteazaNoapte(mN.noapte || (mN.noapte = {}), m, cheie, Date.now()); scrieStare(); } catch (e) { jurnal("noaptea: nenotată", e.message); } }
  if (m && m.rezumat) { try { const mZ = meta(); POL.noteazaRezumat(mZ.rezumatZi || (mZ.rezumatZi = {}), m, cheie, Date.now()); scrieStare(); } catch (e) { jurnal("rezumatul zilei: nenotată", e.message); } }
  let inKv = false;
  const alertaKv = { t: Date.now(), nivel: m.nivel, titlu: m.titlu, mesaj: m.mesaj || "", bot: bot || null, cheie: cheie || null, pret: pretBot(bot), simbol: simbolBot(bot), doarRadar: !!m.doarRadar, repetare: !!m.repetare };
  try { const r = await trimite("/api/istoric-bot?action=alerte", { alerta: alertaKv }); inKv = !!(r && r.ok); }
  catch (e) { jurnal("alerta in KV EȘEC", e.message); }
  // v100.367 (auditul 19.11, 🔴5): necitită de KV ⇒ coada KV, ORICE ar face canalul extern (înainte doar dacă Discordul / ntfy reușea ⇒ cu amândouă picate, alerta lipsea din pagină)
  if (!inKv) { coadaKv.push({ t: alertaKv.t, m: alertaKv }); salveazaCoadaKv(); }
  try { const e = AlReg.inregistreaza(alertaKv, { dir: dirBot(bot) }); if (e) fs.appendFileSync(REG_FIS, JSON.stringify(e) + "\n"); } catch (e) { jurnal("registrul alertelor", e.message); }   /* v101.204 */
  notezAlerta({ t: Date.now(), nivel: m.nivel, titlu: m.titlu, mesaj: m.mesaj || "", bot: bot || null, cheie: cheie || null });   // v101.86: și „doar în Radar” (grilele)
  // v97.9: unele alerte (grila atinsa) raman doar in Radar - pagina Alerts le arata, canalul extern nu le primeste
  /* revizia valului 4 (27.11, 🟡): alerta ținută în Radar de POLITICĂ (noaptea / rezumatul zilei) e o alertă care ar fi plecat pe Discord - odată pusă în
     coada KV, se dă drept trimisă, ca pe drumul Discord (C6); altfel, cu KV-ul refuzând, chemătorii o retrimiteau la fiecare tură (copii în coadă,
     în registru, în rezumat) */
  if (m.doarRadar) { jurnal("alerta (doar în Radar)", m.nivel, m.titlu); return inKv || !!(m.rezumat || m.noapte); }
  // v101.116 (C6): plecată pe canalul extern, dar nu în KV ⇒ coada KV (alerta e dată drept trimisă, deci tura următoare n-o mai reîncearcă)
  if (CANAL === "ntfy") { const ok = await ntfy(m); return inKv || ok; }
  if (CANAL === "discord") {
    // v100.267 (auditul 29.10): coada veche pleacă ÎNAINTEA mesajului nou (28.10: revenirea citirii boților a sosit la 20:04:37, iar căderea ei,
    // din coadă, abia la 20:04:39, cu 224 min întârziere); golirea în curs e așteptată. O coadă care tot nu pleacă nu ține mesajul nou pe loc:
    // el încearcă direct, iar refuzat intră la coadă DUPĂ cele vechi
    if (coadaDiscord.length || golireDiscord) await golesteCoada().catch((e) => jurnal("coada discord", e.message));
    // v100.272 (ideile auditului 29.10): în pauza cerută de Discord (429) mesajul nou merge direct la coadă, după cele vechi; refuzat cu
    // retry_after ⇒ pauza; trimis fără confirmare (poate a ajuns) ⇒ la coadă cu semnul „nesigur”
    let info = null; const pauza = Date.now() < discordPauzaPana;
    const ok = pauza ? false : await trimiteDiscord(m, { fetch, webhook: DISCORD_WEBHOOK, jurnal, laRezultat: (z) => { info = z; } });
    if (!pauza) notaDiscord(ok, info);
    if (pauza) jurnal("discord: în pauza cerută de Discord (429), la coadă", m.titlu);
    if (!ok && info && info.reiaDupaMs > 0) discordPauzaPana = Date.now() + info.reiaDupaMs;
    if (!ok) { coadaDiscord.push(Object.assign({ t: Date.now(), m: { nivel: m.nivel, titlu: m.titlu, mesaj: m.mesaj || "" } }, info && info.nesigur ? { nesigur: Date.now() } : {})); salveazaCoada(); }
    // v100.357 (revizia 17.11, 🔵7): refuzat de Discord ⇒ e deja la coadă (persistentă, se golește singură) ⇒ „plecat” pentru chemător. Înainte, cu KV-ul
    // picat în aceeași clipă, întorcea false și tura următoare îl punea încă o dată la coadă ⇒ două mesaje.
    return inKv || ok || !ok;
  }
  if (!inKv) jurnal("alerta NETRIMISA", m.nivel, m.titlu);
  else jurnal("alerta", m.nivel, m.titlu);
  return inKv;
}
async function ntfy(m) {
  if (process.env.COLECTOR_FARA_NTFY) { jurnal("ntfy (probă, netrimis)", m.nivel, m.titlu); return true; }
  try {
    const r = await fetch("https://ntfy.sh/", { method: "POST", signal: AbortSignal.timeout(15000),
      body: JSON.stringify({ topic: NTFY.topic, title: m.titlu, message: m.mesaj || m.titlu,
        priority: m.nivel === "critic" ? 5 : m.nivel === "atentie" ? 4 : 2,
        tags: [m.nivel === "critic" ? "rotating_light" : m.nivel === "atentie" ? "warning" : "white_check_mark"] }) });
    jurnal("ntfy", m.nivel, r.status, m.titlu);
    return r.ok;
  } catch (e) { jurnal("ntfy EȘEC", e.message); return false; }
}

const STARE_FIS = path.join(DATA, "alerte-stare.json");
let stareAlerte = citesteCuBak(STARE_FIS, {}); if (!stareAlerte || typeof stareAlerte !== "object" || Array.isArray(stareAlerte)) stareAlerte = {};   /* v101.215: .bak la stricat */
// v100.40: scris atomic (tmp + rename) - 5 ture scriu starea; un fisier taiat la jumatate retrimitea toate alertele
// v100.272 (ideile auditului 29.10, felia 5): starea (~500 KB) se rescria la FIECARE scrieStare() - zeci pe minut, ~3–4 GB pe zi pe SSD. Acum
// scrieStare() doar o marchează; scrierea pleacă cel mult o dată la 10 s (S.scriereAmanata) și doar dacă s-a schimbat ceva; la ieșire
// (process.exit, SIGINT / SIGTERM / SIGHUP, excepție, semnalul livrării) golesteStarea() scrie pe loc. O cădere de curent pierde cel mult 10 s.
// stareScrisa / stareScriere sunt var: golirea de la ieșire le citește (înregistrată abia sub ele, deci fără TDZ)
const STARE_SCRIERE_MS = 10000;
var stareScrisa = null;
var stareBakLa = 0;   /* v101.215 (auditul 26.11 🟡): copia .bak a stării, cel mult o dată la 10 minute (~500 KB: nu dublez scrierile pe SSD) */
function scrieStareAcum() { try { const t = JSON.stringify(stareAlerte); if (t === stareScrisa) return true; scrieAtomic(STARE_FIS, stareAlerte); stareScrisa = t; if (Date.now() - stareBakLa > 600000) { copieBak(STARE_FIS); stareBakLa = Date.now(); } return true; } catch (e) { jurnal("starea alertelor nescrisa", e.message); return false; } }
var stareScriere = S.scriereAmanata({ scrie: scrieStareAcum, dupaMs: STARE_SCRIERE_MS });
function scrieStare() { if (stareScriere) stareScriere.marcheaza(); else scrieStareAcum(); }
function golesteStarea() { try { if (stareScriere) stareScriere.goleste(); } catch {} try { scrieStareAcum(); } catch {} }   /* v100.272 (revizia): și NEMARCATĂ (lichidareIntai schimbă starea înainte de marcaj); scrieStareAcum sare peste JSON identic */
process.on("exit", golesteStarea);
// v101.86 (el 07.10, „pagina alerts să fie în două”): jurnalul alertelor de AZI pentru poza paginii alerts - separat de lista de 100
// din KV-ul Radarului, unde grilele împing alertele de dimineață afară (07.10: la 14:48 lista începea de la 08:41)
const ALERTE_ZI_FIS = path.join(DATA, "alerte-zi.json");
let alerteZi = null; try { alerteZi = JSON.parse(fs.readFileSync(ALERTE_ZI_FIS, "utf8")); } catch {}
function notezAlerta(a) { try { alerteZi = adaugaInJurnal(alerteZi, a, Date.now()); scrieAtomic(ALERTE_ZI_FIS, alerteZi); } catch (e) { jurnal("jurnalul alertelor de azi", e.message); } }
const directii = {}; // bot -> { la, fata4h, dir4h, regim }
// v79.1: regimul "miscare" pe ACELEASI lumanari ca fisa: 15M, ~30 de zile. La prima tura se
// aduc 6 pagini (cu pauza), apoi doar pagina cea mai noua se imbina peste cele vechi.
const lumanari15 = {}; // simbol -> { randuri, la }
// v100.352 (auditul): jurnalul hotărârilor („Ce fac cu botul ăsta?”) în fișierul lui, cu .bak, scris doar când se schimbă - în ritmuri.json (~740 KB la
// 300 de intrări) se rescria la fiecare tineRitm; un fișier stricat golea în tăcere tot ritmul
const HOT_JURNAL_F = path.join(DATA, "hot-jurnal.json"); let hotJurnalScris = null, hotJurnalBlocat = false;
function citesteHotJurnal() {
  for (const f of [HOT_JURNAL_F, HOT_JURNAL_F + ".bak"]) { try { const v = JSON.parse(fs.readFileSync(f, "utf8")); if (Array.isArray(v)) return v; } catch {} }
  // revizia: fișierul există dar nici el, nici .bak nu se citesc ⇒ nu-l suprascriu cu o listă goală (ca registrul verdictelor), spun în jurnal
  if (fs.existsSync(HOT_JURNAL_F) && !hotJurnalBlocat) { hotJurnalBlocat = true; jurnal("jurnalul hotărârilor STRICAT (și .bak) - nu mai scriu peste el; mută-l ca să pornească din nou"); }
  return Array.isArray(ritm.hotJurnal) ? ritm.hotJurnal : [];   // mutarea din ritmuri.json (v100.351)
}
// v100.355 (revizia, 🔴): registrul regulii B a bilanțului (zilele „altceva” închise + verdictul înghețat), separat de jurnalul care se taie la 300 de intrări
const HOT_BILANT_F = path.join(DATA, "hot-bilant.json"); let hotBilantBlocat = false;
function citesteHotBilant() {
  for (const f of [HOT_BILANT_F, HOT_BILANT_F + ".bak"]) { try { const v = JSON.parse(fs.readFileSync(f, "utf8")); if (v && typeof v === "object" && Array.isArray(v.zile)) return v; } catch {} }
  if (fs.existsSync(HOT_BILANT_F) && !hotBilantBlocat) { hotBilantBlocat = true; jurnal("registrul bilanțului hotărârilor STRICAT (și .bak) - nu mai scriu peste el; mută-l ca să pornească din nou"); }
  return null;
}
function scrieHotBilant(r) { if (hotBilantBlocat || !r) return; try { scrieSigur(HOT_BILANT_F, r); scrieSigur(HOT_BILANT_F + ".bak", r); } catch (e) { jurnal("registrul bilanțului nescris", e.message); } }
function scrieHotJurnal(j) {
  const s = JSON.stringify(j); if (s === hotJurnalScris || hotJurnalBlocat) return;
  try { scrieSigur(HOT_JURNAL_F, j); scrieSigur(HOT_JURNAL_F + ".bak", j); hotJurnalScris = s; if (ritm.hotJurnal) { delete ritm.hotJurnal; tineRitm("hotJurnalMutatLa", Date.now()); } } catch (e) { jurnal("jurnalul hotărârilor nescris", e.message); }
}
// v100.259: măsura pe bani a porții gridului, socotită o dată și ținută pe disc (tura verdictelor)
const netCache = { citeste: () => { try { return JSON.parse(fs.readFileSync(path.join(DATA, "verdicte-net.json"), "utf8")) || {}; } catch { return {}; } }, scrie: (o) => { try { scrieAtomic(path.join(DATA, "verdicte-net.json"), o); } catch {} } };
async function lumanari15M(s) {
  const st = lumanari15[s];
  if (st && Date.now() - st.la < DIRECTIE_MS) return st.randuri;
  let randuri = st ? st.randuri : [], end = null;
  // v100.352 (auditul): o pagină = 500 de bare ≈ 5,2 zile; peste un cache mai vechi rămânea o gaură (judecata pe „7 zile” ținea de fapt 7,8) ⇒ paginile după vârstă
  const pagini = st ? Math.min(6, Math.max(1, Math.ceil((Date.now() - st.la) / (450 * 9e5)))) : 6;
  for (let p = 0; p < pagini; p++) {
    const k = await cere("/api/market?type=pionex_klines&symbol=" + encodeURIComponent(s) + "&interval=15M&limit=500" + (end ? "&endTime=" + end : ""));
    const r = k && k.data && Array.isArray(k.data.klines) ? k.data.klines : null;
    if (!r) throw new Error((k && (k.error || k.message)) || "fara lumanari 15M");
    randuri = GridCalcul.imbinaRanduri(randuri, r, 3000);
    const t = r.map((x) => Number(x && x.time)).filter(Number.isFinite);
    if (r.length < 500 || !t.length) break;
    end = Math.min(...t) - 1;
    if (p < pagini - 1) await new Promise((rs) => setTimeout(rs, 1600));
  }
  lumanari15[s] = { randuri, la: Date.now() };
  return randuri;
}

async function directiaBotului(b) {
  const d = directii[b.id];
  if (d && Date.now() - d.la < DIRECTIE_MS) return d;
  const s = TabloBot.simboluri(b.baza, b.quote, b.simbolPionex).pionex;
  try {
    const k = await cere("/api/market?type=pionex_klines&symbol=" + encodeURIComponent(s) + "&interval=4H&limit=500");
    const a = Directie.analizeaza(k && k.data && k.data.klines, 6, b.directie);
    // v101.74 (I-541): și 1 zi, ca Tabloul - Consilierul de pe Discord primește același rezumat 4 h + 1 zi (Directie.rezumat), nu „rezumat: null”
    let a1 = null;
    try { const k1 = await cere("/api/market?type=pionex_klines&symbol=" + encodeURIComponent(s) + "&interval=1D&limit=400"); a1 = Directie.analizeaza(k1 && k1.data && k1.data.klines, 7, b.directie); } catch (e) { jurnal("direcție 1D", b.id, e.message); }
    // v79.1: regimul "miscare" pe 15M / 30 de zile - identic cu fisa (nu pe 4h ca in v79.0)
    let regim = null;
    try { regim = GridCalcul.regim(GridCalcul.bare(await lumanari15M(s))); } catch (e) { jurnal("regim 15M", b.id, e.message); }
    // v91.11: "Mediul botului" - funding-ul monedei (Pionex, ultimele 100 de rate) si BTC pe 4h (directia + miscarea 15M)
    let funding = null, btc = null;
    try {
      const fr = await cere("/api/market?type=pionex_funding&symbol=" + encodeURIComponent(s)), l = (fr && fr.data && Array.isArray(fr.data.rates) ? fr.data.rates : []).slice().sort((x, y) => Number(y.fundingTime) - Number(x.fundingTime));
      if (l.length) { const iv = l.length > 1 ? Math.round((Number(l[0].fundingTime) - Number(l[1].fundingTime)) / 3600000) : 0, F = GridSim.rataFunding(l, Date.now()); funding = { rate: Number(l[0].fundingRate), hist: l.map((x) => Number(x.fundingRate)), intervalOre: iv > 0 ? iv : 8, rataZi: F && Number.isFinite(F.rataZi) ? F.rataZi : null }; }   /* v101.116 (B4): rata pe zi, pentru fișă */
    } catch (e) { jurnal("funding", b.id, e.message); }
    try {
      const kb = await cere("/api/market?type=pionex_klines&symbol=BTC_USDT_PERP&interval=4H&limit=200"), ab = Directie.analizeaza(kb && kb.data && kb.data.klines, 6, b.directie);
      let rb = null; try { rb = GridCalcul.regim(GridCalcul.bare(await lumanari15M("BTC_USDT_PERP"))); } catch (e) { rb = null; }
      btc = { dir: ab && ab.dir || null, regim: rb };
    } catch (e) { jurnal("BTC 4h", e.message); }
    // v101.8: cat se misca moneda intr-o zi obisnuita (din aceleasi lumanari de 4 h) - pentru „incape gridul in plan?”
    let ampZi = null;
    try { ampZi = TabloExtra.miscareZi(GridCalcul.bare(k && k.data && k.data.klines)); } catch (e) { jurnal("miscare pe zi", b.id, e.message); }
    const rez = [Object.assign({ tf: "4H", eticheta: "4 ore", orizontText: "o zi" }, a)].concat(a1 ? [Object.assign({ tf: "1D", eticheta: "1 zi", orizontText: "o săptămână" }, a1)] : []);
    directii[b.id] = { la: Date.now(), fata4h: a.dir ? a.fata.ton : null, dir4h: a.dir, regim, k4: k && k.data && k.data.klines, calculat: false, funding, btc, ampZi, rez: rez };
  } catch (e) { jurnal("direcție", b.id, e.message); directii[b.id] = { la: Date.now(), fata4h: null, dir4h: null, regim: null }; }
  return directii[b.id];
}

// v82: semnalele botului. Fisa pe moneda botului (15M/30 z din cache, 4H din directie, 1D agregat),
// regimul BTC (15M, cache), futures Binance (poate lipsi), planul si costurile -> SemnaleBot.
const semnaleUlt = {}; // bot -> ultimul rezultat (se refoloseste intre calcule)
async function semnaleBot(b, ctx, acum) {
  const d = directii[b.id];
  if (!d || d.calculat) return semnaleUlt[b.id] || null;
  d.calculat = true;
  const s = TabloBot.simboluri(b.baza, b.quote, b.simbolPionex).pionex;
  const r15 = await lumanari15M(s);
  const b4 = GridCalcul.bare(d.k4), b1 = GridCalcul.agrega(b4, 86400000);
  let b1h = null; try { b1h = GridCalcul.bare(JSON.parse(fs.readFileSync(fisOre(s), "utf8"))); } catch { b1h = null; }   // v100.269 (ideile auditului 29.10): barele de 1 h de pe disc (profilul, ~6 luni) - la H = 2 proba fișei pe ele; fără fișier, pe 15 minute
  const fisa = GridProba.fisa({ simbol: s, pret: GridCalcul.pretCurent(r15), b15: GridCalcul.bare(r15), b4h: b4, b1d: b1.slice(0, -1), b1h, suma: Number(b.investit) || 100, fundingZi: d.funding && d.funding.rataZi, H: 2, dir: null, levier: null, minNotional: null, mc: GridSim });   // v100.259: fișa poartă Monte Carlo (GridSim e local aici); v100.267 (auditul 29.10): pe orizontul fișei, H = 2 zile
  const f = fisa && !fisa.eroare ? fisa : null;
  let regimBtc = null; try { regimBtc = GridCalcul.regim(GridCalcul.bare(await lumanari15M("BTC_USDT_PERP"))); } catch (e) { jurnal("regim BTC", e.message); }
  let fut = null; try { fut = await cere("/api/market?type=futures&symbol=" + encodeURIComponent(TabloBot.simboluri(b.baza, b.quote, b.simbolPionex).binance)); } catch (e) { fut = null; }
  const st = stareAlerte[b.id] || {};
  const afaraOre = st._afaraDe ? (acum - st._afaraDe) / 3600000 : 0;
  const dir = String(b.directie || "").toLowerCase();
  const x = { bot: b, fisa: f, plan: ctx.plan || null, costuri: TabloExtra.grileVsCosturi(b, acum),
    btc: SemnaleBot.btcAvertizare(regimBtc, f && f.regim), aglomerare: SemnaleBot.aglomerare(fut, dir),
    muta: SemnaleBot.mutaGridul(b, f, afaraOre, ProfilMoneda.praguriMargine(profileMoneda.get(s) || null)), iaProfit: SemnaleBot.iaProfit(b, f),
    pragStop: ProfilMoneda.pragStop(profileMoneda.get(s) || null, dir),   // v101.215 (Radar v100.396, I-950): lichidarea și în mișcarea monedei
    distInainte: SemnaleBot.distantaLaOra(st._distIst, acum, 3600000),   // v101.40: directia distantei pana la lichidare
    busola: Busola.pentruVerdict(Busola.rezumat(), cheiaBot(b), acum) };   // v101.62 (I-523): Busola, doar din rezumatul proaspăt
  x.semafor = SemnaleBot.semafor(x);
  // v101.29 (I-474): Consilierul alcatuit si aici, pe ce are colectorul (semaforul, „Acum, concret” cu lumanarile de 15M, socoteala,
  // banii la margine) - poza si Discord spun ce spune Tabloul. Revizia 01.10 (I2): si SFATURILE (aceleasi intrari, Sfaturi.intrare) si
  // OPRESTE de la Pionex. v101.74 (I-541): si directia pe 4 h + 1 zi (ca Tabloul); cand verdictele tot difera (tura la cateva minute), se spune pe fata.
  try {
    const prof = profileMoneda.get(s) || null, b15 = GridCalcul.bare(r15), dirC = String(b.directie || "").toLowerCase();
    x.concret = SemnaleBot.acumConcret({ bot: b, fisa: f, zero: TabloExtra.dacaInchizi(b), costuri: x.costuri, plan: ctx.plan || null, pragMargine: ProfilMoneda.praguriMargine(prof), pragStop: ProfilMoneda.pragStop(prof, dirC), stopZgomot: stopZgomotColector(b, b1h, dirC, acum), acum,
      cifre: (pr) => TabloExtra.cifreActiuni(b, { protectie: pr, b15 }) });
    x.sfaturi = Sfaturi.sfaturi(Sfaturi.intrare({ bot: b, k4: d.k4, fata4h: d.fata4h, dir4h: d.dir4h, funding: fut && fut.funding != null ? Number(fut.funding) : null, fundingHist: fut && Array.isArray(fut.fundingHist) ? fut.fundingHist : null, fundingPionex: d.funding && Number.isFinite(Number(d.funding.rataZi)) ? d.funding : null /* v100.272: ratele Pionex (ce plătește botul), ca în Tablou; Binance rămâne reper */,fisa: f, rezumat: d.rez ? Directie.rezumat(d.rez, b.directie) : null, acum }));   // v101.74 (I-541)
    x.cons = Consiliu.alcatuieste({ sm: x.semafor, concret: x.concret, sfaturi: x.sfaturi, socoteala: socotealaUltima, busola: x.busola, regim: f && f.regim ? { miscare: !!f.regim.miscare } : null, laJos: TabloExtra.totalCuGridLa(b, Number(b.gridJos)), laSus: TabloExtra.totalCuGridLa(b, Number(b.gridSus)), sus: Number(b.gridSus),
      afaraContra: dirC === "long" && Number(b.gridJos) > 0 && Number(b.pretCurent) > 0 && Number(b.pretCurent) < Number(b.gridJos) ? "jos" : dirC === "short" && Number(b.gridSus) > 0 && Number(b.pretCurent) > Number(b.gridSus) ? "sus" : null, total: Number.isFinite(Number(b.profitTotal)) && b.profitTotal !== null ? Number(b.profitTotal) : null,   /* v101.208 (I-904): fără stop + afară din grid + pe minus = roșu, ca pe pagină */
      opritor: SemnaleBot.pretStopEcran(b), opritorProc: SemnaleBot.etichetaStopProc(b), opreste: TabloBot.opreste(b.brut, acum, b.pretCurent), btc: x.btc && x.btc.text ? x.btc.text : null,   // v100.222 (I-721)
      perechi: Perechi.raport(b.ordinePerechi, b.pornitLa, acum, perechiEst && perechiEst[b.id] || null, { urme: perechiEst && perechiEst[b.id] && perechiEst[b.id].urme, factor: perechiCor[s] && perechiCor[s].factor, inGrid: Number(b.pretCurent) >= Number(b.gridJos) && Number(b.pretCurent) <= Number(b.gridSus) }) });   // v101.30 (I-477)
    const stA = stareAlerte[b.id] || (stareAlerte[b.id] = {});
    // revizia 01.10 (I1): starea alertelor botului (ce s-a anuntat deja imediat) si sfaturile tacute (I-466) - ca alerta Consilierului sa nu dubleze
    const activ = Object.fromEntries(Object.entries(stA).filter(([k, v]) => k.charAt(0) !== "_" && v && v.nivel).map(([k, v]) => [k, v.nivel]));
    if (stA._busola && stA._busola.stare === "miscare") activ["busola-miscare"] = "atentie";   // v101.62 (revizia Opus): paza a anunțat deja „mai agitată” - Consilierul nu trimite al doilea mesaj
    // v101.91 (I-572, revizia Opus): paza pe direcție / BTC a anunțat deja ⇒ Consilierul nu dublează (cât ține episodul anunțat)
    if (stA._busolaDir && stA._busolaDir.anuntatSemn && stA._busolaDir.anuntatSemn === stA._busolaDir.semn) activ["busola-directie"] = "atentie";
    if (stA._busolaBtc && stA._busolaBtc.contra && stA._busolaBtc.anuntatContra) activ["busola-btc"] = "atentie";
    const ch = Consiliu.schimbare(stA._cons, x.cons, acum, String(b.baza || "").replace(/\.PERP$/, ""), { activ, taci: socotealaTaci || {} });
    stA._cons = ch.stare; scrieStare();
    if (ch.alerta) await trimiteAlerta(ch.alerta, b.id, "consilier");
    await trimite("/api/istoric-bot?action=cons", { bot: b.id, acum: ch.stare.acum, inainte: ch.stare.inainte || null, schimbatLa: ch.stare.schimbatLa || null, deCe: ch.stare.deCe || null });
  } catch (e) { jurnal("consilier", b.id, e.message); }
  // socoteala in KV
  let v = null; try { v = await cere("/api/istoric-bot?action=semnale&bot=" + encodeURIComponent(b.id)); } catch (e) { v = null; }
  let log = v && v.semnale && Array.isArray(v.semnale.log) ? v.semnale.log : [];
  // v101.30 (I-478): si starea pietei de atunci (regimul fisei x directia), pentru autopsia de duminica
  log = SemnaleBot.judeca(SemnaleBot.noteaza(log, x.semafor, b.profitTotal, acum, { stare: Probabilitati.stareDinRegim(f && f.regim) }), b.profitTotal, b.investit, acum);
  try { await trimite("/api/istoric-bot?action=semnale", { bot: b.id, log, acum: { la: acum, btc: x.btc, aglomerare: x.aglomerare, afaraOre, regimBtc } }); } catch (e) { jurnal("semnale KV", e.message); }
  semnaleUlt[b.id] = x;
  return x;
}

// Alerte despre colector insusi: daca nu mai poate citi botul, sau un bot care
// mergea dispare din lista (inchis sau lichidat), omul trebuie sa afle - altfel
// tacerea alertelor s-ar citi ca "totul e bine".
const META = "_colector";
function meta() { return stareAlerte[META] || (stareAlerte[META] = { citireRea: 0, anuntatRau: 0, cunoscuti: {} }); }
async function anuntaColector(nivel, titlu, mesaj) { return trimiteAlerta({ nivel, titlu, mesaj }, null, "colector"); }
// v100.66: mesajele colectorului vin gata din scripts/lib/mesaje-colector.mjs ({ nivel, titlu, mesaj })
function anuntaMesaj(x) { return anuntaColector(x.nivel, x.titlu, x.mesaj); }

let esecuri = 0;
// v98: ce a vazut ultima tura (pentru poza): botii si ultimele 30 de preturi ale fiecaruia (o poza pe tura, la un minut)
let ultimiiBoti = [], ultimiiBotiLa = 0; const pret30 = {}, pret30La = {}; let turaNr = 0;   // audit 19.10: pret30La = cand a fost atins (curatarea la 2 zile)
// v101.116 (auditul sever, C1): ora ultimei ture a alertelor TERMINATE (fără excepție) - pulsul pozei și condiția bătăii la paznic (var: citit din ceasul pozei)
var turaGataLa = 0;
// v100.272 (ideile auditului 29.10, felia 5): lichidarea judecată la începutul turei, pe toți boții, înaintea îmbogățirii (S.lichidareIntaiPas:
// doar cheile lich / status / opritor din alerte.js, care cer botul și starea lor). Aceeași regulă de sărit ca în bucla mare (botul oprit e judecat
// o dată); alerta care n-a plecat ⇒ starea ei revine, tura următoare o reîncearcă. Întoarce id-urile judecate - bucla mare nu le mai trimite.
async function lichidareIntai(boti, acum) {
  const facut = new Set();
  for (const b of boti) {
    if (!b || !b.id) continue;
    if (b.activ === false && !(stareAlerte[b.id] && stareAlerte[b.id].activ && stareAlerte[b.id].activ.nivel === "ok")) continue;
    const inainte = stareAlerte[b.id] || {};
    let r; try { r = S.lichidareIntaiPas(Alerte, b, inainte, acum); } catch (e) { jurnal("lichidare întâi", b.id, e.message); continue; }
    stareAlerte[b.id] = r.stare; facut.add(String(b.id));
    for (const msg of r.mesaje) {
      let ok = false; try { ok = await trimiteAlerta(msg, b.id, msg.cheie); } catch (e) { jurnal("lichidare întâi", b.id, e.message); }
      if (!ok) { if (inainte[msg.cheie]) stareAlerte[b.id][msg.cheie] = inainte[msg.cheie]; else delete stareAlerte[b.id][msg.cheie]; }
    }
  }
  return facut;
}
// Radar v100.380 / colector v101.211 (el, 23.11.2026: „vede radarul botul meu spot?” ⇒ „da”): boții de SEMNAL (Pionex „smart_copy”: TradingView trimite
// intrările și ieșirile, Pionex le execută). Nu intră în logica de grid (pentru ea „activ” = grid pornit: alertele de grid, pașii de 1%, Monte Carlo,
// probele, frâna), au tura lor: schimbările de poziție (intrat / ieșit / întors pe Discord, noaptea în rezumatul de la 08:00; mărit / micșorat doar în
// Radar), poza câmpurilor Pionex pe disc la fiecare schimbare (data/semnal-brut.jsonl - semnificația lor se verifică la prima poziție deschisă) și
// oprirea botului (găsit printre cei închiși, cu rezultatul final). Prima citire a unui bot doar fixează referința (fără alertă).
const SEMNAL_FIS = path.join(DATA, "semnal-brut.jsonl");
function notezSemnal(b, acum, ev) {
  try { const o = BotSemnal.poza(b, acum); o.ev = ev || null; if (fs.existsSync(SEMNAL_FIS) && fs.statSync(SEMNAL_FIS).size > 2e6) fs.renameSync(SEMNAL_FIS, SEMNAL_FIS + ".1"); fs.appendFileSync(SEMNAL_FIS, JSON.stringify(o) + "\n"); }
  catch (e) { jurnal("semnal: poza pe disc", e.message); }
}
/* v101.223 (Radar v100.407, el: „fa idei”): harta id → monedă a boților de semnal văzuți porniți (data/semnal-monede.json, cel mult 500). Arhiva
   boților închiși îi dă cu base „-” (Pionex nu le dă moneda) ⇒ fără hartă, simboluriProfil îi sărea și monedele lor ieșeau din tura profilului.
   Citită leneș (var + funcție: fără TDZ), scrisă atomic doar când apare o pereche nouă; o scriere picată se reîncearcă la tura următoare. */
var SEMNAL_MONEDE_FIS = path.join(DATA, "semnal-monede.json"), semnalMonedeH = null;
function semnalMonede() { if (!semnalMonedeH && SEMNAL_MONEDE_FIS) semnalMonedeH = SM.citesteFisier(fs, SEMNAL_MONEDE_FIS); return semnalMonedeH || new Map(); }
function notezMonedeSemnal(boti, acum) {
  try {
    const r = SM.actualizeazaHarta(semnalMonede(), boti, acum);
    if (!r.noi) return;
    /* unealta din jurnal (scripts/semnal-monede-din-jurnal.mjs) poate scrie fișierul cât colectorul merge ⇒ perechile de pe disc se păstrează */
    const h = SM.imbinaFaraSuprascriere(r.harta, [...SM.citesteFisier(fs, SEMNAL_MONEDE_FIS)].map(([id, m]) => ({ id, m }))).harta;
    scrieAtomic(SEMNAL_MONEDE_FIS, SM.pentruDisc(h, acum)); semnalMonedeH = h; jurnal("semnal: harta monedelor +" + r.noi + " (" + h.size + " în total)");
  } catch (e) { jurnal("semnal: harta monedelor", e.message); }
}
var regSemnalSchimbat = false;   /* v101.215 (I-958): o tranzacție nouă în registru ⇒ rezumatul pleacă pe server la tura asta */
async function turaSemnale(boti, acum) {
  const m = meta(), st = m.semnale || (m.semnale = {}), vii = {};
  let schimbat = false;
  notezMonedeSemnal(boti, acum);   /* v101.223: moneda boților de semnal porniți, pentru când vor fi în arhivă cu base „-” */
  for (const b of boti) {
    if (!b || b.tip !== "semnal" || !b.id) continue;
    vii[b.id] = true;
    if (!b.ruleaza) continue;   /* revizia: botul încă în listă, dar oprit / în curs de oprire - nu se caută printre cei închiși până nu lipsește de-adevăratelea */
    const r = BotSemnal.schimbare(st[b.id] && st[b.id].ref || null, b, acum);
    if (!st[b.id]) { st[b.id] = { ref: r.ref }; schimbat = true; notezSemnal(b, acum, "prima"); jurnal("semnal: urmăresc", b.id, BotSemnal.textBanda(b)); continue; }
    if (st[b.id].lipsa) { delete st[b.id].lipsa; schimbat = true; }
    // v101.215 (Radar v100.396, I-944): paza botului de semnal - lichidarea (estimată), pierderea față de regula lui (−15%), poziția ținută peste 24 h
    try {
      const inainte = JSON.parse(JSON.stringify(st[b.id].paza || {})), pz = BotSemnal.paza(b, st[b.id].paza, acum); st[b.id].paza = pz.st;
      for (const a of pz.alerte) { let okA = false; try { okA = await trimiteAlerta(a, b.id, a.cheie); } catch (e) { jurnal("semnal: paza", b.id, e.message); } if (!okA) { st[b.id].paza = inainte; break; } schimbat = true; }   /* netrimisă ⇒ starea de dinainte, treptele se reiau la tura următoare */
    } catch (e) { jurnal("semnal: paza ESEC", b.id, e.message); }
    if (r.ev) {
      notezSemnal(b, acum, r.ev);
      const msg = BotSemnal.mesaj(r, b); let ok = false;
      try { ok = await trimiteAlerta(msg, b.id, msg.cheie); } catch (e) { jurnal("semnal: alerta", b.id, e.message); }
      if (!ok) continue;   /* netrimisă ⇒ referința veche, se reîncearcă la tura următoare */
      schimbat = true;
      // v101.215 (Radar v100.396, I-958): tranzacția închisă intră în registrul boților de semnal pe viu (o dată: doar după alerta trimisă)
      try { const tr = BotSemnal.tranzactie(r, b, acum); if (tr) { const R = m.semnaleTr || (m.semnaleTr = []); R.push(tr); if (R.length > 1000) R.splice(0, R.length - 1000); regSemnalSchimbat = true; } } catch (e) { jurnal("semnal: registrul", e.message); }
    }
    st[b.id].ref = r.ref;
  }
  /* revizia (🟡): starea urmărită se scrie pe disc la orice schimbare (și la alertele „doar în Radar”, unde trimiteAlerta n-o scrie), ca o repornire
     să nu piardă poziția de dinainte (altfel o intrare făcută cât colectorul stătea s-ar fi fixat în tăcere) */
  if (schimbat) { try { scrieStare(); } catch (e) { jurnal("semnal: starea pe disc", e.message); } }
  // v101.215 (I-958): rezumatul registrului pe server (pagina) la fiecare tranzacție nouă + o dată pe oră; verdictul (regula scrisă înainte, la 30)
  // se îngheață o singură dată și pleacă o dată pe Discord
  if (regSemnalSchimbat || acum - (m.semnaleTrLa || 0) > 3600000) {
    try {
      const rz = BotSemnal.rezumatTranzactii(m.semnaleTr || []);
      if (m.semnaleVerdict) { rz.verdict = m.semnaleVerdict.verdict; rz.inghetat = m.semnaleVerdict.la; rz.cifreInghetate = { n: m.semnaleVerdict.n, medie: m.semnaleVerdict.medie, lo: m.semnaleVerdict.lo, hi: m.semnaleVerdict.hi }; }   /* revizia: lângă verdictul înghețat, cifrele LUI */
      else if (rz.verdict !== "se-aduna") {
        m.semnaleVerdict = { verdict: rz.verdict, la: acum, n: rz.n, medie: rz.medie, lo: rz.lo, hi: rz.hi }; rz.inghetat = acum; rz.cifreInghetate = { n: rz.n, medie: rz.medie, lo: rz.lo, hi: rz.hi };
        /* revizia: cheia nu începe cu „semnal-” (regula de noapte le ține pe acelea până la 08:00) și e „mereu pe Discord” - verdictul pleacă o dată, imediat */
        await trimiteAlerta(MesajeColector.verdictSemnale(rz), null, "verdict-semnale");
      }
      await trimite("/api/istoric-bot?action=semnaleRegistru", { rezumat: Object.assign({ la: acum }, rz), ultime: (m.semnaleTr || []).slice(-20) });
      m.semnaleTrLa = acum; regSemnalSchimbat = false; scrieStare();
    } catch (e) { jurnal("semnal: registrul pe server", e.message); }
  }
  // oprit: urmărit, dar nu mai e printre cei porniți - doar cu o listă NEGOALĂ (lista goală e de obicei o cădere Pionex) și găsit printre cei închiși
  if (!boti.length) return;
  for (const id of Object.keys(st)) {
    if (vii[id]) continue;
    let x = null; try { x = await S.botInchisDupaId(id, cere); } catch (e) { jurnal("semnal: căutarea printre cei închiși", id, e.message); continue; }
    if (!x || x.tip !== "semnal") { st[id].lipsa = (st[id].lipsa || 0) + 1; if (st[id].lipsa > 30) delete st[id]; try { scrieStare(); } catch {} continue; }   /* negăsit 30 de ture ⇒ uitat */
    notezSemnal(x, acum, "oprit"); const msg = BotSemnal.mesajInchis(x, acum);
    /* revizia valului 4 (27.11, 🟠): botul închis CU poziția deschisă (stopul Pionex, lichidarea sau mâna lui - chiar la cererea pazei) își trece ultima
       tranzacție în registru: realizatul final − cel de la intrare; ieșirea deja numărată (ref.d = null) nu se mai adaugă. O dată: doar după alerta plecată. */
    let trI = null; try { const rf = st[id] && st[id].ref; if (rf && rf.d) trI = BotSemnal.tranzactie({ ev: "iesit", ant: rf, ref: rf }, x, acum); } catch (e) { jurnal("semnal: registrul la oprire", e.message); }
    if (await trimiteAlerta(msg, id, msg.cheie)) {
      if (trI) { const R = m.semnaleTr || (m.semnaleTr = []); R.push(trI); if (R.length > 1000) R.splice(0, R.length - 1000); regSemnalSchimbat = true; }
      delete st[id]; try { scrieStare(); } catch {}
    }
  }
}
async function tura() {
  const acum = Date.now();
  turaNr++;
  bate();
  let d;
  try {
    d = await cere("/api/bot-orders");
    cacheBoti.pune(d);   // v101.166 (I-838): citirea proaspătă a turei alertelor (lichidarea, stopul) - celelalte ture o iau de aici, ≤ 30 s
    // v100.259 (punctul 4): după anunțul „serverul nu răspunde”, revenirea se spune o dată
    // v100.267 (auditul 29.10): tot prin trimiteAlerta (după coada veche, cu KV), cât timp căderea anunțată e ținută minte (pe disc, și peste o repornire)
    if (esecuri >= MAX_ESECURI) jurnal("serverul răspunde din nou");
    // încercarea contează (ca la cădere, mai jos): pe Discord, refuzat ⇒ stă în coada de pe disc și pleacă în ordine; reîncercat la fiecare tură doar s-ar fi dublat
    { const mo = meta(); if (S.serverRevenitPas(mo).tip === "revenit") { await anuntaMesaj(MesajeColector.serverRevenit()); mo.serverOpritAnuntat = 0; } }
    esecuri = 0;
  }
  catch (e) {
    // Serverul oprit = fereastra Radarului inchisa. Dupa 15 minute ne oprim.
    // audit 19.10: doar conexiunea refuzata / eroarea de retea; un timeout (server viu, dar lent) merge pe ramura „nu pot citi” (alerta la 10 min)
    if (S.eServerOprit(e)) { esecuri++; jurnal("serverul nu răspunde (" + esecuri + (esecuri <= MAX_ESECURI ? "/" + MAX_ESECURI : "") + "):", e.message); if (esecuri === MAX_ESECURI) jurnal("serverul nu mai răspunde - anunț și aștept, cu pauze tot mai lungi");
      // v100.40 (audit 30.09): inainte iesea tacut - alertele se opreau fara niciun semn pana la paznic (~30-55 min)
      // v100.259 (auditul 23.10, punctul 4): nu mai iese - nimeni nu-l mai repornea; bucla se reprogramează după S.pasDupaEsecuri
      // v100.267 (auditul 29.10): anunțul prin trimiteAlerta (KV picat ⇒ coada KV; Discord picat ⇒ coada de pe disc), repetat la 3 h cât ține
      // căderea; înainte: un singur trimiteDiscord direct, cu rezultatul ignorat - un Discord picat în minutul 15 însemna tăcere până la revenire
      const mo = meta(), so = S.serverOpritPas(mo, { esecuri, acum });
      // ora anunțului se notează după ÎNCERCARE, nu doar după succes: cu Discord căzut mesajul e deja în coada de pe disc (pleacă la revenire,
      // înaintea celor noi); o reîncercare la fiecare tură ar fi pus în coadă câte o dublură pe tură (revizia 29.10)
      if (so.tip === "oprit") { await anuntaMesaj(MesajeColector.serverOprit(so.minute)); mo.serverOpritAnuntat = acum; }
      try { scrieStare(); } catch {} }
    else {
      jurnal("bot-orders", e.status, e.message);
      const m = meta(); m.citireRea = m.citireRea || acum;
      // 10 minute la rand fara citire -> o alerta; se repeta cel mult la 3 ore
      // v101.116 (auditul sever, S1): serverul respinge PAROLA colectorului (AUTH_*) ⇒ nu trece singur: anunțul după 3 minute, cu ce e de făcut
      const auth = S.eCadereAuth(e), prag = auth ? 3 * 60000 : 10 * 60000;
      if (acum - m.citireRea >= prag && acum - (m.anuntatRau || 0) >= 3 * 3600000) {
        const min = Math.round((acum - m.citireRea) / 60000);
        if (await anuntaMesaj(auth ? MesajeColector.authRespins(min, e.cod || e.message) : MesajeColector.citireRea(min, e.message))) m.anuntatRau = acum;
      }
      try { scrieStare(); } catch {}
    }
    // v100.267 (auditul 29.10): serverul :8788 căzut ⇒ bucla NU mișcă turaGataLa (pulsul paznicului) - asta nu vedea paznicul.
    // Serverul a răspuns, dar fără boți (lacătul Pionex 429, parola respinsă, timeout): pulsul se mișcă - colectorul anunță singur mai sus
    // (3 / 10 min), iar „Aș reporni” de la paznic ar fi făcut rău la un lacăt Pionex (repornirea golește lacătul și cererile îl lungesc) (revizia 29.10)
    return !S.eServerOprit(e);
  }
  const m = meta();
  if (m.citireRea && m.anuntatRau) await anuntaMesaj(MesajeColector.citireDinNou());
  m.citireRea = 0; m.anuntatRau = 0;
  const boti = Array.isArray(d && d.bots) ? d.bots : [];
  ultimiiBoti = boti; ultimiiBotiLa = Date.now();   // v100.40: ora citirii - poza nu mai stampileaza boti vechi cu „acum”
  for (const b of boti) if (b && b.id && Number.isFinite(Number(b.pretCurent)) && Number(b.pretCurent) > 0) { const r = pret30[b.id] || (pret30[b.id] = []); r.push(Number(b.pretCurent)); if (r.length > 30) r.shift(); pret30La[b.id] = acum; }
  // v100.272 (ideile auditului 29.10, felia 5): riscul de lichidare al TUTUROR boților, judecat ÎNTÂI - înainte venea abia după îmbogățirea
  // fiecărui bot dinainte (direcția, funding-ul, BTC, planul, semnalele: zeci de cereri Pionex); aceleași mesaje, în aceeași tură
  let lichIntai = new Set(); try { lichIntai = (await lichidareIntai(boti, acum)) || new Set(); } catch (e) { jurnal("lichidare întâi", e.message); }
  try { await turaSemnale(boti, acum); } catch (e) { jurnal("semnale", e.message); }   /* v101.211 (Radar v100.380): boții de semnal, pe drumul lor */
  // v101.67 (el, 05.10: „±1% la ce dețin”, B): fiecare bot activ - 1% fata de pretul ultimei alerte; referinta pe disc (rezista la repornire)
  {
    const ref = m.pasBoti || (m.pasBoti = {}), vii = {};
    for (const x of boti) {
      if (!x || !x.id || x.activ === false) continue;
      vii[x.id] = true;
      const r = alertaBotPas(x, ref[x.id], acum);
      if (!r.alerta) { ref[x.id] = r.ref; continue; }
      if (await trimiteAlerta(r.alerta, x.id, r.alerta.cheie)) ref[x.id] = r.ref;   // netrimisa -> referinta veche, se reincearca
    }
    if (boti.length) for (const id of Object.keys(ref)) if (!vii[id]) delete ref[id];   // lista goala (citire proasta) nu sterge referintele
  }
  // un bot care mergea si a disparut din lista
  const acumIds = {}; for (const b of boti) if (b && b.id) acumIds[b.id] = true;
  for (const id of Object.keys(m.cunoscuti)) if (acumIds[id]) lipsaConfirmata(m.cunoscuti[id], { prezent: true });
  // v100.174: lista GOALĂ e de obicei o cădere Pionex (result:true, results:null) ⇒ nu numără ca „lipsă”; un bot închis de-adevăratelea apare printre cei închiși
  const listaGoala = !boti.length;
  for (const id of Object.keys(m.cunoscuti)) {
    if (!acumIds[id] && m.cunoscuti[id].activ) {
      // v97.7: fisa de inchidere - botul cautat printre cei inchisi (motivul, rezultatul, planul, lectia); negasit -> mesajul vechi
      let fisa = null;
      try {
        const x = await S.botInchisDupaId(id, cere);   /* v101.116 (🔵8): până la 3 pagini de boți închiși */
        if (x) {
          let plan = null, atrPct = null;
          try { const p = await cere("/api/istoric-bot?action=plan&bot=" + encodeURIComponent(id)); plan = p && p.plan && !p.plan.proba ? p.plan : null; } catch {}
          try { const sc = await cere("/api/istoric-bot?action=scan"), sim = String(x.baza || "").replace(/\.PERP$/, ""), r = (sc && sc.crypto && sc.crypto.randuri || []).find((q) => q.s === sim); atrPct = r ? r.atrPct : null; } catch {}
          // v100.32: botul a tinut sub o ora -> cifra din istoria lui (arhiva de acasa), pentru fisa
          let subOOra = null;
          if (Number(x.inchisLa) - Number(x.pornitLa) < 3600000) { try { const a = await cere("/api/istoric-bot?action=botiInchisi"); subOOra = Obiceiuri.subOOra(JurnalTrade.din(a && Array.isArray(a.boti) ? a.boti : [])); } catch {} }
          fisa = TabloExtra.fisaInchidere(x, { plan, atrPct, subOOra });
          await judecaLaInchidere(id, x);   // v100.43 (I-466)
          judecaMcInchis(id, x);   /* v101.118: și verdictele Monte Carlo ale botului, pe totalul final */
          judecaScurtInchis(id, x);   /* v100.271 (ideile auditului 29.10): și riscul pe termen scurt - motivul închiderii (stop / de tine), ora și totalul final */
        }
      } catch (e) { jurnal("fisa de inchidere", id, e.message); }
      // v100.173 (auditul Opus): negăsit printre cei închiși ⇒ „lipsește din Pionex” abia după 3 ture la rând (listă goală / parțială = nu e închidere)
      if (!fisa && listaGoala) continue;
      if (!lipsaConfirmata(m.cunoscuti[id], { prezent: false, gasitInchis: !!fisa })) continue;
      const trimis = fisa ? await trimiteAlerta({ nivel: fisa.nivel, titlu: fisa.titlu, mesaj: fisa.mesaj }, id, "inchis") : await anuntaMesaj(MesajeColector.lipsaPionex(m.cunoscuti[id].nume));
      if (trimis) { m.cunoscuti[id].activ = false; m.cunoscuti[id].inchisLa = acum; }
    }
  }
  // v100.271 (ideile auditului 29.10): riscul pe termen scurt - notările ajunse la orizont se judecă pe totalul boților pornit (prima citire din
  // [t+h, t+h+20 min]); DUPĂ închideri, ca botul închis cât colectorul era oprit să fie judecat întâi pe motivul închiderii. Lista goală nu judecă
  if (boti.length) judecaScurtCitire(boti, ultimiiBotiLa);
  // v101.116 (auditul sever, C3): lista goală + boți activi cunoscuți = alertele de risc sunt OARBE ⇒ spus după 10 min (o dată la 3 h), nu tăcere
  {
    const lg = S.listaGoalaPas(m, { goala: listaGoala, acum });
    if (lg.tip === "orb" && (await anuntaMesaj(MesajeColector.botiNevazuti(lg.minute, lg.nume)))) m.listaGoalaAnuntat = acum;
    if (lg.tip === "vede" && (await anuntaMesaj(MesajeColector.botiVazutiIar()))) m.listaGoalaAnuntat = 0;
  }
  // v100.259 (auditul 23.10, punctul 13): peste 100 de boți porniți (bot-orders: probleme.trunchiat) cei în plus n-au alerte ⇒ spus, nu tăcere
  {
    const tr = S.trunchiatPas(m, { trunchiat: !!(d && d.probleme && d.probleme.trunchiat), acum });
    if (tr.tip === "trunchiat" && (await anuntaMesaj(MesajeColector.botiTrunchiati(boti.length)))) m.trunchiatAnuntat = acum;
  }
  // audit 19.10: fara tickere PERP 3 ture la rand alerta de lichidare e oarba (alerte.js cere dist !== null) ⇒ spus o data, si la revenire
  {
    const po = S.preturiPerpPas(m, { probleme: d && d.probleme, boti, acum });
    if (po.tip === "orb" && (await anuntaMesaj(MesajeColector.lichidareOarba(po.nume, po.minute, po.motiv)))) m.perpOrb.anuntat = acum;
    if (po.tip === "revenit" && (await anuntaMesaj(MesajeColector.lichidareVedeIar(po.nume)))) m.perpOrb.anuntat = 0;
  }
  // v100.29: bot nou pornit din Pionex pe o moneda unde pierzi (pe toata istoria, din arhiva) -> o alerta, inainte sa intre la „cunoscuti”
  try {
    const av = await avertizariPornire({ boti, cunoscuti: m.cunoscuti, acum, Obiceiuri, adresa: adresaRadarului,   // v100.33: + linkul spre poarta
      trades: async () => { const a = await cere("/api/istoric-bot?action=botiInchisi"); return JurnalTrade.din(a && Array.isArray(a.boti) ? a.boti : []); } });
    for (const x of av) await trimiteAlerta({ nivel: x.nivel, titlu: x.titlu, mesaj: x.mesaj }, x.bot, "pornire-moneda");
  } catch (e) { jurnal("avertizare la pornire", e.message); }
  for (const b of boti) if (b && b.id) m.cunoscuti[b.id] = { activ: b.activ !== false, nume: String(b.baza || "").replace(/\.PERP$/, "") };
  // v100.175 (auditul Opus, M19): cei închiși de peste 30 de zile nu mai trebuie ținuți minte (starea creștea fără limită)
  // v101.116 (auditul sever, 🔵1): + starea alertelor botului, închișii fără oră (de dinainte de v100.175) și orfanii
  S.curataStareBoti(stareAlerte, m, acumIds, acum);
  // audit 19.10: hartile din memorie cresteau cu fiecare simbol / bot vazut vreodata ⇒ o data pe ora, afara ce n-a fost atins de 2 zile
  if (turaNr % 60 === 1) { S.curataNeatinse(lumanari15, (k) => lumanari15[k] && lumanari15[k].la, acum); S.curataNeatinse(mediuPe, (k) => mediuPe[k] && mediuPe[k].la, acum); S.curataNeatinse(pret30, (k) => pret30La[k], acum); S.curataNeatinse(pret30La, (k) => pret30La[k], acum); }
  // v101.59 (Busola 1.36, §2 „paza boților”): rezumatul Busolei o dată la 30 min (ca fișa); vechi ⇒ o notă doar în Radar, o dată pe rezumat
  try {
    await Busola.incarca(fetch, acum);
    const n = notaVeche({ Busola, rez: Busola.rezumat(), acum, anuntat: meta().busolaVeche });
    if (n && (await trimiteAlerta(n, null, n.cheie))) meta().busolaVeche = n.la;
  } catch (e) { jurnal("busola", e.message); }
  for (const b of boti) {
    if (!b || !b.id) continue;
    try {
      await trimite("/api/istoric-bot?action=adauga", { bot: b.id, intrare: { t: acum, perechi: b.ordinePerechi, pretPerp: b.pretCurent,
        profitNet: b.profitNet, comisioane: b.comisioane, gridProfitBrut: b.gridProfitBrut, investit: b.investit,
        profitTotal: b.profitTotal, distantaLichidarePct: b.distantaLichidarePct, gridJos: b.gridJos, gridSus: b.gridSus } });   /* v101.208: marginile de acum - proba marginii judecă trecerea față de gridul din clipa ei */
    } catch (e) { jurnal("istoric", b.id, e.status || "", e.message); }
    if (b.activ === false && !(stareAlerte[b.id] && stareAlerte[b.id].activ && stareAlerte[b.id].activ.nivel === "ok")) continue;
    const ctx = Object.assign({}, await directiaBotului(b));
    // v101.40: istoricul distantei pana la lichidare (3 h, un punct la ~5 min), ca semaforul sa stie daca pretul se apropie sau se indeparteaza.
    // Revizia 01.10: inaintea citirii planului (o eroare acolo nu lasa gauri) si null-sigur (Number(null) = 0 dadea „era 0.0%”)
    { const st0 = stareAlerte[b.id] || (stareAlerte[b.id] = {}), dl = typeof b.distantaLichidarePct === "number" && Number.isFinite(b.distantaLichidarePct) ? b.distantaLichidarePct : null;
      const ist = (st0._distIst || []).filter((e) => acum - e.t < 3 * 3600000), u = ist[ist.length - 1];
      st0._distIst = dl !== null && (!u || acum - u.t >= 4.5 * 60000) ? ist.concat([{ t: acum, distantaLichidarePct: dl }]) : ist; }
    // v81: planul lui pentru bot (tinut pe server) + de cand e pretul in afara gridului
    try {
      const pl = await cere("/api/istoric-bot?action=plan&bot=" + encodeURIComponent(b.id));
      const st = stareAlerte[b.id] || (stareAlerte[b.id] = {});
      const p = Number(b.pretCurent), afara = Number.isFinite(p) && p > 0 && b.gridJos != null && b.gridSus != null && (p < Number(b.gridJos) || p > Number(b.gridSus));
      /* v101.208 (el, 21.11: a mutat gridul botului pornit): gridul fiecărui bot e ținut minte; la mutare, o alertă cu ce a schimbat ea (o dată) */
      const gA = Number(b.gridJos) + "|" + Number(b.gridSus);
      if (Number(b.gridJos) > 0 && Number(b.gridSus) > Number(b.gridJos)) {
        if (st._grid && st._grid !== gA) { try { const mg = gridMutatDinBot(b, st._grid); if (mg) await trimiteAlerta(mg, b.id, "grid-mutat-" + gA.replace(/[^0-9.]+/g, "-")); }   /* cheia poartă gridul nou: a doua mutare din aceeași zi nu e „repetare” */ catch (e) { jurnal("grid mutat", e.message); } }
        st._grid = gA;
      }
      st._afaraDe = afara ? (st._afaraDe || acum) : null; st._afaraVazut = acum;   /* v101.153: ultima citire - evaluarea nu socotește ore „afară” peste o oprire a colectorului */
      if (pl && pl.plan && !pl.plan.proba) {   // v88: nu si planul unei probe
        ctx.plan = TabloExtra.planStare(b, pl.plan, { afaraDe: st._afaraDe, ampZi: ctx.ampZi, minusAtins: !!st._minusAtins }, acum);
        st._minusAtins = ctx.plan.atins.indexOf("minus") >= 0;   // v100.39: histerezis - atins ramane atins pana revine peste 80% din prag
      }
      // v97.6: botul nou fara plan -> o data pe Discord, cu propunerea (dupa planul lui cel mai nou), la 10 min dupa pornire
      if (pl && !pl.plan && !st._faraPlan && Number(b.pornitLa) > 0 && acum - Number(b.pornitLa) > 10 * 60000) {
        let ult = null;
        try { const u = await cere("/api/istoric-bot?action=ultimulPlan"); if (u && u.plan) { ult = { plus: u.plan.plus, minus: u.plan.minus, afaraOre: u.plan.afaraOre };
          try { const fb = await cere("/api/bot-orders?status=finished&limit=30"), fa = await cereBotiPorniti().catch(() => null); const x = (fb && fb.bots || []).concat(fa && fa.bots || []).find((y) => String(y.id) === String(u.bot)); if (x) { ult.investit = Number(x.investit) || null; ult.nume = String(x.baza || "").replace(/\.PERP$/, ""); } } catch {} } } catch {}
        const pragCfg = await pragDinConfig(), pp = TabloExtra.propunePlan(ult, b.investit, pragCfg), nume = String(b.baza || "botul").replace(/\.PERP$/, "");
        const m = MesajeColector.faraPlan(nume, pp);
        if (await trimiteAlerta(m, b.id, m.cheie)) st._faraPlan = true;
      }
      // v101.70 (05.10, el: „să nu se mai întâmple situația de azi”, TAKE −18% la 5×): botul NOU cu gridul prea larg pentru levier - o dată, în
      // primele 6 h, cu planul lui sau, fără plan, cu cel obișnuit (TabloExtra.propunePlan). Azi alerta „grid-plan” a venit după 3 ore (cere planul scris).
      if (pl && !st._gridLarg && acum - Number(b.pornitLa) < 6 * 3600000) {
        const pragCfg = await pragDinConfig(), planMinus = pl.plan && !pl.plan.proba && Number(pl.plan.minus) > 0 ? Number(pl.plan.minus) : (TabloExtra.propunePlan(null, b.investit, pragCfg) || {}).minus;
        const gv = TabloExtra.gridVsPlan(b, planMinus);
        if (gv && !gv.preaLarg) st._gridLarg = "ok";   // revizia 05.10: fără date (gv null) se reîncearcă, nu se declară „ok” pentru totdeauna
        else { const m = MesajeColector.gridPreaLarg(String(b.baza || "botul").replace(/\.PERP$/, ""), gv); if (await trimiteAlerta(m, b.id, m.cheie)) st._gridLarg = "trimis"; }
      }
      // v101.73 (I-538): botul nou, o dată în primele 6 h - seamănă cu ÎNGUST / LARG din fișa de DINAINTE de pornire? (ferestrele de pe server)
      if (!st._fereastra && acum - Number(b.pornitLa) < 6 * 3600000) {
        const fb = GridPlan.fereastraBotului(b, await ferestreServer());
        // revizia 05.10: fără ofertă (încă - lista de pe server e ținută 5 min) nu se marchează nimic: se reîncearcă în cele 6 h
        if (fb) { const m = MesajeColector.pornitCa(String(b.baza || "botul").replace(/\.PERP$/, ""), fb); if (await trimiteAlerta(m, b.id, m.cheie)) st._fereastra = { k: fb.k, oreTipic: fb.oreTipic || null }; }
      }
      // v101.73 (I-540): ceasul ferestrei LARG - o notă, o dată, când stă de peste 2× durata tipică din proba ferestrei
      if (st._fereastra && st._fereastra.k === "larg" && st._fereastra.oreTipic > 0 && !st._ceasLarg && acum - Number(b.pornitLa) > 2 * st._fereastra.oreTipic * 3600000) {
        const m = MesajeColector.ceasLarg(String(b.baza || "botul").replace(/\.PERP$/, ""), (acum - Number(b.pornitLa)) / 3600000, st._fereastra.oreTipic);
        if (await trimiteAlerta(m, b.id, m.cheie)) st._ceasLarg = true;
      }
      // v101.78 (I-563): botul stă de 24 h și e pe minus - o dată, cu cifrele lui (din boții tăi care au ajuns la 24 h; raportul de noapte)
      // revizia: fără ora pornirii nimic (M3); minusul contează de la 0,5% din investiție (M4)
      if (!st._minus24 && Number(b.pornitLa) > 0 && acum - Number(b.pornitLa) >= 24 * 3600000 && Number(b.profitTotal) < -0.005 * (Number(b.investit) > 0 ? Number(b.investit) : 0)) {
        const rp = await riscRaport(), ore = (acum - Number(b.pornitLa)) / 3600000;
        if (rp || !riscMemo.eroare || ore >= 26) {
          const pr = rp && rp.boti ? RiscLuna.pragulAtins(rp.boti.supravietuire, ore) : null, t = rp && rp.boti ? RiscLuna.textBot(rp.boti.supravietuire, ore) : null;
          const m = MesajeColector.minus24h(String(b.baza || "botul").replace(/\.PERP$/, ""), ore, Number(b.profitTotal), t, pr);
          if (await trimiteAlerta(m, b.id, m.cheie)) st._minus24 = true;
        }
      }
      // v101.210 (Radar v100.377; el, 22.11: „idei care chiar să conteze”): botul a trecut de 4 ore și e pe minus - o dată pe bot, cu plata boților
      // lui ajunși la vârsta asta (raportul de noapte); de la o zi vorbește alerta de mai sus. Minusul contează de la 0,5% din investiție, ca acolo.
      if (!st._minus4 && Number(b.pornitLa) > 0 && acum - Number(b.pornitLa) >= 4 * 3600000 && acum - Number(b.pornitLa) < 24 * 3600000 && Number(b.profitTotal) < -0.005 * (Number(b.investit) > 0 ? Number(b.investit) : 0) && Number(b.investit) > 0 /* auditul 22.11: fără investiția citită pragul ar fi 0 */) {
        const rp4 = await riscRaport(), ore4 = (acum - Number(b.pornitLa)) / 3600000;
        const t4 = rp4 && rp4.boti && rp4.boti.plata && RiscLuna.textPlataScurt ? RiscLuna.textPlataScurt(rp4.boti.plata, ore4) : null;
        const pc4 = t4 && RiscLuna.plataCreste ? RiscLuna.plataCreste(rp4.boti.plata) : null;
        const m4 = MesajeColector.minus4h(String(b.baza || "botul").replace(/\.PERP$/, ""), ore4, Number(b.profitTotal), t4, !!(pc4 && pc4.creste && pc4.peLoc));
        if (await trimiteAlerta(m4, b.id, m4.cheie)) st._minus4 = true;
      }
      // v101.210 (Radar v100.377; el 22.11, „fa idei”): stopul pus chiar pe marginea contra botului (la cel mult 0,2% de ea, prețul încă în grid) -
      // un mesaj cât stă acolo; mutat de pe margine și pus iar = mesaj nou. Cu dovada scurtă din boții lui închiși (arhiva, citită doar atunci).
      try {
        const dS = String(b.directie || "").toLowerCase(), parteS = dS === "long" ? "jos" : dS === "short" ? "sus" : null, nivS = parteS === "jos" ? Number(b.gridJos) : parteS === "sus" ? Number(b.gridSus) : null, pS = Number(b.pretCurent);
        const stS = parteS && b.opritorPierdereActiv ? Number(TabloExtra.pretStopLive(b)) : null, inGridS = nivS > 0 && pS > 0 && (parteS === "jos" ? pS > nivS : pS < nivS);
        if (stS > 0 && inGridS && CapMargine.stopPeMargine(stS, nivS)) {
          if (!st._stopMg) {
            let dvS = ""; try { dvS = CapMargine.textDovadaStopMargineScurt(CapMargine.dinBoti(await botiInchisiToti())); } catch (e) { dvS = ""; }
            const laS = TabloExtra.totalCuGridLa(b, nivS), mS = MesajeColector.stopPeMargine(String(b.baza || "botul").replace(/\.PERP$/, ""), parteS, pretAlerta(stS), Number.isFinite(laS) ? laS : null, dvS);
            if (await trimiteAlerta(mS, b.id, mS.cheie)) st._stopMg = true;
          }
        } else if (st._stopMg && (!(stS > 0) || (nivS > 0 && Math.abs(stS - nivS) / nivS > 2 * CapMargine.PRAG_STOP_FARA_PAS))) st._stopMg = false;   /* auditul 22.11: rearmată doar când stopul chiar pleacă de pe margine (sau e scos) - nu când prețul iese din grid ori stopul în procente alunecă puțin */
      } catch (e) { jurnal("alerta stop pe margine", e.message); }
      // v101.39 (I-481): ceasul gridului ingust - botul pornit cu setarile variantei ingusta: un singur mesaj cand trece durata probata.
      // Potrivirea se tine minte (KV-ul ingust se rescrie la 6 h si poate sa nu mai propuna)
      try {
        // revizia 01.10: botii porniti de peste 18 h nu se mai pot potrivi - nu se mai cere nimic pentru ei; potrivirea se publica pentru banda Tabloului
        if (!st._ceas && acum - Number(b.pornitLa) < 18 * 3600000) { const gi = await ingustPentruBot(b); const p = gi ? GridProba.potrivireIngust({ jos: Number(b.gridJos), sus: Number(b.gridSus), directie: b.directie, pornitLa: Number(b.pornitLa) }, gi) : null; if (p) { st._ceas = p; scrieStare(); try { await trimite("/api/istoric-bot?action=ingustCeas", { bot: b.id, ceas: p }); } catch (e) { jurnal("ceas ingust publicat", e.message); } } }
        if (st._ceas && !st._ceasTrimis && acum >= st._ceas.inchideLa) {
          const nume = String(b.baza || "botul").replace(/\.PERP$/, "");
          const dc = new Date(st._ceas.inchideLa), hm = String(dc.getHours()).padStart(2, "0") + ":" + String(dc.getMinutes()).padStart(2, "0"), tarziu = acum - st._ceas.inchideLa > 30 * 60000;
          if (await trimiteAlerta(MesajeColector.ceasIngust(nume, st._ceas.ore, hm, tarziu), b.id, "ingust-ceas")) { st._ceasTrimis = true; scrieStare(); }
        }
      } catch (e) { jurnal("ceas ingust", b.id, e.message); }
    } catch (e) { jurnal("plan", b.id, e.message); }
    // v82: semnalele (o data la ~5 min, cand vin lumanari noi) - notate si judecate dupa 24 h
    try { const sm = await semnaleBot(b, ctx, acum); if (sm) ctx.semnale = sm; } catch (e) { jurnal("semnale", b.id, e.message); }
    // v91.11: "Mediul botului" (miscarea, funding-ul, BTC) si pragul "iese pe zero"
    try {
      const cost = TabloExtra.grileVsCosturi(b, acum);
      ctx.mediu = IndicatoriBot.mediu({ regim: ctx.regim || null, funding: ctx.funding || null, fundingZi: cost && cost.fundingZi, btc: ctx.btc || null }, b.directie);
      mediuPe[b.id] = { b, mediu: ctx.mediu, la: acum };
      const z = TabloExtra.dacaInchizi(b); if (z && z.pretZero > 0) ctx.pretZero = z.pretZero;
    } catch (e) { jurnal("mediu", b.id, e.message); }
    const inainte = stareAlerte[b.id] || {};
    // v101.173 (Radar v100.330, el 12.11: „fa tot acum”): „botul a ajuns pe zero” doar după o pierdere adevărată - totalul a fost cel puțin
    // 1% din investiție pe minus de la ultima alertă (HYPE: plecase cu −0,10 USDT, adică doar comisioanele)
    { const tot0 = typeof b.profitTotal === "number" && isFinite(b.profitTotal) ? b.profitTotal : null, inv0 = Number(b.investit);
      if (tot0 !== null && inv0 > 0 && tot0 <= -0.01 * inv0) inainte._subZero = true; }
    ctx.subZero = inainte._subZero === true;
    const inaintePz = inainte["p-zero"] && inainte["p-zero"].nivel;   // revizia Opus (🔵3): starea alertei de zero dinainte de tura asta
    ctx.taci = socotealaTaci;   // v100.43 (I-466): sfaturile care nu bat hazardul raman doar in Radar
    const r = Alerte.evalueaza(b, ctx, inainte, acum);
    if (lichIntai.has(String(b.id))) S.faraCheileIntai(r, inainte);   // v100.272: lichidarea judecată (și trimisă) la începutul turei
    stareAlerte[b.id] = r.stare;
    // v101.173: alerta s-a ÎNCHEIAT (atentie ⇒ ok) ⇒ următoarea cere o nouă pierdere de 1%. Revizia Opus (🔵3): nu la pornirea ei - dacă
    // trimiterea pică, starea veche se repune și _subZero trebuie să rămână, ca reîncercarea să aibă loc
    if (inaintePz === "atentie" && r.stare["p-zero"] && r.stare["p-zero"].nivel === "ok") delete stareAlerte[b.id]._subZero;
    // v91.11 (4): grila atinsa / pereche incheiata - contorii se muta abia dupa ce mesajul a plecat
    try {
      const g = Alerte.grila(b, stareAlerte[b.id]._grila || null);
      let plecat = true;
      for (const msg of g.mesaje) {
        // v100.40 (audit 30.09: 185 de mesaje pe 28.09, alerta critica se ineca printre „pereche încheiată”; cu gridul des vin zeci pe
        // zi): fiecare pereche ramane in Radar, pe Discord pleaca un REZUMAT pe ora (perechiOra), nu un mesaj pe pereche
        if (msg.perechi > 0 && CANAL === "discord") { const po = meta().perechiOra || (meta().perechiOra = {}), x = po[b.id] || (po[b.id] = { de: Date.now(), n: 0, usdt: 0, nume: String(b.baza || "").replace(/\.PERP$/, "") }); x.n += msg.perechi; x.usdt += msg.usdt || 0; msg.doarRadar = true; }
        if (!(await trimiteAlerta(msg, b.id, msg.cheie))) plecat = false;
      }
      if (plecat) stareAlerte[b.id]._grila = g.contori;
    } catch (e) { jurnal("grila", b.id, e.message); }
    // v96.5 opritorul care urca: dupa tinta, o data pe treapta; treapta se tine minte abia dupa ce mesajul a plecat
    try {
      const pu = Alerte.podeaUrca(b, ctx.plan || null, ctx, stareAlerte[b.id]._podea || null);
      let plecat = true;
      for (const msg of pu.mesaje) if (!(await trimiteAlerta(msg, b.id, msg.cheie))) plecat = false;
      if (plecat) { if (pu.stare) stareAlerte[b.id]._podea = pu.stare; else delete stareAlerte[b.id]._podea; }
    } catch (e) { jurnal("podea", b.id, e.message); }
    // v101.59 (§2 „paza boților”): moneda botului trece în „mai agitată ca de obicei” pe 4h (Busola) ⇒ un mesaj, nerepetat până iese.
    // După `stareAlerte[b.id] = r.stare`: _busola se scrie pe starea nouă (evalueaza o copiază la tura următoare)
    const bilantInainte = {}; for (const k of ["_panda", "_busolaDir", "_busolaVoci", "_busolaBtc"]) bilantInainte[k] = stareAlerte[b.id] && stareAlerte[b.id][k];   // v101.108/109: bilanțul alertelor de direcție (episodul nou / martorul)
    try { await pazaPas({ Busola, rez: Busola.rezumat(), bot: b, st: stareAlerte[b.id], acum, pret: Alerte.pret, trimite: (m) => trimiteAlerta(m, b.id, m.cheie), Latime, latime: latimeUltima, monede: meta().busolaMonede || (meta().busolaMonede = {}),
      voci: { grafic: directii[b.id] && directii[b.id].dir4h || null, mc: ritm.mcBoti && ritm.mcBoti[String(b.id)] && ritm.mcBoti[String(b.id)].stare || null } }); } catch (e) { jurnal("paza busola", b.id, e.message); }   // v101.92 (I-578): + vocile
    try { bilantNoteaza(meta().pandaContra || (meta().pandaContra = []), { bot: b, inainte: bilantInainte, dupa: stareAlerte[b.id] || {}, acum }); } catch (e) { jurnal("panda bilant", b.id, e.message); }
    // o alerta care n-a plecat (ntfy picat, fara internet) nu se trece ca trimisa:
    // starea ei revine la cea de dinainte, ca tura urmatoare s-o reincerce
    for (const msg0 of r.mesaje) {
      let msg = msg0;
      // v101.226: cifrele se socotesc doar când mesajul de margine chiar pleacă, din barele de 1 h de pe disc (nicio cerere); orice necaz ⇒ mesajul de dinainte
      if (msg.cheie === "p-margine" && msg.nivel !== "info") {
        try { msg = cuSansa(msg, sansaLaMargine(b, GridCalcul.bare(JSON.parse(fs.readFileSync(fisOre(TabloBot.simboluri(b.baza, b.quote, b.simbolPionex).pionex), "utf8"))), Probabilitati, Date.now())); } catch (e) { jurnal("sansa margine", b.id, e.message); }
      }
      if (await trimiteAlerta(msg, b.id, msg.cheie)) continue;
      if (inainte[msg.cheie]) stareAlerte[b.id][msg.cheie] = inainte[msg.cheie]; else delete stareAlerte[b.id][msg.cheie];
    }
  }
  // v101.60 (I-513): starea Busolei pe fiecare bot (cu „de când”) la server, ca Tabloul să scrie „de N h”
  try { pandaJudeca(meta().pandaContra || (meta().pandaContra = []), boti, acum); } catch (e) { jurnal("panda judeca", e.message); }   // v101.108: la 72 h, pe profitul ultim văzut
  try { await trimite("/api/istoric-bot?action=paza", pentruServer(boti, stareAlerte, acum)); } catch (e) { jurnal("paza server", e.message); }
  // v101.60 (I-515 + I-498): fișierul local pentru Busola - boții deschiși + închișii din 90 de zile, scris atomic la fiecare tură
  try { await scriePentruBusola(boti, acum); } catch (e) { jurnal("pentru-busola", e.message); }
  try { await turaPreturi(acum); } catch (e) { jurnal("preturi", e.message); }
  try { await turaMediu(acum); } catch (e) { jurnal("raport 3h", e.message); }
  try { await turaRaport(acum); } catch (e) { jurnal("raport", e.message); }
  try { scrieStare(); } catch {}
  try { await trimite("/api/istoric-bot?action=config", Object.assign({ colectorLa: acum, canal: CANAL === "ntfy" ? "ntfy" : CANAL === "discord" ? "discord" : "radar" }, NTFY.topic ? { ntfyTopic: NTFY.topic } : {})); } catch (e) { jurnal("config", e.message); }
  return true;   // v100.267 (auditul 29.10): boții citiți și tura terminată ⇒ bucla mișcă turaGataLa
}

// v79 F3: o data pe ora, "pe care monede pornesc grid acum?" pe top 100 PERP dupa volum,
// cu lumanari de 4h (o cerere pe moneda, cu pauza - serverul are si el poarta de ritm).
// Rezultatul merge in KV (istoric-bot?action=clasament); fereastra Grid il arata.
const CLASAMENT_MS = Number(process.env.COLECTOR_CLASAMENT_MS) || 3600000, CLASAMENT_TOP = 100;
// v101.142 (F7, 29.10, el: „fa ideile”): proba futures pe date noi - o dată pe ORA DIN CEAS (un rând pe monedă pe oră), 20 de monede + boții
const FUTURES_PROBA_MS = 3600000, FUTURES_PROBA_REIA_MS = 10 * 60000;   /* v100.272: după un eșec, următoarea încercare abia peste 10 min */
// `ritm` e un let declarat MAI JOS ⇒ citit la prima tură, nu la pornire (TDZ - capcana „let de modul citit la pornire”)
// v100.272 (ideile auditului 29.10, felia 5): o excepție (de ex. fișierul jurnalului ținut deschis la rename) nu nota nimic ⇒ tura se relua la
// FIECARE minut, cu ~21 de cereri; acum ora încercării picate se ține minte (futuresProbaReiaLa) și se reia abia peste 10 min, în aceeași oră
let futuresProbaOra = null, futuresProbaInLucru = false, futuresProbaReiaLa = 0;
async function turaFuturesProbaColector() {
  const oraAcum = Math.floor(Date.now() / FUTURES_PROBA_MS);
  if (futuresProbaOra === null) futuresProbaOra = Math.floor((Number(ritm.futuresProba) || 0) / FUTURES_PROBA_MS);
  if (futuresProbaInLucru || oraAcum === futuresProbaOra || Date.now() < futuresProbaReiaLa) return;
  futuresProbaInLucru = true;
  try {
    const r = await turaFuturesProba({ F: FuturesCitire, cere, trimite, jurnal, fisier: path.join(DATA, "futures-jurnal.jsonl"), acum: Date.now(), univers: FuturesCitire.univers(ultimiiBoti || []) });
    futuresProbaOra = oraAcum; tineRitm("futuresProba", Date.now());
    jurnal("futures proba", cate(r.randuri, "rând nou", "rânduri noi") + ", " + cate(r.total, "rând", "rânduri") + " în jurnal");
  } catch (e) { futuresProbaReiaLa = Date.now() + FUTURES_PROBA_REIA_MS; jurnal("futures proba ESEC", e.message, "- reiau peste 10 min"); }
  futuresProbaInLucru = false;
}
// v100.40 (audit 30.09): ritmurile turelor scumpe (clasament, laborator) tinute minte peste reporniri - pe 30.09 laboratorul
// „o dată pe zi” a rulat de 5 ori (13 reporniri, ~44 de minute de cereri Pionex)
const RITM_FIS = path.join(DATA, "ritmuri.json");
let ritm = {}; try { ritm = JSON.parse(fs.readFileSync(RITM_FIS, "utf8")) || {}; } catch { ritm = {}; }
function tineRitm(k, v) { ritm[k] = v; try { scrieAtomic(RITM_FIS, ritm); } catch {} }
let clasamentLa = Number(ritm.clasament) || 0, clasamentInLucru = false;
async function turaClasament() {
  if (clasamentInLucru || Date.now() - clasamentLa < CLASAMENT_MS) return;
  clasamentInLucru = true;
  try {
    const r = await turaClasamentModul({ cere, trimite, jurnal, pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)), GridCalcul, GridClasament, Reveniri, GridSim, top: CLASAMENT_TOP, simboluriPerp: simboluriPerpLista,   /* v101.182: GridSim ⇒ funding-ul pe 7 zile */
      klines4h: (sim, pret) => klines4h(sim, pret) });   // v101.166 (I-838): de pe disc, doar coada (o cerere pe monedă la o fereastră nouă de 4 h)
    clasamentLa = r.urcat ? Date.now() : Date.now() - CLASAMENT_MS + 10 * 60000;   // neurcat -> reincearca in 10 min
    if (r.urcat) tineRitm("clasament", clasamentLa);
    await stareClasamentPas(r.urcat ? { ok: true } : { ok: false, motiv: r.motiv });
  } catch (e) { jurnal("clasament ESEC", e.message); clasamentLa = Date.now() - CLASAMENT_MS + 10 * 60000; await stareClasamentPas({ ok: false, motiv: e.message }); }
  clasamentInLucru = false;
}
// v101.150 (ideile 1–2 după v100.275): starea turelor ținută peste reporniri (ritmuri.json), urcată pe server pentru Piața azi;
// după 3 ture picate la rând o alertă, la revenire „a revenit”. Nu oprește tura: orice eroare de aici doar se notează.
async function stareClasamentPas(ev) {
  try {
    const p = pasClasament(ritm.clasamentStare, ev, Date.now());
    tineRitm("clasamentStare", p.st);
    try { await trimite("/api/istoric-bot?action=clasamentStare", { stare: stareDeUrcat(p.st) }); } catch (e) { jurnal("clasament stare", e.message); }
    if (p.mesaj) await anuntaMesaj(p.mesaj);
  } catch (e) { jurnal("clasament stare ESEC", e.message); }
}

if (CANAL === "discord" && !/^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\//.test(DISCORD_WEBHOOK)) jurnal("ATENTIE: ALERTE_CANAL=discord dar DISCORD_WEBHOOK lipseste/gresit in .dev.vars - alertele raman doar in Radar");
// v79.5: laboratorul de grid, o data pe zi (prima data la 30 de minute dupa pornire), niciodata
// peste clasament. ~20 monede x 6 pagini x 1,6 s ~ 4 minute; v101.11: 12 pagini (doua luni) ~ 7 minute.
const LABORATOR_MS = 24 * 3600000;
// v101.199 (Radar v100.362, auditul Carnetului 🔴 3): „24 h după sfârșitul turei trecute” aluneca ~10–12 min pe zi (azi 05:32, peste trei
// săptămâni ziua, pe VPS) ⇒ acum o fereastră FIXĂ: 05:00–09:00 ora României, o dată pe zi (≥ 20 h de la tura trecută); peste 30 h fără tură
// (VPS oprit noaptea) ⇒ oricând. Prima tură după pornire rămâne la cel puțin 30 de minute (ca înainte).
const LAB_DE_LA = 5, LAB_PANA = 9, LAB_PORNIT = Date.now();
let laboratorLa = Number(ritm.laborator) || 0, laboratorInLucru = false;
function oraRoLab(t) { return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Bucharest", hour: "2-digit", hourCycle: "h23" }).format(new Date(t))); }
function laboratorDatorat(acum) { if (acum - LAB_PORNIT < 30 * 60000) return false; const h = oraRoLab(acum), d = acum - laboratorLa; return d >= 30 * 3600000 || (d >= 20 * 3600000 && h >= LAB_DE_LA && h < LAB_PANA); }
// după un eșec: următoarea încercare peste o oră (laboratorDatorat cere ≥ 20 h de la laboratorLa ⇒ îl punem la acum − 19 h)
function laboratorAmana() { laboratorLa = Date.now() - 19 * 3600000; }
async function turaLaborator() {
  if (process.env.COLECTOR_FARA_LABORATOR || laboratorInLucru || clasamentInLucru || !laboratorDatorat(Date.now())) return;
  laboratorInLucru = true;
  try {
    const cerePionex = (tip, simbol, end) => cere(tip === "tickers" ? "/api/market?type=pionex_tickers&market=PERP" : "/api/market?type=pionex_klines&symbol=" + encodeURIComponent(simbol) + "&interval=15M&limit=500" + (end ? "&endTime=" + end : ""));
    const pp = await planulPentruProbe();   // v101.9: „gridul dupa planul tau” pe monedele laboratorului
    // v101.10: si monedele botilor care ruleaza (tickerul real Pionex), chiar daca nu sunt in top - randul „botul tău”
    let extra = [];
    try { const act = await cereBotiPorniti(); extra = [...new Set((act && act.bots || []).filter((b) => b && b.activ !== false && b.simbolPionex).map((b) => String(b.simbolPionex)))]; } catch (e) { jurnal("laborator botii care ruleaza", e.message); }
    // v101.80 (I-561): ofertele carnetului - ale laboratorului (pe disc) + ale fișei lui (KV ferestre); cele nejudecate se judecă în tură
    let carnetOf = []; try { carnetOf = JSON.parse(fs.readFileSync(CARNET_FIS, "utf8")); if (!Array.isArray(carnetOf)) carnetOf = []; } catch { carnetOf = []; }
    try { const fv = await cere("/api/istoric-bot?action=ferestre"); carnetOf = Carnet.uneste(carnetOf, (fv && Array.isArray(fv.ferestre) ? fv.ferestre : []).map(Carnet.dinFisa).filter(Boolean), Date.now()); } catch (e) { jurnal("carnet: ofertele fișei", e.message); }
    const r = await turaLaboratorModul({ Carnet, carnetDeJudecat: carnetOf.filter((o) => !o.r), cere: cerePionex, jurnal, pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)), GridCalcul, GridLaborator, GridClasament, top: 20, H: 2, pagini: 12, zile: 60, GridPlan, plan: pp.plan, suma: pp.suma, levier: pp.levier, notaPlan: pp.nota, miscareZi: TabloExtra.miscareZi, extraSimboluri: extra });
    // v101.199 (Radar v100.362, auditul Carnetului 🔴 2): carnetul se urcă DOAR dintr-o tură întreagă (≥ 10 monede, ca laboratorul) - o tură
    // parțială (Pionex lent: 5 monede) înlocuia raportul bun pe 21, iar reîncercarea de peste o oră adăuga ofertele laboratorului a doua oară
    if (r.carnet && !(r.monede >= 10)) { jurnal("carnet: tură parțială (" + cate(r.monede, "monedă", "monede") + ") - păstrez carnetul de ieri"); delete r.carnet; }
    if (r.carnet) {
      try {
        const toate = Carnet.uneste(carnetOf, r.carnet.oferteNoi, Date.now()); scrieAtomic(CARNET_FIS, toate);
        const rap = Carnet.raport({ cazuri: r.carnet.cazuri, oferte: toate, acum: Date.now(), ms: r.carnet.ms, fara: r.carnet.fara });
        if (r.carnet.erori) jurnal("carnet: fișa a căzut de", cate(r.carnet.erori, "dată", "ori"), "în re-joc (pornirile acelea lipsesc)");
        await trimite("/api/istoric-bot?action=carnet", { carnet: rap });
        jurnal("carnet:", cate(rap.rejoc.n, "caz", "cazuri"), "pe", cate(rap.rejoc.monede, "monedă", "monede"), "în", Math.round(r.carnet.ms / 1000) + " s ·", cate(rap.inainte.judecate, "ofertă judecată", "oferte judecate"), "din", rap.inainte.oferte, "· alegerea:", rap.rejoc.intrebari.alegere && rap.rejoc.intrebari.alegere.stare);
      } catch (e) { jurnal("carnet ESEC", e.message); }
      delete r.carnet;   // laboratorul pleacă pe server fără cazuri
    }
    if (r.monede >= 10) {
      // v101.187 (Radar v100.349, auditul Grid): verdictul laboratorului se îngheață o dată pe bloc de 60 de zile (registrul de pe disc)
      try { r.blocuri = GridLaborator.ingheata(registruVf.citeste("labBlocuri"), r.intrebari, Date.now()); registruVf.scrie("labBlocuri", r.blocuri); } catch (e) { jurnal("laborator blocuri", e.message); }
      await trimite("/api/istoric-bot?action=laborator", r); laboratorLa = Date.now(); tineRitm("laborator", laboratorLa);
    }
    else { jurnal("laborator NEURCAT: doar", cate(r.monede, "monedă", "monede")); laboratorAmana(); }
  } catch (e) { jurnal("laborator ESEC", e.message); laboratorAmana(); }
  laboratorInLucru = false;
}

// v101.39 (I-481): rezultatul gridului ingust pe moneda unui bot, o data la 10 min pe moneda
const ingustBoti = {};
async function ingustPentruBot(b) {
  const s = TabloBot.simboluri(b.baza, b.quote, b.simbolPionex).pionex; if (!s) return null;
  const c = ingustBoti[s]; if (c && Date.now() - c.la < 10 * 60000) return c.v;
  let v = null; try { const d = await cere("/api/istoric-bot?action=ingust&simbol=" + encodeURIComponent(s)); v = d && d.ingust || null; } catch { v = c ? c.v : null; }
  ingustBoti[s] = { la: Date.now(), v }; return v;
}
// v101.38 (el, 01.10): gridul ingust pe <= 5 monede sugerate, cu 60 de zile de 15M - la 6 h, niciodata peste clasament/laborator
const INGUST_MS = 6 * 3600000;
let ingustLa = Number(ritm.ingust) || 0, ingustInLucru = false;
async function turaIngust() {
  if (process.env.COLECTOR_FARA_INGUST || ingustInLucru || clasamentInLucru || laboratorInLucru || Date.now() - ingustLa < INGUST_MS) return;
  ingustInLucru = true;
  try {
    const cl = await cere("/api/istoric-bot?action=clasament");
    // revizia 01.10 (C1): la o eroare de citire, null - tura nu scrie peste istoric
    let urm = null; try { const u = await cere("/api/istoric-bot?action=ingustUrmarire"); urm = u && Array.isArray(u.lista) ? u.lista : null; } catch (e) { jurnal("ingust urmarire", e.message); }   // v101.39 (I-480)
    // revizia 01.10: 0 monede (server oprit, fara clasament) = esec -> reincearca in 30 min, nu peste 6 h
    const r = await turaIngustModul({ urmarire: urm, clasament: cl && cl.clasament, Idei, GridProba, GridCalcul, jurnal, pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)),
      cere: (simbol, end) => cere("/api/market?type=pionex_klines&symbol=" + encodeURIComponent(simbol) + "&interval=15M&limit=500" + (end ? "&endTime=" + end : "")), trimite });
    if (!r || !r.monede) throw new Error("nicio monedă sugerată calculată");
    ingustLa = Date.now(); tineRitm("ingust", ingustLa);
  } catch (e) { jurnal("ingust ESEC", e.message); ingustLa = Date.now() - INGUST_MS + 30 * 60000; }
  ingustInLucru = false;
}

// v101.9: planul lui cel mai nou, cu suma si levierul botului de care tine, pentru proba „gridul dupa planul tau” din laborator;
// fara el, propunerea (+3% / −15%) pe 100 USDT la 5x
async function planulPentruProbe() {
  let ult = null, levier = null;
  try {
    const u = await cere("/api/istoric-bot?action=ultimulPlan");
    if (u && u.plan && u.plan.plus > 0 && u.plan.minus > 0) {
      ult = { plus: u.plan.plus, minus: u.plan.minus };
      try { const fb = await cere("/api/bot-orders?status=finished&limit=30"), fa = await cereBotiPorniti().catch(() => null); const x = (fb && fb.bots || []).concat(fa && fa.bots || []).find((y) => String(y.id) === String(u.bot)); if (x) { ult.investit = Number(x.investit) || null; ult.nume = String(x.baza || "").replace(/\.PERP$/, ""); levier = Number(x.levier) || null; } } catch {}
    }
  } catch (e) { jurnal("plan pentru laborator", e.message); }
  const suma = ult && ult.investit > 0 ? ult.investit : 100, p = TabloExtra.propunePlan(ult, suma);
  return { plan: { plus: p.plus, minus: p.minus }, suma, levier: levier || 5, nota: p.nota };
}

// v100.25 (30.09, el: „FA IDEILE”): arhiva botilor inchisi - Pionex da istoria pe pagini de cate 10; prima tura o strange
// pe toata (~226 de pagini, cu 2 s intre ele), apoi o data la 10 minute doar botii noi (scripts/lib/tura-arhiva-boti.mjs)
const ARHIVA_MS = 10 * 60000;
let arhivaLa = Date.now() - ARHIVA_MS + 60000, arhivaInLucru = false;
async function turaArhivaBoti() {
  if (arhivaInLucru || Date.now() - arhivaLa < ARHIVA_MS) return;
  arhivaInLucru = true;
  try {
    const r = await strangeBoti({ cere, trimite });
    arhivaLa = Date.now();
    if (r.noi || r.pagini > 1) jurnal("arhiva boti inchisi:", cate(r.noi, "bot nou", "boți noi") + ",", r.total, "in total,", cate(r.pagini, "pagină", "pagini") + ",", r.complet ? "completa" : "INCOMPLETA");
  } catch (e) { jurnal("arhiva boti inchisi", e.message); arhivaLa = Date.now() - ARHIVA_MS + 3 * 60000; }
  arhivaInLucru = false;
}

// v100.40 (audit 30.09, CRITIC): Pionex da istoria botilor pe PAGINI de 10 si ignora limit -> raportul de duminica si „Dacă ascultai”
// vedeau doar ultimii 10 boti (27.09: raportul a zis „10 boti, −18,39 USDT”; saptamana reala: 26 boti, +24,51 brut / +8,48 net).
// Toti botii inchisi = arhiva de acasa (action=botiInchisi, toata istoria) + prima pagina Pionex (cei inchisi dupa ultima tura
// de arhiva), unificati pe strategyId.
// v100.173 (auditul Opus): lista poartă `complet` (arhiva de acasă a venit) — raportul, frâna și socoteala NU judecă doar pe ultimii 10 boți
// v100.259 (auditul 23.10, punctul 6): 3 ture o cereau în aceeași milisecundă ⇒ cererile identice în zbor legate (S.unaInZbor), fiecare cu copia ei
var botiInchisiToti = S.unaInZbor(botiInchisiTotiCorp);
async function botiInchisiTotiCorp() {
  const out = new Map(); let arhivaOk = false;
  try { const a = await cere("/api/istoric-bot?action=botiInchisi"); for (const x of (a && Array.isArray(a.boti) ? a.boti : [])) { const id = String(x && (x.strategyId || x.buOrderId) || ""); if (id) out.set(id, x); } /* revizia reparațiilor (22.11, N1 🔴): „arhiva a venit” = listă NEVIDĂ, cu data ei, citită din KV și întreagă. Ruta răspunde 200 cu lista goală când
       cheia nu se poate citi sau lipsește - cu lista scurtă de la Pionex trecută drept completă, verdictul unei probe se îngheța cu boți necitiți */
    if (a && a.citit !== false && Array.isArray(a.boti) && a.boti.length > 0 && Number(a.la) > 0 && a.complet !== false) arhivaOk = true;
    else jurnal("arhiva botilor: răspuns fără lista întreagă (boți: " + (a && Array.isArray(a.boti) ? a.boti.length : "?") + ", la: " + (a && a.la || "-") + ", complet: " + (a ? a.complet : "?") + ") - o socotesc nevenită"); } catch (e) { jurnal("arhiva botilor", e.message); }
  try { const d = await cere("/api/bot-orders?status=finished&limit=100"); for (const y of (d && Array.isArray(d.bots) ? d.bots : [])) { const x = y.brut || y, id = String(x && (x.strategyId || x.buOrderId) || y.id || ""); if (id && !out.has(id)) out.set(id, x); } } catch (e) { jurnal("botii inchisi (Pionex)", e.message); }
  const lista = [...out.values()]; lista.complet = arhivaOk;
  return lista;
}
// Radar v100.377 (auditul 22.11): cele trei probe pe drumuri (margine, pierdere, timp) cer același drum al aceluiași bot ÎNCHIS ⇒ o singură citire,
// ținută 20 de minute (drumul unui bot închis nu se mai schimbă). Se țin doar răspunsurile citite cu adevărat și cel mult 40 (un drum are mii de puncte).
const drumuriInchise = new Map();
/* revizia reparațiilor (22.11, N5): se ține CEREREA, nu răspunsul - cele trei ture pornesc în același tic și cereau același drum de trei ori
   (răspunsul intra în cache abia după ce sosea). O cerere picată sau un drum necitit ies din cache, ca tura următoare să încerce din nou. */
function cereDrumInchis(id) {
  const acum = Date.now(), v = drumuriInchise.get(id);
  if (v && acum - v.la < 20 * 60000) return v.p;
  for (const [k, x] of drumuriInchise) if (acum - x.la >= 20 * 60000) drumuriInchise.delete(k);
  if (drumuriInchise.size >= 40) drumuriInchise.clear();
  const intrare = { la: acum, p: null }, scoate = () => { if (drumuriInchise.get(id) === intrare) drumuriInchise.delete(id); };
  intrare.p = cere("/api/istoric-bot?action=drum&bot=" + encodeURIComponent(id)).then((r) => { if (!(r && r.citit !== false && Array.isArray(r.brut))) scoate(); return r; }, (e) => { scoate(); throw e; });
  drumuriInchise.set(id, intrare);
  return intrare.p;
}
// verdictul înghețat al unei probe, din KV: dacă starea de pe disc s-a pierdut, tura îl ia de aici în loc să înghețe a doua oară, pe alte date
/* revizia reparațiilor (22.11, N7): ruta spune `citit: false` când cheia n-a putut fi citită - „necitit” nu e „lipsă”: tura nu îngheață atunci */
async function inghetatDinKv(actiune) { const r = await cere("/api/istoric-bot?action=" + actiune), b = r && r[actiune]; if (!r || r.citit === false) throw new Error("verdictul din KV n-a putut fi citit"); return b && b.inghetat && b.inghetat.verdict ? b.inghetat : null; }
// v100.174 (revizia reparațiilor): pentru turele care ȚIN MINTE ce calculează (cazuri, rețea, profil, arhiva pe ore) — fără arhivă aruncă, tura reîncearcă
async function botiInchisiCompleti() {
  const l = await botiInchisiToti();
  if (!l.complet) throw new Error("arhiva botilor n-a venit (amanat, ca sa nu tin minte calcule pe ultimii 10)");
  return l;
}
// v101.60 (I-515 + I-498, specul colaborării 2 §5): ce trimite Radarul Busolei - fișier LOCAL scris atomic la fiecare tură (Busola îl
// citește oricând; peste 24 h îl socotește vechi). Închișii (arhiva + prima pagină Pionex) se reîmprospătează la 10 minute; o citire
// goală nu șterge lista de dinainte. Deschișii vin din tura curentă.
const PENTRU_BUSOLA_FIS = path.join(DATA, "pentru-busola.json");
let pbInchisi = { la: 0, lista: [] };
async function scriePentruBusola(boti, acum) {
  const de90 = acum - 90 * 86400000;
  if (acum - pbInchisi.la > 10 * 60000) {
    try {
      await simbolPerp("BTC");   // încălzește lista Pionex (LIGHTER -> LIT_USDT_PERP) pentru cheile închișilor
      // revizia: doar ultimele 90 de zile intră în JurnalTrade.din (altfel trecerea greșelilor, pătratică, mergea pe toată arhiva la 10 min);
      // o citire parțială (arhiva picată, doar pagina Pionex) se UNEȘTE cu lista de dinainte, nu o înlocuiește
      const l = JurnalTrade.din((await botiInchisiToti()).filter((x) => Number(x && x.closeTime) >= de90));
      const m = new Map(pbInchisi.lista.map((t) => [t.id, t])); for (const t of l) m.set(t.id, t);
      pbInchisi = { la: acum, lista: [...m.values()].filter((t) => t.inchis >= de90) };
    } catch (e) { jurnal("pentru-busola inchisi", e.message); pbInchisi.la = acum - 7 * 60000; }
  }
  const cheiaBusola = (s) => (simboluriPerp && simboluriPerp[String(s || "").toUpperCase()]) || s;
  const pr = inchisiProaspeti(pbStareInchisi, pentruBusola({ la: acum, versiune: VERSIUNE_COLECTOR, deschisi: boti, inchisi: pbInchisi.lista, acum, Busola, cheia: cheiaBusola, retea: Object.values(reteaUltim).flat(), alerte: stareAlerte && stareAlerte._colector && stareAlerte._colector.pandaContra }), acum);
  pbStareInchisi = pr.stare;   // revizia Busola 1.60.0 (🟡7): botul oprit apare ÎNCHIS pe loc, nu după 10 min
  const ob = pr.ob;
  scrieAtomic(PENTRU_BUSOLA_FIS, ob);
  // v101.121 (Busola I-636): și direct în Busola — fără să țină tura (nu se așteaptă); în jurnal doar când se schimbă starea
  let cheie = null, secret = null;
  try { cheie = cheiaBotilorBusola(process.env.BUSOLA_CHEIE_BOTI || fs.readFileSync(BUSOLA_CHEIE_FIS, "utf8")); } catch { cheie = null; }
  try { secret = secretScriereBusola(process.env.BUSOLA_SCRIERE_BOTI || fs.readFileSync(BUSOLA_SCRIERE_FIS, "utf8")); } catch { secret = null; }
  trimiteBusolei({ ob, acum, cheie, secret }).then((r) => {
    const st = r.ok ? "ok" : String(r.status || r.motiv);
    if (st !== pbBusolaStare) { jurnal("busola boti", r.ok ? "boții ajung direct în Busola" : "boții NU ajung direct în Busola (" + st + ") — rămâne urcarea de pe PC, la 2 min"); pbBusolaStare = st; }
  });
}
var BUSOLA_CHEIE_FIS = process.env.BUSOLA_CHEIE_BOTI_FIS || "C:/Users/Cimin/busola/cron/stare/boti-cheie.txt";
var BUSOLA_SCRIERE_FIS = process.env.BUSOLA_SCRIERE_BOTI_FIS || "C:/Users/Cimin/busola/cron/stare/boti-scriere.txt";
var pbStareInchisi = null;   // var: ca pbBusolaStare (citit din tură)
var pbBusolaStare = null;   // var: citit din tură, ca un `let` să nu dea TDZ dacă tura pornește înainte de rândul ăsta

// v100.40: tickerul Pionex al monedei unui bot (LIGHTER -> LIT_USDT_PERP, PUMPFUN -> PUMP_USDT_PERP), din lista de simboluri

let simboluriPerp = null, simboluriLa = 0;
// v101.181 (I-887): lista întreagă a simbolurilor PERP (cu precizia prețului), ținută 6 ore - pentru regula de formă a acțiunilor tokenizate
let simboluriLista = null, simboluriListaLa = 0;
async function simboluriPerpLista() {
  if (!simboluriLista || Date.now() - simboluriListaLa > 6 * 3600000) { const d = await cere("/api/market?type=pionex_symbols&market=PERP"), l = d && d.data && d.data.symbols; if (!Array.isArray(l) || !l.length) throw new Error("lista goală (Pionex a refuzat?)"); simboluriLista = l; simboluriListaLa = Date.now(); santinelaActiuni(l); }
  return simboluriLista;
}
/* v101.220 (I-996, 05.12.2026, el: „fa tot”): santinela pe contract. Pe fiecare listă PERP proaspătă (pornirea, tura de clasament, Trend puternic - toate
   o iau de aici), perpetuele NOI luate drept crypto, cu contract de acțiune tokenizată și neprinse de nicio regulă (GridClasament.deVerificat), se scot din
   listele crypto ÎNAINTE s-o primească cineva (clasamentul, deci „Pe ce aș porni”, și Trend puternic trec prin GridCalcul.eCrypto) și se spun o dată pe
   simbol: data/actiuni-de-verificat.json ține cele anunțate, și peste reporniri. Limita: pe o listă picată rămâne doar lista de rezervă (acțiunile de pe
   05.12); una „de verificat” se învață iar la prima listă bună (Trend puternic o cere din 10 în 10 min). var: citit la pornire, fără TDZ */
var ACTIUNI_DE_VERIFICAT_F = path.join(DATA, "actiuni-de-verificat.json");
function santinelaActiuni(l) {
  try {
    const dv = GridClasament.deVerificat ? GridClasament.deVerificat(l) : []; if (!dv.length) return;
    GridCalcul.invataNuCrypto(dv);
    const st = citesteCuBak(ACTIUNI_DE_VERIFICAT_F, null);   /* revizia scepticului (c): cu copie .bak, ca celelalte stări ale colectorului */
    const an = st && st.anuntate && typeof st.anuntate === "object" && !Array.isArray(st.anuntate) ? st.anuntate : {}, noi = dv.filter((n) => !an[n]);
    if (!noi.length) return;
    for (const n of noi) an[n] = Date.now();
    const contract = (n) => { const x = l.find((y) => y && String(y.symbol || "").toUpperCase() === n + "_USDT_PERP") || {}; return { nume: n, pas: x.baseStep, zecimale: x.quotePrecision, impact: x.maxImpactLimit }; };
    /* el, 05.12 („4 dimineata”): noaptea (POL.eNoapte, 23–07) mesajul așteaptă dimineața, notat în fișier (trece de o repornire); îl trimite
       santinelaDimineata, din buclă. Scoaterea din liste rămâne pe loc */
    const dim = st && Array.isArray(st.dimineata) ? st.dimineata : [], noapte = POL.eNoapte(Date.now()), L = noi.map(contract);
    /* revizia finală (05.12): discul care refuză scrierea nu mai oprește mesajul (înainte: excepția îl oprea la fiecare listă, deci niciodată). Nu se
       repetă cât trăiește procesul: o perpetuă anunțată e deja învățată ne-crypto, deci deVerificat n-o mai dă. Noaptea, fără scriere nu se poate
       ține pentru dimineață ⇒ pleacă pe loc */
    let tinut = false;
    try { const nou = noapte ? dim.concat(L) : dim; scrieAtomic(ACTIUNI_DE_VERIFICAT_F, Object.assign({ anuntate: an }, nou.length ? { dimineata: nou } : {})); copieBak(ACTIUNI_DE_VERIFICAT_F); tinut = noapte; } catch (e) { jurnal("santinela: n-am putut nota " + path.basename(ACTIUNI_DE_VERIFICAT_F) + ":", e && e.message); }
    jurnal("santinela: perpetue noi cu contract de acțiune, neprinse de nicio regulă, scoase din listele crypto până la verificare:", noi.join(" ") + (tinut ? " · mesajul pleacă dimineața, de la 07:00" : ""));
    if (!tinut) anuntaMesaj(MesajeColector.actiuniDeVerificat(L)).catch((e) => jurnal("alerta santinela", e && e.message));
  } catch (e) { jurnal("santinela", e && e.message); }
}
/* revizia scepticului I-996 (b, 05.12): la PORNIRE, numele anunțate „de verificat” se învață din fișier înainte de orice listă - o repornire cu lista
   Pionex picată le lăsa crypto până la prima listă bună (rezerva ține doar acțiunile de pe 05.12). Fără numele de pe 05.12: o monedă verificată
   intră în lista numelor (GridClasament.perpCunoscute) și nu se mai învață. „Anunțat” rămâne notat înainte de trimitere: alerta pleacă prin
   trimiteAlerta, care o pune la coadă (KV / Discord) dacă nu trece */
function santinelaLaPornire() {
  try {
    const st = citesteCuBak(ACTIUNI_DE_VERIFICAT_F, null), an = st && st.anuntate && typeof st.anuntate === "object" && !Array.isArray(st.anuntate) ? st.anuntate : {};
    const stiute = new Set(GridClasament.perpCunoscute ? GridClasament.perpCunoscute() : []), n = Object.keys(an).filter((x) => /^[A-Z0-9]{1,20}$/.test(x) && !stiute.has(x));
    if (!n.length) return;
    GridCalcul.invataNuCrypto(n);
    jurnal("la pornire: perpetue de verificat (din " + path.basename(ACTIUNI_DE_VERIFICAT_F) + "), scoase din listele crypto:", n.join(" "));
  } catch (e) { jurnal("santinela la pornire", e && e.message); }
}
/* el, 05.12 („4 dimineata”): ce a găsit santinela noaptea pleacă după 07:00, într-un singur mesaj; chemată de buclă la fiecare tură (un fișier mic).
   Fișierul se golește ÎNAINTE de trimitere: o scriere picată ⇒ nimic trimis acum, reîncercat tura următoare (fără mesaje repetate la fiecare minut) */
function santinelaDimineata() {
  try {
    if (POL.eNoapte(Date.now())) return;
    const st = citesteCuBak(ACTIUNI_DE_VERIFICAT_F, null); if (!st || !Array.isArray(st.dimineata)) return;
    const d = st.dimineata.filter((x) => x && typeof x === "object" && /^[A-Z0-9]{1,20}$/.test(String(x.nume || "")));
    const an = st.anuntate && typeof st.anuntate === "object" && !Array.isArray(st.anuntate) ? st.anuntate : {};
    scrieAtomic(ACTIUNI_DE_VERIFICAT_F, { anuntate: an }); copieBak(ACTIUNI_DE_VERIFICAT_F);
    if (!d.length) return;
    jurnal("santinela: dimineața, mesajul ținut noaptea:", d.map((x) => x.nume).join(" "));
    anuntaMesaj(MesajeColector.actiuniDeVerificat(d)).catch((e) => jurnal("alerta santinela", e && e.message));
  } catch (e) { jurnal("santinela dimineața", e && e.message); }
}
async function simbolPerp(moneda) {
  if (!simboluriPerp || Date.now() - simboluriLa > 6 * 3600000) {
    try { const d = await cere("/api/market?type=pionex_symbols&market=PERP"), m = {}; for (const x of (d && d.data && d.data.symbols || [])) if (x && x.baseCurrency && /_USDT_PERP$/.test(x.symbol)) m[String(x.baseCurrency).toUpperCase()] = x.symbol; if (!Object.keys(m).length) throw new Error("lista goală (Pionex a refuzat?)"); simboluriPerp = m; simboluriLa = Date.now(); } catch (e) { jurnal("simbolurile PERP", e.message); }
  }
  const b = String(moneda || "").toUpperCase();
  return (simboluriPerp && simboluriPerp[b]) || b + "_USDT_PERP";
}

// v83: "daca ascultai de Radar" pentru botii inchisi - o data pe ora, cel mult 5 boti noi pe tura
let cfLa = Date.now() - 3600000 + 10 * 60000, cfInLucru = false;
const cfEsuat = {};   // v100.40: botii la care n-au venit lumanarile - se reincearca abia dupa o zi (nu ocupa locurile turei din ora in ora)
// v101.127 (scorul sezonului, ideea 2): după fiecare tură de arhivă (la 10 min, fără cereri în plus la Pionex): scorul din boții arhivei
// + configurația lui (/api/scor-sezon); ScorSezon.alerte (pur) spune ce e nou - pauza la N pierderi la rând (o dată pe bot închis),
// rata / netul țintă atins (o dată pe sezon); starea în alerte-stare.json (_scor), ca repornirea să nu repete alertele
const SCOR_MS = 10 * 60000; let scorLa = 0, scorInLucru = false;   // v101.129 (audit 8): cadența proprie - turaArhivaBoti iese imediat când nu e rândul ei, dar .then rula oricum
async function turaScor() {
  if (!ScorSezon || !StatisticaTrade || scorInLucru || Date.now() - scorLa < SCOR_MS) return;
  scorInLucru = true; scorLa = Date.now();
  try { await turaScorPiete(); } finally { scorInLucru = false; }
}
async function turaScorPiete() {
  // v101.128: și Trading 212 - trade-urile închise din istoricul de acasă (KV, strâns de turaT212), în lei; starea separată (_scorT212)
  for (const piata of ["pionex", "t212"]) {
    try {
      let tr;
      if (piata === "pionex") { const a = await cere("/api/istoric-bot?action=botiInchisi"), boti = a && Array.isArray(a.boti) ? a.boti : null; if (!boti) continue; tr = StatisticaTrade.dinPionex(JurnalTrade.din(boti)).concat(StatisticaTrade.dinPionexAlte(JurnalTrade.alte(boti))); }
      else { const h = await cere("/api/t212?action=istoric"), u = h && Array.isArray(h.umpleri) ? h.umpleri : null; if (!u) continue; tr = StatisticaTrade.dinT212(T212.perechi(u).inchise); }
      const cfg = await cere("/api/scor-sezon?piata=" + piata), s = ScorSezon.calc(tr, cfg && cfg.sezon, Date.now(), piata);
      const k = piata === "t212" ? "_scorT212" : "_scor", st = stareAlerte[k] || (stareAlerte[k] = {}), r = ScorSezon.alerte(s, st);
      for (const x of r.mesaje) await anuntaMesaj(x.fel === "pauza" ? MesajeColector.scorPauza(s) : MesajeColector.scorTinta(s, x.fel));
      if (r.mesaje.length) { scrieStare(); jurnal("scor sezon " + piata + ":", r.mesaje.map((x) => x.fel).join(", "), "- " + s.win + " win / " + s.loss + " loss"); }
    } catch (e) { jurnal("scor sezon " + piata, e.message); }
  }
}
async function turaCf() {
  if (process.env.COLECTOR_FARA_CLASAMENT || cfInLucru || clasamentInLucru || laboratorInLucru || Date.now() - cfLa < 3600000) return;
  cfInLucru = true;
  try {
    const v = await cere("/api/istoric-bot?action=contrafactual");
    const gata = {}; Object.keys((v && v.contrafactual) || {}).forEach((k) => { gata[k] = true; });
    for (const k of Object.keys(cfEsuat)) if (Date.now() - cfEsuat[k] < 86400000) gata[k] = true;
    const rez = await turaContrafactual({
      cereBoti: botiInchisiToti, simbol: simbolPerp, esuat: (id) => { cfEsuat[id] = Date.now(); },
      cereKlines: async (s, iv, lim, end) => { const k = await cere("/api/market?type=pionex_klines&symbol=" + encodeURIComponent(s) + "&interval=" + iv + "&limit=" + lim + "&endTime=" + end); await new Promise((r) => setTimeout(r, 1600)); if (!k || !k.data || !Array.isArray(k.data.klines)) throw new Error((k && (k.error || k.message)) || "fara lumanari"); return k.data.klines; },
      citesteOre: (s) => { try { return JSON.parse(fs.readFileSync(fisOre(s), "utf8")); } catch { return []; } },   // v100.269: barele de 1 h de pe disc, înaintea paginilor 60M
      gata, GridCalcul, GridProba, JurnalTrade, Contrafactual, jurnal, max: 5, acum: Date.now() });   // audit 19.10: ceasul, pentru boții peste 95 de zile
    if (rez.length) await trimite("/api/istoric-bot?action=contrafactual", { boti: rez });
  } catch (e) { jurnal("contrafactual ESEC", e.message); }
  cfLa = Date.now(); cfInLucru = false;
}

// v85: istoricul COMPLET Trading 212 in KV-ul de acasa - o data la 30 de minute, doar cu cheile T212 puse.
// T212 lasa 6 cereri de istoric pe minut => o pagina la 11 s, cel mult 12 pagini pe tura (~2 minute).
let t212La = Date.now() - 30 * 60000 + 2 * 60000, t212InLucru = false;
async function turaT212() {
  if (process.env.COLECTOR_FARA_T212 || t212InLucru || Date.now() - t212La < 5 * 60000) return;
  const v = citesteVarsSigur(); if (!(v.T212_API_KEY && v.T212_API_SECRET)) { t212La = Date.now(); return; }
  t212InLucru = true;
  try {
    await turaT212Modul({
      cereStare: async () => { const d = await cere("/api/t212?action=istoric"); return d && d.stare || {}; },
      cerePagina: (c) => cere("/api/t212?action=ordine" + (c ? "&cursor=" + encodeURIComponent(c) : "")),
      salveaza: (corp) => trimite("/api/t212?action=istoric", corp),
      umpleri: umpleriT212, pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)), jurnal, max: 12 });
    // v87: la 5 minute (o pagina de cap pe tura), ca frana de "cumparat in jos" sa vina repede dupa cumparare
    t212La = Date.now();
    // v101.102 (jurnalul de execuție): o singură dată, istoricul întreg se recitește (12 pagini pe tură) ca umplerile vechi să aibă tipul
    // ordinului și ora la care l-ai dat; starea pe disc (data/t212-exec.json)
    const fe = path.join(DATA, "t212-exec.json"); let se = {}; try { se = JSON.parse(fs.readFileSync(fe, "utf8")) || {}; } catch { se = {}; }
    if (!se.gata) {
      const r = await turaT212Exec({ cerePagina: (c) => cere("/api/t212?action=ordine" + (c ? "&cursor=" + encodeURIComponent(c) : "")), salveaza: (corp) => trimite("/api/t212?action=istoric", corp),
        umpleri: umpleriT212, pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)), max: 12, salveazaStare: (x) => { try { scrieAtomic(fe, x); } catch {} } }, se);
      try { scrieAtomic(fe, se); } catch {}
      jurnal("t212 completare execuție: " + cate(r.pagini, "pagină", "pagini") + (r.gata ? " · gata" : ""));
    }
    // v100.259 (punctul 18): după completarea de mai sus, încă o recitire o dată a istoricului întreg (12 pagini pe tură), ca umplerile ordinelor
    // parțiale aruncate până acum (CMG_CA_EQ: 9,38 bucăți vândute) să intre în jurnal; starea pe disc (data\t212-exec-partiale.json)
    const fp = path.join(DATA, "t212-exec-partiale.json"); let sp = {}; try { sp = JSON.parse(fs.readFileSync(fp, "utf8")) || {}; } catch { sp = {}; }
    if (se.gata && !sp.gata) {
      const r2 = await turaT212Exec({ cerePagina: (c) => cere("/api/t212?action=ordine" + (c ? "&cursor=" + encodeURIComponent(c) : "")), salveaza: (corp) => trimite("/api/t212?action=istoric", corp),
        umpleri: umpleriT212, pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)), max: 12, salveazaStare: (x) => { try { scrieAtomic(fp, x); } catch {} } }, sp);
      try { scrieAtomic(fp, sp); } catch {}
      jurnal("t212 recitire (umplerile ordinelor parțiale): " + cate(r2.pagini, "pagină", "pagini") + (r2.gata ? " · gata" : ""));
    }
  } catch (e) { jurnal("t212 ESEC", e.message); t212La = Date.now() + 5 * 60000; }
  t212InLucru = false;
}

// v85: alertele planurilor scrise de el pe pozitiile T212 (stop / tinta / -X% de la maxim) - la 5 minute,
// separat de clasament (acela poate tine 3 minute). O alerta o data pe prag pe zi (cheile raman 3 zile).
let planT212La = 0, planT212InLucru = false;
// v100.40 (audit 30.09): Trading 212 nu mai raspunde (cheie revocata/expirata, 401/403, serverul fara chei) -> dupa 30 de minute
// o alerta critica (repetata cel mult la 6 ore), iar la revenire una de informare. Inainte: doar jurnal - alertele de stop pe
// pozitiile T212 se opreau in liniste. 429 (limita de ritm) nu e cadere.
// v101.116 (auditul sever, S1): 429 AUTH_RATE_LIMITED (serverul de acasă respinge parola colectorului) ESTE cădere - trecea drept limită
async function t212Sanatate(e) {
  const m = meta(), acum = Date.now();
  if (!e) { if (m.t212AnuntatRau) await anuntaMesaj(MesajeColector.t212DinNou()); m.t212RauDe = 0; m.t212AnuntatRau = 0; return; }
  if (S.eLimitaDeRitm(e)) return;
  m.t212RauDe = m.t212RauDe || acum;
  if (acum - m.t212RauDe >= 30 * 60000 && acum - (m.t212AnuntatRau || 0) >= 6 * 3600000) {
    if (await anuntaMesaj(MesajeColector.t212Rau(Math.round((acum - m.t212RauDe) / 60000), e.status, e.message))) m.t212AnuntatRau = acum;
  }
}
async function turaPlanuriT212() {
  if (process.env.COLECTOR_FARA_T212 || planT212InLucru || Date.now() - planT212La < 5 * 60000) return;
  const v = citesteVarsSigur(); if (!(v.T212_API_KEY && v.T212_API_SECRET)) { planT212La = Date.now(); return; }
  planT212InLucru = true; planT212La = Date.now();
  const m = meta(), st = m.t212Alerte || (m.t212Alerte = {}), prag = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
  for (const k of Object.keys(st)) if (k.slice(-10) < prag) delete st[k];
  try {
    await turaPlanuriModul({
      cerePozitii: async () => {
        try { const d = await cere("/api/t212?action=pozitii"); await t212Sanatate(null); return d && d.pozitii || []; }
        catch (e) { await t212Sanatate(e); throw e; }
      },
      cerePlan: async (tk) => { const d = await cere("/api/istoric-bot?action=plan&bot=" + encodeURIComponent("t212-" + tk)); return d && d.plan || null; },
      cereBare: async (tk) => { const d = await cere("/api/t212?action=preturi&interval=1d&ticker=" + encodeURIComponent(tk)); return bareTicker(d && d.randuri || [], tk); },
      trimite: (msg, cheie) => trimiteAlerta(msg, null, cheie.replace(/[^A-Za-z0-9_-]/g, "")), stare: st, ActiuniSemnale, T212, jurnal,
      episoade: m.t212Episoade || (m.t212Episoade = {}) });   // v101.166 (I-831): „−15% de la maxim” critic o dată pe episod
  } catch (e) { jurnal("planuri t212 ESEC", e.message); }
  // v87: frana de "cumparat in jos" (NPA: 4 cumparari pe minus, -8.165 lei) + plafonul de 20% din cont
  try {
    const zi = ziSesiune(Date.now()), h = await cere("/api/t212?action=istoric");   // v100.40: ziua sesiunii NY (plafonul de 20% o data pe sesiune)
    const rpA = await riscRaport(), a1 = rpA && rpA.actiuni ? (rpA.actiuni.comportament || []).find((y) => y.k === "A1") : null;   // v101.78 (I-565): cifra lui
    for (const x of ActiuniSemnale.cumparariInJos((h && h.umpleri) || []).filter((y) => Date.now() - y.t < 24 * 3600000)) {
      const k = "t212-injos-" + x.id + "-" + new Date(x.t).toISOString().slice(0, 10);
      if (st[k]) continue;
      if (await trimiteAlerta(ActiuniSemnale.alertaFrana(x, T212.simbol(x.ticker), a1), null, k.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60))) st[k] = true;
    }
    const c = await cere("/api/t212?action=cont"), pz = await cere("/api/t212?action=pozitii");
    const cash = c && c.cash || {}, poz = (pz && pz.pozitii || []).filter((x) => x && x.quantity > 0);
    // v101.116 (auditul sever, 🔵7): $ + € + pence adunate la un loc dădeau o alertă de concentrare falsă ⇒ ponderile doar pe aceeași monedă
    const pd = ponderiT212(poz, cash, ContIntreg.monedaTicker);
    if (pd.amestec) jurnal("plafonul de 20% T212: monede amestecate (" + pd.amestec.join(" + ") + "), nu-l socotesc fără cursuri");
    for (const x of poz) {
      const pond = pd.pe[x.ticker], k = "t212-conc-" + x.ticker + "-" + zi;
      if (!(pond > 0.2) || st[k]) continue;
      const s = T212.simbol(x.ticker);
      if (await trimiteAlerta(MesajeColector.pondereT212(s, pond), null, k.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60))) st[k] = true;
    }
  } catch (e) { jurnal("frana t212", e.message); }
  planT212InLucru = false;
}

// v85: "daca ascultai de Radar" pe actiuni - o data pe ora, 40 de actiuni pe tura (cat timp mai sunt, la 10 min)
let cfActLa = Date.now() - 3600000 + 15 * 60000, cfActInLucru = false;
async function turaCfActiuni() {
  if (process.env.COLECTOR_FARA_T212 || cfActInLucru || t212InLucru || Date.now() - cfActLa < 3600000) return;
  const v = citesteVarsSigur(); if (!(v.T212_API_KEY && v.T212_API_SECRET)) { cfActLa = Date.now(); return; }
  cfActInLucru = true;
  try {
    const r = await turaCfActiuniModul({
      umpleri: async () => { const d = await cere("/api/t212?action=istoric"); return d && d.umpleri || []; },
      gata: async () => { const d = await cere("/api/t212?action=cf"); return d && d.cf || {}; },
      cereBare: async (tk, nm) => {
        try { const d = await cere("/api/t212?action=preturi&interval=1d&ticker=" + encodeURIComponent(tk) + (nm ? "&nume=" + encodeURIComponent(nm) : "")); return bareTicker(d && d.randuri || [], tk); }
        catch (e) { if (e.status === 404) return null; throw e; }   // 404 = fara preturi (delistata); altceva se reincearca
      },
      salveaza: (m) => trimite("/api/t212?action=cf", { verdicte: m }),
      T212, ActiuniSemnale, ProfilMoneda, Probabilitati, pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)), jurnal, max: 40 });   // v101.31: + varianta „prof”
    cfActLa = r.ramase ? Date.now() - 3600000 + 10 * 60000 : Date.now();
  } catch (e) { jurnal("cf actiuni ESEC", e.message); cfActLa = Date.now() - 3600000 + 20 * 60000; }
  cfActInLucru = false;
}

// v91: copia de siguranta a datelor Radarului (KV-ul local al serverului), o data pe zi, ultimele 14 zile
// v97: bataia catre paznic (Cloudflare, paznic/worker.mjs) la 5 minute - daca tace 30 de minute, paznicul
// scrie pe Discord ca alertele botului nu mai vin (PC oprit, internet cazut, colector mort)
const PAZNIC_URL = process.env.PAZNIC_URL || VARS.PAZNIC_URL || "", PAZNIC_TOKEN = process.env.PAZNIC_TOKEN || VARS.PAZNIC_TOKEN || "";
let paznicLa = 0;
async function turaPaznic() {
  // v98.2: cat poza a urcat in ultimele 10 minute, poza E pulsul (worker-ul citeste `la` din ea si anunta singur revenirea) -
  // nicio bataie separata, deci nicio scriere KV in plus. Altfel (poza nu pleaca) bataia la 5 minute, ca in v97.
  if (!PAZNIC_URL || !PAZNIC_TOKEN || !bataieNecesara({ acum: Date.now(), pozaOkLa, paznicLa })) return;
  // v101.116 (auditul sever, C1): bătaia = dovada că bucla alertelor merge; o tură care aruncă la fiecare minut nu mai „bate”
  if (Date.now() - turaGataLa > 5 * 60000) return;
  paznicLa = Date.now();
  try {
    const r = await fetch(PAZNIC_URL.replace(/\/+$/, "") + "/bataie", { method: "POST", headers: { authorization: "Bearer " + PAZNIC_TOKEN, "content-type": "application/json" }, body: JSON.stringify({ pid: process.pid, versiune: VERSIUNE_COLECTOR }), signal: AbortSignal.timeout(15000) });
    if (!r.ok) { jurnal("paznic: bataia refuzata", r.status); paznicLa = paznicLaDupaEsec(Date.now()); }
  } catch (e) { jurnal("paznic: bataia n-a plecat", e.message); paznicLa = paznicLaDupaEsec(Date.now()); }   /* v101.116 (C2): reîncerc după 1 min */
}

// v98: poza pentru pagina alerts din Trading Tools - la 5 minute, prin paznic (POST /poza); lista de simboluri a paginii
// vine tot de acolo (GET /simboluri). Datele externe (Yahoo) au cache pe disc; o poza care nu pleaca se reincearca la tura urmatoare.
const DUBLURI = { "1QZ.DE": "COIN", "MIGA.MU": "MSTR", "NFC.F": "NFLX" };   // dublurile germane iau insiderii/rezultatele companiei din SUA
const yahooExtra = creeazaYahooExtra({ fisier: path.join(DATA, "poza-ext.json"), fisierBare: path.join(DATA, "poza-bare.json"), jurnal });
let pozaLa = 0, pozaEsecuri = 0, pozaInLucru = false, ultimeleT212 = { lista: [], la: null };   // T212 limiteaza cererile: la o citire picata raman pozitiile de la poza anterioara
function planReal(x) { return x && x.plan && !x.plan.proba ? x.plan : null; }
// v101.31 (actiunile T212, pachetul 1): stopul care urca ales pe trade-urile lui (varianta „prof” vs −15%, o data pe ora) si profilul
// actiunii (KV profil:<TICKER>, la 6 h) - acelasi calcul ca pagina T212
let trailAlesT212 = { la: 0, v: null }; const profilActCache = {}, stariActiuni = {}, consTrimis = {}, jurnaleAct = {}, planUltim = {}, rezultateAct = {};   // v101.33: starile zilelor pe ticker|ultima bara (probabilitatile)
async function trailAlesPt(inchise) {
  if (trailAlesT212.v && Date.now() - trailAlesT212.la < 3600000) return trailAlesT212.v;
  try { const c = await cere("/api/t212?action=cf"), v = ActiuniSemnale.alegeTrail(inchise, (c && c.cf) || {}); trailAlesT212 = { la: Date.now(), v };
    jurnal("stopul care urca:", v.cheie, "·", v.motiv); }   // revizia 01.10 (I3): alegerea si comparatia raman in jurnal
  catch (e) { jurnal("poza: stopul ales", e.message); }
  return trailAlesT212.v;
}
async function pragProfilActiune(tk) {
  const c = profilActCache[tk]; if (c && Date.now() - c.la < 6 * 3600000) return c.ps;
  let ps = null, prof = null; try { const d = await cere("/api/istoric-bot?action=profil&simbol=" + encodeURIComponent(tk)); prof = d && d.profil || null; ps = prof ? ProfilMoneda.pragStopActiune(prof) : null; } catch { ps = null; }
  profilActCache[tk] = { la: Date.now(), ps, ev: prof && prof.evenimente || null }; return ps;
}
// revizia 01.10 (I4): rezultatele in N zile (aceeasi ruta ca pagina, o data pe zi pe ticker) - colectorul si pagina spun acelasi lucru
async function rezultateZilePt(tk) {
  const zi = new Date().toISOString().slice(0, 10), c = rezultateAct[tk];
  if (!c || c.zi !== zi) { let data = null; try { const r = await cere("/api/t212?action=rezultate&ticker=" + encodeURIComponent(tk)); data = r && r.data || null; } catch { data = c ? c.data : null; } rezultateAct[tk] = { zi, data }; }
  const d = rezultateAct[tk].data; if (!d) return null;
  const zc = Math.ceil((Date.parse(d + "T12:00:00Z") - Date.now()) / 86400000); return zc >= 0 ? Math.round(zc * 5 / 7) : null;
}
var stopuriT212 = {}, stopuriT212Nesigur = null, stopuriT212Jurnal = null;   // v101.130; v100.259 (auditul 23.10, punctul 2): cu vârstă (S.stopuriT212Pas); var: citite din ceasul pozei
async function pozitiiPentruPoza() {
  const v = citesteVarsSigur(); if (!(v.T212_API_KEY && v.T212_API_SECRET)) return [];
  const pz = await cere("/api/t212?action=pozitii"), poz = (pz && pz.pozitii || []).filter((x) => x && x.quantity > 0);
  let loturi = [], inchiseT = []; try { const h = await cere("/api/t212?action=istoric"), pp = T212.perechi((h && h.umpleri) || []); loturi = pp.deschise || []; inchiseT = pp.inchise || []; } catch (e) { jurnal("poza: loturi", e.message); }
  const alesT = await trailAlesPt(inchiseT);
  // v101.130: stopurile puse direct în Trading 212 (ordine în așteptare); la o eroare rămân ultimele cunoscute (ca planul), altfel alarma ar pâlpâi
  // v100.259 (auditul 23.10, punctul 2): doar 15 min de la ultima citire bună; după, niciun stop „știut” și poza spune „nesigur” (t212Eroare)
  let o = null, eo = null; try { o = await cere("/api/t212?action=ordine-deschise"); if (!(o && o.stopuri)) eo = "răspuns fără stopuri"; } catch (e) { eo = e.message; }
  if (eo && stopuriT212Jurnal !== eo) jurnal("poza: ordinele de stop T212", eo); stopuriT212Jurnal = eo;
  const sp = S.stopuriT212Pas(stopuriT212, { stopuri: o && o.stopuri, eroare: eo, acum: Date.now() }); stopuriT212Nesigur = sp.eroare;
  let cash = null; try { cash = (await cere("/api/t212?action=cont")).cash || null; } catch {}
  if (cash && cash.total > 0) contT212 = cash.total;   // v101.2: contul in lei, pentru „câte bucăți” la simbolurile urmarite
  const pd = ponderiT212(poz, cash, ContIntreg.monedaTicker);   // v101.116 (🔵7): pe aceeași monedă; amestecat ⇒ null
  const out = [];
  for (const x of poz) {
    let bare = [], plan = null;
    try { const d = await cere("/api/t212?action=preturi&interval=1d&ticker=" + encodeURIComponent(x.ticker)); bare = bareTicker(d && d.randuri || [], x.ticker); } catch (e) { jurnal("poza: bare", x.ticker, e.message); }
    // revizia 01.10 (I5): la o eroare (RATE_LIMITED) ramane ultimul plan cunoscut - altfel stop-plan disparea si verdictul pâlpâia pe Discord
    try { plan = planReal(await cere("/api/istoric-bot?action=plan&bot=" + encodeURIComponent("t212-" + x.ticker))); planUltim[x.ticker] = plan; } catch { plan = planUltim[x.ticker] ?? null; }
    const mx = ActiuniSemnale.maxDupaCumparare(bare, x.initialFillDate, x.currentPrice);   // v100.40: de la ziua de dupa cumparare
    const p = { ticker: x.ticker, simbol: T212.simbol(x.ticker), qty: x.quantity, pretMediu: x.averagePrice, pret: x.currentPrice, plan, maxDupaCumparare: mx, stopT212: sp.stopuri[x.ticker] ?? null };
    // v100.8 (el, 28.09: „în alerts la Trading 212 de ce nu apar și aici insiderii”): aceeași sursă ca la simbolurile paginii
    // (Yahoo quoteSummary, cache 6 h în data/poza-ext.json); dublurile germane iau insiderii companiei din SUA
    const sursa = DUBLURI[p.simbol] || null; let extra = null;
    try { extra = await yahooExtra.extra(sursa || p.simbol); } catch (e) { jurnal("poza: extra t212", p.simbol, e.message); }
    const st = bare.length ? ActiuniSemnale.stare(bare, p.pret) : null, sem = ActiuniSemnale.semafor(p, st);
    // v101.74 (I-547): becul 1z, ca pe pagina T212 - doar listările din SUA (bareBursa scoate bara de azi în formare doar pe ora New York-ului; v101.130: EU se taie la închiderea bursei ei)
    const semZi = /_US_EQ$/.test(x.ticker) && bare.length ? GraficBot.semZi(bare, "long") : null;
    const tp = ActiuniSemnale.trailPozitie(alesT, await pragProfilActiune(x.ticker));   // v101.31: stopul din profil doar daca a castigat
    const n = bare.length ? ActiuniSemnale.niveluri(bare, p.pret, { pretMediu: p.pretMediu, maxDupaCumparare: mx, minTrail: tp.minTrail, trailProfil: tp.trailProfil, sursaTrail: tp.sursaTrail }) : null;
    // v101.33 (actiunile T212, pachetul 3): O SINGURA VOCE pe pozitie - Consilierul din semafor + stopul care urca + probabilitati + sfaturi;
    // in poza forma semaforului (pagina alerts neschimbata), KV cons:t212-<TICKER>, alerta la schimbare fara dubluri cu alertele planului
    const costLei = costLeiDinLoturi(loturi, x.ticker, x.quantity), nOk = n && n.nivel === "ok" ? n : null;
    let semC = sem;
    try {
      const tinta = plan && plan.tinta > 0 ? plan.tinta : nOk ? nOk.tintaPozitie : null, ub = bare.length ? bare[bare.length - 1].t : 0;
      const sm = stariActiuni[x.ticker] && stariActiuni[x.ticker].ub === ub ? stariActiuni[x.ticker] : (stariActiuni[x.ticker] = { ub, m: {} });
      const rezZ = await rezultateZilePt(x.ticker), evAct = profilActCache[x.ticker] && profilActCache[x.ticker].ev || null;
      const prob = nOk && bare.length >= 120 ? Probabilitati.randActiune(Probabilitati.pentruActiune(bare, { pret: p.pret, stop: nOk.stopPozitie, tinta, acum: Date.now(), memo: sm.m }), {}, { rezultateZile: rezZ, evenimente: evAct }) : [];
      const sf = Consilier.sfaturiPozitie({ ...p, niv: nOk, pctLei: costLei ? x.ppl / costLei : null, de: Date.parse(x.initialFillDate || "") || null }, { inchise: inchiseT, acum: Date.now() });
      const cons = Consiliu.alcatuiesteActiune({ sem, niv: nOk, prob, sfaturi: sf, plan, pret: p.pret, pretMediu: p.pretMediu, qty: p.qty, costLei, simbol: p.simbol, socoteala: socotealaAct || {}, semZi });
      semC = Consiliu.pentruPozaActiune(cons);
      const k = "t212-" + x.ticker, stA = stareAlerte[k] || (stareAlerte[k] = {}), ziU = new Date().toISOString().slice(0, 10), pa = meta().t212Alerte || {};
      // revizia 01.10 (I1): din conditii (alerta planului / SL-ul pozei suna oricum), plus ce s-a trimis deja azi
      const activ = Consiliu.activPozitie(p, nOk); if (pa[k + "-stop-" + ziU]) activ["t212-stop"] = "critic"; if (pa[k + "-trail-" + ziU]) activ["t212-trail"] = "critic"; if (pa[k + "-tinta-" + ziU]) activ["t212-tinta"] = "info";
      const ch = Consiliu.schimbare(stA._cons, cons, Date.now(), p.simbol, { activ, taci: {} });
      stA._cons = ch.stare; scrieStare();
      if (ch.alerta) await trimiteAlerta(ch.alerta, null, "consilier-" + x.ticker.replace(/[^A-Za-z0-9_-]/g, ""));
      // v101.74 (I-547): becul 1z trece împotriva poziției (în jos) - o alertă pe schimbare; prima vedere doar ține minte (fără alertă la pornire)
      // revizia v101.74: cel mult o alertă pe zi; starea se scrie după trimiterea reușită (altfel o alertă picată se pierdea) și doar la schimbare
      if (semZi && stA._bec1z !== semZi.dir) {
        const v1 = stA._bec1z, ziB = new Date().toISOString().slice(0, 10);
        if (v1 && v1 !== "coboara" && semZi.dir === "coboara" && stA._bec1zZi !== ziB) {
          if (await trimiteAlerta(MesajeColector.bec1zContra(p.simbol, semZi.vechime, p.pret / p.pretMediu - 1), null, "bec1z-" + x.ticker.replace(/[^A-Za-z0-9_-]/g, ""))) { stA._bec1z = semZi.dir; stA._bec1zZi = ziB; scrieStare(); }
        } else { stA._bec1z = semZi.dir; scrieStare(); }
      }
      // v101.177 (Radar v100.337, el 13.11: „fa idei”): poziția stă sub stopul calculat de prea multe ședințe ⇒ o alertă pe treaptă (5 / 10 / 20 / 40)
      // și pe episod; episodul și textul din aceleași funcții ca pagina T212; lei = valoarea de acum (cost + profitul T212, în lei) × (1 − ieșirea / prețul)
      // treapta (și ora) se scriu după trimiterea reușită; starea rămâne până la vânzare (revizia: prețul care trece peste stop în ședință nu o
      // mai șterge - episodul e pe barele închise). Doar pe barele pe care le acceptă și pagina (verificaBare: nu vechi, nu ale altui simbol).
      // Valoarea în lei ca pagina (t212ValoriLei): la SUA bucăți × preț / cursul BNR; altfel cost + profitul T212
      const vbA = bare.length ? ActiuniSemnale.verificaBare(bare, p.pret, x.ticker, Date.now()) : null;
      const aSub = nOk && nOk.stopAtins && vbA && vbA.judec ? ActiuniSemnale.asteptareSubStop(bare, Date.parse(x.initialFillDate || ""), nOk.trailPct, p.pret) : null;
      const tA = AsteptareAlerta.deAnuntat(stA._astept, aSub, Date.now());
      if (tA) {
        const fxA = /_US_EQ$/.test(x.ticker) ? await usdPeLeuBnr().catch(() => null) : null;
        const vLeiA = /_US_EQ$/.test(x.ticker) && fxA > 0 ? p.qty * p.pret / fxA : costLei > 0 && Number.isFinite(Number(x.ppl)) ? costLei + Number(x.ppl) : null, leiA = AsteptareAlerta.asteptareLei(aSub, p.pret, vLeiA);
        const mA = AsteptareAlerta.mesajAsteptare({ simbol: p.simbol, a: aSub, text: ActiuniSemnale.textAsteptare(aSub, leiA), t: tA });
        if (await trimiteAlerta(mA, null, "astept-" + x.ticker.replace(/[^A-Za-z0-9_-]/g, ""))) { stA._astept = { de: aSub.de, treapta: tA, la: Date.now() }; scrieStare(); }
      }
      // v101.34: poza poate pleca la 30 s - verdictul se scrie doar cand se schimba (ruta de scriere lasa 30 pe minut)
      const corpCons = { bot: k, acum: ch.stare.acum || null, inainte: ch.stare.inainte || null, schimbatLa: ch.stare.schimbatLa || null, deCe: ch.stare.deCe || null };
      const semnCons = JSON.stringify({ ...corpCons, acum: corpCons.acum ? { ...corpCons.acum, la: 0 } : null });
      if (consTrimis[k] !== semnCons) { await trimite("/api/istoric-bot?action=cons", corpCons); consTrimis[k] = semnCons; }
      // socoteala pe motiv si lei: verdictul notat o data pe schimbare (judecat la 5 zile de turaSocotealaActiuni)
      const fx = costLei > 0 && p.qty > 0 && p.pretMediu > 0 ? costLei / (p.qty * p.pretMediu) : null;
      if (!(x.ticker in jurnaleAct)) { const jv = await cere("/api/istoric-bot?action=semneAct&bot=" + encodeURIComponent(x.ticker)).catch(() => null); jurnaleAct[x.ticker] = jv && Array.isArray(jv.log) ? jv.log : []; }
      // revizia 01.10 (I2): doar verdictul CONFIRMAT (ch.stare.acum - 2 ture la rand), nu fiecare pâlpâire a pozei
      const j0 = jurnaleAct[x.ticker], j1 = Consiliu.noteazaActiune(j0, ch.stare.acum, p.pret, p.qty, fx, Date.now(), { stare: ActiuniSemnale.cheieSituatie(st) });
      if (j1.length !== j0.length) { await trimite("/api/istoric-bot?action=semneAct", { bot: x.ticker, log: j1 }); jurnaleAct[x.ticker] = j1; }
    } catch (e) { jurnal("consilier actiune", x.ticker, e.message); }
    // v98.1: `la` = cand a fost citit pretul T212 (pagina il arata cu chip „T212" cat e proaspat); `prev` = inchiderea ultimei sesiuni incheiate (NY)
    out.push({ ...p, sursa, extra, niveluri: n, prev: prevClose(bare, Date.now()), la: Date.now(), ppl: x.ppl, costLei, bare, sem: semC,
      niv: nivDinNiveluri(n, plan),   // stopul POZITIEI (urca dupa maxim), ca in pagina T212 a Radarului - nu stopul de intrare
      pondere: pd.pe[x.ticker] != null ? pd.pe[x.ticker] : null });
  }
  // pozitiile vandute: Consilierul lor nu mai alerteaza (nicio „schimbare” pe o pozitie inchisa)
  const tine = new Set(poz.map((x) => "t212-" + x.ticker));
  for (const k of Object.keys(stareAlerte)) if (/^t212-/.test(k) && !tine.has(k) && stareAlerte[k] && stareAlerte[k]._cons) { delete stareAlerte[k]._cons; scrieStare(); }
  for (const k of Object.keys(stareAlerte)) if (/^t212-/.test(k) && !tine.has(k) && stareAlerte[k] && stareAlerte[k]._astept) { delete stareAlerte[k]._astept; scrieStare(); }   // v101.177
  return out;
}
// v100.3 (el, 28.09: „procentul LIVE, acelasi cu cel din TradingView”): deschiderea zilei (00:00 UTC) din lumanarea 1D Pionex a
// botului, o data la 10 min si din nou cand incepe ziua noua. Pagina alerts ia procentul live de la Binance; asta e rezerva ei.
const ziCache = {};
async function ziBot(b) {
  const acum = Date.now(), azi = Math.floor(acum / 86400000) * 86400000, c = ziCache[b.id];
  if (c && c.azi === azi && acum - c.la < 10 * 60000) return c.zi;
  const sim = TabloBot.simboluri(b.baza, b.quote, b.simbolPionex).pionex;   // v100.13: tickerul real (PUMPFUN.PERP -> PUMP_USDT_PERP)
  const k = await cere("/api/market?type=pionex_klines&symbol=" + encodeURIComponent(sim) + "&interval=1D&limit=2");
  const zi = ziDinKlines(k && k.data && k.data.klines, acum);
  ziCache[b.id] = { la: acum, azi, zi };
  return zi;
}
async function botiPentruPoza() {
  const out = [];
  for (const b of ultimiiBoti) {
    if (!b || !b.id || b.activ === false) continue;
    // v99.5: dupa o repornire lista celor 30 de preturi e goala ~30 min (pagina alerts arata doar pretul) -> se umple din istoricul din KV
    // v99.6: din acelasi istoric (25 h) vine si pretul de acum ~24 h -> mișcarea pe 24 h, gros sub pret pe pagina alerts
    let pret24h = null;
    try {
      const h = await cere("/api/istoric-bot?action=citeste&bot=" + encodeURIComponent(b.id) + "&ore=25");
      if ((pret30[b.id] || []).length < 30) pret30[b.id] = pret30DinIstoric(h && h.intrari, pret30[b.id] || []);
      pret24h = pret24hDinIstoric(h && h.intrari, Date.now());
    } catch (e) { jurnal("poza: istoricul botului", b.id, e.message); }
    let plan = null; try { plan = planReal(await cere("/api/istoric-bot?action=plan&bot=" + encodeURIComponent(b.id))); } catch {}
    let ziPionex = null; try { ziPionex = await ziBot(b); } catch (e) { jurnal("poza: ziua botului", b.id, e.message); }
    let zero = null; try { const z = TabloExtra.dacaInchizi(b); zero = z && z.pretZero > 0 ? z.pretZero : null; } catch {}
    const x = semnaleUlt[b.id]; out.push({ ...b, plan, zero, pret30: pret30[b.id] || [], pret24h, ziPionex, grila: TabloExtra.profitPeGrila(b), semafor: x && x.cons ? Consiliu.pentruPoza(x.cons) : x && x.semafor ? x.semafor : null, la: ultimiiBotiLa || Date.now() });   // v100.40: cand a fost citit botul
  }
  return out;
}
async function simboluriPentruPoza() {
  const r = await fetch(PAZNIC_URL.replace(/\/+$/, "") + "/simboluri", { headers: { authorization: "Bearer " + PAZNIC_TOKEN }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error("paznic /simboluri " + r.status);
  const out = [];
  for (const s of ((await r.json()).simboluri || []).slice(0, 60)) {
    const sursa = DUBLURI[s.s] || null; let c = null, e = null;
    try { c = await yahooExtra.closes(s.s); } catch (err) { jurnal("poza: inchideri", s.s, err.message); }
    try { e = await yahooExtra.extra(sursa || s.s); } catch (err) { jurnal("poza: extra", s.s, err.message); }
    // v101 (SL/TP pe alerts): nivelurile Radarului din lumanarile simbolului LISTAT (la dublurile germane in €, nu ale companiei din SUA)
    let niveluri = null;
    try { const b = await yahooExtra.bare(s.s), pr = c && c.pret != null ? c.pret : (b && b.length ? b[b.length - 1].c : null); if (b && pr) niveluri = ActiuniSemnale.niveluri(b, pr, {}); } catch (err) { jurnal("poza: bare", s.s, err.message); }
    // v98.2: prev = ultima sesiune incheiata (ziua NY), ca la pozitii - nu penultima inchidere (duminica arata vineri drept "azi")
    out.push({ s: s.s, nota: s.nota, sursa, moneda: c ? c.moneda : monedaBursa(s.s), pret: c ? c.pret : null,   /* v100.263: moneda bursei, nu un regex propriu */ prev: prevSimbol(c, Date.now()), closes30: c ? c.closes30 : [], extra: e, niveluri });
  }
  return out;
}
// v98.1 (I-462): adresa tunelului (PORNESTE-SI-PE-TELEFON.bat scrie jurnalul in %TEMP%), doar daca raspunde ca Radar; o data la 5 minute
// v101.6: INTAI adresa fixa prin Tailscale (`tailscale serve` catre BAZA) - nu se schimba la pornire; tunelul ramane rezerva
let tunelLa = 0, tunelUrl = null;
function serveTailscale() {
  return new Promise((ok) => execFile(process.env.TAILSCALE_EXE || "C:/Program Files/Tailscale/tailscale.exe", ["serve", "status", "--json"], { timeout: 8000, windowsHide: true }, (e, out) => { try { ok(e ? null : JSON.parse(out)); } catch { ok(null); } }));
}
async function raspundeCaRadar(u, ms) {
  try { const r = await fetch(u + "/api/market?type=health", { signal: AbortSignal.timeout(ms) }); const j = r.ok ? await r.json() : null; return !!(j && j.service === "crypto-radar"); } catch { return false; }
}
async function adresaRadarului() {
  if (Date.now() - tunelLa < 5 * 60000) return tunelUrl;
  tunelLa = Date.now(); tunelUrl = null;
  /* v100.198 (el, 15.10: „SCOATE”): doar Tailscale - tunelul public (rezerva) a fost scos; fără Tailscale, mesajele merg fără link */
  const fix = adresaTailscale(await serveTailscale(), BAZA);
  if (fix && await raspundeCaRadar(fix, 6000)) return (tunelUrl = fix);
  return tunelUrl;
}
let pozaOkLa = 0, ultimeleSimboluri = {}, contT212 = null; var pozaAmprenta = null;   // v100.259 (punctul 3): amprenta ultimei poze urcate
async function turaPoza() {
  const botiActivi = ultimiiBoti.filter((b) => b && b.id && b.activ !== false).length;
  // v101.34 (el, 01.10): 08–16 la 3 min, 16–17 la 30 s (v100.259: 60 s), 17–23 la 1,5 min, noaptea nimic
  // v100.259 (auditul 23.10, punctul 12): fără cheile paznicului sau noaptea, tura tot rulează la 5 min - doar alertele pozițiilor T212 (fără urcare)
  const plan = planTuraPoza({ acum: Date.now(), cheiPaznic: !!(PAZNIC_URL && PAZNIC_TOKEN), botiActivi });
  if (pozaInLucru || Date.now() - pozaLa < plan.intervalMs) return;
  pozaInLucru = true; pozaLa = Date.now();
  try {
    let t212Eroare = null;
    const [t212, boti, simboluri, radarUrl] = await Promise.all([
      pozitiiPentruPoza().then((l) => { ultimeleT212 = { lista: l, la: Date.now() }; return l; }).catch((e) => { t212Eroare = e.message; jurnal("poza: t212", e.message); return ultimeleT212.lista; }),
      plan.urca ? botiPentruPoza() : [], plan.simboluri ? simboluriPentruPoza().catch((e) => { jurnal("poza: simboluri", e.message); return []; }) : [], plan.urca ? adresaRadarului() : null]);
    if (!t212Eroare && stopuriT212Nesigur) t212Eroare = stopuriT212Nesigur;   // v100.259 (punctul 2): stopurile necitite de peste 15 min ⇒ paznicul: „nesigur”
    // v101.2 (ideea 4 „câte bucăți”): la simbolurile urmarite in $ cu intrare sugerata - ActiuniSemnale.marime (1 % risc din contul T212,
    // plafon 20 %), cursul $/leu din pozitii; in € nu avem cursul euro din pozitii -> nimic, nu cifre inventate
    const fx = (await usdPeLeuBnr()) || fxDinPozitii(t212);   // v100.175 (revizia v100.173): BNR, ca pagina; pozițiile doar de rezervă
    /* v101.116 (revizia, 🔴2): ce ai deja în acțiune (lei) intră în plafonul de 20 %, ca pe Poartă */
    const dejaLei = (sym) => { const p = (t212 || []).find((x) => x && (x.simbol === sym || x.ticker === sym)); return p && p.qty > 0 && p.pret > 0 && fx > 0 ? p.qty * p.pret / fx : 0; };
    for (const s of simboluri) { const n = s.niveluri; if (n && n.nivel === "ok" && n.intrare && s.moneda === "$" && contT212 && fx) { try { s.marime = ActiuniSemnale.marime({ intrare: n.intrare.pret, stop: n.stop, cont: contT212, fx, deja: dejaLei(s.s) }); } catch (e) { jurnal("poza: marime", s.s, e.message); } } }
    if (plan.urca) await aplicaCererileSalt();
    // v100.267 (auditul 29.10): fără nicio tură cu boții citiți de la pornire, turaLa = ora pornirii, nu null (cu null paznicul lua ceasul pozei
    // drept puls ⇒ un colector pornit cu serverul :8788 deja mort părea sănătos la nesfârșit)
    const poza = construiestePoza({ acum: Date.now(), turaLa: turaGataLa || PORNIT_LA, discord: discordInPoza(), versiune: VERSIUNE_COLECTOR, pid: process.pid, tura: turaNr, radarUrl, t212, t212La: ultimeleT212.la, t212Eroare, boti, simboluri, salt: ultimeleSalt, saltCereri: saltCereriRez });
    // v101.86: alertele de azi, grupate pe filele paginii alerts - cu simbolurile chiar din poză (boții cu numele din botPoza)
    poza.alerte = alertePentruPoza(alerteZi, { detinute: poza.t212.map((x) => x.s).concat(poza.boti.map((b) => b.s), (ultimeleSalt && ultimeleSalt.randuri || []).map((x) => x.simbol)),
      urmarite: poza.simboluri.map((s) => s.s), boti: poza.boti, salt: (ultimeleSalt && ultimeleSalt.randuri || []).map((x) => x.simbol) }, Date.now());
    // v100.259 (auditul 23.10, punctul 3): urcă doar la o schimbare semnificativă sau la bătaia de 8 min (scrierile KV ale contului: 1.000 pe zi)
    const amp = amprentaPoza(poza);
    if (plan.urca && urcaPoza({ amprenta: amp, ultima: pozaAmprenta, ultimaLa: pozaOkLa, acum: Date.now() })) {
      const text = pozaInLimita(poza, 450 * 1024);   // revizia (M9): sub plafonul de 512 KB al worker-ului, întâi ies alertele-zgomot
      const r = await fetch(PAZNIC_URL.replace(/\/+$/, "") + "/poza", { method: "POST", headers: { authorization: "Bearer " + PAZNIC_TOKEN, "content-type": "application/json" }, body: text, signal: AbortSignal.timeout(20000) });
      if (!r.ok) {
        jurnal("poza: refuzata", r.status, (await r.text()).slice(0, 120));
        // v101.116 (auditul sever, 🔵11): cota KV a contului Cloudflare (1.000 de scrieri pe zi, împărțită cu alți workeri) se vede aici întâi
        if (r.status === 429 || r.status >= 500) jurnal("poza: paznicul refuză scrierea (" + r.status + ") - posibil cota KV de pe Cloudflare (1.000 de scrieri pe zi pe tot contul); dacă ține, paznicul poate anunța fals „colectorul tace”");
      }
      else { pozaOkLa = Date.now(); pozaAmprenta = amp; jurnal("poza: urcata", Math.round(text.length / 1024) + " KB", cate(t212.length, "poziție", "poziții"), cate(boti.length, "bot", "boți"), cate(simboluri.length, "simbol", "simboluri"), radarUrl ? "tunel" : ""); }
    }
    // I-463: alertele pe simbolurile paginii (miscare > 2x ATR propriu, cumparare noua de insider) - o data pe zi per simbol
    const m = meta(), st = m.simAlerte || (m.simAlerte = {}), prag = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
    // v101.166 (I-831): treptele T212 n-au dată în cheie (cheia = închiderea de ieri) - țin ziua marcării ca valoare; curataChei le știe pe amândouă
    POL.curataChei(st, prag);
    // v101.1 (el, 28.09: „alerte discord fă”): + SL/TP (aproape de stop, SL/TP sugerat atins fara plan, intrarea sugerata atinsa)
    for (const a of alerteSimboluri(poza.simboluri, ultimeleSimboluri, Date.now()).concat(alerteSLTP(poza, Date.now()))) {
      if (st[a.cheie] || (a.dupa && st[a.dupa])) continue;   /* v100.367 (🔴6): aceeași mișcare (aceeași închidere de dinainte) nu se anunță a doua oară la sesiunea nouă */
      if (await trimiteAlerta({ nivel: a.nivel, titlu: a.titlu, mesaj: a.mesaj }, null, a.cheie.replace(/[^A-Za-z0-9_.-]/g, "").slice(0, 60))) { st[a.cheie] = true; if (a.dupa) st[a.dupa] = POL.ziRo(Date.now()); }
    }
    // v101.67 (el, 05.10: „±1% la ce dețin”, A): pozitiile T212 - fiecare treapta noua de 1% fata de ieri, o data; saltul marcheaza si treptele de sub el
    for (const a of alerteT212Pasi(poza, st, Date.now())) {
      if (await trimiteAlerta({ nivel: a.nivel, titlu: a.titlu, mesaj: a.mesaj }, null, a.cheie.replace(/[^A-Za-z0-9_.-]/g, "").slice(0, 60))) { const ziM = POL.ziRo(Date.now()); for (const k of a.marcheaza) st[k] = ziM; }
    }
    if (poza.simboluri.length) { ultimeleSimboluri = {}; for (const s of poza.simboluri) ultimeleSimboluri[s.s] = s; }
    pozaEsecuri = 0;
    try { scrieStare(); } catch {}
  } catch (e) { jurnal("poza: n-a plecat", e.message); pozaEsecuri++; pozaLa = S.pozaLaDupaEsec(Date.now(), plan.intervalMs, pozaEsecuri); }   /* v100.267 (auditul 29.10): 1, 2, 4, 8, cel mult 10 min - nu la fiecare buclă */
  pozaInLucru = false;
}

function turaCopie() {
  try { const r = faCopie({ sursa: path.join(RAD, ".wrangler", "state", "v3", "kv"), dest: path.join(DATA, "copii"), zi: new Date().toISOString().slice(0, 10), pastreaza: 14 }); if (r.facut) jurnal("copie de siguranta: " + r.tinta + (r.neverificate && r.neverificate.length ? " · NEVERIFICATE: " + r.neverificate.join("; ") : " (SQLite verificat)")); }   /* v101.215: VACUUM INTO + integrity_check */
  catch (e) { jurnal("copie de siguranta ESEC", e.message); }
  // v100.40 (audit 30.09): si pe ALT disc (E:, discul de copii al PC-ului) - arhiva celor ~2.200 de boti, planurile si alertele
  // stateau doar pe C:; un disc mort le lua pe toate. Lipsa discului E: nu opreste nimic (doar jurnal).
  const DEST_E = process.env.COLECTOR_COPIE_E || "E:/crypto-radar-backup/kv-copii";
  try { if (fs.existsSync(path.parse(DEST_E).root)) { const r2 = faCopie({ sursa: path.join(RAD, ".wrangler", "state", "v3", "kv"), dest: DEST_E, zi: new Date().toISOString().slice(0, 10), pastreaza: 30 }); if (r2.facut) jurnal("copie de siguranta pe alt disc: " + r2.tinta + (r2.neverificate && r2.neverificate.length ? " · NEVERIFICATE: " + r2.neverificate.join("; ") : "")); } }
  catch (e) { jurnal("copie ESEC", e.message); }
}

// v90: ideile de cumparare pe actiuni - o data pe zi, de la 8:00 ora Romaniei (inainte de rezumatul de la 9)
let ideiInLucru = false;
async function turaIdeiZi() {
  if (process.env.COLECTOR_FARA_IDEI || ideiInLucru) return;
  const z = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const g = (k) => (z.find((x) => x.type === k) || {}).value, zi = g("year") + "-" + g("month") + "-" + g("day"), m = meta();
  if (Number(g("hour")) < 8 || m.ideiZi === zi) return;
  ideiInLucru = true;
  try {
    const h = await cere("/api/t212?action=istoric").catch(() => null), inchise = h && Array.isArray(h.umpleri) ? T212.perechi(h.umpleri).inchise : [];
    const id = await cere("/api/t212?action=idei").catch(() => null), lista = id && Array.isArray(id.lista) ? id.lista : [];
    // universul: Nasdaq-100 + actiunile americane pe care a castigat + lista lui
    const castig = {}; inchise.forEach((t) => { if (/_US_EQ$/.test(t.ticker)) castig[t.ticker] = (castig[t.ticker] || 0) + t.rezultat; });
    // ale lui intai (actiunile pe care a castigat + lista lui), apoi Nasdaq-100: la dubluri ramane varianta cu istoricul lui
    const tickere = [...new Set(Object.keys(castig).filter((k) => castig[k] > 0).concat(lista.map((x) => x.replace(/\./g, "-") + "_US_EQ"), NDX.map((x) => x + "_US_EQ")))];
    const bareIdei = new Map(), randuriIdei = new Map();   // v101.64 (L2): barele aduse pentru idei, refolosite la cifrele 🧠/🌳; v101.65 (ideea 2): și rândurile brute, scrise în data/retea/zile
    const r = await turaIdeiModul({ tickere, inchise, Idei, Reveniri, Probabilitati, ProfilMoneda, jurnal, simbol: (tk) => T212.simbol(tk), acum: Date.now(), regim: regimProaspat(m.piata, Date.now()), pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)),
      // v93: bareToate - la 8 dimineata ultima zi de bursa e INCHISA (bare() o arunca: ideile erau cu o zi in urma)
      cereBare: async (tk) => { const rd = (await cere("/api/t212?action=preturi&interval=1d&ticker=" + encodeURIComponent(tk))).randuri || []; randuriIdei.set(tk, rd); const b = GridCalcul.bareBursa(rd, Date.now());   /* v101.116 (A10): fără bara zilei în formare */ bareIdei.set(tk, b); return b; },
      ndx: new Set(NDX), rezumat: Acasa.rezumatActiune,
      cereRezultate: async (tk) => { const d = await cere("/api/t212?action=rezultate&ticker=" + encodeURIComponent(tk)); return d && d.data || null; } });
    const urm = Idei.urmarire(id && Array.isArray(id.istoric) ? id.istoric : [], r.preturi, Date.now());
    // v101.203 (Radar v100.366, el 19.11: „Ideile T212 cinstite”): fiecare zi de idee față de Nasdaq-100 din aceeași zi, la 20 de zile de bursă, pe barele aduse deja
    let urmZi = null; try { const urmZi0 = Idei.urmarireZi(id && Array.isArray(id.istoric) ? id.istoric : [], (tk) => bareIdei.get(tk), NDX.map((x) => x + "_US_EQ"), { h: 20 }); urmZi = urmZi0; } catch (e) { jurnal("idei: urmărirea față de piață", e.message); }
    // v101.58 (reveniri): urmărirea acțiunilor pe revenire - pe ticker, de la 14 zile calendaristice (~10 de bursă), după comisionul de conversie
    const urmRev = Reveniri.urmarire(id && Array.isArray(id.istoricReveniri) ? id.istoricReveniri : [], r.preturi, Date.now(), { zile: 14, cost: 0.003, cheie: "ticker" });
    // v101.64 (L2): a doua (🧠) și a treia părere (🌳) pe idei - „un trade ca ăsta iese pe plus”, cu modelele de pe disc, pe barele aduse deja; fără modele T212 nimic
    try {
      const mR = modeleRetea(), mA = modeleArbori();
      if (mR || mA) {
        let qqq = bareIdei.get("QQQ_US_EQ") || null; if (!qqq) { try { qqq = GridCalcul.bareToate((await cere("/api/t212?action=preturi&interval=1d&ticker=QQQ_US_EQ")).randuri || []); } catch {} }
        const cif = (x) => { const b = x && bareIdei.get(x.ticker); if (!b || !qqq) return; const t = { ticker: x.ticker, pornit: Date.now(), cost: Retea.costTipic(inchise) };   /* revizia (🟡5): mărimea lui tipică, nu 100 de lei */
          const pz = mR ? Retea.pentruCumparare(mR, t, b, qqq, inchise) : null; if (pz) { const vd = Retea.verdict(mR["rezultat-t212"], Date.now()); x.retea = { p: pz.p, dovedita: !!(vd && vd.dovedita) }; }
          const pa = mA ? Arbori.pentruCumparare(mA, t, b, qqq, inchise) : null; if (pa) { const va = Arbori.verdict(mA["rezultat-t212"], Date.now()); x.arbori = { p: pa.p, dovedita: !!(va && va.dovedita) }; } };
        for (const x of [].concat(r.actiuni || [], r.restul || [])) cif(x);
      }
    } catch (e) { jurnal("idei: a doua părere", e.message); }
    await trimite("/api/t212?action=idei", { la: Date.now(), zi, actiuni: r.actiuni, restul: r.restul, reveniri: r.reveniri, dovadaReveniri: r.dovadaReveniri, urmarireReveniri: urmRev, nReveniri: r.nReveniri, judecate: r.judecate, trecute: r.trecute, urmarire: urm, urmarireZi: urmZi, ndx: r.ndx });
    m.ideiZi = zi;
    // v101.81 (pagina Sugestii): listele de acțiuni „early” - US pe barele aduse pentru idei, EU (DAX + CAC + AEX + ale lui) aduse acum -
    // cu istoricul pe 2 ani și urmărirea înainte; baza (volumul mediu, închiderea de ieri) rămâne pe disc pentru turele de la 10:20 / 15:50
    try {
      let istS = []; try { istS = JSON.parse(fs.readFileSync(SUG_IST_FIS, "utf8")); if (!Array.isArray(istS)) istS = []; } catch { istS = []; }
      // v101.182 (auditul 16.11): reperele urmăririi revenirii - QQQ (US) și EXW1 (Euro Stoxx 50, Xetra) - din aceeași rută de prețuri
      const reper = { us: null, eu: null };
      try { reper.us = bareIdei.get("QQQ_US_EQ") || GridCalcul.bareToate((await cere("/api/t212?action=preturi&interval=1d&ticker=QQQ_US_EQ")).randuri || []); } catch {}   // ca reperul 🧠 (QQQ pe bareToate); se citește pe zilele barelor închise ale acțiunii
      try { reper.eu = bareTicker((await cere("/api/t212?action=preturi&interval=1d&yahoo=EXW1.DE")).randuri || [], "EXW1.DE"); } catch {}
      const s = await sugestiiDimineata({ SA: SugestiiActiuni, Reveniri, registru: registruVf, bareUS: bareIdei, tickereEU: universEU(h && h.umpleri), acum: Date.now(), jurnal, istoric: istS, reveniriUS: r.reveniri || [], reper, pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)),
        cereBare: async (tk) => bareTicker((await cere("/api/t212?action=preturi&interval=1d&ticker=" + encodeURIComponent(tk))).randuri || [], tk) });
      scrieAtomic(SUG_IST_FIS, s.istoric);   // v101.182: fără baza intraday (tura ei e scoasă); istoricul = semnalele „revine” US / EU
      await trimite("/api/t212?action=sugestii", { sugestii: s.raport });
    } catch (e) { jurnal("sugestii ESEC", e.message); }
    // v101.65 (ideea 2): universul zilnic întreg - barele aduse oricum pentru idei (Nasdaq-100 + ale lui, 2 ani) intră în data/retea/zile,
    // unite peste cele vechi; rotația de noapte (după vechimea fișierului) trece singură la ceilalți. După idei: o eroare aici nu lasă ziua fără ele
    try { let nz = 0; for (const [tk, rd] of randuriIdei) if (scrieZileTicker(tk, randuriInchise(rd, Date.now(), GridCalcul))) nz++;   /* v101.66 (revizia 🔵11): fără bara în curs */ jurnal("idei: bare zilnice scrise pentru rețea:", cate(nz, "ticker", "tickere"), "din", randuriIdei.size); } catch (e) { jurnal("idei: barele zilnice", e.message); }
  } catch (e) { jurnal("idei ESEC", e.message); }
  ideiInLucru = false;
}

// v101.82 (pagina Salt): o dată pe zi, după idei și rezumatul de dimineață - barele zilnice ale instrumentelor Salt Bank (universul din
// public/data/salt-univers.json), tabelul tuturor și listele cu istoricul lor ⇒ /api/t212?action=salt. Eșec ⇒ reîncercare după o oră.
let saltInLucru = false, saltEsec = 0;
async function turaSaltZi() {
  if (saltInLucru || process.env.COLECTOR_FARA_IDEI || Date.now() - saltEsec < 3600000) return;
  const z = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const g = (k) => (z.find((x) => x.type === k) || {}).value, zi = g("year") + "-" + g("month") + "-" + g("day"), m = meta();
  // revizia (I4): DUPĂ tura ideilor de azi (nu în paralel cu ea și cu sugestiile EU)
  if (Number(g("hour")) < 8 || m.saltZi === zi || m.ideiZi !== zi || ideiInLucru) return;
  saltInLucru = true;
  try {
    const u = JSON.parse(fs.readFileSync(path.join(RAD, "public", "data", "salt-univers.json"), "utf8"));
    const POZE = path.join(DATA, "salt-poze.jsonl");   /* v101.202 (Radar v100.365): registrul zilnic al ideilor Salt (el: „urmăresc”) */
    const poze = { citeste: () => { try { return fs.readFileSync(POZE, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } },
      scrie: (p) => fs.appendFileSync(POZE, JSON.stringify(p) + "\n") };
    const r = await turaSaltModul({ Salt, SA: SugestiiActiuni, Reveniri, Idei, Probabilitati, ProfilMoneda, univers: u && u.instrumente || [], acum: Date.now(), jurnal, pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)), poze,
      cereBare: async (s) => bareTicker((await cere("/api/t212?action=preturi&interval=1d&yahoo=" + encodeURIComponent(s))).randuri || [], s) });
    // peste 10% fără prețuri (Yahoo a limitat) ⇒ eșec: rămâne raportul de ieri, reîncerc peste o oră
    const nU = (u && u.instrumente || []).length;
    if (r.judecate > 0 && !(r.fara > 0.1 * nU)) { await trimite("/api/t212?action=salt", { raport: r }); m.saltZi = zi; } else { jurnal("salt: prea multe fără prețuri (" + r.fara + " din " + nU + ") - reîncerc peste o oră"); saltEsec = Date.now(); }
  } catch (e) { jurnal("salt ESEC", e.message); saltEsec = Date.now(); }
  saltInLucru = false;
}

// v101.84 (el 07.10, „ok fa idei” după pagina Salt): pozițiile Salt la 15 minute - aceeași analiză ca pagina; alertă pe Discord când
// prețul trece sub stopul care urcă (o dată pe trecere, starea în meta().saltAlerte) și rezumatul pentru banda de cont și Acasă.
// Fără poziții se scrie tot un rezumat (n: 0) - altfel banda ar arăta pozițiile șterse.
// v101.86 (el 07.10: „la dețineri să pot adăuga și manual cu preț în euro și USD”): cererile Salt de pe pagina alerts stau la worker
// (/salt-cereri); la fiecare poză le iau, le aplic pe lista Salt din Radar (aceeași cu pagina Salt), le confirm și pornesc tura Salt
// revizia: răspunsurile țin pe disc (I5 - altfel o repornire le golea și pagina arăta iar „în așteptare”); cererile aplicate a căror
// confirmare n-a mers nu se mai aplică a doua oară (M6); citirea cererilor cel mult o dată la 2 min (listarea cheilor KV are cotă pe zi)
let ultimeleSalt = null, saltCereriRez = [];   // v101.86: rândurile Salt ale ultimei ture + răspunsurile la cererile de pe pagina alerts (în poză)
const SALT_REZ_FIS = path.join(DATA, "salt-cereri-rez.json");
try { saltCereriRez = JSON.parse(fs.readFileSync(SALT_REZ_FIS, "utf8")); if (!Array.isArray(saltCereriRez)) saltCereriRez = []; } catch { saltCereriRez = []; }
const saltAplicate = new Set(); let saltCereriLa = 0;
async function aplicaCererileSalt() {
  if (Date.now() - saltCereriLa < 2 * 60000) return;
  saltCereriLa = Date.now();
  try {
    const baza = PAZNIC_URL.replace(/\/+$/, ""), cr = await fetch(baza + "/salt-cereri", { headers: { authorization: "Bearer " + PAZNIC_TOKEN }, signal: AbortSignal.timeout(15000) });
    const toate = cr.ok ? ((await cr.json()).cereri || []) : [], cer = toate.filter((c) => !saltAplicate.has(c.id));
    const ack = async (iduri) => { const r = await fetch(baza + "/salt-cereri/ack", { method: "POST", headers: { authorization: "Bearer " + PAZNIC_TOKEN, "content-type": "application/json" }, body: JSON.stringify({ iduri }), signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error("confirmarea la worker: HTTP " + r.status); };
    if (toate.length > cer.length) { try { await ack(toate.filter((c) => saltAplicate.has(c.id)).map((c) => c.id)); } catch (e) { jurnal("salt: cererile", e.message); } }
    if (!cer.length) return;
    const s = await cere("/api/t212?action=salt"), u = JSON.parse(fs.readFileSync(path.join(RAD, "public", "data", "salt-univers.json"), "utf8"));
    const citita = s && s.pozitii;
    // M7: Radarul întoarce [] la o eroare de citire - nu scriu lista doar cu poziția nouă peste ce a scris el de mână
    if (!listaSaltSigura(citita, ultimeleSalt && ultimeleSalt.randuri)) { jurnal("salt: lista din Radar a venit goală, deși știu poziții - cererile așteaptă"); return; }
    const a = aplicaCereriSalt(citita, cer, u && u.instrumente || []), ok = a.rezultate.some((x) => x.stare === "ok");
    if (ok) await trimite("/api/t212?action=saltPozitii", { pozitii: a.lista, inainte: citita });   // aruncă la eșec ⇒ nu confirm, cererile rămân la worker; v100.259 (punctul 7): `inainte` ⇒ 409 dacă pagina a schimbat lista între timp (reîncerc la 2 min)
    for (const c of cer) saltAplicate.add(c.id);
    saltCereriRez = saltCereriRez.concat(a.rezultate.map((x) => ({ ...x, la: Date.now() }))).slice(-20);
    try { scrieAtomic(SALT_REZ_FIS, saltCereriRez); } catch (e) { jurnal("salt: răspunsurile nescrise", e.message); }
    jurnal("salt: cereri de pe pagina alerts", a.rezultate.map((x) => x.stare + " " + x.motiv).join("; "));
    try { await ack(cer.map((c) => c.id)); } catch (e) { jurnal("salt: cererile", e.message + " - aplicate, le confirm la tura următoare"); }
    if (ok) { saltPozLa = 0; turaSaltPozitii().catch((e) => jurnal("salt poziții", e.message)); }
  } catch (e) { jurnal("salt: cererile", e.message); }
}
let saltPozLa = 0, saltPozInLucru = false;
async function turaSaltPozitii() {
  if (saltPozInLucru || Date.now() - saltPozLa < 15 * 60000) return;
  saltPozInLucru = true; saltPozLa = Date.now();
  try {
    const s = await cere("/api/t212?action=salt"), poz = s && Array.isArray(s.pozitii) ? s.pozitii : [];
    const u = JSON.parse(fs.readFileSync(path.join(RAD, "public", "data", "salt-univers.json"), "utf8"));
    const cereBare = async (sim) => { const rd = (await cere("/api/t212?action=preturi&interval=1d&yahoo=" + encodeURIComponent(sim))).randuri || []; return sim === "EURRON=X" ? GridCalcul.bareToate(rd) : bareTicker(rd, sim); };   /* v101.130: cursul rămâne pe toate barele */
    let eurRon = null; if (poz.length) { try { const b = await cereBare("EURRON=X"); eurRon = b.length ? b[b.length - 1].c : null; } catch { eurRon = null; } }
    const m = meta(), st = m.saltAlerte || (m.saltAlerte = {});
    const r = await turaSaltPozitiiModul({ pozitii: poz, univers: u && u.instrumente || [], cereBare, Salt, deps: { ActiuniSemnale, Consiliu, Consilier, Probabilitati }, stare: st,
      trimite: (msg, cheie) => trimiteAlerta(msg, null, cheie.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60)), salveaza: scrieStare,
      pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)), acum: Date.now(), eurRon, jurnal });
    // v101.86: rândurile pentru poza paginii alerts; ca la rezumat (R1), nicio poziție cu prețuri ⇒ rămân rândurile bune de dinainte
    if (!(r.rezumat.n > 0 && r.rezumat.fara >= r.rezumat.n && ultimeleSalt)) ultimeleSalt = { la: Date.now(), randuri: r.randuri || [] };
    // revizia (R1): nicio poziție cu prețuri (Yahoo limitează / e căzut) ⇒ NU scriu peste rezumatul bun; pagina îl arată „de acum …”
    if (r.rezumat.n > 0 && r.rezumat.fara >= r.rezumat.n) jurnal("salt: nicio poziție cu prețuri - rămâne rezumatul de dinainte");
    else await trimite("/api/t212?action=saltRezumat", { rezumat: r.rezumat });
    if (r.trimise) jurnal("salt: alerte la stopul care urcă trimise:", r.trimise);
    // v101.85: fără prețuri de cel puțin 3 h ⇒ o alertă (altfel alerta la stop ar tăcea fără să știe); când revin ⇒ „au revenit”
    const fa = alertaFaraPreturi(st, r.rezumat, Date.now());
    if (fa) { const ok = await trimiteAlerta(fa, null, "salt-fara-preturi"); if (!ok && fa.nivel === "atentie") st.faraAnuntat = false; scrieStare(); }
  } catch (e) { jurnal("salt poziții ESEC", e.message); }
  saltPozInLucru = false;
}

// v101.182 (auditul 16.11): tura intraday (gap EU 10:20, pre-market US 15:50) scoasă - listele ei au fost scoase de pe pagină pe 01.11,
// iar t212:premarket nu-l mai citea nimic. Funcția sugestiiIntraday a fost scoasă și din lib în v100.345.

// v89: rezumatul de dimineata - o data pe zi, dupa 9:00 ora Romaniei (Radar + Discord)
let dimineataInLucru = false;
async function dateDimineata() {
  const out = { deIesit: [], rezultate: [], plafon: [], stiri: [], boti: [] }, becuriBoti = [], becuriT212 = [];   // v101.75 (I-552)
  let t212Citit = false;   // v101.62 (revizia Opus): „de ieșit” se spune doar cu pozițiile T212 citite - altfel „nimic de ieșit” ar fi inventat
  // v92: barele zilnice de bursa CU ultima zi (bare() o scotea - "ultima zi" arata ziua de dinainte)
  try { const pz = await cere("/api/stiri?action=piata"); const zi = (r) => (Array.isArray(r) && r.length ? GridCalcul.bareToate(r) : null); out.piata = Consilier.piata({ qqq: zi(pz.qqq), spy: zi(pz.spy), vix: zi(pz.vix), fg: pz.fg }); } catch (e) { jurnal("dimineata piata", e.message); }
  const v = citesteVarsSigur();
  if (v.T212_API_KEY && v.T212_API_SECRET) {
    try {
      const c = await cere("/api/t212?action=cont"), pz = await cere("/api/t212?action=pozitii"), h = await cere("/api/t212?action=istoric");
      const poz = (pz && pz.pozitii || []).filter((x) => x && x.quantity > 0), des = T212.perechi((h && h.umpleri) || []).deschise, cash = c && c.cash || {};
      t212Citit = true;
      const pd = ponderiT212(poz, cash, ContIntreg.monedaTicker);   // v101.116 (🔵7): pe aceeași monedă
      const zi = new Date().toISOString().slice(0, 10), intrari = [], barePe = {};
      for (const x of poz) {
        const s = T212.simbol(x.ticker);
        try {
          const d = await cere("/api/t212?action=preturi&interval=1d&ticker=" + encodeURIComponent(x.ticker)), bare = bareTicker(d && d.randuri || [], x.ticker), st = ActiuniSemnale.stare(bare, x.currentPrice);
          barePe[x.ticker] = bare;
          // v101.75 (I-552): becurile poziției pentru dimineață - 1z doar pe listările din SUA (ca I-546 / I-547), 4 h din prețurile de 4 h
          let h4 = null; try { const r4 = await cere("/api/t212?action=preturi&interval=4h&ticker=" + encodeURIComponent(x.ticker)), b4 = GraficBot.semafor({ "4H": r4 && r4.randuri || [] }, "long", { actiune: true, acum: Date.now() }).find((y) => y.tf === "4H"); h4 = b4 && b4.dir || null; } catch {}
          let z1 = null; try { z1 = /_US_EQ$/.test(x.ticker) && bare.length ? (GraficBot.semZi(barePe[x.ticker], "long") || {}).dir || null : null; } catch {}
          becuriT212.push({ cheie: "t212-" + x.ticker, nume: s, dir: "long", h4, z1, faraZ1: !/_US_EQ$/.test(x.ticker) });
          const niv = ActiuniSemnale.semafor({ ticker: x.ticker, simbol: s, qty: x.quantity, pretMediu: x.averagePrice, pret: x.currentPrice, plan: null }, st).nivel;
          if (niv !== "fara-date") intrari.push({ zi, ticker: x.ticker, nivel: niv, pret: x.currentPrice });   // v91: socoteala sfaturilor
          if (niv === "iesi") {
            let q = 0, cost = 0; des.forEach((l) => { if (l.ticker === x.ticker) { q += l.qty; cost += l.qty * l.costBuc; } });
            out.deIesit.push({ simbol: s, pctLei: q > 0 && Math.abs(q - x.quantity) / x.quantity < 0.02 ? x.ppl / (cost * x.quantity / q) : null });
          }
        } catch (e) { jurnal("dimineata", s, e.message); }
        try { const r = await cere("/api/t212?action=rezultate&ticker=" + encodeURIComponent(x.ticker)); if (r && r.data) out.rezultate.push({ simbol: s, data: r.data }); } catch {}
        { const pond = pd.pe[x.ticker]; if (pond > 0.2) out.plafon.push({ simbol: s, pond }); }
        try { const sn = await cere("/api/stiri?action=actiune&ticker=" + encodeURIComponent(x.ticker)); const t = (sn && sn.stiri || []).find((y) => y.la && Date.now() - y.la < 24 * 3600000); if (t) out.stiri.push({ simbol: s, titlu: t.titlu }); } catch {}
      }
      // v91: socoteala sfaturilor - semaforul de azi + preturile dupa 5/10/20 zile pentru sfaturile vechi
      try {
        const sf = await cere("/api/t212?action=sfaturi"), lista = (sf && sf.sfaturi) || [];
        for (const tk of [...new Set(lista.map((y) => y.ticker))]) if (!barePe[tk]) { try { barePe[tk] = bareTicker((await cere("/api/t212?action=preturi&interval=1d&ticker=" + encodeURIComponent(tk))).randuri || [], tk); } catch {} }
        await trimite("/api/t212?action=sfaturi", { intrari, evaluari: Consilier.deEvaluat(lista, barePe, Date.now()) });
      } catch (e) { jurnal("socoteala sfaturi", e.message); }
    } catch (e) { jurnal("dimineata t212", e.message); }
  }
  // v91: linkul spre Radar de pe telefon, doar daca raspunde; v101.6: acelasi drum ca poza (Tailscale fix, apoi tunelul)
  try { const u = await adresaRadarului(); if (u) out.link = u; } catch {}
  try { const id = await cere("/api/t212?action=idei"); /* v100.295: fără ideile T212 în rezumat (scoase la cererea lui, 02.11) */
    out.reveniriN = id && id.idei && Array.isArray(id.idei.reveniri) ? id.idei.reveniri.length : null; out.reveniriEt = id && id.idei && id.idei.dovadaReveniri && id.idei.dovadaReveniri.eticheta || null; } catch {}   // v101.62 (I-526)
  try { const cl = await cere("/api/istoric-bot?action=clasament"); out.ideiBoti = Idei.ideiBoti(cl && cl.clasament, [], 3).map((x) => x.moneda); } catch {}
  let lBoti = [], liniaVeche = "";
  try {
    const bo = await cereBotiPorniti(), boti = bo && bo.bots || [], acum = Date.now();
    out.boti = boti.filter((b) => b.activ && Number.isFinite(Number(b.distantaLichidarePct)) && Math.abs(Number(b.distantaLichidarePct)) < 15).map((b) => ({ nume: String(b.baza || "").replace(/\.PERP$/, ""), lich: Math.abs(Number(b.distantaLichidarePct)) }));
    // v101.60 (I-513): Busola pe boții deschiși, pe scurt (starea și „de când” le ține colectorul în alerte-stare); v101.61 (ideea 4): „🧭”,
    // vârsta rezumatului când e vechi (> 4,5 h), lungimea rezervată prefixului și cozii (raportul ține 160), aceeași cerere bot-orders
    let laMax = 0;
    const l = boti.filter((b) => b && b.id && b.activ !== false).map((b) => { const s = stareAlerte[b.id] && stareAlerte[b.id]._busola; if (s && Number(s.la) > laMax) laMax = Number(s.la); return { nume: String(b.baza || "").replace(/\.PERP$/, ""), stare: s ? s.stare : null, de: s ? s.de : null }; });
    const sufix = laMax > 0 && acum - laMax > Busola.PAZA_VECHI_MS ? " (rezumat de acum " + TextRo.ore(acum - laMax) + ")" : "";
    const t = Busola.liniaBoti(l, acum, 142 - sufix.length); out.liniiExtra = t ? ["🧭 Busola, pe 4h: " + t + sufix] : [];
    // v101.90 (ideea 1): felul Monte Carlo pe fiecare bot deschis, cu „de când” (starea turei de la 15 minute)
    try { const mcl = liniaMonteCarlo(ritm.mcBoti, boti, acum); if (mcl) out.liniiExtra.push("🎰 Monte Carlo: " + mcl); } catch (e) { jurnal("dimineata monte carlo", e.message); }
    // v101.91 (I-575): boții deschiși față de BTC (mișcarea pe 24 h, legătura monedei, CU / CONTRA) - din rezumatul Busolei 1.47+
    try { const lb = Busola.liniaBtc(Busola.rezumat(), boti.filter((y) => y && y.id && y.activ !== false).map((y) => ({ nume: String(y.baza || "").replace(/\.PERP$/, ""), cheie: cheiaBot(y), directie: y.directie })), acum, 160 - "₿ BTC și boții tăi: ".length); if (lb) out.liniiExtra.push("₿ BTC și boții tăi: " + lb); } catch (e) { jurnal("dimineata btc", e.message); }
    // v101.164 (I-810): Range Filter 1h întors CONTRA unui bot în ultimele 24 de bare - doar informație (RF nedovedit), fără alertă separată
    try { const lrf = await liniaRangeFilterBoti({ boti, cere: cereCu1h, simbol: (y) => TabloBot.simboluri(y.baza, y.quote, y.simbolPionex).pionex, moneda: (y) => TabloBot.simboluri(y.baza, y.quote, y.simbolPionex).moneda, GridCalcul, RangeFilter, max: 160 - "📏 Range Filter 1h, ".length }); if (lrf) out.liniiExtra.push("📏 Range Filter 1h, " + lrf); } catch (e) { jurnal("dimineata range filter", e.message); }
    lBoti = l; liniaVeche = sufix;
    // v101.75 (I-552): becurile 4 h / 1 zi ale boților deschiși - aceeași regulă ca Tabloul (directiaBotului, ținută 5 min)
    for (const b of boti.filter((y) => y && y.id && y.activ !== false)) {
      try { const dr = await directiaBotului(b), dirTf = (tf) => { const r = (dr && dr.rez || []).find((y) => y.tf === tf); return r && r.dir || null; };
        becuriBoti.push({ cheie: "bot-" + b.id, nume: String(b.baza || "").replace(/\.PERP$/, ""), dir: String(b.directie || "").toLowerCase(), h4: dirTf("4H"), z1: dirTf("1D") }); } catch (e) { jurnal("dimineata becuri", b.id, e.message); }
    }
  } catch {}
  // v101.62 (I-526): rândul-verdict din capul rezumatului - din aceleași date (boții pe agitație/calm, bilanțul pazei, acțiunile pe revenire, de ieșit).
  // Revizia Opus: în afara try-ului bot-orders (revenirile și „de ieșit” sunt știute și când Pionex pică); boții DOAR din rezumat proaspăt
  // (rezumatul vechi ⇒ fără partea cu boții, nu „Azi: 1 bot pe agitație” de acum 10 h); „de ieșit” doar cu T212 citit
  // v101.166 (I-828): „pe agitație dovedită” doar cu bilanțul pazei socotit pe momente rărite (Busola.bilantVerdict); pe monede ⇒ fără „dovedită”
  const rz = Busola.rezumat(), tz = titluDimineata({ boti: liniaVeche ? [] : lBoti, bilant: Busola.bilantVerdict(rz), reveniri: out.reveniriN, eticheta: out.reveniriEt, deIesit: t212Citit ? out.deIesit.length : null });
  out.liniiIntai = tz ? [tz] : [];
  // v101.85: rândul Salt (rezumatul colectorului, la 15 minute) - sus, după becuri
  try { const sr = await cere("/api/t212?action=saltRezumat"), ls = liniaDimineataSalt(sr && sr.rezumat, Date.now()); out.liniiSalt = ls ? [ls] : []; } catch (e) { jurnal("dimineata salt", e.message); }
  // v101.75 (I-552): rândul becurilor (boții întâi, apoi pozițiile T212) + ce s-a schimbat față de rezumatul de ieri
  try { const becuri = becuriBoti.concat(becuriT212), ieri = meta().becuriIeri, lb = liniiBecuri(becuri, ieri && ieri.b || null, etichetaIeri(ieri && ieri.data, Date.now())); out.liniiBecuri = lb.linii; out.becuriAzi = lb.azi; } catch (e) { jurnal("dimineata becuri", e.message); }
  return out;
}
async function turaDimineata() {
  if (process.env.COLECTOR_FARA_DIMINEATA || dimineataInLucru) return;
  dimineataInLucru = true;
  try { const r = await turaDimineataModul({ date: dateDimineata, Consilier, trimite: (m) => trimiteAlerta(m, null, "dimineata"), stare: meta(), jurnal }); if (r.trimis) jurnal("rezumatul de dimineata trimis"); }
  catch (e) { jurnal("dimineata ESEC", e.message); }
  // v101.162: „🎯 Trade-ul zilei”, mesaj separat după rezumat (acela se taie la 2000 de caractere); lumânările 1h prin serverul local (cache 90 s)
  try {
    const r = await turaTradeZilei({
      acum: Date.now(), stare: meta(), jurnal, TradeZilei, TabloBot,
      trimite: (m) => trimiteAlerta(m, null, "tradezilei"),
      boti: async () => { const bo = await cereBotiPorniti(); return bo && bo.bots || []; },
      bare: async (s) => { const k = await lumanari1h(s); return GridCalcul.bare(k && k.data && k.data.klines); }   // v101.166 (I-838): aceleași lumânări ca Range Filter, o cerere
    });
    if (r.trimis) jurnal("trade-ul zilei trimis", TextRo.cate(r.linii.length, "rând", "rânduri"));
  } catch (e) { jurnal("trade-ul zilei ESEC", e.message); }
  // v101.163 (el, 03.11: „fă” pe ideea 3): proba PROSPECTIVĂ a spargerii A - ziua UTC tocmai închisă, judecată o singură dată, în data/proba-a.jsonl
  try {
    const f = path.join(DATA, "proba-a.jsonl");
    const r = await turaProbaA({
      acum: Date.now(), stare: meta(), jurnal, TradeZilei,
      citeste: () => { try { return fs.readFileSync(f, "utf8"); } catch { return ""; } },
      scrie: (l) => fs.appendFileSync(f, l.map((x) => JSON.stringify(x)).join("\n") + "\n"),
      bare: async (s) => { const k = await lumanari1h(s); return GridCalcul.bare(k && k.data && k.data.klines); }   // v101.166 (I-838): o singură cerere pe monedă dimineața
    });
    if (r.judecat) jurnal("proba A: ziua de ieri judecată", TextRo.cate(r.scrise, "rând scris", "rânduri scrise") + (r.fara ? ", " + TextRo.cate(r.fara, "simbol fără date", "simboluri fără date") : ""));
  } catch (e) { jurnal("proba A ESEC", e.message); }
  dimineataInLucru = false;
}

// v84: raportul de duminica - o data pe saptamana, duminica dupa ora 20 (ora Romaniei)
function saptamanaRo(t) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date(t));
  const g = (k) => (p.find((x) => x.type === k) || {}).value;
  return { zi: g("weekday"), ora: Number(g("hour")), data: g("year") + "-" + g("month") + "-" + g("day") };
}
// v91.11 (1): preturile moarte - judecate pe tura (doar daca tura a cerut preturi)
async function turaPreturi(acum) {
  const t = preturiTura; preturiTura = { ok: 0, rau: 0, eroare: null };
  if (!t.ok && !t.rau) return;
  const m = meta(), p = Alerte.preturi(m.preturi || null, t.ok ? { ok: true } : { ok: false, eroare: t.eroare }, acum);
  if (!p.mesaj) { m.preturi = p.stare; return; }
  const plecat = await trimiteAlerta(p.mesaj, null, "colector");
  m.preturi = p.mesaj.nivel === "critic" ? (plecat ? Alerte.anuntatPreturi(p.stare, acum) : p.stare) : (plecat ? p.stare : m.preturi);
}
// v91.11 (2): "Mediul botilor" la 9, 12, 15, 18, 21 (ora Romaniei) - o data pe interval
const mediuPe = {};
async function turaMediu(acum) {
  const slot = Alerte.slotRaport(acum), m = meta();
  if (!slot || m.raport3h === slot) return;
  // doar botii care inca merg (m.cunoscuti se actualizeaza la fiecare tura; un bot inchis iese din raport)
  const lista = Object.keys(mediuPe).filter((id) => m.cunoscuti && m.cunoscuti[id] && m.cunoscuti[id].activ).map((id) => mediuPe[id]).filter((x) => x && x.b && x.b.activ !== false);
  const r = Alerte.raportBoti(lista, acum);
  if (!r) return;
  if (await trimiteAlerta(r, null, "raport-3h")) m.raport3h = slot;
}

// v101.113 (I-631): rândul de duminică despre Trend 12 luni — „nemăsurat” nu e „+0,0 %” (regula din 14.10)
function liniaTrendRaport(t, b) {
  const necunoscut = !!(b && b.forma); if (necunoscut) b = null;   // v101.182 (revizia Opus): bilanțul de formă necunoscută, spus - nu „· undefined”
  const dif = b && b.n20 > 0 && b.diferenta20 && b.diferenta20.medie != null ? ", " + (b.diferenta20.medie >= 0 ? "+" : "−") + Math.abs(b.diferenta20.medie).toFixed(1).replace(".", ",") + " % față de univers" : "";
  return "Trend 12 luni (în probă): EOD " + t.dataUltimei + " · regim " + (t.regim && t.regim.peste ? "pornit" : "oprit") + " · " + (b ? "proba: " + cate(b.n20 || 0, "zi", "zile") + " cu rezultat" + (b.ferestre20 != null ? " (" + cate(b.ferestre20, "fereastră", "ferestre") + " de 20 z)" : "") + dif + " · " + b.verdict : necunoscut ? "bilanțul robotului are o formă necunoscută" : "fără bilanț încă");
}
async function turaRaport(acum) {
  const r = saptamanaRo(acum);
  if (r.zi !== "Sun" || r.ora < 20) return;
  const m = meta();
  if (m.raportTrimis === r.data) return;
  try {
    const toti = await botiInchisiToti();
    if (!toti.complet) { jurnal("raportul de duminica amanat: arhiva botilor n-a venit (ar fi judecat doar ultimii 10)"); return; }
    const trades = JurnalTrade.din(toti);   // v100.40: toata saptamana, nu ultimii 10
    let soc = {};
    if (socotealaUltima) soc = socotealaUltima;   // v100.43: pe toti botii (turaSocoteala), nu doar pe cei cunoscuti acum
    else for (const id of Object.keys(m.cunoscuti || {})) {
      try { const v = await cere("/api/istoric-bot?action=semnale&bot=" + encodeURIComponent(id)); const s = SemnaleBot.socoteala((v && v.semnale && v.semnale.log) || []); for (const k of Object.keys(s)) { const x = soc[k] || (soc[k] = { judecate: 0, corecte: 0 }); x.judecate += s[k].judecate; x.corecte += s[k].corecte; } } catch (e) {}
    }
    let lab = null; try { const v = await cere("/api/istoric-bot?action=laborator"); lab = v && v.laborator; } catch (e) {}
    let grD = null; try { grD = JurnalDovezi.greseli(trades); } catch (e) { jurnal("raportul de duminica: greselile nu s-au putut socoti (" + (e && e.message) + ")"); }   // v101.196
    const rap = Obiceiuri.raportDuminica({ trades, acum, socoteala: soc, laborator: lab, autopsie: Obiceiuri.autopsie(socotealaLoguri, acum), greseli: grD });   // v101.30 (I-478)
    // v101.153 (el, 31.10: „da, toate 3”): săptămâna frânei - zilele trase, respectate, trecute și ce au adus boții porniți peste ea (pragurile lui);
    // v101.154 (ideea 1): regulile pe date noi (boți porniți de la 31.10) - DESCRIPTIV, fără verdict (simularea pe istoria lui: pe câteva
    // săptămâni un verdict ar greși 13–17% în loc de 1%) - plus media pe ultimele 120 de zile a celor peste reguli, cu interval pe zile
    try {
      const c = await cere("/api/istoric-bot?action=config"), pr = (c && c.config && c.config.frana) || null;
      rap.linii.push(...Comportament.liniiFranaSaptamana(Comportament.franaPeSaptamana(trades, pr, acum, Obiceiuri.franaLaPornire, (ultimiiBoti || []).filter((b) => b && b.activ !== false))));
      let inreg = []; try { inreg = Comportament.dinJsonl(fs.readFileSync(path.join(DATA, "evaluari.jsonl"), "utf8")); } catch { inreg = []; }
      const motive = new Map(toti.map((x) => [String((x && (x.strategyId || x.buOrderId)) || ""), Comportament.motivDin(x)]));
      rap.linii.push(...Comportament.liniiReguliNoi(Comportament.reguliPeDateNoi(inreg, Comportament.PROBA_DE), Comportament.istoriaReguli(trades, pr, acum, Obiceiuri.franaLaPornire, motive)));
    } catch (e) { jurnal("frana in raport", e.message); }
    try { rap.linii.push(...bilantAlerte(m.pandaContra || [])); } catch (e) { jurnal("panda bilant raport", e.message); }   // v101.108: spune ceva alerta „contra”?
    // v101.113 (I-631): un rând despre Trend 12 luni (în probă) — ce zice bilanțul robotului, nu ce zice Radarul
    try { const tr = await cere("/api/istoric-bot?action=trend12"), t = tr && tr.trend, b = t && t.bilant; if (t) rap.linii.push(liniaTrendRaport(t, b)); } catch (e) { jurnal("trend raport", e.message); }
    // v101.163: proba prospectivă a spargerii A - descriptiv, fără verdict înainte de termen
    try { let pa = ""; try { pa = fs.readFileSync(path.join(DATA, "proba-a.jsonl"), "utf8"); } catch { pa = ""; } rap.linii.push(liniaProbaA(pa)); } catch (e) { jurnal("proba A raport", e.message); }
    // v101.170 (I-844): căderile, direcția și caietul de păreri - cifrele de până acum, zilele lipsă din săptămână, fără verdict înainte de privire
    try {
      const cit = async (a, k) => { try { const v = await cere("/api/istoric-bot?action=" + a); return v && (k ? v[k] : v) || null; } catch { return null; } };
      const zile = (dir) => { try { return fs.readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).map((f) => f.slice(0, 10)); } catch { return []; } };
      const P = await cit("pareri");
      rap.linii.push(...liniiProbeRaport({ caderi: await cit("caderi", "caderi"), directie: await cit("directie", "directie"), pareri: P, scor: P ? Caiet.scor(P.pareri, P.judecate) : null,
        lipsaCaderi: zileLipsa(zile(CADERI_DIR), acum, caderiStare.start || "2026-11-07"), lipsaDirectie: zileLipsa(zile(DIRECTIE_DIR), acum, directieStare.start || "2026-11-06"), acum }));
    } catch (e) { jurnal("probe raport", e.message); }
    // revizia 01.10 (I3): dupa o repornire, jurnalele Consilierului pe actiuni se citesc INAINTE de raport (altfel autopsia ar fi zis „niciun sfat greșit”)
    if (socActZi === null) await turaSocotealaActiuni();
    let autAct = null;
    // v85: si actiunile (Trading 212), din istoricul strans acasa
    try { const h = await cere("/api/t212?action=istoric"); if (h && Array.isArray(h.umpleri) && h.umpleri.length) rap.linii = rap.linii.concat(ActiuniSemnale.raportSaptamana(T212.perechi(h.umpleri).inchise, acum)); autAct = Consiliu.autopsieActiuni(jurnaleActLoguri, acum);   /* v101.36; revizia 01.10 (I5): pe Discord separat - limita de 2000 de caractere */ } catch (e) { jurnal("raport t212", e.message); }
    await trimite("/api/istoric-bot?action=raport", { la: acum, linii: autAct ? rap.linii.concat(autAct.linii) : rap.linii, saptamana: r.data });
    // v101.153: pe mai multe mesaje, rupt între rânduri (Discord taie descrierea la 2000: din 25.10 se pierdeau Trend și acțiunile)
    const [primul, ...restul] = MesajeColector.raportParti(r.data, rap.linii);
    if (await trimiteAlerta(primul, null, "raport")) {
      m.raportTrimis = r.data;
      for (const p of restul) await trimiteAlerta(p, null, "raport");
      if (autAct) await trimiteAlerta(MesajeColector.autopsie(r.data, autAct.linii), null, "raport-actiuni");
    }
  } catch (e) { jurnal("raport ESEC", e.message); }
}

jurnal("pornit, PID " + process.pid + ", server " + BAZA + ", canal alerte: " + CANAL + (NTFY.topic ? " (" + NTFY.topic + (NTFY.nou ? ", NOU" : "") + ")" : ""));
// v101.193 (I-889): regula de formă a acțiunilor tokenizate la PORNIRE (nu abia la prima tură de clasament) ⇒ eCrypto le scoate din prima clipă (lărgimea crypto, Discord)
santinelaLaPornire();   /* I-996 (b) */
simboluriPerpLista().then((l) => { const noi = GridCalcul.invataNuCrypto(GridCalcul.nuCryptoDupaForma(l).concat(GridClasament.nuCryptoDupaBaza(l))); if (noi.length) jurnal("la pornire: simboluri cu formă de acțiune (numele sau baza se termină în X, preț cu 2 zecimale), scoase din listele crypto până la verificare:", noi.join(" ")); }).catch((e) => { const r = GridCalcul.invataNuCrypto(GridClasament.nuCryptoRezerva()); jurnal("la pornire: lista simbolurilor", e && e.message, r.length ? "- folosesc lista de rezervă: " + r.join(" ") : ""); });   /* v101.220 (I-996): lista picată ⇒ lista de rezervă */   /* v101.220 (Radar v100.404): și numele ≠ baza Pionex (ANT_USDT_PERP, baza ANTX) - GridClasament.nuCryptoDupaBaza; grid-calcul.js nu se atinge (e în amprenta probei trend) */
pornesteMartorBucla({ jurnal });   // v101.167: un calcul sincron mare se vede în jurnal (pe 06.11 disciplina ținea bucla 44 s la fiecare minut)
if (NTFY.nou) await ntfy(MesajeColector.legat());
// Turele nu se suprapun: urmatoarea porneste abia dupa ce s-a terminat asta.
// v94: vremea pietei (alerta la schimbare), funding-ul pe piata, miscarea neobisnuita pe botii si actiunile lui,
// v101.178 (I-875, Radar v100.339): jurnalul notei TradingView cu bara în curs - o notare pe bară de 4 ore pentru monedele boților activi
// (o cerere la scannerul public TradingView la 4 ore), judecată după 4 bare. Doar citire și jurnal: nu alertează și nu intră în niciun verdict.
// În ritm („notaTv”) stau doar bara notată și clipa ultimei cereri; jurnalul are fișierul lui (data/nota-tv.json), scris doar când se schimbă -
// în ritm ar fi fost rescris întreg la fiecare tineRitm al oricărei ture (revizia independentă, 14.11). Modulul își ține singur ritmul
// (scripts/lib/tura-nota-tv.mjs): cel mult o cerere la un sfert de oră.
const NOTA_TV_FIS = path.join(DATA, "nota-tv.json");
const NOTA_TV_JUDECATA_FIS = path.join(DATA, "nota-tv-judecata.json");   // v101.180 (I-878): judecata unică, ținută pe disc
const NOTA_TV_ZILE_FIS = path.join(DATA, "nota-tv-zile.json");   // zilele bilanțului, ținute separat de jurnal (jurnalul se taie pe zile întregi)
let notaTvInLucru = false, notaTvJurnal = null;
// v101.179: verdictul Radarului pentru jurnalul notei - calc-ul paginii pe barele ÎNCHISE ale colectorului (4 ore și 1 zi, de pe disc: cel mult
// o cerere pe interval și pe monedă la o notare, adică o dată la 4 ore). Motorul paginii se încarcă o singură dată, la prima notare; dacă nu se încarcă, nota se scrie fără verdict.
let motorPagina = null, motorPaginaIncercat = false;
async function verdictRadar(s) {
  try {
    if (!motorPaginaIncercat) { motorPaginaIncercat = true; try { motorPagina = incarcaMotor({ rad: RAD }); } catch (e) { motorPagina = null; jurnal("nota tv: motorul paginii nu se încarcă", e.message); } }
    if (!motorPagina) return null;
    // prețul Pionex de acum (tickerul ținut 10 minute): cu el, lumânările de pe disc deja la zi nu mai cer nimic; fără el se cer ca până acum
    let pret = null; try { const tk = await preturiPerpTicker(); pret = tk && tk[s] > 0 ? tk[s] : null; } catch { pret = null; }
    // fiecare interval pe rând: lumânările de 1 zi căzute nu pierd verdictul de 4 ore (și invers)
    const adu = async (f, ce) => { try { return await f(s, pret); } catch (e) { jurnal("nota tv verdict " + ce, s, e.message); return null; } };
    const k4 = await adu(klines4h, "4 ore"), kz = await adu(klines1d, "1 zi");
    return verdictDinLumanari({ motor: motorPagina, dinPionex: IndicatoriBot.dinPionex, confirma: IndicatoriBot.confirma, k4, kz, acum: Date.now() });
  } catch (e) { jurnal("nota tv verdict", e.message); return null; }
}
// judecata unică (primele 90 de zile cu note judecate): făcută o dată, ținută pe disc și nerefăcută (jurnalul își pierde cu timpul intrările vechi)
let notaTvBilantTrimis = false, notaTvBilantIncercat = 0;
// pe fiecare serie: judecata odată făcută (gata) rămâne cea de pe disc; altfel se socotește din zile și, când se împlinește, se îngheață
function notaTvJudecata(zile) {
  let ing = {}; try { ing = JSON.parse(fs.readFileSync(NOTA_TV_JUDECATA_FIS, "utf8")) || {}; } catch { ing = {}; }
  const j = judecataDinZile(zile), out = {}; let nou = false;
  for (const s of ["tv4h", "radar4h"]) { if (ing[s] && ing[s].gata) { out[s] = ing[s]; continue; } out[s] = j[s]; if (j[s].gata) { nou = true; jurnal("nota tv: judecata seriei " + s + " pe " + j[s].blocuri + " de blocuri (" + j[s].deLa + " … " + j[s].panaLa + "): " + j[s].verdict); } }
  if (nou) { try { const deTinut = {}; for (const s of ["tv4h", "radar4h"]) if (out[s].gata) deTinut[s] = out[s]; scrieAtomic(NOTA_TV_JUDECATA_FIS, deTinut); } catch (e) { jurnal("nota tv judecata scriere", e.message); } }
  return out;
}
// zilele bilanțului: cele ținute pe disc + cele ieșite acum din jurnal + cele din jurnalul de acum (ziua din jurnal o înlocuiește pe cea ținută)
function notaTvZile(r) {
  let tinute = {}; try { tinute = JSON.parse(fs.readFileSync(NOTA_TV_ZILE_FIS, "utf8")) || {}; } catch { tinute = {}; }
  const z = imbinaZile(imbinaZile(tinute, r && r.zileIesite), zileDinJurnal(notaTvCiteste()));
  try { scrieAtomic(NOTA_TV_ZILE_FIS, z); } catch (e) { jurnal("nota tv zile scriere", e.message); }
  return z;
}
// bilanțul merge DOAR la serverul Radarului (pagina îl arată de la 30 de zile); nicio alertă, nimic pe Discord
async function notaTvTrimiteBilant(zile) {
  notaTvBilantIncercat = Date.now();
  try { await trimite("/api/istoric-bot?action=notaTv", Object.assign({ la: Date.now() }, bilantDinZile(zile), { judecata: notaTvJudecata(zile) })); notaTvBilantTrimis = true; }
  catch (e) { notaTvBilantTrimis = false; jurnal("nota tv bilant", e.message); }
}
function notaTvCiteste() { if (!notaTvJurnal) { try { const x = JSON.parse(fs.readFileSync(NOTA_TV_FIS, "utf8")); notaTvJurnal = Array.isArray(x) ? x : []; } catch { notaTvJurnal = []; } } return notaTvJurnal; }
async function turaNotaTvColector() {
  if (notaTvInLucru || process.env.COLECTOR_FARA_NOTA_TV) return;
  notaTvInLucru = true;
  try {
    const simboluri = ultimiiBoti.filter((b) => b && b.activ !== false).map((b) => b.simbolPionex || String(b.baza || "").replace(/\.PERP$/, "") + "_USDT_PERP").filter((s) => /^[A-Z0-9]+_USDT/.test(s));
    const stV = ritm.notaTv && typeof ritm.notaTv === "object" ? ritm.notaTv : {};
    const r = await turaNotaTv({ acum: Date.now(), simboluri, stare: { felia: stV.felia, incercat: stV.incercat, jurnal: notaTvCiteste() },
      verdict: verdictRadar,
      cere: async (c) => { const x = await fetch("https://scanner.tradingview.com/" + c.piata + "/scan", { method: "POST", headers: { "content-type": "application/json", accept: "application/json", "user-agent": "Mozilla/5.0 CryptoRadar/43" }, body: JSON.stringify(c.corp), signal: AbortSignal.timeout(8000) }); if (!x.ok) throw new Error("TradingView HTTP " + x.status); return x.json(); } });
    if (r.eroare) jurnal("nota tv", r.eroare);
    if (r.notate || r.judecate || r.expirate) { notaTvJurnal = r.stare.jurnal; try { scrieAtomic(NOTA_TV_FIS, notaTvJurnal); } catch (e) { jurnal("nota tv scriere", e.message); } }
    // v101.180 (I-878): bilanțul pe zile ajunge la pagină - la prima tură de după pornire și de câte ori se judecă note
    // v101.180 (I-878): zilele bilanțului se țin la zi la fiecare schimbare a jurnalului; bilanțul pleacă la prima tură de după pornire și de
    // câte ori se judecă note (dacă trimiterea pică, se reîncearcă cel mult o dată pe oră)
    const schimbat = !!(r.notate || r.judecate || r.expirate), zileN = schimbat || !notaTvBilantTrimis ? notaTvZile(r) : null;
    if (zileN && (r.judecate || !notaTvBilantTrimis) && Date.now() - notaTvBilantIncercat >= 3600000) await notaTvTrimiteBilant(zileN);
    if (r.stare.felia !== stV.felia || r.stare.incercat !== stV.incercat) tineRitm("notaTv", { felia: r.stare.felia, incercat: r.stare.incercat });   // și când n-a avut ce nota: bara și clipa cererii se țin minte
  } finally { notaTvInLucru = false; }
}
// Nasdaq la zi cat e bursa deschisa, poza zilnica - modulul isi tine singur ritmul (scripts/lib/tura-piata.mjs)
let piataInLucru = false;
async function turaPiataColector() {
  if (piataInLucru || process.env.COLECTOR_FARA_CLASAMENT) return;
  piataInLucru = true;
  try {
    const m = meta(); m.piata = m.piata || {};
    await turaPiataModul({ cere: cereCuCache, trimite, trimiteAlerta, jurnal, pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)), Acasa, Alerte, GridCalcul, GridClasament, Directie, NDX, Latime, LatimeUS, Sectoare, Macro, ScorSezon, StatisticaTrade, JurnalTrade }, m.piata, Date.now());
    try { scrieStare(); } catch {}
  } catch (e) { jurnal("piata ESEC", e.message); }
  piataInLucru = false;
}

// v101.93 (I-583): lățimea pieței pe 150 perp-uri Binance - ritmul ei în scripts/lib/tura-latime.mjs (bare la 15 min, serii la oră);
// cererile pleacă direct la Binance din PC (nu prin Pages), o singură scriere în KV `latime` pe tură
let latimeInLucru = false;
var latimeUltima = null;   // v101.107 (var, nu let: bucla boților o poate citi înainte de rândul ăsta - TDZ): ultima lățime măsurată (doar în memorie; după repornire paza tace până la prima tură de 15 min)
const binanceDirect = cereBinance({ fetch: globalThis.fetch, pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)), jurnal });
// v101.170 (I-847): căderile și direcția cereau aceleași ~520 de serii zilnice (200 de bare) ⇒ ~1.040 de cereri pe zi; acum a doua tură le ia din
// panoul primei, pe aceeași zi UTC (doar /fapi/v1/klines cu interval=1d și exchangeInfo; restul trece direct). Calculele turelor nu se ating.
const binancePanou = cuPanouZilnic(binanceDirect, { jurnal });
async function turaLatimeColector() {
  if (latimeInLucru || process.env.COLECTOR_FARA_LATIME) return;
  latimeInLucru = true;
  try {
    const m = meta(); m.latime = m.latime || {};
    await turaLatimeModul({ binance: binanceDirect, trimite, jurnal, pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)), Latime, botiSimboluri: () => [], dupa: (c) => { latimeUltima = { acum: c }; } }, m.latime, Date.now());
    try { scrieStare(); } catch {}
  } catch (e) { jurnal("latime ESEC", e.message); }
  latimeInLucru = false;
}

// v96: pagina Scan - rezumatul zilnic al top 100 PERP (o data pe ora) si al actiunilor (Nasdaq 100 + ale lui),
// cu ritmul lui in scripts/lib/tura-scan.mjs; porneste dupa clasament (monedele vin din el)
let scanInLucru = false;
async function turaScanColector() {
  if (scanInLucru || process.env.COLECTOR_FARA_CLASAMENT) return;
  scanInLucru = true;
  try {
    const m = meta(); m.scan = m.scan || {};
    const afara = async (u) => { const r = await fetch(u, { headers: { "user-agent": "Mozilla/5.0", accept: "application/json" }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); };
    await turaScanModul({ cere, trimite, trimiteAlerta, afara, jurnal, pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)), Scan, GridCalcul, NDX,
      klines1d: (sim, pret) => klines1d(sim, pret), preturiPerp: preturiPerpTicker,
      scriePoza: (o) => fs.appendFileSync(path.join(DATA, "scan-poze.jsonl"), JSON.stringify(o) + "\n") }, m.scan, Date.now());   // v101.200 (Radar v100.363): poza zilnică a scannerului   // v101.166 (I-838): zilnicele de pe disc (o cerere pe monedă pe zi)
    try { scrieStare(); } catch {}
  } catch (e) { jurnal("scan ESEC", e.message); }
  scanInLucru = false;
}

// v100.40: rezumatul perechilor incheiate, o data pe ora pe bot (Discord); fiecare pereche ramane in Radar
// v101.116 (auditul sever, 🔵4): gardă de reintrare - o trimitere de peste 60 s nu mai lasă bucla următoare să dubleze rezumatul
let perechiOraInLucru = false;
async function turaPerechiOra() {
  if (perechiOraInLucru) return;
  perechiOraInLucru = true;
  try { await turaPerechiOraCorp(); } finally { perechiOraInLucru = false; }
}
async function turaPerechiOraCorp() {
  const po = meta().perechiOra; if (!po) return;
  for (const id of Object.keys(po)) {
    const x = po[id]; if (!x || Date.now() - x.de < 3600000) continue;
    if (await trimiteAlerta(MesajeColector.perechiOra(x.nume, x.n, x.usdt), id, "perechi-ora")) delete po[id];
  }
  scrieStare();
}

// v100.43 (I-466, el: „judecata la închidere sau la 24 h”): la inchiderea unui bot, semnalele lui inca nejudecate se judeca pe
// rezultatul final (net = realizat + comisioane + funding; acelasi temei ca totalul notat la semnal: echitate − investit)
// v101.118 (B1): botul închis înainte de 7 zile - verdictele lui Monte Carlo se judecă pe totalul final (după închidere nu se mai mișcă)
function judecaMcInchis(id, x) {
  try {
    if (!Array.isArray(ritm.mcCalibrare) || !ritm.mcCalibrare.some((e) => e && e.id === String(id) && e.y === null)) return;
    // v100.269 (auditul MC): aceeași bază ca la notare - totalul botului (echitate − investit); netul din jurnal are în plus comisionul de închidere
    // și împingea rezultatul spre „minus” la mișcări mici. Netul rămâne doar când totalul lipsește
    // revizia independentă: profitTotal e null când lipsesc datele (bot-orders) - Number(null) = 0 ar fi judecat verdictul pe 0
    const t = JurnalTrade.din([x.brut || x])[0], pt = x.profitTotal === null || x.profitTotal === undefined || x.profitTotal === "" ? NaN : Number(x.profitTotal), final = Number.isFinite(pt) ? pt : (t && t.net !== undefined && t.net !== null ? t.net : NaN);
    if (!Number.isFinite(final)) return;
    tineRitm("mcCalibrare", judecaMcLaInchidere(ritm.mcCalibrare, String(id), final, Number(x.inchisLa) || (t && t.inchis) || Date.now()));
  } catch (e) { jurnal("monte carlo calibrare la inchidere", id, e.message); }
}
// v100.271 (ideile auditului 29.10): riscul pe termen scurt (ritm.mcScurt) - la închidere motivul (motivInchidere = reasonBy din Pionex: loss_stop,
// user_cancel…), ora din Pionex (fără ea nu se știe dacă a fost înainte de orizont ⇒ „necitit”) și totalul final, aceeași bază ca la notare
// (profitTotal; null nu e 0 ⇒ atunci doar stopul). Scrierea pe disc doar când s-a schimbat ceva.
function judecaScurtInchis(id, x) {
  try {
    if (!Array.isArray(ritm.mcScurt) || !ritm.mcScurt.some((e) => e && e.id === String(id) && e.stare === "deschis")) return;
    const pt = x.profitTotal === null || x.profitTotal === undefined || x.profitTotal === "" ? NaN : Number(x.profitTotal);
    const j = judecaScurtLaInchidere(ritm.mcScurt, String(id), { total: Number.isFinite(pt) ? pt : null, motiv: x.motivInchidere, inchisLa: Number(x.inchisLa) > 0 ? Number(x.inchisLa) : null });
    if (j !== ritm.mcScurt) tineRitm("mcScurt", j);
  } catch (e) { jurnal("monte carlo risc scurt la inchidere", id, e.message); }
}
// la fiecare citire a listei boților pornit: totalul de acum (botul fără total rămâne „prezent”, cu null - nu se judecă pe 0)
function judecaScurtCitire(boti, la) {
  try {
    if (!Array.isArray(ritm.mcScurt) || !ritm.mcScurt.some((e) => e && e.stare === "deschis")) return;
    const tot = new Map();
    for (const b of boti) {
      if (!b || b.id == null || b.activ === false) continue;
      const v = b.profitTotal === null || b.profitTotal === undefined || b.profitTotal === "" ? NaN : Number(b.profitTotal);
      tot.set(String(b.id), Number.isFinite(v) ? v : null);
    }
    const j = judecaScurt(ritm.mcScurt, tot, la);
    if (j !== ritm.mcScurt) tineRitm("mcScurt", j);
  } catch (e) { jurnal("monte carlo risc scurt", e.message); }
}
async function judecaLaInchidere(id, x) {
  try {
    const v = await cere("/api/istoric-bot?action=semnale&bot=" + encodeURIComponent(id)), s = v && v.semnale, log = s && Array.isArray(s.log) ? s.log : [];
    if (!log.length || !log.some((e) => e.dreptate === null || e.dreptate === undefined)) return;
    const t = JurnalTrade.din([x.brut || x])[0], final = t && t.net !== undefined && t.net !== null ? t.net : Number(x.profitTotal);
    if (!Number.isFinite(final)) return;
    const nou = SemnaleBot.judecaLaInchidere(log, final, Number(x.investit) || (t && t.investit) || 0, Number(x.inchisLa) || (t && t.inchis) || Date.now());
    await trimite("/api/istoric-bot?action=semnale", { bot: id, log: nou, acum: s.acum || null });
  } catch (e) { jurnal("judecata la inchidere", id, e.message); }
}
// I-466: o data pe ora - (a) botii inchisi in ultimele 30 de zile cu semnale inca nejudecate se judeca pe rezultatul lor (arhiva);
// (b) socoteala TUTUROR (inchisi + activi) -> KV „socoteala” (Tablou, raport) si lista sfaturilor TACUTE pentru Discord
let socotealaLa = Date.now() - 3600000 + 3 * 60000, socotealaInLucru = false, socotealaTaci = {}, socotealaUltima = null, socotealaLoguri = [];   // v101.30 (I-478): jurnalele pe moneda, pentru autopsie
async function turaSocoteala() {
  if (socotealaInLucru || Date.now() - socotealaLa < 3600000) return;
  socotealaInLucru = true;
  try {
    const toti = await botiInchisiToti();
    if (!toti.complet) throw new Error("amanata: arhiva botilor n-a venit");   // v100.174: return lăsa socotealaInLucru pe true până la repornire
    const inchisi = toti.filter((x) => Number(x.closeTime) > Date.now() - 30 * 86400000);
    const act = await cereBotiPorniti(), activi = (act && Array.isArray(act.bots) ? act.bots : []).map((b) => String(b.id));
    const loguri = [], peMoneda = []; let judecati = 0, orizonturi = 0;
    for (const x of inchisi) {
      const id = String(x.strategyId || x.buOrderId || ""); if (!id) continue;
      await new Promise((r) => setTimeout(r, 700));   // serverul lasa 120 de citiri pe minut (pe 30.09 prima tura a luat RATE_LIMITED)
      const v = await cere("/api/istoric-bot?action=semnale&bot=" + encodeURIComponent(id)), s = v && v.semnale; let log = s && Array.isArray(s.log) ? s.log : [];
      if (!log.length) continue;
      if (log.some((e) => e.dreptate === null || e.dreptate === undefined)) {
        const t = JurnalTrade.din([x])[0];
        if (t && Number.isFinite(t.net)) { const nou = SemnaleBot.judecaLaInchidere(log, t.net, t.investit || 0, t.inchis); if (JSON.stringify(nou) !== JSON.stringify(log)) { await trimite("/api/istoric-bot?action=semnale", { bot: id, log: nou, acum: s.acum || null }); log = nou; judecati++; } }
      }
      /* v101.208 (I-910): ce a urmat la 1 h și la 4 h după fiecare sfat, din drumul botului (ruta `drum`); o dată pe bot, cel mult 25 de boți pe tură */
      if (orizonturi < 25 && log.some((e) => e && e.oj !== true && e.total !== null && e.total !== undefined)) {
        orizonturi++;
        try {
          const dr = await cere("/api/istoric-bot?action=drum&bot=" + encodeURIComponent(id));
          if (dr && dr.citit !== false && Array.isArray(dr.brut)) { const tj = JurnalTrade.din([x])[0], nouO = SemnaleBot.judecaLaOrizont(log, dr.brut, tj && tj.investit || 0); if (JSON.stringify(nouO) !== JSON.stringify(log)) { await trimite("/api/istoric-bot?action=semnale", { bot: id, log: nouO, acum: s.acum || null }); log = nouO; } }
        } catch (e) { jurnal("socoteala: orizonturile lui " + id, e.message); }
      }
      loguri.push(log); peMoneda.push({ id, moneda: JurnalTrade.moneda(x.base), log });
    }
    const monedaAct = {}; for (const b of (act && Array.isArray(act.bots) ? act.bots : [])) monedaAct[String(b.id)] = JurnalTrade.moneda(b.baza);
    for (const id of activi) { try { await new Promise((r) => setTimeout(r, 700)); const v = await cere("/api/istoric-bot?action=semnale&bot=" + encodeURIComponent(id)); const l = v && v.semnale && v.semnale.log; if (Array.isArray(l) && l.length) { loguri.push(l); peMoneda.push({ id, moneda: monedaAct[id] || "?", log: l }); } } catch {} }
    socotealaLoguri = peMoneda;
    const peCod = SemnaleBot.socotealaToti(loguri);
    socotealaTaci = SemnaleBot.tacute(peCod); socotealaUltima = peCod;
    await trimite("/api/istoric-bot?action=socoteala", { la: Date.now(), boti: loguri.length, peCod });
    jurnal("socoteala:", cate(loguri.length, "bot", "boți") + ",", cate(Object.keys(peCod).length, "sfat", "sfaturi") + ",", cate(judecati, "judecată", "judecăți"), "la inchidere, tacute:", Object.keys(socotealaTaci).join(",") || "niciunul");
    socotealaLa = Date.now();
  } catch (e) { jurnal("socoteala ESEC", e.message); socotealaLa = Date.now() - 3600000 + 10 * 60000; }
  socotealaInLucru = false;
}
// v100.43 (I-468): frana contului - la 5 minute; peste prag, o alerta critica O DATA pe zi (ziua Romaniei). Pragurile din configurare.
let franaLa = 0;
// v100.175: cursul BNR de azi (lei pentru un dolar), ținut 6 ore - poza (câte bucăți) și contul întreg în lei îl folosesc ca pagina
let bnrMemo = { la: 0, v: null };
async function cursBnr() {
  if (!S.bnrDeCerut(bnrMemo, Date.now())) return bnrMemo.v;   /* v100.267 (auditul 29.10): pauza de 10 min după eșec și fără curs (450 de cereri în 5 h fără internet) */
  try { const d = await cere("/api/curs-bnr?an=" + new Date().getFullYear()), z = d && d.curs ? Object.keys(d.curs).sort() : []; if (z.length) bnrMemo = { la: Date.now(), v: { zi: z[z.length - 1], curs: d.curs[z[z.length - 1]], toate: d.curs } }; else bnrMemo.eroareLa = Date.now(); }
  catch (e) { jurnal("curs BNR", e.message); bnrMemo.eroareLa = Date.now(); }
  return bnrMemo.v;
}
async function usdPeLeuBnr() { const c = await cursBnr(); return c && c.curs > 0 ? 1 / c.curs : null; }
async function turaFrana() {
  if (Date.now() - franaLa < 5 * 60000) return;
  franaLa = Date.now();
  const cfg = await cere("/api/istoric-bot?action=config").catch(() => null), praguri = cfg && cfg.config && cfg.config.frana || null;
  const toti = await botiInchisiToti();
  if (!toti.complet) {
    jurnal("frana amanata: arhiva botilor n-a venit (ar fi judecat doar ultimii 10)");
    SR.noteazaTura(sanatate(), "frana", false, Date.now(), "arhiva boților n-a venit");
    // v100.175 (revizia v100.173): tăcerea nu e „totul e bine” - după 2 ore fără arhivă, o dată pe zi, spune că frâna nu poate judeca
    const mF = meta(), ziF = new Date(Obiceiuri.inceputZiRo(Date.now()) + 12 * 3600000).toISOString().slice(0, 10);
    if (!mF.franaFaraArhivaDe) { mF.franaFaraArhivaDe = Date.now(); scrieStare(); }
    else if (Date.now() - mF.franaFaraArhivaDe > 2 * 3600000 && mF.franaFaraArhivaZi !== ziF) {
      if (await trimiteAlerta(MesajeColector.franaFaraArhiva((Date.now() - mF.franaFaraArhivaDe) / 3600000), null, "frana-fara-arhiva")) { mF.franaFaraArhivaZi = ziF; scrieStare(); }
    }
    return;
  }
  { const mF = meta(); if (mF.franaFaraArhivaDe) { delete mF.franaFaraArhivaDe; scrieStare(); } }
  SR.noteazaTura(sanatate(), "frana", true, Date.now());
  const trades = JurnalTrade.din(toti.filter((x) => Number(x.closeTime) > Date.now() - 8 * 86400000));
  const act = await cereBotiPorniti(), f = Obiceiuri.frana({ trades, deschise: act && act.bots || [], acum: Date.now(), praguri });
  const m = meta(), zi = new Date(Obiceiuri.inceputZiRo(Date.now()) + 12 * 3600000).toISOString().slice(0, 10);
  // v100.267 (auditul 29.10): repetarea din ziua următoare abia de la 8 RO (pleca la 00:00, critic, în fiecare noapte); prima dată, oricând
  if (f.activa && S.repetaZilnicDeLa8(m.franaZi, zi, (Date.now() - Obiceiuri.inceputZiRo(Date.now())) / 3600000)) {
    if (await trimiteAlerta(MesajeColector.frana(f), null, "frana")) { m.franaZi = zi; scrieStare(); }
  }
  // v101.153: evaluările, pornirile cu frâna trasă, întrebarea despre pragul pe 7 zile - o cădere aici nu oprește frâna
  try { await turaComportament({ toti, act, praguri, f, cfgOk: !!cfg }); } catch (e) { jurnal("comportament", e.message); }
  // v101.158: raportul paginii Comportament din Radar - după evaluări, și fără canalul evaluărilor
  try { await turaPaginaComportament({ toti, act, praguri, f, cfgOk: !!cfg }); } catch (e) { jurnal("pagina comportament", e.message); }
}

// v101.153 (el, 31.10: „vreau mesaj pe Discord după fiecare bot închis: evaluare, ce am greșit, ce am făcut bine, sfaturi” + „da, toate 3”):
// din ACEEAȘI arhivă, aceiași boți activi și aceleași praguri ca frâna (zero cereri Pionex în plus), în canalul LUI separat:
// (A) fiecare bot închis, o dată - deciziile judecate cu ce se știa atunci, pe pragurile și istoria lui; (B) botul pornit cu frâna trasă;
// (C) frâna pe 7 zile trasă de peste 3 zile la rând ⇒ întrebarea despre prag. Starea în alerte-stare.json (meta().comportament).
var dovMemo = null;   // var: citit din tură (un `let` de modul ar da TDZ dacă tura pornește înaintea rândului)
var comportamentInLucru = false;   // revizia (I5): garda de reintrare, ca disciplinaInLucru / bandaLiveInLucru
var comportamentAmanat = null;   // v101.166 (I-827): motivul ultimei amânări (jurnalul doar la schimbare)
// v101.154: canalul evaluărilor stricat (webhook lipsă / greșit / șters) ⇒ o notă doar în Radar, o dată pe problemă; la revenire se închide
async function turaCanalEvaluari() {
  const p = canalEvaluari.problema(), m = meta();
  if (p && m.canalEvaluariAnuntat !== String(p.status)) { if (await trimiteAlerta(MesajeColector.canalEvaluariStricat(p.status), null, "canal-evaluari")) { m.canalEvaluariAnuntat = String(p.status); scrieStare(); } }
  else if (!p && m.canalEvaluariAnuntat) { delete m.canalEvaluariAnuntat; scrieStare(); jurnal("canalul evaluarilor merge din nou"); }
}
async function turaComportament({ toti, act, praguri, f, cfgOk }) {
  if (!canalEvaluari.legat || comportamentInLucru) return;   // revizia (I5): o tură lungă (Discord lent) nu pornește peste ea însăși
  // revizia (I2): pe citiri proaste nu se judecă nimic (configurarea picată ⇒ pragurile implicite; lista Pionex nulă ⇒ „al 8-lea” pare al
  // 3-lea) - boții rămân în fereastra de 24 h pentru tura următoare
  // v101.166 (I-827): lista nulă cu arhiva întreagă și fără boți știuți porniți lipsă = ZERO boți porniți (nu citire proastă) ⇒ evaluarea,
  // seara, oglinda și profitul merg pe arhivă; în jurnal doar când se schimbă motivul (510 rânduri „amanate” în 7 zile)
  const lp = Comportament.listaPornitilor(act, toti, meta().cunoscuti);
  if (!cfgOk || !lp.ok) { const mot = !cfgOk ? "configurarea n-a venit" : lp.motiv; if (comportamentAmanat !== mot) jurnal("evaluari amanate: " + mot); comportamentAmanat = mot; return; }
  if (comportamentAmanat) { jurnal("evaluari: reluate" + (lp.zero ? " (zero boți porniți, pe arhivă)" : "")); comportamentAmanat = null; }
  act = Object.assign({}, act, { bots: lp.boti });
  comportamentInLucru = true;
  try {
    const acum = Date.now(), m = meta(), st = m.comportament || (m.comportament = {});
    Comportament.initStare(st, acum);
    if (!st.legat && (await canalEvaluari.trimite(MesajeColector.legatEvaluari()))) { st.legat = acum; scrieStareAcum(); }
    const P = Obiceiuri.praguriFrana(praguri), zi = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest" }).format(new Date(acum));
    // dovezile (netul pe zi după numărul de boți, minutele) din TOATĂ istoria lui - o dată pe zi sau când își schimbă pragul
    if (!dovMemo || dovMemo.zi !== zi || dovMemo.prag !== P.boti) dovMemo = { zi, prag: P.boti, v: Comportament.dovezi(JurnalTrade.din(toti), P.boti) };
    const tr = JurnalTrade.din(toti.filter((x) => Number(x && x.closeTime) > acum - 60 * 86400000)), deschise = act.bots.filter((b) => b && b.activ !== false);
    // revizia (C1): motivul închiderii stă în buOrderData.reasonBy (arhiva compactă și pagina Pionex)
    const motive = new Map(toti.map((x) => [String((x && (x.strategyId || x.buOrderId)) || ""), Comportament.motivDin(x)]));
    const r = await regulaBanda(), banda = { dv: bandaMemo.v && bandaMemo.v.tabel ? Disciplina.regulaDin(bandaMemo.v.tabel, 0.5, 30) : null, r };
    // v101.154 (ideea 3): luna asta pe fiecare regulă - din jurnalul evaluărilor, o citire pe tură; fiecare evaluare se adaugă înainte de mesaj
    let luna = {}; try { luna = Comportament.lunaPeReguli(Comportament.dinJsonl(fs.readFileSync(path.join(DATA, "evaluari.jsonl"), "utf8")), acum); } catch { luna = {}; }
    // (B) întâi pornirile: frâna văzută ATUNCI (cu pierderea boților deschiși, ca alerta frânei), ținută ca instantaneu pentru evaluarea lui
    for (const b of Comportament.porniriNoi(deschise, st, acum)) {
      const fr = Obiceiuri.franaLaPornire({ id: b.id, pornit: Number(b.pornitLa) }, tr, P, deschise, true);
      if (fr.activa && !(await canalEvaluari.trimite(MesajeColector.pornitCuFrana(String(b.baza || "Botul").replace(/\.PERP$/, ""), String(b.directie || "").toLowerCase(), fr)))) break;
      st.porniri[String(b.id)] = { la: acum, f: Comportament.instantaneu(fr), moneda: String(b.baza || "Botul").replace(/\.PERP$/, ""), dir: String(b.directie || "").toLowerCase() || null }; scrieStareAcum();
    }
    // (A) fiecare bot închis, o dată - cu instantaneul de la pornire dacă a fost văzut pornind, altfel frâna socotită pe istorie
    const sariti = Comportament.preaVechi(tr, st, acum);
    if (sariti.length) { for (const t of sariti) st.evaluati[String(t.id)] = { inchis: t.inchis, sarit: true }; scrieStareAcum(); jurnal("evaluari: " + cate(sariti.length, "bot închis", "boți închiși") + " de peste 24 h, nejudecați (colectorul oprit sau arhiva lipsă)"); }
    let dovR = null, toateAx = null;   // Radar v100.360: dovezile regulilor (ținute minte pe cheia arhivei) - doar când e ceva de evaluat
    for (const t of Comportament.deEvaluat(tr, st, acum)) {
      const sn = st.porniri[String(t.id)], fr = sn && sn.f ? sn.f : Obiceiuri.franaLaPornire(t, tr, P, deschise);
      const ev = Comportament.evalueaza({ t, frana: fr, afaraOre: Comportament.oreAfara(stareAlerte[t.id], t.inchis), banda, dovezi: dovMemo.v, motiv: motive.get(String(t.id)) || null });
      // Radar v100.360: evaluarea pe două axe - față de ziua lui (media celorlalți boți porniți în aceeași zi) + regulile atinse cu starea lor
      try { if (!toateAx) { toateAx = JurnalTrade.din(toti); dovR = ComportamentDovezi.reguliDovezi(toateAx, P, deschise, acum); } ComportamentDovezi.cuAxe(ev, dovR, toateAx, P); }
      catch (e) { jurnal("evaluare pe doua axe", e.message); }
      Comportament.adaugaInLuna(luna, ev); ev.luna = Comportament.lunaPentru(luna, ev);
      const mEv = MesajeColector.evaluareBot(ev);
      if (!(await canalEvaluari.trimite(mEv))) break;
      Comportament.noteaza(st, t, ev, acum); scrieStareAcum();
      // jurnalul evaluărilor, în fișierul lui (pentru proba regulilor pe date noi); starea ține doar 3 zile. v101.158: și titlul + textul de pe
      // Discord (pagina Comportament le arată la fel), direcția
      try { fs.appendFileSync(path.join(DATA, "evaluari.jsonl"), JSON.stringify({ id: t.id, moneda: t.moneda, dir: t.dir || null, pornit: t.pornit, inchis: t.inchis, net: Math.round(ev.net * 100) / 100, verdict: ev.verdict, rele: ev.decizii.filter((d) => !d.ok).map((d) => d.cod), bune: ev.decizii.filter((d) => d.ok).map((d) => d.cod), versiune: VERSIUNE_COLECTOR, titlu: mEv.titlu, mesaj: mEv.mesaj }) + "\n"); } catch (e) { jurnal("evaluari.jsonl", e.message); }
      jurnal("evaluare " + t.moneda + ": " + ev.verdict + (ev.rele ? " (" + ev.decizii.filter((d) => !d.ok).map((d) => d.cod).join(", ") + ")" : ""));
    }
    // (C) frâna pe 7 zile trasă de peste 3 zile la rând ⇒ întrebarea; la prima rulare, șirul zilelor se ia din istorie (nu de la zero)
    if (!st.sapt) Comportament.pornesteSeriaSapt(st, Comportament.seriaSaptInapoi(tr, P, acum, Obiceiuri.frana), zi);
    const q = Comportament.pasPragSapt(st, f, zi, (acum - Obiceiuri.inceputZiRo(acum)) / 3600000);
    if (q.intreaba && (await canalEvaluari.trimite(MesajeColector.pragSaptIntrebare(f, q.zile)))) Comportament.marcheazaIntrebat(st, zi);
    // v101.155 (ideea 2): seara pe scurt - de la 22, o dată pe zi, din jurnalul evaluărilor; fără boți închiși azi ⇒ nimic
    const ora = (acum - Obiceiuri.inceputZiRo(acum)) / 3600000;
    if (Comportament.searaDatorata(st, acum, ora)) {
      let inr = []; try { inr = Comportament.dinJsonl(fs.readFileSync(path.join(DATA, "evaluari.jsonl"), "utf8")); } catch { inr = []; }
      const s = Comportament.searaZilei(inr, acum);
      if (!s || (await canalEvaluari.trimite(MesajeColector.searaPeScurt(s, P.boti)))) { st.seara = zi; scrieStareAcum(); }
    }
    // v101.155 (ideea 1): oglinda lunii - pe 1–3, de la 9, o dată: luna trecută față de cea dinainte, din TOATĂ arhiva (o dată pe lună)
    const og = Comportament.oglindaDatorata(st, acum, ora);
    if (og) {
      const toateTr = JurnalTrade.din(toti), oa = Comportament.oglindaLunii(toateTr, P, og.a, Obiceiuri.franaLaPornire, motive), ob = Comportament.oglindaLunii(toateTr, P, og.b, Obiceiuri.franaLaPornire, motive);
      if (!oa || !ob || (await canalEvaluari.trimite(MesajeColector.oglindaLunii(oa, ob, P.boti)))) { st.oglinda = og.a; scrieStareAcum(); }
    }
    // v101.156 (el, 31.10: „duminica, pe canalul ăsta, un raport de profitabilitate real … doar închise”): duminica de la 20, o dată - boții din
    // arhivă, Trading 212 din istoricul de acasă (aceleași cifre ca Jurnalul); istoricul T212 picat ⇒ se reîncearcă până la 23, apoi pleacă fără
    if (Profit.profitDatorat(st, acum, ora)) {
      const v = citesteVarsSigur(), cuT212 = !!(v.T212_API_KEY && v.T212_API_SECRET); let t212 = null;
      if (cuT212) { try { const h = await cere("/api/t212?action=istoric"); if (h && Array.isArray(h.umpleri)) t212 = StatisticaTrade.dinT212(T212.perechi(h.umpleri).inchise); } catch (e) { jurnal("profit t212", e.message); } }
      if (!cuT212 || t212 || ora >= 23) {
        const boti = StatisticaTrade.dinPionex(JurnalTrade.din(toti)).concat(StatisticaTrade.dinPionexAlte(JurnalTrade.alte(toti)));
        // v101.157 (ideile 1-2): costurile pe fiecare perioadă și cei mai buni / slabi 3 ai săptămânii, din aceleași liste ca netul
        const pb = Profit.profitPe(boti, acum), pt = t212 ? Profit.profitPe(t212, acum) : null, stare = !cuT212 ? "nelegat" : t212 ? "ok" : "lipsa";
        if (await canalEvaluari.trimite(MesajeColector.profitReal(pb, pt, stare, { costP: Profit.costuriPe(boti, acum), topP: Profit.topSapt(boti, acum, 3),
          costQ: t212 ? Profit.costuriPe(t212, acum) : null, topQ: t212 ? Profit.topSapt(t212, acum, 3) : null }))) { st.profit = zi; scrieStareAcum(); }
      }
    }
    Comportament.curata(st, acum); scrieStare();
  } finally { comportamentInLucru = false; }
}

// v101.158 (el, 31.10–01.11: „vreau să faci pagina dedicată în Radar pe comportament cu tot ce ți-am cerut”): raportul paginii Comportament,
// din ACEEAȘI arhivă, aceiași boți porniți și aceleași praguri ca frâna, după evaluările turei (scripts/lib/pagina-comportament.mjs). Pleacă
// doar când s-a schimbat ceva (fără „la”) sau la 15 min; istoria regulilor și istoricul Trading 212 o dată pe oră. Merge și fără canalul
// evaluărilor (pagina e în Radar); atunci pagina spune că evaluările nu se fac, nu „niciun bot”.
var paginaCo = { semn: null, trimisLa: 0, istoria: null, istoriaLa: 0, t212: null, t212La: 0 }, paginaCoInLucru = false;
async function turaPaginaComportament({ toti, act, praguri, f, cfgOk }) {
  // v101.166 (I-827): și la zero boți porniți (lista nulă, arhiva întreagă) raportul se reface - pagina nu mai rămâne înghețată
  const lp = Comportament.listaPornitilor(act, toti, meta().cunoscuti);
  if (paginaCoInLucru || !cfgOk || !lp.ok) return;
  act = Object.assign({}, act, { bots: lp.boti });
  paginaCoInLucru = true;
  try {
    const acum = Date.now(), P = Obiceiuri.praguriFrana(praguri), toate = JurnalTrade.din(toti), deschise = act.bots.filter((b) => b && b.activ !== false);
    const motive = new Map(toti.map((x) => [String((x && (x.strategyId || x.buOrderId)) || ""), Comportament.motivDin(x)]));
    const zi = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest" }).format(new Date(acum));
    if (!dovMemo || dovMemo.zi !== zi || dovMemo.prag !== P.boti) dovMemo = { zi, prag: P.boti, v: Comportament.dovezi(toate, P.boti) };
    if (acum - paginaCo.istoriaLa > 3600000) { paginaCo.istoria = Comportament.istoriaReguli(toate, P, acum, Obiceiuri.franaLaPornire, motive); paginaCo.istoriaLa = acum; }
    const v = citesteVarsSigur(), cuT212 = !!(v.T212_API_KEY && v.T212_API_SECRET);
    if (cuT212 && acum - paginaCo.t212La > 3600000) {
      paginaCo.t212La = acum;
      try { const h = await cere("/api/t212?action=istoric"); if (h && Array.isArray(h.umpleri)) paginaCo.t212 = StatisticaTrade.dinT212(T212.perechi(h.umpleri).inchise); }
      catch (e) { paginaCo.t212La = acum - 3600000 + 600000; jurnal("pagina comportament t212", e.message); }
    }
    const boti = StatisticaTrade.dinPionex(toate).concat(StatisticaTrade.dinPionexAlte(JurnalTrade.alte(toti))), t212 = cuT212 ? paginaCo.t212 : null;
    const profit = { p: Profit.profitPe(boti, acum), costP: Profit.costuriPe(boti, acum), topP: Profit.topSapt(boti, acum, 3), q: t212 ? Profit.profitPe(t212, acum) : null,
      costQ: t212 ? Profit.costuriPe(t212, acum) : null, topQ: t212 ? Profit.topSapt(t212, acum, 3) : null, stareT212: !cuT212 ? "nelegat" : t212 ? "ok" : "lipsa" };
    let inreg = []; try { inreg = Comportament.dinJsonl(fs.readFileSync(path.join(DATA, "evaluari.jsonl"), "utf8")); } catch { inreg = []; }
    const r = PaginaComportament.raportPagina({ acum, P, f, toate, deschise, motive, inreg, st: meta().comportament || {}, fl: Obiceiuri.franaLaPornire, dovezi: dovMemo.v,
      istoria: paginaCo.istoria, profit, banda: (bandaMemo.v && bandaMemo.v.tabel) || null, evaluariLegat: !!canalEvaluari.legat, versiune: VERSIUNE_COLECTOR,
      botiActivi: deschise.length });   // Radar v100.360: boții deschiși citiți acum (ultimInchis îl pune raportul din arhivă) - pagina nu mai cheamă Pionex pentru ele
    const semn = JSON.stringify(Object.assign({}, r, { la: 0 }));
    if (semn === paginaCo.semn && acum - paginaCo.trimisLa < 15 * 60000) return;
    await trimite("/api/istoric-bot?action=comportament", { comportament: r });
    paginaCo.semn = semn; paginaCo.trimisLa = acum;
  } finally { paginaCoInLucru = false; }
}

// v101.26 (pachetul 1): profilul monedei - barele de 1 h pe disc (data/istoric-1h), profilul in KV; profileMoneda il tin si aici
// (mutaGridul din tura il cere). Monedele: botii activi + inchisii din ultimele 60 de zile.
const ORE_DIR = path.join(DATA, "istoric-1h"); fs.mkdirSync(ORE_DIR, { recursive: true });
const PROFIL_STARE = path.join(DATA, "profil-stare.json");
let profilStare = {}; try { profilStare = JSON.parse(fs.readFileSync(PROFIL_STARE, "utf8")) || {}; } catch { profilStare = {}; }
const profileMoneda = new Map();
// revizia 01.10: la pornire, profilele de ieri (din profil-stare.json) - primele ture nu mai cad pe pragul fix
for (const [s, f] of Object.entries(profilStare.facute || {})) if (f && f.profil) profileMoneda.set(s, f.profil);
const fisOre = (s) => path.join(ORE_DIR, String(s).replace(/[^A-Z0-9_]/gi, "") + ".json");
// v101.215 (Radar v100.396, auditul 26.11 🟡): un bot fără monedă (baza goală / „-”, de pildă unul de semnal abia pornit) dădea „-_USDT_PERP”,
// cerut apoi la fiecare tură de profil și de rețea (eroare Pionex în jurnal). Doar simbolurile cu forma unei monede intră.
var SIMBOL_PERP_BUN = /^[A-Z0-9]{1,24}_USDT_PERP$/;   /* var: fără TDZ dacă o tură o cere înainte de rândul ăsta */
async function simboluriProfil() {
  const act = await cereBotiPorniti(), m = new Map();
  for (const b of (act && act.bots) || []) { const s = TabloBot.simboluri(b.baza, b.quote, b.simbolPionex).pionex; if (s && SIMBOL_PERP_BUN.test(s)) m.set(s, JurnalTrade.moneda(b.baza)); }
  /* v101.223 (Radar v100.407): moneda botului închis din baza lui, iar la boții de semnal (base „-”) din harta lor; fără ea ⇒ sărit (înainte
     „-” intra ca „-_USDT_PERP”) */
  const hs = semnalMonede();
  for (const x of (await botiInchisiToti()).filter((x) => Number(x.closeTime) > Date.now() - 60 * 86400000)) {
    const mo = SM.monedaBotInchis(x, hs); if (!mo) continue;
    const s = await simbolPerp(mo); if (s && !m.has(s)) m.set(s, mo);
  }
  return [...m].map(([simbol, moneda]) => ({ simbol, moneda }));
}
// v101.33 (actiunile T212, pachetul 3): socoteala Consilierului pe actiuni - o data pe zi (ora Romaniei): jurnalele tickerelor, judecate la 5
// zile de bursa pe barele zilnice, scrise inapoi, adunate pe motiv si lei -> KV socoteala-actiuni (Consilierul ordoneaza motivele dupa ea)
let socActZi = null, socActInLucru = false, socotealaAct = null;
let jurnaleActLoguri = [];   // v101.36: jurnalele Consilierului pe actiuni, pentru autopsia din raportul de duminica
async function turaSocotealaActiuni() {
  const zi = saptamanaRo(Date.now()).data;
  if (process.env.COLECTOR_FARA_T212 || socActInLucru || socActZi === zi) return;
  socActInLucru = true;
  try {
    const l = await cere("/api/istoric-bot?action=semneActLista"), jurnale = [], logActNou = [];
    for (const tk of (l && l.tickere) || []) {
      await new Promise((r) => setTimeout(r, 700));
      const v = await cere("/api/istoric-bot?action=semneAct&bot=" + encodeURIComponent(tk)).catch(() => null); let j = v && Array.isArray(v.log) ? v.log : [];
      if (j.some((e) => e && e.r !== 0 && e.r !== 1)) {
        try { const d = await cere("/api/t212?action=preturi&interval=1d&ticker=" + encodeURIComponent(tk)), nou = Consiliu.judecaActiune(j, bareTicker(d && d.randuri || [], tk), Date.now());
          if (JSON.stringify(nou) !== JSON.stringify(j)) { await trimite("/api/istoric-bot?action=semneAct", { bot: tk, log: nou }); j = nou; if (tk in jurnaleAct) jurnaleAct[tk] = nou; } } catch (e) { jurnal("socoteala actiuni", tk, e.message); }   // memoria pozei ia judecatile (altfel urmatoarea notare le-ar suprascrie)
      }
      jurnale.push(j); logActNou.push({ ticker: tk, log: j });
    }
    socotealaAct = Consiliu.socotealaActiuni(jurnale); jurnaleActLoguri = logActNou;
    await trimite("/api/istoric-bot?action=socotealaAct", { la: Date.now(), peCod: socotealaAct });
    socActZi = zi; jurnal("socoteala actiuni:", cate(jurnale.length, "ticker", "tickere") + ",", cate(Object.keys(socotealaAct).length, "motiv", "motive"));
  } catch (e) { jurnal("socoteala actiuni ESEC", e.message); }
  socActInLucru = false;
}
// v101.31 (actiunile T212, pachetul 1): profilul actiunii - noaptea (23:00-07:00 ora Romaniei, dupa inchiderea bursei SUA), o data pe zi pe
// ticker, doar pozitiile deschise + actiunile din idei (Yahoo limiteaza cererile); 2 ani de bare zilnice -> KV profil:<TICKER>
let profilActInLucru = false, profilActLa = 0;
async function turaProfilActiuni() {
  if (process.env.COLECTOR_FARA_T212 || profilActInLucru || Date.now() - profilActLa < 30 * 60000) return;
  const r = saptamanaRo(Date.now()); if (!(r.ora >= 23 || r.ora < 7)) return;
  profilActInLucru = true; profilActLa = Date.now();
  try {
    const tk = new Set();
    try { const p = await cere("/api/t212?action=pozitii"); for (const x of (p && p.pozitii) || []) if (x && x.ticker) tk.add(String(x.ticker)); } catch (e) { jurnal("profil actiuni: pozitii", e.message); }
    try { const i = await cere("/api/t212?action=idei"); for (const x of (i && i.idei && Array.isArray(i.idei.actiuni) ? i.idei.actiuni : [])) if (x && x.ticker) tk.add(String(x.ticker)); } catch (e) { jurnal("profil actiuni: idei", e.message); }
    const st = profilStare.actiuni || (profilStare.actiuni = {});
    let facute = 0;
    for (const t of tk) {
      if (st[t] === r.data) continue;
      await new Promise((rs) => setTimeout(rs, 1200));
      try {
        const d = await cere("/api/t212?action=preturi&interval=1d&ticker=" + encodeURIComponent(t));
        const p = ProfilMoneda.calculeaza(bareTicker(d && d.randuri || [], t), { piata: "actiuni", simbol: t, acum: Date.now() });
        if (p) { await trimite("/api/istoric-bot?action=profil", { simbol: t, profil: p }); facute++; }
        st[t] = r.data;
      } catch (e) { jurnal("profil actiuni", t, e.status === 404 ? "fara preturi (404)" : e.message); if (e.status === 404) st[t] = r.data; }
    }
    try { scrieAtomic(PROFIL_STARE, profilStare); } catch (e) { jurnal("profil-stare nescris", e.message); }
    if (facute) jurnal("profil actiuni:", facute, "din", tk.size);
  } catch (e) { jurnal("profil actiuni ESEC", e.message); }
  profilActInLucru = false;
}
let profilInLucru = false, profilLa = 0;
async function turaProfil() {
  if (profilInLucru || Date.now() - profilLa < 10 * 60000) return;
  profilInLucru = true; profilLa = Date.now();
  const ceas1h = ceasCereri();
  try {
    await turaProfilModul({ GridCalcul, ProfilMoneda, acum: Date.now(), cere: (c) => { ceas1h.dinCale(c); return cere(c); }, trimite, jurnal, profile: profileMoneda, stare: profilStare,
      pauza: (ms) => new Promise((r) => setTimeout(r, ms)), simboluri: simboluriProfil,
      trades: async () => JurnalTrade.din(await botiInchisiCompleti()),
      citesteBare: (s) => { try { return JSON.parse(fs.readFileSync(fisOre(s), "utf8")); } catch { return []; } },
      scrieBare: (s, r) => { try { scrieAtomic(fisOre(s), doarIncheiate(r, ceas1h.pentru(s))); } catch (e) { jurnal("bare 1h nescrise", s, e.message); } },
      // v101.28 (pachetul 2b): barele si in KV (ore:<SIMBOL>), compacte, pentru probabilitatile din fisa Grid
      trimiteOre: (s, r) => trimite("/api/istoric-bot?action=ore", { simbol: s, b: GridCalcul.bare(r).map((x) => [x.t, +x.o.toPrecision(6), +x.h.toPrecision(6), +x.l.toPrecision(6), +x.c.toPrecision(6)]) }),
      scrieStare: (st) => { try { scrieAtomic(PROFIL_STARE, st); } catch (e) { jurnal("profil-stare nescris", e.message); } } });
  } catch (e) { jurnal("profil ESEC", e.message); }
  profilInLucru = false;
}
// v101.27 (pachetul 2a): probabilitatile botilor activi, o data pe ora pe bot; jurnalul pe disc, calibrarea in KV
const PROB_FIS = path.join(DATA, "prob-jurnal.json");
let probStare = {}; try { probStare = JSON.parse(fs.readFileSync(PROB_FIS, "utf8")) || {}; } catch { probStare = {}; }
let probInLucru = false, probLa = 0;
const reteaUltim = {};   // v101.63 (A3): ultima cifră a rețelei pe bot (ieșirea în jos în 24 h), pentru fișierul Busolei
async function turaProbabilitati() {
  if (probInLucru || Date.now() - probLa < 5 * 60000) return;
  probInLucru = true; probLa = Date.now();
  const ceas1h = ceasCereri();
  try {
    const act = await cereBotiPorniti();
    const modele = modeleRetea(), mA = modeleArbori(), btc = modele || mA ? await bareBtc() : null;   // v101.56 (rețeaua neuronală); v101.63 (arborii)
    await turaProbabilitatiModul({ acum: Date.now(), boti: ((act && act.bots) || []).filter((b) => b && b.activ !== false), GridCalcul, Probabilitati, Dovada, TabloExtra, CurbaStop, cere: (c) => { ceas1h.dinCale(c); return cere(c); }, trimite, jurnal, stare: probStare, Retea, modele, btc, pornireDe: modele ? pornireDe(modele, btc) : null,
      Arbori, modeleArbori: mA, pornireArboriDe: mA ? pornireArboriDe(mA, btc) : null,
      // revizia 04.10 (🔴1/🟡2): forma §5 din funcția pură (cheiaBusola era un const din scriePentruBusola ⇒ ReferenceError, prins de catch-ul rețelei)
      noteazaRetea: (b, rt) => { const m = modele && modele["atinge-24"], vd = m && Retea.verdict(m, Date.now()); const l = intrariRetea({ Busola, b, rt, dovedita: !!(vd && vd.dovedita), acum: Date.now() }); if (l.length) reteaUltim[b.id] = l; else delete reteaUltim[b.id]; },
      simbolDe: (b) => TabloBot.simboluri(b.baza, b.quote, b.simbolPionex).pionex,
      planDe: async (id) => { try { const p = await cere("/api/istoric-bot?action=plan&bot=" + encodeURIComponent(id)); return p && p.plan && !p.plan.proba ? p.plan : null; } catch { return null; } },
      citesteBare: (s) => { try { return JSON.parse(fs.readFileSync(fisOre(s), "utf8")); } catch { return []; } },
      scrieBare: (s, r) => { try { scrieAtomic(fisOre(s), doarIncheiate(r, ceas1h.pentru(s))); } catch (e) { jurnal("bare 1h nescrise", s, e.message); } },
      scrieStare: (st) => { try { scrieAtomic(PROB_FIS, st); } catch (e) { jurnal("prob-jurnal nescris", e.message); } },
      pauza: (ms) => new Promise((r) => setTimeout(r, ms)) });
  } catch (e) { jurnal("probabilitati ESEC", e.message); }
  probInLucru = false;
}
// v101.56 (rețeaua neuronală, livrarea 1): antrenorul de noapte (retea/antreneaza.mjs, proces separat), modelele de pe disc pentru 🧠,
// BTC pentru „acum” (pagina nouă din Pionex + depozitul de 400 de zile), rezultatul tău la pornire (o dată pe bot și pe model)
const RETEA_DIR = path.join(DATA, "retea"), RETEA_ORE = path.join(RETEA_DIR, "ore"), RETEA_STARE = path.join(RETEA_DIR, "stare.json"), RETEA_ACUM = path.join(RETEA_DIR, "porneste-acum");
fs.mkdirSync(RETEA_ORE, { recursive: true });
const RETEA_ZILE = path.join(RETEA_DIR, "zile"); fs.mkdirSync(RETEA_ZILE, { recursive: true });   // v101.64 (L2): barele zilnice ale acțiunilor
// v101.65 (ideea 2): barele zilnice ale unui ticker pe disc, unite peste cele vechi (pe „time”, 2 ani) - noaptea (tura rețelei) și dimineața
// (tura ideilor, ~100 de tickere aduse oricum pentru idei); rânduri goale = nimic de scris (un ticker picat nu golește fișierul); true dacă a scris
function scrieZileTicker(tk, randuri) {
  if (!Array.isArray(randuri) || !randuri.length) return false;
  try { const f = path.join(RETEA_ZILE, String(tk).replace(/[^A-Z0-9_.-]/gi, "") + ".json"); scrieAtomic(f, { la: Date.now(), randuri: unesteZile(citesteJson(f, null), randuri) }); return true; }
  catch (e) { jurnal("zile: nescrise", tk, e.message); return false; }
}
let reteaStare = {}; try { reteaStare = JSON.parse(fs.readFileSync(RETEA_STARE, "utf8")) || {}; } catch { reteaStare = {}; }
reteaStare.inLucru = false;
const reteaFis = (s) => path.join(RETEA_ORE, String(s).replace(/[^A-Z0-9_]/gi, "") + ".json");
const citesteJson = (f, impl) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return impl; } };
const peDisc = {};
function dinDisc(f) { try { const m = fs.statSync(f).mtimeMs; if (!peDisc[f] || peDisc[f].m !== m) peDisc[f] = { m, v: JSON.parse(fs.readFileSync(f, "utf8")) }; return peDisc[f].v; } catch { return null; } }
function modeleRetea() { const x = dinDisc(path.join(RETEA_DIR, "modele.json")); return x && x.versiune === Retea.VERSIUNE && x.modele && Object.keys(x.modele).length ? x.modele : null; }
function modeleArbori() { const x = dinDisc(path.join(RETEA_DIR, "modele-arbori.json")); return x && x.versiune === Arbori.VERSIUNE && x.modele && Object.keys(x.modele).length ? x.modele : null; }   // v101.63
let btcViu = { la: 0, b: null };
async function bareBtc() {
  if (btcViu.b && Date.now() - btcViu.la < 50 * 60000) return btcViu.b;
  let viu = []; try { const k = await cere("/api/market?type=pionex_klines&symbol=BTC_USDT_PERP&interval=60M&limit=500"); viu = k && k.data && Array.isArray(k.data.klines) ? k.data.klines : []; } catch {}
  btcViu = { la: Date.now(), b: GridCalcul.bare(viu.concat(citesteJson(reteaFis("BTC_USDT_PERP"), []))) };   // pagina vie întâi: bara ei închisă bate bara în curs din depozit
  return btcViu.b;
}
// revizia finală (I7): rezultatul „la pornire” se socotește doar cu un model antrenat ÎNAINTE de pornire și rămâne înghețat pe bot (modelele
// de mai târziu au văzut ce a urmat); (C1) cu suma de PORNIRE (investit), nu cu cea de la închidere
function pornireDe(modele, btc) {
  return (b, bare) => {
    const cache = reteaStare.pornire || (reteaStare.pornire = {}); if (cache[b.id] && typeof cache[b.id].p === "number") return cache[b.id];
    const g = TabloExtra.geometrieBot(b), r = Retea.pentruPornire(modele, { moneda: JurnalTrade.moneda(b.baza), dir: String(b.directie || "").toLowerCase(), levier: b.levier, jos: b.gridJos, sus: b.gridSus, pasNet: g ? g.netPct : null, investit: b.investit, pornit: b.pornitLa }, bare, btc, dinDisc(path.join(RETEA_DIR, "boti.json")) || []);
    if (r) { cache[b.id] = r; try { scrieAtomic(RETEA_STARE, reteaStare); } catch {} }
    return r;
  };
}
// v101.63 (arborii): rezultatul „la pornire” cu arborii - aceeași regulă (doar modelul antrenat ÎNAINTE de pornire, înghețat pe bot)
function pornireArboriDe(modele, btc) {
  return (b, bare) => {
    const cache = reteaStare.pornireArbori || (reteaStare.pornireArbori = {}); if (cache[b.id] && typeof cache[b.id].p === "number") return cache[b.id];
    const g = TabloExtra.geometrieBot(b), r = Arbori.pentruPornire(modele, { moneda: JurnalTrade.moneda(b.baza), dir: String(b.directie || "").toLowerCase(), levier: b.levier, jos: b.gridJos, sus: b.gridSus, pasNet: g ? g.netPct : null, investit: b.investit, pornit: b.pornitLa }, bare, btc, dinDisc(path.join(RETEA_DIR, "boti.json")) || []);
    if (r) { cache[b.id] = r; try { scrieAtomic(RETEA_STARE, reteaStare); } catch {} }
    return r;
  };
}
// v100.272 (ideile auditului 29.10, felia 5): antrenorii (procese separate, până la 50 / 35 de minute) se opresc când iese colectorul (semnal,
// livrare, excepție) - nu rămân să scrie modele în urma lui. Pe Windows libuv îi oprea oricum (job object, verificat 30.10); acum explicit și în jurnal
const antrenori = S.registruCopii();
function opresteAntrenorii() { try { const o = antrenori.opresteToti(); if (o.length) jurnal("antrenorii opriți la ieșirea colectorului: " + o.join(", ")); } catch {} }
process.on("exit", opresteAntrenorii);
function pornesteAntrenorul() {
  return new Promise((gata) => {
    const t0 = Date.now(), c = spawn(process.execPath, [path.join(RAD, "retea", "antreneaza.mjs"), "--buget-min", "45"], { cwd: RAD, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    antrenori.adauga(c, "rețeaua");
    try { os.setPriority(c.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {}
    const rand = (x) => String(x).split(/\r?\n/).filter(Boolean).forEach((l) => jurnal("retea:", l.slice(0, 300)));
    c.stdout.on("data", rand); c.stderr.on("data", rand);
    const ceas = setTimeout(() => { jurnal("retea: antrenorul oprit după 50 de minute"); try { c.kill(); } catch {} }, 50 * 60000);   /* v101.64 (ideea 2): 45 de minute buget - țintele T212 în plus, iar lunile rejudecate încăpeau greu în 30 */
    c.on("error", (e) => { clearTimeout(ceas); jurnal("retea: antrenorul nu pornește", e.message); gata({ cod: -1, minute: 0 }); });
    c.on("exit", (cod) => { clearTimeout(ceas); gata({ cod: cod === null ? -1 : cod, minute: Math.round((Date.now() - t0) / 60000) }); });
  });
}
// v101.63: antrenorul arborilor (retea/antreneaza-arbori.mjs, JS curat) - proces separat, prioritate scăzută, oprit la 35 de minute, ca al rețelei
function pornesteAntrenorArbori() {
  return new Promise((gata) => {
    const t0 = Date.now(), c = spawn(process.execPath, [path.join(RAD, "retea", "antreneaza-arbori.mjs"), "--buget-min", "30"], { cwd: RAD, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    antrenori.adauga(c, "arborii");
    try { os.setPriority(c.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {}
    const rand = (x) => String(x).split(/\r?\n/).filter(Boolean).forEach((l) => jurnal("arbori:", l.slice(0, 300)));
    c.stdout.on("data", rand); c.stderr.on("data", rand);
    const ceas = setTimeout(() => { jurnal("arbori: antrenorul oprit după 35 de minute"); try { c.kill(); } catch {} }, 35 * 60000);
    c.on("error", (e) => { clearTimeout(ceas); jurnal("arbori: antrenorul nu pornește", e.message); gata({ cod: -1, minute: 0 }); });
    c.on("exit", (cod) => { clearTimeout(ceas); gata({ cod: cod === null ? -1 : cod, minute: Math.round((Date.now() - t0) / 60000) }); });
  });
}
// v100.356 (I-895, el: „fă tot”): partea nevăzută a lumânării (I-888) re-măsurată o dată la 30 de zile, NOAPTEA (02–05, după antrenori), ca proces
// separat cu prioritate scăzută (scripts/cercetare-v100355-lumanarea.mjs --ce=lunar: ~1.200 de cereri Binance cu respiro, ~80 MB șterși după);
// rezultatul în data/nevazut.json ⇒ KV (mc-verdict.nevazut) ⇒ pagina (GridProba.puneNevazut). Picată ⇒ încearcă din nou peste cel puțin 20 h.
const NEVAZUT_F = path.join(DATA, "nevazut.json"), NEVAZUT_PRIMA = Date.UTC(2026, 10, 17); let nevazutInLucru = false;
function citesteNevazut() { try { const o = JSON.parse(fs.readFileSync(NEVAZUT_F, "utf8")); return o && o.m15 && o.h1 && o.la ? o : null; } catch { return null; } }
async function turaNevazutLunar() {
  const acum = Date.now(), n = citesteNevazut(), ultima = n && Number(n.pana) > 0 ? Number(n.pana) : NEVAZUT_PRIMA;
  if (process.env.COLECTOR_FARA_NEVAZUT || nevazutInLucru || !eNoapte(acum) || reteaStare.inLucru || antrenori.vii().length || acum - ultima < 30 * 86400000 || acum - (Number(ritm.nevazutIncercat) || 0) < 20 * 3600000) return;
  nevazutInLucru = true; tineRitm("nevazutIncercat", acum);
  try {
    const r = await new Promise((gata) => {
      const c = spawn(process.execPath, [path.join(RAD, "scripts", "cercetare-v100355-lumanarea.mjs"), "--ce=lunar", "--iesire=" + NEVAZUT_F], { cwd: RAD, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
      antrenori.adauga(c, "partea nevăzută"); try { os.setPriority(c.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {}
      const rand = (x) => String(x).split(/\r?\n/).filter(Boolean).forEach((l) => { if (/^(NEVAZUT|EȘEC|universul|monede:)/.test(l) || /Binance a cerut/.test(l)) jurnal("nevăzut:", l.slice(0, 300)); });
      c.stdout.on("data", rand); c.stderr.on("data", rand);
      const ceas = setTimeout(() => { jurnal("nevăzut: oprit după 90 de minute"); try { c.kill(); } catch {} }, 90 * 60000);
      c.on("error", (e) => { clearTimeout(ceas); gata({ cod: -1, e: e.message }); });
      c.on("exit", (cod) => { clearTimeout(ceas); gata({ cod }); });
    });
    jurnal("partea nevăzută a lumânării: " + (r.cod === 0 && citesteNevazut() ? "re-măsurată (" + citesteNevazut().la + ")" : "nereușită (cod " + r.cod + (r.e ? ", " + r.e : "") + "), reîncerc peste cel puțin 20 h"));
  } finally { nevazutInLucru = false; }
}
async function turaReteaColector() {
  const forta = fs.existsSync(RETEA_ACUM); if (forta) { try { fs.unlinkSync(RETEA_ACUM); } catch {} }
  const ceas1h = ceasCereri();
  await turaReteaModul({ acum: Date.now(), stare: reteaStare, forta, eNoapte, ziRo: (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest" }).format(new Date(t)),
    simboluri: [...new Set(Object.values(simbolPeMoneda()).concat(["BTC_USDT_PERP"]))],
    cereKlines: (s, end) => { if (!end) ceas1h.noteaza(s); return cere("/api/market?type=pionex_klines&symbol=" + encodeURIComponent(s) + "&interval=60M&limit=500" + (end ? "&endTime=" + end : "")); },
    pauza: (ms) => new Promise((r) => setTimeout(r, ms)),
    citesteOre: (s) => citesteJson(reteaFis(s), []).concat(citesteJson(fisOre(s), [])),
    scrieOre: (s, r) => { try { scrieAtomic(reteaFis(s), doarIncheiate(r, ceas1h.pentru(s))); } catch (e) { jurnal("retea: ore nescrise", s, e.message); } },
    boti: async () => { const h = simbolPeMoneda(); return JurnalTrade.din(await botiInchisiCompleti()).map((t) => ({ id: t.id, moneda: t.moneda, simbol: h[t.moneda] || null, dir: t.dir, levier: t.levier, jos: t.jos, sus: t.sus, pasNet: t.pasNet, pus: t.pus, investit: t.investit, net: t.net, pornit: t.pornit, inchis: t.inchis })); },   // revizia finală (I6): toți boții (rata ta e pe toți)
    scrieBoti: (l) => scrieAtomic(path.join(RETEA_DIR, "boti.json"), l),
    // v101.64 (L2): barele zilnice ale acțiunilor - universul: pozițiile deschise, ideile de azi (și restul, și revenirile), lista lui, acțiunile tranzacționate în ultimii 2 ani; + perechile închise
    tickereZile: async () => {
      const t = new Set();
      try { const p = await cere("/api/t212?action=pozitii"); for (const x of (p && Array.isArray(p.pozitii) ? p.pozitii : [])) if (x && x.ticker) t.add(String(x.ticker)); } catch {}
      try { const i = await cere("/api/t212?action=idei"); const id = i && i.idei; for (const x of [].concat((id && id.actiuni) || [], (id && id.restul) || [], (id && id.reveniri) || [])) if (x && x.ticker) t.add(String(x.ticker)); for (const s of (i && Array.isArray(i.lista) ? i.lista : [])) t.add(String(s).replace(/\./g, "-") + "_US_EQ"); } catch {}
      try { const h = await cere("/api/t212?action=istoric"); const de = Date.now() - 2 * 365 * 864e5; for (const x of T212.perechi((h && h.umpleri) || []).inchise) if (x && x.ticker && x.inchis >= de) t.add(String(x.ticker)); } catch {}
      return [...t].filter((x) => /_US_EQ$/.test(x));
    },
    cereZile: (tk) => cere("/api/t212?action=preturi&interval=1d&ticker=" + encodeURIComponent(tk)),
    scrieZile: scrieZileTicker,   // v101.65 (ideea 2): aceeași funcție ca în tura ideilor
    vechimeZile: (tk) => { const j = citesteJson(path.join(RETEA_ZILE, String(tk).replace(/[^A-Z0-9_.-]/gi, "") + ".json"), null); return (j && Number(j.la)) || 0; },   // revizia (🟡3): rotația tickerelor
    tradeuri: async () => { const h = await cere("/api/t212?action=istoric"); return T212.perechi((h && h.umpleri) || []).inchise; },
    scrieTradeuri: (l) => scrieAtomic(path.join(RETEA_DIR, "trade-uri.json"), l),
    porneste: pornesteAntrenorul, citesteModele: () => citesteJson(path.join(RETEA_DIR, "modele.json"), null), trimite, jurnal,
    pornesteArbori: pornesteAntrenorArbori, citesteModeleArbori: () => citesteJson(path.join(RETEA_DIR, "modele-arbori.json"), null),   // v101.63
    scrieStare: (st) => { try { scrieAtomic(RETEA_STARE, st); } catch {} } });
}
// v101.58 (reveniri + short, 03.10): o dată pe zi, de la 8:00 ora României - istoricul listelor de monede (depozitul de 1 h + boții lui)
// și urmărirea lor; starea (ziua făcută) în data/sugestii-stare.json
const SUG_STARE = path.join(DATA, "sugestii-stare.json");
let sugStare = {}; try { sugStare = JSON.parse(fs.readFileSync(SUG_STARE, "utf8")) || {}; } catch { sugStare = {}; }
let sugInLucru = false;
/* v101.221 (Radar v100.405, I-995; el, 05.12: „5 fa”): „toată lista” - fișierul coșului pe zi (data/toata-lista), barele din data/pionex-1h (aceleași ca
   Oscilo, prin klines1hDisc), cererile cu lacătul Oscilo (osciloStare.inLucru: cât lucrează una, cealaltă nu cere). Un obiect nou pe tură (barele ținute
   în memorie doar cât ține tura). Regulile: docs/cercetare/2026-12-05-toata-lista.md. var: citit la rulare, fără TDZ */
var TOATA_LISTA_DIR = path.join(DATA, "toata-lista");
function toataListaTura() {
  return depoziteToataLista({ dir: TOATA_LISTA_DIR, fs, path, scrieAtomic, copieBak, citesteCuBak, jurnal, klines: (s) => klines1hDisc(s),
    citesteBare: (s) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, "pionex-1h", String(s).replace(/[^A-Z0-9_]/gi, "") + ".json"), "utf8")); } catch { return null; } },
    lacat: { ia: () => { if (osciloStare.inLucru) return false; osciloStare.inLucru = true; return true; }, lasa: () => { osciloStare.inLucru = false; } },
    simboluri: () => simboluriPerpLista(), G: GridCalcul, GC: GridClasament, EXCLUSE });
}
async function turaSugestiiColector() {
  if (sugInLucru) return;
  sugInLucru = true;
  try {
    const z = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
    const g = (k) => (z.find((x) => x.type === k) || {}).value;
    await turaSugestiiModul({ acum: Date.now(), zi: g("year") + "-" + g("month") + "-" + g("day"), ora: Number(g("hour")), stare: sugStare, Reveniri, Idei, G: GridCalcul, registru: registruVf,
      simboluriDepozit: () => { try { return [...new Set(fs.readdirSync(RETEA_ORE).concat(fs.readdirSync(ORE_DIR)).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, "")))].filter((s) => s !== "BTC_USDT_PERP"); } catch { return []; } },
      bare1h: (s) => { const m = new Map(); for (const r of citesteJson(reteaFis(s), []).concat(citesteJson(fisOre(s), []))) { const t = Number(r && r.time); if (Number.isFinite(t)) m.set(t, { t, o: +r.open, h: +r.high, l: +r.low, c: +r.close }); } return [...m.values()].sort((a, b) => a.t - b.t); },
      boti: async () => citesteJson(path.join(RETEA_DIR, "boti.json"), []), cere, trimite, jurnal, scrieStare: (st) => { try { scrieAtomic(SUG_STARE, st); } catch {} },
      toataLista: toataListaTura() });   /* v101.221 (I-995) */
  } catch (e) { jurnal("sugestii ESEC", SR.motivEroare(e)); }   // v100.333: cauza reală (UND_ERR_SOCKET, ECONNRESET…), nu doar „fetch failed”; tura se reia singură în 30 min
  sugInLucru = false;
}
// v101.28 (I-469): cazurile din arhiva (ce se stia la pornire + cum s-a terminat) -> KV cazuri, o data pe zi (ziua Romaniei).
// Starea de la pornire din barele de 1 h de pe disc (doar monedele cu profil; LIT->LIGHTER si alti tickeri redenumiti raman fara stare).
// moneda -> simbolul Pionex, din profilurile facute (v101.30: comun cazurilor si perechilor)
function simbolPeMoneda() {
  const harta = {};
  for (const s of Object.keys(profilStare.facute || {})) if (SIMBOL_PERP_BUN.test(s)) harta[JurnalTrade.moneda(s.replace(/_USDT_PERP$/, ""))] = s;   /* v101.215: fără „-_USDT_PERP” rămas pe disc */
  // perechea reala simbol -> moneda din lista profilului (LIT_USDT_PERP = LIGHTER, PUMP = PUMPFUN) bate numele fisierului
  for (const x of (profilStare.lista && profilStare.lista.v) || []) if (x && x.simbol && x.moneda && SIMBOL_PERP_BUN.test(x.simbol)) harta[x.moneda] = x.simbol;
  return harta;
}
// v101.30 (I-477): perechile reale vs estimarea fisei - o data pe ora: fiecare bot activ fara estimare (15M de dinaintea pornirii), cel mult 15
// boti inchisi din ultimele 24 de zile (au 7 zile de 15M inainte de pornire in cele ~31 aduse), apoi factorul pe moneda din botii inchisi
// tinuti cel putin 6 h -> KV perechi-est (pe bot) si perechi-corectie (pe moneda, de la 10 boti)
let perechiLa = 0, perechiInLucru = false, perechiEst = null, perechiCor = {};
/* v101.220 (I-993 (6)): copia pachetului perechiEst, scrisă după fiecare POST reușit; o folosește doar pornirea, când KV-ul și-a pierdut cheia (var: TDZ) */
var PERECHI_COPIE_F = path.join(DATA, "perechi-est-copie.json");
function citesteCopiePerechi() { try { return JSON.parse(fs.readFileSync(PERECHI_COPIE_F, "utf8")); } catch { return null; } }
async function turaPerechi() {
  if (perechiInLucru || Date.now() - perechiLa < 3600000) return;
  perechiInLucru = true; perechiLa = Date.now();
  try {
    // revizia 01.10 (I2): o citire picata NU porneste de la {} - altfel primul POST ar sterge estimarile adunate in saptamani
    /* v101.220 (I-993 (1)+(6)): citit:false sau gol fără gol:true ⇒ necitit; KV gol + copia de pe disc plină ⇒ copia, cu un rând în jurnal și un mesaj */
    if (!perechiEst) {
      const v = await cere("/api/istoric-bot?action=perechiEst"), p = Perechi.pornire(v, citesteCopiePerechi()); if (!p) throw new Error("perechi-est necitit - nu pornesc de la zero");
      perechiEst = p.est; if (p.sursa === "copie") { jurnal("perechi: cheia lipsea din KV - pornesc din copia de pe disc:", cate(Object.keys(p.est).length, "estimare", "estimări")); anuntaMesaj(MesajeColector.perechiDinCopie(Object.keys(p.est).length)).catch((e) => jurnal("alerta perechi", e.message)); }
    }
    let noi = 0;
    const estDe = async (id, simbol, o) => { const e = Perechi.estimare(GridCalcul.bare(await lumanari15M(simbol)), o); perechiEst[id] = { simbol, peZi: e.peZi ?? null, zile: e.zile ?? null, eroare: e.eroare || null, la: Date.now(), pornit: Number(o.pornit) || null }; noi++; };
    const act = await cereBotiPorniti();
    for (const b of (act && act.bots) || []) {
      if (perechiEst[b.id]) continue;
      const x = (b.brut && b.brut.buOrderData) || {};
      try { await estDe(String(b.id), TabloBot.simboluri(b.baza, b.quote, b.simbolPionex).pionex, { pornit: Number(b.pornitLa), jos: Number(x.bottom ?? b.gridJos), sus: Number(x.top ?? b.gridSus), linii: Number(x.row), dir: String(b.directie || "").toLowerCase(), levier: Number(b.levier) || 1, pretPornire: Number(x.initPrice) }); }
      catch (e) { jurnal("perechi", b.id, e.message); }
    }
    // constatarea de pe viu: arhiva botilor inchisi n-are numarul de perechi -> il notam la fiecare vedere a botului activ; la inchidere
    // ramane ultima vedere. Factorul pe moneda se face din botii care nu mai sunt activi (estimarile pe inchisii vechi n-ar avea perechi).
    const activi = ((act && act.bots) || []).map((b) => ({ id: String(b.id), perechi: Number(b.ordinePerechi), pornit: Number(b.pornitLa) }));
    Perechi.noteaza(perechiEst, activi, Date.now());
    /* v101.220 (Radar v100.404, el: „FA TOT PLUS IDEI”): tăierea după MĂRIME, la 70% din plafonul pachetului (sub pragul de 75% al alertei „aproape de
       plafon”), în locul celei la 6.000 de intrări: pe plafonul de 64 KB trimiterea a picat de 992 de ori din 27.11, fără nicio alertă */
    /* revizia (04.12): lista Pionex nulă / trunchiată (ca în comportament.mjs și tura-trei-la-rand.mjs) ⇒ activii nu se știu ⇒ fără tăiere */
    const listaIntreaga = !(act && act.probleme && (act.probleme.listaNula || act.probleme.trunchiat));
    const activiId = new Set(activi.map((a) => a.id)), taiate = Perechi.taie(perechiEst, listaIntreaga ? activiId : null, Math.floor(0.7 * plafonIstoricBot("perechiEst")));
    if (taiate) jurnal("perechi: tăiate", cate(taiate, "estimare veche", "estimări vechi"), "de boți închiși (pachetul trecea de 70% din plafon)");
    const corectie = {}, fct = Perechi.factori(perechiEst, activiId);
    for (const s of Object.keys(fct)) corectie[s] = { ...fct[s], la: Date.now() };
    perechiCor = corectie;
    await trimite("/api/istoric-bot?action=perechiEst", { est: perechiEst });
    try { scrieAtomic(PERECHI_COPIE_F, { la: Date.now(), est: perechiEst }); } catch (e) { jurnal("perechi copie", e.message); }   /* v101.220 (I-993 (6)): ce are acum KV-ul */
    await trimite("/api/istoric-bot?action=perechiCorectie", { corectie });
    SR.noteazaTura(sanatate(), "perechi", true, Date.now());   /* v101.220 (I-993 (3)): 24 h fără reușită ⇒ „🩺 colectorul”, ca celelalte 12 ture (27.11–04.12: 7 zile tăcute) */
    jurnal("perechi:", cate(noi, "estimare nouă", "estimări noi") + ",", cate(Object.keys(corectie).filter((s) => corectie[s].factor).length, "monedă", "monede"), "cu factor din", Object.keys(corectie).length);
  } catch (e) { jurnal("perechi ESEC", SR.motivEroare(e)); SR.noteazaTura(sanatate(), "perechi", false, Date.now(), SR.motivEroare(e)); perechiLa = Date.now() - 50 * 60000; }   // reincerc peste ~10 min
  perechiInLucru = false;
}
// v101.69 (el: „fă 5”): barele de 1 h pentru ARHIVA boților - toate monedele, de la cel mai vechi bot (măsurătorile pe arhivă prindeau doar 528
// din 2.214 boți). Noaptea, 400 de cereri pe tură, reluat; fișiere separate (profilul monedei rămâne pe istoric-1h, 6 luni). Planul: planArhiva.
const ORE_ARHIVA_DIR = path.join(DATA, "istoric-1h-arhiva"); fs.mkdirSync(ORE_ARHIVA_DIR, { recursive: true });
const ARHIVA_ORE_STARE = path.join(DATA, "arhiva-ore-stare.json");
const fisArhiva = (m) => path.join(ORE_ARHIVA_DIR, String(m).replace(/[^A-Z0-9_]/gi, "") + ".json");
const citesteArhiva = (m) => citesteJson(fisArhiva(m), []);
// v101.167 (06.11.2026, ECONNRESET / timeout-urile de pe VPS): barele unei monede pentru o tură, citite O DATĂ pe monedă. Înainte `bareDe`
// recitea și reîmbina fișierele la fiecare trade (2.428) ⇒ disciplina ținea bucla SINCRON 44 s (2,9 s cu cache, rezultat identic - măsurat
// pe VPS, scratchpad banda-durata-vps.mjs); folosit de disciplina banda și de cazuri.
function bareArhivaPeTura(harta) {
  const memo = new Map();
  return (m) => {
    if (memo.has(m)) return memo.get(m);
    const ore = harta[m] ? citesteJson(fisOre(harta[m]), []) : [], u = GridCalcul.imbinaRanduri(citesteArhiva(m), ore, 0), b = u.length ? GridCalcul.bare(u) : null;
    memo.set(m, b);
    return b;
  };
}
// v101.167: barele se încarcă ÎNAINTEA calculului, câte o monedă, cu un pas buclei între ele (citirea fișierelor ~2 s pe VPS) ⇒ calculul
// propriu-zis ține bucla ~0,1 s (măsurat pe VPS: 43,6 s ⇒ 3,3 s de la zero, 0,14 s cu barele încărcate; rezultat identic)
async function preincarcaBare(bareDe, monede) {
  for (const m of new Set(monede)) { bareDe(m); await new Promise((gata) => setImmediate(gata)); }
}
let arhivaOreInLucru = false;
async function turaArhivaOre() {
  if (!eNoapte(Date.now())) return;
  if (arhivaOreInLucru) return;
  arhivaOreInLucru = true;
  try {
    const st = citesteJson(ARHIVA_ORE_STARE, {}), harta = simbolPeMoneda();
    const r = await turaArhivaOreModul({ acum: Date.now(), trades: async () => JurnalTrade.din(await botiInchisiCompleti()),
      primaBaraAcum: (m) => { if (!harta[m]) return null; const o = citesteJson(fisOre(harta[m]), []), t = Number(o[0] && o[0].time); return Number.isFinite(t) ? t : null; },
      simbolPentru: async (m) => harta[m] || simbolPerp(m), citeste: citesteArhiva,
      scrie: (m, rr) => { try { scrieAtomic(fisArhiva(m), rr); } catch (e) { jurnal("arhiva 1h nescrisa", m, e.message); } },
      cere, pauza: (ms) => new Promise((res) => setTimeout(res, ms)), jurnal, stare: st,
      scrieStare: (s) => { try { scrieAtomic(ARHIVA_ORE_STARE, s); } catch (e) { jurnal("arhiva 1h: starea nescrisa", e.message); } }, buget: 400, GridCalcul });
    jurnal("arhiva 1h: " + TextRo.cate(r.cereri, "cerere", "cereri") + " · gata " + r.gata + " din " + TextRo.cate(r.plan, "monedă", "monede"));
    if (r.cereri > 0) profilStare.cazuriZi = null;   // bare noi ⇒ cazurile se refac chiar în noaptea asta, nu abia mâine
  } catch (e) { jurnal("arhiva 1h ESEC", e.message); }
  arhivaOreInLucru = false;
}
// revizia 01.10: dupa un esec (413, server oprit) se asteapta o ora, nu se reia la fiecare minut; cele mai noi 6.000 de cazuri
// v101.76 (el, 06.10: „în Tablou probabilități despre bot sau stock, în pagina din meniu tot ce poate · fă explicit comportamentul”):
// RiscLuna.raport o dată pe zi, după cazuri - arhiva boților + istoricul T212 (doar cu cheile T212); paginile îl citesc din KV
let riscInLucru = false, riscEsec = 0;
// v101.88 (el 07.10: „fa idei”): noaptea (2–5), o dată pe zi - pe fiecare bot activ, „Compară variante” și „Compară ținte (TP)” de pe
// pagina Monte Carlo, pe aceleași drumuri; pe Discord doar sfaturile sigure, o dată (același sfat nu se repetă noapte de noapte)
let varianteNoapteInLucru = false, varianteEsecLa = 0;
async function turaVarianteNoapte() {
  const zi = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest" }).format(new Date());
  if (process.env.COLECTOR_FARA_VARIANTE || varianteNoapteInLucru || !eNoapte(Date.now()) || ritm.varianteNoapte === zi) return;
  // revizia (R5): fără o listă proaspătă de boți (citirea a picat ore în șir) nu dau sfaturi pentru boți poate opriți; ziua rămâne nemarcată
  if (!ultimiiBoti.length || Date.now() - ultimiiBotiLa > 15 * 60000) return;
  if (Date.now() - varianteEsecLa < 30 * 60000) return;
  varianteNoapteInLucru = true;
  try {
    const st = { anuntate: ritm.varianteAnuntate && typeof ritm.varianteAnuntate === "object" ? ritm.varianteAnuntate : {} };
    // revizia (R4): lumânările 15M pe care colectorul le ține deja (aceleași 6 pagini / 3000) - fără cereri noi la Pionex
    const r = await turaVarianteNoapteModul({ boti: ultimiiBoti, Mcs, GridCalcul, stare: st, jurnal, pauzaMs: 1600, pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)),
      randuri15: lumanari15M,
      cere: (simbol, end) => cere("/api/market?type=pionex_klines&symbol=" + encodeURIComponent(simbol) + "&interval=15M&limit=500" + (end ? "&endTime=" + end : "")),
      anunta: (m, bot, cheie) => trimiteAlerta(m, bot, cheie) });
    tineRitm("varianteAnuntate", st.anuntate);
    // revizia (R2): ziua se marchează doar dacă a mers măcar un bot; altfel (Pionex picat) reîncerc peste 30 de minute, tot noaptea
    if (r.simulati > 0 || r.boti === 0) tineRitm("varianteNoapte", zi); else varianteEsecLa = Date.now();
    jurnal("variante noapte: " + r.simulati + " din " + TextRo.cate(r.boti, "bot activ simulat", "boți activi simulați") + " · " + TextRo.cate(r.anuntate, "sfat trimis", "sfaturi trimise"));
  } catch (e) { jurnal("variante noapte ESEC", e.message); varianteEsecLa = Date.now(); }
  varianteNoapteInLucru = false;
}
// v101.89 (el 08.10: „fa ideile” - ideea B): Monte Carlo pe boții activi la 15 minute, cu lumânările pe care colectorul le are deja; pe Discord
// doar când verdictul își schimbă felul (aș ține → aș opri…); starea (felul și de când) în ritm, ca să nu reanunțe după repornire
let mcBotLa = 0, mcBotInLucru = false;
async function turaMonteCarloBot() {
  if (process.env.COLECTOR_FARA_MC || mcBotInLucru || Date.now() - mcBotLa < 15 * 60000) return;
  if (!ultimiiBoti.length || Date.now() - ultimiiBotiLa > 15 * 60000) return;   // fără o listă proaspătă nu judec boți poate opriți
  mcBotInLucru = true;
  try {
    const st = { boti: ritm.mcBoti && typeof ritm.mcBoti === "object" ? ritm.mcBoti : {} };
    // v100.355 (regula B, scrisă 17.11): verdictul din REGISTRUL bilanțului - „au pierdut” ⇒ tabelul nu mai recomandă singur «altceva» (deci nici Discordul)
    const bilantPierdut = (() => { try { const v = verdictDinRegistru(citesteHotBilant(), GridSim.VERS_HOT); return !!(v && v.stare === "au-pierdut"); } catch { return false; } })();
    const tStart = Date.now();   /* v100.271: începutul turei - riscul scurt se notează doar pe boții socotiți acum (socotirea picată lasă riscul vechi) */
    const r = await turaMonteCarloBotModul({ boti: ultimiiBoti, GridSim, fir: FirGS, GridCalcul, stare: st, jurnal, randuri15: lumanari15M, laStop: (x) => (x && x.opritorPierdereActiv ? TabloExtra.totalLaOpritor(x) : null),   /* v101.170 (I-842): pierderea la stop în rândul „Pe 7 zile” */
      plan: async (b) => { try { const p = await cere("/api/istoric-bot?action=plan&bot=" + encodeURIComponent(b.id)); return p && p.plan && !p.plan.proba ? p.plan : null; } catch { return null; } },
      funding: async (s) => { try { const r = await cere("/api/market?type=pionex_funding&symbol=" + encodeURIComponent(s)); return GridSim.rataFunding(r && r.data && r.data.rates, Date.now()); } catch { return null; } },   // revizia (2): rata reală, ca în Tablou
      simbol: (b) => TabloBot.simboluri(b.baza, b.quote, b.simbolPionex).pionex,
      // v101.92 (I-579): regimul Busolei pe moneda botului (jurnalul ei de stări, de pe același PC) + poarta de validare (data/mc-regim-verdict.json)
      regim: (b) => { const rz = Busola.rezumat(), p = rz ? Busola.pazaStare(rz, cheiaBot(b), Date.now()) : null; if (!p || !p.stare || p.vechi) return null; return { stare: p.stare, ferestre: ferestreRegim(jurnalStariBusola(), p.cheie, p.stare, Date.now()) }; },
      regimValidat: regimValidat(),
      anunta: (m, bot, cheie) => trimiteAlerta(m, bot, cheie), bilantPierdut });   /* v100.355: regula B */
    tineRitm("mcBoti", st.boti); mcBotLa = Date.now();
    // v101.118 (B1): verdictul verificat pe ce a urmat - o notare pe bot pe zi (șansa la 7 zile + totalul de acum), judecată după 7 zile pe totalul botului
    let calibrare = null;
    try {
      let jc = Array.isArray(ritm.mcCalibrare) ? ritm.mcCalibrare : []; const acumC = Date.now();
      for (const b of ultimiiBoti.filter((y) => y && y.id != null && y.activ !== false)) { const id = String(b.id), sb = st.boti[id]; jc = noteazaMc(jc, { id, p: r.p7 ? r.p7[id] : null, cat: sb && sb.cat || null, total: b.profitTotal == null ? null : Number(b.profitTotal), acum: acumC }); }
      jc = judecaMc(jc, new Map(ultimiiBoti.filter((y) => y && y.id != null && y.activ !== false && y.profitTotal != null && Number.isFinite(Number(y.profitTotal))).map((y) => [String(y.id), Number(y.profitTotal)])), acumC);
      tineRitm("mcCalibrare", jc); calibrare = raportMc(jc);
    } catch (e) { jurnal("monte carlo calibrare", e.message); }
    // v101.189: hotărârile („Ce fac cu botul ăsta?”) notate și judecate pe barele reale după 1 și 7 zile (și după închiderea botului - contrafactual pe piață)
    let hotarari = null;
    try {
      let jh = citesteHotJurnal();
      for (const x of r.hotNote || []) jh = noteazaHotarare(jh, x);
      const acumH = Date.now(), simb = [...new Set(jh.filter((e) => e && e.nota && !e.expirat && ((!e.y1 && acumH - Number(e.nota.tUrm) >= 86400000 + 15 * 60000) || (!e.y7 && acumH - Number(e.nota.tUrm) >= 7 * 86400000 + 15 * 60000))).map((e) => e.sim))].slice(0, 6)   /* revizia (🟡7): doar intrările scadente acum */, bareH = {};
      for (const sim of simb) { try { bareH[sim] = GridCalcul.bare(await lumanari15M(sim)); } catch (e) { jurnal("hotărâri: bare " + sim, e.message); } }
      jh = judecaHotarari(jh, bareH, GridSim, acumH); scrieHotJurnal(jh); hotarari = raportHotarari(jh, GridSim.VERS_HOT);
      const regB = actualizeazaBilant(citesteHotBilant(), hotarari, GridSim.VERS_HOT, acumH); scrieHotBilant(regB); hotarari = raportHotarari(jh, GridSim.VERS_HOT, regB);   /* v100.355 (revizia, 🔴): verdictul din registru */   /* revizia: versiunea dintr-o singură sursă */
      /* v100.356 (I-894): verdictul pe Discord o singură dată pe privire (cheia ținută în registru după ce a plecat; cheia „hot-” ⇒ noaptea așteaptă dimineața) */
      const ab = anuntBilant(regB, GridSim.VERS_HOT); if (ab && await trimiteAlerta({ nivel: ab.nivel, titlu: ab.titlu, mesaj: ab.mesaj }, null, "hot-bilant-" + ab.cheie)) { regB.anuntate = (regB.anuntate || []).concat([ab.cheie]); scrieHotBilant(regB); }
    } catch (e) { jurnal("hotărâri", e.message); }
    // v100.271 (ideile auditului 29.10): riscul pe termen scurt verificat pe boții lui - jurnal separat (ritm.mcScurt), o notare pe (bot, 1 / 4 / 24 h)
    // în ferestre fără suprapunere; judecata la citirea listei (judecaScurtCitire) și la închidere (judecaScurtInchis). Totalul citit de cel mult
    // 5 min, ca totalul și riscul să fie din aceeași clipă (lumânările turei au cel mult 5 min)
    let calibrareScurt = null;
    try {
      let js = Array.isArray(ritm.mcScurt) ? ritm.mcScurt : [];
      if (Date.now() - ultimiiBotiLa <= 5 * 60000) js = noteazaScurtBoti(js, { boti: ultimiiBoti, stareBoti: st.boti, la: ultimiiBotiLa, deLa: tStart });
      tineRitm("mcScurt", js); calibrareScurt = raportScurt(js);
    } catch (e) { jurnal("monte carlo risc scurt", e.message); }
    // v101.92 (I-577): jurnalul vocilor - la schimbarea frazei, o intrare în KV cu prețul și semnele
    try {
      const rz = Busola.rezumat(), jv = ritm.voci && typeof ritm.voci === "object" ? ritm.voci : {};
      for (const b of ultimiiBoti.filter((y) => y && y.id != null && y.activ !== false)) {
        const sb = st.boti[String(b.id)], v = vociBot({ Busola, rez: rz, bot: b, grafic: directii[b.id] && directii[b.id].dir4h || null, mc: sb && sb.stare || null, mcAtins: !!(sb && /planul atins/i.test(String(sb.text || ""))), acum: Date.now() });
        if (!v || !schimbareVoci(jv[String(b.id)], v)) continue;
        const r = await trimite("/api/istoric-bot?action=voci", { intrare: v }); if (r && r.ok) jv[String(b.id)] = { text: v.text, la: v.la };
      }
      tineRitm("voci", jv);
    } catch (e) { jurnal("jurnalul vocilor", e.message); }
    // v101.90 (ideea 2): verdictul fiecărui bot în KV - Tabloul îl arată ca atare și nu mai socotește pe telefon cât e proaspăt (sub 20 min)
    try { await trimite("/api/istoric-bot?action=mcVerdict", { la: Date.now(), boti: st.boti, calibrare: calibrare, calibrareScurt: calibrareScurt, hotarari: hotarari, nevazut: citesteNevazut() /* v100.356 (I-895) */ }); } catch (e) { jurnal("monte carlo KV", e.message); }   /* v100.271: + riscul scurt verificat */
    jurnal("monte carlo boți: " + r.simulati + " din " + TextRo.cate(r.boti, "bot activ", "boți activi") + " · " + TextRo.cate(r.anuntate, "schimbare anunțată", "schimbări anunțate") + (r.erori ? " · " + TextRo.cate(r.erori, "eroare", "erori") : ""));
  } catch (e) { jurnal("monte carlo boți ESEC", e.message); mcBotLa = Date.now() - 13 * 60000; }
  mcBotInLucru = false;
}
// v101.92 (I-579): jurnalul de stări al Busolei (cron/stare/jurnal-stari.json) - pe același PC; lipsă / stricat ⇒ [] (fără regim)
const JURNAL_STARI_BUSOLA = process.env.BUSOLA_JURNAL_STARI || "C:/Users/Cimin/busola/cron/stare/jurnal-stari.json";
let jurnalStariCache = { la: 0, l: [] };
function jurnalStariBusola() {
  if (Date.now() - jurnalStariCache.la < 10 * 60000) return jurnalStariCache.l;
  let l = []; try { l = JSON.parse(fs.readFileSync(JURNAL_STARI_BUSOLA, "utf8")); } catch { l = []; }
  jurnalStariCache = { la: Date.now(), l: Array.isArray(l) ? l : [] }; return jurnalStariCache.l;
}
// poarta: proba-mc-regim.mjs (pe date reale, în afara npm test) scrie verdictul; fără fișier sau „trece: false” ⇒ nevalidat (Tabloul nu arată)
function regimValidat() { try { const v = JSON.parse(fs.readFileSync(path.join(DATA, "mc-regim-verdict.json"), "utf8")); return v && v.trece === true; } catch { return false; } }
// v101.92 (I-577 + I-581): o dată pe oră, judecata după 24 h - vocile (încotro a mers prețul) și alertele (prețul după 24 h), din lumânările de 15 min
let dupaLa = 0;
async function turaDupa24h() {
  if (Date.now() - dupaLa < 3600000) return; dupaLa = Date.now();
  const acum = Date.now(), bare = {};
  const bareDe = async (s) => { if (!s) return null; if (!bare[s]) { try { bare[s] = GridCalcul.bare(await lumanari15M(s)); } catch { bare[s] = null; } } return bare[s]; };
  try {
    const r = await cere("/api/istoric-bot?action=voci"), lista = r && Array.isArray(r.voci) ? r.voci : [];
    const scadente = lista.filter((x) => x && !x.dupa && Number(x.pret) > 0 && acum - Number(x.la) >= 86400000 && acum - Number(x.la) <= 30 * 86400000);   // revizia: cu preț, și nu mai vechi decât barele
    for (const x of scadente) await bareDe(x.simbol);
    const j = judecaVoci(scadente, bare, acum); if (j.length) await trimite("/api/istoric-bot?action=vociDupa", { lista: j });
  } catch (e) { jurnal("vocile după 24 h", e.message); }
  try {
    const r = await cere("/api/istoric-bot?action=alerte"), lista = r && Array.isArray(r.alerte) ? r.alerte : [], out = [];
    for (const a of lista.filter((x) => x && x.bot && Number(x.pret) > 0 && !x.dupa && acum - Number(x.t) >= 86400000 && acum - Number(x.t) <= 7 * 86400000)) {
      // revizia: pe simbolul scris în alertă (și boții opriți între timp); fără simbol, lista boților de acum
      const b = (ultimiiBoti || []).find((y) => y && String(y.id) === String(a.bot)), sym = a.simbol || (b ? TabloBot.simboluri(b.baza, b.quote, b.simbolPionex).pionex : null);
      const l = await bareDe(sym); if (!l) continue;
      const bara = l.find((y) => y && y.t >= Number(a.t) + 86400000 && y.t <= Number(a.t) + 86400000 + 1800000 && y.t + 900000 <= acum); if (bara && bara.c > 0) out.push({ t: a.t, bot: a.bot, pret24: bara.c });
    }
    if (out.length) await trimite("/api/istoric-bot?action=alerteDupa", { lista: out });
  } catch (e) { jurnal("alertele după 24 h", e.message); }
}
// v101.102 (contul întreg, el 13.10: „din prima recomandare 1–6”): la 6 ore raportul pe tot contul; istoria lungă Yahoo (10 ani, pentru
// stres-teste) ținută pe disc o săptămână - crizele din 2020–2025 nu se schimbă
const CONT_DIR = path.join(DATA, "cont-lung"); fs.mkdirSync(CONT_DIR, { recursive: true });
const contStare = (() => { try { return JSON.parse(fs.readFileSync(path.join(DATA, "cont-stare.json"), "utf8")) || {}; } catch { return {}; } })();
async function yahooLung(simbol) {
  const s = String(simbol || "").replace(/[^A-Za-z0-9.^=-]/g, ""), f = path.join(CONT_DIR, s + ".json");
  try { const x = JSON.parse(fs.readFileSync(f, "utf8")); if (Date.now() - x.la < 7 * 86400000 && x.cuExtreme) return x.bare; } catch {}
  const r = await fetch("https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(s) + "?interval=1d&range=10y", { headers: { "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error("Yahoo " + r.status);
  const j = await r.json(), res = j && j.chart && j.chart.result && j.chart.result[0], q = res && res.indicators && res.indicators.quote && res.indicators.quote[0];
  if (!res || !Array.isArray(res.timestamp) || !q) throw new Error("Yahoo fără serie pentru " + s);
  const bare = res.timestamp.map((t, i) => ({ t: t * 1000, c: q.close[i], h: q.high && q.high[i], l: q.low && q.low[i] })).filter((b) => typeof b.c === "number" && b.c > 0);   // (revizia, I5): + h / l pentru fitilurile crizelor
  if (!bare.length) throw new Error("Yahoo gol pentru " + s);
  try { scrieAtomic(f, { la: Date.now(), bare, cuExtreme: true }); } catch {}
  return bare;
}
// prețurile zilnice ale contului întreg: o zi pe disc (data/cont-bare), cererile noi la 2,5 s (ruta T212 are limita ei pe minut)
const CONT_BARE = path.join(DATA, "cont-bare"); fs.mkdirSync(CONT_BARE, { recursive: true });
let contBareUltima = 0;
// v101.116 (auditul sever, 🔵10): o dată pe zi, ce n-a mai fost atins de 30 de zile pleacă (cheia e sha1 pe cale: fiecare ticker nou lăsa un fișier)
let contBareCuratatZi = null;
function curataContBare() {
  const zi = new Date().toISOString().slice(0, 10); if (contBareCuratatZi === zi) return; contBareCuratatZi = zi;
  try {
    const l = fs.readdirSync(CONT_BARE).map((nume) => { try { return { nume, mtime: fs.statSync(path.join(CONT_BARE, nume)).mtimeMs }; } catch { return null; } }).filter(Boolean);
    const de = S.deSters(l, Date.now(), 30 * 86400000); for (const n of de) { try { fs.unlinkSync(path.join(CONT_BARE, n)); } catch {} }
    if (de.length) jurnal("cont-bare: " + cate(de.length, "fișier vechi șters", "fișiere vechi șterse") + " (neatinse de 30 de zile)");
  } catch (e) { jurnal("cont-bare: curățarea", e.message); }
}
async function bareZiCont(cale) {
  const f = path.join(CONT_BARE, crypto.createHash("sha1").update(cale).digest("hex").slice(0, 20) + ".json");
  // v101.116 (auditul sever, C4): un 404 („nu știu simbolul”) se ține minte 3 h, nu 20 h - o reparație a rutei / a simbolului ajunge în aceeași zi
  try { const x = JSON.parse(fs.readFileSync(f, "utf8")); if (Date.now() - x.la < (x.lipsa ? 3 : 20) * 3600000) { if (x.lipsa) throw Object.assign(new Error("HTTP 404 (ținut minte)"), { tinut: true }); return x.r; } } catch (e) { if (e.tinut) throw e; }
  const asteapta = contBareUltima + 2500 - Date.now(); if (asteapta > 0) await new Promise((r) => setTimeout(r, asteapta));
  contBareUltima = Date.now();
  try { const r = await cere(cale); try { scrieAtomic(f, { la: Date.now(), r }); } catch {} return r; }
  catch (e) { if (e.status === 404) { try { scrieAtomic(f, { la: Date.now(), lipsa: true }); } catch {} } throw e; }
}
async function turaContColector() {
  await turaContModul({ cere: cereCuCache, trimite, trimiteAlerta, jurnal, ContIntreg, T212, JurnalTrade, GridCalcul, MesajeColector, Acasa, ScorSezon, StatisticaTrade, funding: () => { const p = meta().piata; return p && p.funding || null; }, versiune: VERSIUNE_COLECTOR,
    Factori, Disciplina, botiAfara: () => botiAfaraAcum(), bareZi: bareZiCont, botiInchisi: botiInchisiCompleti, salt: async () => (ultimeleSalt && Array.isArray(ultimeleSalt.randuri) ? ultimeleSalt.randuri : null), cursBnr, yahooLung }, contStare);   /* v101.205: Salt necitit = null (lipsă spusă), nu [] */
  try { const { inLucru, ...deScris } = contStare; scrieAtomic(path.join(DATA, "cont-stare.json"), deScris); } catch {}
}
const verdicteStare = (() => { try { return JSON.parse(fs.readFileSync(path.join(DATA, "verdicte-stare.json"), "utf8")) || {}; } catch { return {}; } })();
async function turaVerdicteColector() {
  await turaVerdicteModul({ cere, trimite, jurnal, Verdicte, GridCalcul, bareZi: bareZiCont, Macro, Acasa, LatimeUS, ScorZi, fetch, Carnet, Retea, modeleRetea, modeleArbori, GridLaborator, GridProba, lumanari15M, netCache }, verdicteStare);   /* v101.116: + registrul întreg */   // v101.114: + Scorul zilei
  try { const { inLucru, ...deScris } = verdicteStare; scrieAtomic(path.join(DATA, "verdicte-stare.json"), deScris); } catch {}
}
// v101.106 (disciplina, el 13.10: „fă 1, 2, 3, 4”): (1) o dată pe zi, din boții închiși și barele de 1 h ale arhivei: ce s-a întâmplat după ce
// prețul a ieșit din bandă (câți s-au întors, cât a mers împotrivă) ⇒ regula LUI în ore; (1b) pe viu: botul afară peste regula lui ⇒ o alertă
let disciplinaZi = null, disciplinaInLucru = false, bandaMemo = { la: 0, v: null };
// v101.167: după un eșec, următoarea încercare peste 30 de minute - înainte, la fiecare tură (un minut), adică 44 s de blocaj pe minut
var disciplinaEsecLa = 0;
async function turaDisciplinaBanda() {
  const zi = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest" }).format(new Date());
  if (disciplinaInLucru || disciplinaZi === zi) return;
  if (Date.now() - disciplinaEsecLa < 30 * 60000) return;
  disciplinaInLucru = true;
  try {
    const tr = JurnalTrade.din(await botiInchisiCompleti()), harta = simbolPeMoneda();
    const bareDe = bareArhivaPeTura(harta);
    await preincarcaBare(bareDe, tr.map((t) => t.moneda));
    const t0 = Date.now(), r = Disciplina.iesiriBanda(tr, bareDe), tCalc = Date.now() - t0;   // doar calculul (blocajul), fără preîncărcare
    await new Promise((gata) => setImmediate(gata));   // un pas buclei înainte de trimitere (conexiunile închise între timp se văd)
    await trimite("/api/istoric-bot?action=disciplinaBanda", { la: Date.now(), tabel: r.tabel, regula: r.regula, grupe: r.grupe, oreAfaraPe: r.oreAfaraPe });
    bandaMemo = { la: Date.now(), v: r }; disciplinaZi = zi;
    jurnal("disciplina banda: " + (r.regula ? "după " + r.regula.h + " h afară se mai întorc " + Math.round(r.regula.intoarse * 100) + "% (" + cate(r.regula.n, "caz", "cazuri") + ")" : "fără regulă (prea puține cazuri)") + ` · calculul în ${(tCalc / 1000).toFixed(1).replace(".", ",")} s`);
    SR.noteazaTura(sanatate(), "disciplina", true, Date.now());
  } catch (e) { disciplinaEsecLa = Date.now(); jurnal("disciplina banda ESEC (reîncerc peste 30 de minute)", SR.motivEroare(e)); SR.noteazaTura(sanatate(), "disciplina", false, Date.now(), SR.motivEroare(e)); }
  disciplinaInLucru = false;
}
async function regulaBanda() {
  if (bandaMemo.v && Date.now() - bandaMemo.la < 6 * 3600000) return bandaMemo.v.regula;
  try { const d = await cere("/api/istoric-bot?action=disciplinaBanda"); bandaMemo = { la: Date.now(), v: d && d.banda || null }; } catch { bandaMemo.la = Date.now() - 6 * 3600000 + 600000; }
  return bandaMemo.v && bandaMemo.v.regula || null;
}
function botiAfaraAcum() { const m = meta(); return Object.entries(m.banda || {}).map(([id, s]) => ({ id, nume: s.nume, oreAfara: (Date.now() - s.de) / 3600000 })); }
// v101.116 (auditul sever, 🔵4): gardă de reintrare, ca la perechi
let bandaLiveInLucru = false;
async function turaBandaLive() {
  if (bandaLiveInLucru) return;
  bandaLiveInLucru = true;
  try { await turaBandaLiveCorp(); } finally { bandaLiveInLucru = false; }
}
async function turaBandaLiveCorp() {
  const r = await regulaBanda(), m = meta(); m.banda = m.banda || {};
  // v101.152 (el, 30.10: „fă tot” - analiza comportamentală): treapta timpurie, din ACELAȘI tabel al lui - primul prag după care sub jumătate
  // s-au mai întors (pe 30.10: 6 h, 41%); o dată pe episod, doar înaintea regulii de închidere (Disciplina.alertaBanda decide)
  const dv = bandaMemo.v && bandaMemo.v.tabel ? Disciplina.regulaDin(bandaMemo.v.tabel, 0.5, 30) : null;
  const activi = new Set();
  for (const b of ultimiiBoti || []) {
    if (!b || b.activ === false || !(Number(b.gridJos) > 0) || !(Number(b.gridSus) > Number(b.gridJos)) || !(Number(b.pretCurent) > 0)) continue;
    activi.add(String(b.id));
    const p = Number(b.pretCurent), afara = p < Number(b.gridJos) || p > Number(b.gridSus), s = m.banda[b.id];
    if (!afara) { if (s) { delete m.banda[b.id]; scrieStare(); } continue; }
    if (!s) { m.banda[b.id] = { de: Date.now(), nume: String(b.baza || "").replace(/\.PERP$/, ""), anuntat: false }; scrieStare(); continue; }
    if (Disciplina.alertaBanda(Date.now() - s.de, dv, r, s) === "devreme") { if (await trimiteAlerta(MesajeColector.afaraDinBandaDevreme(s.nume, (Date.now() - s.de) / 3600000, dv, r), b.id, "banda-devreme")) { s.devreme = true; scrieStare(); } }
    if (r && !s.anuntat && Date.now() - s.de >= r.h * 3600000) { if (await trimiteAlerta(MesajeColector.afaraDinBanda(s.nume, (Date.now() - s.de) / 3600000, r), b.id, "banda-regula")) { s.anuntat = true; scrieStare(); } }
  }
  for (const id of Object.keys(m.banda)) if (!activi.has(id)) delete m.banda[id];
}
// v101.116 (auditul sever, C5): starea Trend 12 luni / topul pe sectoare pe DISC - înainte stătea doar în memorie, iar după fiecare repornire
// verdictele zilei se retrimiteau cu ora repornirii (14.10: de 6 ori). `inLucru` nu se scrie.
function stareDeDisc(fis) { try { const x = JSON.parse(fs.readFileSync(path.join(DATA, fis), "utf8")); return x && typeof x === "object" && !Array.isArray(x) ? x : {}; } catch { return {}; } }
function scrieStareDisc(fis, st) { try { const { inLucru, ...deScris } = st; scrieAtomic(path.join(DATA, fis), deScris); } catch (e) { jurnal("starea " + fis + " nescrisă", e.message); } }
const sectoareStare = stareDeDisc("sectoare-stare.json"), UNIVERS_FIS = path.join(DATA, "univers-sua.json");
const trendStare = stareDeDisc("trend-stare.json");
async function turaTrendColector() { try { await turaTrendModul({ trimite, jurnal, fetch }, trendStare); } finally { scrieStareDisc("trend-stare.json", trendStare); } }   // v101.111
// v101.168 (07.11.2026, el: „ok fă așa dar fă și sugestie de coinuri”): căderile de ieri pe perpetuele Binance, cu regulile probei din 07.11
// (pine-scripts\_proba-revenire-2026-11-07, jurnalul § 3 / § 10); zilele stau în data/caderi/<zi>.json (eligibilii + căderile + rezultatele
// la 3 și 7 zile), lista + urmărirea în KV `sugestii:caderi`. Clientul Binance e cel al lățimii (aceeași frână la 429 / 418, același plafon).
const CADERI_DIR = path.join(DATA, "caderi"); fs.mkdirSync(CADERI_DIR, { recursive: true });
const caderiStare = stareDeDisc("caderi-stare.json");
async function turaCaderiColector() {
  if (process.env.COLECTOR_FARA_CADERI) return;
  const t0 = Date.now();
  try {
    const r = await turaCaderiModul({ binance: binancePanou, cere, trimite, jurnal,
      listaZile: () => { try { return fs.readdirSync(CADERI_DIR).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).map((f) => f.slice(0, 10)).sort().slice(-800); } catch { return []; } },   /* 800 de zile: privirea finală e la 366 de zile de la început */
      citesteZi: (z) => { try { return JSON.parse(fs.readFileSync(path.join(CADERI_DIR, z + ".json"), "utf8")); } catch { return null; } },
      scrieZi: (z, o) => scrieAtomic(path.join(CADERI_DIR, z + ".json"), o) }, caderiStare);
    if (r) SR.noteazaTura(sanatate(), "caderi", true, Date.now());
    else if ((caderiStare.esecLa || 0) >= t0) SR.noteazaTura(sanatate(), "caderi", false, Date.now(), "tura căderilor n-a putut lucra (Binance / bara BTC / universul) - reîncerc peste 2 ore");   // revizia 07.11: și eșecurile „moi” ajung la paza colectorului
  } catch (e) { caderiStare.esecLa = Date.now(); jurnal("caderi ESEC (reîncerc peste 2 ore)", SR.motivEroare(e)); SR.noteazaTura(sanatate(), "caderi", false, Date.now(), SR.motivEroare(e)); }
  finally { scrieStareDisc("caderi-stare.json", caderiStare); }
}
// v101.169 (07.11.2026, el: „da, sunt de acord, fă-le pe amândouă”): direcția pe 7 zile a primelor 10 monede Pionex (M1 momentum, M2 combinat,
// coeficienții înghețați), cu regulile probei pine-scripts\_proba-directie-2026-11-07 (jurnalul § 3, § 6, § 9; istoricul: N-AM AFLAT pe toate 4);
// zilele în data/directie/<zi>.json (cele 10 + eligibilii pentru piață + judecata la 7 zile), lista + urmărirea în KV `sugestii:directie`.
const DIRECTIE_DIR = path.join(DATA, "directie"); fs.mkdirSync(DIRECTIE_DIR, { recursive: true });
const directieStare = stareDeDisc("directie-stare.json");
const probaGridStare = stareDeDisc("proba-grid-stare.json");   // v101.182
// v101.187 (Radar v100.349, auditul Grid): urmărirea fișelor gridului - judecate pe 1 minut (tura-fise.mjs), o dată pe oră cel mult
import { turaFise as turaFiseModul } from "./lib/tura-fise.mjs";
import { turaSimUrmarire as turaSimUrmarireModul } from "./lib/tura-sim-urmarire.mjs";   /* v101.189 (ideea 3): verdictele Simulatorului pentru un bot nou, judecate pe barele reale */
const fiseStare = stareDeDisc("fise-urmarire-stare.json");
const simUrmStare = stareDeDisc("sim-urmarire-stare.json");
async function turaSimUrmarireColector() {
  if (process.env.COLECTOR_FARA_SIM_URM || Date.now() - (simUrmStare.la || 0) < 3600000) return;
  try { await turaSimUrmarireModul({ cere, trimite, jurnal, GridSim, GridCalcul, randuri15: lumanari15M }, simUrmStare); }
  catch (e) { jurnal("urmărirea Simulatorului", e.message); }
  finally { scrieStareDisc("sim-urmarire-stare.json", simUrmStare); }
}
async function turaFiseColector() {
  if (process.env.COLECTOR_FARA_FISE || Date.now() - (fiseStare.la || 0) < 3600000) return;
  try { await turaFiseModul({ binance: binancePanou, cere, trimite, jurnal, registru: registruVf }, fiseStare); }
  catch (e) { jurnal("fise", e.message); }
  finally { scrieStareDisc("fise-urmarire-stare.json", fiseStare); }
}
async function turaProbaGridColector() {
  if (process.env.COLECTOR_FARA_PROBA_GRID) return;
  try { await turaProbaGridModul({ binance: binancePanou, cere, trimite, jurnal, Idei, G: GridCalcul }, probaGridStare); }
  catch (e) { jurnal("proba grid", e.message); }
  finally { scrieStareDisc("proba-grid-stare.json", probaGridStare); }
}
async function turaDirectieColector() {
  if (process.env.COLECTOR_FARA_DIRECTIE) return;
  if (caderiStare.inLucru) return;   // revizia 07.11: căderile încă cer bare (bucla următoare le-a găsit „în lucru”) ⇒ aștept, nu pornesc în paralel
  const t0 = Date.now();
  try {
    const r = await turaDirectieModul({ binance: binancePanou, cere, trimite, jurnal,
      listaZile: () => { try { return fs.readdirSync(DIRECTIE_DIR).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).map((f) => f.slice(0, 10)).sort().slice(-800); } catch { return []; } },
      citesteZi: (z) => { try { return JSON.parse(fs.readFileSync(path.join(DIRECTIE_DIR, z + ".json"), "utf8")); } catch { return null; } },
      scrieZi: (z, o) => scrieAtomic(path.join(DIRECTIE_DIR, z + ".json"), o) }, directieStare);
    if (r) SR.noteazaTura(sanatate(), "directie", true, Date.now());
    else if ((directieStare.esecLa || 0) >= t0) SR.noteazaTura(sanatate(), "directie", false, Date.now(), "tura direcției n-a putut lucra (Binance / bara BTC / funding) - reîncerc peste 2 ore");
  } catch (e) { directieStare.esecLa = Date.now(); jurnal("directie ESEC (reîncerc peste 2 ore)", SR.motivEroare(e)); SR.noteazaTura(sanatate(), "directie", false, Date.now(), SR.motivEroare(e)); }
  finally { scrieStareDisc("directie-stare.json", directieStare); }
}
// v101.191 (Radar v100.353, el: „o listă de boți care stau într-un canal de ±5–10%”, apoi „continuă”): „🔁 Oscilo (în probă)” - proba pe istoric
// a dat: canalul ține mai des (t 3,11), gridul pe canal NU câștigă ⇒ urmărire pe hârtie, regulile fixate înainte (scripts/lib/tura-oscilo.mjs)
import { turaOscilo as turaOsciloModul } from "./lib/tura-oscilo.mjs";
const OSCILO_DIR = path.join(DATA, "oscilo"); fs.mkdirSync(OSCILO_DIR, { recursive: true });
const osciloStare = stareDeDisc("oscilo-stare.json");
async function turaOsciloColector() {
  if (process.env.COLECTOR_FARA_OSCILO || osciloStare.inLucru || Date.now() - (osciloStare.esecLa || 0) < 2 * 3600000) return;
  osciloStare.inLucru = true;
  try {
    const r = await turaOsciloModul({ cere, trimite, jurnal, GridClasament, GridProba, klines1h: (s) => klines1hDisc(s),
      zile: () => { try { return fs.readdirSync(OSCILO_DIR).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).map((f) => f.slice(0, 10)).sort(); } catch { return []; } },   // revizia: toate zilele de la start (verdictul pe primele 42)
      citesteZi: (z) => { try { return JSON.parse(fs.readFileSync(path.join(OSCILO_DIR, z + ".json"), "utf8")); } catch { return null; } },
      scrieZi: (z, o) => scrieAtomic(path.join(OSCILO_DIR, z + ".json"), o) }, osciloStare);
    if (r) SR.noteazaTura(sanatate(), "oscilo", true, Date.now());
  } catch (e) { osciloStare.esecLa = Date.now(); jurnal("oscilo ESEC (reîncerc peste 2 ore)", SR.motivEroare(e)); SR.noteazaTura(sanatate(), "oscilo", false, Date.now(), SR.motivEroare(e)); }
  finally { osciloStare.inLucru = false; scrieStareDisc("oscilo-stare.json", osciloStare); }
}
// Radar v100.360 (el, 18.11: „proba prospectivă «3 la rând»: regula scrisă ACUM, verdict pe zile NOI”): „✋ 3 pierderi la rând = gata ziua” (în probă)
// - o dată pe zi după 00:30 UTC, boții porniți de la 19.11 (scripts/lib/tura-trei-la-rand.mjs; regulile: docs/cercetare/2026-11-18-proba-trei-la-rand.md);
// starea (pragul înghețat, zilele judecate cu membrii lor, verdictul înghețat) în data/trei-la-rand-stare.json, cifrele în KV proba:treiLaRand
import { turaTreiLaRand as turaTreiLaRandModul } from "./lib/tura-trei-la-rand.mjs";
const treiStare = stareDeDisc("trei-la-rand-stare.json");
async function turaTreiLaRandColector() {
  if (process.env.COLECTOR_FARA_TREI || treiStare.inLucru || Date.now() - (treiStare.esecLa || 0) < 2 * 3600000) return;
  treiStare.inLucru = true;
  try {
    const r = await turaTreiLaRandModul({ botiInchisi: botiInchisiToti, deschise: cereBotiPorniti, config: () => cere("/api/istoric-bot?action=config"), JurnalTrade, trimite, jurnal }, treiStare);
    if (r) SR.noteazaTura(sanatate(), "treiLaRand", true, Date.now());
  } catch (e) { treiStare.esecLa = Date.now(); jurnal("3 la rând ESEC (reîncerc peste 2 ore)", SR.motivEroare(e)); SR.noteazaTura(sanatate(), "treiLaRand", false, Date.now(), SR.motivEroare(e)); }
  finally { treiStare.inLucru = false; scrieStareDisc("trei-la-rand-stare.json", treiStare); }
}
// Radar v100.374 (el, 21.11: „da fa tot”; I-898 + I-908): PROBA MARGINII - o dată pe oră, câte 90 de boți închiși: drumul fiecăruia din KV
// (`ist:<bot>`, rămas și după închidere), episodul „prima trecere de marginea contra”, drumul rărit păstrat în `drum:<bot>`, bilanțul în KV
// `proba:margine` (pagina Probe). Regulile, scrise înainte de cifre: docs/cercetare/2026-11-21-v100374-proba-marginii.md.
// Starea (boții judecați, episoadele) în data/proba-margine-stare.json.
import { turaProbaMargine as turaProbaMargineModul, pastreazaVii as pastreazaViiModul } from "./lib/tura-proba-margine.mjs";
const margineStare = stareDeDisc("proba-margine-stare.json");
async function turaProbaMargineColector() {
  /* frâna de o oră: `val.medii` e adevărat la fiecare tură a colectorului (60 s) - fără ea, arhiva întreagă s-ar citi în fiecare minut (revizia, 21.11) */
  if (process.env.COLECTOR_FARA_MARGINE || margineStare.inLucru || Date.now() - (margineStare.la || 0) < 3600000 || Date.now() - (margineStare.esecLa || 0) < 2 * 3600000) return;
  margineStare.inLucru = true; margineStare.la = Date.now();
  try {
    /* revizia reparațiilor (22.11, N10): nota boților PORNIȚI se face și când arhiva celor închiși n-a venit (tura aruncă abia după ea) */
    let r = null, eroareTura = null;
    try { r = await turaProbaMargineModul({ acum: Date.now(), botiInchisi: botiInchisiCompleti, cereDrum: cereDrumInchis, citesteInghetat: () => inghetatDinKv("probaMargine"), trimite, jurnal }, margineStare); } catch (e) { eroareTura = e; }
    if (r && (r.judecati || r.episoadeNoi)) jurnal("proba marginii:", cate(r.judecati, "bot judecat", "boți judecați") + ",", cate(r.episoadeNoi, "episod nou", "episoade noi") + ", rămași", r.ramasi);
    /* I-909: nota boților PORNIȚI (drumul rărit de până acum + clipa trecerii de margine), ca boții ținuți peste 7 zile să poată intra în probă */
    try { await pastreazaViiModul({ botiVii: cereBotiPorniti, cereDrum: (id) => cere("/api/istoric-bot?action=drum&bot=" + encodeURIComponent(id)), trimite, jurnal }); } catch (e) { jurnal("proba marginii: nota boților porniți", e.message); }
    if (eroareTura) throw eroareTura;
    SR.noteazaTura(sanatate(), "probaMargine", true, Date.now());
  } catch (e) { margineStare.esecLa = Date.now(); jurnal("proba marginii ESEC (reîncerc peste 2 ore)", SR.motivEroare(e)); SR.noteazaTura(sanatate(), "probaMargine", false, Date.now(), SR.motivEroare(e)); }
  finally { margineStare.inLucru = false; scrieStareDisc("proba-margine-stare.json", margineStare); }
}
// Radar v100.377 (el, 22.11: „idei care chiar să conteze”): PROBA PIERDERII - a doua regulă de ieșire pusă la probă („închid la −5% din sumă”),
// o dată pe oră, câte 60 de boți închiși; aceleași drumuri ca proba marginii (doar citite). Regulile, scrise înainte de a citi vreun drum:
// docs/cercetare/2026-11-22-v100377-proba-pierderii.md. Starea în data/proba-pierdere-stare.json, bilanțul în KV `proba:pierdere`.
import { turaProbaPierdere as turaProbaPierdereModul } from "./lib/tura-proba-pierdere.mjs";
const pierdereStare = stareDeDisc("proba-pierdere-stare.json");
async function turaProbaPierdereColector() {
  if (process.env.COLECTOR_FARA_PIERDERE || pierdereStare.inLucru || Date.now() - (pierdereStare.la || 0) < 3600000 || Date.now() - (pierdereStare.esecLa || 0) < 2 * 3600000) return;
  pierdereStare.inLucru = true; pierdereStare.la = Date.now();
  try {
    const r = await turaProbaPierdereModul({ acum: Date.now(), botiInchisi: botiInchisiCompleti, cereDrum: cereDrumInchis, citesteInghetat: () => inghetatDinKv("probaPierdere"), trimite, jurnal }, pierdereStare);
    if (r && (r.judecati || r.episoadeNoi)) jurnal("proba pierderii:", cate(r.judecati, "bot judecat", "boți judecați") + ",", cate(r.episoadeNoi, "episod nou", "episoade noi") + ", rămași", r.ramasi);
    SR.noteazaTura(sanatate(), "probaPierdere", true, Date.now());
  } catch (e) { pierdereStare.esecLa = Date.now(); jurnal("proba pierderii ESEC (reîncerc peste 2 ore)", SR.motivEroare(e)); SR.noteazaTura(sanatate(), "probaPierdere", false, Date.now(), SR.motivEroare(e)); }
  finally { pierdereStare.inLucru = false; scrieStareDisc("proba-pierdere-stare.json", pierdereStare); }
}
// Radar v100.377: PROBA TIMPULUI („închid după 4 ore pe minus”) - aceeași tură, altă regulă (scripts/lib/tura-proba-pierdere.mjs: REGULA_TIMP).
// Pre-înregistrarea: docs/cercetare/2026-11-22-v100377-proba-timpului.md. Starea în data/proba-timp-stare.json, bilanțul în KV `proba:timp`.
import { turaProbaTimp as turaProbaTimpModul } from "./lib/tura-proba-pierdere.mjs";
const timpStare = stareDeDisc("proba-timp-stare.json");
async function turaProbaTimpColector() {
  if (process.env.COLECTOR_FARA_TIMP || timpStare.inLucru || Date.now() - (timpStare.la || 0) < 3600000 || Date.now() - (timpStare.esecLa || 0) < 2 * 3600000) return;
  timpStare.inLucru = true; timpStare.la = Date.now();
  try {
    const r = await turaProbaTimpModul({ acum: Date.now(), botiInchisi: botiInchisiCompleti, cereDrum: cereDrumInchis, citesteInghetat: () => inghetatDinKv("probaTimp"), trimite, jurnal }, timpStare);
    if (r && (r.judecati || r.episoadeNoi)) jurnal("proba timpului:", cate(r.judecati, "bot judecat", "boți judecați") + ",", cate(r.episoadeNoi, "episod nou", "episoade noi") + ", rămași", r.ramasi);
    SR.noteazaTura(sanatate(), "probaTimp", true, Date.now());
  } catch (e) { timpStare.esecLa = Date.now(); jurnal("proba timpului ESEC (reîncerc peste 2 ore)", SR.motivEroare(e)); SR.noteazaTura(sanatate(), "probaTimp", false, Date.now(), SR.motivEroare(e)); }
  finally { timpStare.inLucru = false; scrieStareDisc("proba-timp-stare.json", timpStare); }
}
// v101.170 (07.11, I-843 + pagina Probe): o dată pe oră - caietul de păreri (prețul la notare și la termen, din Binance; judecățile întregi în
// KV pareri:judecate) și stadiul probei A (din data/proba-a.jsonl, pentru „Unde e fiecare probă”). Starea caietului ține doar ora și simbolurile.
const pareriStare = {}, probaAStare = {};
// v101.171 (Radar v100.313): curba stopului la 6 ore (data/curba-stop.json + KV curbaStop); ora ultimei curbe se citește de pe disc la pornire
const curbaStopStare = (() => { try { const c = JSON.parse(fs.readFileSync(path.join(DATA, "curba-stop.json"), "utf8")); return { la: Number(c && c.la) || 0 }; } catch { return {}; } })();
async function turaCurbaStopColector() {
  if (process.env.COLECTOR_FARA_PROBE) return;
  try {
    const r = await turaCurbaStop({ acum: Date.now(), binance: binanceDirect, CurbaStop, trimite, jurnal, pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)),
      scrieDisc: (c) => scrieAtomic(path.join(DATA, "curba-stop.json"), c) }, curbaStopStare);
    if (r && r.facut) jurnal("curba stopului: " + TextRo.cate(r.perechi, "pereche", "perechi") + ", " + TextRo.cate(r.n24, "excursie", "excursii") + " pe 24 h");
  } catch (e) { curbaStopStare.esecLa = Date.now(); jurnal("curba stopului ESEC", SR.motivEroare(e)); }
}
// v101.174 (Radar v100.331, el 12.11: „3 … fă tot”): lărgimea crypto a Piața azi, la 30 de minute (starea în memorie: la repornire se reface)
const largimeStare = {};
async function turaLargimeCryptoColector() {
  if (process.env.COLECTOR_FARA_PROBE) return;
  try {
    const r = await turaLargimeCrypto({ acum: Date.now(), cere, binance: binanceDirect, LargimeCrypto, eCrypto: (b) => GridCalcul.eCrypto(b), trimite, jurnal }, largimeStare);
    if (r && r.facut) jurnal("lărgimea crypto: " + r.n + " din " + TextRo.cate(r.total, "monedă", "monede") + ", " + r.state + " " + Math.round(r.score) + "/100");
  } catch (e) { jurnal("lărgimea crypto ESEC", SR.motivEroare(e)); }
}
// v101.214 (Radar v100.395, el 26.11: „caută automat mereu genul ăsta de monede … mereu conectat la realitate și live”): monedele de bot direcțional,
// v101.216 (Radar v100.398, I-972): monedele agitate din primele 150 - o dată pe minut (ritmul în modul); lumânările în memorie, aprinderile și
// mesajele zilei pe disc (data/agitate.json). COLECTOR_FARA_AGITATE=1 o oprește (probe).
// v101.217 (Radar v100.399, I-976…I-978): tura ține și BILANȚUL (jurnalul pe zile, ce a urmat după aprindere, „peste Binance” la 15 minute,
// prin cererea directă cu pauze și oprire la interdicție) - tot în data/agitate.json; pagina primește rezumatele.
const agitateStare = {}, AGITATE_F = path.join(DATA, "agitate.json");
let agitateInLucru = false;
async function turaAgitateColector() {
  if (agitateInLucru || process.env.COLECTOR_FARA_AGITATE) return;
  agitateInLucru = true;
  try {
    const r = await turaAgitate({ acum: Date.now(), cere: (cale) => cere(cale, { faraContorPret: true }), binance: binanceDirect, trimite, trimiteAlerta, jurnal, pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)), Agitate, eCrypto: (b) => GridCalcul.eCrypto(b),
      citesteDisc: () => citesteStare({ citeste: () => fs.readFileSync(AGITATE_F, "utf8"), deoparte: () => fs.renameSync(AGITATE_F, AGITATE_F.replace(/\.json$/, "") + ".stricat-" + Date.now() + ".json"), jurnal }, agitateStare),   /* v101.217 (revizia 28.11): fișier necitit ≠ fișier gol */
      scrieDisc: (x) => scrieAtomic(AGITATE_F, x) }, agitateStare);
    if (r && r.facut && ((r.noi && r.noi.length) || r.piata)) jurnal("agitate:", r.piata ? "se mișcă toată piața" : "", r.noi && r.noi.length ? "aprinse " + r.noi.join(", ") : "");
  } finally { agitateInLucru = false; }
}
// o dată pe oră; urmărirea înainte și cheile Discordului pe disc (data/monede-bot.json), restul în memorie
const monedeBotStare = {}, MONEDE_BOT_F = path.join(DATA, "monede-bot.json");
let monedeBotInLucru = false;
async function turaMonedeBotColector() {
  if (monedeBotInLucru || process.env.COLECTOR_FARA_MONEDE_BOT) return;
  monedeBotInLucru = true;
  try {
    // boții de semnal pornit vin cu activ:false și ruleaza:true (bot-orders v100.380) - intră și ei (MMT / HYPE / BNB pe 26.11)
    const boti = () => (ultimiiBoti || []).filter((b) => b && (b.activ !== false || b.ruleaza === true)).map((b) => ({ s: String(b.baza || "").replace(/\.PERP$/i, "").toUpperCase(), dir: String(b.directie || "").toLowerCase(), id: b.id })).filter((b) => b.s);
    const r = await turaMonedeBot({ acum: Date.now(), binance: binanceDirect, cere, trimite, trimiteAlerta, jurnal, MonedeBot, RegulaLui, boti,
      citesteDisc: () => { try { return JSON.parse(fs.readFileSync(MONEDE_BOT_F, "utf8")); } catch { return {}; } }, scrieDisc: (o) => scrieAtomic(MONEDE_BOT_F, o) }, monedeBotStare);
    if (r && r.facut) jurnal("monede de bot: " + r.n + " citite · Doar Short " + (r.short.slice(0, 3).join(", ") || "—") + " · Doar Long " + (r.long.slice(0, 3).join(", ") || "—") + (r.junkBoti.length ? " · boți pe junk: " + r.junkBoti.join(", ") : ""));
  } catch (e) { jurnal("monede de bot ESEC", SR.motivEroare(e)); }
  monedeBotInLucru = false;
}
/* v101.219 (02.12.2026, Radar v100.403, el: „in radar vreau sa pui in sugestii cu scor de la 1-10 primele 20 de monezi in trend puternic de pe pionex
   si directia lui”): tura „Trend puternic acum” (scripts/lib/tura-trend-puternic.mjs). La o bară de 4 h închisă nouă: lista din barele de pe disc
   (data/pionex-4h, ținute la zi de clasament; tura nu cere nicio lumânare, doar coada monedelor ieșite din top la judecată), notarea zilei și
   judecata la 7 zile; urmărirea pe disc (data/trend-puternic-urmarire.json + .bak), ritmul și tickerul barei în memorie. Fără Discord. */
const TREND_PUTERNIC_F = path.join(DATA, "trend-puternic-urmarire.json"), trendPuternicMem = {};
/* F17 (04.12.2026): EXCLUSE-ul turei = EXCLUSE + acțiunile tokenizate cu simbolul fără „X” (ANT_USDT_PERP are baza ANTX), din lista simbolurilor
   PERP (ținută 6 h de simboluriPerpLista), cerută cel mult o dată la 10 min: o listă picată nu se cere la fiecare tură grea. Picată ⇒ excluderile
   de dinainte, altfel doar EXCLUSE (cu un rând în jurnal). var: citite din tură, ca un `let` să nu dea TDZ */
var trendPuternicExcluse = null, trendPuternicExcluseLa = 0, trendPuternicExcluseRau = false;
/* revizia ramurii (pe-viu-2): reîncercarea rămâne la 10 min, dar rândul de jurnal se scrie doar când se schimbă starea - la începutul căderii și o
   dată la revenire - nu la fiecare încercare (144 de rânduri pe zi cât ține căderea) */
async function excluseTrendPuternic() {
  if (Date.now() - trendPuternicExcluseLa >= 10 * 60000) {
    trendPuternicExcluseLa = Date.now();
    try {
      trendPuternicExcluse = excluseCuBaza(EXCLUSE, await simboluriPerpLista(), GridCalcul);
      if (trendPuternicExcluseRau) { trendPuternicExcluseRau = false; jurnal("trend puternic: lista simbolurilor PERP a revenit"); }
    } catch (e) {
      /* v101.220 (I-996, 05.12): picată de la pornire ⇒ EXCLUSE + lista de rezervă a acțiunilor (GridClasament.nuCryptoRezerva: ANT ⇒ ANTUSDT), nu doar
         EXCLUSE, cu care ANT putea intra în univers; lista adevărată o înlocuiește când revine */
      const dinainte = !!trendPuternicExcluse, rez = !dinainte && GridClasament && GridClasament.nuCryptoRezerva ? GridClasament.nuCryptoRezerva() : [];
      if (rez.length) trendPuternicExcluse = new Set([...EXCLUSE, ...rez.map((n) => n + "USDT")]);
      if (!trendPuternicExcluseRau) { trendPuternicExcluseRau = true; jurnal("trend puternic: lista simbolurilor PERP n-a venit - " + (dinainte ? "rămân excluderile de dinainte" : rez.length ? "EXCLUSE + lista de rezervă (" + rez.join(" ") + ")" : "doar EXCLUSE (acțiunile cu simbolul fără X pot intra în univers)") + "; reîncerc la 10 min, fără alt rând până revine", SR.motivEroare(e)); }
    }
  }
  return trendPuternicExcluse || EXCLUSE;
}
/* v101.224 (14.12.2026, Radar v100.408): „Semnale aliniate” (scripts/lib/tura-semnale-aliniate.mjs), la 5 minute. Pionex: 2 cereri pe tură; lumânările de la
   Binance. Jurnalul pe disc (data/semnale-aliniate-jurnal.json + .bak): {} doar la prima pornire, null (stricat, fără .bak) oprește scrierea. var: fără TDZ */
var ALINIATE_F = path.join(DATA, "semnale-aliniate-jurnal.json"), aliniateMem = {}, aliniateInLucru = false;
async function turaAliniateColector() {
  if (aliniateInLucru || process.env.COLECTOR_FARA_ALINIATE) return;
  aliniateInLucru = true;
  try {
    const r = await turaSemnaleAliniate({ acum: () => Date.now(), A: SemnaleAliniate, raport: TrendPuternic.raport, binance: binanceDirect, cere: (c) => cere(c, { faraContorPret: true }), trimite,
      simboluri: () => simboluriPerpLista(), excluse: () => excluseTrendPuternic(), eCrypto: (b) => GridCalcul.eCrypto(b), formaActiuni: (l) => GridCalcul.nuCryptoDupaForma(l),
      jurnalDisc: {
        citeste: () => {
          let frati = []; try { frati = fs.readdirSync(DATA).filter((f) => f.startsWith(path.basename(ALINIATE_F) + ".stricat-")); } catch { frati = []; }
          return !fs.existsSync(ALINIATE_F) && !fs.existsSync(ALINIATE_F + ".bak") && !frati.length ? {} : citesteCuBak(ALINIATE_F, null);
        },
        scrie: (o) => { scrieAtomic(ALINIATE_F, o); copieBak(ALINIATE_F); } } }, aliniateMem);
    if (r && r.facut) SR.noteazaTura(sanatate(), "aliniate", true, Date.now());
  } catch (e) { jurnal("semnale aliniate ESEC", SR.motivEroare(e)); SR.noteazaTura(sanatate(), "aliniate", false, Date.now(), SR.motivEroare(e)); }
  finally { aliniateInLucru = false; }
}
async function turaTrendPuternicColector() {
  if (process.env.COLECTOR_FARA_TREND_PUTERNIC || trendPuternicMem.inLucru) return;
  trendPuternicMem.inLucru = true;
  try {
    const r = await turaTrendPuternic({ acum: () => Date.now(), cere: (c) => cere(c, { faraContorPret: true }), trimite, jurnal, pauza: (ms) => new Promise((rs) => setTimeout(rs, ms)),
      citesteBare: (s) => { try { const x = JSON.parse(fs.readFileSync(path.join(DATA, "pionex-4h", String(s).replace(/[^A-Za-z0-9_]/g, "") + ".json"), "utf8")); return x && Array.isArray(x.inchise) ? x.inchise : null; } catch { return null; } },
      klines4h: (s, p) => klines4h(s, p), TrendPuternic, GridClasament, GridSim, spark, STABILE: Agitate.STABILE, EXCLUSE: await excluseTrendPuternic(), clasamentInLucru: () => clasamentInLucru,
      stare: {
        /* {} doar la prima pornire (fără fișier, fără .bak și fără un .stricat-* lăsat de citesteCuBak); altfel fișierul sau copia lui .bak, iar null
           (stricat și fără .bak) oprește scrierile până la repararea de mână */
        citeste: () => {
          let frati = []; try { frati = fs.readdirSync(DATA).filter((f) => f.startsWith(path.basename(TREND_PUTERNIC_F) + ".stricat-")); } catch { frati = []; }
          if (!fs.existsSync(TREND_PUTERNIC_F) && !fs.existsSync(TREND_PUTERNIC_F + ".bak") && !frati.length) return {};
          return citesteCuBak(TREND_PUTERNIC_F, null);
        },
        scrie: (o) => { scrieAtomic(TREND_PUTERNIC_F, o); copieBak(TREND_PUTERNIC_F); } } }, trendPuternicMem);
    if (r && r.facut) SR.noteazaTura(sanatate(), "trendPuternic", true, Date.now());
    else if (r && r.facut === false) SR.noteazaTura(sanatate(), "trendPuternic", false, Date.now(), "trend puternic: " + r.motiv);
  } catch (e) { jurnal("trend puternic ESEC (reîncerc peste 10 min)", SR.motivEroare(e)); SR.noteazaTura(sanatate(), "trendPuternic", false, Date.now(), SR.motivEroare(e)); }
  finally { trendPuternicMem.inLucru = false; }
}
async function turaProbeColector() {
  if (process.env.COLECTOR_FARA_PROBE) return;
  try { const r = await turaPareri({ binance: binanceDirect, cere, trimite, jurnal }, pareriStare); if (r && r.scrise) jurnal("caietul de păreri: " + TextRo.cate(r.scrise, "judecată ținută", "judecăți ținute")); }
  catch (e) { jurnal("caiet ESEC", SR.motivEroare(e)); }
  await turaCurbaStopColector();   // v101.171: curba stopului (la 6 ore; după direcție, ca cererile Binance să nu se suprapună)
  await turaLargimeCryptoColector();   // v101.174: lărgimea crypto (la 30 min; după curbă, tot prin cererile Binance comune)
  const acum = Date.now();
  if (acum - (probaAStare.la || 0) < 3600000) return;
  probaAStare.la = acum;
  try { let pa = ""; try { pa = fs.readFileSync(path.join(DATA, "proba-a.jsonl"), "utf8"); } catch { pa = ""; } await trimite("/api/istoric-bot?action=probaA", { la: acum, ...stadiuProbaA(pa) }); }
  catch (e) { jurnal("proba A stadiu", SR.motivEroare(e)); }
}
// v101.113 (I-630): proba PAZNIC–lățime o dată pe zi, de la 12:00 RO, cât timp PAZNIC mai rulează (stare.json există); 13.10 a fost ratată de mână.
// Se scoate odată cu PAZNIC (oprirea e plănuită pe 18–19.10).
const probaLatimeStare = {}, PAZNIC_STARE = "C:/Users/Cimin/PAZNIC-CRYPTO/stare.json";
async function turaProbaLatimePaznic() {
  const acum = Date.now(), r = saptamanaRo(acum);
  if (probaLatimeStare.inLucru || r.ora < 12 || probaLatimeStare.data === r.data || !fs.existsSync(PAZNIC_STARE)) return;
  probaLatimeStare.inLucru = true; probaLatimeStare.data = r.data;
  try {
    const out = await new Promise((res) => execFile(process.execPath, [path.join(RAD, "scripts", "proba-latime-vs-paznic.mjs")], { cwd: RAD, timeout: 170000, windowsHide: true }, (e, so) => res({ e, so: String(so || "") })));
    const ultima = out.so.split(/\r?\n/).filter(Boolean).pop() || "";
    jurnal("proba PAZNIC–lățime: " + (out.e ? "PICATĂ (" + (out.e.code != null ? "exit " + out.e.code : out.e.message) + ") · " : "") + ultima.slice(0, 160));
  } finally { probaLatimeStare.inLucru = false; }
}
async function turaSectoareColector() {
  try {
    await turaSectoareModul({ cere, trimite, jurnal, Factori, GridCalcul, bareZi: bareZiCont, fetch, registru: registruVf,
      universDisc: { citeste: () => { try { return JSON.parse(fs.readFileSync(UNIVERS_FIS, "utf8")); } catch { return null; } }, scrie: (x) => { try { scrieAtomic(UNIVERS_FIS, x); } catch {} } } }, sectoareStare);
  } finally { scrieStareDisc("sectoare-stare.json", sectoareStare); }
}
async function turaRisc() {
  const zi = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest" }).format(new Date());
  if (riscInLucru || profilStare.riscZi === zi || Date.now() - riscEsec < 3600000) return;
  riscInLucru = true;
  try {
    // revizia (R8): arhiva sau istoricul T212 picate ⇒ nu trimit un raport ciuntit peste cel bun; reîncerc peste o oră (ziua rămâne nemarcată)
    const a = await cere("/api/istoric-bot?action=botiInchisi"); if (!a || !Array.isArray(a.boti) || !a.boti.length) throw new Error("arhiva boților n-a venit");
    const boti = await botiInchisiToti(), v = citesteVarsSigur();
    let umpleri = [];
    if (v.T212_API_KEY && v.T212_API_SECRET) { let h = null; try { h = await cere("/api/t212?action=istoric"); } catch (e) { h = null; } if (!h || !Array.isArray(h.umpleri)) throw new Error("istoricul T212 n-a venit"); umpleri = h.umpleri; }
    const risc = RiscLuna.raport({ boti, umpleri, perechi: T212.perechi(umpleri), acum: Date.now() });
    await trimite("/api/istoric-bot?action=risc", { risc });
    profilStare.riscZi = zi; try { scrieAtomic(PROFIL_STARE, profilStare); } catch {}
    jurnal("risc:", risc.boti ? cate(risc.boti.n, "bot", "boți") + ", ritmul " + risc.boti.ritm.K : "fără boți", "·", risc.actiuni ? cate(risc.actiuni.n, "episod", "episoade") + " T212" : "fără T212");
    SR.noteazaTura(sanatate(), "risc", true, Date.now());
  } catch (e) { riscEsec = Date.now(); jurnal("risc ESEC (reîncerc peste o oră)", SR.motivEroare(e)); SR.noteazaTura(sanatate(), "risc", false, Date.now(), SR.motivEroare(e)); }
  riscInLucru = false;
}
let cazuriInLucru = false, cazuriEsec = 0;
async function turaCazuri() {
  const zi = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest" }).format(new Date());
  if (cazuriInLucru || profilStare.cazuriZi === zi || Date.now() - cazuriEsec < 3600000) return;
  cazuriInLucru = true;
  try {
    const tr = JurnalTrade.din(await botiInchisiCompleti()).sort((a, b) => (b.pornit || 0) - (a.pornit || 0)).slice(0, 6000), harta = simbolPeMoneda();
    // v101.69: barele arhivei (de la cel mai vechi bot) + cele de acum, unite (o bară o singură dată)
    const bareDe = bareArhivaPeTura(harta);
    await preincarcaBare(bareDe, tr.map((t) => t.moneda));
    const cz = Asemanatoare.cazuri(tr, bareDe);
    // v101.74 (revizia R4): bilanțurile ADX și becuri socotite aici, o dată pe noapte (pe pagină țineau firul 1–2 s) - stau lângă cazuri
    let bilant = null;
    try {
      const bA = Asemanatoare.bilantAdx(cz), bS = Asemanatoare.bilantSemafor(cz);
      // v101.103 (corecția pentru teste multiple): și p-ul fiecărui bilanț, pentru registrul comun al testelor
      bilant = { adx: Asemanatoare.textAdx(bA), sem: Asemanatoare.textSemafor(bS), teste: [{ nume: "Boții porniți cu ADX sub 20 față de cei în trend (peste 25)", p: bA.p ?? null, difMed: bA.difMed ?? null, verdict: bA.verdict }, { nume: "Boții porniți fără bec împotrivă (4 h, 1 zi) față de cei cu unul", p: bS.p ?? null, difMed: bS.difMed ?? null, verdict: bS.verdict }] };
    } catch (e) { jurnal("cazuri: bilanț ESEC", e.message); }
    await trimite("/api/istoric-bot?action=cazuri", { la: Date.now(), cazuri: cz, bilant });
    profilStare.cazuriZi = zi; try { scrieAtomic(PROFIL_STARE, profilStare); } catch {}
    jurnal("cazuri:", cz.length, "cu starea de la pornire:", cz.filter((c) => c.stare).length, "cu ADX:", cz.filter((c) => c.adx != null).length);
    SR.noteazaTura(sanatate(), "cazuri", true, Date.now());
  } catch (e) { cazuriEsec = Date.now(); jurnal("cazuri ESEC (reincerc peste o ora)", SR.motivEroare(e)); SR.noteazaTura(sanatate(), "cazuri", false, Date.now(), SR.motivEroare(e)); }
  cazuriInLucru = false;
}
// v101.29 (I-472): jurnalul deciziilor - o data pe ora: botii activi + inchisii din ultimele 7 zile cu decizii; fiecare decizie se judeca
// la 24 h pe totalul din istoricul botului (sau pe rezultatul final, daca s-a inchis inainte); toate -> KV decizii-socoteala
let deciziiLa = 0, deciziiInLucru = false;
async function turaDecizii() {
  if (deciziiInLucru || Date.now() - deciziiLa < 3600000) return;
  deciziiInLucru = true; deciziiLa = Date.now();
  try {
    const act = await cereBotiPorniti(), ids = new Set(((act && act.bots) || []).map((b) => String(b.id)));
    const inchisi = JurnalTrade.din((await botiInchisiToti()).filter((x) => Number(x.closeTime) > Date.now() - 7 * 86400000));
    const finale = {}; for (const t of inchisi) { ids.add(String(t.id)); finale[String(t.id)] = { total: Number.isFinite(t.net) ? t.net : t.rezultat, la: t.inchis }; }
    // revizia 01.10 (I5): si botii inchisi de mult - deciziile lor raman in socoteala (altfel „încă N din 30” scadea)
    try { const kb = await cere("/api/istoric-bot?action=deciziiBoti"); for (const id of (kb && kb.boti) || []) ids.add(String(id)); } catch (e) { jurnal("decizii: lista botilor", e.message); }
    const toate = [];
    for (const id of ids) {
      await new Promise((r) => setTimeout(r, 700));
      const v = await cere("/api/istoric-bot?action=decizie&bot=" + encodeURIComponent(id)).catch(() => null), l = v && Array.isArray(v.decizii) ? v.decizii : [];
      if (!l.length) continue;
      let nou;
      if (/^t212-/.test(id)) {   // v101.33: deciziile pe actiuni - la 5 zile de bursa pe pretul actiunii
        const d = l.some((e) => e.r === undefined || e.r === null) ? await cere("/api/t212?action=preturi&interval=1d&ticker=" + encodeURIComponent(id.slice(5))).catch(() => null) : null;
        nou = Consiliu.judecaDecizieActiune(l, d ? bareTicker(d.randuri || [], id.slice(5)) : [], Date.now());
      } else {
        const ist = l.some((e) => e.r === undefined || e.r === null) ? ((await cere("/api/istoric-bot?bot=" + encodeURIComponent(id) + "&ore=168").catch(() => null)) || {}).intrari || [] : [];
        nou = Consiliu.judecaDecizii(l, ist, finale[id] || null, Date.now());
      }
      if (JSON.stringify(nou) !== JSON.stringify(l)) await trimite("/api/istoric-bot?action=decizie", { bot: id, lista: nou });
      if (!/^t212-/.test(id)) toate.push(...nou);   // revizia 01.10 (I3): deciziile pe actiuni (lei, la 5 zile) nu intra in socoteala botilor (USDT, la 24 h)
    }
    const s = Consiliu.socotealaDecizii(toate);
    await trimite("/api/istoric-bot?action=deciziiSocoteala", { la: Date.now(), ...s });
  } catch (e) { jurnal("decizii ESEC", e.message); }
  deciziiInLucru = false;
}

// v101.65 (ideea 1): bilanțul Busolei despre predicțiile 🧠 ale Radarului - fișierul ei de pe același PC (cron-ul Busolei îl scrie; pe pagina ei
// nu apare), urcat în KV când `la` se schimbă; se uită cel mult o dată la 10 minute; fișier lipsă/stricat = nimic (fără jurnal la fiecare minut)
const BUSOLA_BILANT = process.env.BUSOLA_BILANT || "C:/Users/Cimin/busola/cron/stare/din-radar-bilant.json";
let bilantLa = 0, bilantTrimise = null, bilantVazutLa = 0, bilantInLucru = false;
async function turaBilantBusola() {
  if (bilantInLucru || Date.now() - bilantVazutLa < 10 * 60000) return;
  bilantVazutLa = Date.now();
  // revizia 🟡5: și câte predicții îi trimite Radarul acum (ce pleacă în pentru-busola.json din reteaUltim) - cu 0 judecate, rândul de pe
  // pagină arată dacă legătura e vie; se retrimite doar când s-a schimbat `la` (Busola a remăsurat) sau numărul trimis
  const trimise = Object.values(reteaUltim).reduce((s, l) => s + (Array.isArray(l) ? l.length : 0), 0);
  const b = bilantDinBusola(citesteJson(BUSOLA_BILANT, null), trimise); if (!b || (b.la === bilantLa && b.trimise === bilantTrimise)) return;
  bilantInLucru = true;
  try { await trimite("/api/istoric-bot?action=busolaRetea", b); bilantLa = b.la; bilantTrimise = b.trimise; jurnal("busola: bilanțul 🧠 urcat -", cate(b.retea.judecate, "predicție judecată", "predicții judecate") + " ·", b.retea.verdict, "· Radarul îi trimite", cate(trimise, "predicție", "predicții")); }
  catch (e) { jurnal("busola: bilanțul ESEC", e.message); }
  bilantInLucru = false;
}

// v101.166 (I-833): starea sănătății (rutele 5xx, turele fără reușită) - în meta(), pe disc, peste reporniri
function sanatate() { const m = meta(), s = m.sanatate; return s && typeof s === "object" && !Array.isArray(s) ? s : (m.sanatate = {}); }   /* revizia finală 05.12: o listă / un text ⇒ refăcută */
// v101.166 (I-838, auditul final 05.11): ~10.000 de cereri Pionex pe zi de pe IP-ul VPS-ului, comun cu Busola. (1) lista boților porniți: o
// citire la 30 s pentru turele care NU dau alerte de lichidare / stop (tura alertelor citește proaspăt și o pune aici); (2) lumânările de 4h
// ale clasamentului și cele zilnice ale scanului: de pe disc (data/pionex-4h, data/pionex-1d), doar coada, bara în curs la prețul tickerului;
// (3) lumânările de 1 h de dimineață (Range Filter, Trade-ul zilei, proba A): o singură dată la 15 min. var: citite din ture (fără TDZ).
var cacheBoti = creeazaCacheBoti({ cere: (c) => cere(c) });
function cereBotiPorniti() { return cacheBoti.citeste(); }
function cereCuCache(cale, opt) { return cale === "/api/bot-orders" && !(opt && opt.method) ? cacheBoti.citeste() : cere(cale, opt); }
var lumanari1hMemo = creeazaMemo({ ttlMs: 15 * 60000 });
function lumanari1h(s) { return lumanari1hMemo.ia(String(s), () => cere("/api/market?type=pionex_klines&symbol=" + encodeURIComponent(s) + "&interval=60M&limit=500")); }
function cereCu1h(cale, opt) { const m = /^\/api\/market\?type=pionex_klines&symbol=([^&]+)&interval=60M&limit=500$/.exec(String(cale)); return m && !(opt && opt.method) ? lumanari1h(decodeURIComponent(m[1])) : cere(cale, opt); }
var preturiPerpMemo = creeazaMemo({ ttlMs: 10 * 60000 });
function preturiPerpTicker() { return preturiPerpMemo.ia("perp", async () => { const t = await cere("/api/market?type=pionex_tickers&market=PERP"), o = {}; for (const x of (t && t.data && t.data.tickers) || []) { const p = Number(x && x.close); if (x && x.symbol && p > 0) o[x.symbol] = p; } return o; }); }
var lumanariMem4h = {}, lumanariMem1d = {}, lumanariCereri = { la: 0, n: 0 };
async function klinesDisc(dosar, mem, pas, lim, interval, s, pret) {
  const fis = (sim) => path.join(DATA, dosar, String(sim).replace(/[^A-Z0-9_]/gi, "") + ".json");
  const r = await klinesIncrementale({ simbol: String(s), pas, limitaIntreg: lim, acum: Date.now(), pretAcum: pret, memorie: mem,
    citeste: (sim) => { try { return JSON.parse(fs.readFileSync(fis(sim), "utf8")); } catch { return null; } },
    scrie: (sim, v) => { try { fs.mkdirSync(path.join(DATA, dosar), { recursive: true }); scrieAtomic(fis(sim), v); } catch (e) { jurnal("lumanari " + interval + " nescrise", sim, e.message); } },
    cereKlines: async (limit) => {
      await new Promise((rs) => setTimeout(rs, 1600));   // ruta publică a serverului: 45 de cereri pe minut, împărțite cu pagina - pauza doar înaintea unei cereri
      const k = await cere("/api/market?type=pionex_klines&symbol=" + encodeURIComponent(s) + "&interval=" + interval + "&limit=" + limit), l = k && k.data && Array.isArray(k.data.klines) ? k.data.klines : null;
      if (!l) throw new Error((k && (k.error || k.message || k.code)) || "fara lumanari " + interval);
      return l;
    } });
  lumanariCereri.n += r.cereri;
  return r.klines;
}
function klines4h(s, pret) { return klinesDisc("pionex-4h", lumanariMem4h, 4 * 3600000, 500, "4H", s, pret); }
function klines1d(s, pret) { return klinesDisc("pionex-1d", lumanariMem1d, 86400000, 400, "1D", s, pret); }
// v101.191 (Oscilo): barele de 1 h ale primelor 100 PERP pe disc (data/pionex-1h), o dată pe zi doar coada (~26 de bare); 500 de bare ≈ 20 de zile
var lumanariMem1h = {};
function klines1hDisc(s) { return klinesDisc("pionex-1h", lumanariMem1h, 3600000, 500, "60M", s, null); }
// v101.166 (I-833): o dată pe tură - erorile 5xx de 30 min pe o rută, turele fără reușită de 24 h (un mesaj la cădere, „a revenit” la primul răspuns bun)
async function turaSanatate() {
  /* v101.220 (I-993 (4)): și scrierile pe acțiune (SR.pasScrieri), după pas5xx: un 5xx anunțat deja de alerta rutei nu mai vorbește a doua oară;
     revizia scepticului (E): nici expirările, cât citirea boților pică (citireRea are vocea ei) */
  const st = sanatate(), acum = Date.now(), p = SR.pas5xx(st, acum), t = SR.pasTure(st, acum), w = SR.pasScrieri(st, acum, { citireRea: !!meta().citireRea });
  if (!(p.cadere.length || p.revenit.length || t.cazute.length || t.revenite.length || w.cazute.length || w.revenite.length)) return;
  scrieStare();
  if (p.cadere.length) { jurnal("sanatate: erori 5xx de cel puțin 30 min pe " + p.cadere.map((x) => x.ruta + " (" + x.n + ")").join(", ")); await trimiteAlerta(MesajeColector.rute5xx(p.cadere), null, "sanatate-5xx"); }
  if (p.revenit.length) { jurnal("sanatate: rutele merg iar - " + p.revenit.map((x) => x.ruta).join(", ")); await trimiteAlerta(MesajeColector.rute5xxRevenit(p.revenit), null, "sanatate-5xx"); }
  if (t.cazute.length) { jurnal("sanatate: ture fără reușită de 24 h - " + t.cazute.map((x) => x.tura + " (" + x.motiv + ")").join(", ")); await trimiteAlerta(MesajeColector.tureCazute(t.cazute), null, "sanatate-ture"); }
  if (t.revenite.length) { jurnal("sanatate: turele merg iar - " + t.revenite.map((x) => x.tura).join(", ")); await trimiteAlerta(MesajeColector.tureRevenite(t.revenite), null, "sanatate-ture"); }
  if (w.cazute.length) { jurnal("sanatate: scrieri refuzate la rând - " + w.cazute.map((x) => x.actiune + " (" + x.status + ")").join(", ")); await trimiteAlerta(MesajeColector.scrieriCazute(w.cazute), null, "sanatate-scrieri"); }
  if (w.revenite.length) { jurnal("sanatate: scrierile trec iar - " + w.revenite.map((x) => x.actiune).join(", ")); await trimiteAlerta(MesajeColector.scrieriRevenite(w.revenite), null, "sanatate-scrieri"); }
}

// v101.166 (I-831): de la 08:00, UN mesaj cu ce a stat noaptea doar în Radar (politica-alerte.rezumatNoapte); o noapte nepovestită (colectorul
// oprit dimineața) se aruncă a doua zi, nu pleacă cu o zi întârziere
// revizia v100.306: bucla o pornește fără await la fiecare tură ⇒ cu Discord lent (> o tură) rezumatul ar fi plecat de două ori; `var`, nu
// `let` (capcana TDZ a variabilelor de modul citite devreme)
var rezumatNoapteInZbor = false;
async function turaRezumatNoapte() {
  if (rezumatNoapteInZbor) return;
  rezumatNoapteInZbor = true;
  try {
    const mN = meta(), st = mN.noapte; if (!st || !(st.n > 0)) return;
    const acum = Date.now(), r = POL.rezumatNoapte(st, acum);
    if (r) { if (await trimiteAlerta(r, null, r.cheie)) { POL.golesteNoapte(st); scrieStare(); } }
    else if (st.zi && st.zi < POL.ziRo(acum)) { jurnal("rezumatul nopții din " + st.zi + " n-a plecat (colector oprit dimineața) - aruncat"); POL.golesteNoapte(st); scrieStare(); }
  } finally { rezumatNoapteInZbor = false; }
}
// v101.215 (Radar v100.396, I-960): rezumatul informărilor dese, la cel puțin 3 h de la prima strânsă, ziua (politica-alerte.rezumatZi); tot fără
// await din buclă ⇒ steagul „în zbor”, ca la rezumatul nopții
var rezumatZiInZbor = false;
async function turaRezumatZi() {
  if (rezumatZiInZbor) return;
  rezumatZiInZbor = true;
  try {
    const mZ = meta(), st = mZ.rezumatZi; if (!st || !(st.n > 0)) return;
    const r = POL.rezumatZi(st, Date.now()); if (!r) return;
    /* revizia (🟡): starea se desprinde ÎNAINTE de await - ce se notează cât rezumatul e în zbor intră în următorul; nereușit ⇒ pus la loc peste ea */
    mZ.rezumatZi = {}; let ok = false;
    try { ok = await trimiteAlerta(r, null, r.cheie); } catch (e) { jurnal("rezumatul zilei", e.message); }
    if (!ok) POL.unesteRezumat(mZ.rezumatZi, st);
    scrieStare();
  } finally { rezumatZiInZbor = false; }
}
async function bucla() {
  iesiLaSemnal();   // v100.259 (punctul 17)
  // v100.267 (auditul 29.10): pulsul (turaGataLa ⇒ turaLa din poză + bătaia la paznic) se mișcă DOAR cu boții citiți; înainte se mișca și când
  // citirea pica (tura prindea eroarea și ieșea normal), iar paznicul nu putea spune „bucla alertelor stă” cu serverul :8788 mort
  turaInCurs = true; try { if (await tura()) turaGataLa = Date.now(); } catch (e) { jurnal("tură", e.message); } finally { turaInCurs = false; }
  iesiLaSemnal();   // v100.272 (revizia): semnalul venit în tură ⇒ ieșirea acum, la capătul ei (nu cu o alertă în zbor)
  // v98.2 (audit 28.09, #1): planurile si poza cer amandoua pozitiile T212 - una dupa alta, nu deodata (serverul leaga oricum
  // cererile identice in zbor; asa nici cele diferite nu se calca in aceeasi secunda)
  turaPlanuriT212().catch((e) => jurnal("planuri t212", e.message)).then(() => turaPoza()).catch((e) => jurnal("poza", e.message));
  turaCopie();
  curataContBare();   // v101.116 (🔵10): o dată pe zi
  golesteCoada().catch((e) => jurnal("coada discord", e.message));   // v100.40
  turaRezumatNoapte().catch((e) => jurnal("rezumatul nopții", e.message));
  santinelaDimineata();   /* el, 05.12: perpetuele „de verificat” găsite noaptea, mesajul după 07:00 */
  turaRezumatZi().catch((e) => jurnal("rezumatul zilei", e.message));   // v101.215 (I-960)
  turaSanatate().catch((e) => jurnal("sanatate", e.message));   // v101.166 (I-833): penele tăcute - 5xx pe rută, ture fără reușită 24 h   // v101.166 (I-831): ce a stat noaptea doar în Radar, un mesaj de la 08:00
  golesteCoadaKv().catch((e) => jurnal("coada kv", e.message));   // v101.116 (C6): alertele ratate în KV
  canalEvaluari.goleste().then(() => turaCanalEvaluari()).catch((e) => jurnal("coada evaluari", e.message));   // v101.153: coada canalului de evaluări; v101.154: + nota din Radar când nu merge
  const greleOk = Date.now() >= ritmPauzaPana;   // v101.116 (C6): 60 s după un 429 de ritm, turele grele nu pornesc
  // v100.259 (auditul 23.10, punctul 6): la pornire nu mai pleacă toate deodată (timeout-uri grupate) - prima tură doar alertele (bucla boților,
  // T212, poza, cozile, paznicul), a doua și turele medii, de la a treia și cele grele (S.valPornire). COLECTOR_O_TURA (o singură tură) le pornește pe toate.
  const val = process.env.COLECTOR_O_TURA ? { medii: true, grele: true } : S.valPornire(turaNr);
  turaPerechiOra().catch((e) => jurnal("perechi pe ora", e.message));   // v100.40
  if (val.medii) turaSocoteala().catch((e) => jurnal("socoteala", e.message));   // v100.43 (I-466)
  if (val.medii) turaFrana().catch((e) => { jurnal("frana", SR.motivEroare(e)); SR.noteazaTura(sanatate(), "frana", false, Date.now(), SR.motivEroare(e)); });   // v100.43 (I-468); v101.166 (I-833): + sănătatea turei
  if (val.grele && greleOk) turaProfil().then(() => turaArhivaOre()).then(() => turaCazuri()).then(() => turaRisc()).then(() => turaVarianteNoapte()).then(() => turaProfilActiuni()).catch((e) => jurnal("profil/cazuri", e.message));   // v101.31: + profilurile actiunilor   // v101.26 (pachetul 1) + v101.28 (I-469)
  if (val.grele) turaProbabilitati().catch((e) => jurnal("probabilitati", e.message));   // v101.27 (pachetul 2a)
  if (val.grele) turaReteaColector().catch((e) => jurnal("retea", e.message));   // v101.56 (rețeaua neuronală, livrarea 1): noaptea, o dată pe zi
  if (val.grele) turaNevazutLunar().catch((e) => jurnal("nevăzut", e.message));   // v100.356 (I-895; revizia 🔵5: DUPĂ rețea, care se marchează „în lucru” pe loc): o dată la 30 de zile, noaptea
  if (val.grele) turaSugestiiColector().catch((e) => jurnal("sugestii", e.message));   // v101.58 (reveniri + short): o dată pe zi, de la 8:00
  if (val.medii) turaDecizii().catch((e) => jurnal("decizii", e.message));   // v101.29 (I-472)
  if (val.medii) turaPerechi().catch((e) => jurnal("perechi", e.message));   // v101.30 (I-477)
  if (val.medii) turaSocotealaActiuni().catch((e) => jurnal("socoteala actiuni", e.message));   // v101.33
  if (val.medii) turaArhivaBoti().catch((e) => jurnal("arhiva boti inchisi", e.message)).then(() => turaScor()).catch((e) => jurnal("scor sezon", e.message));   // v101.127: scorul sezonului după arhivă (garda v100.25 cere forma turaArhivaBoti().catch)
  turaPaznic().catch(() => {});
  turaAgitateColector().catch((e) => jurnal("agitate", e.message));   /* v101.216 (Radar v100.398, I-972): la fiecare bătaie; ritmul de un minut e în modul */
  if (val.grele) turaFuturesProbaColector().catch((e) => jurnal("futures proba", e.message));   // v101.142 (F7): o dată pe oră
  if (val.medii) turaBilantBusola().catch((e) => jurnal("busola bilanț", e.message));   // v101.65 (ideea 1): bilanțul Busolei despre predicțiile 🧠, în KV
  if (val.medii) turaPiataColector().catch((e) => jurnal("piata", e.message));
  if (val.medii) turaNotaTvColector().catch((e) => jurnal("nota tv", e.message));
  if (val.medii) turaOsciloColector().catch((e) => jurnal("oscilo", e.message));   // v101.191: o dată pe zi după 00:30 UTC (în modul: st.zi)
  if (val.medii) turaProbaPierdereColector().catch((e) => jurnal("proba pierderii", e.message));   // Radar v100.377: o dată pe oră, după proba marginii
  if (val.medii) turaProbaTimpColector().catch((e) => jurnal("proba timpului", e.message));   // Radar v100.377: a doua regulă pe bani, tot o dată pe oră
  if (val.medii) turaProbaMargineColector().catch((e) => jurnal("proba marginii", e.message));   // Radar v100.374 (I-898 + I-908): o dată pe oră, câte 90 de boți închiși
  if (val.medii) turaTreiLaRandColector().catch((e) => jurnal("3 la rând", e.message));   // Radar v100.360: proba „3 la rând”, o dată pe zi după 00:30 UTC (în modul: st.zi)
  if (val.medii) turaSimUrmarireColector().catch((e) => jurnal("urmărirea Simulatorului", e.message));   // v101.189 (ideea 3): o dată pe oră   // v101.178 (I-875): jurnalul notei TradingView, o notare pe bară de 4 ore
  if (val.grele) turaContColector().catch((e) => jurnal("cont", e.message));   // v101.102 (contul întreg): la 6 ore
  if (val.grele) turaVerdicteColector().catch((e) => jurnal("verdicte", e.message));
  if (val.grele) turaSectoareColector().catch((e) => jurnal("sectoare", e.message));
  if (val.grele) turaTrendColector().catch((e) => jurnal("trend", e.message));   // v101.111: o dată pe zi, de la 8:00
  if (val.grele) turaCaderiColector().catch((e) => jurnal("caderi", e.message)).then(() => turaDirectieColector()).catch((e) => jurnal("directie", e.message)).then(() => turaProbaGridColector()).then(() => turaFiseColector()).then(() => binancePanou.goleste()).then(() => turaProbeColector()).catch((e) => jurnal("probe", e.message));   // v101.168: o dată pe zi, de la 8:00 (căderile de ieri, în probă); v101.169: apoi direcția pe 7 zile (în probă) - după, nu în paralel (ponderea Binance)
  if (val.grele) turaProbaLatimePaznic().catch((e) => jurnal("proba PAZNIC–lățime", e.message));   // v101.113 (I-630): o dată pe zi, de la 12:00, cât mai e PAZNIC
  if (val.grele) turaDisciplinaBanda().catch((e) => jurnal("disciplina", e.message));   // v101.106: o dată pe zi
  if (val.medii) turaBandaLive().catch((e) => jurnal("banda pe viu", e.message));   // v101.106: la fiecare tură   // v101.105: topul pe sectoare o dată pe zi, DVOL la o oră   // v101.103: verdictele zilei + judecata la 6 ore
  if (val.grele) turaLatimeColector().catch((e) => jurnal("latime", e.message));   // v101.93 (I-583): lățimea pieței la 15 minute
  if (val.grele) turaMonedeBotColector().catch((e) => jurnal("monede de bot", e.message));   // v101.214 (Radar v100.395): o dată pe oră (ritmul în modul)
  if (val.grele && greleOk) turaTrendPuternicColector().catch((e) => jurnal("trend puternic", e.message));   /* v101.219 (Radar v100.403): la fiecare tură grea, nu în pauza de după un 429; publică doar la o bară de 4 h nouă (ritmul e în modul) */
  if (val.grele && greleOk) turaAliniateColector().catch((e) => jurnal("semnale aliniate", e.message));   /* v101.224: ritmul de 5 minute e în modul */
  if (val.medii) turaIdeiZi().then(() => turaDimineata()).then(() => turaSaltZi()).catch((e) => jurnal("idei/dimineata", e.message));   // v101.82: + Salt
  // v101.182 (auditul 16.11): tura intraday (pre-market US, gap EU) oprită - listele ei au fost scoase de pe pagină pe 01.11 și nimic nu citea t212:premarket
  if (val.medii) turaSaltPozitii().catch((e) => jurnal("salt poziții", e.message));
  if (val.medii) turaRegistruAlerte().catch((e) => jurnal("registrul alertelor", e.message));   // v101.204 (Radar v100.367): o dată pe oră   // v101.84: alerta la stop + rezumatul Salt (la 15 minute)
  if (val.medii) turaMonteCarloBot().then(() => turaDupa24h()).catch((e) => jurnal("monte carlo boți", e.message));   // v101.89: Monte Carlo pe boți la 15 minute; v101.92: + judecata după 24 h (voci, alerte)
  if (val.grele && greleOk && !process.env.COLECTOR_FARA_CLASAMENT) turaClasament().then(() => turaLaborator()).then(() => turaIngust()).then(() => turaCf()).then(() => turaT212()).then(() => turaCfActiuni()).then(() => turaScanColector()).catch((e) => jurnal("clasament/laborator", e.message));   // nu blocheaza tura de un minut
  if (process.env.COLECTOR_O_TURA) process.exit(0);
  setTimeout(bucla, S.pasDupaEsecuri(esecuri, PAS_MS));   // v100.259 (punctul 4): fără server, pauze tot mai lungi (cel mult 5 min), fără ieșire
  // v101.34: bucla e la 60 s - poza are ceasul ei (16–17 la 30 s); turaPoza se pazeste singura (ritmul, pozaInLucru)
  // v101.116 (auditul sever, C1): și bătaia din colector.pid la 10 s - o tură lungă (Pionex lent) nu mai lasă un lansator să pornească al doilea colector
  if (!globalThis.__ceasPoza) globalThis.__ceasPoza = setInterval(() => { iesiLaSemnal(); bate(); turaPoza().catch((e) => jurnal("poza", e.message)); }, 10000);
}
bucla();
