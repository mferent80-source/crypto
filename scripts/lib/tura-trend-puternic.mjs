// scripts/lib/tura-trend-puternic.mjs — 🧭 tura „Trend puternic acum” (Radar v100.403, colector v101.219, 03.12.2026).
// Designul: docs/superpowers/specs/2026-12-02-trend-puternic-design.md §6 (universul și datele pe viu), §7 (colectorul și ritmul),
// §8 (aceleași E și M ca în probă) și §9 (urmărirea înainte: notarea, judecata la 7 zile, verdictul la 26 de ferestre, abaterea).
// La o bară de 4 h închisă nouă: tickerul PERP (o cerere) ⇒ universul (primele 100 după volum, fără stabile, ≥ 1 M USDT) ⇒ barele DOAR
// de pe disc (tura nu cere nicio lumânare) ⇒ lista (modulul pur TrendPuternic) ⇒ funding-ul rândurilor listei (ținut 4 h) ⇒ notarea zilei
// (bara de 00:00 UTC), judecata zilelor ajunse la 7 zile, rezumatul ⇒ starea pe disc ⇒ POST /api/istoric-bot?action=trendPuternic.
// Totul vine prin `d` (rețeaua, discul, ceasul d.acum()), ca tura să se probeze pe o lume prefăcută (proba v100.403, T1–T14 și T11b).
// Excepția de la „nicio lumânare” (§9): judecata aduce coada monedelor ieșite din top cu d.klines4h, cel mult 20 de cereri pe zi UTC.
/* Refăcută pe 03.12.2026 după cele două revizii ale turei (brieful Sarcinii 4 refăcute, hotărârile H1–H14):
   - prețul de ieșire e bara EXACTĂ +42 de pe disc; moneda din ticker fără ea primește întâi coada, rezerva de ≤ 6 bare doar la un gol
     adevărat (o bară de după +42 pe disc) sau la 48 h; moneda ieșită din ticker, la ultima închidere (H1, H7: întâi listele, peste toate zilele);
   - funding-ul e „gata” doar cu plata de la ora ieșirii (H2); sumele zilei pe parte țin și lista pe preț, piața și monedele ei (H3);
   - o zi stricată nu mai oprește judecata celorlalte (H4); discul rămas în urmă la repornire nu se publică și nu se notează (H6);
   - tickerul o dată pe bară, iar tickerul gol e tratat ca tickerul picat (H8, H9). */

const ZI = 86400000, ORA = 3600000, REINCERC = 10 * 60000, FUND_TINE = 4 * ORA, ASTEPT = 90 * 60000, TARZIU = 48 * ORA;
const COADA_ZI = 20, FUND_ZI = 20, JUDECATE_MAX = 400, PAUZA = 1600, INAPOI = 6, PAS_DES = 4 * ORA, RATE_PIONEX = 100;
const CALE_TICKER = "/api/market?type=pionex_tickers&market=PERP", CALE_POST = "/api/istoric-bot?action=trendPuternic";
const caleFunding = (s) => "/api/market?type=pionex_funding&symbol=" + encodeURIComponent(s);

const fin = (x) => typeof x === "number" && Number.isFinite(x);
/* numerele trimise / rezumate: 6 cifre semnificative (doar valorile cu zecimale; timpii și numărătorile rămân întregi) */
const r6 = (x) => (fin(x) ? Number(x.toPrecision(6)) : null);
const ziIso = (t) => new Date(t).toISOString().slice(0, 10);
const oraUtc = (t) => new Date(t).toISOString().slice(11, 16) + " UTC";
const obiect = (o) => !!o && typeof o === "object" && !Array.isArray(o);
/* ratele de funding ale unui răspuns Pionex; null = cererea a picat (eșecul moale vine ca { result: false }) */
const rateDin = (r) => (r && r.result !== false && r.data && Array.isArray(r.data.rates) ? r.data.rates : null);
/* orele ratelor, rotunjite la ora întreagă ca în TrendPuternic.fundingFereastra, fără dubluri, crescător */
function oreleRatelor(rate) {
  const o = new Set();
  for (const z of rate) {
    const a = Array.isArray(z), ft = Number(a ? z[0] : z && z.fundingTime), r = Number(a ? z[1] : z && z.fundingRate);
    if (fin(ft) && fin(r)) o.add(Math.round(ft / ORA) * ORA);
  }
  return Array.from(o).sort((a, b) => a - b);
}
/* mediana pașilor dintre ratele primite (null sub două rate): sub 4 h = o monedă cu funding des, la care cele 100 de rate păstrate de Pionex
   nu mai ajung înapoi până la intrare */
function medianaPasilor(ore) {
  if (ore.length < 2) return null;
  const p = []; for (let i = 1; i < ore.length; i++) p.push(ore[i] - ore[i - 1]);
  p.sort((a, b) => a - b); const k = p.length >> 1;
  return p.length % 2 ? p[k] : (p[k - 1] + p[k]) / 2;
}

/* urmărirea (st.urm) cu toate câmpurile ei: o stare veche sau goală se completează, nu se aruncă */
function urmPlina(u) {
  if (!Array.isArray(u.zile)) u.zile = [];
  if (!Array.isArray(u.judecate)) u.judecate = [];
  /* o zi judecată stricată pe disc (null sau fără bară, într-un JSON valid editat de mână) n-are nicio sumă de citit: se scoate. Altfel sortarea de
     la închiderea zilei aruncă după push și fiecare zi nouă ar ieși și judecată, și „nejudecată”, iar plafonul de 400 n-ar mai tăia (revizia a doua) */
  if (!u.judecate.every((z) => obiect(z) && fin(z.bara))) u.judecate = u.judecate.filter((z) => obiect(z) && fin(z.bara));
  for (const k of ["sarite", "nejudecate", "delistate", "faraPret", "faraPretPiata", "faraFunding", "incomplete", "incompletePas", "iesiriRezerva"]) if (!fin(u[k])) u[k] = 0;
  if (!obiect(u.coada)) u.coada = { zi: null, n: 0, total: 0 };
  if (!fin(u.coada.n)) u.coada.n = 0;
  if (!fin(u.coada.total)) u.coada.total = 0;
  if (!obiect(u.verdict)) u.verdict = {};
  if (!obiect(u.confirmare)) u.confirmare = {};   /* I-994: t-ul și pragul regulii de Short, înghețate la verdict */
  return u;
}

