/* Proba v100.406 / colector v101.222 (05.12.2026, el: „fa idei” după raportul v100.405): ACORDUL SURSELOR. porn2 (barele din data/retea/ore +
   data/istoric-1h) și „toată lista” (barele din data/pionex-1h) judecă aceeași notare la aceleași ore; randamentul brut al monedei trebuie să iasă
   la fel. Un dezacord (> 0,1 pp, pe aceeași bară) = o cale de date stricată, văzută în 7 zile în loc de ~6 luni. Nu schimbă niciun registru.
   Regula și calibrarea (657 din 658 de perechi identice pe datele LUI; singura diferență = o bară salvată neîncheiată în calea porn2):
   docs/cercetare/2026-12-05-toata-lista.md, § 8.
     node scripts/proba-v100406.mjs */
import "./lib/text-ro-global.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import * as AS from "./lib/acord-surse.mjs";
import * as TS from "./lib/tura-sugestii.mjs";

const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const citeste = (...p) => fs.readFileSync(path.join(RAD, ...p), "utf8").replace(/\r\n/g, "\n");
let teste = 0, picate = 0;
async function test(nume, f) { teste++; await Promise.resolve().then(f).then(() => console.log(`  ok   ${nume}`)).catch((e) => { picate++; console.log(`  PICA ${nume}\n       ${String(e && e.stack || e).split("\n").slice(0, 5).join(" | ")}`); }); }
console.log("\nV100.406 · acordul surselor (pionex-1h față de barele lui porn2) · proba\n");

const ZI = 86400000, ORA = 3600000, ZI0 = "2026-12-10", T0 = Date.parse(ZI0 + "T06:00:00Z"), T1 = T0 + 7 * ZI, GATA = T1 + ORA;
const fis = (notari, o = {}) => Object.assign({ zi: ZI0, la: T0 - 10 * 60000, sursa: "pionex", simboluri: [], notari }, o);
const b = (c0, c1, o = {}) => [{ t: T0 + (o.d0 || 0), c: c0 }, { t: T1 + (o.d1 || 0), c: c1 }];
/* sursa A și B: aceleași bare, cu excepțiile date */
const lumea = (A, B, o = {}) => ({ bareA: (s) => A[s] || [], bareB: (s) => B[s] || [], acum: o.acum || GATA + ORA, porn2: o.porn2 === undefined ? null : o.porn2 });

