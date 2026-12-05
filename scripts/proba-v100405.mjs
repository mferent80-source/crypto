/* Proba v100.405 / colector v101.221 (05.12.2026, el: „5 fa” la demo-ul v100.404): I-995, registrul „toată lista” lângă porn2 (neatins).
   Fiecare notare „Pe ce aș porni” (regula 2) din ziua livrării încolo se judecă prin RANGUL monedei într-un coș fix (top 100 de perpetue după
   volum, înghețat în ziua notării), din barele de 1 h din data/pionex-1h; verdictul la 26 de ferestre (registrul real). Regulile:
   docs/cercetare/2026-12-05-toata-lista.md (scrise înainte de orice zi judecată), calibrarea: scripts/cercetare-v100405-rang-placebo.mjs.
     node scripts/proba-v100405.mjs */
import "./lib/text-ro-global.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as RTL from "./lib/rang-toata-lista.mjs";
import { EXCLUSE } from "./lib/tura-caderi.mjs";

const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const citeste = (...p) => fs.readFileSync(path.join(RAD, ...p), "utf8").replace(/\r\n/g, "\n");
const lib = (f) => citeste("public", "lib", f);
const proaspete = () => { const G = new Function(`${lib("grid-calcul.js")}; return GridCalcul;`)(); return { G, GC: new Function("GridCalcul", `${lib("grid-clasament.js")}; return GridClasament;`)(G) }; };
let teste = 0, picate = 0;
async function test(nume, f) { teste++; await Promise.resolve().then(f).then(() => console.log(`  ok   ${nume}`)).catch((e) => { picate++; console.log(`  PICA ${nume}\n       ${String(e && e.stack || e).split("\n").slice(0, 5).join(" | ")}`); }); }
console.log("\nV100.405 · I-995 · registrul „toată lista” (rang în coș fix) · proba\n");

/* amprentele porn2 (urmarireFixa, alegePorn, verdict-ferestre.mjs întreg; textul cu LF), luate pe v100.404 (70118445) înainte de orice schimbare */
const AMPRENTE_PORN2 = [1505468654, 1599686004, -2012181416];
const ZI = 86400000, ORA = 3600000, ZI0 = "2026-12-10", T0 = Date.parse(ZI0 + "T06:00:00Z"), T1 = T0 + 7 * ZI, GATA = T1 + ORA;
/* o lume mică: coșul C00..C59 (randamentele −0,295 … +0,295, pas 0,01), notările din el; bare la t0 și t1 (+ una înainte de t1, pentru delistate) */
const COS = Array.from({ length: 60 }, (_, i) => "C" + String(i).padStart(2, "0") + "_USDT_PERP"), R = (s) => (Number(s.slice(1, 3)) - 29.5) / 100;
const bareDe = (r, faraIesire, faraIntrare) => [].concat(faraIntrare ? [] : [{ t: T0, c: 100 }, { t: T1 - 5 * ORA, c: 100 * (1 + r / 2) }], faraIesire ? [] : [{ t: T1, c: 100 * (1 + r) }]);
const lume = (o = {}) => {
  const lipsaIes = new Set(o.faraIesire || []), lipsaInt = new Set(o.faraIntrare || []), cer = o.cerute || {};
  return { bare: (s) => (o.bare && o.bare[s]) || bareDe(R(s), lipsaIes.has(s), lipsaInt.has(s)), cerut: (s) => (s in cer ? cer[s] : 0), acum: o.acum || GATA + ORA };
};
const fis = (notari, o = {}) => Object.assign({ zi: ZI0, la: T0 - 10 * 60000, sursa: "pionex", simboluri: COS.slice(), notari }, o);