/* barele închise ale unei monede, de pe disc (citirea stricată = fără bare) */
function bareDisc(d, s, acum) {
  let b = null;
  try { b = d.citesteBare(s); } catch { b = null; }
  return Array.isArray(b) ? d.TrendPuternic.inchise(b, acum) : [];
}
/* bara cu ora de deschidere t, dacă e pe disc cu o închidere bună */
function baraLa(b, t) {
  for (const x of b) if (x.t === t && fin(x.c) && x.c > 0) return x;
  return null;
}
/* rezerva (ca în studiu, iesireDin): cea mai apropiată bară de dinainte de +42, cel mult 6 bare înapoi și după bara de decizie; t1 = închiderea ei */
function rezervaIesire(b, baraDec, P) {
  const pas = P.pasMs, t42 = baraDec + P.orizont * pas;
  for (let k = 1; k <= INAPOI; k++) {
    const t = t42 - k * pas; if (t <= baraDec) break;
    const x = baraLa(b, t); if (x) return { c1: x.c, t1: t + pas, rezerva: true };
  }
  return null;
}
/* moneda ieșită din tickerul de acum: ultima închidere văzută cu bara < t ≤ bara + 42·pas (numărată „delistată”) */
function ultimaInchidere(b, baraDec, P) {
  const tOut = baraDec + P.orizont * P.pasMs; let o = null;
  for (const x of b) if (x.t > baraDec && x.t <= tOut && fin(x.c) && x.c > 0 && (!o || x.t > o.t)) o = x;
  return o ? { c1: o.c, t1: o.t + P.pasMs, delistata: true } : null;
}
/* prețul de ieșire al monedei s în ziua z (H1); null = moneda așteaptă judecata următoare (la 48 h după termen: fără preț) */
async function pretMoneda(z, s, j) {
  const { d, acum, tic, P, u, cerute } = j, pas = P.pasMs, t42 = z.bara + P.orizont * pas, tarziu = acum > z.bara + (P.orizont + 1) * pas + TARZIU;
  let b = bareDisc(d, s, acum), x = baraLa(b, t42);
  /* 1. bara exactă +42 de pe disc */
  if (x) return { c1: x.c, t1: t42 + pas };
  /* 2. ieșită din tickerul de acum: ultima închidere de pe disc până la +42 */
  if (!tic.has(s)) return ultimaInchidere(b, z.bara, P);
  /* 3a–b. în ticker: coada, o dată pe monedă la o judecată, din bugetul de 20 pe zi UTC (și cererea care aruncă se numără), apoi discul din nou */
  if (!cerute.has(s) && u.coada.n < COADA_ZI) {
    cerute.add(s); u.coada.n++; u.coada.total++;
    try { await d.klines4h(s, null); } catch { /* cererea a picat: moneda așteaptă judecata următoare */ }
    b = bareDisc(d, s, acum); x = baraLa(b, t42);
    if (x) return { c1: x.c, t1: t42 + pas };
  }
  /* 3c–d. rezerva doar la un gol adevărat (o bară închisă de după +42 pe disc) sau la 48 h după termen; altfel așteaptă */
  if (tarziu || b.some((y) => y.t > t42)) return rezervaIesire(b, z.bara, P);
  return null;
}

/* ferestrele independente: lacom, după bară, ≥ 7 zile una de alta (ca proba regulii din tura-monede-bot) */
export function ferestreIndependente(zile) {
  const o = []; let ult = -Infinity;
  const z = (Array.isArray(zile) ? zile : []).filter((x) => x && fin(x.bara)).sort((a, b) => a.bara - b.bara);
  for (const x of z) if (x.bara - ult >= 7 * ZI) { o.push(x); ult = x.bara; }
  return o;
}

/* notarea (§9): o dată pe zi, pe bara de 00:00 UTC; lista (moneda, partea, scorul, c0 = închiderea barei de decizie) și prețurile
   de intrare ale universului măsurat; o zi care n-a fost notată (lista socotită după 08:00 UTC) se numără la „sărite”.
   Monedele universului fără c0 la notare nu intră în media pieței, numărate pe două rânduri (revizia a doua, pe viu: pe datele reale erau
   toate monede noi, iar pagina spunea „fără bara de 00:00”): lipsa (H6) = golul adevărat (în urmă, fără fișier, bare lipsă); noi = „bare
   puține” (sub 85 de bare: listări noi, scoase din piață și din listă ca în studiu) */
export function noteaza(u, T, L, monede, P) {
  urmPlina(u);
  if (!fin(T) || T % ZI !== 0) return false;
  if (fin(u.ultimaZi) && T <= u.ultimaZi) return false;
  if (fin(u.ultimaZi)) u.sarite += Math.max(0, Math.round((T - u.ultimaZi) / ZI) - 1);
  u.ultimaZi = T;
  const randuri = Array.isArray(L) ? L : L && Array.isArray(L.lista) ? L.lista : [], univ = {}, toate = Array.isArray(monede) ? monede : [];
  for (const x of toate) { const m = x && x.m; if (m && !m.lipsa && fin(m.pret)) univ[String(x.sym)] = m.pret; }
  const noi = toate.filter((x) => x && x.m && x.m.lipsa === "bare puține").length;
  u.zile.push({ zi: ziIso(T), bara: T, lipsa: Math.max(0, toate.length - Object.keys(univ).length - noi), noi,
    lista: Array.from(randuri, (x) => ({ sym: String(x.sym), parte: x.parte === "short" ? "short" : "long", scor: x.scor, c0: x.pret })), univ, pret: {}, fund: {} });
  return true;
}