await test("🔑 A1 modulul: aceeași bară în ambele surse ⇒ „la fel”; diferență > 0,1 pp ⇒ dezacord, cu monedele; fără bare / altă bară = nemăsurabile, nu dezacord", () => {
  assert.deepEqual([AS.ACORD.tau, AS.ACORD.fereastraZile], [0.001, 10]);
  const N = ["A", "B", "C", "D", "E"].map((x) => ({ simbol: x + "_USDT_PERP", dir: "long" }));
  const A = { A_USDT_PERP: b(100, 110), B_USDT_PERP: b(1, 1.79181), C_USDT_PERP: b(10, 9), D_USDT_PERP: b(5, 6), E_USDT_PERP: [] };
  const B = { A_USDT_PERP: b(100, 110), B_USDT_PERP: b(1, 1.83277), C_USDT_PERP: b(10, 9), D_USDT_PERP: b(5, 6, { d1: ORA }), E_USDT_PERP: b(1, 2) };
  const r = AS.acordSurse([fis(N)], lumea(A, B));
  assert.deepEqual([r.n, r.laFel, r.diferite, r.faraBare, r.altaBara, r.zile], [2 + 1, 2, 1, 1, 1, 1], JSON.stringify(r));
  assert.equal(r.rau.length, 1); assert.deepEqual([r.rau[0].zi, r.rau[0].s], [ZI0, "B_USDT_PERP"]);
  assert.ok(Math.abs(r.rau[0].a - 0.79181) < 1e-9 && Math.abs(r.rau[0].b - 0.83277) < 1e-9, JSON.stringify(r.rau[0]));
  assert.equal(r.text, "Acordul surselor (zilele judecate în ultimele 10 zile): 2 din 3 notări cu același randament la 7 zile din pionex-1h și din barele lui porn2 (±0,1 pp) · 1 notare fără bare într-una din surse · 1 cu altă bară aleasă · 1 diferă: B 10.12 (+79,2% față de +83,3%)");
});
await test("🔑 A2 pragul: 0,09 pp ⇒ la fel, 0,11 pp ⇒ dezacord; semnul nu contează (randamentul brut, fără direcție și cost)", () => {
  const N = [{ simbol: "A_USDT_PERP", dir: "short" }, { simbol: "B_USDT_PERP", dir: "long" }];
  const A = { A_USDT_PERP: b(100, 100.09), B_USDT_PERP: b(100, 100.11) }, B = { A_USDT_PERP: b(100, 100), B_USDT_PERP: b(100, 100) };
  const r = AS.acordSurse([fis(N)], lumea(A, B)); assert.deepEqual([r.laFel, r.diferite], [1, 1]);
  const r2 = AS.acordSurse([fis(N)], lumea(B, A)); assert.deepEqual([r2.laFel, r2.diferite], [1, 1], "simetric");
});
await test("🔑 A3 fereastra: doar zilele cu t1 + 1 h ≤ acum < t1 + 10 zile; bara după 2 h nu se ia; bara cu închidere 0 nu se ia", () => {
  const N = [{ simbol: "A_USDT_PERP", dir: "long" }], A = { A_USDT_PERP: b(1, 2) };
  assert.equal(AS.acordSurse([fis(N)], lumea(A, A, { acum: GATA - 1 })).n, 0, "înainte de t1 + 1 h");
  assert.equal(AS.acordSurse([fis(N)], lumea(A, A, { acum: GATA })).n, 1);
  assert.equal(AS.acordSurse([fis(N)], lumea(A, A, { acum: T1 + 10 * ZI - 1 })).n, 1);
  const v = AS.acordSurse([fis(N)], lumea(A, A, { acum: T1 + 10 * ZI })); assert.deepEqual([v.n, v.zile, v.faraBare], [0, 0, 0], "ieșită din fereastră: nu se mai numără deloc");
  const tarzie = { A_USDT_PERP: b(1, 2, { d1: 2 * ORA + 1 }) }; assert.equal(AS.acordSurse([fis(N)], lumea(tarzie, tarzie)).faraBare, 1, "bara la peste 2 h");
  const zero = { A_USDT_PERP: b(0, 2) }; assert.equal(AS.acordSurse([fis(N)], lumea(zero, A)).faraBare, 1, "închidere 0");
  const toleranta = { A_USDT_PERP: b(1, 2, { d0: 2 * ORA }) }; assert.equal(AS.acordSurse([fis(N)], lumea(toleranta, toleranta)).laFel, 1, "exact 2 h se ia");
});
await test("🔑 A4 perechile cu porn2: o notare din coș fără notarea porn2 a aceleiași zile se numără „doar în coș” (calea notărilor); fără listă porn2 nu se numără", () => {
  const N = [{ simbol: "A_USDT_PERP", dir: "long" }, { simbol: "B_USDT_PERP", dir: "long" }], A = { A_USDT_PERP: b(1, 2), B_USDT_PERP: b(1, 2) };
  const r = AS.acordSurse([fis(N)], lumea(A, A, { porn2: new Set([ZI0 + "|A_USDT_PERP"]) })); assert.deepEqual([r.n, r.doarCos], [2, 1]);
  assert.match(r.text, / · 1 notare din coș fără notarea porn2 a zilei$/);
  assert.equal(AS.acordSurse([fis(N)], lumea(A, A)).doarCos, 0);
});
await test("🔑 A5 cele mai rele 10, de la cea mai mare diferență; mai multe zile; fișiere urâte sar; barele primite nu se schimbă (porn2 citește aceleași tablouri)", () => {
  const N = Array.from({ length: 12 }, (_, i) => ({ simbol: "M" + i + "_USDT_PERP", dir: "long" }));
  const A = {}, B = {}; N.forEach((x, i) => { A[x.simbol] = Object.freeze(b(1, 2).map(Object.freeze)); B[x.simbol] = Object.freeze(b(1, 2 + (i + 1) / 100).map(Object.freeze)); });
  const Z2 = "2026-12-11", f2 = fis([{ simbol: "M0_USDT_PERP", dir: "long" }], { zi: Z2 });
  const B2 = Object.assign({}, B, { M0_USDT_PERP: Object.freeze([{ t: T0, c: 1 }, { t: T0 + ZI, c: 1 }, { t: T1, c: 2.01 }, { t: T1 + ZI, c: 2 }]) });
  const A2 = Object.assign({}, A, { M0_USDT_PERP: Object.freeze([{ t: T0, c: 1 }, { t: T0 + ZI, c: 1 }, { t: T1, c: 2 }, { t: T1 + ZI, c: 2 }]) });
  const r = AS.acordSurse([fis(N), f2, null, { zi: "rau" }, fis(N, { zi: "2026-1-1" })], lumea(A2, B2, { acum: GATA + ZI }));
  assert.equal(r.zile, 2); assert.equal(r.n, 13); assert.equal(r.diferite, 12); assert.equal(r.rau.length, 10);
  assert.deepEqual(r.rau.slice(0, 2).map((x) => x.s), ["M11_USDT_PERP", "M10_USDT_PERP"]); assert.equal(r.laFel, 1, "M0 pe 11.12 e la fel");
  assert.match(r.text, / · 12 diferă: M11 10\.12 \(\+100,0% față de \+112,0%\), M10 10\.12 \(\+100,0% față de \+111,0%\), M9 10\.12 /);
});
await test("🔑 A6 nimic de măsurat: n 0 ⇒ textul spune când începe; null / fișiere goale nu aruncă", () => {
  const r = AS.acordSurse([], lumea({}, {})); assert.deepEqual([r.n, r.zile, r.diferite], [0, 0, 0]);
  assert.equal(r.text, "Acordul surselor: încă nicio notare de comparat - prima la 7 zile după notare (pionex-1h față de barele lui porn2, ±0,1 pp)");
  assert.equal(AS.acordSurse(null, {}).n, 0); assert.equal(AS.acordSurse([fis(null)], lumea({}, {})).n, 0);
});

