// Studiul v100.403 „🧭 Trend puternic acum” — proba pre-înregistrată a listei (varianta B, aleasă de el: „b”, 02.12.2026 20:16:30).
// REGULILE sunt fixate pe 02.12.2026 la 22:42 (îndreptările de text de la 22:55, tot înainte de orice calcul) în docs/cercetare/2026-12-02-trend-puternic.md
// și sunt copiate aici pe scurt. Orice schimbare a acestui fișier după rândul „- sha256 studiu:” din jurnal e o ABATERE, scrisă acolo cu ora.
//  - datele: DOAR cache-ul data/studiu-tp-cache (scripts/studiu-v100403-date.mjs, orb la rezultat), fără rețea. Porțile (codul 2): manifestul lipsă sau
//    incomplet; un fișier cu alt sha256 decât în manifest; amprentele (acest script, partea de reguli a modulului trend-puternic.js, grid-calcul.js,
//    fișierele datelor) ≠ ultimele rânduri „- sha256 …” din jurnal; placebo lipsă, ori făcut cu alte amprente sau pe alte date, la rularea întreagă;
//    rularea întreagă lipsă, ori făcută cu alte amprente sau pe alte date, la --audit (revizia adversarială din 02.12.2026, înainte de amprentă);
//  - ziua de decizie = bara de 00:00 UTC, decizia la închiderea ei (04:00 UTC), 02.12.2024 … 25.11.2026 (724 de zile); joile = ziua epocii % 7 = 0;
//  - universul zilei: printre perechile cu bara zilei, locul ≤ 100 după Σ volume × close pe 42 de bare (până la decizie), apoi Σ pe ultimele 6 bare
//    ≥ 1 M USDT, apoi 85 de închideri consecutive (TrendPuternic.masoara, fără nicio bară de după decizie);
//  - lista = TrendPuternic.lista: „în trend” (semn(ER 14 z) × ER 3 z ≥ 0), scor ≥ 8 pe SCARA, vol ≥ 1 M, |ER 14 z| descrescător, simbolul, primele 20;
//  - SCARA = GridCalcul.percentila(|ER 14 z|, 0,1 … 0,9) pe TOATE perechile (zi, monedă) din universul TUTUROR zilelor < mij, rotunjită la 4 zecimale;
//  - tranzacția: intrarea = închiderea barei de decizie; ieșirea = închiderea barei +42 EXACT, altfel cea mai apropiată de dinainte (≤ 6 bare, după
//    intrare), altfel sare (numărat). r_preț = s·(C42/C0 − 1) − 0,0013 (FRACȚIE); r_tot = r_preț − s·Σ ratele Binance cu fundingTime (rotunjit la oră)
//    în (t0, t1], doar dacă e „acoperit” (o rată ≤ t0, una ≥ t1 − 8 h și niciun gol de peste 8 h 30 min între ele), altfel r_tot lipsește: rămâne în E,
//    iese din M (numărat);
//  - piața pe zi și parte = media r_preț pe tot universul zilei cu ieșire; E = Σ(r_preț − piața) / Σn; M = Σ r_tot / Σn_acoperite (media PE TRANZACȚIE);
//  - jumătățile: mij = zile[362] = 29.11.2025; EXPLORARE = joile < mij, fără cele a căror ieșire se închide după mij (embargo); TEST = joile ≥ mij;
//  - IC 97,5% pe două părți (2 verdicte: Long, Short): raportul sumelor, metoda delta pe joi, cuantila t EXACTĂ cu K − 1 (K = joile cu n ≥ 1);
//    K < 5 ⇒ „n-am aflat” („prea puține zile”); verdictul = TrendPuternic.verdict(E_TEST, M_TEST, E_EXPLORARE[, p placebo]);
//  - puterea = TrendPuternic.putere(SE_E, K, K, 0,0013); celulele (parte × scor 8/9/10, doar joile TEST): câte din 100 cu r_tot > 0, media r_tot,
//    IC 95%, piața din aceleași zile (aceeași parte) ponderată cu tranzacțiile celulei;
//  - placebo: 1.000 de rulări, mulberry32(20261202), toate joile din AMBELE jumătăți, n real pe (zi, parte), fără întoarcere, din universul zilei cu
//    ieșire, aceeași funcție de verdict; trece dacă rata verdictelor ≠ „n-am aflat” e ≤ 3,5% pe parte, altfel p empiric pe |t_E| de TEST;
//  - sensibilitatea, FĂRĂ verdict: intrarea la bara +1, ieșirea la +43;
//  - funding-ul Pionex față de Binance: primele 30 după amount, ferestre de 7 z înapoi de la ultima oră comună, media |ΣP − ΣB| pe monedă,
//    mediana pe monede > 0,0013 ⇒ avertismentul de pe pagină.
// Încercările pe aceeași idee: 03.11 — 6 · 07.11 — 4 · 26.11 — 6 · acum 2 verdicte (Long, Short) + 1 sensibilitate fără verdict.
// Auditul: trei tăieturi și viitorul stricat, toate la ziua + 4 h, plus fiecare joi tăiată la ziua + 4 h; universul se compară cu tot cu volume.
// Modurile: --date (inventarul cache-ului, orb) · --doar-placebo · (fără argument) rularea întreagă · --audit · --amprenta (amprentele codului).
import "./lib/text-ro-global.mjs";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { incarcaLib } from "./lib/motor-pagina.mjs";
import { mulberry32 } from "./lib/mc-regim.mjs";

