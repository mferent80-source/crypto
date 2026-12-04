// studiu-v100403-date.mjs — DATELE pentru proba „🧭 Trend puternic acum” (Radar v100.403, 02.12.2026; designul aprobat de el la 20:45).
// ORB LA REZULTAT: aduce, verifică și salvează barele Pionex de 4 h și funding-ul Binance / Pionex; NU calculează niciun ER, nicio listă,
// niciun câștig. Analiza (studiu-v100403-trend-puternic.mjs) citește DOAR cache-ul de aici, fără rețea, și îi trece amprentele în jurnal.
// Capetele sunt fixate AICI, înainte de prima rulare (02.12.2026, 21:55):
//   - prima bară = 18.11.2024 00:00 UTC (încălzirea de 85 de închideri pentru decizia din 02.12.2024);
//   - ultima bară folosită se închide pe 02.12.2026 la 08:00 UTC (ieșirea +43 a deciziei din 25.11.2026, pentru sensibilitate);
//   - funding-ul Binance de la 25.11.2024 (o săptămână înaintea primei intrări, ca să se vadă dacă fereastra e acoperită).
// Universul: perpetuele Pionex crypto de AZI (fără stabile, fără acțiuni tokenizate, fără nume ne-ASCII) care au perpetuă USDT-M pe Binance
// (exchangeInfo de AZI, filtrul `univers` din tura-caderi: strâmbătura supraviețuitoarelor se scrie în jurnal), legate prin
// MonedeBot.cheie / mult și verificate pe preț (abaterea ≤ 5%); cheile duble și prețurile nepotrivite se scot și se numără.
// Pionex: secvențial, ≥ 1.100 ms între cereri (ca poarta serverului, functions/api/market.js:20); la 429, la HTTP 200 cu result:false
// sau la antetul x-ratelimit-lock se OPREȘTE și salvează (lacătul se prelungește la fiecare cerere; pe 16.10 a ținut ~3 h).
// Binance: funding la ≥ 700 ms (limita separată de 500 de cereri la 5 min pe IP), plafon de greutate 1.800 / min; la 429 / 418 se oprește.
// Reluarea: aceeași comandă. Ce e complet pe disc nu se mai cere, iar universul se ia din harta.json dacă există (nu se refac listele).
// Folosire: node scripts/studiu-v100403-date.mjs   (cod de ieșire 0 = complet, 3 = oprit sau incomplet: se reia)
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { incarcaLib } from "./lib/motor-pagina.mjs";
import { univers, EXCLUSE, FAPI } from "./lib/tura-caderi.mjs";

const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = path.join(RAD, "data", "studiu-tp-cache");
const H4 = 4 * 3600000, MIN = 60000;
const START = Date.UTC(2024, 10, 18), CAPAT = Date.UTC(2026, 11, 2, 8), FUND_DE = Date.UTC(2024, 10, 25);
const PIONEX = "https://api.pionex.com", PAUZA_P = 1100, PAUZA_B = 700, ABATERE_MAX = 0.05, TOP_FUND = 30, PAGINI_MAX = 14;
const L = incarcaLib(["grid-calcul.js", "monede-bot.js", "agitate.js"], "({ G: GridCalcul, M: MonedeBot, A: Agitate })", { global: { Map, Set, isNaN, parseFloat, parseInt } });

