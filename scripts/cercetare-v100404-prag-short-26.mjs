/* v100.404 (I-994, 05.12.2026, el: „fa tot”): reface pragul t al regulii de Short la verdictul pe viu (26 de ferestre) din datele brute ale probei
   trend. DOAR CITIRE: folosește funcțiile exportate ale studiului înghețat (main nu rulează la import), cache-ul data/studiu-tp-cache și placebo-ul
   data/studiu-trend-puternic-placebo.json (data/ nu e în git, deci scriptul NU stă în lanțul de teste). Pornit din harta I-994 a fluxului
   wf_69ae11e7-fe9 (05.12.2026 07:01–07:08), refăcut și verificat de Claude.
   A. reproducerea placebo-ului înghețat (mulberry32(20261202), 1.000 de liste, joile EXPLORARE + TEST, aceeași ordine a tragerilor ca
      studiul): t-ul lui E pe TEST trebuie să iasă IDENTIC cu tE din fișierul placebo, altfel lumea refăcută nu e aceeași și restul nu contează.
   B. REGULA: din ACELEAȘI 1.000 de liste, t-ul pe blocuri de câte 26 de joi de TEST consecutive (cu n ≥ 1 pe parte), cât cere verdictul pe
      viu. Pragul = cuantila 98,75% a tuturor blocurilor (nominalul IC 97,5%: 1,25% pe fiecare parte), rotunjit în SUS la o zecimală.
   C. verificarea: ca pe viu - toate zilele de decizie, ferestrele lacome la ≥ 7 zile pe zilele cu n ≥ 1, primele 26 de la fiecare zi de
      start, 1.000 de liste noi (mulberry32(20261205)), verdictul cu TP.verdict(Et, Mt, Et) ca în rezumatul turei.
     node scripts/cercetare-v100404-prag-short-26.mjs [rădăcina copiei] */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const RAD = process.argv[2] || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fisPl = path.join(RAD, "data", "studiu-trend-puternic-placebo.json"), dirCache = path.join(RAD, "data", "studiu-tp-cache");
if (!fs.existsSync(fisPl) || !fs.existsSync(dirCache)) { console.log("lipsește data/studiu-trend-puternic-placebo.json sau data/studiu-tp-cache (data/ nu e în git: rulează în copia în care s-a făcut studiul)"); process.exit(1); }
const S = await import(pathToFileURL(path.join(RAD, "scripts", "studiu-v100403-trend-puternic.mjs")).href);
const { mulberry32 } = await import(pathToFileURL(path.join(RAD, "scripts", "lib", "mc-regim.mjs")).href);
/* revizia scepticului I-994 (05.12): amprentele fișierelor (nu constanta din modul) = rândurile „- sha256” din jurnalul cercetării, altfel ieșire 1;
   o mutație lăsată în copie (rularea mutațiilor) schimbă lumea fără niciun semn: la 07:53 aceeași rulare dăduse A 0 / 1.000 și 44 de joi pe Short */
const JUR = fs.readFileSync(path.join(RAD, "docs", "cercetare", "2026-12-02-trend-puternic.md"), "utf8"), AM = S.amprente();
const AMJ = { studiu: S.ultimulRand(JUR, "studiu"), modul: S.ultimulRand(JUR, "modulul trend-puternic.js"), grid: S.ultimulRand(JUR, "grid-calcul.js") };
if (!AMJ.studiu || AM.studiu !== AMJ.studiu || AM.modul !== AMJ.modul || AM.grid !== AMJ.grid) { console.log("PICAT: amprentele fișierelor nu sunt cele din jurnal: " + JSON.stringify(AM) + " față de " + JSON.stringify(AMJ)); process.exit(1); }
const { G, TP } = S.incarcaModulele();
const t0 = Date.now(), ZI = 86400000, R = 1000;
const perechi = S.incarcaPerechi(dirCache), zile = S.zileDecizie(), J = S.jumatati(zile);
const U = new Map(zile.map((t) => [t, S.universZi(perechi, t, TP)]));
const scaraRef = S.scaraPeExplorare(zile, U, J.mij, G);
console.log("scara refăcută = TP.SCARA: " + (JSON.stringify(scaraRef) === JSON.stringify(Array.from(TP.SCARA))) + " · amprenta PROBA " + TP.PROBA.amprenta + " · amprentele " + JSON.stringify(S.amprente()).slice(0, 120));
const Z = new Map(zile.map((t) => [t, S.zi(perechi, t, TP, TP.SCARA, 0, U.get(t))]));
console.log("zilele: " + zile.length + " · mijlocul " + new Date(J.mij).toISOString().slice(0, 10) + " · joi EXPLORARE " + J.expl.length + " · TEST " + J.test.length + " · " + ((Date.now() - t0) / 1000).toFixed(1) + " s");