await test("🔑 A7 marginile: 0,105 pp e dezacord; intrarea pe altă oră = altă bară; prețuri pe altă scară, același randament = la fel; notarea dublă o dată; randamentul negativ cu „−”", () => {
  const N = ["P", "Q", "S", "S", "U"].map((x) => ({ simbol: x + "_USDT_PERP", dir: "long" }));
  const A = { P_USDT_PERP: b(100, 100.105), Q_USDT_PERP: b(5, 6), S_USDT_PERP: b(100, 110), U_USDT_PERP: b(10, 9) };
  const B = { P_USDT_PERP: b(100, 100), Q_USDT_PERP: b(5, 6, { d0: ORA }), S_USDT_PERP: b(50, 55), U_USDT_PERP: b(10, 9.5) };
  const r = AS.acordSurse([fis(N)], lumea(A, B));
  assert.deepEqual([r.n, r.laFel, r.diferite, r.altaBara, r.faraBare], [3, 1, 2, 1, 0], JSON.stringify(r));
  assert.deepEqual(r.rau.map((x) => x.s), ["U_USDT_PERP", "P_USDT_PERP"]);
  assert.match(r.text, / · 2 diferă: U 10\.12 \(−10,0% față de −5,0%\), P 10\.12 \(\+0,1% față de \+0,0%\)/);
});

await test("🔑 A8 textul încape în ruta de 400 de semne (revizia wf_3bba75dd-80e): numărătorile înaintea listei, cel mult 3 monede în text + „și încă N”; lista întreagă rămâne în rau", () => {
  const nume = ["1000BONK", "1000PEPE", "FARTCOIN", "PENGU", "MEME", "WIF", "POPCAT", "MOODENG", "GOATSEUS", "AIXBT"];
  const N = nume.concat(["FARA", "ALTA", "COS"]).map((x) => ({ simbol: x + "_USDT_PERP", dir: "long" })), A = {}, B = {};
  nume.forEach((x, i) => { A[x + "_USDT_PERP"] = b(1, 1.8 + i / 100); B[x + "_USDT_PERP"] = b(1, 1.83 + i / 50); });
  A.FARA_USDT_PERP = b(1, 2); A.ALTA_USDT_PERP = b(1, 2); B.ALTA_USDT_PERP = b(1, 2, { d0: ORA }); A.COS_USDT_PERP = b(1, 2); B.COS_USDT_PERP = b(1, 2);
  const porn2 = new Set(N.filter((x) => x.simbol !== "COS_USDT_PERP").map((x) => ZI0 + "|" + x.simbol));
  const r = AS.acordSurse([fis(N)], lumea(A, B, { porn2 }));
  assert.equal(r.diferite, 10); assert.equal(r.rau.length, 10, "rau ține toate cele 10");
  assert.ok(r.text.length <= 400, r.text.length + ": " + r.text);
  assert.match(r.text, / · 1 notare fără bare într-una din surse · 1 cu altă bară aleasă · 1 notare din coș fără notarea porn2 a zilei · 10 diferă: /);
  assert.match(r.text, /%\) și încă 7$/, r.text);
  assert.equal((r.text.match(/ față de /g) || []).length, 3);
});