const FIS = fileURLToPath(import.meta.url), RAD = path.resolve(path.dirname(FIS), "..");
/* STUDIU_TP_JURNAL și STUDIU_TP_IESIRI doar pentru proba pe o lume prefăcută; rularea pe date le lasă goale (ieșirea scrie jurnalul folosit) */
const CACHE = process.env.STUDIU_TP_CACHE || path.join(RAD, "data", "studiu-tp-cache"), DATA = process.env.STUDIU_TP_IESIRI || path.join(RAD, "data");
const JURNAL = process.env.STUDIU_TP_JURNAL || path.join(RAD, "docs", "cercetare", "2026-12-02-trend-puternic.md");
const F_PLACEBO = path.join(DATA, "studiu-trend-puternic-placebo.json"), F_STUDIU = path.join(DATA, "studiu-trend-puternic.json"), F_AUDIT = path.join(DATA, "studiu-trend-puternic-audit.json");
const ZI = 86400000, H4 = 14400000, ORA = 3600000;
export const SAMANTA = 20261202, RULARI = 1000, PRAG_PLACEBO = 0.035, PARTI = [["long", 1], ["short", -1]], SCORURI = [8, 9, 10];
export const CAPETE = { start: Date.UTC(2024, 10, 18), capat: Date.UTC(2026, 11, 2, 8), prima: Date.UTC(2024, 11, 2), ultima: Date.UTC(2026, 10, 25) };
/* tăieturile auditului și începutul viitorului stricat: imediat după închiderea barei de decizie a zilei (ziua + 4 h), ca bara de după decizie să lipsească */
export const TAIERI = [Date.UTC(2025, 5, 1, 4), Date.UTC(2025, 11, 1, 4), Date.UTC(2026, 5, 1, 4)], STRICAT_DE = Date.UTC(2026, 8, 1, 4);
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const roZi = (t) => { const d = new Date(t); return String(d.getUTCDate()).padStart(2, "0") + "." + String(d.getUTCMonth() + 1).padStart(2, "0") + "." + d.getUTCFullYear(); };
const citesteJson = (f) => JSON.parse(fs.readFileSync(f, "utf8").replace(/^﻿/, ""));   /* un BOM (un fișier rescris din PowerShell) nu oprește citirea */
const cate = (n, sg, pl) => globalThis.TextRo.cate(n, sg, pl);
export const sha = (x) => crypto.createHash("sha256").update(x).digest("hex");
/* amprentele: pe textul cu LF (CRLF normalizat), ca aceeași sursă să dea aceeași amprentă în orice copie. Regulile stau și în modul (PRAGURI, măsura, lista,
   ieșirea, funding-ul, raportul, verdictul, puterea) și în grid-calcul.js (percentila scării), deci intră și ele (revizia din 02.12.2026, constatarea 10).
   Din modul se lasă afară doar ce nu atinge nicio cifră a probei: rândurile SCARA / PROBA (înghețarea din Sarcina 3) și textele paginii. */
const LIB = path.join(RAD, "public", "lib"), cuLF = (f) => fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n");
export function partileDeReguli(text) {
  const t = String(text).replace(/\r\n/g, "\n").replace(/^([ \t]*)var (SCARA|PROBA) = .*$/gm, "$1var $2 = <înghețat>;");
  const a = t.indexOf("/* ── textele paginii ── */"), b = t.indexOf("\n  return { PRAGURI:");
  if (a < 0 || b < a) throw new Error("modulul trend-puternic.js nu mai are marcajele „textele paginii” și „return { PRAGURI:”");
  return t.slice(0, a) + "<textele paginii>" + t.slice(b);
}
export const amprentaScript = () => sha(cuLF(FIS));
export function amprente() { return { studiu: amprentaScript(), modul: sha(partileDeReguli(cuLF(path.join(LIB, "trend-puternic.js")))), grid: sha(cuLF(path.join(LIB, "grid-calcul.js"))) }; }
/* amprenta datelor = fișierele din manifest cu sha-ul lor (ordonate, fără alte câmpuri): o reluare a scriptului de date care nu aduce nimic nou n-o schimbă */
export const shaFisiereDin = (man) => { const f = (man && man.fisiere) || {}; return sha(JSON.stringify(Object.keys(f).sort().map((k) => [k, f[k] && f[k].sha256]))); };
const RANDURI = [["studiu", "studiu", "scriptul"], ["modul", "modulul trend-puternic.js", "modulul trend-puternic.js"], ["grid", "grid-calcul.js", "grid-calcul.js"]];
export function ultimulRand(text, eticheta) {
  const m = [...String(text || "").matchAll(new RegExp("^- sha256 " + eticheta.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ": ([0-9a-f]{64})[ \\t]*\\r?$", "gm"))];
  return m.length ? m[m.length - 1][1] : null;
}
/* poarta 3: fiecare amprentă = ULTIMUL rând „- sha256 <eticheta>: <64 hex>” din jurnal, singur pe rând (rândul datat al capitolului 15 stă deasupra) */
export function poartaJurnal(text, a, shaFisiere) {
  for (const [k, et, cine] of RANDURI) {
    const v = ultimulRand(text, et);
    if (!v) return "lipsește rândul „- sha256 " + et + ": <64 hex>” (singur pe rând) din jurnal";
    if (v !== a[k]) return cine + " s-a schimbat după pre-înregistrare (amprenta " + a[k].slice(0, 12) + "… nu e ultimul „- sha256 " + et + ":” din jurnal)";
  }
  const f = ultimulRand(text, "fișierele datelor");
  if (!f) return "lipsește rândul „- sha256 fișierele datelor: <64 hex>” (singur pe rând) din jurnal";
  if (f !== shaFisiere) return "datele s-au schimbat după pre-înregistrare (fișierele din manifest ≠ ultimul „- sha256 fișierele datelor:” din jurnal)";
  return null;
}
/* porțile 4 și 5: placebo-ul (pentru rularea întreagă) și rularea întreagă (pentru audit) făcute cu ACELEAȘI amprente, pe ACELEAȘI date */
export function poartaUrmator(x, a, shaFisiere, ce) {
  if (!x) return ce + " lipsă";
  if (x.shaScript !== a.studiu) return ce + " lipsă (altă amprentă a scriptului)";
  if (!x.amprente || x.amprente.modul !== a.modul || x.amprente.grid !== a.grid) return ce + " lipsă (alt modul)";
  if (x.shaFisiere !== shaFisiere) return ce + " lipsă (alt cache)";
  return null;
}
/* modulele DOAR din copia scriptului: o variabilă RAD_PROBA rămasă în shell nu le poate muta (constatarea 10) */
export function incarcaModulele() { return incarcaLib(["grid-calcul.js", "trend-puternic.js"], "({ G: GridCalcul, TP: TrendPuternic })", { rad: RAD, global: { Map, Set, isNaN, parseFloat, parseInt } }); }

/* ── zilele și jumătățile ── */
export function zileDecizie() { const o = []; for (let t = CAPETE.prima; t <= CAPETE.ultima; t += ZI) o.push(t); return o; }
export const eJoi = (t) => Math.round(t / ZI) % 7 === 0;
export function jumatati(zile) {
  const mij = zile[Math.floor(zile.length / 2)], expl = [], embargo = [], test = [];
  for (const t of zile) { if (!eJoi(t)) continue; if (t >= mij) test.push(t); else if (t + 7 * ZI + H4 > mij) embargo.push(t); else expl.push(t); }
  return { mij, expl, embargo, test };
}

/* ── datele: DOAR de pe disc ── */
export function incarcaPerechi(dir = CACHE) {
  const h = citesteJson(path.join(dir, "harta.json"));
  return h.perechi.map((x) => { const b = citesteJson(path.join(dir, "pionex-4h", x.pionex + ".json")), f = citesteJson(path.join(dir, "binance-funding", x.binance + ".json"));
    return { pionex: x.pionex, binance: x.binance, bare: b.bare, idx: new Map(b.bare.map((y, i) => [y[0], i])), rate: f.rate }; });
}