/* ── Task 3: modulul pur ── */
await test("🔑 R1 rangul: printre CELELALTE monede ale coșului, egalitățile la ½, Short inversat, costul doar pe monedă; sub 50 de monede ⇒ null", () => {
  const cos = Array.from({ length: 60 }, (_, i) => i / 100);   /* 0 … 0,59 */
  assert.equal(RTL.rangInCos(0.305, cos, 1, 0), 31 / 60, "31 mai slabe din 60");
  assert.equal(RTL.rangInCos(0.30, cos, 1, 0), 30.5 / 60, "egalitatea la ½");
  assert.equal(RTL.rangInCos(0.30, cos, 1, 0.001), 30 / 60, "costul o coboară sub cea egală");
  assert.equal(RTL.rangInCos(0.305, cos, -1, 0), 29 / 60, "Short: −0,305 bate doar cele 29 de deasupra (−0,31 … −0,59)");
  assert.equal(RTL.rangInCos(0.1, cos.slice(0, 49), 1, 0), null, "49 < 50");
  assert.equal(RTL.rangInCos(0.105, cos.slice(0, 50), 1, 0), 11 / 50);
  assert.equal(RTL.rangInCos(NaN, cos, 1, 0), null);
  assert.deepEqual([RTL.PORN_TOT.cheie, RTL.PORN_TOT.zile, RTL.PORN_TOT.cost, RTL.PORN_TOT.termenMs, RTL.PORN_TOT.nMin, RTL.PORN_TOT.top, RTL.PORN_TOT.cereriMax], ["pornTot", 7, 0.001, 72 * ORA, 50, 100, 150]);
});
await test("🔑 R2 ziua: rangul fiecărei notări printre CELELALTE monede ale coșului; e = media rangurilor − 0,5; Short / neutru / fără direcție", () => {
  const z = RTL.judecaZi(fis([{ simbol: "C59_USDT_PERP", dir: "long" }, { simbol: "C00_USDT_PERP", dir: "short" }, { simbol: "C30_USDT_PERP", dir: "neutru" }, { simbol: "C29_USDT_PERP" }]), lume());
  /* C59 (+0,295, −0,001): 59 din 59 ⇒ 1 · C00 Short (+0,295 − 0,001 față de −r ale celorlalte): 59/59 ⇒ 1 · C30 (+0,005 − 0,001): sub ea C00..C29 = 30 ⇒ 30/59 · C29 (−0,005 − 0,001): 29/59 */
  assert.equal(z.gata, true); assert.equal(z.motiv, null); assert.equal(z.judecate, 4); assert.equal(z.t, T0);
  assert.ok(Math.abs(z.e - ((1 + 1 + 30 / 59 + 29 / 59) / 4 - 0.5)) < 1e-12, String(z.e));
  assert.deepEqual(z.ranguri.map((x) => x.simbol), ["C59_USDT_PERP", "C00_USDT_PERP", "C30_USDT_PERP", "C29_USDT_PERP"]);
  assert.equal(z.nCos, 60);
});
await test("🔑 R3 ziua așteaptă: înainte de t1 + 1 h; o monedă (notare sau coș) fără ieșire, încă necerută după t1, sau cerută dar în termenul de 72 h ⇒ gata:false", () => {
  const n = [{ simbol: "C59_USDT_PERP", dir: "long" }];
  assert.equal(RTL.judecaZi(fis(n), lume({ acum: GATA - 1 })).gata, false, "bara de ieșire încă deschisă");
  assert.equal(RTL.judecaZi(fis(n), lume({ acum: GATA - 1 })).motiv, "asteapta");
  const fara = { faraIesire: ["C10_USDT_PERP"] };
  assert.equal(RTL.judecaZi(fis(n), lume(fara)).gata, false, "coșul: C10 fără ieșire, necerută ⇒ așteaptă");
  assert.equal(RTL.judecaZi(fis(n), lume({ ...fara, cerute: { C10_USDT_PERP: GATA + 10 } })).gata, false, "cerută, dar în termen ⇒ așteaptă");
  assert.equal(RTL.judecaZi(fis(n), lume({ ...fara, cerute: { C10_USDT_PERP: GATA - 1 } , acum: GATA + 73 * ORA })).gata, false, "cerută ÎNAINTE de t1 + 1 h nu contează ⇒ așteaptă (chiar după termen)");
  const z = RTL.judecaZi(fis(n), lume({ ...fara, cerute: { C10_USDT_PERP: GATA + 10 }, acum: GATA + 72 * ORA }));
  assert.equal(z.gata, true, "după termen, cerută după t1 ⇒ delistată: ultima închidere dinainte de t1"); assert.equal(z.delistate, 1); assert.equal(z.nCos, 60);
});
await test("🔑 R4 delistata ia ultima închidere dinainte de t1 (și pe notare); fără bară la intrare: notarea „fără bare”, moneda coșului iese din n", () => {
  const ces = { faraIesire: ["C59_USDT_PERP"], cerute: { C59_USDT_PERP: GATA + 5 }, acum: GATA + 73 * ORA };
  const z = RTL.judecaZi(fis([{ simbol: "C59_USDT_PERP", dir: "long" }]), lume(ces));
  /* C59 delistată: intrare 100, ultima înainte de t1 = 100·(1 + 0,295/2) ⇒ r = 0,1475 − 0,001 ⇒ peste C00..C44 (−0,295 … +0,145: 45) */
  assert.equal(z.gata, true); assert.equal(z.delistate, 1); assert.ok(Math.abs(z.ranguri[0].rang - 45 / 59) < 1e-12, String(z.ranguri[0].rang));
  const f = RTL.judecaZi(fis([{ simbol: "C59_USDT_PERP", dir: "long" }, { simbol: "C10_USDT_PERP", dir: "long" }]), lume({ faraIntrare: ["C59_USDT_PERP", "C20_USDT_PERP"], cerute: { C59_USDT_PERP: GATA + 5, C20_USDT_PERP: GATA + 5 } }));
  assert.equal(f.gata, true); assert.equal(f.faraBare, 1); assert.equal(f.judecate, 1); assert.equal(f.nCos, 58, "C59 și C20 fără intrare ies din coș");
  /* C10 (−0,195 − 0,001) printre celelalte 57 cu prețuri (fără C10, C20, C59): sub ea C00..C09 = 10 */
  assert.ok(Math.abs(f.e - (10 / 57 - 0.5)) < 1e-12, String(f.e));
  const g = RTL.judecaZi(fis([{ simbol: "C59_USDT_PERP", dir: "long" }]), lume({ faraIntrare: ["C59_USDT_PERP"], cerute: { C59_USDT_PERP: GATA + 5 } }));
  assert.equal(g.gata, true); assert.equal(g.e, null); assert.equal(g.motiv, "goala", "nicio notare judecabilă ⇒ ziua nu intră");
});
await test("🔑 R5 coșul târziu (luat după închiderea barei de intrare, 07:00Z) și coșul subțire (sub 50 cu prețuri) ⇒ ziua nu intră; fișier urât ⇒ null, fără excepție", () => {
  const n = [{ simbol: "C59_USDT_PERP", dir: "long" }];
  const t = RTL.judecaZi(fis(n, { la: T0 + ORA }), lume()); assert.equal(t.motiv, "tarziu"); assert.equal(t.e, null); assert.equal(t.gata, true);
  assert.equal(RTL.judecaZi(fis(n, { la: T0 + ORA - 1 }), lume()).motiv, null, "07:00Z minus 1 ms: la timp");
  const sub = fis([{ simbol: "C49_USDT_PERP", dir: "long" }], { simboluri: COS.slice(0, 50) });   /* 50 în coș, dar moneda notată e una din ele ⇒ 49 celelalte */
  const s = RTL.judecaZi(sub, lume()); assert.equal(s.motiv, "subtire"); assert.equal(s.e, null);
  for (const u of [null, 5, "x", {}, { zi: "10.12", simboluri: [], notari: [] }, { zi: ZI0, la: T0, simboluri: "x", notari: [] }, { zi: ZI0, la: T0, simboluri: COS, notari: [null, 5, { simbol: "<b>" }] }]) {
    let r; assert.doesNotThrow(() => { r = RTL.judecaZi(u, lume()); }, JSON.stringify(u));
    assert.ok(r === null || r.e === null, JSON.stringify(u) + " ⇒ " + JSON.stringify(r));
  }
});
await test("🔑 R6 urmarireRang: registrul real (cheia lui, 7 zile), zilele în așteptare opresc registrul la ele, cele care nu intră se numără; textul", () => {
  const zile = ["2026-12-10", "2026-12-18", "2026-12-26"].map((zi) => {   /* la 8 zile: barele de ieșire ale unei zile nu cad pe intrarea următoarei */
    const t0 = Date.parse(zi + "T06:00:00Z"), t1 = t0 + 7 * ZI;
    return { f: fis([{ simbol: "C59_USDT_PERP", dir: "long" }], { zi, la: t0 - 60000 }), t0, t1 };
  });
  const bare = (s) => zile.flatMap((z) => [{ t: z.t0, c: 100 }, { t: z.t1, c: 100 * (1 + R(s)) }]).sort((a, b) => a.t - b.t);
  let scris = null;
  const u = RTL.urmarireRang(zile.map((z) => z.f), { bare, cerut: () => 0, acum: zile[1].t1 + 2 * ORA, registru: null, laRegistru: (r) => { scris = r; } });
  assert.equal(u.vf.ferestre, 2, "a treia zi încă în așteptare"); assert.equal(u.vf.verdict, "prea devreme"); assert.equal(u.zile, 2); assert.equal(u.inAsteptare, 1);
  assert.ok(scris && scris.L === 7 * ZI && scris.f.length === 2, JSON.stringify(scris));
  assert.equal(u.peZile.length, 2); assert.equal(u.peZile[0].zi, "2026-12-10"); assert.equal(u.peZile[0].n, 1); assert.equal(u.peZile[0].rang, 1);
  assert.match(u.text, /^Toată lista \(din 10\.12\.2026\): 2 zile judecate · 2 notări · rangul mediu 1,00/); assert.match(u.text, /prea devreme pentru o concluzie: 2 ferestre din 26/);
  /* o zi târzie și una goală se numără, nu intră */
  const t = RTL.urmarireRang([zile[0].f, Object.assign({}, zile[1].f, { la: zile[1].t0 + ORA })], { bare, cerut: () => 0, acum: zile[2].t1 + 2 * ORA });
  assert.equal(t.zile, 1); assert.equal(t.cosTarziu, 1); assert.match(t.text, /1 zi cu coșul luat târziu/);
  assert.equal(RTL.urmarireRang([], { bare, cerut: () => 0, acum: 1 }).vf.ferestre, 0);
  assert.equal(RTL.urmarireRang(null, {}).zile, 0);
});
await test("🔑 R7 deCerut: doar monedele zilelor ajunse la t1 + 1 h, fără intrare sau ieșire, necerute după t1 + 1 h; notările întâi, fără dubluri", () => {
  const f1 = fis([{ simbol: "C59_USDT_PERP", dir: "long" }, { simbol: "X_USDT_PERP", dir: "short" }]);
  const l = lume({ faraIesire: ["C10_USDT_PERP", "C59_USDT_PERP"], bare: { X_USDT_PERP: [] }, cerute: { C10_USDT_PERP: GATA + 1 } });
  assert.deepEqual(RTL.deCerut([f1, f1], l), ["C59_USDT_PERP", "X_USDT_PERP"], "C10 deja cerută după t1; dubluri o dată");
  assert.deepEqual(RTL.deCerut([f1], { ...l, acum: GATA - 1 }), [], "înainte de t1 + 1 h nimic");
  assert.deepEqual(RTL.deCerut([fis([{ simbol: "C59_USDT_PERP" }], { la: T0 + ORA })], l), [], "ziua târzie nu cere nimic");
  assert.deepEqual(RTL.deCerut([null, 5, {}], l), []);
});
await test("🔑 R8 coșul zilei: top 100 după volum fără acțiuni (formă, bază, de verificat), fără stabile / metale; ce s-a scos se scrie; fără lista simbolurilor ⇒ rezerva", () => {
  const { G, GC } = proaspete();
  const tk = [["BTC", 9e9], ["ETH", 8e9], ["ZZZQX", 7e9], ["ANT", 6e9], ["USDC", 5e9], ["XAUT", 4e9], ["NEWCO", 3e9], ["SOL", 2e9], ["IONQX", 1e9]].map(([b, v]) => ({ symbol: b + "_USDT_PERP", amount: String(v) }));
  const simb = [{ symbol: "ZZZQX_USDT_PERP", baseCurrency: "ZZZQX", quotePrecision: 2, baseStep: "0.01" }, { symbol: "IONQX_USDT_PERP", baseCurrency: "IONQX", quotePrecision: 2, baseStep: "0.01" },
    { symbol: "ANT_USDT_PERP", baseCurrency: "ANTX", quotePrecision: 2, baseStep: "0.01" },
    { symbol: "NEWCO_USDT_PERP", baseCurrency: "NEWCO", quotePrecision: 2, baseStep: "0.01", maxImpactLimit: "0.1" }, { symbol: "SOL_USDT_PERP", baseCurrency: "SOL", quotePrecision: 3, baseStep: "0.01" },
    { symbol: "BTC_USDT_PERP", baseCurrency: "BTC", quotePrecision: 1, baseStep: "0.0001" }, { symbol: "ETH_USDT_PERP", baseCurrency: "ETH", quotePrecision: 2, baseStep: "0.001" }];
  const c = RTL.cosZilei(tk, simb, { G, GC, EXCLUSE });
  assert.deepEqual(c.simboluri, ["BTC_USDT_PERP", "ETH_USDT_PERP", "SOL_USDT_PERP"]); assert.equal(c.sursa, "pionex");
  assert.deepEqual(c.exclusi, { forma: ["IONQX", "ZZZQX"], baza: ["ANT"], deVerificat: ["NEWCO"], rezerva: [], stabile: ["USDC", "XAUT"] });
  assert.equal(G.eCrypto("NEWCO_USDT_PERP"), true, "cosZilei doar spune, nu învață (procesul rămâne cum era)");
  const P2 = proaspete(), r = RTL.cosZilei(tk, null, { G: P2.G, GC: P2.GC, EXCLUSE });
  assert.equal(r.sursa, "rezerva"); assert.deepEqual(r.exclusi.rezerva, ["ANT", "IONQX"]); assert.ok(!r.simboluri.includes("ANT_USDT_PERP") && !r.simboluri.includes("IONQX_USDT_PERP"));
  assert.ok(r.simboluri.includes("ZZZQX_USDT_PERP"), "fără lista simbolurilor, o acțiune necunoscută nu se poate ghici (se spune la sursa „rezerva”)");
  const top = RTL.cosZilei(Array.from({ length: 130 }, (_, i) => ({ symbol: "M" + i + "_USDT_PERP", amount: String(1000 - i) })), [], { G, GC, EXCLUSE });
  assert.equal(top.simboluri.length, 100); assert.equal(top.simboluri[0], "M0_USDT_PERP"); assert.equal(top.simboluri[99], "M99_USDT_PERP");
  assert.deepEqual(RTL.cosZilei(null, null, { G, GC, EXCLUSE }).simboluri, []);
});