/* numărătorile din jurnal - „1 pereche”, „25 de perechi” (aceeași regulă ca TextRo.cate) */
function cate(n, sg, pl) { const k = Math.round(Number(n)), r = Math.abs(k) % 100; return !Number.isFinite(k) ? "— " + pl : k === 1 ? "1 " + sg : k + (r >= 20 || (r === 0 && Math.abs(k) >= 100) ? " de " : " ") + pl; }
const asteapta = (ms) => new Promise((r) => setTimeout(r, ms));
const nr = (v) => { if (v == null || v === "") return null; const x = Number(v); return Number.isFinite(x) ? x : null; };
const iso = (t) => (t == null ? "—" : new Date(t).toISOString().slice(0, 16).replace("T", " ") + " UTC");
function scrie(rel, o) { const f = path.join(CACHE, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + ".tmp", JSON.stringify(o)); fs.renameSync(f + ".tmp", f); }
function citeste(rel) { try { return JSON.parse(fs.readFileSync(path.join(CACHE, rel), "utf8")); } catch { return null; } }
class Oprire extends Error {}
const stare = { cereriP: 0, cereriB: 0, jetoane: null, opritP: null, opritB: null };
let ultimaP = 0, ultimaB = 0;

async function pionex(cale) {
  for (let incercare = 1; ; incercare++) {
    const d = ultimaP + PAUZA_P - Date.now(); if (d > 0) await asteapta(d);
    ultimaP = Date.now(); stare.cereriP++;
    let r;
    try { r = await fetch(PIONEX + cale, { signal: AbortSignal.timeout(30000) }); }
    catch (e) { if (incercare < 3) { await asteapta(5000 * incercare); continue; } throw new Oprire("Pionex nu răspunde (" + e.message + ") la " + cale); }
    const lacat = r.headers.get("x-ratelimit-lock"), jet = r.headers.get("x-ratelimit-tokens");
    if (jet != null) stare.jetoane = jet;
    if (r.status === 429 || lacat) throw new Oprire("Pionex: limita de cereri (HTTP " + r.status + (lacat ? ", lacăt până la " + lacat : "") + ") - mă opresc, nu insist; reia mai târziu cu aceeași comandă");
    const txt = await r.text(); let o = null; try { o = JSON.parse(txt); } catch { o = null; }
    if (r.status >= 500 && incercare < 3) { await asteapta(10000 * incercare); continue; }
    if (!r.ok || !o) throw new Oprire("Pionex: HTTP " + r.status + " la " + cale + ": " + txt.slice(0, 200));
    if (o.result === false) throw new Oprire("Pionex a refuzat (result:false) la " + cale + ": " + txt.slice(0, 200) + " - mă opresc");
    return o.data;
  }
}

async function binance(cale, pauza) {
  for (let incercare = 1; ; incercare++) {
    const d = ultimaB + pauza - Date.now(); if (d > 0) await asteapta(d);
    ultimaB = Date.now(); stare.cereriB++;
    let r;
    try { r = await fetch(FAPI + cale, { signal: AbortSignal.timeout(30000) }); }
    catch (e) { if (incercare < 3) { await asteapta(5000 * incercare); continue; } throw new Oprire("Binance nu răspunde (" + e.message + ") la " + cale); }
    if (r.status === 429 || r.status === 418) throw new Oprire("Binance: limita de cereri (HTTP " + r.status + ") - mă opresc, nu insist; reia mai târziu cu aceeași comandă");
    const w = nr(r.headers.get("x-mbx-used-weight-1m"));
    const txt = await r.text(); let o = null; try { o = JSON.parse(txt); } catch { o = null; }
    if (r.status >= 500 && incercare < 3) { await asteapta(10000 * incercare); continue; }
    if (!r.ok || o == null) throw new Oprire("Binance: HTTP " + r.status + " la " + cale + ": " + txt.slice(0, 200));
    if (w != null && w > 1800) await asteapta(MIN - (Date.now() % MIN) + 1000);
    return o;
  }
}

