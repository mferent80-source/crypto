/* Proba v100.407 (05.12.2026, el: „fa idei”): BARA ÎN CURS NU MAI AJUNGE PE DISC. Trei drumuri cer la Pionex 60M&limit=500 fără endTime
   (tura profilului, tura probabilităților, tura rețelei) și scriau pe disc și bara de 1 h abia începută; când moneda nu mai era cerută,
   bara rămânea înghețată (BTC 25.11 00:00 în data/istoric-1h: volum 18,2 în loc de ~1.000). R1: pe disc doar barele încheiate
   (time + 1 h + 150 s ≤ acum: 90 s cache-ul paginii 60M + 60 s ceasul), o singură funcție pură (scripts/lib/bare-incheiate.mjs) chemată de cele trei scriitoare din colector;
   calculele din memorie rămân pe rândurile întregi. R2: la unirea a două copii ale aceleiași ore câștigă VOLUMUL mai mare (la egalitate
   rămâne cea existentă) - doar în scripts/lib/tura-retea.mjs și în retea/date.mjs; bare1h / simboluriDepozit din colector neschimbate.
     node scripts/proba-v100407.mjs */
import "./lib/text-ro-global.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const citeste = (...p) => fs.readFileSync(path.join(RAD, ...p), "utf8").replace(/\r\n/g, "\n");
let teste = 0, picate = 0, sarite = 0;
/* testul care nu are pe ce rula (copia datelor lipsește) se numără SĂRIT, nu trecut */
class Sarit extends Error {}
const sari = (motiv) => { throw new Sarit(motiv); };
async function test(nume, f) { teste++; await Promise.resolve().then(f).then(() => console.log(`  ok   ${nume}`)).catch((e) => { if (e instanceof Sarit) { sarite++; console.log(`  SARE ${nume}\n       (${e.message})`); return; } picate++; console.log(`  PICA ${nume}\n       ${String(e && e.stack || e).split("\n").slice(0, 5).join(" | ")}`); }); }
console.log("\nV100.407 · bara în curs nu mai ajunge pe disc + la unire câștigă volumul mai mare · proba\n");

/* modulul nou se încarcă în teste, nu la import: fără el fiecare test pică pe rând, cu motivul lui */
const BI = await import(pathToFileURL(path.join(RAD, "scripts", "lib", "bare-incheiate.mjs")).href).catch(() => null);
const TR = await import(pathToFileURL(path.join(RAD, "scripts", "lib", "tura-retea.mjs")).href);
const TP = await import(pathToFileURL(path.join(RAD, "scripts", "lib", "tura-profil.mjs")).href);
const TPR = await import(pathToFileURL(path.join(RAD, "scripts", "lib", "tura-probabilitati.mjs")).href);
const RD = await import(pathToFileURL(path.join(RAD, "retea", "date.mjs")).href);
const GridCalcul = new Function(citeste("public", "lib", "grid-calcul.js") + "; return GridCalcul;")();
const bi = () => { assert.ok(BI, "lipsește scripts/lib/bare-incheiate.mjs"); return BI; };

const ORA = 3600000, MARJA = 150000, T =Date.UTC(2026, 10, 25, 0, 0);   /* BTC 25.11 00:00 (ora din copia datelor LUI) */
/* rândul Pionex de pe disc: { time, open, close, high, low, volume }, cu prețurile și volumul ca șiruri */
const k = (t, vol, c = 59800) => ({ time: t, open: String(c), close: String(c), high: String(c + 10), low: String(c - 10), volume: String(vol) });
const ori = (l) => l.map((r) => Number(r.time));

await test("🔑 B0 forma de pe disc: rândurile din copia datelor LUI (istoric-1h) au cheile Pionex, iar BTC 25.11 00:00 e bara înghețată (volum 18,2)", () => {
  const f = path.join(process.env.PROBA_V100407_DATE || path.join(RAD, "data", "copie-vps-0512"), "istoric-1h", "BTC_USDT_PERP.json");
  if (!fs.existsSync(f)) sari("copia datelor lipsește: " + f);
  const l = JSON.parse(fs.readFileSync(f, "utf8"));
  assert.deepEqual(Object.keys(l[0]).sort(), ["close", "high", "low", "open", "time", "volume"]);
  const b = l.find((r) => r.time === T); assert.ok(b, "bara de 25.11 00:00");
  assert.ok(Number(b.volume) < 20, b.volume);
});