await test("🔑 R9 marginile (găsite de mutații): neutrul = Long; bara de la 2 h primită, de la 2 h + 1 ms nu; închiderea 0 nu; delistata ia ultima închidere DINAINTE de t1; deCerut: notările întâi; o zi în așteptare oprește registrul și pentru zilele de după", () => {
  assert.equal(RTL.judecaZi(fis([{ simbol: "C59_USDT_PERP", dir: "neutru" }]), lume()).ranguri[0].rang, 1, "neutrul se judecă pe Long");
  assert.equal(RTL.laOra([{ t: T0 + 2 * ORA, c: 5 }], T0).c, 5); assert.equal(RTL.laOra([{ t: T0 + 2 * ORA + 1, c: 5 }], T0), null); assert.equal(RTL.laOra([{ t: T0, c: 0 }], T0), null);
  const del = RTL.judecaZi(fis([{ simbol: "C30_USDT_PERP", dir: "long" }]), lume({ bare: { C30_USDT_PERP: [{ t: T0, c: 100 }, { t: T1 - 5 * ORA, c: 50 }, { t: T1 + 3 * ORA, c: 300 }] }, cerute: { C30_USDT_PERP: GATA + 10 }, acum: GATA + 72 * ORA }));
  assert.equal(del.delistate, 1); assert.equal(del.ranguri[0].rang, 0, "ultima închidere înainte de t1 (−50%), nu cea de după");
  assert.deepEqual(RTL.deCerut([fis([{ simbol: "C59_USDT_PERP", dir: "long" }])], lume({ faraIesire: ["C00_USDT_PERP", "C59_USDT_PERP"], acum: GATA })), ["C59_USDT_PERP", "C00_USDT_PERP"]);
  const D2 = 8 * ZI, bare = (s) => (s === "C05_USDT_PERP" ? [{ t: T0, c: 100 }] : [{ t: T0, c: 100 }, { t: T1, c: 100 * (1 + R(s)) }]).concat([{ t: T0 + D2, c: 100 }, { t: T1 + D2, c: 100 * (1 + R(s)) }]);
  const u = RTL.urmarireRang([fis([{ simbol: "C59_USDT_PERP", dir: "long" }]), fis([{ simbol: "C59_USDT_PERP", dir: "long" }], { zi: "2026-12-18", la: T0 + D2 - 600000 })], { bare, cerut: () => 0, acum: T1 + D2 + 2 * ORA });
  assert.equal(u.inAsteptare, 1); assert.equal(u.zile, 1); assert.equal(u.vf.ferestre, 0, "ziua de după cea în așteptare n-a intrat în registru");
});

await test("🔑 R10 (revizia 05.12) ziua judecată se îngheață: laJudecata o dată; la tura următoare, fără bare, ziua rămâne cum a fost judecată și nu se mai cere nimic pentru ea", () => {
  const ing = [], f = [fis([{ simbol: "C59_USDT_PERP", dir: "long" }])];
  const u1 = RTL.urmarireRang(f, Object.assign(lume(), { laJudecata: (zi, z) => ing.push([zi, z]) }));
  assert.equal(ing.length, 1); assert.equal(ing[0][0], ZI0); assert.equal(ing[0][1].gata, true); assert.equal(u1.peZile[0].rang, 1);
  const J = { [ZI0]: ing[0][1] }, gol = { bare: () => [], cerut: () => 0, acum: GATA + 30 * ZI, judecate: J, laJudecata: () => ing.push("iar") };
  const u2 = RTL.urmarireRang(f, gol); assert.equal(u2.zile, 1); assert.equal(u2.peZile[0].rang, 1); assert.equal(u2.inAsteptare, 0); assert.equal(ing.length, 1, "nu se îngheață a doua oară");
  assert.deepEqual(RTL.deCerut(f, gol), [], "ziua înghețată nu mai cere bare");
  assert.equal(RTL.urmarireRang(f, Object.assign({}, gol, { judecate: { [ZI0]: { zi: "2026-12-11", gata: true, e: 0.4 } } })).zile, 0, "înghețarea altei zile nu se folosește");
  const neg = RTL.urmarireRang(f, Object.assign(lume(), { judecate: { [ZI0]: { zi: ZI0, gata: false } } })); assert.equal(neg.zile, 1, "o zi negata nu e înghețată: se rejudecă din bare"); assert.equal(neg.inAsteptare, 0);
});
await test("🔑 R11 (revizia 05.12) deCerutIntrare: din t0 + 1 h până la t1 + 1 h, monedele zilei fără bara de intrare (notările întâi) - ca o pereche delistată în cele 7 zile să aibă intrarea pe disc", () => {
  const f = [fis([{ simbol: "C59_USDT_PERP", dir: "long" }])], w = (acum) => lume({ faraIntrare: ["C07_USDT_PERP", "C59_USDT_PERP"], acum });
  assert.deepEqual(RTL.deCerutIntrare(f, w(T0 + 2 * ORA)), ["C59_USDT_PERP", "C07_USDT_PERP"]);
  assert.deepEqual(RTL.deCerutIntrare(f, w(T0 + 30 * 60000)), [], "bara de intrare nu s-a închis");
  assert.deepEqual(RTL.deCerutIntrare(f, w(GATA)), [], "de la t1 + 1 h cere deCerut");
  assert.deepEqual(RTL.deCerutIntrare([fis([], { la: T0 + ORA })], w(T0 + 2 * ORA)), [], "coș târziu");
  assert.deepEqual(RTL.deCerutIntrare(f, Object.assign(w(T0 + 2 * ORA), { judecate: { [ZI0]: { zi: ZI0, gata: true, e: 0 } } })), []);
  assert.deepEqual(RTL.deCerutIntrare(null, {}), []);
});