/* listele de AZI și harta Pionex ↔ Binance (o singură dată: la reluare se ia harta de pe disc, ca universul să rămână același) */
async function harta() {
  const h = citeste("harta.json");
  if (h && Array.isArray(h.perechi) && h.perechi.length) { console.log("harta de pe disc (" + iso(h.la) + "): " + cate(h.perechi.length, "pereche", "perechi")); return h; }
  const la = Date.now();
  const ds = await pionex("/api/v1/common/symbols?type=PERP");
  const sim = ds && Array.isArray(ds.symbols) ? ds.symbols : [];
  scrie("pionex-simboluri.json", { la, simboluri: sim });
  const dt = await pionex("/api/v1/market/tickers?type=PERP");
  const tick = dt && Array.isArray(dt.tickers) ? dt.tickers : [];
  scrie("pionex-tickere.json", { la, tickere: tick });
  const info = await binance("/fapi/v1/exchangeInfo", 300);
  const simB = (info && Array.isArray(info.symbols) ? info.symbols : []).map((s) => ({ symbol: s.symbol, contractType: s.contractType, quoteAsset: s.quoteAsset, status: s.status, underlyingType: s.underlyingType, onboardDate: s.onboardDate }));
  scrie("binance-exchangeinfo.json", { la, simboluri: simB });
  const pr = await binance("/fapi/v1/ticker/price", 300);
  const preturi = {}; for (const x of Array.isArray(pr) ? pr : []) preturi[x.symbol] = nr(x.price);
  scrie("binance-preturi.json", { la, preturi });
  if (!sim.length || !tick.length || !simB.length) throw new Oprire("listele de azi au venit goale (Pionex simboluri " + sim.length + ", tickere " + tick.length + ", Binance " + simB.length + ")");

  const { G, M, A } = L;
  const noiNuCrypto = G.invataNuCrypto(G.nuCryptoDupaForma(sim));
  const uB = univers({ symbols: simB });
  const peCheieB = new Map(); for (const s of uB) { const k = M.cheie(s); if (!peCheieB.has(k)) peCheieB.set(k, []); peCheieB.get(k).push(s); }
  const pretP = new Map(tick.map((x) => [String(x && x.symbol || "").toUpperCase(), nr(x && x.close)]));
  const amount = new Map(tick.map((x) => [String(x && x.symbol || "").toUpperCase(), nr(x && x.amount)]));
  const toatePerp = sim.map((x) => String(x && x.symbol || "").toUpperCase()).filter((s) => /_USDT_PERP$/.test(s)).sort();
  const peCheieP = new Map(); for (const s of toatePerp) { const k = M.cheie(s); peCheieP.set(k, (peCheieP.get(k) || 0) + 1); }
  const perechi = [], scoase = [];
  for (const s of toatePerp) {
    const k = M.cheie(s), multP = M.mult(s);
    if (!/^[A-Z0-9]+_USDT_PERP$/.test(s)) { scoase.push({ pionex: s, cheie: k, motiv: "nume-ne-ascii" }); continue; }
    if (!G.eCrypto(s)) { scoase.push({ pionex: s, cheie: k, motiv: "nu-crypto" }); continue; }
    if (A.STABILE[k]) { scoase.push({ pionex: s, cheie: k, motiv: "stabila" }); continue; }
    const cb = peCheieB.get(k) || [];
    if (!cb.length) { scoase.push({ pionex: s, cheie: k, motiv: EXCLUSE.has(k + "USDT") ? "exclusa" : "fara-binance" }); continue; }
    if (cb.length > 1 || peCheieP.get(k) > 1) { scoase.push({ pionex: s, cheie: k, motiv: "cheie-dubla", binance: cb }); continue; }
    const b = cb[0], multB = M.mult(b), pP = pretP.get(s), pBb = preturi[b];
    const pB = pBb != null ? (pBb / multB) * multP : null;
    const ab = pP != null && pP > 0 && pB != null && pB > 0 ? Math.abs(pP / pB - 1) : null;
    if (ab == null || ab > ABATERE_MAX) { scoase.push({ pionex: s, cheie: k, motiv: "pret-nepotrivit", binance: b, pretP: pP, pretB: pB, abatere: ab }); continue; }
    perechi.push({ pionex: s, cheie: k, binance: b, multP, multB, pretP: pP, pretB: pB, abatere: ab, amount: amount.get(s) });
  }
  perechi.sort((x, y) => (y.amount || 0) - (x.amount || 0) || (x.pionex < y.pionex ? -1 : 1));
  const motive = {}; for (const x of scoase) motive[x.motiv] = (motive[x.motiv] || 0) + 1;
  const o = { la, start: START, capat: CAPAT, perechi, scoase, numaratori: { perpPionex: toatePerp.length, perpBinanceUniv: uB.length, perechi: perechi.length, scoase: motive, noiNuCryptoDupaForma: noiNuCrypto } };
  scrie("harta.json", o);
  console.log("harta: " + cate(toatePerp.length, "perpetuă Pionex", "perpetue Pionex") + " ⇒ " + cate(perechi.length, "pereche", "perechi") + " cu Binance; scoase: " + JSON.stringify(motive));
  return o;
}

