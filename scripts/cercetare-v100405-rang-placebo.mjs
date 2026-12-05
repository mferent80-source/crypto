/* v100.405 (I-995, 05.12.2026; el: „5 fa”): calibrarea registrului „toată lista”, ÎNAINTE de orice dată pe viu.
   Întrebarea: o listă aleasă la întâmplare (nicio legătură cu scorul), judecată cu regula scrisă pentru „toată lista” (rangul monedei în coșul
   zilei: top 100 după volum, fără stabile / metale / acțiuni, rangul fără moneda însăși, costul scăzut doar din monedă, Short inversat; pe zi media
   rangurilor − 0,5; registrul real de 26 de ferestre, t ≥ 2) - cât de des iese „mai bine” sau „mai slab”? Cât promite eticheta: ~2,8% pe o parte
   (t cu 25 de grade, 2,0). Alături, aceeași listă judecată ca porn2 (față de MEDIANA coșului): deplasarea medie pe notare (nota pentru porn2).
   Datele: bare de 4 h din data/studiu-tp-cache/pionex-4h (332 de perechi, scrise o dată pentru proba trend, 18.11.2024–02.12.2026). Intrarea:
   închiderea barei de 04:00Z (08:00Z, cea mai apropiată de 07:00Z la bare de 4 h), ieșirea la +7 zile; volumul coșului = suma close·volum pe
   cele 6 bare închise înainte de intrare. Aleatorul: mulberry32, sămânța scrisă mai jos.
     node scripts/cercetare-v100405-rang-placebo.mjs [rulări=10000] [sămânța=405] */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { registruFerestre, REG_VERDICT } from "./lib/verdict-ferestre.mjs";
import { EXCLUSE } from "./lib/tura-caderi.mjs";

const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(RAD, "data", "studiu-tp-cache", "pionex-4h");
const RULARI = Number(process.argv[2]) || 10000, SAMANTA = Number(process.argv[3]) || 405;
const ZI = 86400000, H4 = 4 * 3600000, COST = 0.001, TOP = 100, NMIN = 50, LISTA = 5;
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const ctx = { console }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(RAD, "public", "lib", "grid-calcul.js"), "utf8") + ";this.G=GridCalcul;", ctx);
const G = ctx.G;
/* barele: sym ⇒ Map(t ⇒ [c, vUSDT]) */
const B = new Map(); let scoase = [];
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith(".json"))) {
  const j = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")), sym = j.sym, baza = sym.replace(/_USDT_PERP$/, "");
  if (!G.eCrypto(sym) || EXCLUSE.has(baza + "USDT")) { scoase.push(baza); continue; }
  const m = new Map(); for (const b of j.bare || []) if (b && b[4] > 0) m.set(b[0], [b[4], b[4] * (b[5] || 0)]); B.set(sym, m);
}
const t0Min = Math.min(...[...B.values()].map((m) => Math.min(...m.keys()))), t1Max = Math.max(...[...B.values()].map((m) => Math.max(...m.keys())));
/* zilele: intrarea = bara deschisă la 04:00Z (închisă la 08:00Z); ieșirea = aceeași bară, +7 zile */
const zile = [];
for (let z = Math.ceil(t0Min / ZI) * ZI + ZI; z + 7 * ZI + 4 * 3600000 <= t1Max; z += ZI) {
  const ti = z + 4 * 3600000, te = ti + 7 * ZI, cos = [];
  for (const [s, m] of B) {
    let v = 0, ok = true; for (let k = 1; k <= 6; k++) { const b = m.get(ti - k * H4); if (!b) { ok = false; break; } v += b[1]; }
    const a = m.get(ti), e = m.get(te);
    if (ok && a && v > 0) cos.push({ s, v, r: e ? e[0] / a[0] - 1 : null });
  }
  cos.sort((x, y) => y.v - x.v);
  const top = cos.slice(0, TOP).filter((x) => x.r != null);
  if (top.length >= NMIN) zile.push({ t: ti, r: top.map((x) => x.r) });
}
const rang = (ri, rCos, sg) => { const v = sg * ri - COST; let sub = 0, eg = 0, n = 0; for (const x of rCos) { n++; const w = sg * x; if (w < v) sub++; else if (w === v) eg++; } return n ? (sub + eg / 2) / n : null; };
const mediana = (a) => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };

/* o listă la întâmplare pe o zi: 5 monede distincte din coș; rangul fiecăreia printre CELELALTE */
function ziua(z, rnd, dirs) {
  const n = z.r.length, idx = new Set(); while (idx.size < Math.min(LISTA, n)) idx.add(Math.floor(rnd() * n));
  let sr = 0, sm = 0, k = 0, i0 = 0; const med = mediana(z.r);
  for (const i of idx) { const sg = dirs[i0++ % dirs.length] === "short" ? -1 : 1, alte = z.r.filter((_, j) => j !== i); sr += rang(z.r[i], alte, sg); sm += sg * (z.r[i] - med) - COST; k++; }
  return { eRang: sr / k - 0.5, eMed: sm / k };
}
const SCENARII = { long: ["long"], short: ["short"], amestec: ["long", "short", "long", "short", "neutru"] };
const L = 7 * ZI, rez = {};
for (const [nume, dirs] of Object.entries(SCENARII)) {
  const rnd = mulberry32(SAMANTA + nume.length), c = { rang: { bine: 0, slab: 0 }, med: { bine: 0, slab: 0 } }; let sEMed = 0, nEMed = 0, rul = 0;
  const maxStart = zile.length - 25 * 7; if (maxStart <= 0) throw new Error("prea puține zile: " + zile.length);
  for (let q = 0; q < RULARI; q++) {
    const s0 = Math.floor(rnd() * maxStart), zr = [], zm = [];
    for (let w = 0; w < 26; w++) { const z = zile[s0 + w * 7]; if (!z) break; const o = ziua(z, rnd, dirs); zr.push({ t: z.t, e: o.eRang }); zm.push({ t: z.t, e: o.eMed }); sEMed += o.eMed; nEMed++; }
    if (zr.length < 26) continue; rul++;
    const vr = registruFerestre(null, zr, L).reg.verdict, vm2 = registruFerestre(null, zm, L).reg.verdict;
    if (vr && vr.v === "mai bine") c.rang.bine++; if (vr && vr.v === "mai slab") c.rang.slab++;
    if (vm2 && vm2.v === "mai bine") c.med.bine++; if (vm2 && vm2.v === "mai slab") c.med.slab++;
  }
  const p = (x) => Math.round((1000 * x) / rul) / 10;
  rez[nume] = { rulari: rul, rang: { maiBinePct: p(c.rang.bine), maiSlabPct: p(c.rang.slab) }, mediana: { maiBinePct: p(c.med.bine), maiSlabPct: p(c.med.slab) }, deplasareMedianaPp: Math.round((1000 * sEMed) / nEMed) / 10 };
}
/* puterea (statistical-power): o listă care alege monede din treimea de SUS a coșului (după randamentul în direcția ei) în proporția p, restul la
   întâmplare - la ce rang mediu ajunge și cât de des dă „mai bine” la 26 de ferestre. Cât de bună trebuie să fie o listă ca să se vadă. */
const putere = [];
for (const p of [0.1, 0.2, 0.3, 0.5]) {
  const rnd = mulberry32(SAMANTA * 7 + Math.round(p * 100)); let bine = 0, rul = 0, sR = 0, nR = 0;
  for (let q = 0; q < 2000; q++) {
    const s0 = Math.floor(rnd() * (zile.length - 25 * 7)), zr = [];
    for (let w = 0; w < 26; w++) {
      const z = zile[s0 + w * 7]; if (!z) break;
      const ord = z.r.map((r, i) => [r, i]).sort((a, b) => b[0] - a[0]), sus = ord.slice(0, Math.floor(ord.length / 3)).map((x) => x[1]);
      let s = 0; const ales = new Set();
      while (ales.size < LISTA) ales.add(rnd() < p ? sus[Math.floor(rnd() * sus.length)] : Math.floor(rnd() * z.r.length));
      for (const i of ales) s += rang(z.r[i], z.r.filter((_, j) => j !== i), 1);
      zr.push({ t: z.t, e: s / ales.size - 0.5 }); sR += s / ales.size; nR++;
    }
    if (zr.length < 26) continue; rul++;
    const v = registruFerestre(null, zr, L).reg.verdict; if (v && v.v === "mai bine") bine++;
  }
  putere.push({ dinTreimeaDeSus: p, rangMediu: Math.round((1000 * sR) / nR) / 1000, maiBinePct: Math.round((1000 * bine) / rul) / 10 });
}
const iesire = { scris: new Date().toISOString(), rulari: RULARI, samanta: SAMANTA, regula: { top: TOP, nMin: NMIN, lista: LISTA, cost: COST, ferestre: REG_VERDICT.ferestre, pragT: REG_VERDICT.pragT, intrare: "bara de 4 h deschisă la 04:00Z", orizont: "7 zile" },
  date: { perechi: B.size, scoaseNeCrypto: scoase, zile: zile.length, prima: new Date(zile[0].t).toISOString().slice(0, 10), ultima: new Date(zile[zile.length - 1].t).toISOString().slice(0, 10), cosMediu: Math.round(zile.reduce((q, z) => q + z.r.length, 0) / zile.length) },
  nominalPeParte: "≈2,8% (t cu 25 de grade, pragul 2)", rezultat: rez, putere };
console.log(JSON.stringify(iesire, null, 1));