/* raportul sumelor ca TP.raport (est, se), fără cuantilă; verificat mai jos față de TP.raport */
function rap(cl) { let s = 0, N = 0, k = 0; for (const c of cl) if (c.n > 0) { s += c.s; N += c.n; k++; } if (k < 2) return null; const est = s / N, nb = N / k; let q = 0; for (const c of cl) if (c.n > 0) q += (c.s - est * c.n) ** 2; return { est, se: Math.sqrt(q / ((k - 1) * k * nb * nb)), k }; }
const TC = []; for (let k = 2; k <= 60; k++) TC[k] = TP.cuantilaT(0.9875, k - 1);
const cu = (l, q) => { const s = Float64Array.from(l).sort(), i = q * (s.length - 1), a = Math.floor(i), b = Math.ceil(i); return s[a] + (s[b] - s[a]) * (i - a); };
const f1 = (x) => (x * 100).toFixed(1).replace(".", ",") + "%", f2 = (x) => x.toFixed(2).replace(".", ","), f3 = (x) => x.toFixed(3).replace(".", ",");
const P = TP.PRAGURI, NV = P.ferestre, tc26 = TC[NV], t80 = TP.cuantilaT(0.80, NV - 1), PARTI = [["long", 1], ["short", -1]], PRAGURI_T = [2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 3.0, 3.1, 3.2];

/* ── A. reproducerea placebo-ului înghețat: tragerile în ACEEAȘI ordine ca S.placebo (listă ⇒ joi ⇒ parte) ── */
const pl = JSON.parse(fs.readFileSync(fisPl, "utf8").replace(/^﻿/, ""));
const joi = J.expl.map((t) => ({ t, jum: "expl" })).concat(J.test.map((t) => ({ t, jum: "test" }))).sort((a, b) => a.t - b.t);
const rnd = mulberry32(S.SAMANTA), sumeJoi = { long: [], short: [] };
for (let run = 0; run < R; run++) {
  const rl = [], rs = [];
  joi.forEach(({ t }) => {
    const z = Z.get(t);
    for (const [parte, s] of PARTI) {
      const n = (z.rez[parte] && z.rez[parte].nE) || 0, o = { sE: 0, nE: 0, sM: 0, nM: 0 };
      if (n) { const idx = S.trage(z.monede.length, n, rnd); for (const i of idx) { const x = z.monede[i], q = S.rezultat(x.r, x.fund, x.acoperit, s, P); o.sE += q.rPret - z.piata[parte].m; o.nE++; if (q.rTot != null) { o.sM += q.rTot; o.nM++; } } }
      (parte === "long" ? rl : rs).push(o);
    }
  });
  sumeJoi.long.push(rl); sumeJoi.short.push(rs);
}
const iTest = joi.map((x, i) => (x.jum === "test" ? i : -1)).filter((i) => i >= 0);
let reprodus = true;
for (const [parte] of PARTI) {
  let egale = 0;
  for (let run = 0; run < R; run++) {
    const E = rap(iTest.map((i) => ({ s: sumeJoi[parte][run][i].sE, n: sumeJoi[parte][run][i].nE }))), t = E && E.se > 0 ? E.est / E.se : null, f = pl.tE[parte][run];
    if (t === f || (t != null && f != null && Math.abs(t - f) < 1e-9)) egale++;
  }
  const cl0 = iTest.map((i) => ({ s: sumeJoi[parte][0][i].sE, n: sumeJoi[parte][0][i].nE })), a = rap(cl0), b = TP.raport(cl0);
  const k = TP.PROBA.parti[parte].test.E.k, tc = TP.cuantilaT(0.9875, k - 1), tt = pl.tE[parte].filter((x) => Number.isFinite(x));
  if (egale !== R || !(a.est === b.est && a.se === b.se)) reprodus = false;
  console.log("A " + parte + ": t identic cu placebo-ul înghețat în " + egale + " / " + R + " · rap = TP.raport: " + (a.est === b.est && a.se === b.se) + " · pe proba lui (" + k + " de joi de test): t critic " + f3(tc) + " ⇒ peste " + tt.filter((x) => x > tc).length + " din 1.000");
}
if (!reprodus) { console.log("PICAT: lumea refăcută nu e cea a placebo-ului înghețat - pragul de mai jos n-ar avea temei"); process.exit(1); }