/* ── universul zilei (§6.10): locul după volumul pe 42 de bare, apoi ultima zi ≥ 1 M, apoi cele 85 de închideri (nicio bară de după decizie) ── */
export function universZi(perechi, tDec, TP) {
  const P = TP.PRAGURI, acum = tDec + P.pasMs, motive = { faraBara: 0, subVolum: 0, barePutine: 0, bareLipsa: 0, inUrma: 0 }, cand = [];
  for (const p of perechi) {
    const i = p.idx.get(tDec); if (i == null) { motive.faraBara++; continue; }
    let v7 = 0, v1 = 0;
    for (let j = Math.max(0, i - 41); j <= i; j++) { const b = p.bare[j]; if (b[0] < tDec - 41 * P.pasMs) continue; const q = b[5] * b[4]; v7 += q; if (b[0] >= tDec - 5 * P.pasMs) v1 += q; }   /* USDT = volume × close */
    cand.push({ p, i, v7, v1 });
  }
  cand.sort((a, b) => b.v7 - a.v7 || (a.p.pionex < b.p.pionex ? -1 : 1));
  const univ = [];
  for (const x of cand.slice(0, P.top)) {
    if (!(x.v1 >= P.volMin)) { motive.subVolum++; continue; }
    const m = TP.masoara(x.p.bare.slice(Math.max(0, x.i - P.n14 - 5), x.i + 1), acum);
    if (m.lipsa) { motive[m.lipsa === "bare lipsă" ? "bareLipsa" : m.lipsa === "bare puține" ? "barePutine" : "inUrma"]++; continue; }
    univ.push({ sym: x.p.pionex, vol: x.v1, v7: x.v7, m, i: x.i, p: x.p });
  }
  return { univ, motive };
}

/* ── tranzacția și ziua ── */
export function rezultat(r, fund, acoperit, s, P) { const rPret = s * r - P.cost; return { rPret, rTot: acoperit ? rPret - s * fund : null }; }
export function zi(perechi, tDec, TP, scara, plus = 0, uz = null) {
  const P = TP.PRAGURI, U = uz || universZi(perechi, tDec, TP), numaratori = { faraIesire: 0, fundNeacoperit: 0, faraIesireLista: 0 }, monede = [], dupaSym = new Map();
  const lista = TP.lista(U.univ, scara).lista;
  for (const u of U.univ) {
    const e = TP.iesireDin(TP.inchise(u.p.bare.slice(u.i + plus, u.i + plus + 50), Infinity), tDec, plus);
    if (!e) { numaratori.faraIesire++; continue; }
    const f = TP.fundingFereastra(u.p.rate, e.t0, e.t1); if (!f.acoperit) numaratori.fundNeacoperit++;
    const bi = u.p.idx.get(tDec + plus * H4), bIn = bi == null ? null : u.p.bare[bi];
    const x = { sym: u.sym, r: e.c1 / e.c0 - 1, fund: f.suma, acoperit: f.acoperit, inapoi: e.inapoi, t0: e.t0, t1: e.t1, vIn: bIn ? bIn[5] : null, usdIn: bIn ? bIn[5] * bIn[4] : null };
    monede.push(x); dupaSym.set(u.sym, x);
  }
  const piata = {}, rez = {};
  for (const [parte, s] of PARTI) {
    let sp = 0, st = 0, nt = 0, ct = 0;
    for (const x of monede) { const q = rezultat(x.r, x.fund, x.acoperit, s, P); sp += q.rPret; if (q.rTot != null) { st += q.rTot; nt++; if (q.rTot > 0) ct++; } }
    piata[parte] = monede.length ? { m: sp / monede.length, mTot: nt ? st / nt : null, cont: nt ? ct / nt : null, n: monede.length, nTot: nt } : null;
    rez[parte] = { sE: 0, nE: 0, sM: 0, nM: 0, cont: 0, tranz: [] };
  }
  for (const l of lista) {
    const x = dupaSym.get(l.sym); if (!x) { numaratori.faraIesireLista++; continue; }
    const s = l.parte === "short" ? -1 : 1, q = rezultat(x.r, x.fund, x.acoperit, s, P), R = rez[l.parte];
    R.sE += q.rPret - piata[l.parte].m; R.nE++; if (q.rTot != null) { R.sM += q.rTot; R.nM++; if (q.rTot > 0) R.cont++; }
    R.tranz.push({ sym: l.sym, scor: l.scor, rPret: q.rPret, rTot: q.rTot });
  }
  return { tDec, univ: U.univ, motive: U.motive, lista, monede, piata, rez, numaratori };
}