await test("🔑 A9 plafonul și garda, separat: monede scurte ⇒ tot 3 în text (deși ar încăpea mai multe); simboluri de 20 de semne + numărători ⇒ garda scoate monede întregi, textul ≤ 400", () => {
  const scurt = ["A", "B", "C", "D", "E", "F"], A = {}, B = {};
  scurt.forEach((x, i) => { A[x + "_USDT_PERP"] = b(1, 2 + i / 10); B[x + "_USDT_PERP"] = b(1, 2.5 + i / 5); });
  const r1 = AS.acordSurse([fis(scurt.map((x) => ({ simbol: x + "_USDT_PERP", dir: "long" })))], lumea(A, B));
  assert.ok(r1.text.length < 300, r1.text); assert.equal((r1.text.match(/ față de /g) || []).length, 3); assert.match(r1.text, / și încă 3$/);
  const lung = Array.from({ length: 6 }, (_, i) => "ABCDEFGHIJKLMNOPQRS" + i), N = lung.concat(["FARA", "ALTA", "COS"]).map((x) => ({ simbol: x + "_USDT_PERP", dir: "long" })), A2 = {}, B2 = {};
  lung.forEach((x, i) => { A2[x + "_USDT_PERP"] = b(1, -0.5 + 2 - i / 100); B2[x + "_USDT_PERP"] = b(1, 1.2 + i / 10); });
  A2.FARA_USDT_PERP = b(1, 2); A2.ALTA_USDT_PERP = b(1, 2); B2.ALTA_USDT_PERP = b(1, 2, { d0: ORA }); A2.COS_USDT_PERP = b(1, 2); B2.COS_USDT_PERP = b(1, 2);
  const r2 = AS.acordSurse([fis(N)], lumea(A2, B2, { porn2: new Set(lung.concat(["FARA", "ALTA"]).map((x) => ZI0 + "|" + x + "_USDT_PERP")) }));
  const k = (r2.text.match(/ față de /g) || []).length;
  assert.ok(r2.text.length <= 400 && k >= 1 && k < 3, k + " · " + r2.text.length + ": " + r2.text);
  assert.match(r2.text, new RegExp("%\\) și încă " + (6 - k) + "$"));
});

/* ── tura ── */
function tura(o = {}) {
  const trimise = [], jur = [], reg = {};
  const tickers = Array.from({ length: 60 }, (_, i) => ({ symbol: "C" + String(i).padStart(2, "0") + "_USDT_PERP", close: "100", amount: String(1e6 * (100 - i)) }));
  const ist = [{ lista: "porn", reg: 2, zi: ZI0, simbol: "A_USDT_PERP", dir: "long" }, { lista: "porn", reg: 2, zi: ZI0, simbol: "B_USDT_PERP", dir: "long" }];
  const d = { acum: o.acum || GATA + ORA, zi: "2026-12-17", ora: 8, stare: {}, scrieStare: () => {},
    Reveniri: { REGULI: { moneda: {} }, puncte: () => ({}), dovada: () => null, dovadaBoti: () => ({ revenire: null, short: null }), urmarire: () => ({ n: 0 }) },
    Idei: { reveniriBoti: () => [], shortBoti: () => [], ideiBoti: () => [] },
    G: { agrega: () => [] }, simboluriDepozit: () => [], bare1h: o.bare1h || (() => []), boti: async () => [],
    cere: async (u) => (/sugestii/.test(u) ? { istoric: ist } : /clasament/.test(u) ? { clasament: { monede: [] } } : { data: { tickers } }),
    trimite: async (u, c) => { trimise.push([u, c]); return { ok: true }; }, jurnal: (...a) => jur.push(a.join(" ")),
    registru: { citeste: (k) => reg[k] || null, scrie: (k, r) => { reg[k] = r; } }, toataLista: o.T };
  return { d, trimise, jur };
}
const TL = (bare, o = {}) => ({ zile: () => [fis([{ simbol: "A_USDT_PERP", dir: "long" }, { simbol: "B_USDT_PERP", dir: "long" }])], bare, cerut: () => 0, cereBare: async () => ({}),
  citeste: () => true, scrie: () => false, judecate: () => ({}), ingheata: () => true, ceas: () => GATA + ORA, simboluri: async () => [], ...o });