/* o zi din urmărire pe care judecata o poate citi (H4): bara, lista = tablou de obiecte cu simbolul șir */
const ziBuna = (z) => obiect(z) && fin(z.bara) && Array.isArray(z.lista) && z.lista.every((x) => obiect(x) && typeof x.sym === "string");
const simboluri = (z) => { const o = [], v = new Set(); for (const s of z.lista.map((x) => x.sym).concat(Object.keys(z.univ))) if (!v.has(s)) { v.add(s); o.push(s); } return o; };

/* funding-ul tranzacțiilor listei cu preț: o cerere pe monedă, 1,6 s între cereri, cel mult 20 pe zi judecată (cât lista) - nu pe toată viața
   zilei: o monedă fără plata de la t1 se cere din nou la judecata următoare (cu plata la 8 h, la bara de după), iar reîncercarea după un POST picat
   le cere și ea (revizia a doua, pe viu: mediana 10 cereri pe zi judecată, p90 29, maximum 46; bugetul Pionex nu e atins, iar banii nu se schimbă).
   Peste zile nu e plafon (revizia reparațiilor, probe-5): după o pană de k zile, o judecată face până la 20·k cereri, fiecare monedă o singură
   dată; un plafon pe toată judecata ar lăsa zilele trecute de 48 h fără funding, deci scoase din M. „Gata” doar dacă răspunsul are plata de la
   ora ieșirii (o rată cu ora rotunjită ≥ t1, H2), altfel ziua așteaptă; fereastra (bara + pas, t1] se taie la t1-ul barei folosite; ratele
   răspunsului se îmbină după oră cu cele cerute la mijlocul ferestrei (critic-1, mai jos), iar o cusătură ruptă între ele scoate tranzacția din M */
async function fundingZi(z, j) {
  const { d, P } = j, t0 = z.bara + P.pasMs; let n = 0;
  for (const x of z.lista) {
    const s = x.sym, p = z.pret[s];
    if (!p || z.fund[s] || n >= FUND_ZI) continue;
    n++;
    const raspuns = await rateLaJudecata(j, s);
    if (!raspuns) continue;
    const mij = obiect(z.mij) ? z.mij[s] : null, rate = cuMijlocul(mij, raspuns), ore = oreleRatelor(rate);
    if (!ore.length || ore[ore.length - 1] < p.t1) continue;
    const f = d.TrendPuternic.fundingFereastra(rate, t0, p.t1), rupt = f.acoperit && cusaturaRupta(mij, raspuns, t0);
    const med = f.acoperit && !rupt ? null : medianaPasilor(rupt ? oreleRatelor(raspuns) : ore);
    z.fund[s] = f.acoperit && !rupt ? { suma: f.suma, acoperit: true } : { suma: f.suma, acoperit: false, des: med != null && med < PAS_DES };
  }
}
/* cusătura (revizia reparațiilor, funding-1): când răspunsul judecății singur nu ajunge la t0, seria vine din două bucăți - mijlocul (până la ora
   cererii, ~t0 + 84 h) și judecata (100 de rate înapoi de la ora ei). La 1 h ele se ating doar dacă judecata e citită până la ~t1 + 16 h; mai târziu
   rămâne între ele o gaură de 2–8 h, sub golul de 8,5 h al lui fundingFereastra (făcut pentru pasul de 8 h), iar tranzacția ar intra în M cu plăți
   lipsă, fără nicio urmă. Gaura dintre ultima oră de la mijloc și prima oră a judecății nu poate trece de 1,5 pași ai răspunsului judecății */
function cusaturaRupta(mij, raspuns, t0) {
  const oJ = oreleRatelor(raspuns);
  if (!Array.isArray(mij) || !mij.length || oJ.length < 2 || oJ[0] <= t0) return false;
  const oM = oreleRatelor(mij).filter((t) => t < oJ[0]), pas = medianaPasilor(oJ);
  return oM.length > 0 && pas != null && oJ[0] - oM[oM.length - 1] > 1.5 * pas;
}

/* ratele unei monede la o judecată: o singură cerere pe monedă, oricâte zile o cer (observația scepticului din revizia ramurii: după o pană de
   k zile, aceeași monedă se cerea de k ori, cu același răspuns); cererea picată = null, se reia la judecata următoare */
async function rateLaJudecata(j, s) {
  if (j.rate.has(s)) return j.rate.get(s);
  if (j.cereriFund++ && j.d.pauza) await j.d.pauza(PAUZA);
  let rate = null;
  try { rate = rateDin(await j.d.cere(caleFunding(s))); } catch { rate = null; }
  j.rate.set(s, rate);
  return rate;
}
const timpRata = (z) => Number(Array.isArray(z) ? z[0] : z && z.fundingTime);
/* cererea de la mijlocul ferestrei (revizia ramurii, critic-1, 04.12.2026): Pionex dă doar ultimele 100 de rate, deci la funding-ul de 1 h
   cererea de la judecată ajunge înapoi doar 100 h din cele 168 ale ferestrei, iar tranzacția ieșea din M - tocmai Long-urile pe monedele
   aglomerate, care încasau. Prima judecată de la t0 + 84 h cere ratele listei și le ține lângă zi, de la ultima rată cu ora ≤ t0 încolo, ca perechi
   [ora rotunjită, rata] fără dubluri; la judecată se îmbină după oră (la aceeași oră rămâne rata judecății). Cele două acoperă fereastra la 1 h
   dacă judecata e citită până la ~t1 + 16 h (84 h înapoi de la mijloc + 100 h înapoi de la judecată); mai târziu cusătura se rupe și tranzacția
   iese din M, numărată (cusaturaRupta). La 4 h și la 8 h judecata are deja toată fereastra, deci suma nu se schimbă. Un răspuns fără nicio
   rată ≤ t0 (gol sau scurt) nu poate acoperi începutul ferestrei: întoarce [], adică nu se ține și se cere din nou (revizia reparațiilor, funding-3) */