/* ── Task 4: discul (data/toata-lista) și tura de sugestii ── */
const TLD = await import("./lib/toata-lista-disc.mjs").catch((e) => ({ eroare: e }));
const TS = await import("./lib/tura-sugestii.mjs");
const os = await import("node:os");
const scrieAt = (f, o) => fs.writeFileSync(f, JSON.stringify(o)), bak = (f) => { try { fs.copyFileSync(f, f + ".bak"); } catch {} };
const cuBak = (f, imp) => { for (const x of [f, f + ".bak"]) { try { return JSON.parse(fs.readFileSync(x, "utf8")); } catch {} } return imp; };
function disc(o = {}) {
  const dir = o.dir || fs.mkdtempSync(path.join(os.tmpdir(), "proba-v100405-")), cereri = [], jur = [], lac = { ocupat: !!o.ocupat, luat: 0 };
  const barePe = o.barePe || {};
  const D = TLD.depoziteToataLista({ dir, fs, path, scrieAtomic: o.scrieAtomic || scrieAt, copieBak: bak, citesteCuBak: cuBak, ceas: () => o.ceas || GATA + 2 * ORA,
    klines: async (s) => { cereri.push(s); if (o.pica && o.pica.includes(s)) throw new Error("fara lumanari 60M"); return (barePe[s] || []).map((b) => ({ time: b.t, open: b.c, high: b.c, low: b.c, close: b.c })); },
    citesteBare: (s) => (barePe[s] ? { inchise: barePe[s].map((b) => ({ time: b.t, open: b.c, high: b.c, low: b.c, close: b.c })) } : null),
    lacat: { ia: () => { if (lac.ocupat) return false; lac.ocupat = true; lac.luat++; return true; }, lasa: () => { lac.ocupat = false; } },
    simboluri: async () => o.simboluri === undefined ? [] : o.simboluri, GC: {}, EXCLUSE: new Set(), jurnal: (...a) => jur.push(a.join(" ")), timp: o.timp });
  return { D, dir, cereri, jur, lac };
}
await test("🔑 D1 discul: fișierul coșului se scrie O dată (+ .bak), nu se rescrie; zilele se citesc în ordine (ultimele 40), fișierele urâte sar, fără excepție", async () => {
  const { D, dir } = disc();
  try {
    assert.equal(D.citeste(ZI0), null);
    assert.equal(D.scrie(ZI0, fis([{ simbol: "C59_USDT_PERP", dir: "long" }])), true);
    assert.equal(D.scrie(ZI0, fis([{ simbol: "C00_USDT_PERP", dir: "short" }])), false, "a doua oară: nu se rescrie");
    assert.equal(D.citeste(ZI0).notari[0].simbol, "C59_USDT_PERP"); assert.ok(fs.existsSync(path.join(dir, ZI0 + ".json.bak")), ".bak");
    fs.writeFileSync(path.join(dir, "2026-12-11.json"), "{stricat"); fs.writeFileSync(path.join(dir, "cerute.json"), "{}"); fs.writeFileSync(path.join(dir, "nu-e-zi.json"), "{}");
    for (let i = 0; i < 45; i++) { const z = new Date(Date.UTC(2026, 9, 1) + i * ZI).toISOString().slice(0, 10); scrieAt(path.join(dir, z + ".json"), fis([], { zi: z })); }
    const z = D.zile(); assert.equal(z.length, 46, "revizia 05.12: TOATE zilele citibile (cel mult 400), ca registrul; fișierul stricat sare"); assert.equal(z[z.length - 1].zi, ZI0);
    assert.ok(z.every((x, i) => i === 0 || z[i - 1].zi < x.zi), "în ordine");
    assert.equal(D.scrie("10.12.2026", fis([])), false, "zi urâtă: nu scrie");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
await test("🔑 D2 barele: din data/pionex-1h (bare închise, {t,c}); cererile doar cu lacătul (cât Oscilo lucrează: nimic); ora cererii notată DOAR când tickerele turei au venit (rețeaua mergea)", async () => {
  const barePe = { A_USDT_PERP: [{ t: T0, c: 1 }, { t: T1, c: 2 }] };
  const a = disc({ barePe, ocupat: true });
  try {
    assert.deepEqual(a.D.bare("A_USDT_PERP").map((b) => [b.t, b.c]), [[T0, 1], [T1, 2]]); assert.deepEqual(a.D.bare("Z_USDT_PERP"), []);
    const r = await a.D.cereBare(["A_USDT_PERP"], true); assert.equal(r.sarit, true); assert.deepEqual(a.cereri, [], "Oscilo lucrează ⇒ nicio cerere"); assert.ok(a.jur.some((x) => /Oscilo/.test(x)), a.jur.join(" | "));
  } finally { fs.rmSync(a.dir, { recursive: true, force: true }); }
  const b = disc({ barePe, pica: ["X_USDT_PERP"] });
  try {
    const r = await b.D.cereBare(["A_USDT_PERP", "X_USDT_PERP", "Y_USDT_PERP"], true); assert.deepEqual(b.cereri, ["A_USDT_PERP", "X_USDT_PERP", "Y_USDT_PERP"]); assert.equal(r.cerute, 3); assert.equal(r.erori, 1); assert.equal(b.lac.ocupat, false, "lacătul lăsat");
    for (const s of ["A_USDT_PERP", "Y_USDT_PERP"]) assert.equal(b.D.cerut(s), GATA + 2 * ORA, s + ": cerută (tickerele turei au venit, cererea a primit răspuns)");
    assert.equal(b.D.cerut("X_USDT_PERP"), 0, "revizia 05.12: cererea care a CRĂPAT (429, timeout) nu se notează - se cere iar");
    assert.equal(b.D.cerut("Q_USDT_PERP"), 0);
    const b2 = disc({ dir: b.dir, barePe }); assert.equal(b2.D.cerut("Y_USDT_PERP"), GATA + 2 * ORA, "ținută pe disc (cerute.json)");
    /* X crapă și la a doua și a treia tură, în ture în care alte cereri au primit răspuns ⇒ a treia oară se socotește răspuns (pereche care nu mai răspunde) */
    for (let i = 0; i < 2; i++) { const bi = disc({ dir: b.dir, barePe, pica: ["X_USDT_PERP"] }); await bi.D.cereBare(["A_USDT_PERP", "X_USDT_PERP"], true); assert.equal(bi.D.cerut("X_USDT_PERP"), i === 1 ? GATA + 2 * ORA : 0, "tura " + (i + 2)); }
    assert.deepEqual(b2.D.bare("A_USDT_PERP").map((x) => x.c), [1, 2]);
  } finally { fs.rmSync(b.dir, { recursive: true, force: true }); }
  const c = disc({ barePe });
  try { await c.D.cereBare(["A_USDT_PERP", "Y_USDT_PERP"], false); assert.equal(c.cereri.length, 2); assert.equal(c.D.cerut("Y_USDT_PERP"), 0, "fără tickere în tură ⇒ rețeaua poate fi căzută ⇒ nu se notează"); }
  finally { fs.rmSync(c.dir, { recursive: true, force: true }); }
  const e = disc({ barePe }); try { await e.D.cereBare(Array.from({ length: 200 }, (_, i) => "M" + i + "_USDT_PERP"), true); assert.equal(e.cereri.length, 150, "cel mult 150 pe tură"); } finally { fs.rmSync(e.dir, { recursive: true, force: true }); }
  /* revizia 05.12: o rafală de erori (3 la rând) oprește cererile; plafon de timp 3 min; intrarea (faraOra) nu notează ora */
  const k = disc({ barePe, pica: ["E1_USDT_PERP", "E2_USDT_PERP", "E3_USDT_PERP", "E4_USDT_PERP"] });
  try { const r = await k.D.cereBare(["E1_USDT_PERP", "E2_USDT_PERP", "E3_USDT_PERP", "E4_USDT_PERP", "A_USDT_PERP"], true); assert.equal(k.cereri.length, 3, "oprită după 3 erori la rând"); assert.equal(r.oprit, true); assert.equal(k.D.cerut("A_USDT_PERP"), 0); assert.equal(k.lac.ocupat, false); }
  finally { fs.rmSync(k.dir, { recursive: true, force: true }); }
  let ceas = 0; const tm = disc({ barePe, timp: () => (ceas += 100000) - 100000 });
  try { const r = await tm.D.cereBare(["A_USDT_PERP", "B_USDT_PERP", "C_USDT_PERP"], true); assert.equal(tm.cereri.length, 1, "plafonul de 3 min"); assert.equal(r.oprit, true); }
  finally { fs.rmSync(tm.dir, { recursive: true, force: true }); }
  const fo = disc({ barePe }); try { await fo.D.cereBare(["A_USDT_PERP"], true, true); assert.equal(fo.cereri.length, 1); assert.equal(fo.D.cerut("A_USDT_PERP"), 0, "cererea intrării nu e „cerută după t1”"); } finally { fs.rmSync(fo.dir, { recursive: true, force: true }); }
  /* zilele judecate se îngheață (barele lor ies de pe disc după ~20 de zile) */
  const ig = disc({ barePe }); try { assert.deepEqual(ig.D.judecate(), {}); ig.D.ingheata(ZI0, { zi: ZI0, gata: true, e: 0.1 }); ig.D.ingheata("rau", { zi: "rau" }); assert.equal(ig.D.ingheata("2026-12-11", { zi: ZI0, gata: true }), false, "altă zi decât cea dată");
    assert.equal(disc({ dir: ig.dir }).D.judecate()[ZI0].e, 0.1, "ținută pe disc"); assert.equal(Object.keys(disc({ dir: ig.dir }).D.judecate()).length, 1); assert.ok(fs.existsSync(path.join(ig.dir, "judecate.json.bak"))); }
  finally { fs.rmSync(ig.dir, { recursive: true, force: true }); }
  const g = disc({ barePe }); try { g.D.bare("A_USDT_PERP"); barePe.A_USDT_PERP.push({ t: T1 + ORA, c: 3 }); assert.equal(g.D.bare("A_USDT_PERP").length, 2, "ținute în memorie pe tură");
    await g.D.cereBare(["A_USDT_PERP"], true); assert.equal(g.D.bare("A_USDT_PERP").length, 3, "după cerere, recitite"); } finally { fs.rmSync(g.dir, { recursive: true, force: true }); }
  const h = disc({ barePe: { B_USDT_PERP: [{ t: T0, c: 1 }, { t: GATA + 90 * 60000, c: 2 }] } }); try { assert.deepEqual(h.D.bare("B_USDT_PERP").map((x) => x.c), [1], "bara în curs (se închide după ceas) nu intră"); } finally { fs.rmSync(h.dir, { recursive: true, force: true }); }
});
/* tura de sugestii, cu o lume falsă: 60 de tickere, porn = 2 notări, istoricul gol */
function tura(o = {}) {
  const trimise = [], stare = o.stare || {}, reg = {}, jur = [];
  const tickers = o.tickers || COS.map((s, i) => ({ symbol: s, close: "100", amount: String(1e6 * (100 - i)) }));
  const T = o.T || disc({ dir: o.dir }).D;
  const d = { acum: o.acum || T0 + 5 * 60000, zi: ZI0, ora: 8, stare, scrieStare: (st) => Object.assign(stare, st),
    Reveniri: { REGULI: { moneda: {} }, puncte: () => ({}), dovada: () => null, dovadaBoti: () => ({ revenire: null, short: null }), urmarire: () => ({ n: 0 }) },
    Idei: { reveniriBoti: () => [], shortBoti: () => [], ideiBoti: () => [{ simbol: "C59_USDT_PERP", dir: "long", pret: 1 }, { simbol: "C00_USDT_PERP", dir: "short", pret: 1 }] },
    G: { agrega: () => [] }, simboluriDepozit: () => [], bare1h: () => [], boti: async () => [],
    cere: async (u) => (/sugestii/.test(u) ? { istoric: [] } : /clasament/.test(u) ? { clasament: { monede: [] } } : { data: { tickers } }),
    trimite: o.trimite || (async (u, c) => { trimise.push([u, c]); return { ok: true }; }), jurnal: (...a) => jur.push(a.join(" ")),
    registru: { citeste: (k) => reg[k] || null, scrie: (k, r) => { reg[k] = r; } }, toataLista: o.faraTL ? undefined : T };
  return { d, trimise, stare, reg, jur, T };
}
await test("🔑 T1 tura: după trimiterea reușită, coșul zilei (top după volum, ora tickerului) și notările porn se scriu O dată; reluarea în aceeași zi nu-l rescrie", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "proba-v100405-t-")), { G, GC } = proaspete();
  try {
    const T = TLD.depoziteToataLista({ dir, fs, path, scrieAtomic: scrieAt, copieBak: bak, citesteCuBak: cuBak, ceas: () => T0 + 7 * 60000, klines: async () => [], citesteBare: () => null,
      lacat: { ia: () => true, lasa: () => {} }, simboluri: async () => [], GC, G, EXCLUSE, jurnal: () => {} });
    const w = tura({ T }); await TS.turaSugestii(w.d);
    const f = JSON.parse(fs.readFileSync(path.join(dir, ZI0 + ".json"), "utf8"));
    assert.equal(f.zi, ZI0); assert.equal(f.la, T0 + 7 * 60000, "ora tickerului (ceasul), nu începutul turei"); assert.equal(f.sursa, "pionex"); assert.equal(f.simboluri.length, 60); assert.equal(f.simboluri[0], "C00_USDT_PERP");
    assert.deepEqual(f.notari, [{ simbol: "C59_USDT_PERP", dir: "long" }, { simbol: "C00_USDT_PERP", dir: "short" }]);
    delete w.stare.zi; const w2 = tura({ T }); w2.d.Idei.ideiBoti = () => [{ simbol: "C10_USDT_PERP", dir: "long", pret: 1 }]; Object.assign(w2.stare, {}); await TS.turaSugestii(w2.d);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, ZI0 + ".json"), "utf8")).notari.map((x) => x.simbol), ["C59_USDT_PERP", "C00_USDT_PERP"], "nu s-a rescris");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