/* barele de 4 h ale unei perechi, înapoi de la capăt până la START (sau până la începutul istoriei monedei) */
async function bare(p) {
  const rel = "pionex-4h/" + p.pionex + ".json", v = citeste(rel);
  if (v && v.complet) return v;
  const toate = new Map(); let end = CAPAT - 1, pagini = 0, minAnt = Infinity, motiv = "pagini-max";
  while (pagini < PAGINI_MAX) {
    const d = await pionex("/api/v1/market/klines?symbol=" + encodeURIComponent(p.pionex) + "&interval=4H&limit=500&endTime=" + end);
    pagini++;
    const k = d && Array.isArray(d.klines) ? d.klines : [];
    if (!k.length) { motiv = "pagina-goala"; break; }
    let mn = Infinity;
    for (const x of k) {
      const t = nr(x && x.time); if (t == null) continue; if (t < mn) mn = t;
      const o = nr(x.open), hi = nr(x.high), lo = nr(x.low), c = nr(x.close), vol = nr(x.volume);
      if (t % H4 !== 0 || t < START || t + H4 > CAPAT || [o, hi, lo, c, vol].some((y) => y == null)) continue;
      toate.set(t, [t, o, hi, lo, c, vol]);
    }
    if (!(mn < minAnt)) { motiv = "fara-bare-mai-vechi"; break; }
    minAnt = mn;
    if (mn <= START) { motiv = "start-atins"; break; }
    end = mn - 1;
  }
  const b = [...toate.values()].sort((x, y) => x[0] - y[0]);
  let goluri = 0; for (let i = 1; i < b.length; i++) goluri += Math.round((b[i][0] - b[i - 1][0]) / H4) - 1;
  const o = { sym: p.pionex, start: START, capat: CAPAT, complet: motiv !== "pagini-max", motiv, pagini, n: b.length, prima: b.length ? b[0][0] : null, ultima: b.length ? b[b.length - 1][0] : null, goluri, bare: b };
  scrie(rel, o);
  return o;
}

async function fundingPionex(p) {
  const rel = "pionex-funding/" + p.pionex + ".json", v = citeste(rel); if (v) return v;
  const d = await pionex("/api/v1/market/fundingRates?symbol=" + encodeURIComponent(p.pionex) + "&limit=100");
  const r = (d && Array.isArray(d.rates) ? d.rates : []).map((x) => [nr(x && x.fundingTime), nr(x && x.fundingRate)]).filter((x) => x[0] != null && x[1] != null).sort((a, b) => a[0] - b[0]);
  const o = { sym: p.pionex, la: Date.now(), n: r.length, rate: r }; scrie(rel, o); return o;
}