/* ── R1: funcția pură ── */
await test("🔑 R1a doarIncheiate: time + 1 h + 150 s ≤ acum se păstrează, cu 1 ms mai devreme nu; ordinea și rândurile rămân aceleași obiecte; intrarea nu se schimbă", () => {
  const { doarIncheiate, MARJA_CEAS } = bi();
  assert.equal(MARJA_CEAS, MARJA);
  const l = Object.freeze([k(T - 2 * ORA, 1000), k(T - ORA, 1000), k(T, 18.2176)].map(Object.freeze));
  assert.deepEqual(ori(doarIncheiate(l, T + ORA + MARJA)), [T - 2 * ORA, T - ORA, T], "exact la margine: încheiată");
  assert.deepEqual(ori(doarIncheiate(l, T + ORA + MARJA - 1)), [T - 2 * ORA, T - ORA], "cu 1 ms înainte: în curs");
  assert.deepEqual(ori(doarIncheiate(l, T + 30 * 60000)), [T - 2 * ORA, T - ORA]);
  assert.deepEqual(ori(doarIncheiate(l, T + ORA + 30000)), [T - 2 * ORA, T - ORA], "ceasul Pionex: 30 s după oră bara tot nu se scrie");
  assert.equal(doarIncheiate(l, T + 5 * ORA)[0], l[0], "aceleași obiecte, nu copii");
  assert.equal(l.length, 3);
});
await test("🔑 R1b doarIncheiate: rândurile tablou [t, …] la fel; timp lipsă / urât nu se scrie; nimic primit ⇒ []; acum urât ⇒ aruncă (scriitoarea prinde și NU golește fișierul)", () => {
  const { doarIncheiate } = bi();
  assert.deepEqual(doarIncheiate([[T - ORA, "1"], [T, "1"]], T + 30 * 60000), [[T - ORA, "1"]]);
  assert.deepEqual(ori(doarIncheiate([k(T - ORA, 1), { time: "x" }, null, { open: "1" }, { time: "" }, { time: null }, [null, "1"]], T + ORA)), [T - ORA], "null / gol nu e ora 0");
  assert.deepEqual(doarIncheiate(null, T), []); assert.deepEqual(doarIncheiate(undefined, T), []);
  assert.throws(() => doarIncheiate([k(T - ORA, 1)], NaN)); assert.throws(() => doarIncheiate([k(T - ORA, 1)], undefined));
  /* ceasul null NU e ora 0 (Number(null) = 0 ⇒ „nicio bară încheiată” ⇒ fișierul rescris GOL) */
  assert.throws(() => doarIncheiate([k(T - ORA, 1)], null), /ceas nevalid/);
});

/* scriitoarele din colector, rulate din textul lor (cu scrieAtomic / ceasul înlocuite) - folosite de R1h și de R1c / R1d */
const COL = citeste("scripts", "colector.mjs");
function scriitoare() {
  const bare = [...COL.matchAll(/^\s*scrieBare: (\(s, r\) => \{.*\}),\s*$/gm)].map((m) => m[1]);
  const ore = [...COL.matchAll(/^\s*scrieOre: (\(s, r\) => \{.*\}),\s*$/gm)].map((m) => m[1]);
  assert.equal(bare.length, 2, "două scrieBare (profilul, probabilitățile)"); assert.equal(ore.length, 1, "un scrieOre (rețeaua)");
  const ceas = { now: T }, disc = {}, jur = [];
  /* ceasul cererilor (v100.407, revizia 2): același obiect la cerere și la scriere, ca în colector */
  const c1h = BI && BI.ceasCereri ? BI.ceasCereri(() => ceas.now) : { pentru: () => ceas.now, noteaza: () => {}, dinCale: () => {} };
  const fa = (txt) => new Function("scrieAtomic", "fisOre", "reteaFis", "jurnal", "doarIncheiate", "Date", "ceas1h", "\"use strict\"; return (" + txt + ");")(
    (f, v) => { disc[f] = JSON.parse(JSON.stringify(v)); }, (s) => "ist/" + s, (s) => "ore/" + s, (...a) => jur.push(a.join(" ")), BI ? BI.doarIncheiate : (r) => r, { now: () => ceas.now }, c1h);
  return { profil: fa(bare[0]), prob: fa(bare[1]), retea: fa(ore[0]), ceas, c1h, disc, jur, texte: bare.concat(ore) };
}