/* ── B. REGULA: aceleași 1.000 de liste, blocuri de 26 de joi de TEST consecutive ── */
console.log("\nB · REGULA (aceleași 1.000 de liste) · t critic al verdictului la 26 de ferestre = t(0,9875; 25) = " + f3(tc26));
const B = {}, BLOC = {};
/* M-ul blocului ca TP.raport: IC 97,5% doar de la 5 ferestre cu funding complet, altfel fără IC (verdictul dă atunci „n-am aflat”) */
const mLoDin = (M) => (M && M.k >= 5 && M.se >= 0 ? M.est - TC[M.k] * M.se : null);
for (const [parte] of PARTI) {
  const cuN = iTest.filter((i) => sumeJoi[parte][0][i].nE > 0), blocuri = cuN.length - NV + 1, toate = [];
  BLOC[parte] = [];
  for (let b = 0; b < blocuri; b++) {
    const W = cuN.slice(b, b + NV), bl = { de: joi[W[0]].t, pana: joi[W[NV - 1]].t, t: [], mLo: [] };
    for (let run = 0; run < R; run++) {
      const E = rap(W.map((i) => ({ s: sumeJoi[parte][run][i].sE, n: sumeJoi[parte][run][i].nE })));
      if (E && E.se > 0) { toate.push(E.est / E.se); bl.t.push(E.est / E.se); bl.mLo.push(mLoDin(rap(W.map((i) => ({ s: sumeJoi[parte][run][i].sM, n: sumeJoi[parte][run][i].nM }))))); }
    }
    BLOC[parte].push(bl);
  }
  const peste = (x) => toate.filter((v) => v > x).length / toate.length, sub = (x) => toate.filter((v) => v < -x).length / toate.length;
  const q = cu(toate, 0.9875), prag = Math.ceil(q * 10) / 10;
  B[parte] = { q, prag, peste, sub, n: toate.length };
  console.log("B " + parte + ": " + cuN.length + " de joi de TEST cu listă ⇒ " + blocuri + " blocuri de 26 · la t " + f3(tc26) + ": „peste 0” fals " + f1(peste(tc26)) + " (" + Math.round(peste(tc26) * 1000) + " din 1.000), „sub 0” fals " + f1(sub(tc26)) + " · nominal 1,25% pe fiecare parte · cuantila 98,75% = " + f3(q) + " ⇒ rotunjit în sus " + f2(prag).replace(/0$/, "") + " ⇒ " + f1(peste(prag)) + " (" + Math.round(peste(prag) * 1000) + " din 1.000)");
  console.log("   peste t: " + PRAGURI_T.map((x) => f1(peste(x)) + " la " + String(x).replace(".", ",")).join(" · "));
}
console.log("prețul pragului de Short: efectul minim pe care îl vede verdictul crește de " + f2((B.short.prag + t80) / (tc26 + t80)) + " ori ((prag + t(0,80; 25)) / (" + f3(tc26) + " + " + f3(t80) + "))");

/* ── B pe blocuri (revizia scepticului I-994, 05.12): media pe blocuri ascunde timpul; „merge” (IC(E) și IC(M) peste 0, verdictul pe bani) se
   numără separat de „ajută, dar pierde” (IC(E) peste 0, IC(M) nu). Blocurile sunt glisante: două vecine au 25 de joi comune (cam 1,5 independente) ── */