await test("🔑 T1 tura: urmarire.pornTot.acord în aceeași trimitere, cu barele lui porn2 (d.bare1h) și ale „toată lista” (TL.bare); un dezacord ⇒ rând în jurnal", async () => {
  const A = { A_USDT_PERP: b(1, 2), B_USDT_PERP: b(1, 1.79181) }, B = { A_USDT_PERP: b(1, 2), B_USDT_PERP: b(1, 1.83277) };
  const w = tura({ T: TL((s) => A[s] || []), bare1h: (s) => (B[s] || []).map((x) => ({ t: x.t, o: x.c, h: x.c, l: x.c, c: x.c })) });
  await TS.turaSugestii(w.d);
  const ac = w.trimise[0][1].urmarire.pornTot.acord; assert.ok(ac, JSON.stringify(w.trimise[0][1].urmarire.pornTot));
  assert.deepEqual([ac.n, ac.laFel, ac.diferite, ac.doarCos], [2, 1, 1, 0]);
  assert.ok(w.jur.some((x) => /^toată lista: SURSELE DIFERĂ la 1 notare - B 10\.12 \(\+79,2% față de \+83,3%\)/.test(x)), w.jur.join(" | "));
  const ok = tura({ T: TL((s) => A[s] || []), bare1h: (s) => (A[s] || []).map((x) => ({ t: x.t, c: x.c })) }); await TS.turaSugestii(ok.d);
  assert.equal(ok.trimise[0][1].urmarire.pornTot.acord.diferite, 0); assert.ok(!ok.jur.some((x) => /SURSELE/.test(x)), "fără dezacord, fără rând");
});
await test("🔑 T2 tura: acordul care aruncă nu oprește tura (pornTot pleacă fără el, rând în jurnal); porn2 neatins (linia lui și bare1hO)", async () => {
  /* Z e doar în coș (nu e notare porn2): barele lui porn2 aruncă doar pentru Z, deci doar acordul le cere */
  const w = tura({ T: TL((s) => b(1, 2), { zile: () => [fis([{ simbol: "Z_USDT_PERP", dir: "long" }])] }), bare1h: (s) => { if (s === "Z_USDT_PERP") throw new Error("depozit"); return b(1, 2); } });
  await TS.turaSugestii(w.d); const pt = w.trimise[0] && w.trimise[0][1].urmarire.pornTot;
  assert.ok(pt && pt.vf, "pornTot a plecat"); assert.equal(pt.acord, undefined, "fără acord");
  assert.ok(w.jur.some((x) => /^toată lista: acordul surselor depozit/.test(x)), w.jur.join(" | "));
  const s = citeste("scripts", "lib", "tura-sugestii.mjs");
  assert.ok(s.includes('  urm.porn = urmarireFixa(pa.nou, { zile: 7, cost: 0.001, bare1h: bare1hO, toate: d.simboluriDepozit(), acum: d.acum, ...registruPe(d, "porn2") });'));
  assert.match(s, /AS\.acordSurse\(TL\.zile\(\), \{ bareA: TL\.bare, bareB: bare1hO, acum: d\.acum, porn2: new Set\(pa\.nou\.map\(/, "barele lui porn2 = același bare1hO (citit, nu schimbat)");
});

/* ── ruta ── */
await test("🔑 U1 ruta: acordul trece curățat (numere, cel mult 10 rânduri cu zi / simbol valide, textul ≤ 400); pornTot fără acord își păstrează cheile", async () => {
  const src = citeste("functions", "api", "istoric-bot.js");
  assert.match(src, /\.\.\.\(x\.acord&&typeof x\.acord==="object"\?\{acord:acT\(x\.acord\)\}:\{\}\)/);
  const m = src.match(/const acT=x=>[^\n]*;/); assert.ok(m, "acT");
  const nr = (v) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : null);
  const acT = new Function("nr", m[0] + " return acT;")(nr);
  const r = acT({ n: 3, laFel: 2, diferite: 1, faraBare: "x", altaBara: 0, doarCos: 0, zile: 1, text: "t".repeat(900), rau: [{ zi: ZI0, s: "B_USDT_PERP", a: 0.79181, b: 0.83277 }, { zi: "rau", s: "B_USDT_PERP", a: 1, b: 1 }, { zi: ZI0, s: "<x>", a: 1, b: 1 }].concat(Array.from({ length: 12 }, () => ({ zi: ZI0, s: "C_USDT_PERP", a: 1, b: 2 }))), alt: 1 });
  assert.deepEqual(Object.keys(r).sort(), ["altaBara", "diferite", "doarCos", "faraBare", "laFel", "n", "rau", "text", "zile"]);
  assert.equal(r.faraBare, null); assert.equal(r.text.length, 400); assert.equal(r.rau.length, 10); assert.deepEqual(r.rau[0], { zi: ZI0, s: "B_USDT_PERP", a: 0.79181, b: 0.83277 });
  assert.ok(r.rau.every((x) => x.zi === ZI0 && /_USDT_PERP$/.test(x.s)));
});

/* ── pagina ── */
const pagina = () => { const c = vm.createContext({ console, Math, Date, JSON, Number, String, Array, Object, isFinite, RegExp, Set, Map });
  vm.runInContext(citeste("public", "lib", "text-ro.js") + "\n" + citeste("public", "lib", "sugestii-ecran.js") + "\nthis.sugVerdicteHtml = sugVerdicteHtml; this.sugFisa = sugFisa;", c); return c; };
await test("🔑 P1 pagina: „SURSELE DIFERĂ” în celula porn doar la dezacord (cu monedele); în fișă fraza acordului când sunt perechi; fără acord, pagina de azi", () => {
  const src = citeste("public", "lib", "sugestii-ecran.js");
  assert.match(src, /\(t\.acord && t\.acord\.diferite > 0 \? '<span class="sugVerdict sugVerdict-r">SURSELE DIFERĂ<\/span><p class="tbSub">' \+ sugEsc\(sugAcordCel\(t\.acord\)\) \+ '<\/p>' : ""\)/);
  const c = pagina(); assert.equal(typeof c.sugVerdicteHtml, "function");
  const fn = new vm.Script("sugAcordCel").runInContext(c), fr = new vm.Script("sugAcordFisa").runInContext(c);
  const rau = { n: 3, laFel: 2, diferite: 1, faraBare: 0, altaBara: 0, doarCos: 0, zile: 1, rau: [{ zi: ZI0, s: "B_USDT_PERP", a: 0.79181, b: 0.83277 }], text: "Acordul surselor (…): 2 din 3" };
  assert.equal(fn(rau), "1 notare cu alt randament în pionex-1h decât în barele lui porn2: B 10.12 (+79,2% față de +83,3%) - una din căile de date e stricată, verdictele nu sunt de încredere până o repar");
  assert.equal(fr(rau), "Acordul surselor (…): 2 din 3.");
  assert.equal(fr({ n: 0, text: "Acordul surselor: încă nicio notare de comparat - prima la 7 zile după notare (pionex-1h față de barele lui porn2, ±0,1 pp)" }), "Acordul surselor: încă nicio notare de comparat - prima la 7 zile după notare (pionex-1h față de barele lui porn2, ±0,1 pp).");
  assert.equal(fr(null), null); assert.equal(fr({ text: 5 }), null);
  assert.match(src, /\.concat\(urmT && sugAcordFisa\(urmT\.acord\) \? \[sugAcordFisa\(urmT\.acord\)\] : \[\]\)/);
});
await test("🔑 V1 versiunile: Radar de la v100.406 în sus / colector de la v101.222 în sus, peste tot; li406 și li405 rămân în BUILD_INFO", () => {
  /* v100.407: „de la … în sus” (Radarul a urcat la v100.407, colectorul la v101.223), ca V1 din proba v100.405 */
  const n = (re, s, ce) => { const m = re.exec(s); assert.ok(m, ce); return Number(m[1]); };
  assert.ok(n(/export const VERSIUNE = "v100\.(\d+)";/, citeste("functions", "_shared", "versiune.js"), "versiune.js") >= 406);
  assert.ok(Number(JSON.parse(citeste("package.json")).version.split(".")[1]) >= 406);
  assert.ok(n(/const CACHE="crypto-radar-v100-(\d+)";/, citeste("public", "sw.js"), "sw.js") >= 406);
  const hv = citeste("public", "index.html").match(/v100\.\d{3}\b/g) || []; assert.ok(hv.length >= 4 && hv.every((x) => Number(x.slice(5)) >= 406), hv.join(" "));
  const B = JSON.parse(citeste("BUILD_INFO.json")); assert.ok(Number(String(B.version).slice(5)) >= 406, B.version); assert.ok(B.li406 && B.li405);
  assert.ok(n(/VERSIUNE_COLECTOR = "v101\.(\d+)"/, citeste("scripts", "colector.mjs"), "colector") >= 222);
  assert.match(JSON.parse(citeste("package.json")).scripts.test, /npm run test:v100405 && npm run test:v100406/);
});

console.log(`\n${teste - picate}/${teste} trecute`);
if (picate) process.exit(1);