function rateMijloc(rate, t0) {
  const m = new Map();
  for (const z of rate) { const ft = timpRata(z), r = Number(Array.isArray(z) ? z[1] : z && z.fundingRate); if (fin(ft) && fin(r)) m.set(Math.round(ft / ORA) * ORA, r); }
  const p = Array.from(m.entries()).sort((a, b) => a[0] - b[0]);
  let k = -1; for (let i = 0; i < p.length; i++) if (p[i][0] <= t0) k = i;
  return k < 0 ? [] : p.slice(k);
}
/* ratele de la judecată rămân cum au venit; dinaintea lor intră doar orele de la mijloc pe care judecata nu le mai are */
function cuMijlocul(mij, rate) {
  if (!Array.isArray(mij) || !mij.length) return rate;
  const are = new Set(oreleRatelor(rate));
  return mij.filter((x) => Array.isArray(x) && fin(Number(x[0])) && fin(Number(x[1])) && !are.has(Math.round(Number(x[0]) / ORA) * ORA))
    .concat(rate.filter((z) => fin(timpRata(z)))).sort((a, b) => timpRata(a) - timpRata(b));
}
/* fereastra cererii: [t0 + 84 h, t0 + 100 h) - la 1 h, o cerere de după t0 + 100 h nu mai are nicio rată ≤ t0 (ultimele 100 de rate), deci n-ar
   mai ajuta și ar fi doar o cerere în plus către Pionex (revizia reparațiilor, funding-2); zilele sunt la 24 h una de alta, deci în fereastră
   stă cel mult o zi. Cel mult 20 de cereri noi de la mijloc la o judecată; o monedă deja cerută la aceeași judecată (și cea picată) vine din
   răspunsul ținut și nu se numără */
async function fundingMijloc(z, j) {
  const { P, acum } = j, t0 = z.bara + P.pasMs;
  if (acum < t0 + (P.orizont * P.pasMs) / 2 || acum >= t0 + RATE_PIONEX * ORA) return;
  if (!obiect(z.mij)) z.mij = {};
  for (const x of z.lista) {
    if (Array.isArray(z.mij[x.sym])) continue;
    if (!j.rate.has(x.sym)) { if (j.cereriMij >= FUND_ZI) continue; j.cereriMij++; }
    const rate = await rateLaJudecata(j, x.sym), m = rate ? rateMijloc(rate, t0) : [];
    if (m.length) z.mij[x.sym] = m;
  }
}

/* închiderea zilei: true = ziua iese din așteptare (judecată sau nejudecată) */
function inchideZi(u, z, j) {
  const { acum, P } = j, univ = z.univ, lista = z.lista, ordine = simboluri(z), tarziu = acum > z.bara + (P.orizont + 1) * P.pasMs + TARZIU;
  const gata = ordine.every((s) => z.pret[s]) && lista.every((x) => !z.pret[x.sym] || z.fund[x.sym]);
  if (!gata && !tarziu) return false;
  const cuPret = Object.keys(univ).filter((s) => z.pret[s] && Number(univ[s]) > 0);
  /* nicio monedă a universului cu preț: ziua nu se poate judeca (monedele ei nu intră la „fără preț”) */
  if (!cuPret.length) { u.nejudecate++; return true; }
  const inLista = new Set(lista.map((x) => x.sym)), inUniv = (s) => Object.prototype.hasOwnProperty.call(univ, s);
  for (const s of ordine) {
    const p = z.pret[s];
    if (!p) { if (inUniv(s)) u.faraPretPiata++; if (inLista.has(s)) u.faraPret++; }
    else if (p.delistata) u.delistate++;
    else if (p.rezerva) u.iesiriRezerva++;
  }
  for (const x of lista) {
    const f = z.fund[x.sym];
    if (!z.pret[x.sym]) continue;
    if (!f) u.faraFunding++;
    else if (!f.acoperit) { if (f.des) u.incompletePas++; else u.incomplete++; }
  }
  /* sumele zilei pe parte (H3): E față de piață (pe preț, după cost, fără funding), lista pe preț (sP), M după cost și funding (doar tranzacțiile
     acoperite), piața (m) și câte monede ale ei au avut preț (nPiata) - listele se șterg, sumele rămân */
  const zj = { zi: z.zi, bara: z.bara, lipsa: fin(z.lipsa) ? z.lipsa : 0, noi: fin(z.noi) ? z.noi : 0 };
  for (const [parte, sg] of [["long", 1], ["short", -1]]) {
    let sm = 0;
    for (const s of cuPret) sm += sg * (z.pret[s].c1 / Number(univ[s]) - 1) - P.cost;
    const m = sm / cuPret.length, o = { nE: 0, sE: 0, sP: 0, nM: 0, sM: 0, cont: 0, m, nPiata: cuPret.length };
    for (const x of lista) {
      if ((x.parte === "short" ? "short" : "long") !== parte) continue;
      const p = z.pret[x.sym], c0 = Number(x.c0);
      if (!p || !(c0 > 0)) continue;
      const rPret = sg * (p.c1 / c0 - 1) - P.cost, f = z.fund[x.sym];
      o.sE += rPret - m; o.sP += rPret; o.nE++;
      /* rata pozitivă: long-ul plătește, short-ul primește */
      if (f && f.acoperit && fin(f.suma)) { const rTot = rPret - sg * f.suma; o.sM += rTot; o.nM++; o.cont += rTot > 0 ? 1 : 0; }
    }
    zj[parte] = o;
  }
  u.judecate.push(zj);
  u.judecate.sort((a, b) => a.bara - b.bara);
  if (u.judecate.length > JUDECATE_MAX) u.judecate = u.judecate.slice(-JUDECATE_MAX);
  return true;
}