async function fundingBinance(p) {
  const rel = "binance-funding/" + p.binance + ".json", v = citeste(rel);
  if (v && v.complet) return v;
  const rate = new Map(); let start = FUND_DE, pagini = 0, motiv = "pagini-max";
  while (pagini < 40) {
    const d = await binance("/fapi/v1/fundingRate?symbol=" + encodeURIComponent(p.binance) + "&startTime=" + start + "&endTime=" + CAPAT + "&limit=1000", PAUZA_B);
    pagini++;
    if (!Array.isArray(d)) throw new Oprire("Binance: răspuns fără listă la funding-ul " + p.binance + ": " + JSON.stringify(d).slice(0, 160));
    let mx = -Infinity;
    for (const x of d) { const t = nr(x && x.fundingTime), r = nr(x && x.fundingRate); if (t == null || r == null) continue; rate.set(t, [t, r]); if (t > mx) mx = t; }
    if (d.length < 1000) { motiv = "ultima-pagina"; break; }
    if (!(mx >= start) || mx >= CAPAT) { motiv = "capat-atins"; break; }
    start = mx + 1;
  }
  const r = [...rate.values()].sort((a, b) => a[0] - b[0]);
  const o = { symbol: p.binance, de: FUND_DE, pana: CAPAT, complet: motiv !== "pagini-max", motiv, pagini, n: r.length, prima: r.length ? r[0][0] : null, ultima: r.length ? r[r.length - 1][0] : null, rate: r };
  scrie(rel, o);
  return o;
}

async function buclaPionex(perechi) {
  let i = 0;
  try {
    for (const p of perechi) {
      await bare(p); i++;
      if (i % 25 === 0 || i === perechi.length) console.log(iso(Date.now()) + " · Pionex: barele pentru " + i + " din " + perechi.length + " · " + cate(stare.cereriP, "cerere", "cereri") + (stare.jetoane != null ? " · jetoane " + stare.jetoane : ""));
    }
    for (const p of perechi.slice(0, TOP_FUND)) await fundingPionex(p);
    console.log(iso(Date.now()) + " · Pionex: funding-ul pentru primele " + Math.min(TOP_FUND, perechi.length) + " gata");
  } catch (e) { if (!(e instanceof Oprire)) throw e; stare.opritP = e.message; console.log("OPRIT Pionex: " + e.message); }
}

async function buclaBinance(perechi) {
  let i = 0;
  try {
    for (const p of perechi) {
      await fundingBinance(p); i++;
      if (i % 50 === 0 || i === perechi.length) console.log(iso(Date.now()) + " · Binance: funding-ul pentru " + i + " din " + perechi.length + " · " + cate(stare.cereriB, "cerere", "cereri"));
    }
  } catch (e) { if (!(e instanceof Oprire)) throw e; stare.opritB = e.message; console.log("OPRIT Binance: " + e.message); }
}

/* unitatea volumului Pionex: suma ultimelor 6 bare (24 h până la capăt) față de `amount` (USDT pe 24 h, din tickere) - ferestrele diferă
   cu câteva ore, deci se cere doar ordinul de mărime: volume × close ≈ amount ⇒ volumul e în monedă */
function unitateaVolumului(perechi) {
  const out = [];
  for (const p of perechi.slice(0, 5)) {
    const v = citeste("pionex-4h/" + p.pionex + ".json"); if (!v || !v.bare || !v.bare.length || !p.amount) continue;
    const u = v.bare.slice(-6), sQ = u.reduce((s, b) => s + b[5] * b[4], 0), sB = u.reduce((s, b) => s + b[5], 0);
    out.push({ sym: p.pionex, pret: u[u.length - 1][4], amount24h: p.amount, volumXInchidere: sQ, volum: sB, raportVolumXInchidere: sQ / p.amount, raportVolum: sB / p.amount });
  }
  const inMoneda = out.length > 0 && out.every((x) => x.raportVolumXInchidere > 0.2 && x.raportVolumXInchidere < 5) && out.some((x) => x.pret > 100 && !(x.raportVolum > 0.2 && x.raportVolum < 5));
  return { inMoneda, detalii: out };
}