await test("🔑 T2 tura: trimiterea picată ⇒ niciun fișier de coș; tickere puține (sub 50 în coș) ⇒ niciun fișier, spus în jurnal; fără toataLista ⇒ ca în v100.404", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "proba-v100405-t-")), { G, GC } = proaspete();
  const T = TLD.depoziteToataLista({ dir, fs, path, scrieAtomic: scrieAt, copieBak: bak, citesteCuBak: cuBak, ceas: () => T0, klines: async () => [], citesteBare: () => null, lacat: { ia: () => true, lasa: () => {} }, simboluri: async () => [], GC, G, EXCLUSE, jurnal: () => {} });
  try {
    const w = tura({ T, trimite: async () => { throw new Error("fetch failed"); } }); await assert.rejects(TS.turaSugestii(w.d)); assert.equal(fs.existsSync(path.join(dir, ZI0 + ".json")), false);
    const p = tura({ T, tickers: COS.slice(0, 40).map((s) => ({ symbol: s, close: "1", amount: "5" })) }); await TS.turaSugestii(p.d);
    assert.equal(fs.existsSync(path.join(dir, ZI0 + ".json")), false); assert.ok(p.jur.some((x) => /coșul.*sub 50/.test(x)), p.jur.join(" | "));
    const v = tura({ faraTL: true }); await TS.turaSugestii(v.d); assert.equal("pornTot" in v.trimise[0][1].urmarire, false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
await test("🔑 T3 tura: urmărirea „toată lista” pleacă în ACEEAȘI trimitere (urmarire.pornTot), cu registrul ei (cheia pornTot); barele lipsă cerute întâi; o cerere care crapă nu oprește tura", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "proba-v100405-t-")), { G, GC } = proaspete(), cerute = [];
  const barePe = Object.fromEntries(COS.map((s) => [s, bareDe(R(s)).map((b) => ({ time: b.t, open: b.c, high: b.c, low: b.c, close: b.c }))]));
  delete barePe.C05_USDT_PERP;
  try {
    scrieAt(path.join(dir, ZI0 + ".json"), fis([{ simbol: "C59_USDT_PERP", dir: "long" }]));
    const T = TLD.depoziteToataLista({ dir, fs, path, scrieAtomic: scrieAt, copieBak: bak, citesteCuBak: cuBak, ceas: () => GATA + 3 * ORA, klines: async (s) => { cerute.push(s); if (s === "C05_USDT_PERP") return []; return [{ time: 1, close: 1 }];},
      citesteBare: (s) => (barePe[s] ? { inchise: barePe[s] } : null), lacat: { ia: () => true, lasa: () => {} }, simboluri: async () => [], GC, G, EXCLUSE, jurnal: () => {} });
    const w = tura({ T, acum: GATA + 3 * ORA }); w.d.zi = "2026-12-17"; await TS.turaSugestii(w.d);
    assert.deepEqual(cerute, ["C05_USDT_PERP"], "doar C05 lipsea"); const u = w.trimise[0][1].urmarire.pornTot;
    assert.ok(u && u.vf, JSON.stringify(u)); assert.equal(u.zile, 1, "C05 cerută după t1 și fără bare ⇒ iese din coș, ziua se judecă"); assert.equal(u.peZile[0].rang, 1);
    assert.ok(w.reg.pornTot && w.reg.pornTot.f.length === 1, JSON.stringify(w.reg)); assert.equal(w.reg.porn2 && w.reg.porn2.f.length, 0, "porn2 are registrul lui, neatins de pornTot");
    assert.equal(T.judecate()[ZI0] && T.judecate()[ZI0].gata, true, "revizia 05.12: ziua judecată s-a înghețat pe disc (judecate.json)");
    const r = tura({ T: Object.assign({}, T, { cereBare: async () => { throw new Error("crapă"); } }), acum: GATA + 3 * ORA }); r.d.zi = "2026-12-18"; await TS.turaSugestii(r.d);
    assert.ok(r.trimise[0][1].urmarire.pornTot, "tura a mers mai departe"); assert.ok(r.jur.some((x) => /toată lista: barele/.test(x)), r.jur.join(" | "));
    /* fără tickere în tură: cererile pleacă, dar ora nu se notează (reteaOk = false) */
    const reteaVazuta = []; const q = tura({ T: Object.assign({}, T, { cereBare: async (l, ok) => { reteaVazuta.push(ok); return {}; } }), acum: GATA + 3 * ORA, tickers: [] }); q.d.zi = "2026-12-19"; await TS.turaSugestii(q.d);
    assert.deepEqual(reteaVazuta, [false, false], "ambele cereri (ieșiri și intrări) fără tickere");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
await test("🔑 T5 (revizia 05.12) tura cere întâi ieșirile (cu ora), apoi intrările lipsă (fără oră), în plafonul comun de 150; ziua judecată se îngheață prin TL.ingheata", async () => {
  const apeluri = [], ing = [], f = fis([{ simbol: "C59_USDT_PERP", dir: "long" }]);
  const T = { zile: () => [f], bare: (s) => (s === "C07_USDT_PERP" ? [] : bareDe(R(s))), cerut: () => 0, cereBare: async (...a) => { apeluri.push(a); return {}; }, citeste: () => true, scrie: () => false,
    judecate: () => ({}), ingheata: (zi, z) => ing.push(zi), ceas: () => T0 + 2 * ORA, simboluri: async () => [] };
  const w = tura({ T, acum: T0 + 2 * ORA }); w.d.zi = "2026-12-11"; await TS.turaSugestii(w.d);
  assert.equal(apeluri.length, 2, JSON.stringify(apeluri)); assert.deepEqual(apeluri[0][0], []); assert.deepEqual(apeluri[1][0], ["C07_USDT_PERP"]); assert.equal(apeluri[1][1], true); assert.equal(apeluri[1][2], true, "intrările fără oră");
  const T2 = Object.assign({}, T, { ceas: () => GATA + ORA }), w2 = tura({ T: T2, acum: GATA + ORA }); w2.d.zi = "2026-12-18"; apeluri.length = 0; T2.bare = (s) => bareDe(R(s)); await TS.turaSugestii(w2.d);
  assert.deepEqual(ing, [ZI0], "ziua gata s-a înghețat");
  /* plafonul comun: 60 de ieșiri (ziua A) + intrările zilei B (150 de monede) ⇒ a doua cerere are 90 */
  const ZB = "2026-12-14", fB = fis([], { zi: ZB, la: Date.parse(ZB + "T06:00:00Z") - 600000, simboluri: Array.from({ length: 150 }, (_, i) => "M" + i + "_USDT_PERP") }), ap = [];
  const T3p = Object.assign({}, T, { zile: () => [fis([]), fB], bare: () => [], ceas: () => GATA, cereBare: async (...a) => { ap.push(a[0].length); return {}; } });
  const w3 = tura({ T: T3p, acum: GATA }); w3.d.zi = "2026-12-17"; await TS.turaSugestii(w3.d); assert.deepEqual(ap, [60, 90], "150 de cereri în total pe tură");
  /* ziua înghețată se folosește la judecată, fără bare */
  let zz = null; RTL.urmarireRang([f], Object.assign(lume(), { laJudecata: (zi, z) => { zz = z; } }));
  const T4p = Object.assign({}, T, { zile: () => [f], bare: () => [], ceas: () => GATA + 30 * 86400000, judecate: () => ({ [ZI0]: zz }) });
  const w4 = tura({ T: T4p, acum: GATA + 30 * 86400000 }); w4.d.zi = "2027-01-16"; await TS.turaSugestii(w4.d); assert.equal(w4.trimise[0][1].urmarire.pornTot.zile, 1, "ziua înghețată judecată");
});
await test("🔑 T4 porn2 neatins: linia lui din tură e aceeași, iar urmarireFixa / alegePorn / verdict-ferestre n-au nicio schimbare față de v100.404", () => {
  const s = citeste("scripts", "lib", "tura-sugestii.mjs");
  assert.ok(s.includes('  urm.porn = urmarireFixa(pa.nou, { zile: 7, cost: 0.001, bare1h: bare1hO, toate: d.simboluriDepozit(), acum: d.acum, ...registruPe(d, "porn2") });'), "linia porn2");
  const fn = (src, nume) => { const i = src.indexOf("export function " + nume + "("); assert.ok(i >= 0, nume); let a = 0, j = src.indexOf("{", i); for (; j < src.length; j++) { if (src[j] === "{") a++; else if (src[j] === "}" && --a === 0) break; } return src.slice(i, j + 1); };
  const amprenta = (t) => { let h = 0; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 31) + t.charCodeAt(i)) | 0; return h; };
  assert.deepEqual([amprenta(fn(s, "urmarireFixa")), amprenta(fn(s, "alegePorn")), amprenta(citeste("scripts", "lib", "verdict-ferestre.mjs"))], AMPRENTE_PORN2, "porn2 s-a schimbat");
});