/* ── statistica pe joi ── */
export function clustere(zile, parte, fel) { const o = []; for (const z of zile) { const R = z && z.rez && z.rez[parte]; if (!R) continue; const n = fel === "M" ? R.nM : R.nE; if (n > 0) o.push({ s: fel === "M" ? R.sM : R.sE, n }); } return o; }
export function verdictParte(zT, zE, parte, TP, pEmp) {
  const Et = TP.raport(clustere(zT, parte, "E")), Mt = TP.raport(clustere(zT, parte, "M")), Ee = TP.raport(clustere(zE, parte, "E"));
  if (!Et || Et.k < 5) return { verdict: "n-am-aflat", motiv: "prea puține zile", Et, Mt, Ee };
  return { verdict: TP.verdict(Et, Mt, Ee, pEmp), Et, Mt, Ee };
}
export function scara(zileExpl, G) {
  const v = []; for (const z of zileExpl) for (const u of (z && z.univ) || []) { const e = u && u.m && u.m.er14; if (typeof e === "number" && Number.isFinite(e)) v.push(Math.abs(e)); }
  return [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((p) => Math.round(G.percentila(v, p) * 1e4) / 1e4);
}
export const scaraPeExplorare = (zile, U, mij, G) => scara(zile.filter((t) => t < mij).map((t) => U.get(t)), G);

/* ── placebo (§6.7) ── */
export function trage(N, n, rnd) { const a = Array.from({ length: N }, (_, i) => i); for (let j = 0; j < n; j++) { const k = j + Math.floor(rnd() * (N - j)), t = a[j]; a[j] = a[k]; a[k] = t; } return a.slice(0, n); }
export function placebo(zileJoi, rnd, TP, rulari = RULARI, opt = {}) {
  const P = TP.PRAGURI, o = { rulari, long: { verdicte: {}, tE: [], icExclude0: 0 }, short: { verdicte: {}, tE: [], icExclude0: 0 } };
  if (opt.urme) o.urme = [];
  for (let run = 0; run < rulari; run++) {
    const zT = [], zE = [];
    zileJoi.forEach(({ z, jum }, k) => {
      const rez = {};
      for (const [parte, s] of PARTI) {
        const n = (z.rez[parte] && z.rez[parte].nE) || 0, R = { sE: 0, nE: 0, sM: 0, nM: 0 }; rez[parte] = R;
        if (!n) continue;
        const idx = trage(z.monede.length, n, rnd); if (opt.urme && run === 0) o.urme.push({ zi: k, parte, idx });
        for (const i of idx) { const x = z.monede[i], q = rezultat(x.r, x.fund, x.acoperit, s, P); R.sE += q.rPret - z.piata[parte].m; R.nE++; if (q.rTot != null) { R.sM += q.rTot; R.nM++; } }
      }
      (jum === "test" ? zT : zE).push({ rez });
    });
    for (const [parte] of PARTI) { const v = verdictParte(zT, zE, parte, TP); o[parte].verdicte[v.verdict] = (o[parte].verdicte[v.verdict] || 0) + 1; o[parte].tE.push(v.Et && v.Et.se > 0 ? v.Et.est / v.Et.se : null);
      if (v.Et && v.Et.lo != null && (v.Et.lo > 0 || v.Et.hi < 0)) o[parte].icExclude0++; }   /* calibrarea IC-ului pe TEST, doar descriptiv (constatarea 11): poarta rămâne pe verdicte */
  }
  for (const [parte] of PARTI) o[parte].rata = (rulari - (o[parte].verdicte["n-am-aflat"] || 0)) / rulari;
  return o;
}

/* ── celulele (doar joile TEST): piața din aceleași zile, ponderată cu tranzacțiile celulei ── */
export function celule(zileTest, TP) {
  const o = {};
  for (const [parte] of PARTI) for (const sc of SCORURI) {
    const cl = []; let n = 0, s = 0, cont = 0, pM = 0, pC = 0;
    for (const z of zileTest) {
      const T = z.rez[parte].tranz.filter((t) => t.scor === sc && t.rTot != null); if (!T.length) continue;
      const sz = T.reduce((a, t) => a + t.rTot, 0); cl.push({ s: sz, n: T.length }); n += T.length; s += sz; cont += T.filter((t) => t.rTot > 0).length;
      const pi = z.piata[parte]; pM += T.length * pi.mTot; pC += T.length * pi.cont;
    }
    const r = TP.raport(cl, 0.975);
    o[parte + ":" + sc] = { n, k: cl.length, cont: n ? cont / n : null, medie: n ? s / n : null, lo: r ? r.lo : null, hi: r ? r.hi : null, piataCont: n ? pC / n : null, piataMedie: n ? pM / n : null };
  }
  return o;
}

/* ── funding-ul Pionex față de Binance (primele 30): ferestre de 7 z înapoi de la ultima oră comună ── */
const mediana = (a) => { const s = a.filter((x) => Number.isFinite(x)).sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
export function verificaFunding(dir, perechi) {
  const h = citesteJson(path.join(dir, "harta.json")), dupaP = new Map(perechi.map((p) => [p.pionex, p])), ora = (t) => Math.round(Number(t) / ORA) * ORA, det = [], scoase = [];
  const curat = (r) => (r || []).map((x) => [ora(x[0]), Number(x[1])]).filter((x) => Number.isFinite(x[0]) && Number.isFinite(x[1]));
  for (const x of h.perechi.slice(0, 30)) {
    const fp = path.join(dir, "pionex-funding", x.pionex + ".json"), p = dupaP.get(x.pionex);
    if (!fs.existsSync(fp) || !p) { scoase.push({ sym: x.pionex, motiv: "fără funding Pionex" }); continue; }
    const RP = curat(citesteJson(fp).rate), RB = curat(p.rate);
    if (!RP.length || !RB.length) { scoase.push({ sym: x.pionex, motiv: "fără rate" }); continue; }
    const tStart = Math.max(Math.min(...RP.map((r) => r[0])), Math.min(...RB.map((r) => r[0]))), tEnd = Math.min(Math.max(...RP.map((r) => r[0])), Math.max(...RB.map((r) => r[0])));
    const fer = [], suma = (R, a, b) => R.reduce((s, r) => s + (r[0] > a && r[0] <= b ? r[1] : 0), 0), peOra = (R) => { const m = new Map(); for (const r of R) m.set(r[0], (m.get(r[0]) || 0) + r[1]); return m; };
    const hP = peOra(RP), hB = peOra(RB); let ore = 0, potrivite = 0;
    for (let b = tEnd; b - 7 * ZI >= tStart; b -= 7 * ZI) {
      fer.push({ sP: suma(RP, b - 7 * ZI, b), sB: suma(RB, b - 7 * ZI, b) });
      /* semnul se potrivește pe RATE, oră cu oră, în aceleași ferestre (constatarea 3: pe sumele de 7 z ieșea mai bine decât e) */
      for (const [o, rp] of hP) if (o > b - 7 * ZI && o <= b && hB.has(o)) { ore++; if (Math.sign(rp) === Math.sign(hB.get(o))) potrivite++; }
    }
    if (!fer.length) { scoase.push({ sym: x.pionex, motiv: "nicio fereastră întreagă" }); continue; }
    det.push({ sym: x.pionex, ferestre: fer.length, dif: fer.reduce((a, f) => a + Math.abs(f.sP - f.sB), 0) / fer.length, difSemn: fer.reduce((a, f) => a + (f.sP - f.sB), 0) / fer.length,
      ore, semn: ore ? potrivite / ore : null });
  }
  const difFunding = mediana(det.map((d) => d.dif)), cuSemn = det.filter((d) => d.semn != null);
  return { difFunding, avertFunding: difFunding == null ? null : difFunding > 0.0013, difSemn: mediana(det.map((d) => d.difSemn)), potrivireSemn: cuSemn.length ? cuSemn.reduce((a, d) => a + d.semn, 0) / cuSemn.length : null,
    oreComune: det.reduce((a, d) => a + d.ore, 0), monede: det.length, scoase, detalii: det };
}
/* golurile funding-ului Binance (--date, orb la rezultat: doar orele): două rate la rând, ambele în [de, pana], la peste prag (constatarea 12) */
export function goluriFunding(rate, de, pana, prag) {
  const t = (rate || []).map((r) => Math.round(Number(Array.isArray(r) ? r[0] : r && r.fundingTime) / ORA) * ORA).filter((x) => Number.isFinite(x) && x >= de && x <= pana).sort((a, b) => a - b);
  let n = 0; for (let i = 1; i < t.length; i++) if (t[i] - t[i - 1] > prag) n++;
  return n;
}

/* ── auditul (backtest-result-authenticity-audit + lookahead-bias-detection-methodology) ── */
export function taie(perechi, C) { return perechi.map((p) => { const bare = p.bare.filter((b) => b[0] + H4 <= C); return { ...p, bare, idx: new Map(bare.map((b, i) => [b[0], i])), rate: p.rate.filter((r) => Number(r[0]) <= C) }; }); }
export function strica(perechi, de, rnd) {
  return perechi.map((p) => { const bare = p.bare.map((b) => b[0] < de ? b : [b[0], 1 + rnd() * 1e6, 1 + rnd() * 1e6, 1 + rnd(), 1 + rnd() * 1e6, rnd() * 1e9]);
    return { ...p, bare, idx: new Map(bare.map((b, i) => [b[0], i])), rate: p.rate.map((r) => Number(r[0]) < de ? r : [r[0], rnd() - 0.5]) }; });
}
export function audit(perechi, TP, scaraV, opt = {}) {
  const ziFn = opt.ziFn || zi, taieri = opt.taieri || TAIERI, de = opt.stricatDe || STRICAT_DE, zile = opt.zile || zileDecizie(), rnd = mulberry32(opt.samanta || 403);
  /* universul se compară cu tot cu volume (pe 6 și pe 42 de bare): o fereastră de volum mutată în viitor schimbă cifra chiar dacă nu mută pragul (constatarea 1) */
  const aZi = (z) => JSON.stringify({ u: z.univ.map((u) => [u.sym, u.vol, u.v7, u.m.er14, u.m.er3, TP.scor(Math.abs(u.m.er14), scaraV)]), l: z.lista.map((l) => [l.sym, l.parte, l.scor]) });
  const aRez = (z) => JSON.stringify(z.monede.map((x) => [x.sym, x.r, x.fund, x.acoperit, x.inapoi]));
  const plin = new Map(), full = (t) => { if (!plin.has(t)) plin.set(t, ziFn(perechi, t, TP, scaraV, 0)); return plin.get(t); };
  const det = { trunchiere: [], joi: null, viitor: null, scara: null, funding: null, volum0: null, umpleri: null,
    ohlc: "doar închiderile barelor contează (intrare și ieșire la închidere, fără stop sau limită); drumul din interiorul barei nu se folosește",
    reconciliere: "nu se aplică: lista nu dă ordine, nu există umpleri reale de comparat" };
  let trece = true;
  const compara = (alt, cap, et) => {
    let n = 0, dif = 0, nR = 0, difR = 0, prima = null;
    for (const t of zile) {
      if (t + H4 > cap) continue; n++; const a = full(t), b = ziFn(alt, t, TP, scaraV, 0);
      if (aZi(a) !== aZi(b)) { dif++; prima = prima || iso(t); }
      if (t + 43 * H4 + ORA <= cap) { nR++; if (aRez(a) !== aRez(b)) { difR++; prima = prima || iso(t) + " (rezultate)"; } }
    }
    return { la: et, zile: n, diferite: dif, rezultate: nR, rezultateDiferite: difR, prima };
  };
  for (const C of taieri) { const r = compara(taie(perechi, C), C, iso(C)); det.trunchiere.push(r); if (r.diferite || r.rezultateDiferite || !r.zile) trece = false; }
  /* fiecare joi tăiată imediat după decizia ei (ziua + 4 h): o privire de o bară se vede în FIECARE joi, nu doar în ziua unei tăieturi (constatarea 1) */
  if (opt.joi !== false) {
    let n = 0, dif = 0, prima = null;
    for (const t of zile.filter(eJoi)) { n++; if (aZi(full(t)) !== aZi(ziFn(taie(perechi, t + H4), t, TP, scaraV, 0))) { dif++; prima = prima || iso(t); } }
    det.joi = { zile: n, diferite: dif, prima }; if (dif || !n) trece = false;
  }
  det.viitor = compara(strica(perechi, de, rnd), de, new Date(de).toISOString().slice(0, 16).replace("T", " ") + " UTC"); if (det.viitor.diferite || det.viitor.rezultateDiferite || !det.viitor.zile) trece = false;
  /* scara refăcută doar din barele închise până la mij (prima zi de TEST) trebuie să iasă la fel: jumătatea de TEST n-a intrat în scară */
  if (opt.G) {
    const J = jumatati(zile), tP = taie(perechi, J.mij), U = new Map(zile.filter((t) => t < J.mij).map((t) => [t, universZi(tP, t, TP)])), s2 = scaraPeExplorare(zile, U, J.mij, opt.G);
    det.scara = { la: iso(J.mij), egala: JSON.stringify(s2) === JSON.stringify(Array.from(scaraV)), refacuta: s2 }; if (!det.scara.egala) trece = false;
  }
  /* funding-ul socotit de mână, în ore întregi (altă aritmetică decât modulul), pe tranzacțiile listei din joi */
  const pm = new Map(perechi.map((p) => [p.pionex, p])), joi = zile.filter(eJoi), tranz = [];
  for (const t of joi) { const z = full(t); for (const l of z.lista) { const x = z.monede.find((m) => m.sym === l.sym); if (x) tranz.push({ t, l, x }); } }
  const rf = mulberry32((opt.samanta || 403) + 1), alese = trage(tranz.length, Math.min(20, tranz.length), rf).map((i) => tranz[i]);   /* 20 diferite, fără întoarcere */
  let difF = 0, margini = 0;
  for (const { x } of alese) {
    const h0 = x.t0 / ORA, h1 = x.t1 / ORA; let s = 0;
    for (const r of pm.get(x.sym).rate) { const ft = Number(r[0]), h = Math.floor((ft + ORA / 2) / ORA); if (h > h0 && h <= h1) s += Number(r[1]); if (Math.abs(ft - x.t0) < 60000 || Math.abs(ft - x.t1) < 60000) margini++; }
    if (Math.abs(s - x.fund) > 1e-12) difF++;
  }
  det.funding = { verificate: alese.length, diferite: difF, margini }; if (difF) trece = false;
  /* barele cu volum 0 și mărimea umplerii (10.000 USDT față de volumul barei de intrare), pe tranzacțiile listei din joi */
  let v0in = 0, v0fer = 0, v0ies = 0; const rap = [];
  for (const { t, x } of tranz) {
    if (x.vIn === 0) v0in++; if (x.usdIn > 0) rap.push(10000 / x.usdIn);
    const p = pm.get(x.sym), i = p.idx.get(t); for (let j = Math.max(0, i - 41); j <= i; j++) if (p.bare[j][5] === 0) v0fer++;
    const ie = p.idx.get(x.t1 - H4); if (ie != null && p.bare[ie][5] === 0) v0ies++;   /* bara de ieșire: închiderea ei e prețul de ieșire (constatarea 4) */
  }
  det.volum0 = { tranzactii: tranz.length, intrareCuVolum0: v0in, iesireCuVolum0: v0ies, bareCuVolum0InFereastra: v0fer };
  rap.sort((a, b) => a - b);
  det.umpleri = { tranzactii: rap.length, maxim: rap.length ? rap[rap.length - 1] : null, median: mediana(rap), peste1la100: rap.filter((r) => r > 0.01).length };
  return { trece, detalii: det };
}

/* ── rularea ── */
const pct = (x) => (typeof x === "number" && Number.isFinite(x) ? (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x * 100).toFixed(1).replace(".", ",") + "%" : "—");
const N6 = (x) => (typeof x === "number" && Number.isFinite(x) ? Number(x.toPrecision(6)) : null);
const ic = (r) => (r ? { est: N6(r.est), lo: N6(r.lo), hi: N6(r.hi), k: r.k } : null);
function opreste(motiv) { console.log("OPRIT: " + motiv); return 2; }
function modDate(man) {
  const h = citesteJson(path.join(CACHE, "harta.json")), { TP } = incarcaModulele(); let bare = 0, goluri = 0, fara = 0, prima = Infinity, ultima = 0, fundComplet = 0, fundPrima = Infinity, fundUltima = 0, golF = 0, cuGolF = 0;
  for (const x of h.perechi) {
    const b = citesteJson(path.join(CACHE, "pionex-4h", x.pionex + ".json")); bare += b.bare.length; goluri += b.goluri || 0;
    if (b.bare.length) { prima = Math.min(prima, b.bare[0][0]); ultima = Math.max(ultima, b.bare[b.bare.length - 1][0]); } else fara++;
    const f = citesteJson(path.join(CACHE, "binance-funding", x.binance + ".json")); if (f.complet) fundComplet++;
    if (f.rate.length) { fundPrima = Math.min(fundPrima, Number(f.rate[0][0])); fundUltima = Math.max(fundUltima, Number(f.rate[f.rate.length - 1][0])); }
    const g = goluriFunding(f.rate, CAPETE.start, CAPETE.capat, TP.PRAGURI.golFunding); golF += g; if (g) cuGolF++;   /* doar orele ratelor: orb la rezultat */
  }
  const uv = man.verificari && man.verificari.unitateVolum;
  console.log("inventar: " + cate(h.perechi.length, "pereche", "perechi") + " · " + cate(bare, "bară", "bare") + " de 4 h (prima " + roZi(prima) + ", ultima deschisă " + new Date(ultima).toISOString().slice(0, 16).replace("T", " ") + " UTC)"
    + " · goluri " + goluri + " · fără bare " + fara + " · funding Binance complet " + fundComplet + " / " + h.perechi.length + " (" + roZi(fundPrima) + " … " + new Date(fundUltima).toISOString().slice(0, 16).replace("T", " ") + " UTC)"
    + " · goluri de funding Binance (peste 8 h 30 min între două rate la rând, " + roZi(CAPETE.start) + " … " + roZi(CAPETE.capat) + "): " + golF + ", la " + cate(cuGolF, "pereche", "perechi")
    + " · unitatea volumului: " + (uv && uv.inMoneda ? "în monedă (volume × close ≈ amount)" : "NELĂMURITĂ"));
  return uv && uv.inMoneda ? 0 : 2;
}
async function main() {
  const arg = process.argv[2] || "";
  if (arg === "--amprenta") { const a = amprente(); console.log("studiu " + a.studiu + "\nmodulul trend-puternic.js " + a.modul + "\ngrid-calcul.js " + a.grid); return 0; }
  const fm = path.join(CACHE, "manifest.json");
  if (!fs.existsSync(fm)) return opreste("manifest lipsă (" + fm + ")");
  const man = citesteJson(fm); if (man.complet !== true) return opreste("cache incomplet");
  for (const [rel, x] of Object.entries(man.fisiere || {})) { const f = path.join(CACHE, rel); if (!fs.existsSync(f) || sha(fs.readFileSync(f)) !== x.sha256) return opreste("cache schimbat (" + rel + ")"); }
  if (arg === "--date") return modDate(man);   /* inventarul e orb la rezultat: poarta amprentei nu-l privește (planul, poarta 3) */
  if (arg && !["--doar-placebo", "--audit"].includes(arg)) return opreste("mod necunoscut: " + arg);
  if (process.env.STUDIU_TP_JURNAL) console.log("(jurnalul de probă: " + JURNAL + ")");
  const amp = amprente(), shaFisiere = shaFisiereDin(man), shaScript = amp.studiu, oprit = poartaJurnal(fs.existsSync(JURNAL) ? fs.readFileSync(JURNAL, "utf8") : "", amp, shaFisiere);
  if (oprit) return opreste(oprit);
  const shaManifest = sha(fs.readFileSync(fm)), { G, TP } = incarcaModulele(), perechi = incarcaPerechi(CACHE), la = new Date().toISOString();
  if (arg === "--audit") {
    const st = fs.existsSync(F_STUDIU) ? citesteJson(F_STUDIU) : null, o5 = poartaUrmator(st, amp, shaFisiere, "rularea întreagă"); if (o5) return opreste(o5);
    const a = audit(perechi, TP, st.scara, { G });
    fs.writeFileSync(F_AUDIT, JSON.stringify({ shaScript, amprente: amp, shaFisiere, la, trece: a.trece, detalii: a.detalii }, null, 1));
    const d = a.detalii, cmp = (r) => cate(r.zile, "zi", "zile") + " (diferite: " + r.diferite + ") · " + cate(r.rezultate, "rezultat închis", "rezultate închise") + " (diferite: " + r.rezultateDiferite + ")";
    console.log("trunchierea: " + d.trunchiere.map((r) => r.la + " + 4 h: " + cmp(r)).join(" | "));
    console.log("fiecare joi tăiată la ziua + 4 h: " + cate(d.joi.zile, "joi", "joi") + " (diferite: " + d.joi.diferite + (d.joi.prima ? ", prima " + d.joi.prima : "") + ")");
    console.log("viitorul stricat de la " + d.viitor.la + ": " + cmp(d.viitor));
    console.log("scara refăcută din barele de dinainte de " + d.scara.la + ": " + (d.scara.egala ? "identică" : "DIFERITĂ " + JSON.stringify(d.scara.refacuta)));
    console.log("funding-ul socotit de mână: verificate " + d.funding.verificate + ", diferite " + d.funding.diferite + ", rate la ±1 min de capete " + d.funding.margini);
    console.log("volum 0: la intrare " + d.volum0.intrareCuVolum0 + ", la ieșire " + d.volum0.iesireCuVolum0 + ", în ferestrele de 42 de bare " + d.volum0.bareCuVolum0InFereastra + " (pe " + cate(d.volum0.tranzactii, "tranzacție", "tranzacții") + " ale listei, în joi) · umplerea de 10.000 USDT: maxim "
      + (d.umpleri.maxim == null ? "—" : (d.umpleri.maxim * 100).toFixed(2).replace(".", ",") + "%") + " din bara de intrare, median " + (d.umpleri.median == null ? "—" : (d.umpleri.median * 100).toFixed(3).replace(".", ",") + "%") + ", peste 1%: " + d.umpleri.peste1la100);
    const pica = d.trunchiere.filter((r) => r.diferite || r.rezultateDiferite || !r.zile).map((r) => "trunchierea " + r.la).concat(d.joi && (d.joi.diferite || !d.joi.zile) ? ["joile tăiate"] : [],
      d.viitor.diferite || d.viitor.rezultateDiferite || !d.viitor.zile ? ["viitorul stricat"] : [], d.scara && !d.scara.egala ? ["scara"] : [], d.funding.diferite ? ["funding-ul"] : []);
    console.log(a.trece ? "AUDIT: TRECE" : "AUDIT: PICĂ " + pica.join(", "));
    return a.trece ? 0 : 1;
  }
  /* poarta 4 înaintea socotelilor: rularea întreagă cere placebo-ul făcut cu aceleași amprente, pe aceleași date */
  const pl = arg === "--doar-placebo" ? null : fs.existsSync(F_PLACEBO) ? citesteJson(F_PLACEBO) : null, o4 = arg === "--doar-placebo" ? null : poartaUrmator(pl, amp, shaFisiere, "placebo");
  if (o4) return opreste(o4);
  /* universul TUTUROR zilelor (doar barele până la decizie), scara pe EXPLORARE, apoi joile */
  const zile = zileDecizie(), J = jumatati(zile), U = new Map(zile.map((t) => [t, universZi(perechi, t, TP)]));
  const S = scaraPeExplorare(zile, U, J.mij, G);
  const joi = J.expl.map((t) => ({ t, jum: "expl" })).concat(J.test.map((t) => ({ t, jum: "test" }))).sort((a, b) => a.t - b.t);
  const Z = joi.map((x) => ({ z: zi(perechi, x.t, TP, S, 0, U.get(x.t)), jum: x.jum }));
  if (arg === "--doar-placebo") {
    const pp = placebo(Z, mulberry32(SAMANTA), TP, RULARI);
    const rate = { long: pp.long.rata, short: pp.short.rata }, trece = { long: rate.long <= PRAG_PLACEBO, short: rate.short <= PRAG_PLACEBO };
    const icExclude0 = { long: pp.long.icExclude0, short: pp.short.icExclude0 };
    fs.writeFileSync(F_PLACEBO, JSON.stringify({ shaScript, amprente: amp, shaFisiere, shaManifest, la, rulari: RULARI, samanta: SAMANTA, rate, trece, icExclude0, verdicte: { long: pp.long.verdicte, short: pp.short.verdicte }, tE: { long: pp.long.tE, short: pp.short.tE } }));
    console.log("placebo: Long " + (rate.long * 100).toFixed(1).replace(".", ",") + "% · Short " + (rate.short * 100).toFixed(1).replace(".", ",") + "% (prag 3,5%) · verdictele placebo: Long " + JSON.stringify(pp.long.verdicte) + " · Short " + JSON.stringify(pp.short.verdicte));
    console.log("calibrarea IC-ului, doar descriptiv: IC(E) pe TEST exclude 0 în Long " + (icExclude0.long / RULARI * 100).toFixed(1).replace(".", ",") + "% · Short " + (icExclude0.short / RULARI * 100).toFixed(1).replace(".", ",")
      + "% din rulări (nominal 2,5%; poarta de 3,5% rămâne pe verdicte, care cer și semnul de pe EXPLORARE)");
    for (const [parte] of PARTI) if (!trece[parte]) console.log("pe " + (parte === "long" ? "Long" : "Short") + " semnificația lui E vine din p empiric (rezerva scrisă înainte)");
    return 0;
  }
  const zT = Z.filter((x) => x.jum === "test").map((x) => x.z), zE = Z.filter((x) => x.jum === "expl").map((x) => x.z), parti = {};
  for (const [parte] of PARTI) {
    const v0 = verdictParte(zT, zE, parte, TP), tReal = v0.Et && v0.Et.se > 0 ? v0.Et.est / v0.Et.se : null, picat = !(pl.rate[parte] <= PRAG_PLACEBO);
    /* p empiric pe două părți, (1 + câte |t placebo| ≥ |t real|) / (1 + rulările cu t): nu iese niciodată 0 (Phipson și Smyth, 2010) */
    const tt = picat && tReal != null ? pl.tE[parte].filter((x) => x != null) : null, pEmp = tt ? (1 + tt.filter((x) => Math.abs(x) >= Math.abs(tReal)).length) / (1 + tt.length) : undefined;
    const v = picat && pEmp != null ? verdictParte(zT, zE, parte, TP, pEmp) : v0, tr = zT.flatMap((z) => z.rez[parte].tranz), trT = tr.filter((t) => t.rTot != null);
    parti[parte] = { verdict: v.verdict, motiv: v.motiv, pEmpiric: pEmp, tE: tReal, placeboPicat: picat,
      test: { E: v.Et, M: v.Mt, n: tr.length, nAcoperite: trT.length, cont: trT.length ? trT.filter((t) => t.rTot > 0).length / trT.length : null, putere: v.Et && v.Et.k >= 5 ? TP.putere(v.Et.se, v.Et.k, v.Et.k, TP.PRAGURI.bani) : null },
      expl: { E: v.Ee, M: TP.raport(clustere(zE, parte, "M")) } };
  }
  const cel = celule(zT, TP), Z1 = J.test.map((t) => zi(perechi, t, TP, S, 1, U.get(t))), sens = {};
  for (const [parte] of PARTI) sens[parte] = { E: TP.raport(clustere(Z1, parte, "E")), M: TP.raport(clustere(Z1, parte, "M")) };
  const fund = verificaFunding(CACHE, perechi), h = citesteJson(path.join(CACHE, "harta.json")), marimi = zile.map((t) => U.get(t).univ.length), motive = {};
  for (const t of zile) for (const [k, v] of Object.entries(U.get(t).motive)) motive[k] = (motive[k] || 0) + v;
  const num = { faraIesire: 0, fundNeacoperit: 0, faraIesireLista: 0, zileGoale: Z.filter((x) => !x.z.monede.length).length };
  for (const { z } of Z) for (const k of ["faraIesire", "fundNeacoperit", "faraIesireLista"]) num[k] += z.numaratori[k];
  /* forma compactă care intră în modul (TrendPuternic.PROBA) */
  const pc = {}; for (const [parte] of PARTI) { const x = parti[parte], pu = x.test.putere;
    pc[parte] = { test: { E: ic(x.test.E), M: ic(x.test.M), cont: N6(x.test.cont), putere: pu ? { mde: N6(pu.mde), lo: N6(pu.lo), hi: N6(pu.hi), poate: pu.poate } : null }, expl: { E: { est: x.expl.E ? N6(x.expl.E.est) : null } }, verdict: x.verdict };
    if (x.motiv) pc[parte].motiv = x.motiv; if (x.pEmpiric != null) pc[parte].pEmpiric = N6(x.pEmpiric); }
  const cc = {}; for (const [k, c] of Object.entries(cel)) cc[k] = { n: c.n, k: c.k, cont: N6(c.cont), medie: N6(c.medie), lo: N6(c.lo), hi: N6(c.hi), piataCont: N6(c.piataCont), piataMedie: N6(c.piataMedie) };
  const sc = h.numaratori && h.numaratori.scoase || {};
  const proba = { studiu: "02.12.2026", test: roZi(J.test[0]) + "–" + roZi(J.test[J.test.length - 1]), expl: roZi(J.expl[0]) + "–" + roZi(J.expl[J.expl.length - 1]), amprenta: "",
    parti: pc, celule: cc, placebo: { long: N6(pl.rate.long), short: N6(pl.rate.short) }, avertFunding: fund.avertFunding, difFunding: N6(fund.difFunding),
    scoase: { perechi: h.perechi.length, nuCrypto: sc["nu-crypto"] || 0, faraBinance: sc["fara-binance"] || 0 } };
  proba.amprenta = sha(JSON.stringify({ scara: S, parti: proba.parti, celule: proba.celule })).slice(0, 16);
  const iesire = { studiu: "v100.403 trend puternic", shaScript, amprente: amp, shaFisiere, shaManifest, jurnal: path.relative(RAD, JURNAL).replace(/\\/g, "/"), la, capete: { prima: iso(CAPETE.prima), ultima: iso(CAPETE.ultima), start: iso(CAPETE.start), capat: new Date(CAPETE.capat).toISOString() },
    zile: zile.length, mij: iso(J.mij), joi: { expl: J.expl.length, embargo: J.embargo.length, test: J.test.length, embargoZile: J.embargo.map(iso) }, scara: S,
    univers: { mediu: marimi.reduce((a, x) => a + x, 0) / marimi.length, min: Math.min(...marimi), max: Math.max(...marimi), motive }, numaratori: num,
    parti, celule: cel, placebo: { rate: pl.rate, verdicte: pl.verdicte, rulari: pl.rulari, samanta: pl.samanta, icExclude0: pl.icExclude0, la: pl.la, shaFisiere: pl.shaFisiere }, sensibilitate: sens, avertFunding: fund.avertFunding, difFunding: fund.difFunding, funding: fund,
    scoase: proba.scoase, joiDetalii: Z.map(({ z, jum }) => ({ zi: iso(z.tDec), jum, univ: z.univ.length, monede: z.monede.length, lista: z.lista.length,
      long: { nE: z.rez.long.nE, sE: z.rez.long.sE, nM: z.rez.long.nM, sM: z.rez.long.sM }, short: { nE: z.rez.short.nE, sE: z.rez.short.sE, nM: z.rez.short.nM, sM: z.rez.short.sM },
      piata: { long: z.piata.long && z.piata.long.m, short: z.piata.short && z.piata.short.m } })), proba };
  fs.writeFileSync(F_STUDIU, JSON.stringify(iesire, null, 1));
  for (const [parte] of PARTI) {
    const x = parti[parte], E = x.test.E, M = x.test.M, pu = x.test.putere;
    console.log("VERDICT " + (parte === "long" ? "Long" : "Short") + ": " + x.verdict + (x.motiv ? " (" + x.motiv + ")" : "") + " · E pe TEST " + (E ? pct(E.est) + " (IC 97,5%: " + pct(E.lo) + " … " + pct(E.hi) + ", K " + E.k + ", n " + E.n + ")" : "—")
      + " · M " + (M ? pct(M.est) + " (" + pct(M.lo) + " … " + pct(M.hi) + ", n " + M.n + ")" : "—") + " · E pe EXPLORARE " + (x.expl.E ? pct(x.expl.E.est) : "—")
      + " · continuate " + (x.test.cont == null ? "—" : Math.round(x.test.cont * 100) + " din 100") + " · puterea: mde " + (pu ? pct(pu.mde).replace(/^\+/, "") + " (" + pct(pu.lo).replace(/^\+/, "") + " … " + pct(pu.hi).replace(/^\+/, "") + ") ⇒ " + pu.poate : "—")
      + " · placebo " + (pl.rate[parte] * 100).toFixed(1).replace(".", ",") + "%" + (x.pEmpiric != null ? " · p empiric " + x.pEmpiric.toFixed(3).replace(".", ",") : ""));
  }
  for (const [k, c] of Object.entries(cel)) console.log("  celula " + k + ": n " + c.n + ", zile " + c.k + " · continuate " + (c.cont == null ? "—" : Math.round(c.cont * 100) + " din 100") + " · medie " + pct(c.medie) + " (IC 95%: " + pct(c.lo) + " … " + pct(c.hi) + ")"
    + " · piața în aceleași zile: " + (c.piataCont == null ? "—" : Math.round(c.piataCont * 100) + " din 100") + ", " + pct(c.piataMedie));
  const icTxt = (r) => (r ? pct(r.est) + " (" + pct(r.lo) + " … " + pct(r.hi) + ")" : "—");
  console.log("sensibilitatea (+1 bară, fără verdict): " + PARTI.map(([p]) => (p === "long" ? "Long" : "Short") + " E " + icTxt(sens[p].E) + " · M " + icTxt(sens[p].M)).join(" | "));
  console.log("joile: EXPLORARE " + J.expl.length + " (" + roZi(J.expl[0]) + " … " + roZi(J.expl[J.expl.length - 1]) + "), TEST " + J.test.length + " (" + roZi(J.test[0]) + " … " + roZi(J.test[J.test.length - 1]) + "), scoase prin embargo "
    + J.embargo.length + (J.embargo.length ? " (" + J.embargo.map(roZi).join(", ") + ")" : "") + " · mij " + roZi(J.mij));
  console.log("funding Pionex față de Binance: difFunding " + (fund.difFunding == null ? "—" : (fund.difFunding * 100).toFixed(3).replace(".", ",") + "%") + " pe 7 z (" + cate(fund.monede, "monedă", "monede") + ", scoase: " + fund.scoase.length + ") · cu semn " + (fund.difSemn == null ? "—" : (fund.difSemn * 100).toFixed(3).replace(".", ",") + "%")
    + " · semnul ratelor potrivit (oră cu oră, pe " + cate(fund.oreComune, "oră comună", "ore comune") + ") în " + (fund.potrivireSemn == null ? "—" : Math.round(fund.potrivireSemn * 100) + " din 100") + " · avertisment: " + (fund.avertFunding ? "DA" : "nu"));
  console.log("universul pe zi: media " + iesire.univers.mediu.toFixed(1).replace(".", ",") + ", între " + iesire.univers.min + " și " + iesire.univers.max + " · motive " + JSON.stringify(motive) + " · numărători " + JSON.stringify(num));
  console.log("scara: " + JSON.stringify(S));
  console.log("amprenta PROBA: " + proba.amprenta);
  return 0;
}
if (process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === FIS.toLowerCase()) process.exitCode = await main();