function manifest(h, rulare) {
  const vechi = citeste("manifest.json");
  const rulari = (vechi && Array.isArray(vechi.rulari) ? vechi.rulari : []).concat([rulare]);
  const fisiere = {};
  for (const dir of ["", "pionex-4h", "binance-funding", "pionex-funding"]) {
    const d = path.join(CACHE, dir); if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d).sort()) {
      if (!f.endsWith(".json") || f === "manifest.json") continue;
      const rel = dir ? dir + "/" + f : f, buf = fs.readFileSync(path.join(d, f));
      let n = null; try { const o = JSON.parse(buf); n = Array.isArray(o.bare) ? o.bare.length : Array.isArray(o.rate) ? o.rate.length : Array.isArray(o.perechi) ? o.perechi.length : null; } catch { n = null; }
      fisiere[rel] = { n, sha256: crypto.createHash("sha256").update(buf).digest("hex") };
    }
  }
  const P = h ? h.perechi : [];
  const bareGata = P.filter((p) => { const v = citeste("pionex-4h/" + p.pionex + ".json"); return v && v.complet; });
  const fundGata = P.filter((p) => { const v = citeste("binance-funding/" + p.binance + ".json"); return v && v.complet; });
  const fundPGata = P.slice(0, TOP_FUND).filter((p) => citeste("pionex-funding/" + p.pionex + ".json"));
  let goluri = 0, cuGoluri = 0, fara = 0; const incepute = [];
  for (const p of bareGata) { const v = citeste("pionex-4h/" + p.pionex + ".json"); goluri += v.goluri; if (v.goluri) cuGoluri++; if (!v.n) fara++; incepute.push(v.prima); }
  const complet = !!h && P.length > 0 && bareGata.length === P.length && fundGata.length === P.length && fundPGata.length === Math.min(TOP_FUND, P.length) && !stare.opritP && !stare.opritB;
  const o = {
    start: START, capat: CAPAT, fundDe: FUND_DE, complet, rulari,
    numaratori: { perechi: P.length, bareComplete: bareGata.length, fundingBinanceComplet: fundGata.length, fundingPionex: fundPGata.length, goluriTotale: goluri, perechiCuGoluri: cuGoluri, perechiFaraBare: fara, incepDupaStart: incepute.filter((t) => t != null && t > START).length },
    verificari: { unitateVolum: complet || bareGata.length >= 5 ? unitateaVolumului(P) : null },
    fisiere,
  };
  scrie("manifest.json", o);
  return o;
}

const rulare = { porneste: Date.now(), termina: null, cereriPionex: 0, cereriBinance: 0, opritPionex: null, opritBinance: null };
fs.mkdirSync(CACHE, { recursive: true });
console.log(iso(Date.now()) + " · datele pentru proba „Trend puternic acum”: bare de la " + iso(START) + " până la închiderea de " + iso(CAPAT) + "; cache-ul în " + CACHE);
let h = null;
try { h = await harta(); } catch (e) { if (!(e instanceof Oprire)) throw e; stare.opritP = stare.opritP || e.message; console.log("OPRIT la liste: " + e.message); }
if (h) await Promise.all([buclaPionex(h.perechi), buclaBinance(h.perechi)]);
Object.assign(rulare, { termina: Date.now(), cereriPionex: stare.cereriP, cereriBinance: stare.cereriB, opritPionex: stare.opritP, opritBinance: stare.opritB });
const m = manifest(h, rulare);
console.log(iso(Date.now()) + " · " + (m.complet ? "COMPLET" : "INCOMPLET (se reia cu aceeași comandă)") + " · " + JSON.stringify(m.numaratori) + " · unitatea volumului: " + (m.verificari.unitateVolum ? (m.verificari.unitateVolum.inMoneda ? "în monedă (volume × close ≈ amount)" : "NECONFIRMATĂ - vezi manifest") : "—") + " · " + cate(stare.cereriP, "cerere Pionex", "cereri Pionex") + ", " + cate(stare.cereriB, "cerere Binance", "cereri Binance") + " în " + Math.round((rulare.termina - rulare.porneste) / 60000) + " min");
process.exitCode = m.complet ? 0 : 3;