await test("🔑 C1 colectorul: tura de sugestii primește toataLista (obiect nou pe tură); barele din data/pionex-1h prin klines1hDisc; lacătul = osciloStare.inLucru; nimic în data/retea/ore sau data/istoric-1h", () => {
  const c = citeste("scripts", "colector.mjs").replace(/\r\n/g, "\n");
  assert.match(c, /\n      toataLista: toataListaTura\(\) \}\);/, "toataLista în apelul turei");
  const i = c.indexOf("function toataListaTura()"); assert.ok(i > 0); const f = c.slice(i, c.indexOf("\nasync function turaSugestiiColector", i));
  assert.match(f, /dir: TOATA_LISTA_DIR/); assert.match(f, /klines: \(s\) => klines1hDisc\(s\)/); assert.match(f, /path\.join\(DATA, "pionex-1h", /);
  assert.match(f, /ia: \(\) => \{ if \(osciloStare\.inLucru\) return false; osciloStare\.inLucru = true; return true; \}/); assert.match(f, /lasa: \(\) => \{ osciloStare\.inLucru = false; \}/);
  assert.doesNotMatch(f, /RETEA_ORE|ORE_DIR|reteaFis|fisOre|istoric-1h/, "toată lista nu scrie / citește depozitul porn2");
  assert.match(c, /var TOATA_LISTA_DIR = path\.join\(DATA, "toata-lista"\);/); assert.ok(Number((/const VERSIUNE_COLECTOR = "v101\.(\d+)";/.exec(c) || [])[1]) >= 221, "colectorul de la v101.221 în sus (v100.406)");
});