/* judecata la 7 zile (§9): prețul de ieșire (H1), funding-ul listei pe (bara + pas, t1] (H2), apoi sumele zilei pe parte (H3). Fiecare zi
   în propriul try / catch: o zi care aruncă iese numărată la „nejudecate”, celelalte merg mai departe; zilele închise ies din așteptare pe loc (H4) */
export async function judeca(u, d, acum, inTicker, P) {
  urmPlina(u);
  const TP = d.TrendPuternic; P = P || TP.PRAGURI;
  const pas = P.pasMs, azi = ziIso(acum), tic = inTicker instanceof Set ? inTicker : new Set(inTicker || []);
  if (u.coada.zi !== azi) { u.coada.zi = azi; u.coada.n = 0; }
  const scoate = (z) => { const i = u.zile.indexOf(z); if (i >= 0) u.zile.splice(i, 1); };
  const cade = (z, motiv) => {
    scoate(z); u.nejudecate++;
    if (d.jurnal) d.jurnal("trend puternic: ziua " + String((obiect(z) && z.zi) || "?") + " din urmărire n-a putut fi judecată - " + motiv + " (scoasă, numărată la nejudecate)");
  };
  for (const z of u.zile.slice()) if (!ziBuna(z)) cade(z, "zi stricată pe disc (fără bară sau cu lista fără simboluri)");
  /* zilele scadente, de la cea mai veche: ea e cea mai aproape de 48 h, deci ia întâi bugetul cozilor (o zi nouă mai are timp să aștepte ziua
     UTC următoare); fixat de T11j */
  const scadente = u.zile.filter((z) => acum >= z.bara + (P.orizont + 1) * pas).sort((a, b) => a.bara - b.bara);
  const j = { d, acum, tic, P, u, cerute: new Set(), cereriFund: 0, cereriMij: 0, rate: new Map() }, cazute = new Set();
  const pe = async (z, f) => {
    if (cazute.has(z)) return;
    try { await f(); } catch (e) { cazute.add(z); cade(z, String((e && e.message) || e)); }
  };
  for (const z of scadente) await pe(z, () => { if (!obiect(z.univ)) z.univ = {}; if (!obiect(z.pret)) z.pret = {}; if (!obiect(z.fund)) z.fund = {}; });
  /* 1. prețurile, în două treceri peste TOATE zilele scadente: întâi monedele listelor, apoi monedele universului (H1.3a, H7) - altfel
     tranzacțiile unei zile ar aștepta în spatele pieței altei zile până la 48 h */
  for (const trecere of ["lista", "univ"]) {
    for (const z of scadente) await pe(z, async () => {
      for (const s of trecere === "lista" ? z.lista.map((x) => x.sym) : Object.keys(z.univ)) {
        if (z.pret[s]) continue;
        const p = await pretMoneda(z, s, j);
        if (p) z.pret[s] = p;
      }
    });
  }
  /* 2. funding-ul */
  for (const z of scadente) await pe(z, () => fundingZi(z, j));
  /* 3. ziua e gata când are tot (sau a trecut de 48 h după termen) */
  for (const z of scadente) await pe(z, () => { if (inchideZi(u, z, j)) scoate(z); });
  /* 4. cererea de la mijlocul ferestrei, pentru zilele care încă nu sunt scadente (critic-1); dacă aruncă, ziua rămâne în așteptare: se judecă
     și fără ea, ca înainte */
  for (const z of u.zile.slice()) {
    try { await fundingMijloc(z, j); } catch (e) { if (d.jurnal) d.jurnal("trend puternic: cererea de funding de la mijlocul ferestrei a căzut pentru ziua " + String(z.zi || "?") + " - " + String((e && e.message) || e)); }
  }
}

const raportScurt = (E) => (E ? { est: r6(E.est), se: r6(E.se), lo: r6(E.lo), hi: r6(E.hi), k: E.k, n: E.n } : null);
const putereScurta = (p) => (p ? { mde: r6(p.mde), lo: r6(p.lo), hi: r6(p.hi), k: p.k, nT: p.nT, bani: p.bani, poate: String(p.poate) } : null);
/* I-994 (05.12.2026, el: „fa tot” pe backlogul I-994, varianta (a); regula scrisă în jurnalul cercetării înainte de prima judecată pe viu, 12.12.2026):
   pe Short, „merge” / „ajută, dar pierde” se țin doar cu t = Ê / SE peste 3,1, pe aceleași 26 de ferestre ca verdictul (cuantila 98,75% a placebo-ului
   înghețat pe câte 26 de joi de test, 3,057; scripts/cercetare-v100404-prag-short-26.mjs). Verdictul brut rămâne cum îl dă modulul, iar pagina spune
   lângă el dacă regula îl ține; aici doar se îngheață t-ul și pragul, fiindcă după a 27-a fereastră E din rezumat e pe toate ferestrele. Pe Long nu e
   regulă: în același placebo, „merge” / „ajută” fals 0,5%, sub nominalul de 1,25% */