const dz = (t) => new Date(t).toISOString().slice(0, 10).split("-").reverse().join(".");
const rataBl = (bl, x, fel) => { let k = 0; for (let i = 0; i < bl.t.length; i++) { if (!(bl.t[i] > x)) continue; const m = bl.mLo[i]; if (fel === "toate" || (fel === "merge" && m != null && m > 0) || (fel === "ajuta" && m != null && m <= 0)) k++; } return k / bl.t.length; };
const PRAGURI_BLOC = [tc26, B.short.prag, 3.5];
for (const [parte] of PARTI) {
  const L = BLOC[parte], q = L.map((bl) => cu(bl.t, 0.9875)), qMax = Math.max(...q), pragBl = Math.ceil(qMax * 10) / 10;
  console.log("\nB pe blocuri · " + parte + " · " + L.length + " blocuri · cuantila 98,75% pe bloc între " + f3(Math.min(...q)) + " și " + f3(qMax) + " ⇒ ca fiecare bloc să stea la cel mult 1,25%: prag " + String(pragBl).replace(".", ","));
  for (const x of PRAGURI_BLOC) {
    const r = (fel) => L.map((bl) => rataBl(bl, x, fel)), tt = r("toate"), mm = r("merge"), aa = r("ajuta"), med = (l) => l.reduce((a, b) => a + b, 0) / l.length;
    console.log("   la t " + f3(x) + ": „merge” sau „ajută” fals în medie " + f1(med(tt)) + " (blocuri peste 1,25%: " + tt.filter((v) => v > 0.0125).length + ", cel mult " + f1(Math.max(...tt)) + ") · doar „merge” " + f1(med(mm)) + " (cel mult " + f1(Math.max(...mm)) + ") · doar „ajută, dar pierde” " + f1(med(aa)) + " (cel mult " + f1(Math.max(...aa)) + ")");
  }
  if (parte === "short") L.forEach((bl, b) => console.log("   bloc " + (b + 1) + " (" + dz(bl.de) + "–" + dz(bl.pana) + "): " + PRAGURI_BLOC.map((x) => "la " + f3(x) + " " + f1(rataBl(bl, x, "toate")) + " (merge " + f1(rataBl(bl, x, "merge")) + ")").join(" · ") + " · cuantila " + f3(q[b])));
}

/* ── prețul în cifre simple (revizia scepticului I-994): SE la 26 de ferestre din IC-ul probei pe Short (k = 40), scalat cu √(40 / 26); câștigul față
   de piață pe tranzacție de la care iese verdictul, efectul minim cu putere 80% și puterea pentru un câștig adevărat egal cu efectul minim de azi
   (aproximare normală: Φ(câștig / SE − prag)) ── */
function erf(x) { const s = x < 0 ? -1 : 1, a = Math.abs(x), t = 1 / (1 + 0.3275911 * a); return s * (1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a)); }
const Phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2)), Es = TP.PROBA.parti.short.test.E, se40 = (Es.hi - Es.lo) / (2 * TP.cuantilaT(0.9875, Es.k - 1)), se26 = se40 * Math.sqrt(Es.k / NV), mde0 = (tc26 + t80) * se26;
console.log("\nprețul în cifre simple (Short, SE la 26 de ferestre ≈ " + f1(se26) + " pe tranzacție, din IC-ul probei pe " + Es.k + " de joi): " + [tc26, B.short.prag, 3.5].map((x) => "la t " + f3(x) + ": verdictul cere un câștig estimat de cel puțin " + f1(x * se26) + ", efectul minim cu putere 80% " + f1((x + t80) * se26) + " (× " + f2((x + t80) / (tc26 + t80)) + "), un câștig adevărat de " + f1(mde0) + " trece cu " + f1(Phi(mde0 / se26 - x))).join(" · "));