await test("🔑 U1 ruta: urmarire.pornTot se păstrează curățat (vf, numerele, peZile ≤ 60 cu zi/n/rang, textul ≤ 600); fără pornTot ⇒ cheia lipsește; porn rămâne cum era", async () => {
  const TOKEN = "proba-token-v100405-abc", kv = new Map(), ENV = { APP_API_TOKEN: TOKEN, ISTORIC: { get: async (k) => (kv.has(k) ? kv.get(k) : null), put: async (k, v) => { kv.set(k, v); } } };
  const m = await import("../functions/api/istoric-bot.js");
  const post = (corp) => m.onRequestPost({ request: new Request("https://exemplu.test/api/istoric-bot?action=sugestii", { method: "POST", headers: { authorization: "Bearer " + TOKEN, origin: "https://exemplu.test", "cf-connecting-ip": "10.96.4.5", "content-type": "application/json" }, body: JSON.stringify(corp) }), env: ENV });
  const pz = Array.from({ length: 70 }, (_, i) => ({ zi: new Date(Date.UTC(2026, 11, 10) + i * ZI).toISOString().slice(0, 10), n: 2, rang: 0.61, rau: "x" })).concat([{ zi: "nu", n: 1, rang: 1 }]);
  const tot = { vf: { ferestre: 3, nVerdict: 26, medie: 0.08, sd: 0.1, t: 1.2, verdict: "inventat", x: 1 }, n: 7, zile: 3, judecate: 7, faraBare: 1, delistate: 2, cosTarziu: 1, cosSubtire: 0, goale: 0, inAsteptare: 1, prima: "2026-12-10", peZile: pz, text: "T".repeat(900), secret: "nu" };
  const r = await post({ la: 1, zi: "2026-12-20", urmarire: { porn: { n: 3, text: "porn2" }, pornTot: tot }, noi: [] }); assert.equal(r.status, 200, await r.clone().text());
  const u = JSON.parse(kv.get("sugestii")).urmarire.pornTot;
  assert.deepEqual(Object.keys(u).sort(), ["cosSubtire", "cosTarziu", "delistate", "faraBare", "goale", "inAsteptare", "judecate", "n", "peZile", "prima", "text", "vf", "zile"].sort());
  assert.equal(u.vf.verdict, null, "verdict necunoscut ⇒ null"); assert.equal(u.vf.ferestre, 3); assert.equal(u.vf.x, undefined); assert.equal(u.peZile.length, 60); assert.deepEqual(u.peZile[59], { zi: pz[69].zi, n: 2, rang: 0.61 });
  assert.equal(u.text.length, 600); assert.equal(u.delistate, 2); assert.equal(u.prima, "2026-12-10"); assert.equal(JSON.parse(kv.get("sugestii")).urmarire.porn.text, "porn2");
  await post({ la: 1, zi: "2026-12-21", urmarire: { porn: { n: 1 } }, noi: [] }); assert.equal("pornTot" in JSON.parse(kv.get("sugestii")).urmarire, false);
  await post({ la: 1, zi: "2026-12-22", urmarire: { pornTot: { prima: "<script>", peZile: "x", vf: 5 } }, noi: [] });
  const v = JSON.parse(kv.get("sugestii")).urmarire.pornTot; assert.equal(v.prima, null); assert.deepEqual(v.peZile, []); assert.equal(v.vf, null);
});