export const PRAG_CONFIRMARE = { short: 3.1 };
export function confirmare(parte, Et) {
  const prag = PRAG_CONFIRMARE[parte];
  if (!fin(prag)) return null;
  /* revizia finală (05.12): „rotunjit la 6 zecimale”, cum scrie rândul I-994 din jurnal (r6 rotunjește la 6 cifre semnificative) */
  return { t: Et && fin(Et.est) && fin(Et.se) && Et.se > 0 ? Math.round((Et.est / Et.se) * 1e6) / 1e6 : null, prag };
}
const confirmareScurta = (c) => (obiect(c) && fin(c.prag) && c.prag > 0 ? { t: fin(c.t) ? c.t : null, prag: c.prag } : null);

/* rezumatul pentru pagină (§9): pe parte, ferestrele independente, E și M pe tranzacție (raportul sumelor), lista pe preț (P) și piața
   ponderată cu tranzacțiile listei (E = P − piața), puterea la 26 de ferestre, verdictul dat o singură dată la 26 de ferestre și înghețat,
   abaterea de la probă de la 8 ferestre; plus toate numărătorile */
export function rezumat(u, TP, acum) {
  urmPlina(u);
  const P = TP.PRAGURI, nV = P.ferestre;
  const lipsaNotare = u.judecate.reduce((a, z) => a + (z && fin(z.lipsa) ? z.lipsa : 0), 0), noiNotare = u.judecate.reduce((a, z) => a + (z && fin(z.noi) ? z.noi : 0), 0);
  const o = { judecate: u.judecate.length, nejudecate: u.nejudecate, sarite: u.sarite, inAsteptare: u.zile.length, delistate: u.delistate, coada: u.coada.total,
    faraFunding: u.faraFunding, incomplete: u.incomplete, incompletePas: u.incompletePas, faraPret: u.faraPret, faraPretPiata: u.faraPretPiata,
    iesiriRezerva: u.iesiriRezerva, lipsaNotare, noiNotare, nVerdict: nV };
  for (const parte of ["long", "short"]) {
    const F = ferestreIndependente(u.judecate.filter((z) => z && z[parte] && z[parte].nE >= 1));
    const cl = (Z, s, n) => Z.map((z) => ({ s: z[parte][s], n: z[parte][n] })), suma = (k) => F.reduce((a, z) => a + (Number(z[parte][k]) || 0), 0);
    const E = TP.raport(cl(F, "sE", "nE")), M = TP.raport(cl(F, "sM", "nM")), Pp = TP.raport(cl(F, "sP", "nE")), nM = suma("nM");
    let sw = 0, nw = 0;
    for (const z of F) { const x = z[parte]; if (fin(x.m) && x.nE > 0) { sw += x.nE * x.m; nw += x.nE; } }
    const pp = TP.PROBA && TP.PROBA.parti && TP.PROBA.parti[parte], pt = pp && pp.test;
    if (!u.verdict[parte] && F.length >= nV) {
      /* „fără poartă” (hotărârea LUI, 04.12.2026, „ok” pe demo, scrisă în jurnal înainte de prima notare; în locul lui H12, unde semnul venea din
         EXPLORAREA probei): verdictul pe viu stă doar pe cele 26 de ferestre (IC 97,5%). Modulul amprentat cere semnul în al treilea argument, iar
         Et i-l dă pe al lui, deci poarta trece mereu. Pe Short, din 05.12.2026, regula I-994 (vezi PRAG_CONFIRMARE): t-ul acestor 26 de ferestre și
         pragul se îngheață lângă verdict, pe care nu-l schimbă */
      const F26 = F.slice(0, nV), Et = TP.raport(cl(F26, "sE", "nE"));
      u.verdict[parte] = { v: TP.verdict(Et, TP.raport(cl(F26, "sM", "nM")), Et), la: acum };
      const cf = confirmare(parte, Et); if (cf) u.confirmare[parte] = cf;
    }
    /* abaterea (H13, provizorie ca baza ei): M-ul probei pe TEST în afara IC 95% al lui M pe viu, de la 8 ferestre */
    let abatere = null;
    if (F.length >= P.ferestreAbatere && pt && pt.M && fin(pt.M.est)) {
      const M95 = TP.raport(cl(F, "sM", "nM"), 0.975);
      if (M95 && fin(M95.lo) && fin(M95.hi)) abatere = pt.M.est < M95.lo || pt.M.est > M95.hi;
    }
    const v = u.verdict[parte];
    /* nM = tranzacțiile ferestrelor cu funding complet, baza lui M și a lui „au continuat” (revizia ramurii, banii-1: pagina spune lângă M câte au ieșit) */
    o[parte] = { ferestre: F.length, tranzactii: suma("nE"), nM, E: raportScurt(E), M: raportScurt(M), P: raportScurt(Pp), piata: nw > 0 ? r6(sw / nw) : null,
      cont: nM > 0 ? r6(suma("cont") / nM) : null, putere: putereScurta(E ? TP.putere(E.se, E.k, nV, P.bani) : null), verdict: v ? { v: String(v.v), la: v.la } : null, abatere,
      confirmare: confirmareScurta(u.confirmare[parte]) };
  }
  return o;
}

/* F17 (04.12.2026): acțiunile tokenizate al căror simbol n-are „X” (ANT_USDT_PERP are baza ANTX, prețul cu 2 zecimale) trec de regula de formă
   a Radarului (GridCalcul.nuCryptoDupaForma), care citește NUMELE simbolului. Întoarce un Set nou = excluse + „<NUME>USDT” pentru fiecare
   *_USDT_PERP din lista Pionex cu baza ≠ numele și baza ne-crypto (lista știută sau forma bazei); fără listă sau fără G ⇒ doar copia lui excluse.
   Pasul 5 al turei le numără la „stabile”, cu indicii și metalele din EXCLUSE */