/* pagina 60M vine din cache-ul paginii (functions/api/market.js, ttlLumanari) și poate fi mai VECHE decât ceasul serverului: luată la
   23:59:50, cu bara de 23:00 încă în curs (volum 997,22), e servită la fel până la 00:01:20. Marja trebuie să acopere cache-ul + ceasul. */
const SRC_MARKET = citeste("functions", "api", "market.js");
const ttl60M = () => {
  const m = SRC_MARKET.match(/^export function ttlLumanari\(interval\)\{(return [^\n]*)\}[ \t]*$/m);
  assert.ok(m, "ttlLumanari nu mai are forma știută în functions/api/market.js");
  const s = new Function("interval", m[1])("60M"); assert.ok(Number.isFinite(s) && s > 0, "ttlLumanari('60M') = " + s); return s;
};
await test("🔑 R1h cache-ul paginii: bara de 23:00 (volum 997,22) luată la 23:59:50 și servită din cache la 00:01:15 NU ajunge pe disc; la 00:02:31 (pagina nouă, bara încheiată) da", () => {
  const { doarIncheiate } = bi(), w = scriitoare(), ttl = ttl60M();
  const BARA = T - ORA, LUAT = T - 10000, inCurs = k(BARA, 997.22), incheiata = k(BARA, 1004.5);
  const cache = (acum) => (acum < LUAT + ttl * 1000 ? [k(BARA - ORA, 1000), inCurs] : [k(BARA - ORA, 1000), incheiata, k(T, 3)]);
  assert.equal(LUAT + ttl * 1000 > T + 75000, true, "la 00:01:15 pagina vine încă din cache (ttl " + ttl + " s)");
  w.ceas.now = T + 75000; w.profil("BTC_USDT_PERP", cache(w.ceas.now));
  assert.deepEqual(ori(w.disc["ist/BTC_USDT_PERP"]), [BARA - ORA], "00:01:15: bara de 23:00 din cache e în curs ⇒ nu pe disc");
  assert.deepEqual(ori(doarIncheiate([inCurs], T + 75000)), []);
  w.ceas.now = T + 151000; w.profil("BTC_USDT_PERP", cache(w.ceas.now));
  const disc = w.disc["ist/BTC_USDT_PERP"]; assert.deepEqual(ori(disc), [BARA - ORA, BARA], "00:02:31: bara de 23:00 încheiată pe disc");
  assert.equal(disc[1].volume, "1004.5", "cu volumul întreg, nu cel din cache");
  assert.deepEqual(ori(doarIncheiate([inCurs], T + 151000)), [BARA]);
});
await test("🔑 R1i MARJA_CEAS ≥ ttlLumanari('60M') × 1000 + 60 s (cache-ul paginii + ceasul Pionex), citit din functions/api/market.js: nu poate scădea tăcut", () => {
  const { MARJA_CEAS } = bi(), ttl = ttl60M();
  assert.ok(MARJA_CEAS >= ttl * 1000 + 60000, "MARJA_CEAS " + MARJA_CEAS + " < " + (ttl * 1000 + 60000) + " (ttl 60M " + ttl + " s + 60 s)");
});

/* ── R1: cele trei scriitoare din colector, rulate din textul lor (cu scrieAtomic / ceasul înlocuite) ── */
/* revizia 2: marja se socotește față de CEREREA paginii celei noi, nu față de scriere - paginarea înapoi (aduInapoi: până la 20 de pagini,
   1,6 s pauză + cererea) poate ține peste 60 s, iar pagina cea nouă, din cache, are bara în curs */