/* ── Task 6: pagina Sugestii (celula „Pe ce aș porni” și fișa) ── */
const vm = await import("node:vm");
function ecranSug() {
  const ctx = { console, escapeHtml: (s) => String(s), getJSON: async () => ({}), navTo() {}, setTimeout, clearTimeout, Date, Math, JSON, Object, Array, Number, String, RegExp, Intl, isFinite, isNaN, Promise, TextRo: globalThis.TextRo, window: null };
  vm.createContext(ctx);
  vm.runInContext(lib("sugestii-ecran.js") + "\nthis.sugVerdicteHtml = sugVerdicteHtml; this.sugFisa = sugFisa; this.sugUrmPorn = sugUrmPorn; this.sugVerdictEt = sugVerdictEt; this.sugContrazic = typeof sugContrazic === 'function' ? sugContrazic : null;", ctx, { filename: "sugestii-ecran.js" });
  return ctx;
}
const ACUMP = Date.UTC(2026, 11, 20, 9);
const vfDe = (verdict, ferestre) => ({ ferestre: ferestre == null ? 26 : ferestre, nVerdict: 26, medie: 0.01, sd: 0.02, t: verdict === "mai bine" ? 2.4 : verdict === "mai slab" ? -2.3 : 0.4, verdict });
const smDe = (porn, tot) => ({ sugMonede: { sugestii: { urmarire: Object.assign({ porn, pornScor: { n: 3, text: "vechi" } }, tot === undefined ? {} : { pornTot: tot }) } } });
const PORN2 = (v) => ({ n: 12, text: "Pe zile: 6 zile · porn2", vf: vfDe(v || "prea devreme", v ? 26 : 4) });
const TOT = (v, o) => Object.assign({ n: 9, zile: 4, judecate: 9, faraBare: 0, delistate: 0, cosTarziu: 0, cosSubtire: 0, goale: 0, inAsteptare: 1, prima: "2026-12-10", peZile: [], text: "Toată lista (din 10.12.2026): 4 zile judecate · 9 notări · rangul mediu 0,58 (0,50 = ca o monedă oarecare din top 100)", vf: vfDe(v || "prea devreme", v ? 26 : 2) }, o || {});
const celulaPorn = (h) => { const i = h.indexOf('<div class="sugVerdicte"'), a = h.indexOf("<div>", i), b = h.indexOf("<div>", a + 5); return h.slice(a, b); };
const rPorn = { k: "porn:SOL", grup: "porn", s: "SOL", avert: [], x: { latime: 0.1, profitGrila: 0.005, traversariZi: 10, grile: 20, pas: 0.005, dir: "long" } };
await test("🔑 P1 pagina: fără pornTot (colectorul vechi) celula porn e cea de azi; cu pornTot apare a doua etichetă „Toată lista (top 100 Pionex)” în ACEEAȘI celulă (tot 4 celule), cu stările ei", () => {
  const c = ecranSug(); assert.equal(typeof c.sugContrazic, "function", "sugContrazic lipsește");
  const h0 = c.sugVerdicteHtml(smDe(PORN2())), p0 = celulaPorn(h0);
  assert.doesNotMatch(p0, /Toată lista/); assert.equal(c.sugUrmPorn(smDe(PORN2()).sugMonede.sugestii).tot, null);
  const h1 = c.sugVerdicteHtml(smDe(PORN2(), TOT())), p1 = celulaPorn(h1);
  assert.equal((h1.match(/class="tbEt2/g) || []).length, (h0.match(/class="tbEt2/g) || []).length + 1, "o singură etichetă în plus");
  assert.equal(h1.split('<div><span class="tbEt2">').length, h0.split('<div><span class="tbEt2">').length, "tot 4 celule");
  assert.ok(p1.startsWith(p0.slice(0, p0.lastIndexOf("</p>") + 4)), "partea porn2 a rămas neschimbată, în față");
  assert.match(p1, /<span class="tbEt2 sugTotEt">Toată lista \(top 100 Pionex\)<\/span><span class="sugVerdict sugVerdict-p">PREA DEVREME · 2 DIN 26<\/span><p class="tbSub">din 10\.12\.2026: 4 zile judecate/, "fără „Toată lista” de două ori la rând");
  assert.match(citeste("public", "app.css"), /\.sugVerdicte \.sugTotEt\{margin-top:6px\}/, "spațiul de deasupra părții noi");
  assert.match(citeste("public", "app.css"), /\.sugVerdicte \.sugTotEt~\.sugVerdict\{white-space:normal\}/, "etichetele părții noi se rup pe rânduri (la 412, „N-AM AFLAT · 26 DE FERESTRE” ieșea 27 px din celulă)");
  assert.match(celulaPorn(c.sugVerdicteHtml(smDe(PORN2(), TOT("mai bine")))), /sugVerdict-b">MAI BINE CA TOP 100</);
  assert.match(celulaPorn(c.sugVerdicteHtml(smDe(PORN2(), TOT("mai slab")))), /sugVerdict-r">MAI SLAB CA TOP 100</);
  assert.match(celulaPorn(c.sugVerdicteHtml(smDe(PORN2(), TOT("n-am aflat")))), /sugVerdict-v">N-AM AFLAT · 26 DE FERESTRE</);
  const z = celulaPorn(c.sugVerdicteHtml(smDe(PORN2(), TOT(null, { n: 0, zile: 0, judecate: 0, inAsteptare: 0, prima: null, text: "Toată lista: 0 zile" }))));
  assert.match(z, /PREA DEVREME · 2 DIN 26<\/span><p class="tbSub">rangul fiecărei notări printre monedele din top 100 Pionex, la 7 zile: începe cu notările de azi, prima judecată la 7 zile după ele<\/p>/);
  const a = celulaPorn(c.sugVerdicteHtml(smDe(PORN2(), TOT(null, { n: 0, zile: 0, judecate: 0, inAsteptare: 3, text: "x" }))));
  assert.match(a, /rangul fiecărei notări printre monedele din top 100 Pionex, la 7 zile: 3 zile notate, în așteptare \(judecata la 7 zile\)/);
  /* revizia 05.12: zile 0, dar zile pierdute (coș târziu / subțire / goale / fără bare) ⇒ textul colectorului, nu „începe cu notările de azi” */
  const pz = celulaPorn(c.sugVerdicteHtml(smDe(PORN2(), TOT(null, { n: 0, zile: 0, judecate: 0, inAsteptare: 0, cosTarziu: 1, prima: "2026-12-10", text: "Toată lista (din 10.12.2026): 0 zile judecate · 0 notări · 1 zi cu coșul luat târziu · prea devreme" }))));
  assert.match(pz, /<p class="tbSub">din 10\.12\.2026: 0 zile judecate · 0 notări · 1 zi cu coșul luat târziu · prea devreme<\/p>/); assert.doesNotMatch(pz, /începe cu notările de azi/);
  const pn = celulaPorn(c.sugVerdicteHtml(smDe(PORN2(), TOT(null, { n: 0, zile: 0, judecate: 0, inAsteptare: 0, goale: 2, prima: null, text: "Toată lista: 0 zile judecate · 2 zile fără nicio notare judecabilă" }))));
  assert.match(pn, /<p class="tbSub">0 zile judecate · 2 zile fără nicio notare judecabilă<\/p>/);
  const et = (d) => JSON.stringify(c.sugVerdictEt("porn", d));   /* alt realm (vm): comparat ca text */
  assert.equal(et(smDe(PORN2("mai bine"), TOT("mai slab"))), JSON.stringify(["MAI BINE CA PIAȚA", "b"]), "eticheta porn2 rămâne a lui");
  assert.equal(et(smDe(PORN2(), TOT("mai bine"))), et(smDe(PORN2())), "pornTot nu schimbă eticheta porn2");
});
await test("🔑 P2 „se contrazic”: doar „mai bine” față de „mai slab” (în oricare ordine) - scris pe față în celulă și în fișă, fără să aleagă singură", () => {
  const c = ecranSug();
  assert.equal(c.sugContrazic(vfDe("mai bine"), vfDe("mai slab")), true); assert.equal(c.sugContrazic(vfDe("mai slab"), vfDe("mai bine")), true);
  for (const [a, b] of [["mai bine", "mai bine"], ["mai bine", "n-am aflat"], ["prea devreme", "mai slab"], ["mai slab", "mai slab"]]) assert.equal(c.sugContrazic(vfDe(a), vfDe(b)), false, a + " / " + b);
  assert.equal(c.sugContrazic(null, vfDe("mai slab")), false); assert.equal(c.sugContrazic(vfDe("mai bine"), null), false);
  const p = celulaPorn(c.sugVerdicteHtml(smDe(PORN2("mai bine"), TOT("mai slab"))));
  assert.match(p, /<span class="sugVerdict sugVerdict-v">SE CONTRAZIC<\/span><p class="tbSub">față de piața monedelor boților tăi „mai bine”, în top 100 Pionex „mai slab” - regula scrisă pe 05\.12 ține hotărârea de toată lista<\/p>/);
  assert.doesNotMatch(celulaPorn(c.sugVerdicteHtml(smDe(PORN2("mai bine"), TOT("mai bine")))), /CONTRAZIC/);
  const f = c.sugFisa(rPorn, Object.assign(smDe(PORN2("mai slab"), TOT("mai bine")), {}), ACUMP);
  assert.ok(f.dovada.some((x) => /^Se contrazic: /.test(x)), f.dovada.join(" | "));
});
await test("🔑 P3 fișa porn: fraza „Toată lista” după porn2, nota porn2 (cifrele calibrării 05.12) mereu; fără pornTot ⇒ doar nota; restul dovezilor neatins", () => {
  const c = ecranSug();
  const f0 = c.sugFisa(rPorn, smDe(PORN2()), ACUMP), f1 = c.sugFisa(rPorn, smDe(PORN2(), TOT()), ACUMP);
  const NOTA = "Nota pentru porn2 (calibrarea din 05.12.2026, 10.000 de liste la întâmplare pe 737 de zile): față de mediana monedelor, o listă fără niciun avantaj iese în medie +2,3 pp pe o notare Long și −2,6 pp pe una Short; un verdict fals „mai bine” pe o listă numai Long în ~10% din cazuri, fals „mai slab” pe una numai Short în ~13%. Pe rang (toată lista), aceleași liste ies „mai bine” în ~2% din cazuri. De aceea hotărârea ține de toată lista.";
  assert.equal(f0.dovada[1], NOTA); assert.equal(f1.dovada[1], NOTA);
  assert.match(f1.dovada[2], /^Toată lista \(top 100 Pionex\): PREA DEVREME · 2 DIN 26 · din 10\.12\.2026: 4 zile judecate · 9 notări · rangul mediu 0,58/, "revizia 05.12: verdictul listei întregi e și în fișă");
  const fv = c.sugFisa(rPorn, smDe(PORN2("mai bine"), TOT("n-am aflat")), ACUMP); assert.match(fv.dovada[2], /^Toată lista \(top 100 Pionex\): N-AM AFLAT · 26 DE FERESTRE · /); assert.match(f1.dovada[2], /Rangul unei notări = locul monedei printre celelalte monede ale coșului zilei \(primele 100 de perpetue Pionex după volum, fără acțiuni și stabile\), pe direcția ei, la 7 zile, după 0,1%: 0,50 = ca o monedă oarecare, 1 = cea mai bună\./);
  assert.equal(f1.dovada.length, f0.dovada.length + 1); assert.deepEqual(f1.dovada.slice(3), f0.dovada.slice(2), "restul dovezilor neschimbat");
  assert.ok(/^Regula de la 16\.11/.test(f0.dovada[0]));
});

await test("V1 versiunile: Radar de la v100.405 în sus (versiune.js, package.json + lanțul de probe, index.html ×4, sw.js, BUILD_INFO li405 înaintea lui li404), colector de la v101.221 în sus", () => {
  /* v100.406: „de la … în sus” (Radarul a urcat la v100.406, colectorul la v101.222), ca P11 din proba v100.404 */
  const v = /export const VERSIUNE = "v100\.(\d+)";/.exec(citeste("functions", "_shared", "versiune.js")); assert.ok(v && Number(v[1]) >= 405, "versiune.js");
  const p = JSON.parse(citeste("package.json")); assert.ok(Number(p.version.split(".")[1]) >= 405, p.version); assert.equal(p.scripts["test:v100405"], "node scripts/proba-v100405.mjs"); assert.match(p.scripts.test, /npm run test:v100404 && npm run test:v100405/);
  const H = citeste("public", "index.html"), hv = H.match(/v100\.\d{3}\b/g) || []; assert.ok(hv.length >= 4 && hv.every((x) => Number(x.slice(5)) >= 405), hv.join(" ")); assert.doesNotMatch(H, /v100\.404/);
  const s = /^const CACHE="crypto-radar-v100-(\d+)";/m.exec(citeste("public", "sw.js")); assert.ok(s && Number(s[1]) >= 405, "sw.js");
  const Bs = citeste("BUILD_INFO.json"), B = JSON.parse(Bs); assert.ok(Number(String(B.version).slice(5)) >= 405, B.version); assert.ok(B.li405 && B.li405.length > 300); assert.ok(Bs.indexOf('"li405"') < Bs.indexOf('"li404"'));
  const c = /const VERSIUNE_COLECTOR = "v101\.(\d+)";/.exec(citeste("scripts", "colector.mjs")); assert.ok(c && Number(c[1]) >= 221, "colector");
});

console.log(`\n${teste - picate}/${teste} trecute`);
if (picate) process.exitCode = 1;