export function excluseCuBaza(excluse, simboluri, G) {
  const o = new Set(excluse && typeof excluse.forEach === "function" ? Array.from(excluse) : []);
  if (!Array.isArray(simboluri) || !G || typeof G.eCrypto !== "function" || typeof G.nuCryptoDupaForma !== "function") return o;
  for (const x of simboluri) {
    const m = obiect(x) ? /^([A-Z0-9]{1,20})_USDT_PERP$/.exec(String(x.symbol || "")) : null, b = m ? String(x.baseCurrency || "") : "";
    if (!m || !/^[A-Z0-9]{1,20}$/.test(b)) continue;
    const k = m[1];
    if (k === b) continue;
    if (!G.eCrypto(b) || G.nuCryptoDupaForma([{ symbol: b + "_USDT_PERP", quotePrecision: x.quotePrecision }]).length) o.add(k + "USDT");
  }
  return o;
}

/* tura: întoarce null (nimic de făcut acum), { facut: false, motiv } sau { facut: true, n, lista }; POST-ul picat aruncă mai departe */
export async function turaTrendPuternic(d, mem) {
  mem = mem || {};
  const TP = d.TrendPuternic, P = TP && TP.PRAGURI;
  /* 1. fără scara înghețată nu există scor */
  if (!P || !TP.SCARA) return null;
  const acum = d.acum(), pas = P.pasMs, T = Math.floor(acum / pas) * pas - pas;
  /* 2. starea: din memorie, altfel de pe disc; stricată (fără .bak) ⇒ nu se scrie nimic */
  let st = mem.stare;
  if (!obiect(st)) {
    st = d.stare.citeste();
    if (!obiect(st)) {
      if (mem.stricatLa !== T) { mem.stricatLa = T; d.jurnal("trend puternic: urmărirea de pe disc e stricată și n-are .bak - nu scriu nimic până nu e reparată de mână"); }
      return { facut: false, motiv: "starea stricată" };
    }
    mem.stare = st;
  }
  /* 3. ritmul: o dată pe bară; după o încercare, 10 min pauză; nu cât scrie clasamentul discul */
  if (st.ultimaBara === T) return null;
  if (fin(mem.incercatLa) && acum - mem.incercatLa < REINCERC) return null;
  if (d.clasamentInLucru && d.clasamentInLucru()) return null;
  mem.incercatLa = acum;
  /* 4. tickerul PERP (volumul și lista monedelor de pe bursă, „în ticker” pentru judecată), o dată pe bară (H8): primul ticker reușit al barei T
     se refolosește la reîncercările ei (după așteptare, după paza discului, după un POST picat). Universul vine deci din primul ticker de după
     închiderea barei, de obicei la câteva minute după ea (limita se spune la demo) */
  let tickere = obiect(mem.ticker) && mem.ticker.T === T && Array.isArray(mem.ticker.tk) ? mem.ticker.tk : null, nou = false;
  if (!tickere) {
    const rt = await d.cere(CALE_TICKER);
    tickere = rt && rt.result !== false && rt.data && Array.isArray(rt.data.tickers) ? rt.data.tickers : null;
    if (!tickere) { d.jurnal("trend puternic: tickerul PERP n-a venit - reîncerc peste 10 min"); return { facut: false, motiv: "ticker" }; }
    nou = true;
  }
  /* 5. universul: doar *_USDT_PERP cu nume curat, fără stabile, primele 100 după volum, ≥ 1 M USDT.
     Limita (H5, revizia turei c9 + scepticul pe-viu c2): discul îl ține la zi clasamentul, pe topul lui după volum din TOT tickerul, deci o
     monedă de la coada universului poate cădea în afara lui. Pe datele reale nu se întâmplă: universul cu ≥ 1 M are în studiu media 40,7
     (min 19, max 98), în 2026 doar 19–48 de monede, toate adânc în topul clasamentului; cazul ar apărea doar într-o zi cu ~98 de monede peste 1 M */
  const n = { univers: 0, masurate: 0, puternice: 0, inUrma: 0, faraFisier: 0, bareLipsa: 0, barePutine: 0, faraFunding: 0, altNume: 0, stabile: 0 };
  const inTicker = new Set(), curate = [];
  for (const x of tickere) {
    const sym = String((x && x.symbol) || "");
    if (sym) inTicker.add(sym);
    if (!/_USDT_PERP$/i.test(sym)) continue;
    if (!/^[A-Z0-9]{1,20}_USDT_PERP$/.test(sym)) { n.altNume++; continue; }
    const b = sym.replace(/_USDT_PERP$/, "");
    if ((d.STABILE && d.STABILE[b]) || (d.EXCLUSE && d.EXCLUSE.has(b + "USDT"))) { n.stabile++; continue; }
    curate.push(x);
  }
  const top = Array.from(d.GridClasament.topDupaVolum(curate, P.top)).filter((x) => Number(x.volum) >= P.volMin);
  n.univers = top.length;
  /* H9: tickerul gol sau fără nicio monedă după filtre = tickerul picat (nu se ține, nu se notează nimic, niciun POST) */
  if (!tickere.length || !n.univers) {
    if (obiect(mem.ticker) && mem.ticker.T === T) delete mem.ticker;
    d.jurnal("trend puternic: tickerul PERP a venit gol - reîncerc peste 10 min");
    return { facut: false, motiv: "ticker" };
  }
  if (nou) mem.ticker = { T, tk: tickere };
  /* 6. barele DOAR de pe disc: tura nu cere nicio lumânare (discul îl ține la zi clasamentul) */
  const monede = [], bareDe = new Map();
  for (const x of top) {
    const sym = String(x.simbol);
    let bare = null;
    try { bare = d.citesteBare(sym); } catch { bare = null; }
    if (!Array.isArray(bare)) { n.faraFisier++; monede.push({ sym, vol: Number(x.volum), m: null }); continue; }
    const m = TP.masoara(bare, acum);
    if (m.lipsa === "în urmă") n.inUrma++;
    else if (m.lipsa === "bare lipsă") n.bareLipsa++;
    else if (m.lipsa) n.barePutine++;
    else { bareDe.set(sym, bare); n.masurate++; }
    monede.push({ sym, vol: Number(x.volum), m });
  }
  /* 7. discul n-are încă bara T la ≥ 20% din univers: aștept clasamentul până la 90 min după închiderea ei (rândul, o dată pe bară) */
  if (n.inUrma > 0 && n.inUrma >= 0.2 * n.univers && acum < T + pas + ASTEPT) {
    if (mem.asteptLa !== T) { mem.asteptLa = T; d.jurnal("trend puternic: aștept clasamentul - " + TP.cate(n.inUrma, "monedă", "monede") + " fără bara de la " + oraUtc(T) + " pe disc"); }
    return null;
  }
  /* 7b. paza de repornire (H6): sub jumătate din univers măsurat (colectorul pornit după o oprire, discul încă vechi) ⇒ nu public, nu notez și
     nu judec, nici după cele 90 de minute: pagina păstrează lista de dinainte (VECHE după 5 h), nu una goală care ar spune „nicio monedă în trend” */
  if (n.masurate < 0.5 * n.univers) {
    if (mem.discInUrmaLa !== T) {
      mem.discInUrmaLa = T;
      d.jurnal("trend puternic: discul e în urmă (" + n.masurate + " din " + TP.cate(n.univers, "monedă", "monede") + " au bara de la " + oraUtc(T) + ") - nu public și nu notez; reîncerc peste 10 min");
    }
    return { facut: false, motiv: "disc în urmă" };
  }
  /* 8. lista */
  const L = TP.lista(monede, TP.SCARA, P);
  n.puternice = L.nPuternice; n.masurate = L.nMasurate;
  /* 9. funding-ul rândurilor listei: ținut 4 h pe monedă (doar citirile reușite), 1,6 s între cereri */
  st.fund = obiect(st.fund) ? st.fund : {};
  for (const k of Object.keys(st.fund)) { const c = st.fund[k]; if (!obiect(c) || !fin(c.la) || !fin(c.f7) || !(acum - c.la < FUND_TINE)) delete st.fund[k]; }
  const f7De = new Map();
  let cerute = 0;
  for (const x of L.lista) {
    const sym = String(x.sym), c = st.fund[sym];
    if (c) { f7De.set(sym, c.f7); continue; }
    if (cerute++ && d.pauza) await d.pauza(PAUZA);
    let f7 = null;
    try {
      const rate = rateDin(await d.cere(caleFunding(sym))), F = rate ? d.GridSim.rataFunding(rate, acum) : null;
      f7 = F && !F.veche && fin(F.rataZi) ? 7 * F.rataZi : null;
    } catch { f7 = null; }
    if (fin(f7)) st.fund[sym] = { la: acum, f7 };
    f7De.set(sym, f7);
  }
  n.faraFunding = Array.from(L.lista).filter((x) => !fin(f7De.get(String(x.sym)))).length;
  /* 10. rândurile (cu mini-graficul: o închidere pe zi, 30 de puncte) */
  const lista = Array.from(L.lista, (x) => ({ s: String(x.s), sym: String(x.sym), parte: x.parte === "short" ? "short" : "long", scor: x.scor, er14: r6(x.er14), er3: r6(x.er3),
    r14: r6(x.r14), r3: r6(x.r3), amp: r6(x.amp), vol: Math.round(Number(x.vol)), pret: x.pret, f7: r6(f7De.get(String(x.sym))),
    spark: d.spark(TP.inchise(bareDe.get(String(x.sym)), acum), { pas: 6 }) }));
  /* 11. urmărirea: notarea zilei, judecata zilelor ajunse la 7 zile, rezumatul */
  const u = (st.urm = obiect(st.urm) ? st.urm : {});
  noteaza(u, T, L, monede, P);
  try { await judeca(u, d, acum, inTicker, P); } catch (e) { d.jurnal("trend puternic: judecata a căzut - " + ((e && e.message) || e)); }
  const urmarire = rezumat(u, TP, acum);
  /* 12. starea întâi (notarea și judecata rămân și dacă POST-ul pică), apoi POST-ul; bara e „făcută” doar după POST-ul reușit */
  const corp = { la: acum, bara: T, n, lista, urmarire };
  d.stare.scrie(st);
  await d.trimite(CALE_POST, corp);
  st.ultimaBara = T;
  d.stare.scrie(st);
  /* 13. rândul de jurnal */
  const nL = lista.filter((x) => x.parte === "long").length, nS = lista.length - nL, nem = n.inUrma + n.faraFisier + n.bareLipsa + n.barePutine;
  const detalii = [["în urmă", n.inUrma], ["fără fișier", n.faraFisier], ["bare lipsă", n.bareLipsa], ["bare puține", n.barePutine]].filter((p) => p[1] > 0).map((p) => p[0] + ": " + p[1]).join(", ");
  const nemasurate = nem ? " · nemăsurate: " + TP.cate(nem, "monedă", "monede") + " (" + detalii + ")" : "", necitit = n.faraFunding ? " · funding necitit la " + TP.cate(n.faraFunding, "monedă", "monede") : "";
  d.jurnal("trend puternic: " + TP.cate(lista.length, "monedă", "monede") + " în listă (" + nL + " Long, " + nS + " Short) din " + TP.cate(n.univers, "monedă", "monede") + nemasurate + necitit);
  return { facut: true, n, lista };
}