await test("🔑 R1j ceasCereri: dinCale notează prima cerere a paginii celei noi (60M fără endTime) pe simbol; endTime / alt interval / alt tip nu; pentru(s) dă ora ei și o uită; fără cerere ⇒ acum", () => {
  const { ceasCereri } = bi(); assert.equal(typeof ceasCereri, "function", "lipsește ceasCereri");
  const c = { now: T }, z = ceasCereri(() => c.now);
  z.dinCale("/api/market?type=pionex_klines&symbol=BTC_USDT_PERP&interval=60M&limit=500");
  c.now = T + 5000; z.dinCale("/api/market?type=pionex_klines&symbol=BTC_USDT_PERP&interval=60M&limit=500");
  z.dinCale("/api/market?type=pionex_klines&symbol=ETH_USDT_PERP&interval=60M&limit=500&endTime=" + T);
  z.dinCale("/api/market?type=pionex_klines&symbol=SOL_USDT_PERP&interval=5M&limit=500");
  z.dinCale("/api/istoric-bot?action=plan&bot=1");
  z.dinCale("/api/market?type=pionex_klines&symbol=1000PEPE%5FUSDT_PERP&interval=60M&limit=500");
  c.now = T + 90000;
  assert.equal(z.pentru("BTC_USDT_PERP"), T, "prima cerere a paginii noi, nu a doua");
  assert.equal(z.pentru("BTC_USDT_PERP"), T + 90000, "uitată după scriere ⇒ acum");
  assert.equal(z.pentru("ETH_USDT_PERP"), T + 90000, "doar endTime ⇒ nicio notare");
  assert.equal(z.pentru("SOL_USDT_PERP"), T + 90000, "5M ⇒ nicio notare");
  assert.equal(z.pentru("1000PEPE_USDT_PERP"), T + 5000, "simbolul decodat");
  z.noteaza("XRP_USDT_PERP"); c.now = T + 200000; assert.equal(z.pentru("XRP_USDT_PERP"), T + 90000);
});
await test("🔑 R1k paginarea lungă (tura rețelei, 20 de pagini × 2,2 s): pagina cea nouă din cache la 00:01:19 cu bara de 23:00 în curs ⇒ scrisă la 00:02:3x tot NU ajunge pe disc; tura de după, cu pagina nouă, o scrie întreagă", async () => {
  bi(); const w = scriitoare(), BARA = T - ORA, inCurs = k(BARA, 997.22), incheiata = k(BARA, 1004.5);
  let paginiVechi = 0;
  const cere = (pornit) => async (s, end) => {
    if (!end) w.c1h.noteaza(s); w.ceas.now += 2200;
    if (!end) return { data: { klines: pornit ? [k(BARA - ORA, 1000), incheiata] : [k(BARA - ORA, 1000), inCurs] } };
    if (paginiVechi++ >= 19) return { data: { klines: [] } };
    return { data: { klines: [k(Number(end) - 2 * ORA, 900), k(Number(end) - ORA + 1, 900)] } };
  };
  const d = (pornit) => ({ acum: w.ceas.now, stare: {}, forta: true, eNoapte: () => true, ziRo: () => "2026-11-25", simboluri: [], pauza: async () => { w.ceas.now += 1600; },
    cereKlines: cere(pornit), citesteOre: () => w.disc["ore/BTC_USDT_PERP"] || [], scrieOre: w.retea, boti: async () => [], scrieBoti: () => {},
    porneste: async () => ({ cod: 1, minute: 0 }), citesteModele: () => null, trimite: async () => ({}), jurnal: () => {}, scrieStare: () => {} });
  w.ceas.now = T + 79000; await TR.turaRetea(d(false));
  assert.ok(w.ceas.now - (T + 79000) > 60000, "paginarea a ținut peste 60 s (" + (w.ceas.now - T - 79000) + " ms)");
  assert.ok(w.ceas.now >= T + ORA - ORA + 150000, "scrierea vine după 00:02:30 (ceasul la scriere ar fi lăsat bara să treacă)");
  assert.ok(!ori(w.disc["ore/BTC_USDT_PERP"] || []).includes(BARA), "bara de 23:00 din cache (în curs) NU e pe disc");
  paginiVechi = 0; w.ceas.now = T + 10 * 60000; await TR.turaRetea(d(true));
  const b = (w.disc["ore/BTC_USDT_PERP"] || []).find((r) => Number(r.time) === BARA); assert.ok(b, "tura de după o scrie"); assert.equal(b.volume, "1004.5");
});
await test("🔑 R1c colectorul: importul din ./lib/bare-incheiate.mjs; toate trei scriitoarele cheamă doarIncheiate(r, ceas1h.pentru(s)); cererile turelor notează pagina cea nouă în același ceas", () => {
  bi();
  assert.match(COL, /^import \{ doarIncheiate, ceasCereri \} from "\.\/lib\/bare-incheiate\.mjs";/m);
  const w = scriitoare(); w.texte.forEach((t) => assert.ok(t.includes("doarIncheiate(r, ceas1h.pentru(s))"), t));
  const corp = (nume) => { const i = COL.indexOf("async function " + nume + "("); assert.ok(i >= 0, nume); return COL.slice(i, COL.indexOf("\n}\n", i)); };
  for (const n of ["turaProfil", "turaProbabilitati"]) { const c = corp(n); assert.match(c, /const ceas1h = ceasCereri\(\);/, n); assert.match(c, /cere: \(c\) => \{ ceas1h\.dinCale\(c\); return cere\(c\); \}/, n); assert.ok(!/[ ,{]cere, /.test(c), n + ": cere nefiltrat rămas"); }
  const cr = corp("turaReteaColector"); assert.match(cr, /const ceas1h = ceasCereri\(\);/); assert.match(cr, /cereKlines: \(s, end\) => \{ if \(!end\) ceas1h\.noteaza\(s\); return cere\(/);
  const l = [k(T - 2 * ORA, 1000), k(T - ORA, 1000), k(T, 18.2176)];
  w.ceas.now = T + 30 * 60000;
  w.profil("BTC_USDT_PERP", l); w.prob("ETH_USDT_PERP", l); w.retea("BTC_USDT_PERP", l);
  assert.deepEqual(ori(w.disc["ist/BTC_USDT_PERP"]), [T - 2 * ORA, T - ORA], "profilul");
  assert.deepEqual(ori(w.disc["ist/ETH_USDT_PERP"]), [T - 2 * ORA, T - ORA], "probabilitățile");
  assert.deepEqual(ori(w.disc["ore/BTC_USDT_PERP"]), [T - 2 * ORA, T - ORA], "rețeaua");
  assert.equal(l.length, 3, "rândurile primite nu se schimbă (calculele din memorie le au întregi)");
});
await test("🔑 R1d scriitoarea cu ceasul urât: prinde, scrie în jurnal, fișierul nu se atinge", () => {
  bi(); const w = scriitoare(); w.ceas.now = NaN;
  w.profil("BTC_USDT_PERP", [k(T - ORA, 1)]); w.retea("BTC_USDT_PERP", [k(T - ORA, 1)]);
  assert.deepEqual(Object.keys(w.disc), []); assert.equal(w.jur.length, 2, w.jur.join(" | "));
  assert.match(w.jur[0], /^bare 1h nescrise BTC_USDT_PERP /); assert.match(w.jur[1], /^retea: ore nescrise BTC_USDT_PERP /);
});

/* ── R1: cele trei ture întregi, de două ori (bara în curs la prima, încheiată la a doua) ── */
const pagina = (acum) => [k(T - 3 * ORA, 1000), k(T - 2 * ORA, 1000), k(T - ORA, 1000)].concat(acum < T + ORA ? [k(T, 18.2176)] : [k(T, 1321.0283, 59801), k(T + ORA, 5)]);
await test("🔑 R1e tura profilului: prima tură (00:30) - pe disc fără bara de 00:00, profilul și KV-ul cu ea; a doua (01:03) - bara de 00:00 încheiată pe disc, cea de 01:00 nu", async () => {
  const w = scriitoare(), vazut = [], kv = [];
  const d = (acum) => ({ GridCalcul, ProfilMoneda: { calculeaza: (b) => { vazut.push(b.map((x) => x.t)); return null; } }, acum, cere: async () => ({ data: { klines: pagina(acum) } }),
    trimite: async () => ({}), jurnal: () => {}, profile: new Map(), stare: {}, pauza: async () => {}, simboluri: async () => [{ simbol: "BTC_USDT_PERP", moneda: "BTC" }],
    trades: async () => [], citesteBare: () => w.disc["ist/BTC_USDT_PERP"] || [], scrieBare: w.profil, trimiteOre: async (s, r) => { kv.push(ori(r)); }, scrieStare: () => {} });
  w.ceas.now = T + 30 * 60000; await TP.turaProfil(d(w.ceas.now));
  assert.deepEqual(ori(w.disc["ist/BTC_USDT_PERP"]), [T - 3 * ORA, T - 2 * ORA, T - ORA]);
  assert.deepEqual(kv[0], [T - 3 * ORA, T - 2 * ORA, T - ORA, T], "KV primește rândurile întregi, ca înainte");
  assert.deepEqual(vazut[0], [T - 3 * ORA, T - 2 * ORA, T - ORA], "ProfilMoneda pe GridCalcul.bare(rândurile întregi), neschimbat");
  w.ceas.now = T + ORA + 3 * 60000; await TP.turaProfil(d(w.ceas.now));
  const disc = w.disc["ist/BTC_USDT_PERP"]; assert.deepEqual(ori(disc), [T - 3 * ORA, T - 2 * ORA, T - ORA, T]);
  assert.equal(disc[3].volume, "1321.0283", "bara de 00:00 încheiată");
});
await test("🔑 R1f tura probabilităților: aceeași regulă pe disc; Probabilitati.pentruBot primește GridCalcul.bare(rândurile întregi), neschimbat", async () => {
  const w = scriitoare(), vazut = [];
  const d = (acum) => ({ acum, boti: [{ id: "1" }], simbolDe: () => "BTC_USDT_PERP", planDe: async () => null, cere: async () => ({ data: { klines: pagina(acum) } }), trimite: async () => ({}),
    GridCalcul, Probabilitati: { pentruBot: (b) => { vazut.push(b.map((x) => x.t)); return null; }, calibreaza: () => ({}), intrari: () => [], judeca: () => null },
    stare: {}, jurnal: () => {}, pauza: async () => {}, scrieStare: () => {}, citesteBare: () => w.disc["ist/BTC_USDT_PERP"] || [], scrieBare: w.prob });
  w.ceas.now = T + 30 * 60000; await TPR.turaProbabilitati(d(w.ceas.now));
  assert.deepEqual(ori(w.disc["ist/BTC_USDT_PERP"]), [T - 3 * ORA, T - 2 * ORA, T - ORA]);
  assert.deepEqual(vazut[0], [T - 3 * ORA, T - 2 * ORA, T - ORA]);
  w.ceas.now = T + ORA + 3 * 60000; await TPR.turaProbabilitati(d(w.ceas.now));
  assert.deepEqual(ori(w.disc["ist/BTC_USDT_PERP"]), [T - 3 * ORA, T - 2 * ORA, T - ORA, T]);
  assert.equal(w.disc["ist/BTC_USDT_PERP"][3].volume, "1321.0283");
  assert.deepEqual(vazut[1], [T - 3 * ORA, T - 2 * ORA, T - ORA, T], "în memorie: bara de 01:00 (în curs) scoasă de GridCalcul.bare, ca înainte");
});
await test("🔑 R1g tura rețelei: prima tură fără bara în curs în data/retea/ore; a doua o scrie încheiată, chiar dacă istoric-1h mai ține copia înghețată (volum 18,2)", async () => {
  const w = scriitoare(), st = {}, ist = [k(T - ORA, 1000), k(T, 18.2176)];
  const d = (acum) => ({ acum, stare: st, forta: true, eNoapte: () => true, ziRo: () => "2026-11-25", simboluri: [], pauza: async () => {},
    cereKlines: async (s, end) => ({ data: { klines: end ? [] : pagina(acum) } }), citesteOre: () => (w.disc["ore/BTC_USDT_PERP"] || []).concat(ist),
    scrieOre: w.retea, boti: async () => [], scrieBoti: () => {}, porneste: async () => ({ cod: 1, minute: 0 }), citesteModele: () => null, trimite: async () => ({}), jurnal: () => {}, scrieStare: () => {} });
  w.ceas.now = T + 30 * 60000; await TR.turaRetea(d(w.ceas.now));
  assert.deepEqual(ori(w.disc["ore/BTC_USDT_PERP"]), [T - 3 * ORA, T - 2 * ORA, T - ORA]);
  w.ceas.now = T + ORA + 3 * 60000; await TR.turaRetea(d(w.ceas.now));
  const disc = w.disc["ore/BTC_USDT_PERP"]; assert.deepEqual(ori(disc), [T - 3 * ORA, T - 2 * ORA, T - ORA, T]);
  assert.equal(disc[3].volume, "1321.0283", "cea încheiată, nu cea înghețată din istoric-1h");
});

/* ── R2: la unire câștigă volumul mai mare ── */
const inchisa = k(T, 1000, 59801), inghetata = k(T, 18.2176, 59763.7);
await test("🔑 R2a uneste (tura-retea): ore are bara închisă (1.000), istoric-1h cea înghețată (18,2) ⇒ cea închisă, în orice ordine; volum egal ⇒ rămâne cea existentă (prima)", () => {
  const acum = T + 10 * ORA;
  assert.equal(TR.uneste([inchisa, inghetata], acum)[0], inchisa, "istoric-1h după ore (ordinea din citesteOre)");
  assert.equal(TR.uneste([inghetata, inchisa], acum)[0], inchisa, "invers");
  const a = k(T, 500, 1), b = k(T, 500, 2); assert.equal(TR.uneste([a, b], acum)[0], a, "egal ⇒ existenta");
  assert.equal(TR.uneste([a, b, k(T + ORA, 1)], acum).length, 2);
});
await test("🔑 R2b aduInapoi (tura-retea): pagina Pionex cu bara închisă bate copia înghețată de pe disc; copia de pe disc mai plină rămâne; egal ⇒ cea de pe disc", async () => {
  const d = (pag) => ({ acum: T + 10 * ORA, pauza: async () => {}, cereKlines: async (s, end) => ({ data: { klines: end ? [] : pag } }) });
  let r = await TR.aduInapoi("BTC_USDT_PERP", [inghetata], d([inchisa]), { pagini: 5 }); assert.equal(r.randuri[0], inchisa);
  r = await TR.aduInapoi("BTC_USDT_PERP", [inchisa], d([inghetata]), { pagini: 5 }); assert.equal(r.randuri[0], inchisa);
  const a = k(T, 500, 1), b = k(T, 500, 2); r = await TR.aduInapoi("BTC_USDT_PERP", [a], d([b]), { pagini: 5 }); assert.equal(r.randuri[0], a, "egal ⇒ cea de pe disc");
});
await test("🔑 R2c retea/date.mjs citesteBare: ore închisă + istoric-1h înghețată ⇒ cea închisă; invers la fel; volum egal ⇒ cea din ore (citită întâi)", () => {
  const rad = fs.mkdtempSync(path.join(os.tmpdir(), "proba-v100407-"));
  try {
    const scrie = (dir, s, l) => { fs.mkdirSync(path.join(rad, "data", ...dir), { recursive: true }); fs.writeFileSync(path.join(rad, "data", ...dir, s + ".json"), JSON.stringify(l)); };
    const G = { bare: (l) => l };
    scrie(["retea", "ore"], "A", [inchisa]); scrie(["istoric-1h"], "A", [inghetata]);
    scrie(["retea", "ore"], "B", [inghetata]); scrie(["istoric-1h"], "B", [inchisa]);
    scrie(["retea", "ore"], "C", [k(T, 500, 1)]); scrie(["istoric-1h"], "C", [k(T, 500, 2)]);
    assert.equal(RD.citesteBare(rad, "A", G)[0].volume, "1000"); assert.equal(RD.citesteBare(rad, "B", G)[0].volume, "1000");
    assert.equal(RD.citesteBare(rad, "C", G)[0].close, "1", "egal ⇒ cea din ore");
    assert.equal(RD.citesteBare(rad, "A", G).length, 1);
  } finally { fs.rmSync(rad, { recursive: true, force: true }); }
});
await test("🔑 R2d bare-incheiate.maiPlina: volumul mai mare câștigă; egal / volum lipsă la cea nouă ⇒ existenta; existenta fără volum ⇒ cea nouă cu volum", () => {
  const { maiPlina } = bi();
  assert.equal(maiPlina(inghetata, inchisa), inchisa); assert.equal(maiPlina(inchisa, inghetata), inchisa);
  const a = k(T, 5, 1), b = k(T, 5, 2); assert.equal(maiPlina(a, b), a);
  const fara = { time: T, close: "3" }; assert.equal(maiPlina(a, fara), a); assert.equal(maiPlina(fara, a), a); assert.equal(maiPlina(fara, { time: T }), fara);
  assert.equal(maiPlina(undefined, a), a, "nimic existent ⇒ cea nouă");
});

/* ── paza: ce nu se atinge ── */
await test("🔑 P1 bare1h și simboluriDepozit din colector NESCHIMBATE față de 51be17c2 (porn2 și amprentele v100.405); R2 nu e în bare1h", () => {
  const vechi = execFileSync("git", ["show", "51be17c2:scripts/colector.mjs"], { cwd: RAD, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).replace(/\r\n/g, "\n");
  for (const nume of ["bare1h", "simboluriDepozit"]) {
    const re = new RegExp("^\\s*" + nume + ": .*$", "gm"), a = vechi.match(re), b = COL.match(re);
    assert.ok(a && a.length === 1, nume + " în 51be17c2"); assert.deepEqual(b, a, nume + " schimbat");
  }
  assert.ok(!/^\s*bare1h: .*maiPlina/m.test(COL));
});

/* ── paza probei: fără copia datelor (data/ e în .gitignore) B0 e SĂRIT, nu trecut; ieșirea ≠ 0 doar la picare ── */
if (!process.env.PROBA_V100407_COPIL) await test("🔑 S1 fără copia datelor: B0 se numără „sărit” („N/M trecute · 1 sărite”, N = M − 1), nu „ok”; ieșirea rămâne 0", () => {
  const lipsa = path.join(os.tmpdir(), "proba-v100407-fara-date-" + process.pid + "-" + Date.now());
  assert.ok(!fs.existsSync(lipsa));
  let iesire = 0, out;
  try { out = execFileSync(process.execPath, [fileURLToPath(import.meta.url)], { cwd: RAD, encoding: "utf8", maxBuffer: 16 * 1024 * 1024, env: { ...process.env, PROBA_V100407_DATE: lipsa, PROBA_V100407_COPIL: "1" } }); }
  catch (e) { iesire = e.status; out = String(e.stdout || "") + String(e.stderr || ""); }
  const scurt = out.split("\n").filter((r) => /^  (PICA|SARE|ok   🔑 B0)|trecute/.test(r)).join(" | ");
  assert.equal(iesire, 0, "ieșirea copilului: " + scurt);
  assert.match(out, /^  SARE 🔑 B0 /m, scurt); assert.doesNotMatch(out, /^  ok   🔑 B0 /m, scurt); assert.doesNotMatch(out, /^  PICA /m, scurt);
  const m = out.match(/^(\d+)\/(\d+) trecute · (\d+) sărite$/m); assert.ok(m, "rândul de la sfârșit: " + scurt);
  assert.equal(Number(m[3]), 1, scurt); assert.equal(Number(m[1]), Number(m[2]) - 1, scurt);
});

console.log(`\n${teste - picate - sarite}/${teste} trecute · ${sarite} sărite`);
if (picate) process.exit(1);