/* ── C. verificarea, ca pe viu ── */
console.log("\nC · verificarea ca pe viu (toate cele " + zile.length + " de zile, ferestrele lacome la ≥ 7 zile, primele 26 de la fiecare start; 1.000 de liste noi, mulberry32(20261205))");
const rc = mulberry32(20261205);
for (const [parte, s] of PARTI) {
  const D = zile.filter((t) => Z.get(t).rez[parte].nE > 0), starturi = [];
  for (let i0 = 0; i0 < D.length; i0++) { const W = []; let ult = -Infinity; for (let i = i0; i < D.length && W.length < NV; i++) if (D[i] - ult >= 7 * ZI) { W.push(i); ult = D[i]; } if (W.length === NV) starturi.push(W); }
  const tAll = new Float64Array(R * starturi.length), deTest = new Uint8Array(R * starturi.length); let nT = 0; const ver = { merge: 0, "ajuta-dar-pierde": 0, "nu-ajuta": 0, "n-am-aflat": 0 };
  /* pe trimestrul zilei de start (revizia scepticului): rata „merge” sau „ajută” la 2,385 și la pragul regulii, și doar „merge” la pragul regulii */
  const trim = new Map(), cheieT = (t) => { const d = new Date(t); return d.getUTCFullYear() + "-T" + (Math.floor(d.getUTCMonth() / 3) + 1); };
  for (let run = 0; run < R; run++) {
    const sz = D.map((t) => { const z = Z.get(t), n = z.rez[parte].nE, idx = S.trage(z.monede.length, n, rc), o = { sE: 0, nE: 0, sM: 0, nM: 0 }; for (const i of idx) { const x = z.monede[i], q = S.rezultat(x.r, x.fund, x.acoperit, s, P); o.sE += q.rPret - z.piata[parte].m; o.nE++; if (q.rTot != null) { o.sM += q.rTot; o.nM++; } } return o; });
    for (const W of starturi) {
      const E = rap(W.map((i) => ({ s: sz[i].sE, n: sz[i].nE })));
      if (!E || !(E.se > 0)) continue;
      deTest[nT] = D[W[0]] >= J.mij ? 1 : 0; tAll[nT++] = E.est / E.se;
      const M = rap(W.map((i) => ({ s: sz[i].sM, n: sz[i].nM })));
      const Et = { est: E.est, lo: E.est - TC[E.k] * E.se, hi: E.est + TC[E.k] * E.se }, Mt = M ? (M.k >= 5 ? { est: M.est, lo: M.est - TC[M.k] * M.se, hi: M.est + TC[M.k] * M.se } : { est: M.est, lo: null, hi: null }) : null;
      ver[TP.verdict(Et, Mt, Et)]++;
      const kt = cheieT(D[W[0]]), o = trim.get(kt) || { n: 0, la0: 0, laP: 0, mergeP: 0 }, tv = E.est / E.se, mLo = Mt && Mt.lo != null ? Mt.lo : null, prag = parte === "short" ? B.short.prag : tc26;
      o.n++; if (tv > tc26) o.la0++; if (tv > prag) { o.laP++; if (mLo != null && mLo > 0) o.mergeP++; } trim.set(kt, o);
    }
  }
  const tt = tAll.slice(0, nT), tTest = tt.filter((_, i) => deTest[i]), rata = (l, x) => l.filter((v) => v > x).length / l.length;
  console.log("C " + parte + ": " + starturi.length + " starturi · la t " + f3(tc26) + ": „peste 0” fals " + f1(rata(tt, tc26)) + " (starturi în TEST " + f1(rata(tTest, tc26)) + ") · la pragul regulii " + String(B[parte].prag).replace(".", ",") + ": " + f1(rata(tt, B[parte].prag)) + " (în TEST " + f1(rata(tTest, B[parte].prag)) + ") · cuantila 98,75% " + f3(cu(tt, 0.9875)) + " (în TEST " + f3(cu(tTest, 0.9875)) + ")");
  console.log("   verdictele fără regulă (TP.verdict ca în rezumat): " + Object.entries(ver).map(([k, v]) => k + " " + f1(v / nT)).join(" · "));
  if (parte === "short") console.log("   pe trimestrul startului (la 2,385 · la " + String(B.short.prag).replace(".", ",") + " · doar „merge” la " + String(B.short.prag).replace(".", ",") + "): " + [...trim.entries()].sort().map(([k, o]) => k + " " + f1(o.la0 / o.n) + " · " + f1(o.laP / o.n) + " · " + f1(o.mergeP / o.n)).join(" | "));
}
console.log("\ngata în " + ((Date.now() - t0) / 1000).toFixed(1) + " s");
