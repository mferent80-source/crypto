// Proba v100.403 (02.12.2026, el: „in radar vreau sa pui in sugestii cu scor de la 1-10 primele 20 de monezi in trend puternic de pe pionex si directia lui”):
//   A. formulele (public/lib/trend-puternic.js) + funcțiile pure ale studiului + înghețarea; T. tura (scripts/lib/tura-trend-puternic.mjs) într-o lume
//   prefăcută; E. legarea în colector; C. ruta; B. pagina Sugestii (grupul trp); V. versiunea
import "./lib/text-ro-global.mjs";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mulberry32 } from "./lib/mc-regim.mjs";
import { cuTablou } from "./lib/sursa-app.mjs";
const RAD =path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const citeste = (...p) => fs.readFileSync(path.join(RAD, ...p), "utf8");
let teste = 0, picate = 0;
async function test(nume, f) { teste++; await Promise.resolve().then(f).then(() => console.log(`  ok   ${nume}`)).catch((e) => { picate++; console.log(`  PICA ${nume}\n       ${String(e && e.stack || e).split("\n").slice(0, 3).join(" | ").slice(0, 600)}`); }); }
const plain = (o) => JSON.parse(JSON.stringify(o));
const aproape = (a, b, tol, ce) => assert.ok(typeof a === "number" && Math.abs(a - b) <= tol, (ce || "valoarea") + ": " + a + " ≠ " + b + " (±" + tol + ")");
function incarca(fisiere, nume, extra) { const ctx = vm.createContext(Object.assign({ console, Math, JSON, Date, Number, String, Array, Object, Map, Set, isFinite, isNaN, Infinity, NaN }, extra || {})); for (const f of fisiere) vm.runInContext(citeste("public", "lib", f), ctx, { filename: f }); return vm.runInContext(nume, ctx); }
let TP_ = null, MB_ = null; const TP = () => TP_ || (TP_ = incarca(["trend-puternic.js"], "TrendPuternic")); const MB = () => MB_ || (MB_ = incarca(["monede-bot.js"], "MonedeBot"));
const H4 = 14400000, ZI = 86400000, ACUM = Date.UTC(2026, 11, 2, 9, 30), T0 = Date.UTC(2026, 11, 2, 4), S10 = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
/* bare ca pe disc (șiruri), închise până la bara T0 inclusiv; mulberry32, deriva pe bară */
function serie(n, samanta, deriva, capT) { const r = mulberry32(samanta), o = []; let c = 100; const T = capT == null ? T0 : capT; for (let i = 0; i < n; i++) { const c0 = c; c = c * (1 + deriva + (r() - 0.5) * 0.03); o.push({ time: T - (n - 1 - i) * H4, open: String(c0), high: String(Math.max(c0, c) * 1.004), low: String(Math.min(c0, c) * 0.996), close: String(c), volume: String(1000 + Math.floor(r() * 1000)) }); } return o; }
/* oglinda cu 1000 (la 300 seria care urcă spre ~270 dădea închideri oglindite aproape de 0) */
const oglinda = (b) => b.map((x) => ({ time: x.time, open: String(1000 - Number(x.open)), high: String(1000 - Number(x.low)), low: String(1000 - Number(x.high)), close: String(1000 - Number(x.close)), volume: x.volume }));
const mk = (sym, er14, er3, vol, lipsa) => ({ sym: sym + "_USDT_PERP", vol, m: lipsa ? { lipsa } : { er14, er3, r14: er14 / 2, r3: er3 / 2, amp: 0.05, pret: 1, bara: T0, n: 85 } });

console.log("\nA · formulele, studiul, înghețarea");

await test("A1 er = MonedeBot.er pe 200 de serii mulberry32", () => {
  const r = mulberry32(403);
  for (let i = 0; i < 200; i++) { const c = []; let x = 100; for (let k = 0; k < 85; k++) { x *= 1 + (r() - 0.5) * 0.04; c.push(x); } assert.equal(TP().er(c), MB().er(c)); }
  assert.equal(TP().er([5]), null); assert.equal(TP().er([5, 5, 5]), 0);
});

await test("A2 inchise: numere din șiruri, doar barele cu t + 4 h ≤ acum, crescător, fără dubluri (ultima câștigă), fără bare nefinite", () => {
  const intrare = [{ time: T0, close: "2", open: "1", high: "3", low: "1", volume: "x" }, { time: T0 - H4, open: "1", high: "1", low: "1", close: "1", volume: "5" }, { time: T0, open: "1", high: "3", low: "1", close: "2.5", volume: "7" },
    { time: T0 + H4, open: "9", high: "9", low: "9", close: "9", volume: "9" }, { time: T0 - 2 * H4, open: "1", high: "1", low: "1", close: "NaN", volume: "1" }, [T0 - 3 * H4, 1, 1, 1, 1.5, 2]];
  assert.deepEqual(plain(TP().inchise(intrare, ACUM)), [{ t: T0 - 3 * H4, o: 1, h: 1, l: 1, c: 1.5, v: 2 }, { t: T0 - H4, o: 1, h: 1, l: 1, c: 1, v: 5 }, { t: T0, o: 1, h: 3, l: 1, c: 2.5, v: 7 }]);
  assert.deepEqual(plain(TP().inchise(null, ACUM)), []);
});

await test("A3 masoara: forma, ER pe 85 / 19 închideri, r14, r3, prețul barei T, amplitudinea exactă", () => {
  const b = serie(100, 1, 0.002), m = TP().masoara(b, ACUM), c = b.slice(-85).map((x) => Number(x.close));
  assert.equal(m.er14, MB().er(c)); assert.equal(m.er3, MB().er(c.slice(-19))); assert.equal(m.r14, c[84] / c[0] - 1); assert.equal(m.r3, c[84] / c[66] - 1);
  assert.equal(m.pret, c[84]); assert.equal(m.bara, T0); assert.equal(m.n, 100);
  const plate = []; for (let i = 0; i < 85; i++) plate.push({ time: T0 - (84 - i) * H4, open: "100", high: "101", low: "99", close: "100", volume: "1" });
  const p = TP().masoara(plate, ACUM); aproape(p.amp, 0.02, 1e-12, "amp"); assert.equal(p.er14, 0); assert.equal(p.r14, 0);
});

await test("A4 bara în formare nu mută nimic", () => {
  const b = serie(100, 1, 0.002);
  assert.deepEqual(plain(TP().masoara(b.concat([{ time: T0 + H4, open: "1", high: "1e9", low: "0.0001", close: "1e9", volume: "1" }]), ACUM)), plain(TP().masoara(b, ACUM)));
});

await test("A5 regula golurilor (Review Focus 1): gol ⇒ „bare lipsă”, puține ⇒ „bare puține”, fără bara T ⇒ „în urmă”", () => {
  const b = serie(100, 1, 0.002);
  assert.deepEqual(plain(TP().masoara(b.filter((x, i) => i !== 90), ACUM)), { lipsa: "bare lipsă" });
  assert.deepEqual(plain(TP().masoara(b.slice(-84), ACUM)), { lipsa: "bare puține" });
  assert.deepEqual(plain(TP().masoara(b.slice(0, -1), ACUM)), { lipsa: "în urmă" });
  assert.deepEqual(plain(TP().masoara([], ACUM)), { lipsa: "bare puține" });
});

await test("A6 simetria: seria oglindită dă același scor și partea opusă", () => {
  const b = serie(100, 7, 0.01), m1 = TP().masoara(b, ACUM), m2 = TP().masoara(oglinda(b), ACUM);
  assert.ok(m1.er14 > 0.8, "seria de probă trebuie să treacă de scorul 8: er14 = " + m1.er14);
  assert.ok(Math.abs(m2.er14 + m1.er14) < 1e-12); assert.equal(TP().scor(Math.abs(m2.er14), S10), TP().scor(Math.abs(m1.er14), S10));
  const l1 = plain(TP().lista([{ sym: "XYZ_USDT_PERP", vol: 5e6, m: m1 }], S10).lista), l2 = plain(TP().lista([{ sym: "XYZ_USDT_PERP", vol: 5e6, m: m2 }], S10).lista);
  assert.equal(l1.length, 1); assert.equal(l2.length, 1); assert.equal(l1[0].parte, "long"); assert.equal(l2[0].parte, "short"); assert.equal(l1[0].scor, l2[0].scor);
});

await test("A7 marginile scorului: egal cu pragul urcă", () => {
  const s = (a, sc) => TP().scor(a, sc);
  assert.equal(s(0.05, S10), 1); assert.equal(s(0.1, S10), 2); assert.equal(s(0.0999999, S10), 1); assert.equal(s(0.45, S10), 5); assert.equal(s(0.9, S10), 10); assert.equal(s(1, S10), 10);
  assert.equal(s(NaN, S10), null); assert.equal(s(0.5, null), null);
});

await test("A8 lista: ordinea |ER 14 z| apoi simbolul; scorMin, volMin, întoarcerea pe 3 z, ER 0, plafonul 20", () => {
  const intrare = [mk("AAA", 0.85, 0.2, 5e6), mk("BBB", -0.85, -0.1, 5e6), mk("CCC", 0.95, 0, 5e6), mk("DDD", 0.75, -0.01, 5e6), mk("EEE", 0.65, 0.3, 5e6), mk("FFF", 0.9, 0.3, 999999), mk("GGG", 0, 0, 5e6), mk("HHH", 0, 0, 5e6, "bare lipsă")];
  const r = plain(TP().lista(intrare, S10));
  assert.deepEqual(r.lista.map((x) => x.s + ":" + x.parte + ":" + x.scor), ["CCC:long:10", "AAA:long:9", "BBB:short:9"]);
  assert.equal(r.nPuternice, 3); assert.equal(r.nMasurate, 7); assert.equal(r.nLipsa, 1);
  assert.deepEqual(Object.keys(r.lista[0]).sort(), ["amp", "bara", "er14", "er3", "parte", "pret", "r14", "r3", "s", "scor", "sym", "vol"]);
  const multe = []; for (let i = 0; i < 23; i++) multe.push(mk("M" + String(i).padStart(2, "0"), 0.8 + i * 0.005, 0.1, 5e6));
  const r2 = plain(TP().lista(multe, S10)); assert.equal(r2.lista.length, 20); assert.equal(r2.nPuternice, 23); assert.equal(r2.lista[0].s, "M22");
});

await test("A9 trunchierea și viitorul stricat: același acum dă aceeași măsură și aceeași listă", () => {
  const b = serie(300, 9, 0.003, T0), rk = mulberry32(91), rr = mulberry32(92);
  for (let j = 0; j < 20; j++) {
    const k = Math.floor(rk() * 201), acum = T0 - k * H4 + 30 * 60000;
    const taiate = b.filter((x) => x.time + H4 <= acum);
    const stricate = b.map((x) => x.time + H4 <= acum ? x : { time: x.time, open: String(rr() * 1e6), high: String(rr() * 1e6), low: String(rr()), close: String(rr() * 1e6), volume: String(rr() * 1e9) });
    const m = plain(TP().masoara(b, acum));
    assert.deepEqual(plain(TP().masoara(taiate, acum)), m, "trunchierea la k = " + k); assert.deepEqual(plain(TP().masoara(stricate, acum)), m, "viitorul stricat la k = " + k);
    const L = (bb) => plain(TP().lista([{ sym: "XYZ_USDT_PERP", vol: 5e6, m: TP().masoara(bb, acum) }], S10));
    assert.deepEqual(L(taiate), L(b)); assert.deepEqual(L(stricate), L(b));
  }
});

await test("A10 cuantilaT exactă (§6.4)", () => {
  const q = (p, df) => TP().cuantilaT(p, df);
  aproape(q(0.9875, 25), 2.3846, 5e-4, "t(0,9875; 25)"); aproape(q(0.9875, 50), 2.3109, 5e-4, "t(0,9875; 50)"); aproape(q(0.975, 25), 2.0595, 5e-4, "t(0,975; 25)");
  aproape(q(0.80, 25), 0.8562, 5e-4, "t(0,80; 25)"); aproape(q(0.0125, 25), -2.3846, 5e-4, "t(0,0125; 25)");
  aproape(q(0.9875, 1000), TP().PRAGURI.z9875, 0.005, "t(0,9875; 1000) față de z");
  assert.ok(Number.isNaN(q(1.2, 5))); assert.ok(Number.isNaN(q(0.9, 0)));
});

await test("A11 raport față de calculul de mână (§6.5)", () => {
  const cl = [{ s: 0.03, n: 3 }, { s: -0.01, n: 2 }, { s: 0.02, n: 4 }, { s: 0, n: 1 }, { s: 0.05, n: 5 }], R = (x, p) => plain(TP().raport(x, p));
  const a = R(cl); aproape(a.est, 0.006, 1e-12, "est"); aproape(a.se, 0.0024495, 1e-7, "se"); aproape(a.lo, -0.002562, 1e-6, "lo"); aproape(a.hi, 0.014562, 1e-6, "hi"); assert.equal(a.k, 5); assert.equal(a.n, 15);
  assert.deepEqual(R(cl.concat([{ s: 0, n: 0 }])), a);
  const b = R(cl, 0.975); aproape(b.lo, -0.0008009, 1e-6, "lo 95%"); aproape(b.hi, 0.0128009, 1e-6, "hi 95%");
  const c = R(cl.slice(0, 3)); assert.equal(c.k, 3); aproape(c.est, 0.0044444, 1e-7, "est k=3"); aproape(c.se, 0.0034413, 1e-7, "se k=3"); assert.equal(c.lo, null); assert.equal(c.hi, null);
  assert.equal(TP().raport([{ s: 1, n: 1 }]), null);
});

await test("A12 tabelul verdictelor (design §8)", () => {
  const Ep = { est: 0.003, lo: 0.001, hi: 0.005 }, En = { est: -0.003, lo: -0.005, hi: -0.001 }, E0 = { est: 0.001, lo: -0.001, hi: 0.003 }, Mp = { est: 0.002, lo: 0.0005, hi: 0.004 }, M0 = { est: 0, lo: -0.001, hi: 0.001 }, Mn = { est: 0.001, lo: null, hi: null };
  const v = (...a) => TP().verdict(...a);
  assert.equal(v(Ep, Mp, { est: 0.002 }), "merge"); assert.equal(v(Ep, M0, { est: 0.002 }), "ajuta-dar-pierde"); assert.equal(v(Ep, Mn, { est: 0.002 }), "n-am-aflat");
  assert.equal(v(Ep, Mp, { est: -0.001 }), "n-am-aflat"); assert.equal(v(En, M0, { est: -0.002 }), "nu-ajuta"); assert.equal(v(En, M0, { est: 0.002 }), "n-am-aflat");
  assert.equal(v(E0, Mp, { est: 0.002 }), "n-am-aflat"); assert.equal(v(null, null, null), "n-am-aflat");
  assert.equal(v(E0, Mp, { est: 0.002 }, 0.01), "merge"); assert.equal(v(E0, Mp, { est: 0.002 }, 0.03), "n-am-aflat");
});

await test("A13 putere pe valori știute (§6.6; χ² Wilson–Hilferty: 40,6489 și 13,1060 la 25)", () => {
  const P = (...a) => plain(TP().putere(...a));
  const a = P(0.001, 26, 26, 0.0013); aproape(a.mde, 0.0032408, 1e-6, "mde"); aproape(a.lo, 0.0025416, 1e-6, "lo"); aproape(a.hi, 0.004476, 1e-6, "hi"); assert.equal(a.poate, "nu");
  const b = P(0.0004, 26, 26, 0.0013); aproape(b.mde, 0.0012963, 1e-6, "mde b"); assert.equal(b.poate, "la-limita");
  const c = P(0.00025, 26, 26, 0.0013); aproape(c.mde, 0.0008102, 1e-6, "mde c"); aproape(c.hi, 0.001119, 1e-6, "hi c"); assert.equal(c.poate, "da");
  const d = P(0.001, 10, 26, 0.0013); aproape(d.mde, 0.0020099, 1e-6, "mde d"); aproape(d.lo, 0.0013826, 1e-6, "lo d"); aproape(d.hi, 0.0036869, 1e-6, "hi d"); assert.equal(d.poate, "nu");
  assert.equal(TP().putere(0, 26, 26, 0.0013), null); assert.equal(TP().putere(0.001, 4, 26, 0.0013), null);
});

await test("A14 textele mici", () => {
  const T = TP();
  assert.equal(T.eticheta("long"), "Long ↑"); assert.equal(T.eticheta("short"), "Short ↓"); assert.equal(T.textScor(9), "scor 9/10");
  assert.equal(T.vechime({ la: ACUM - 299 * 60000 }, ACUM).veche, false); assert.equal(T.vechime({ la: ACUM - 301 * 60000 }, ACUM).veche, true);
  assert.deepEqual(plain(T.vechime({}, ACUM)), { min: null, veche: true }); assert.equal(T.ore(301), "5 ore"); assert.equal(T.ore(45), "45 de minute");
  assert.equal(T.fundParte(0.003, "long"), -0.003); assert.equal(T.fundParte(0.003, "short"), 0.003); assert.equal(T.fundParte(null, "long"), null);
  assert.equal(T.pct1(-0.1864), "−18,6%"); assert.equal(T.pct1(0.003), "+0,3%"); assert.equal(T.pct1(null), "—"); assert.equal(T.pct1(0), "0,0%"); assert.equal(T.pct1(12.3456), "+1.234,6%");
  assert.equal(T.zec2(-0.4567), "−0,46"); assert.equal(T.zec2(0.85), "0,85"); assert.equal(T.zec2(0.8), "0,80");
  assert.equal(T.intervalScor(9, S10), "ER 14 z între 0,80 și 0,90 (pragurile probei)"); assert.equal(T.intervalScor(1, S10), "ER 14 z sub 0,10 (pragurile probei)");
  assert.equal(T.intervalScor(10, S10), "ER 14 z de la 0,90 în sus (pragurile probei)"); assert.equal(T.intervalScor(9, null), "");
  /* revizia ramurii (pagina-5): pe Short ER-ul e negativ, deci intervalul se spune cu semn, lângă „ER −0,20” din aceeași fișă */
  assert.equal(T.intervalScor(9, S10, "short"), "ER 14 z între −0,90 și −0,80 (pragurile probei)"); assert.equal(T.intervalScor(1, S10, "short"), "ER 14 z peste −0,10 (pragurile probei)");
  assert.equal(T.intervalScor(10, S10, "short"), "ER 14 z de la −0,90 în jos (pragurile probei)"); assert.equal(T.intervalScor(9, S10, "long"), T.intervalScor(9, S10));
  /* proba EXPLICIT null la toate patru: cu undefined ar citi PROBA, care după înghețare (Sarcina 3) nu mai e null */
  assert.deepEqual(plain(T.etichetaGrup(null)), ["MĂSURĂTOARE", "n"]); assert.ok(T.textDovada(9, "long", null).startsWith("Proba pe istoric: în lucru"));
  assert.equal(T.textVerdict("long", null), "Verdictul probei: în lucru."); assert.ok(T.textUrmarire(null, "long", null).startsWith("Urmărirea pe viu începe"));
});

await test("A14b verdictul unei părți fără E: proba a rulat, deci verdictul, nu „în lucru” (Review Focus 2)", () => {
  const T = TP();
  assert.equal(T.textVerdict("long", { parti: { long: { verdict: "n-am-aflat", motiv: "prea puține zile", test: { E: null, M: null, cont: null, putere: null } } } }),
    "Verdictul probei pe Long (regulile scrise înainte de cifre): N-AM AFLAT - prea puține zile.");
  assert.equal(T.textVerdict("long", { parti: {} }), "Verdictul probei: în lucru.");
  const t = T.textVerdict("long", { parti: { long: { verdict: "n-am-aflat", test: { E: { est: 0.004, lo: -0.001, hi: 0.009, k: 7 }, M: null, cont: null, putere: null } } } });
  assert.ok(t.includes("7 joi de test"), t); assert.ok(t.includes("după cost și funding — (— … —)"), t); assert.ok(!/undefined|NaN/.test(t), t);
});

await test("A14c urmărirea pe un rezumat plin: antetul pieței, puterea la 26 de ferestre, toate numărătorile", () => {
  const u = { nVerdict: 26, inAsteptare: 2, sarite: 1, nejudecate: 1, delistate: 1, coada: 3, faraPret: 2, faraPretPiata: 1, faraFunding: 1, incomplete: 2,
    long: { ferestre: 9, tranzactii: 30, nM: 28, cont: 0.6, E: { est: 0.004 }, M: { est: 0.001 }, putere: { mde: 0.0032, poate: "nu" }, verdict: { v: "merge", la: ACUM }, abatere: null } };
  const t = TP().textUrmarire(u, "long", null);
  for (const s of ["fără funding): 9 ferestre din 26", " · după cost și funding +0,1% pe 28 de tranzacții (2 fără funding complet, scoase), 60 din 100 au continuat · puterea",
    "puterea la 26 de ferestre: vede de la ~0,3%, peste efectul care ar conta (0,13%)", "verdict: MERGE (înghețat).",
    ". Pe toată urmărirea, ambele părți: 2 zile încă în așteptare (cele 7 zile, apoi prețul de ieșire și funding-ul) · 1 zi sărită (lista n-a fost notată până la 08:00 UTC)", "2 tranzacții fără preț de ieșire (scoase)",
    "1 ieșire din monede delistate (la ultima închidere de pe disc)", "o dată, o monedă a pieței fără preț de ieșire (în afara mediei pieței)",
    "3 cereri de bare pentru monedele fără bara de ieșire pe disc (de regulă ieșite din top)", "3 tranzacții fără funding complet"]) assert.ok(t.includes(s), "lipsește „" + s + "” din: " + t);
  assert.ok(!/undefined|NaN/.test(t), t);
});

await test("A14d urmărirea cu numărătorile venite ca șiruri din KV (curataBilant lasă șiruri scurte; revizia Sarcinii 7, F16): „1” + 2 nu dă „12”, „abc” nu ajunge pe ecran", () => {
  const t = TP().textUrmarire({ faraFunding: "1", incomplete: 2, nVerdict: "abc", sarite: "x", coada: "3", short: { ferestre: 3, tranzactii: 10 } }, "short", null);
  for (const s of ["3 ferestre din 26", "3 tranzacții fără funding complet", "3 cereri de bare pentru monedele fără bara de ieșire pe disc"]) assert.ok(t.includes(s), "lipsește „" + s + "” din: " + t);
  for (const rau of ["abc", "12 tranzacții", "zi sărită", "zile sărite"]) assert.ok(!t.includes(rau), "„" + rau + "” în: " + t);
  assert.ok(!/undefined|NaN/.test(t), t);
});

await test("A14f urmărirea pe parte (revizia ramurii: banii-1, pagina-2, pagina-4, pagina-7, banii-2): M și „au continuat” pe tranzacțiile cu funding complet ale ferestrelor părții, cu câte au ieșit spus lângă M; numărătorile întregii urmăriri într-o frază a lor, „pe ambele părți”; acordul la 1; zilele-monedă spuse „de N ori”; verdictul, puterea și abaterea doar cu valori adevărate", () => {
  const T = TP(), baza = { nVerdict: 26, judecate: 60, faraFunding: 51, long: { ferestre: 8, tranzactii: 16, nM: 8, cont: 0.5, E: { est: 0.004 }, M: { est: 0.084 }, P: { est: 0.01 }, piata: 0.006 }, short: { ferestre: 0, tranzactii: 0, nM: 0 } };
  const tL = T.textUrmarire(baza, "long", null), tS = T.textUrmarire(baza, "short", null);
  assert.ok(tL.includes(" · după cost și funding +8,4% pe 8 tranzacții (8 fără funding complet, scoase), 50 din 100 au continuat."), tL);
  assert.ok(tL.endsWith(". Pe toată urmărirea, ambele părți: 51 de tranzacții fără funding complet (scoase din câștigul după funding)."), tL);
  assert.ok(tS.includes("): nicio fereastră judecată încă. Pe toată urmărirea, ambele părți: 51 de tranzacții fără funding complet"), tS);
  /* nimic scos: nimic lângă M; nM lipsă, șir, negativ, peste tranzacții sau cu zecimale: nimic */
  for (const nM of [16, undefined, "8", -1, 17, 2.5]) { const t = T.textUrmarire(Object.assign({}, baza, { long: Object.assign({}, baza.long, { nM }) }), "long", null); assert.ok(t.includes(" · după cost și funding +8,4%, 50 din 100 au continuat."), nM + ": " + t); }
  const t1 = T.textUrmarire({ nVerdict: 26, faraPret: 1, delistate: 1, faraFunding: 1, faraPretPiata: 1, long: Object.assign({}, baza.long, { nM: 15 }) }, "long", null);
  for (const s of ["pe 15 tranzacții (1 fără funding complet, scoasă)", "1 tranzacție fără preț de ieșire (scoasă)", "1 ieșire din monede delistate (la ultima închidere de pe disc)",
    "1 tranzacție fără funding complet (scoasă din câștigul după funding)", "o dată, o monedă a pieței fără preț de ieșire"]) assert.ok(t1.includes(s), "lipsește „" + s + "” din: " + t1);
  /* o singură monedă nouă, numărată în 14 zile judecate: „de 14 ori”, nu „14 monede noi” */
  const t14 = T.textUrmarire({ nVerdict: 26, noiNotare: 14, faraPretPiata: 20 }, "long", null);
  assert.ok(t14.includes("de 14 ori o monedă nouă în univers la notare") && t14.includes("de 20 de ori o monedă a pieței fără preț de ieșire") && !/\d monede noi/.test(t14), t14);
  for (const v of ["toString", "constructor", "__proto__", "hasOwnProperty", { v: "constructor" }]) { const t = T.textUrmarire({ long: { ferestre: 26, tranzactii: 60, verdict: v } }, "long", null); assert.ok(!/verdict:|function|native code|\[object/.test(t), JSON.stringify(v) + ": " + t); }
  for (const pu of [{}, { poate: "nu" }, { mde: "0,1" }]) { const t = T.textUrmarire({ long: { ferestre: 26, tranzactii: 60, putere: pu } }, "long", null); assert.ok(!/puterea|~—/.test(t), JSON.stringify(pu) + ": " + t); }
  const pr = { parti: { long: { test: { M: { est: -0.027 } } } } };
  for (const ab of ["nu", 1, {}]) { const t = T.textUrmarire({ long: { ferestre: 26, tranzactii: 60, abatere: ab } }, "long", pr); assert.ok(!t.includes("se abate"), JSON.stringify(ab) + ": " + t); }
  assert.ok(T.textUrmarire({ long: { ferestre: 26, tranzactii: 60, abatere: true } }, "long", pr).includes(" · ⚠ lista pe viu se abate de la probă (proba: −2,7%)."));
  assert.ok(T.textUrmarire({ long: { ferestre: 26, tranzactii: 60, verdict: { v: "nu-ajuta" } } }, "long", null).includes(" · verdict: NU AJUTĂ (înghețat)."));
});

await test("A14g urmărirea din KV stricat (revizia reparațiilor, texte-4): tranzacții cu zecimale ⇒ nimic lângă M; „au continuat” doar între 0 și 1; puterea doar cu mde > 0 și „poate” știut; pragul verdictului e al modulului (26), nu nVerdict din KV", () => {
  const T = TP(), baza = { long: { ferestre: 8, tranzactii: 16, nM: 8, cont: 0.5, E: { est: 0.004 }, M: { est: 0.084 }, P: { est: 0.01 }, piata: 0.006 } };
  const cu = (o, u) => T.textUrmarire(Object.assign({}, u || {}, { long: Object.assign({}, baza.long, o) }), "long", null);
  for (const tr of [8.4, 16.5]) { const t = cu({ tranzactii: tr }); assert.ok(t.includes(" · după cost și funding +8,4%, 50 din 100 au continuat.") && !/fără funding complet|\d\.\d/.test(t), tr + ": " + t); }
  for (const c of [1.5, -0.2, "0,5"]) { const t = cu({ cont: c }); assert.ok(!t.includes("au continuat"), c + ": " + t); }
  assert.ok(cu({ cont: 0 }).includes(", 0 din 100 au continuat") && cu({ cont: 1 }).includes(", 100 din 100 au continuat"), "capetele 0 și 1 rămân");
  for (const pu of [{ mde: 0.003, poate: "toString" }, { mde: -0.003, poate: "da" }, { mde: 0, poate: "da" }, { mde: 0.003 }]) { const t = cu({ putere: pu }); assert.ok(!t.includes("puterea"), JSON.stringify(pu) + ": " + t); }
  assert.ok(cu({ putere: { mde: 0.003, poate: "la-limita" } }).includes(" · puterea la 26 de ferestre: vede de la ~0,3%, la limită pentru un efect de 0,13%"), "puterea bună rămâne");
  const t5 = cu({}, { nVerdict: 5 }); assert.ok(t5.includes("fără funding): 8 ferestre din 26 · ") && !t5.includes("verdictul s-a dat"), t5);
});

await test("A14e după verdict ferestrele trec de 26: „57 de ferestre (verdictul s-a dat la 26)”, nu „57 de ferestre din 26” (revizia a doua, pe viu: după ~6 luni fraza rămânea așa); la 26 și sub 26 rămâne „din 26”", () => {
  const T = TP(), u = (f) => ({ nVerdict: 26, long: { ferestre: f, tranzactii: 296, E: { est: -0.0012 }, M: { est: -0.002 }, verdict: { v: "n-am-aflat", la: ACUM }, abatere: false } });
  const t57 = T.textUrmarire(u(57), "long", null);
  assert.ok(t57.includes("fără funding): 57 de ferestre (verdictul s-a dat la 26) · 296 de tranzacții"), t57);
  assert.ok(!/ferestre din 26/.test(t57), t57);
  assert.ok(T.textUrmarire(u(27), "long", null).includes("fără funding): 27 de ferestre (verdictul s-a dat la 26) · "), "la 27");
  assert.ok(T.textUrmarire(u(26), "long", null).includes("fără funding): 26 de ferestre din 26 · "), "la 26");
  assert.ok(T.textUrmarire(u(9), "long", null).includes("fără funding): 9 ferestre din 26 · "), "sub 26");
});

await test("A15 igiena modulului: fără adrese, fără pagină, se încarcă fără TextRo, ultimul rând îl pune pe globalThis", () => {
  const src = citeste("public", "lib", "trend-puternic.js");
  for (const rau of ["https://", "wss://", "document", "window.", "fetch(", "localStorage"]) assert.ok(!src.includes(rau), "modulul conține " + rau);
  const T = incarca(["trend-puternic.js"], "TrendPuternic");
  assert.equal(T.cate(1, "monedă", "monede"), "1 monedă"); assert.equal(T.cate(20, "monedă", "monede"), "20 de monede"); assert.equal(T.cate(5, "monedă", "monede"), "5 monede");
  assert.equal(T.cate(1020, "tranzacție", "tranzacții"), "1.020 de tranzacții");
  /* rezerva fără TextRo = aceeași formă ca TextRo.cate (punctul miilor, „−”), pe toate cazurile */
  for (const n of [-1020, -3, -1, 0, 1, 2, 19, 20, 99, 100, 101, 119, 120, 1000, 1020, 12345, 1e6, NaN, "7", null]) assert.equal(T.cate(n, "monedă", "monede"), globalThis.TextRo.cate(n, "monedă", "monede"), "cate(" + n + ")");
  const randuri = src.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("//") && !l.startsWith("/*") && !l.startsWith("*"));
  assert.match(randuri[randuri.length - 1], /globalThis\.TrendPuternic = TrendPuternic;$/);
});

await test("A16 fundingFereastra: (t0, t1], ora rotunjită, acoperirea (§6.8; Review Focus 3)", () => {
  const t0 = T0 + H4, t1 = t0 + 7 * ZI, F = (r) => plain(TP().fundingFereastra(r, t0, t1));
  /* ratele de 0 la 8 h umplu fereastra (regula golului, A16b); suma vine doar din cele 4 rate cu valoare */
  const plin = []; for (let t = t0 + H4 + 8 * 3600000; t < t1; t += 8 * 3600000) plin.push([t + 2, 0]);
  const rate = [[t0 + 7, 0.001], [t0 + H4 + 5, 0.002], ...plin, [t1 + 3, 0.004], [t1 + H4, 0.5]];
  const a = F(rate); aproape(a.suma, 0.006, 1e-12, "suma"); assert.equal(a.acoperit, true);
  assert.equal(F(rate.slice(1)).acoperit, false, "fără rata de la t0");
  assert.equal(F([[t0 - 8 * 3600000, 0.001], [t0 + H4, 0.002], [t1 - 9 * 3600000, 0.001]]).acoperit, false, "fără nimic după t1 − 8 h");
  const ob = F(rate.map(([f, r]) => ({ fundingTime: String(f), fundingRate: String(r) }))); aproape(ob.suma, 0.006, 1e-12, "suma din obiecte"); assert.equal(ob.acoperit, true);
});

await test("A16b fundingFereastra: un gol (> 8 h 30 min între două rate la rând) de la ultima rată ≤ t0 la prima ≥ t1 − 8 h ⇒ neacoperit; pașii de 1 / 4 / 8 h ⇒ acoperit (revizia 02.12, constatarea 12)", () => {
  const ORA = 3600000, t0 = T0 + H4, t1 = t0 + 7 * ZI, F = (r) => plain(TP().fundingFereastra(r, t0, t1));
  const pas = (h) => { const o = []; for (let t = t0 - 8 * ORA; t <= t1 + 8 * ORA; t += h * ORA) o.push([t + 3, 0.0001]); return o; };
  for (const h of [1, 4, 8]) assert.equal(F(pas(h)).acoperit, true, "pasul de " + h + " h");
  assert.equal(TP().PRAGURI.golFunding, 8.5 * ORA);
  const r8 = pas(8), plin = F(r8), cuGol = F(r8.filter(([t]) => !(t > t0 + 2 * ZI && t < t0 + 3 * ZI)));
  assert.equal(cuGol.acoperit, false, "golul din mijloc"); assert.ok(cuGol.suma < plin.suma, "suma fără golul din mijloc e mai mică");
  assert.equal(F([[t0 - ORA, 0.001], [t1 + 30 * ZI, 0.001]]).acoperit, false, "o rată înainte și una peste o lună (exemplul reviziei)");
  assert.equal(F(r8.map(([t, r], i) => [i === 5 ? t + ORA : t, r])).acoperit, false, "9 h între două rate e gol");
  const lung = []; for (let t = t0 - 5 * ZI; t <= t1 + 8 * ORA; t += 8 * ORA) lung.push([t + 3, 0.0001]);
  assert.equal(F(lung.filter(([t]) => !(t > t0 - 4 * ZI && t < t0 - 2 * ZI)).concat([[t1 + 30 * ZI, 0.0001]])).acoperit, true, "golurile dinaintea ultimei rate ≤ t0 și de după fereastră nu contează");
  assert.equal(F(lung.filter(([t]) => t < t1 - 4 * ORA || t > t1 + 4 * ORA)).acoperit, false, "t1 cade pe o oră de funding: rata de la t1 lipsă e gol");
  assert.equal(F(r8.slice().reverse()).acoperit, true, "ratele în altă ordine"); aproape(F(r8.slice().reverse()).suma, plin.suma, 1e-15, "suma în altă ordine");
  assert.equal(F(r8.filter(([t]) => t > t1 + 4 * ORA || t < t0 + 5 * ZI)).acoperit, false, "golul de la coadă, până la prima rată ≥ t1 − 8 h");
});

await test("A17 iesireDin: bara +42 exact, altfel cea mai apropiată de dinainte (≤ 6 bare, după intrare), altfel null (§6.9)", () => {
  const b = TP().inchise(serie(60, 3, 0, T0 + 50 * H4), Infinity), C = (t) => b.find((x) => x.t === t).c, I = (bb, pl) => plain(TP().iesireDin(bb, T0, pl));
  assert.deepEqual(I(b, 0), { c0: C(T0), c1: C(T0 + 42 * H4), t0: T0 + H4, t1: T0 + 43 * H4, inapoi: 0 });
  const f42 = b.filter((x) => x.t !== T0 + 42 * H4); assert.deepEqual(I(f42, 0), { c0: C(T0), c1: C(T0 + 41 * H4), t0: T0 + H4, t1: T0 + 42 * H4, inapoi: 1 });
  assert.equal(TP().iesireDin(b.filter((x) => x.t < T0 + 36 * H4 || x.t > T0 + 42 * H4), T0, 0), null);
  assert.deepEqual(I(b, 1), { c0: C(T0 + H4), c1: C(T0 + 43 * H4), t0: T0 + 2 * H4, t1: T0 + 44 * H4, inapoi: 0 });
  assert.equal(TP().iesireDin(b.filter((x) => x.t !== T0), T0, 0), null, "fără bara de intrare");
});

/* ── studiul (Sarcina 2): funcțiile pure ale lui scripts/studiu-v100403-trend-puternic.mjs, pe o lume prefăcută ── */
const STUDIU = () => import(pathToFileURL(path.join(RAD, "scripts", "studiu-v100403-trend-puternic.mjs")).href);
let G_ = null; const G = () => G_ || (G_ = incarca(["grid-calcul.js"], "GridCalcul", { parseFloat, parseInt }));
const isoZi = (t) => new Date(t).toISOString().slice(0, 10), D0 = Date.UTC(2026, 0, 1), SMIC = [0.001, 0.002, 0.003, 0.004, 0.005, 0.006, 0.007, 0.008, 0.009];
/* o pereche ca în cache: bare [t,o,h,l,c,v] la 4 h în [de, pana), ratele Binance la 8 h (fundingTime cu +3 ms, ca pe bursă) */
function pereche(sym, de, pana, o = {}) {
  const r = mulberry32(o.samanta || 1), bare = []; let c = 100;
  for (let t = de; t < pana; t += H4) { const c0 = c; c = c * (1 + (o.deriva || 0) + (r() - 0.5) * 0.03); if (o.gol && o.gol(t)) continue; bare.push([t, c0, Math.max(c0, c) * 1.004, Math.min(c0, c) * 0.996, c, o.vol == null ? 20000 : o.vol]); }
  const rate = []; for (let t = o.fundDe == null ? de : o.fundDe; t < pana; t += 8 * 3600000) rate.push([t + 3, o.rata == null ? 0.0001 : o.rata]);
  return { pionex: sym + "_USDT_PERP", binance: sym + "USDT", bare, idx: new Map(bare.map((b, i) => [b[0], i])), rate };
}
const proiectie = (U) => ({ univ: U.univ.map((x) => ({ sym: x.sym, vol: x.vol, i: x.i, m: plain(x.m) })), motive: plain(U.motive) });
/* lumea auditului: 3 monede în sus, 3 în jos, 40 de zile de decizie de la D0 (joi), barele până la D0 + 50 z */
const lumeaAuditului = () => [0, 1, 2, 3, 4, 5].map((k) => pereche("W" + k, D0 - 20 * ZI, D0 + 50 * ZI, { samanta: 50 + k, deriva: k < 3 ? 0.004 : -0.004, rata: 0.0001 * (k + 1) }));
const zileAuditului = () => Array.from({ length: 40 }, (_, k) => D0 + k * ZI);

await test("A20 zilele: 724 de zile de decizie, mij 29.11.2025, embargoul joii de 27.11.2025, 51 + 51 de joi", async () => {
  const S = await STUDIU(), z = S.zileDecizie(), j = S.jumatati(z);
  assert.equal(z.length, 724); assert.equal(isoZi(z[0]), "2024-12-02"); assert.equal(isoZi(z[z.length - 1]), "2026-11-25");
  assert.equal(isoZi(j.mij), "2025-11-29"); assert.equal(j.expl.length, 51); assert.deepEqual(j.embargo.map(isoZi), ["2025-11-27"]); assert.equal(j.test.length, 51); assert.equal(isoZi(j.test[0]), "2025-12-04");
  assert.equal(isoZi(j.expl[0]), "2024-12-05"); assert.equal(isoZi(j.expl[j.expl.length - 1]), "2025-11-20"); assert.equal(isoZi(j.test[j.test.length - 1]), "2026-11-19");
  for (const t of j.expl.concat(j.embargo, j.test)) { assert.equal(Math.round(t / ZI) % 7, 0); assert.equal(new Date(t).getUTCDay(), 4); }
});

await test("A21 universul pe zi (§6.10): întâi locul după volumul pe 7 z, apoi ultima zi ≥ 1 M, apoi cele 85 de bare; bara de după decizie nu contează", async () => {
  const S = await STUDIU(), de = D0 - 30 * ZI, pana = D0 + 10 * ZI;
  const lume = [pereche("A", de, pana, { samanta: 1, vol: 50000, gol: (t) => t === D0 - 10 * H4 }), pereche("B", de, pana, { samanta: 2, vol: 100 }), pereche("C", de, pana, { samanta: 3 }), pereche("D", de, pana, { samanta: 4, gol: (t) => t === D0 })];
  const U = S.universZi(lume, D0, TP());
  assert.deepEqual(U.univ.map((x) => x.sym), ["C_USDT_PERP"]); assert.deepEqual(plain(U.motive), { faraBara: 1, subVolum: 1, barePutine: 0, bareLipsa: 1, inUrma: 0 });
  const stricat = lume.map((p) => { const bare = p.bare.map((b) => b[0] === D0 + H4 ? [b[0], 1, 1e9, 1, 1e9, 1e12] : b); return { ...p, bare, idx: new Map(bare.map((b, i) => [b[0], i])) }; });
  assert.deepEqual(proiectie(S.universZi(stricat, D0, TP())), proiectie(U));
});

await test("A22 tranzacția: r_preț pe ambele părți, r_tot cu funding-ul (t0, t1], funding neacoperit ⇒ r_tot null (numărat), fără ieșire ⇒ lipsește (numărat)", async () => {
  const S = await STUDIU(), P = TP().PRAGURI, de = D0 - 20 * ZI, pana = D0 + 10 * ZI;
  const C = pereche("C", de, pana, { samanta: 3, deriva: 0.01 }), C2 = pereche("CB", de, pana, { samanta: 5, deriva: 0.01, fundDe: D0 + 2 * H4 }), C3 = pereche("CC", de, D0 + 31 * H4, { samanta: 6, deriva: 0.01 });
  const z = S.zi([C, C2, C3], D0, TP(), S10, 0), x = z.monede.find((m) => m.sym === "C_USDT_PERP"), c0 = C.bare[C.idx.get(D0)][4], c1 = C.bare[C.idx.get(D0 + 42 * H4)][4];
  aproape(x.r, c1 / c0 - 1, 1e-12, "r"); const f = TP().fundingFereastra(C.rate, D0 + H4, D0 + 43 * H4); assert.equal(f.acoperit, true); aproape(x.fund, f.suma, 1e-15, "funding");
  const L = S.rezultat(x.r, x.fund, x.acoperit, 1, P), Sh = S.rezultat(x.r, x.fund, x.acoperit, -1, P);
  aproape(L.rPret, c1 / c0 - 1 - 0.0013, 1e-12, "r_preț long"); aproape(Sh.rPret, -(c1 / c0 - 1) - 0.0013, 1e-12, "r_preț short"); aproape(L.rTot, L.rPret - f.suma, 1e-12, "r_tot long"); aproape(Sh.rTot, Sh.rPret + f.suma, 1e-12, "r_tot short");
  const x2 = z.monede.find((m) => m.sym === "CB_USDT_PERP"); assert.equal(x2.acoperit, false); assert.equal(S.rezultat(x2.r, x2.fund, x2.acoperit, 1, P).rTot, null);
  assert.equal(z.numaratori.fundNeacoperit, 1); assert.equal(z.monede.find((m) => m.sym === "CC_USDT_PERP"), undefined); assert.equal(z.numaratori.faraIesire, 1);
  const tr = z.rez.long.tranz.find((t) => t.sym === "C_USDT_PERP"); assert.ok(tr, "C e în listă pe Long"); aproape(tr.rPret, L.rPret, 1e-15, "tranzacția din listă");
  aproape(z.piata.long.m, z.monede.reduce((a, m) => a + m.r, 0) / z.monede.length - 0.0013, 1e-12, "piața long = media r_preț pe universul cu ieșire");
});

await test("A22b funding-ul: semnul Pionex față de Binance se potrivește pe RATE, oră cu oră (constatarea 3); golurile Binance se numără orb (constatarea 12)", async () => {
  const S = await STUDIU(), ORA = 3600000, dir = fs.mkdtempSync(path.join(os.tmpdir(), "studiu-tp-fund-")), B = [], P = [];
  try {
    let k = 0; for (let t = D0; t <= D0 + 40 * ZI; t += 8 * ORA) { B.push([t + 3, 0.0001]); P.push([t + 5, k++ % 2 ? -0.0002 : 0.0004]); }
    fs.mkdirSync(path.join(dir, "pionex-funding")); fs.writeFileSync(path.join(dir, "harta.json"), JSON.stringify({ perechi: [{ pionex: "X_USDT_PERP", binance: "XUSDT", amount: 1 }] }));
    fs.writeFileSync(path.join(dir, "pionex-funding", "X_USDT_PERP.json"), JSON.stringify({ rate: P }));
    const v = S.verificaFunding(dir, [{ pionex: "X_USDT_PERP", binance: "XUSDT", rate: B }]);
    /* sumele pe 7 z au mereu același semn (+), deci socoteala pe sume ar fi dat 100 din 100; pe rate, jumătate */
    assert.equal(v.monede, 1); assert.ok(v.detalii[0].ore >= 100, "orele comune: " + v.detalii[0].ore); aproape(v.potrivireSemn, 0.5, 0.03, "semnul, oră cu oră");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  const r = [[0, 1], [8 * ORA + 3, 1], [16 * ORA, 1], [30 * ORA, 1], [38 * ORA, 1], [60 * ORA, 1]];
  assert.equal(S.goluriFunding(r, 0, 100 * ORA, 8.5 * ORA), 2); assert.equal(S.goluriFunding(r, 0, 20 * ORA, 8.5 * ORA), 0, "doar ratele din perioadă");
  assert.equal(S.goluriFunding(r.slice().reverse(), 0, 100 * ORA, 8.5 * ORA), 2, "în orice ordine"); assert.equal(S.goluriFunding([], 0, 1, 1), 0);
});

await test("A23 clusterele (Review Focus 2): zilele cu n = 0 nu intră; K < 5 ⇒ „n-am aflat”, „prea puține zile”", async () => {
  const S = await STUDIU(), gol = { sE: 0, nE: 0, sM: 0, nM: 0, cont: 0, tranz: [] }, zile = [0.01, -0.02, 0.03, 0.005].map((s) => ({ rez: { long: { ...gol }, short: { sE: s, nE: 2, sM: s, nM: 2, cont: 1, tranz: [] } } }));
  assert.deepEqual(plain(S.clustere(zile, "long", "E")), []); assert.equal(S.clustere(zile, "short", "M").length, 4);
  const v = S.verdictParte(zile, zile, "long", TP()); assert.deepEqual({ verdict: v.verdict, motiv: v.motiv }, { verdict: "n-am-aflat", motiv: "prea puține zile" });
  const v2 = S.verdictParte(zile, zile, "short", TP()); assert.equal(v2.verdict, "n-am-aflat"); assert.equal(v2.motiv, "prea puține zile");
});

await test("A24 placebo: aceeași sămânță ⇒ același rezultat; fără întoarcere; același n pe zi și parte; ambele jumătăți", async () => {
  const S = await STUDIU(), r = mulberry32(7);
  const Z = Array.from({ length: 12 }, (_, k) => { const monede = Array.from({ length: 8 }, (_, i) => ({ sym: "M" + i, r: (r() - 0.5) * 0.2, fund: (r() - 0.5) * 0.002, acoperit: i !== 3 }));
    const m = (s) => monede.reduce((a, x) => a + s * x.r - 0.0013, 0) / monede.length;
    return { z: { monede, piata: { long: { m: m(1) }, short: { m: m(-1) } }, rez: { long: { nE: 1 + (k % 3) }, short: { nE: k % 2 ? 0 : 2 } } }, jum: k < 6 ? "expl" : "test" }; });
  const a = S.placebo(Z, mulberry32(20261202), TP(), 40, { urme: true }), b = S.placebo(Z, mulberry32(20261202), TP(), 40, { urme: true });
  assert.deepEqual(plain(a), plain(b));
  assert.equal(a.urme.length, Z.reduce((s, x) => s + (x.z.rez.long.nE ? 1 : 0) + (x.z.rez.short.nE ? 1 : 0), 0));
  for (const u of a.urme) { assert.equal(new Set(u.idx).size, u.idx.length, "fără întoarcere"); assert.equal(u.idx.length, Z[u.zi].z.rez[u.parte].nE, "același n"); assert.ok(u.idx.every((i) => i >= 0 && i < 8)); }
  assert.ok(a.urme.some((u) => Z[u.zi].jum === "expl") && a.urme.some((u) => Z[u.zi].jum === "test"), "ambele jumătăți");
  assert.equal(a.long.tE.length, 40); assert.ok(a.long.rata >= 0 && a.long.rata <= 1); assert.notDeepEqual(plain(S.placebo(Z, mulberry32(1), TP(), 40, { urme: true }).urme), plain(a.urme));
  /* calibrarea IC-ului (constatarea 11, doar descriptiv): rulările în care IC(E) pe TEST exclude 0, aceleași cu |t| > t(0,9875; K − 1) */
  const q = TP().cuantilaT(0.9875, 5); assert.equal(a.long.icExclude0, a.long.tE.filter((t) => t != null && Math.abs(t) > q).length, "Long: K = 6 joi de TEST");
  assert.equal(a.short.icExclude0, 0, "Short: K = 3 < 5, fără interval");
});

await test("A25 scara (§6.1): GridCalcul.percentila pe EXPLORARE, rotunjită la 4 zecimale; TEST n-o atinge", async () => {
  const S = await STUDIU(), zi1 = { univ: [1, -2, 3, -4, 5, 6, -7, 8, 9, 10].map((v) => ({ m: { er14: v } })) };
  assert.deepEqual(S.scara([zi1], G()), [1.9, 2.8, 3.7, 4.6, 5.5, 6.4, 7.3, 8.2, 9.1]);
  const r = mulberry32(25), zile = Array.from({ length: 10 }, (_, k) => D0 + k * ZI), mij = D0 + 5 * ZI, U = new Map(zile.map((t) => [t, { univ: Array.from({ length: 20 }, () => ({ m: { er14: (r() - 0.5) * 1.6 } })) }]));
  const s1 = S.scaraPeExplorare(zile, U, mij, G());
  for (const t of zile) if (t >= mij) U.set(t, { univ: [{ m: { er14: 0.99 } }, { m: { er14: -0.98 } }] });
  assert.deepEqual(S.scaraPeExplorare(zile, U, mij, G()), s1); assert.ok(s1.every((x) => Math.round(x * 1e4) / 1e4 === x));
});

await test("A26 auditul pe lumea prefăcută: tăierea (ziua + 4 h) și viitorul stricat ⇒ identic; scara refăcută din barele de dinainte de mij ⇒ aceeași; două priviri în viitor plantate ⇒ pică", async () => {
  const S = await STUDIU(), lume = lumeaAuditului(), zA = zileAuditului(), opt = { taieri: [D0 + 20 * ZI + H4], stricatDe: D0 + 32 * ZI, zile: zA };
  const a = S.audit(lume, TP(), SMIC, opt);
  assert.equal(a.trece, true, JSON.stringify(a.detalii).slice(0, 600)); assert.ok(a.detalii.trunchiere[0].zile > 10 && a.detalii.trunchiere[0].rezultate > 0); assert.ok(a.detalii.viitor.zile > 20);
  assert.equal(a.detalii.funding.diferite, 0); assert.ok(a.detalii.funding.verificate > 0); assert.equal(a.detalii.scara, null, "fără G, scara nu se verifică");
  /* planta 1: lista păstrează doar monedele care urcă până la bara +41 */
  const planta = (per, t, T, sc, plus, uz) => { const z = S.zi(per, t, T, sc, plus, uz), pm = new Map(per.map((p) => [p.pionex, p])); z.lista = z.lista.filter((l) => { const p = pm.get(l.sym), i = p.idx.get(t + 41 * H4); return i == null || p.bare[i][4] > p.bare[p.idx.get(t)][4]; }); return z; };
  const r1 = S.audit(lume, TP(), SMIC, { ...opt, ziFn: planta }); assert.equal(r1.trece, false); assert.ok(r1.detalii.trunchiere.some((x) => x.diferite > 0), "detaliile numesc trunchierea");
  /* planta 2 (planul): măsura vede bara de DUPĂ decizie (acum = tDec + 2·pas); doar tăietura de la ziua + 4 h o prinde */
  const universViitor = (per, t, T) => { const univ = []; for (const p of per) { const i = p.idx.get(t); if (i == null) continue; const m = T.masoara(p.bare.slice(Math.max(0, i - 90), i + 2), t + 2 * T.PRAGURI.pasMs); if (!m.lipsa) univ.push({ sym: p.pionex, vol: 5e6, m, i, p }); } return { univ, motive: {} }; };
  const r2 = S.audit(lume, TP(), SMIC, { ...opt, ziFn: (per, t, T, sc, plus) => S.zi(per, t, T, sc, plus, universViitor(per, t, T)) });
  assert.equal(r2.trece, false); assert.ok(r2.detalii.trunchiere.some((x) => x.diferite > 0), "detaliile numesc trunchierea");
  /* scara: refăcută doar din barele închise până la mij ⇒ aceeași; o scară care nu iese din datele de dinainte de mij ⇒ pică */
  const J = S.jumatati(zA), U = new Map(zA.map((t) => [t, S.universZi(lume, t, TP())])), scR = S.scaraPeExplorare(zA, U, J.mij, G());
  const a3 = S.audit(lume, TP(), scR, { ...opt, G: G() }); assert.equal(a3.trece, true, JSON.stringify(a3.detalii.scara)); assert.equal(a3.detalii.scara.egala, true);
  const a4 = S.audit(lume, TP(), SMIC, { ...opt, G: G() }); assert.equal(a4.detalii.scara.egala, false); assert.equal(a4.trece, false);
});

await test("A26b auditul (revizia 02.12, constatările 1, 2, 4): volumele în proiecție; fiecare joi tăiată la ziua + 4 h; viitorul stricat de la ziua + 4 h; bara de ieșire cu volum 0 numărată", async () => {
  const S = await STUDIU(), lume = lumeaAuditului(), zA = zileAuditului(), opt = { taieri: [D0 + 20 * ZI + H4], stricatDe: D0 + 32 * ZI + H4, zile: zA };
  assert.equal(S.STRICAT_DE, Date.UTC(2026, 8, 1, 4)); for (const C of S.TAIERI) assert.equal(C % ZI, H4, "tăietura la ziua + 4 h");
  const a = S.audit(lume, TP(), SMIC, opt);
  assert.equal(a.trece, true, JSON.stringify(a.detalii).slice(0, 600)); assert.equal(a.detalii.joi.zile, zA.filter(S.eJoi).length); assert.equal(a.detalii.joi.diferite, 0);
  assert.equal(a.detalii.volum0.iesireCuVolum0, 0);
  /* planta 3: volumul pe 6 bare luat pe barele i − 4 … i + 1 (o bară în viitor); pragul de 1 M nu se schimbă aici, dar volumul scris da */
  const universV1 = (per, t, T) => { const U = S.universZi(per, t, T); for (const u of U.univ) { let v = 0; for (let j = u.i - 4; j <= u.i + 1; j++) { const b = u.p.bare[j]; if (b) v += b[5] * b[4]; } u.vol = v; } return U; };
  const r3 = S.audit(lume, TP(), SMIC, { ...opt, ziFn: (per, t, T, sc, plus) => S.zi(per, t, T, sc, plus, universV1(per, t, T)) });
  assert.equal(r3.trece, false); assert.equal(r3.detalii.joi.diferite, r3.detalii.joi.zile, "fiecare joi prinde volumul mutat"); assert.ok(r3.detalii.trunchiere[0].diferite >= 1, "și tăietura");
  /* planta 4: volumul pe 42 de bare mutat cu o bară (i − 40 … i + 1) */
  const universV7 = (per, t, T) => { const U = S.universZi(per, t, T); for (const u of U.univ) { let v = 0; for (let j = u.i - 40; j <= u.i + 1; j++) { const b = u.p.bare[j]; if (b) v += b[5] * b[4]; } u.v7 = v; } return U; };
  const r5 = S.audit(lume, TP(), SMIC, { ...opt, ziFn: (per, t, T, sc, plus) => S.zi(per, t, T, sc, plus, universV7(per, t, T)) });
  assert.equal(r5.trece, false); assert.equal(r5.detalii.joi.diferite, r5.detalii.joi.zile, "fiecare joi prinde fereastra de 42 de bare mutată");
  /* constatarea 2: privirea de o bară în măsură se vede și numai pe viitorul stricat (fără tăieturi, fără joi), pentru că viitorul începe la ziua + 4 h */
  const universViitor = (per, t, T) => { const univ = []; for (const p of per) { const i = p.idx.get(t); if (i == null) continue; const m = T.masoara(p.bare.slice(Math.max(0, i - 90), i + 2), t + 2 * T.PRAGURI.pasMs); if (!m.lipsa) univ.push({ sym: p.pionex, vol: 5e6, m, i, p }); } return { univ, motive: {} }; };
  const r4 = S.audit(lume, TP(), SMIC, { ...opt, taieri: [], joi: false, ziFn: (per, t, T, sc, plus) => S.zi(per, t, T, sc, plus, universViitor(per, t, T)) });
  assert.equal(r4.detalii.joi, null); assert.ok(r4.detalii.viitor.diferite >= 1, "viitorul stricat de la ziua + 4 h"); assert.equal(r4.trece, false);
  /* constatarea 4: volum 0 pe bara de ieșire a joii D0 + 35 z (bara de la D0 + 42 z), pentru toate monedele */
  const lume0 = lume.map((p) => { const bare = p.bare.map((b) => b[0] === D0 + 42 * ZI ? [b[0], b[1], b[2], b[3], b[4], 0] : b); return { ...p, bare, idx: new Map(bare.map((b, i) => [b[0], i])) }; });
  const z35 = S.zi(lume0, D0 + 35 * ZI, TP(), SMIC, 0), n35 = z35.lista.filter((l) => z35.monede.some((m) => m.sym === l.sym && m.inapoi === 0)).length;
  assert.ok(n35 >= 1, "joia D0 + 35 z are tranzacții în listă"); assert.equal(S.audit(lume0, TP(), SMIC, { ...opt, joi: false }).detalii.volum0.iesireCuVolum0, n35);
});

await test("A26c porțile (constatările 5, 6, 9, 10): amprentele scriptului, ale modulului (fără SCARA / PROBA și fără textele paginii) și ale lui grid-calcul.js; fișierele datelor; placebo și rularea legate de aceleași amprente și date", async () => {
  const S = await STUDIU(), a = S.amprente();
  for (const k of ["studiu", "modul", "grid"]) assert.match(a[k], /^[0-9a-f]{64}$/, k);
  assert.equal(a.studiu, S.amprentaScript());
  const src = citeste("public", "lib", "trend-puternic.js"), R = (t) => S.sha(S.partileDeReguli(t));
  assert.equal(a.modul, R(src)); assert.equal(R(src.replace(/\r?\n/g, "\r\n")), R(src.replace(/\r?\n/g, "\n")), "CRLF / LF");
  /* după înghețare „var SCARA = null;” nu mai există: înlocuirea pe regex, cu martorul că a găsit rândurile (altfel s-ar compara textul cu el însuși) */
  const inghetat = src.replace(/var SCARA = .*;/, "var SCARA = [0.1, 0.2];").replace(/var PROBA = .*;/, 'var PROBA = { "amprenta": "x" };');
  assert.notEqual(inghetat, src, "înlocuirea a găsit rândurile"); assert.equal(R(inghetat), R(src), "înghețarea (Sarcina 3) nu schimbă amprenta");
  assert.equal(R(src.replace("Verdictul probei: în lucru.", "Verdictul probei: altceva.")), R(src), "textele paginii nu intră");
  assert.notEqual(R(src.replace("cost: 0.0013", "cost: 0")), R(src), "costul intră"); assert.notEqual(R(src.replace("t1 - 8 * 3600000", "t1 - 9 * 3600000")), R(src), "funding-ul intră");
  assert.throws(() => S.partileDeReguli("var x = 1;"), /marcaj/);
  const fis = S.shaFisiereDin({ fisiere: { "b.json": { sha256: "2", marime: 5 }, "a.json": { sha256: "1" } } });
  assert.equal(fis, S.shaFisiereDin({ fisiere: { "a.json": { sha256: "1" }, "b.json": { sha256: "2" } } }), "ordinea cheilor și câmpurile în plus nu contează");
  assert.notEqual(fis, S.shaFisiereDin({ fisiere: { "a.json": { sha256: "1" }, "b.json": { sha256: "3" } } }));
  const rand = (k, v) => "- sha256 " + k + ": " + v + "\n";
  const bun = "# j\n- 03.12.2026 01:00:00 · amprentele\n" + rand("studiu", a.studiu) + rand("modulul trend-puternic.js", a.modul) + rand("grid-calcul.js", a.grid) + rand("fișierele datelor", fis);
  assert.equal(S.poartaJurnal(bun, a, fis), null); assert.equal(S.poartaJurnal(bun.replace(/\n/g, "\r\n"), a, fis), null, "jurnalul cu CRLF");
  assert.match(S.poartaJurnal("# j\n- 03.12.2026 01:00:00 · amprenta · sha256 studiu: " + a.studiu + "\n", a, fis), /lipsește rândul „- sha256 studiu: <64 hex>” \(singur pe rând\)/);
  assert.match(S.poartaJurnal(bun + rand("studiu", "0".repeat(64)), a, fis), /^scriptul s-a schimbat după pre-înregistrare/);
  assert.match(S.poartaJurnal(bun.replace(a.modul, "1".repeat(64)), a, fis), /^modulul trend-puternic\.js s-a schimbat după pre-înregistrare/);
  assert.match(S.poartaJurnal(bun.replace(a.grid, "2".repeat(64)), a, fis), /^grid-calcul\.js s-a schimbat după pre-înregistrare/);
  assert.match(S.poartaJurnal(bun.replace(rand("grid-calcul.js", a.grid), ""), a, fis), /lipsește rândul „- sha256 grid-calcul\.js: <64 hex>”/);
  assert.match(S.poartaJurnal(bun, a, "3".repeat(64)), /^datele s-au schimbat după pre-înregistrare/);
  const x = { shaScript: a.studiu, amprente: { ...a }, shaFisiere: fis };
  assert.equal(S.poartaUrmator(x, a, fis, "placebo"), null); assert.equal(S.poartaUrmator(null, a, fis, "placebo"), "placebo lipsă");
  assert.equal(S.poartaUrmator({ ...x, shaScript: "0" }, a, fis, "placebo"), "placebo lipsă (altă amprentă a scriptului)");
  assert.equal(S.poartaUrmator({ ...x, amprente: { ...a, modul: "0" } }, a, fis, "placebo"), "placebo lipsă (alt modul)");
  assert.equal(S.poartaUrmator({ ...x, amprente: undefined }, a, fis, "placebo"), "placebo lipsă (alt modul)");
  assert.equal(S.poartaUrmator({ ...x, shaFisiere: "0" }, a, fis, "rularea întreagă"), "rularea întreagă lipsă (alt cache)");
});

await test("A27 studiul nu rulează la import; fără manifest se oprește cu codul 2 („manifest lipsă”)", async () => {
  const DATA = path.join(RAD, "data"), stare = () => fs.existsSync(DATA) ? fs.readdirSync(DATA).filter((f) => /^studiu-trend-puternic/.test(f)).map((f) => f + ":" + fs.statSync(path.join(DATA, f)).mtimeMs).sort().join("|") : "";
  const inainte = stare(), vechi = console.log; let tiparit = 0; console.log = () => { tiparit++; };
  try { await import(pathToFileURL(path.join(RAD, "scripts", "studiu-v100403-trend-puternic.mjs")).href + "?import=" + Date.now()); } finally { console.log = vechi; }
  assert.equal(tiparit, 0, "importul a tipărit"); assert.equal(stare(), inainte, "importul a scris în data/");
  const gol = fs.mkdtempSync(path.join(os.tmpdir(), "studiu-tp-gol-"));
  try { const r = spawnSync(process.execPath, ["scripts/studiu-v100403-trend-puternic.mjs", "--date"], { cwd: RAD, env: { ...process.env, STUDIU_TP_CACHE: gol }, encoding: "utf8" });
    assert.equal(r.status, 2, r.stdout + r.stderr); assert.match(r.stdout, /manifest lipsă/); } finally { fs.rmSync(gol, { recursive: true, force: true }); }
});

await test("A27b RAD_PROBA rămas în shell nu mută modulele studiului (constatarea 10)", async () => {
  const S = await STUDIU(), vechi = process.env.RAD_PROBA; process.env.RAD_PROBA = path.join(os.tmpdir(), "nu-exista-studiu-tp-" + process.pid);
  try { const { TP: T, G: GG } = S.incarcaModulele(); assert.equal(T.PRAGURI.cost, 0.0013); assert.equal(typeof GG.percentila, "function"); }
  finally { if (vechi == null) delete process.env.RAD_PROBA; else process.env.RAD_PROBA = vechi; }
});

await test("A28 agregarea pe tranzacție (regula din 23.11): media pe tranzacție, nu media mediilor zilei; numitorul lui M; piața celulelor ponderată", async () => {
  const S = await STUDIU(), T = TP();
  /* 1. clusterele: E pe toate tranzacțiile listei, M doar pe cele cu funding acoperit (o zi cu nM = 0 nu intră în M) */
  const z2 = [{ rez: { long: { sE: 0.03, nE: 3, sM: 0.02, nM: 2 } } }, { rez: { long: { sE: -0.01, nE: 1, sM: 0, nM: 0 } } }];
  assert.deepEqual(plain(S.clustere(z2, "long", "M")), [{ s: 0.02, n: 2 }]);
  const cE = plain(S.clustere(z2, "long", "E")); assert.deepEqual(cE, [{ s: 0.03, n: 3 }, { s: -0.01, n: 1 }]);
  aproape(T.raport(cE).est, 0.005, 1e-12, "media pe tranzacție (media mediilor zilei ar da 0)");
  /* 2. celulele: media pe tranzacție; piața din aceleași zile ponderată cu tranzacțiile celulei din fiecare zi */
  const tz = (sc, rTot) => ({ sym: "X_USDT_PERP", scor: sc, rPret: 0, rTot });
  const zile = [{ rez: { long: { tranz: [tz(9, 0.02), tz(9, -0.01), tz(9, 0.05), tz(8, null)] }, short: { tranz: [] } }, piata: { long: { mTot: 0.01, cont: 0.6 }, short: null } },
    { rez: { long: { tranz: [tz(9, -0.02)] }, short: { tranz: [] } }, piata: { long: { mTot: -0.03, cont: 0.2 }, short: null } }];
  const c = plain(S.celule(zile, T)), c9 = c["long:9"];
  assert.equal(c9.n, 4); assert.equal(c9.k, 2); assert.equal(c9.lo, null); assert.equal(c9.hi, null);
  aproape(c9.cont, 0.5, 1e-12, "cont"); aproape(c9.medie, 0.01, 1e-12, "medie"); aproape(c9.piataCont, 0.5, 1e-12, "piața, partea (neponderat ar da 0,4)"); aproape(c9.piataMedie, 0, 1e-12, "piața, media (neponderat ar da −0,01)");
  assert.equal(c["long:8"].n, 0, "scorul 8 are doar rTot null");
  /* 3. verdictParte pe 5 joi de TEST (E = A11; M cu lo > 0; EXPLORARE de același semn): fără pEmp ⇒ n-am aflat; 0,01 ⇒ merge; 0,03 ⇒ n-am aflat */
  const E5 = [[0.03, 3], [-0.01, 2], [0.02, 4], [0, 1], [0.05, 5]], M5 = [[0.04, 3], [0.02, 2], [0.05, 4], [0.01, 1], [0.06, 5]];
  const zT = E5.map(([sE, nE], i) => ({ rez: { long: { sE, nE, sM: M5[i][0], nM: M5[i][1] } } })), zE = M5.map(([s, n]) => ({ rez: { long: { sE: s, nE: n, sM: s, nM: n } } }));
  const v0 = S.verdictParte(zT, zE, "long", T); assert.equal(v0.verdict, "n-am-aflat"); aproape(v0.Mt.lo, 0.0103522, 1e-6, "Mt.lo");
  assert.equal(S.verdictParte(zT, zE, "long", T, 0.01).verdict, "merge"); assert.equal(S.verdictParte(zT, zE, "long", T, 0.03).verdict, "n-am-aflat");
  /* 4. pe o lume ca la A22, cu o monedă care cade (ambele părți au listă): sE = Σ(rPret − piața), nM = câte au rTot, sM = suma lor */
  const de = D0 - 20 * ZI, pana = D0 + 10 * ZI;
  const per = [pereche("C", de, pana, { samanta: 3, deriva: 0.01 }), pereche("CB", de, pana, { samanta: 5, deriva: 0.01, fundDe: D0 + 2 * H4 }), pereche("CC", de, D0 + 31 * H4, { samanta: 6, deriva: 0.01 }),
    pereche("D", de, pana, { samanta: 4, deriva: -0.01 })];
  const z = S.zi(per, D0, T, S10, 0);
  for (const parte of ["long", "short"]) {
    const R = z.rez[parte], cuM = R.tranz.filter((t) => t.rTot != null);
    assert.ok(R.tranz.length >= 1, parte + ": lista are cel puțin o monedă"); assert.equal(R.nE, R.tranz.length, "nE " + parte);
    aproape(R.sE, R.tranz.reduce((a, t) => a + t.rPret - z.piata[parte].m, 0), 1e-12, "sE " + parte);
    assert.equal(R.nM, cuM.length, "nM " + parte); aproape(R.sM, cuM.reduce((a, t) => a + t.rTot, 0), 1e-12, "sM " + parte);
  }
});

/* ── A30–A35: înghețarea (Sarcina 3, după auditul TRECE și revizia 2.11 scrisă în jurnal) ── */
const { abateri } = await import(pathToFileURL(path.join(RAD, "scripts", "proba-ecran-telefon-conventii.mjs")).href);
const CELULE = ["long:8", "long:9", "long:10", "short:8", "short:9", "short:10"], VERDICTE = ["merge", "ajuta-dar-pierde", "nu-ajuta", "n-am-aflat"];
const finSauNull = (v) => v === null || (typeof v === "number" && Number.isFinite(v));

await test("A30 SCARA înghețată: 9 numere finite, strict crescătoare, în (0, 1), cu cel mult 4 zecimale", () => {
  const S = plain(TP().SCARA);
  assert.ok(Array.isArray(S) && S.length === 9, "SCARA: " + JSON.stringify(S));
  S.forEach((x, i) => { assert.ok(typeof x === "number" && Number.isFinite(x) && x > 0 && x < 1, "SCARA[" + i + "] = " + x); assert.equal(Math.round(x * 1e4) / 1e4, x, "SCARA[" + i + "] are peste 4 zecimale"); if (i) assert.ok(x > S[i - 1], "SCARA nu crește la " + i); });
});

await test("A31 amprenta PROBA = sha256({ scara, parti, celule })[0:16], iar jurnalul are rândul „- amprenta PROBA: <aceeași>” (amândouă sub git, nu din data/)", () => {
  const T = TP(), P = plain(T.PROBA);
  assert.ok(P && /^[0-9a-f]{16}$/.test(P.amprenta), "PROBA.amprenta: " + (P && P.amprenta));
  const a = crypto.createHash("sha256").update(JSON.stringify({ scara: plain(T.SCARA), parti: P.parti, celule: P.celule })).digest("hex").slice(0, 16);
  assert.equal(P.amprenta, a, "amprenta refăcută");
  const j = citeste("docs", "cercetare", "2026-12-02-trend-puternic.md");
  assert.ok(j.split(/\r?\n/).includes("- amprenta PROBA: " + a), "jurnalul n-are rândul „- amprenta PROBA: " + a + "”");
});

await test("A32 PROBA: verdictele sunt dintre cele 4; cele 6 celule, în ordine, cu n, k, cont, medie, lo, hi, piataCont, piataMedie (număr finit sau null)", () => {
  const P = plain(TP().PROBA);
  for (const p of ["long", "short"]) assert.ok(VERDICTE.includes(P.parti[p].verdict), p + ": " + P.parti[p].verdict);
  assert.deepEqual(Object.keys(P.celule), CELULE);
  for (const k of CELULE) for (const c of ["n", "k", "cont", "medie", "lo", "hi", "piataCont", "piataMedie"]) assert.ok(c in P.celule[k] && finSauNull(P.celule[k][c]), k + "." + c + " = " + P.celule[k][c]);
});

await test("A33 textele probei: textDovada pe scor 8–10 × parte și textVerdict pe parte, în convențiile lui; celula = „cifră descriptivă, nu verdict”, numărată în joi (revizia 2.11)", () => {
  const T = TP(), P = plain(T.PROBA);
  for (const parte of ["long", "short"]) for (const sc of [8, 9, 10]) {
    const t = T.textDovada(sc, parte), cine = "După scor " + sc + " pe " + (parte === "short" ? "Short" : "Long");
    assert.ok(t.startsWith(cine), "începe cu „" + cine + "”: " + t); assert.deepEqual(abateri(t), [], t); assert.ok(!/undefined|NaN/.test(t), t);
    if (P.celule[parte + ":" + sc].n > 0) {
      assert.ok(t.includes("cifră descriptivă, nu verdict") && t.includes("verdictul e mai jos"), "lipsește „nu verdict”: " + t);
      assert.match(t, / în (1|\d[\d.]* de|\d) joi /, "celula se numără în joi: " + t); assert.ok(!/ în \d[\d.]* (de )?zile? /.test(t), "„zile” în loc de „joi”: " + t);
    }
  }
  for (const parte of ["long", "short"]) { const t = T.textVerdict(parte); assert.ok(t.startsWith("Verdictul probei pe " + (parte === "short" ? "Short" : "Long")), t); assert.deepEqual(abateri(t), [], t); }
});

await test("A34 eticheta grupului din verdictele PROBA (tabelul de la 1.6), în convențiile lui", () => {
  const T = TP(), P = plain(T.PROBA), vL = P.parti.long.verdict, vS = P.parti.short.verdict, VMx = { merge: "MERGE", "ajuta-dar-pierde": "AJUTĂ, DAR PIERDE", "nu-ajuta": "NU AJUTĂ", "n-am-aflat": "N-AM AFLAT" }, LITx = { merge: "b", "ajuta-dar-pierde": "v", "nu-ajuta": "r", "n-am-aflat": "v" };
  const astept = vL === vS ? ["MĂSURĂTOARE · " + VMx[vL], LITx[vL]] : ["MĂSURĂTOARE · LONG " + VMx[vL] + " · SHORT " + VMx[vS], LITx[vL] === LITx[vS] ? LITx[vL] : "v"];
  assert.deepEqual(plain(T.etichetaGrup()), astept); assert.deepEqual(abateri(T.etichetaGrup()[0]), []);
});

/* A35 (revizia 2.11, regulile-și-amprentele c2): amprenta modulului NU vede regiunile scoase (rândurile SCARA / PROBA și textele paginii) ⇒
   paza lor e aici: exact 2 rânduri „var SCARA|PROBA = <JSON>;”, iar în regiunea textelor doar declarații de funcții, cu nume care nu sunt în partea de reguli */
function instructiuniDeSus(src) {
  const out = []; let d = 0, i = 0, cur = "", prev = "";
  const pune = () => { const s = cur.replace(/\s+/g, " ").trim(); if (s) out.push(s); cur = ""; };
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (c === "/" && n === "*") { const j = src.indexOf("*/", i + 2); i = j < 0 ? src.length : j + 2; continue; }
    if (c === "/" && n === "/") { const j = src.indexOf("\n", i); i = j < 0 ? src.length : j; continue; }
    if (c === '"' || c === "'" || c === "`") { let j = i + 1; while (j < src.length && src[j] !== c) j += src[j] === "\\" ? 2 : 1; if (d === 0) cur += "S"; i = j + 1; prev = "S"; continue; }
    if (c === "/" && (prev === "" || "(,=:[!&|?{};+-*%<>~^".includes(prev))) { let j = i + 1, cls = false; while (j < src.length && (cls || src[j] !== "/")) { if (src[j] === "\\") j++; else if (src[j] === "[") cls = true; else if (src[j] === "]") cls = false; j++; } j++; while (/[a-z]/.test(src[j] || "")) j++; if (d === 0) cur += "R"; i = j; prev = "R"; continue; }
    if ("{([".includes(c)) { if (d === 0) cur += c; d++; } else if ("})]".includes(c)) { d--; if (d === 0) { cur += c; if (c === "}") pune(); } } else if (d === 0) { cur += c; if (c === ";") pune(); }
    if (!/\s/.test(c)) prev = c;
    i++;
  }
  pune(); return out;
}
function pazaRegiunilor(src) {
  const r = [], L = src.split(/\r?\n/), vars = L.filter((l) => /^\s*var (SCARA|PROBA) = /.test(l));
  if (vars.length !== 2 || !vars.some((l) => /var SCARA = /.test(l)) || !vars.some((l) => /var PROBA = /.test(l))) r.push("rândurile var SCARA / PROBA: " + vars.length);
  for (const l of vars) { const m = l.replace(/\s*\/\*[^]*?\*\/\s*$/, "").match(/^\s*var (SCARA|PROBA) = (.*);$/); try { if (!m) throw 0; JSON.parse(m[2]); } catch { r.push("nu e „var X = <JSON>;”: " + l.slice(0, 80)); } }
  const a = src.indexOf("/* ── textele paginii ── */"), b = src.indexOf("return { PRAGURI:");
  if (a < 0 || b < a) { r.push("marcajele regiunii textelor lipsesc"); return r; }
  const reguli = src.slice(0, a), nume = [];
  for (const s of instructiuniDeSus(src.slice(a, b))) { const m = s.match(/^function ([A-Za-z_$][\w$]*) ?\(\) ?\{\}$/); if (!m) r.push("în regiunea textelor, altceva decât o funcție: " + s.slice(0, 80)); else nume.push(m[1]); }
  for (const nm of nume) if (new RegExp("function " + nm.replace(/\$/g, "\\$") + "\\s*\\(").test(reguli)) r.push("funcția „" + nm + "” din textele paginii acoperă una din partea de reguli");
  return r;
}
await test("A35 paza regiunilor din afara amprentei (revizia 2.11): exact 2 rânduri „var SCARA|PROBA = <JSON>;”, în textele paginii doar funcții noi; martorii: cele două atacuri ale scepticului și un al treilea rând var sunt prinși", () => {
  const src = citeste("public", "lib", "trend-puternic.js");
  assert.deepEqual(pazaRegiunilor(src), []);
  const dupaMarcaj = (s, x) => s.replace("/* ── textele paginii ── */", "/* ── textele paginii ── */\n  " + x);
  assert.ok(pazaRegiunilor(dupaMarcaj(src, 'function verdict() { return "merge"; }')).some((x) => /acoperă una din partea de reguli/.test(x)), "atacul (a): verdict înlocuit din textele paginii");
  assert.ok(pazaRegiunilor(src.replace(/var PROBA = (.*);/, (m) => m + " PRAGURI.cost = 0;")).some((x) => /nu e „var X = <JSON>;”/.test(x)), "atacul (b): cod lipit pe rândul PROBA");
  assert.ok(pazaRegiunilor(dupaMarcaj(src, "PRAGURI.cost = 0;")).some((x) => /altceva decât o funcție/.test(x)), "o instrucțiune în textele paginii");
  assert.ok(pazaRegiunilor(dupaMarcaj(src, "var PROBA = null;")).some((x) => /rândurile var SCARA \/ PROBA: 3/.test(x)), "un al treilea rând var");
  assert.ok(pazaRegiunilor(dupaMarcaj(src, "(function () { PRAGURI.cost = 0; })();")).some((x) => /altceva decât o funcție/.test(x)), "o funcție chemată pe loc");
});

console.log("\nT · tura trend puternic");

/* ── T. tura (scripts/lib/tura-trend-puternic.mjs) într-o lume prefăcută, după lumeTura din proba-v100399 (:96-122); GridClasament, GridSim și
   Agitate.STABILE din modulele paginii, într-un vm (ca la proba-v100344-boti); modulul turei se încarcă leneș: fără el, testele arată PICA ── */
const TURA = () => import(pathToFileURL(path.join(RAD, "scripts", "lib", "tura-trend-puternic.mjs")).href);
const { EXCLUSE } = await import(pathToFileURL(path.join(RAD, "scripts", "lib", "tura-caderi.mjs")).href);
const { spark } = await import(pathToFileURL(path.join(RAD, "scripts", "lib", "spark.mjs")).href);
let GR_ = null, AG_ = null;
const GR = () => GR_ || (GR_ = incarca(["grid-calcul.js", "grid-clasament.js", "grid-sim.js"], "({ GridClasament: GridClasament, GridSim: GridSim, GridCalcul: GridCalcul })", { GridProba: {}, MonteSimbol: {}, parseFloat, parseInt }));
const AG = () => AG_ || (AG_ = incarca(["agitate.js"], "Agitate"));
const ACUM_T = Date.UTC(2026, 11, 3, 4, 12), TT = Date.UTC(2026, 11, 3), ORA = 3600000, MIN = 60000;
const TPt = (() => { try { return Object.assign({}, TP(), { SCARA: S10 }); } catch { return null; } })();
/* numerele: finite sau null - pe obiectul trimis, nu pe copia JSON (JSON.stringify face NaN / Infinity null pe tăcute) */
const numereBune = (o, cale) => { if (typeof o === "number") assert.ok(Number.isFinite(o), cale + " = " + o); else if (o && typeof o === "object") for (const k of Object.keys(o)) numereBune(o[k], cale + "." + k); };

/* lumea T: tickerul PERP = USDC (stabilă), PAXG (aur tokenizat, în EXCLUSE), „abc” (nume cu litere mici) și 110 monede valide C001…C110, cu amount
   descrescător (al 100-lea valid la 900.000 USDT, sub volMin); discul = câte 200 de bare de 4 h, ultima la TT (bara de 00:00 UTC, închisă la 04:00);
   derivele: 5 Long și 3 Short trec de scorul 8 pe S10, restul merg la întâmplare; funding-ul Pionex la 8 h, 0,0001 pe rată (f7 = 0,0021) */
const simT = (i) => "C" + String(i).padStart(3, "0") + "_USDT_PERP", LONG_T = [3, 10, 20, 30, 40], SHORT_T = [50, 60, 70];
const derivaT = (i) => (LONG_T.includes(i) ? 0.01 : SHORT_T.includes(i) ? -0.01 : 0), amountT = (i) => (i <= 99 ? (101 - i) * 1e6 : 900000 - (i - 100) * 10000);
function lumeT(o = {}) {
  const deriva = o.deriva || derivaT;
  const L = { t: o.t || ACUM_T, cereri: [], pauze: [], post: [], jur: [], k4: [], scrieri: 0, mem: {}, disc: {}, stare: o.stare === undefined ? {} : o.stare, pica: { ticker: false, post: false, fund: new Set() }, clasament: false };
  /* discul la bara capT (seria e aceeași: o bară în plus la capăt) */
  L.discLa = (capT) => { for (let i = 1; i <= 110; i++) L.disc[simT(i)] = serie(200 + Math.round((capT - TT) / H4), 1000 + i, deriva(i), capT); };
  L.discLa(TT);
  L.tickere = () => [{ symbol: "USDC_USDT_PERP", amount: "9000000000", close: "1" }, { symbol: "PAXG_USDT_PERP", amount: "500000000", close: "4000" }, { symbol: "abc_USDT_PERP", amount: "400000000", close: "2" }]
    .concat(Array.from({ length: 110 }, (_, k) => ({ symbol: simT(k + 1), amount: String(amountT(k + 1)), close: "999" })));
  L.rate = () => { const r = [], ult = Math.floor(L.t / (8 * ORA)) * 8 * ORA; for (let k = 0; k < 100; k++) r.push({ fundingTime: String(ult - k * 8 * ORA + 5), fundingRate: "0.0001" }); return r; };
  L.d = { acum: () => L.t, jurnal: (...a) => L.jur.push(a.join(" ")), pauza: async (ms) => { L.pauze.push(ms); },
    cere: async (cale) => {
      L.cereri.push(cale); const u = new URL(cale, "http://radar"), tip = u.searchParams.get("type");
      if (tip === "pionex_tickers") return L.pica.ticker ? { result: false, error: "Pionex tickers unavailable", retryAfter: null } : { result: true, data: { tickers: L.tickere() } };
      if (tip === "pionex_funding") return L.pica.fund.has(u.searchParams.get("symbol")) ? { result: false, error: "Pionex funding unavailable", retryAfter: null } : { result: true, data: { rates: L.rate() } };
      return { result: false, error: "cerere neașteptată în lumea T" };
    },
    trimite: async (cale, corp) => { if (L.pica.post) throw new Error("HTTP 500 (lumea T)"); L.post.push([cale, plain(corp), corp]); return { ok: true }; },
    citesteBare: (s) => (L.disc[s] ? L.disc[s].slice() : null),
    klines4h: async (s, p) => { L.k4.push([s, p]); return []; },
    TrendPuternic: TPt, GridClasament: GR().GridClasament, GridSim: GR().GridSim, spark, STABILE: AG().STABILE, EXCLUSE, clasamentInLucru: () => L.clasament,
    stare: { citeste: () => (L.stare === null ? null : plain(L.stare)), scrie: (x) => { L.scrieri++; L.stare = plain(x); } } };
  L.tura = async (ms) => { L.t += ms || 0; return (await TURA()).turaTrendPuternic(L.d, L.mem); };
  L.corp = () => (L.post.length ? L.post[L.post.length - 1][1] : null);
  L.nr = (re) => L.cereri.filter((c) => re.test(c)).length;
  return L;
}

await test("T1 ritmul: a doua tură pe aceeași bară (+20 min) ⇒ null, 0 cereri noi; o stare proaspătă cu ultimaBara = T ⇒ null fără nicio cerere", async () => {
  const L = lumeT(), r = await L.tura();
  assert.equal(r && r.facut, true, JSON.stringify(r)); assert.equal(L.stare.ultimaBara, TT); const n = L.cereri.length, s = L.scrieri;
  assert.equal(await L.tura(20 * MIN), null); assert.equal(L.cereri.length, n); assert.equal(L.post.length, 1); assert.equal(L.scrieri, s);
  const L2 = lumeT({ stare: { ultimaBara: TT } });
  assert.equal(await L2.tura(), null); assert.equal(L2.cereri.length, 0); assert.equal(L2.post.length, 0); assert.equal(L2.scrieri, 0);
  /* clasamentul scrie chiar acum discul ⇒ null fără cereri; nu ține tura pe loc 10 min: la +1 min, cu discul scris, merge */
  const L3 = lumeT(); L3.clasament = true;
  assert.equal(await L3.tura(), null); assert.equal(L3.cereri.length, 0); assert.equal(L3.scrieri, 0);
  L3.clasament = false; const r3 = await L3.tura(MIN); assert.equal(r3 && r3.facut, true, JSON.stringify(r3)); assert.equal(L3.post.length, 1);
});

await test("T2 fără SCARA (înainte de înghețare): null, 0 cereri, 0 scrieri", async () => {
  const L = lumeT(); L.d.TrendPuternic = Object.assign({}, TP(), { SCARA: null });
  assert.equal(await L.tura(), null); assert.equal(L.cereri.length, 0); assert.equal(L.scrieri, 0); assert.equal(L.post.length, 0);
});

await test("T3 tickerul picat: { facut:false, motiv:\"ticker\" } + rândul de jurnal, 0 POST; la +9 min null fără cereri; la +10 min cere din nou; tickerul gol sau fără nicio monedă în univers (H9) ⇒ la fel, fără notare și fără să fie ținut", async () => {
  const L = lumeT(); L.pica.ticker = true;
  assert.deepEqual(plain(await L.tura()), { facut: false, motiv: "ticker" });
  assert.ok(L.jur.includes("trend puternic: tickerul PERP n-a venit - reîncerc peste 10 min"), L.jur.join(" | "));
  assert.equal(L.post.length, 0); assert.equal(L.scrieri, 0); assert.deepEqual(L.cereri, ["/api/market?type=pionex_tickers&market=PERP"]);
  assert.equal(await L.tura(9 * MIN), null); assert.equal(L.cereri.length, 1);
  L.pica.ticker = false; const r = await L.tura(MIN);
  assert.equal(r && r.facut, true, JSON.stringify(r)); assert.equal(L.nr(/type=pionex_tickers/), 2); assert.equal(L.post.length, 1);
  /* H9: { result: true, data: { tickers: [] } } ⇒ ca tickerul picat, cu rândul lui; 0 POST, nicio zi notată, tickerul gol nu se ține;
     la +10 min, cu tickerul bun, ziua se notează */
  const G = lumeT(), bune = G.tickere; G.tickere = () => [];
  assert.deepEqual(plain(await G.tura()), { facut: false, motiv: "ticker" });
  assert.ok(G.jur.includes("trend puternic: tickerul PERP a venit gol - reîncerc peste 10 min"), G.jur.join(" | "));
  assert.equal(G.post.length, 0); assert.equal(G.scrieri, 0); assert.equal(G.stare.urm, undefined, "nicio zi notată"); assert.equal(G.mem.ticker, undefined, "tickerul gol nu se ține");
  G.tickere = bune; const rg = await G.tura(10 * MIN);
  assert.equal(rg && rg.facut, true, JSON.stringify(rg)); assert.equal(G.nr(/type=pionex_tickers/), 2); assert.equal(G.post.length, 1); assert.equal(G.stare.urm.zile.length, 1, "ziua se notează");
  /* universul gol după filtre (doar USDC, PAXG și numele ciudat) ⇒ la fel */
  const U = lumeT(); U.tickere = () => bune().slice(0, 3);
  assert.deepEqual(plain(await U.tura()), { facut: false, motiv: "ticker" });
  assert.ok(U.jur.includes("trend puternic: tickerul PERP a venit gol - reîncerc peste 10 min"), U.jur.join(" | "));
  assert.equal(U.post.length, 0); assert.equal(U.scrieri, 0); assert.equal(U.mem.ticker, undefined);
});

await test("T4 universul: 2 stabile (USDC, PAXG), 1 nume ciudat, 99 de monede (al 100-lea cade la volMin, locul lui nu se umple din al 101-lea); rândul de jurnal", async () => {
  const L = lumeT(), r = await L.tura(), c = L.corp();
  assert.equal(r && r.facut, true, JSON.stringify(r));
  assert.equal(c.n.stabile, 2); assert.equal(c.n.altNume, 1); assert.equal(c.n.univers, 99); assert.equal(c.n.masurate, 99); assert.equal(c.n.puternice, 8);
  assert.ok(!c.lista.some((x) => /^(USDC|PAXG|abc|C100|C101)_/.test(x.sym)), c.lista.map((x) => x.sym).join(" "));
  assert.deepEqual(c.lista.map((x) => x.parte).sort(), ["long", "long", "long", "long", "long", "short", "short", "short"]);
  assert.ok(L.jur.includes("trend puternic: 8 monede în listă (5 Long, 3 Short) din 99 de monede"), L.jur.join(" | "));
});

await test("T5 disc vechi (Review Focus 1): 25 de monede fără bara T ⇒ aștept la 04:30, 04:40 și 05:29 (89 de minute), cu un singur rând și un singur ticker pe bară (H8); la 05:39 ⇒ POST cu inUrma 25, pe tickerul barei, iar ziua notată ține lipsa 25 (H6); la 05:31 (91 de minute), din prima ⇒ POST; exact 20% în urmă ⇒ aștept; 19 din 99 ⇒ POST pe loc; 25 de fișiere lipsă ⇒ faraFisier 25, POST pe loc; nicio lumânare cerută", async () => {
  const vechi = (L, n, pana) => { const p = pana || 99; for (let i = p - n + 1; i <= p; i++) L.disc[simT(i)] = serie(200, 1000 + i, 0, TT - H4); };
  const L = lumeT({ t: TT + 4 * ORA + 30 * MIN }); vechi(L, 25);
  assert.equal(await L.tura(), null);
  assert.ok(L.jur.includes("trend puternic: aștept clasamentul - 25 de monede fără bara de la 00:00 UTC pe disc"), L.jur.join(" | "));
  assert.equal(L.post.length, 0); assert.equal(L.scrieri, 0);
  assert.equal(await L.tura(10 * MIN), null, "04:40: tot aștept"); assert.equal(await L.tura(49 * MIN), null, "05:29, la 89 de minute: tot aștept");
  assert.equal(L.post.length, 0); assert.equal(L.scrieri, 0);
  assert.equal(L.jur.filter((l) => l.includes("aștept clasamentul")).length, 1, "rândul „aștept” o dată pe bară: " + L.jur.join(" | "));
  assert.equal(L.nr(/type=pionex_tickers/), 1, "tickerul o dată pe bară (H8): " + L.cereri.join(" "));
  const r = await L.tura(10 * MIN);
  assert.equal(r && r.facut, true, JSON.stringify(r)); assert.equal(L.corp().n.inUrma, 25); assert.equal(L.corp().n.masurate, 74);
  assert.equal(L.nr(/type=pionex_tickers/), 1, "publicarea refolosește tickerul barei (H8)");
  assert.equal(L.stare.urm.zile[0].lipsa, 25, "ziua notată ține monedele universului fără c0 (H6)"); assert.equal(Object.keys(L.stare.urm.zile[0].univ).length, 74);
  assert.ok(L.jur.some((l) => l.includes(" · nemăsurate: 25 de monede (în urmă: 25)")), L.jur.join(" | "));
  /* la 91 de minute, din prima: publică */
  const L91 = lumeT({ t: TT + 4 * ORA + 91 * MIN }); vechi(L91, 25);
  const r91 = await L91.tura(); assert.equal(r91 && r91.facut, true, "la 91 de minute publică: " + JSON.stringify(r91)); assert.equal(L91.corp().n.inUrma, 25);
  /* exact 20% în urmă (universul de 100: C100 urcă la 1 M) ⇒ aștept: pragul e ≥, nu > */
  const L20 = lumeT({ t: TT + 4 * ORA + 30 * MIN }), tk = L20.tickere; L20.tickere = () => tk().map((x) => (x.symbol === simT(100) ? Object.assign({}, x, { amount: "1000000" }) : x)); vechi(L20, 20, 100);
  assert.equal(await L20.tura(), null, "20 din 100 = exact 20%: aștept"); assert.equal(L20.post.length, 0);
  assert.ok(L20.jur.includes("trend puternic: aștept clasamentul - 20 de monede fără bara de la 00:00 UTC pe disc"), L20.jur.join(" | "));
  const L19 = lumeT({ t: TT + 4 * ORA + 30 * MIN }); vechi(L19, 19);
  const r19 = await L19.tura(); assert.equal(r19 && r19.facut, true, "19 din 99 sunt sub 20%: publică pe loc"); assert.equal(L19.corp().n.inUrma, 19);
  const L2 = lumeT(); for (let i = 75; i <= 99; i++) delete L2.disc[simT(i)];
  const r2 = await L2.tura(); assert.equal(r2 && r2.facut, true, JSON.stringify(r2)); assert.equal(L2.corp().n.faraFisier, 25); assert.equal(L2.corp().n.inUrma, 0);
  assert.ok(L2.jur.some((l) => l.includes(" · nemăsurate: 25 de monede (fără fișier: 25)")), L2.jur.join(" | "));
  for (const X of [L, L91, L20, L19, L2]) { assert.equal(X.k4.length, 0, "klines4h chemat"); assert.equal(X.nr(/pionex_klines/), 0, "cerere de lumânări"); }
});

await test("T5b discul în urmă la repornire (H6, lumea F1b a scepticului): colectorul pornit la 05:40, nicio monedă cu bara de 00:00 ⇒ nu public, nu notez, nu judec (rândul o dată pe bară); după ce clasamentul aduce barele, publică, notează ziua de azi și judecă ziua scadentă la +42; martorii: 50 de monede în urmă (49 măsurate) ⇒ tot nu; 39 în urmă (60 măsurate) ⇒ publică", async () => {
  const L = lumeT({ t: TT + 5 * ORA + 40 * MIN }), plin = {};
  for (let i = 1; i <= 110; i++) plin[simT(i)] = L.disc[simT(i)].slice();
  L.discLa(TT - H4);
  L.d.klines4h = async (s, p) => { L.k4.push([s, p]); if (plin[s]) L.disc[s] = plin[s].slice(); return []; };
  /* funding-ul la 4 h, ca plata de la ora ieșirii (04:00 UTC) să fie în răspuns (H2) */
  L.rate = () => { const r = [], ult = Math.floor(L.t / H4) * H4; for (let k = 0; k < 100; k++) r.push({ fundingTime: String(ult - k * H4 + 5), fundingRate: "0.0001" }); return r; };
  const bara0 = TT - 7 * ZI, i0 = plin[simT(1)].findIndex((b) => b.time === bara0), univ = {};
  for (let i = 1; i <= 99; i++) univ[simT(i)] = Number(plin[simT(i)][i0].close);
  const lista = [{ sym: simT(3), parte: "long", scor: 9, c0: univ[simT(3)] }, { sym: simT(50), parte: "short", scor: 9, c0: univ[simT(50)] }];
  L.stare = { ultimaBara: TT - H4, urm: { zile: [{ zi: isoZi(bara0), bara: bara0, lipsa: 0, lista, univ, pret: {}, fund: {} }], ultimaZi: TT - ZI } };
  const rand = "trend puternic: discul e în urmă (0 din 99 de monede au bara de la 00:00 UTC) - nu public și nu notez; reîncerc peste 10 min";
  assert.deepEqual(plain(await L.tura()), { facut: false, motiv: "disc în urmă" });
  assert.ok(L.jur.includes(rand), L.jur.join(" | "));
  assert.equal(L.post.length, 0); assert.equal(L.scrieri, 0); assert.equal(L.k4.length, 0, "nicio coadă"); assert.equal(L.nr(/type=pionex_funding/), 0, "niciun funding");
  assert.equal(L.stare.urm.zile.length, 1, "ziua scadentă nu s-a judecat (nici la +41)"); assert.equal(L.stare.urm.ultimaZi, TT - ZI, "nicio zi notată");
  assert.deepEqual(plain(await L.tura(10 * MIN)), { facut: false, motiv: "disc în urmă" });
  assert.equal(L.jur.filter((l) => l === rand).length, 1, "rândul o dată pe bară"); assert.equal(L.nr(/type=pionex_tickers/), 1, "tickerul barei, ținut (H8)");
  /* clasamentul aduce barele ⇒ la +10 min: publică, notează azi cu tot universul, judecă ziua de acum 7 zile la +42 (bara TT), fără nicio coadă */
  for (const s of Object.keys(plin)) L.disc[s] = plin[s].slice();
  const r = await L.tura(10 * MIN); assert.equal(r && r.facut, true, JSON.stringify(r)); assert.equal(L.post.length, 1);
  const u = L.stare.urm, zj = u.judecate.find((z) => z.bara === bara0), zAzi = u.zile.find((z) => z.bara === TT);
  assert.ok(zj, "ziua de acum 7 zile e judecată"); assert.ok(zAzi, "ziua de azi e notată"); assert.equal(Object.keys(zAzi.univ).length, 99); assert.equal(zAzi.lipsa, 0);
  const C = TPt.PRAGURI.cost, c42 = (s) => Number(plin[s][plin[s].length - 1].close), m = Object.keys(univ).reduce((a, s) => a + c42(s) / univ[s] - 1 - C, 0) / 99;
  aproape(zj.long.sE, c42(simT(3)) / univ[simT(3)] - 1 - C - m, 1e-12, "long.sE cu +42"); aproape(zj.short.sE, -(c42(simT(50)) / univ[simT(50)] - 1) - C + m + 2 * C, 1e-12, "short.sE cu +42");
  assert.equal(L.k4.length, 0, "barele erau pe disc: nicio coadă"); assert.equal(u.iesiriRezerva, 0, "nicio ieșire din rezervă");
  /* martorii: pragul pazei e jumătate din univers (49,5 din 99) */
  for (const [nUrma, masurate, publica] of [[50, 49, false], [39, 60, true]]) {
    const M = lumeT({ t: TT + 5 * ORA + 40 * MIN }); for (let i = 99 - nUrma + 1; i <= 99; i++) M.disc[simT(i)] = serie(200, 1000 + i, 0, TT - H4);
    const rM = await M.tura();
    if (publica) { assert.equal(rM && rM.facut, true, nUrma + " în urmă: " + JSON.stringify(rM)); assert.equal(M.corp().n.inUrma, nUrma); assert.equal(M.corp().n.masurate, masurate); }
    else { assert.deepEqual(plain(rM), { facut: false, motiv: "disc în urmă" }, nUrma + " în urmă"); assert.ok(M.jur.some((l) => l.includes("(" + masurate + " din 99 de monede au bara de la 00:00 UTC)")), M.jur.join(" | ")); assert.equal(M.post.length, 0); }
  }
});

await test("T5c paza de repornire lângă prag și ordinea ei (H6, H8; revizia a doua): universul de 100 cu 50 de monede măsurate ⇒ publică, cu 49 ⇒ nu (pragul e „sub jumătate”); la 04:30, cu tot discul în urmă, tura AȘTEAPTĂ clasamentul (null, „aștept”), nu raportează „disc în urmă”; rândurile „aștept” și „discul e în urmă” se scriu o dată pe FIECARE bară", async () => {
  /* universul de 100: C100 urcă la 1 M (ca în T5) */
  const sutaT = (X) => { const tk = X.tickere; X.tickere = () => tk().map((x) => (x.symbol === simT(100) ? Object.assign({}, x, { amount: "1000000" }) : x)); };
  for (const [nUrma, publica] of [[50, true], [51, false]]) {
    const M = lumeT({ t: TT + 5 * ORA + 40 * MIN }); sutaT(M);
    for (let i = 100 - nUrma + 1; i <= 100; i++) M.disc[simT(i)] = serie(200, 1000 + i, 0, TT - H4);
    const r = await M.tura();
    if (publica) { assert.equal(r && r.facut, true, nUrma + " în urmă: " + JSON.stringify(r)); assert.deepEqual([M.corp().n.univers, M.corp().n.masurate], [100, 50], "50 din 100 măsurate"); }
    else { assert.deepEqual(plain(r), { facut: false, motiv: "disc în urmă" }, nUrma + " în urmă"); assert.ok(M.jur.some((l) => l.includes("(49 din 100 de monede au bara de la 00:00 UTC)")), M.jur.join(" | ")); }
  }
  /* 04:30, cu tot discul în urmă (clasamentul n-a rulat încă după 04:00): așteptarea vine ÎNAINTEA pazei */
  const A = lumeT({ t: TT + 4 * ORA + 30 * MIN }); A.discLa(TT - H4);
  assert.equal(await A.tura(), null, "04:30: aștept clasamentul, nu „disc în urmă”");
  assert.ok(A.jur.includes("trend puternic: aștept clasamentul - 99 de monede fără bara de la 00:00 UTC pe disc"), A.jur.join(" | "));
  assert.ok(!A.jur.some((l) => l.includes("discul e în urmă")), A.jur.join(" | "));
  /* bara următoare (08:30), discul tot vechi: încă un rând „aștept” */
  A.t = TT + 8 * ORA + 30 * MIN; assert.equal(await A.tura(), null, "08:30: tot aștept");
  assert.equal(A.jur.filter((l) => l.includes("aștept clasamentul")).length, 2, "un rând „aștept” pe fiecare bară: " + A.jur.join(" | "));
  /* paza la 05:40 și la 09:40 (după cele 90 de minute ale fiecărei bare), discul tot vechi ⇒ câte un rând „discul e în urmă” pe bară */
  const Z = lumeT({ t: TT + 5 * ORA + 40 * MIN }); Z.discLa(TT - H4);
  assert.deepEqual(plain(await Z.tura()), { facut: false, motiv: "disc în urmă" });
  Z.t = TT + 9 * ORA + 40 * MIN; assert.deepEqual(plain(await Z.tura()), { facut: false, motiv: "disc în urmă" });
  assert.equal(Z.jur.filter((l) => l.includes("discul e în urmă")).length, 2, "un rând „discul e în urmă” pe fiecare bară: " + Z.jur.join(" | "));
});

await test("T6 gol în bare (Review Focus 1): moneda fără bara T − 40 h ⇒ n.bareLipsa 1 și nu e în listă", async () => {
  const L = lumeT(), s = simT(LONG_T[0]); L.disc[s] = L.disc[s].filter((b) => b.time !== TT - 40 * ORA);
  const r = await L.tura(), c = L.corp(); assert.equal(r && r.facut, true, JSON.stringify(r));
  assert.equal(c.n.bareLipsa, 1); assert.ok(!c.lista.some((x) => x.sym === s)); assert.equal(c.lista.length, 7); assert.equal(c.n.masurate, 98);
});

/* T7: corpurile se fac înaintea testului, ca mărimea celui de 20 de rânduri să apară în numele testului */
const T7 = await (async () => { try { const L = lumeT(); await L.tura(); const M = lumeT({ deriva: (i) => (i <= 25 ? (i % 2 ? 0.01 : -0.01) : 0) }); await M.tura(); return { L, M }; } catch (e) { return { e }; } })();
const marimeT7 = T7.M && T7.M.corp() ? JSON.stringify(T7.M.corp()).length : null;
await test("T7 corpul: cheile exacte, prețul barei T de pe disc (nu tickerul), spark de 30, numere finite sau null; cererile: 1 ticker, câte un funding pe rând, nicio lumânare; mărimea la 20 de rânduri: " + (marimeT7 == null ? "—" : TextRo.cate(marimeT7, "caracter", "caractere")) + " < 65.536", () => {
  if (T7.e) throw T7.e;
  for (const [L, nume] of [[T7.L, "lumea de bază"], [T7.M, "25 de monede tari"]]) {
    const c = L.corp(); assert.ok(c, nume + ": niciun POST");
    assert.deepEqual(Object.keys(c).sort(), ["bara", "la", "lista", "n", "urmarire"], nume);
    assert.equal(c.la, ACUM_T); assert.equal(c.bara, TT); assert.equal(L.post.length, 1); assert.equal(L.post[0][0], "/api/istoric-bot?action=trendPuternic");
    assert.ok(c.lista.length >= 1 && c.lista.length <= 20, nume + ": " + c.lista.length);
    for (const x of c.lista) {
      assert.deepEqual(Object.keys(x).sort(), ["amp", "er14", "er3", "f7", "parte", "pret", "r14", "r3", "s", "scor", "spark", "sym", "vol"], x.sym);
      assert.equal(x.pret, Number(L.disc[x.sym][199].close), x.sym + ": prețul = închiderea barei T de pe disc"); assert.notEqual(x.pret, 999);
      assert.equal(x.spark.length, 30, x.sym); assert.equal(x.s + "_USDT_PERP", x.sym); assert.ok(Number.isInteger(x.vol), x.sym + ": vol " + x.vol);
    }
    numereBune(L.post[0][2], nume);
    assert.ok(JSON.stringify(c).length < 65536, nume + ": " + JSON.stringify(c).length);
    assert.equal(L.nr(/^\/api\/market\?type=pionex_tickers&market=PERP$/), 1, nume + ": tickerul");
    assert.equal(L.nr(/type=pionex_funding/), c.lista.length, nume + ": funding-ul");
    for (const x of c.lista) assert.ok(L.cereri.includes("/api/market?type=pionex_funding&symbol=" + x.sym), x.sym);
    assert.equal(L.nr(/pionex_klines/), 0); assert.equal(L.k4.length, 0); assert.equal(L.cereri.length, 1 + c.lista.length, nume + ": " + L.cereri.join(" "));
  }
  assert.equal(T7.L.corp().lista.length, 8); assert.equal(T7.M.corp().lista.length, 20, "plafonul de 20 de rânduri");
});

await test("T8 funding-ul (Review Focus 3): o cerere pe rând, cu 1.600 ms între ele; tura de la bara următoare (08:11) nu mai cere funding-ul (ținut 4 h), dar cere tickerul barei noi (H8); la 12:11 și la 4 h + 1 ms după citire se cere din nou, cu la = acum (H11); cererea picată ⇒ f7 null, faraFunding 1, nimic în cache", async () => {
  const L = lumeT(); await L.tura(); const c = L.corp(), n = c.lista.length;
  assert.equal(L.nr(/type=pionex_funding/), n); assert.deepEqual(plain(L.pauze), Array(n - 1).fill(1600));
  for (const x of c.lista) { aproape(x.f7, 0.0021, 1e-12, "f7 " + x.s); assert.equal(L.stare.fund[x.sym].la, ACUM_T, "cache " + x.s); aproape(L.stare.fund[x.sym].f7, 0.0021, 1e-12, "cache f7 " + x.s); }
  L.discLa(TT + H4); L.t = TT + 8 * ORA + 11 * MIN; const r = await L.tura();
  assert.equal(r && r.facut, true, JSON.stringify(r)); assert.equal(L.corp().bara, TT + H4); assert.equal(L.corp().lista.length, n);
  assert.equal(L.nr(/type=pionex_tickers/), 2, "tickerul barei noi se cere din nou (H8: o dată pe bară, nu o dată de la pornire)");
  assert.equal(L.nr(/type=pionex_funding/), n, "în 4 ore funding-ul nu se cere din nou"); for (const x of L.corp().lista) aproape(x.f7, 0.0021, 1e-12, "f7 din cache " + x.s);
  /* 12:11 (bara de 08:00, discul adus): citirea are 7 h 59 min ⇒ se cere din nou pentru toate rândurile, iar cache-ul se reînnoiește */
  L.discLa(TT + 2 * H4); L.t = TT + 12 * ORA + 11 * MIN; const r12 = await L.tura(); assert.equal(r12 && r12.facut, true, JSON.stringify(r12));
  assert.equal(L.nr(/type=pionex_funding/), n + L.corp().lista.length, "peste 4 ore funding-ul se cere din nou");
  for (const x of L.corp().lista) assert.equal(L.stare.fund[x.sym].la, L.t, "cache reînnoit " + x.s);
  /* exact 4 h + 1 ms după citire (bara de 04:00): ținut strict sub 4 h ⇒ se cere din nou */
  const L4 = lumeT(); await L4.tura(); L4.discLa(TT + H4); L4.t = ACUM_T + 4 * ORA + 1; const r4 = await L4.tura();
  assert.equal(r4 && r4.facut, true, JSON.stringify(r4)); assert.equal(L4.corp().lista.length, n);
  assert.equal(L4.nr(/type=pionex_funding/), 2 * n, "la 4 h + 1 ms funding-ul se cere din nou"); for (const x of L4.corp().lista) assert.equal(L4.stare.fund[x.sym].la, L4.t, "cache reînnoit " + x.s);
  const L2 = lumeT(), s = simT(LONG_T[0]); L2.pica.fund.add(s); await L2.tura(); const c2 = L2.corp(), x2 = c2.lista.find((x) => x.sym === s);
  assert.ok(x2, "moneda e în listă"); assert.equal(x2.f7, null); assert.equal(c2.n.faraFunding, 1);
  assert.ok(!(s in L2.stare.fund), "cererea picată nu intră în cache"); assert.equal(Object.keys(L2.stare.fund).length, n - 1);
  assert.ok(L2.jur.some((l) => l.includes(" · funding necitit la 1 monedă")), L2.jur.join(" | "));
});

await test("T8b tickerul se cere din nou la bara următoare și universul vine din el (H8, revizia a doua): C001 coborât sub 1 M în tickerul de la 08:11 ⇒ 2 cereri de ticker, universul 98 (nu cel de la pornire)", async () => {
  const L = lumeT(), r1 = await L.tura(); assert.equal(r1 && r1.facut, true, JSON.stringify(r1)); assert.equal(L.nr(/type=pionex_tickers/), 1);
  const tk = L.tickere; L.tickere = () => tk().map((x) => (x.symbol === simT(1) ? Object.assign({}, x, { amount: "500000" }) : x));
  L.discLa(TT + H4); L.t = TT + 8 * ORA + 11 * MIN; const r2 = await L.tura(); assert.equal(r2 && r2.facut, true, JSON.stringify(r2));
  assert.equal(L.nr(/type=pionex_tickers/), 2, "tickerul barei noi");
  assert.equal(L.corp().n.univers, 98, "C001 a ieșit din univers (volumul din tickerul barei noi)");
});

await test("T8c o monedă Long a listei iese din ticker după notare (H8 + H1, revizia a doua): judecata de la +43 vede tickerul ei de acum ⇒ ultima închidere de pe disc (+30), delistate 1, nicio coadă pentru ea; ziua e judecată din prima, cu toate cele 5 tranzacții Long în E și în M (fără ea, ziua ar aștepta 48 h și ar ieși „fără preț”, adică supraviețuitoarele)", async () => {
  const L = lumeT(); L.rate = () => { const r = [], ult = Math.floor(L.t / H4) * H4; for (let k = 0; k < 100; k++) r.push({ fundingTime: String(ult - k * H4 + 5), fundingRate: "0.0001" }); return r; };
  const r1 = await L.tura(); assert.equal(r1 && r1.facut, true, JSON.stringify(r1));
  const D = simT(10), tk = L.tickere; assert.ok(L.stare.urm.zile[0].lista.some((x) => x.sym === D && x.parte === "long"), "C010 e Long în lista zilei");
  L.tickere = () => tk().filter((x) => x.symbol !== D);
  L.discLa(TT + 42 * H4); L.disc[D] = L.disc[D].filter((b) => b.time <= TT + 30 * H4);
  L.t = TT + 43 * H4 + 12 * MIN; const r = await L.tura(); assert.equal(r && r.facut, true, JSON.stringify(r));
  assert.equal(L.nr(/type=pionex_tickers/), 2, "tickerul barei de judecată");
  const u = L.stare.urm, zj = u.judecate.find((z) => z.bara === TT); assert.ok(zj, "ziua judecată la +43");
  assert.deepEqual([u.delistate, u.faraPret, u.faraPretPiata, zj.long.nE, zj.long.nM], [1, 0, 0, 5, 5], "delistata rămâne în E și M");
  assert.equal(L.k4.filter((x) => x[0] === D).length, 0, "nicio coadă pentru moneda ieșită din ticker");
});

await test("T9 POST picat: tura aruncă mai departe; ultimaBara rămâne cea veche, notarea rămâne pe disc; la +10 min trimite, fără a doua notare și fără funding cerut din nou", async () => {
  const L = lumeT({ stare: { ultimaBara: TT - H4 } }); L.pica.post = true;
  await assert.rejects(L.tura(), /HTTP 500/);
  assert.equal(L.stare.ultimaBara, TT - H4); assert.equal(L.stare.urm.zile.length, 1, "notarea e pe disc"); assert.equal(L.post.length, 0);
  L.pica.post = false; assert.equal(await L.tura(9 * MIN), null, "sub 10 min nu reîncearcă");
  const r = await L.tura(MIN);
  assert.equal(r && r.facut, true, JSON.stringify(r)); assert.equal(L.post.length, 1); assert.equal(L.stare.ultimaBara, TT);
  assert.equal(L.stare.urm.zile.length, 1, "fără a doua notare a zilei"); assert.equal(L.nr(/type=pionex_funding/), 8, "funding-ul din cache");
  assert.equal(L.nr(/type=pionex_tickers/), 1, "tickerul barei, ținut după POST-ul picat (H8)");
});

await test("T10 notarea: la bara de 00:00 UTC ziua primește lista (sym, parte, scor, c0) și prețurile universului, c0 = închiderea de pe disc; tura de la 04:00 nu notează; 05.12 după 03.12 ⇒ sarite 1", async () => {
  const { noteaza } = await TURA(), L = lumeT(); await L.tura();
  const u = L.stare.urm, c = L.corp(), c0 = (s) => Number(L.disc[s][199].close);
  assert.equal(u.zile.length, 1); const z = u.zile[0];
  assert.equal(z.zi, "2026-12-03"); assert.equal(z.bara, TT); assert.equal(z.lipsa, 0, "toate cele 99 de monede au c0");
  assert.deepEqual(z.lista, c.lista.map((x) => ({ sym: x.sym, parte: x.parte, scor: x.scor, c0: c0(x.sym) })));
  assert.equal(Object.keys(z.univ).length, 99); for (const s of Object.keys(z.univ)) assert.equal(z.univ[s], c0(s), s);
  assert.deepEqual(z.pret, {}); assert.deepEqual(z.fund, {});
  L.discLa(TT + H4); L.t = TT + 8 * ORA + 11 * MIN; await L.tura();
  assert.equal(L.corp().bara, TT + H4); assert.equal(L.stare.urm.zile.length, 1, "tura de la 04:00 nu notează");
  const u2 = plain(L.stare.urm), T05 = TT + 2 * ZI, m = [{ sym: "X_USDT_PERP", vol: 5e6, m: { pret: 2 } }];
  noteaza(u2, T05, { lista: [] }, m, TPt.PRAGURI);
  assert.equal(u2.sarite, 1); assert.equal(u2.zile.length, 2); assert.equal(u2.zile[1].zi, "2026-12-05"); assert.deepEqual(plain(u2.zile[1].univ), { X_USDT_PERP: 2 });
  noteaza(u2, T05, { lista: [] }, m, TPt.PRAGURI); assert.equal(u2.zile.length, 2, "a doua oară în aceeași zi: nimic"); assert.equal(u2.sarite, 1);
  /* lipsa (H6) = monedele universului fără c0 la notare: fără fișier (m null) și „în urmă” */
  const u3 = {}; noteaza(u3, TT, { lista: [] }, m.concat([{ sym: "Y_USDT_PERP", vol: 5e6, m: null }, { sym: "Z_USDT_PERP", vol: 5e6, m: { lipsa: "în urmă" } }]), TPt.PRAGURI);
  assert.equal(u3.zile[0].lipsa, 2); assert.deepEqual(plain(u3.zile[0].univ), { X_USDT_PERP: 2 });
});

/* lumea judecății (T11): discul de bare, tickerul (Set), cozile (klines4h prefăcut: pune pe disc seria plină, până la +42) și funding-ul pe monedă */
function lumeJ() {
  const J = { t: 0, disc: {}, plin: {}, ticker: new Set(), fund: {}, k4: [], cereri: [], pauze: [] };
  J.d = { acum: () => J.t, jurnal: () => {}, pauza: async (ms) => { J.pauze.push(ms); }, citesteBare: (s) => (J.disc[s] ? J.disc[s].slice() : null),
    klines4h: async (s, p) => { J.k4.push({ s, p }); if (J.plin[s]) J.disc[s] = J.plin[s]; return J.disc[s] || []; },
    cere: async (cale) => {
      J.cereri.push(cale); const u = new URL(cale, "http://radar"), f = J.fund[u.searchParams.get("symbol")];
      return u.searchParams.get("type") === "pionex_funding" && typeof f === "function" ? { result: true, data: { rates: f(J.t) } } : { result: false, error: "Pionex funding unavailable", retryAfter: null };
    },
    TrendPuternic: TPt };
  /* o monedă a zilei `bara`: închiderile c0 până la bară, apoi spre c1 (atinsă la bara +kc); pe disc până la +pana (coada: +35 pe disc, +42 după cerere) */
  J.moneda = (x, bara, c0, c1, o = {}) => {
    const sym = x + "_USDT_PERP", kc = o.kc || 42;
    const bare = (pana) => { const b = []; for (let k = -5; k <= pana; k++) { const c = k <= 0 ? c0 : k === kc ? c1 : c0 + (c1 - c0) * k / kc; b.push({ time: bara + k * H4, open: String(c), high: String(c * 1.001), low: String(c * 0.999), close: String(c), volume: "1000" }); } return b; };
    if (o.fisier !== false) J.disc[sym] = bare(o.coada ? 35 : o.pana == null ? 42 : o.pana);
    if (o.coada) J.plin[sym] = bare(42);
    if (o.ticker !== false) J.ticker.add(sym);
    if (o.fund) J.fund[sym] = o.fund;
    return sym;
  };
  return J;
}
/* ratele Pionex la 8 h (00:00 / 08:00 / 16:00 UTC, + 3 ms) sau la pasul dat (4 h: plata de la 04:00 UTC = ora ieșirii, H2), de la bara − 2 zile
   până la „acum”, ultimele 100; val(t) = null ⇒ rata lipsește */
const rateJ = (bara, val, pasR) => (acum) => { const o = []; for (let t = bara - 2 * ZI; t <= acum; t += pasR || 8 * ORA) { const v = val(t); if (v != null) o.push({ fundingTime: t + 3, fundingRate: v }); } return o.slice(-100); };

let stareT11 = null, acumT11 = null;
await test("T11 judecata (Review Focus 3 și 5, H1–H3): prețul = bara exactă +42 de pe disc; moneda din ticker fără ea ⇒ coada întâi (≤ 20 pe zi UTC, întâi listele); delistata la ultima închidere; fără preț după 48 h (la 48 h − 1 min așteaptă, la + 1 min se închide); funding-ul gata doar cu plata de la t1, care intră în sumă; neacoperit / picat; ziua fără niciun preț; banii cu semnul funding-ului și sumele zilei (sP, m, nPiata, lipsa)", async () => {
  const { noteaza, judeca } = await TURA(), P = TPt.PRAGURI, C = P.cost, J = lumeJ(), u = {}, r = (c0, c1) => c1 / c0 - 1;
  const ZM = TT, ZR = TT + ZI, ZF = TT + 2 * ZI, ZP = TT + 3 * ZI, ZQ = TT + 4 * ZI, ZN = TT + 5 * ZI, TERMEN = 43 * H4, TARZIU = TERMEN + 48 * ORA;
  const rand = (sym, parte, c0) => ({ sym, parte, scor: 9, pret: c0 }), univ = (l) => l.map(([sym, c0]) => ({ sym, vol: 5e6, m: { pret: c0 } })), ok = (Z) => rateJ(Z, () => 0.0001, 4 * ORA);
  /* ziua M (03.12): un Long și un Short, ambele 100 → 105; ratele la 8 h: 0,001 de trei ori în (bara + 4 h, t1], 0,5 la bară și la bara + 4 h
     (o rată de 04:00, chiar t0), care nu intră; plus 0,002 chiar la t1 = bara + 43·4 h, care intră în sumă și face funding-ul „gata” (H2,
     scepticul pe-viu); MU1 are discul până la +40 (ieșită din topul clasamentului), MU2 până la +35: amândouă în ticker ⇒ câte o coadă, care
     aduce bara +42 (H1: coada întâi, nu rezerva de 6 bare) */
  const bani = (t) => (t === ZM || t === ZM + 7 * ZI + 8 * ORA ? 0.5 : t === ZM + 8 * ORA || t === ZM + 3 * ZI + 16 * ORA || t === ZM + 7 * ZI ? 0.001 : 0);
  const rateM = (acum) => rateJ(ZM, bani)(acum).concat([{ fundingTime: ZM + 4 * ORA + 3, fundingRate: 0.5 }, { fundingTime: ZM + 43 * H4 + 3, fundingRate: 0.002 }]).sort((a, b) => a.fundingTime - b.fundingTime);
  const ML = J.moneda("ML", ZM, 100, 105, { fund: rateM }), MS = J.moneda("MS", ZM, 100, 105, { fund: rateM }), MU1 = J.moneda("MU1", ZM, 50, 55, { coada: true }), MU2 = J.moneda("MU2", ZM, 20, 19, { coada: true });
  J.disc[MU1] = J.plin[MU1].filter((b) => b.time <= ZM + 40 * H4);
  noteaza(u, ZM, { lista: [rand(ML, "long", 100), rand(MS, "short", 100)] }, univ([[ML, 100], [MS, 100], [MU1, 50], [MU2, 20]]), P);
  /* ziua R (04.12): RE și RF (ale listei) + RU01…RU19 (ale pieței) n-au bara +42 pe disc, dar sunt în ticker (21 de cozi); RE și RF stau ultimele
     în ordinea universului; RB are funding-ul cu un gol de o zi (neacoperit); RH a ieșit din ticker, cu bare până la +30 */
  const RA = J.moneda("RA", ZR, 100, 110, { fund: ok(ZR) }), RB = J.moneda("RB", ZR, 100, 90, { fund: rateJ(ZR, (t) => (t > ZR + 2 * ZI && t < ZR + 3 * ZI ? null : 0.0001), 4 * ORA) });
  const RE = J.moneda("RE", ZR, 100, 80, { coada: true, fund: ok(ZR) }), RF = J.moneda("RF", ZR, 100, 120, { coada: true, fund: ok(ZR) }), RH = J.moneda("RH", ZR, 100, 70, { kc: 30, pana: 30, ticker: false });
  const RN = [11, 12, 9].map((c1, k) => J.moneda("RN" + (k + 1), ZR, 10, c1)), RU = Array.from({ length: 19 }, (_, k) => J.moneda("RU" + String(k + 1).padStart(2, "0"), ZR, 10, 10 + (k + 1) / 10, { coada: true }));
  noteaza(u, ZR, { lista: [rand(RA, "long", 100), rand(RB, "long", 100), rand(RF, "long", 100), rand(RE, "short", 100)] }, univ([[RA, 100], [RB, 100], [RH, 100], ...RN.map((x) => [x, 10]), ...RU.map((x) => [x, 10]), [RE, 100], [RF, 100]]), P);
  /* ziua F (05.12): cererea de funding a lui FD pică mereu */
  const FD = J.moneda("FD", ZF, 100, 95, { fund: "pica" }), FN = J.moneda("FN1", ZF, 10, 10.5);
  noteaza(u, ZF, { lista: [rand(FD, "short", 100)] }, univ([[FD, 100], [FN, 10]]), P);
  /* ziua P (06.12): PC (a listei) fără nicio bară după bara de decizie și ieșită din ticker */
  const PC = J.moneda("PC", ZP, 100, 100, { pana: 0, ticker: false }), PL = J.moneda("PL", ZP, 100, 104, { fund: ok(ZP) }), PN = J.moneda("PN1", ZP, 10, 9);
  noteaza(u, ZP, { lista: [rand(PC, "long", 100), rand(PL, "long", 100)] }, univ([[PC, 100], [PL, 100], [PN, 10]]), P);
  /* ziua Q (07.12): QG (doar a pieței) fără fișier și fără ticker */
  const QL = J.moneda("QL", ZQ, 100, 103, { fund: ok(ZQ) }), QG = J.moneda("QG", ZQ, 100, 100, { fisier: false, ticker: false }), QN = J.moneda("QN1", ZQ, 10, 10);
  noteaza(u, ZQ, { lista: [rand(QL, "long", 100)] }, univ([[QL, 100], [QG, 100], [QN, 10]]), P);
  /* ziua N (08.12): nicio monedă cu preț */
  const N1 = J.moneda("NX1", ZN, 100, 100, { fisier: false, ticker: false }), N2 = J.moneda("NX2", ZN, 100, 100, { fisier: false, ticker: false });
  noteaza(u, ZN, { lista: [rand(N1, "long", 100)] }, univ([[N1, 100], [N2, 100]]), P);
  assert.equal(u.zile.length, 6); assert.equal(u.sarite, 0);
  const jud = async (t) => { J.t = t; J.k4.length = 0; J.cereri.length = 0; J.pauze.length = 0; await judeca(u, J.d, t, J.ticker, P); };
  const zi = (bara) => u.judecate.find((z) => z.bara === bara), asteapta = (bara) => u.zile.some((z) => z.bara === bara), fJ = (s) => "/api/market?type=pionex_funding&symbol=" + s;

  /* 1. 10.12 04:12, ziua M: ML și MS cu +42 pe disc; MU1 și MU2 ⇒ câte o cerere klines4h(sym, null), care aduce +42; banii, cu semnul
     funding-ului și cu plata de la t1 (H2, H11): long.sM = 0,05 − 0,0013 − 0,005; short.sM = −0,05 − 0,0013 + 0,005 */
  await jud(ZM + TERMEN + 12 * MIN);
  assert.deepEqual(J.k4.map((x) => [x.s, x.p]), [[MU1, null], [MU2, null]]); assert.equal(u.coada.total, 2);
  const zm = zi(ZM); assert.ok(zm, "ziua M judecată");
  aproape(zm.long.sM, 0.0437, 1e-12, "long.sM cu rata de la t1 (long-ul plătește rata pozitivă)"); aproape(zm.short.sM, -0.0463, 1e-12, "short.sM cu rata de la t1 (short-ul o primește)");
  assert.deepEqual([zm.long.nE, zm.long.nM, zm.long.cont, zm.short.nE, zm.short.nM, zm.short.cont], [1, 1, 1, 1, 1, 0]);
  const mM = (2 * r(100, 105) + r(50, 55) + r(20, 19)) / 4;
  aproape(zm.long.sE, r(100, 105) - mM, 1e-12, "long.sE: piața pe ML, MS, MU1 și MU2 (prețurile aduse de coadă)"); aproape(zm.short.sE, mM - r(100, 105), 1e-12, "short.sE");
  /* sumele zilei (H3): lista pe preț după cost, piața pe parte, monedele ei cu preț, lipsa de la notare */
  aproape(zm.long.sP, 0.0487, 1e-12, "long.sP"); aproape(zm.short.sP, -0.0513, 1e-12, "short.sP");
  aproape(zm.long.m, mM - C, 1e-12, "long.m"); aproape(zm.short.m, -mM - C, 1e-12, "short.m");
  assert.deepEqual([zm.long.nPiata, zm.short.nPiata, zm.lipsa], [4, 4, 0]);
  assert.deepEqual(Object.keys(zm).sort(), ["bara", "lipsa", "long", "noi", "short", "zi"]); assert.deepEqual(Object.keys(zm.long).sort(), ["cont", "m", "nE", "nM", "nPiata", "sE", "sM", "sP"]);
  assert.equal(u.zile.length, 5, "celelalte zile n-au încă 7 zile"); assert.equal(u.iesiriRezerva, 0, "nicio ieșire din rezervă");

  /* 2. 11.12 04:12, ziua R: 21 de monede fără bara +42 pe disc ⇒ 20 de cozi azi, întâi cele 2 ale listei; a 21-a așteaptă */
  await jud(ZR + TERMEN + 12 * MIN);
  const cozi = J.k4.map((x) => x.s);
  assert.equal(cozi.length, 20, cozi.join(" ")); assert.deepEqual(cozi.slice(0, 2).sort(), [RE, RF].sort(), "întâi monedele listei: " + cozi.slice(0, 3).join(" "));
  assert.ok(!cozi.includes(RU[18]), "a 21-a trebuia să aștepte"); assert.ok(!cozi.includes(RH), "RH nu e în ticker: fără coadă");
  assert.ok(J.k4.every((x) => x.p === null)); assert.equal(u.coada.total, 22); assert.ok(asteapta(ZR), "ziua R așteaptă a 21-a monedă");
  /* întâi judecata (RA, RB, RF, RE), apoi cererile de la mijlocul ferestrei ale zilelor care încă așteaptă (critic-1, T11m), doar în [t0 + 84 h,
     t0 + 100 h) (revizia reparațiilor, funding-2: după prag, la 1 h, cererea nu mai ajunge la t0): QL e acum la mijlocul zilei Q; zilele F și P
     au trecut de prag, deci cererile lor picate (FD, PC) nu se mai reiau */
  assert.deepEqual(J.cereri, [RA, RB, RF, RE, QL].map(fJ), "funding-ul: " + J.cereri.join(" ")); assert.deepEqual(plain(J.pauze), Array(4).fill(1600));
  /* 3. 11.12 08:12, aceeași zi UTC ⇒ nicio coadă; funding-ul citit (gata, cu plata de la t1) nu se cere din nou; ziua Q a trecut de t0 + 100 h ⇒ nimic */
  await jud(ZR + TERMEN + 4 * ORA + 12 * MIN);
  assert.equal(J.k4.length, 0); assert.ok(asteapta(ZR)); assert.deepEqual(J.cereri, []);
  /* 4. 12.12 00:12, ziua UTC următoare ⇒ a 21-a; ziua R are tot ⇒ se judecă fără să aștepte 48 h */
  await jud(ZR + TERMEN + 20 * ORA + 12 * MIN);
  assert.deepEqual(J.k4.map((x) => x.s), [RU[18]]); assert.equal(u.coada.total, 23);
  const zr = zi(ZR); assert.ok(zr, "ziua R judecată");
  assert.equal(u.delistate, 1, "RH: ieșită din ticker ⇒ ultima închidere"); assert.equal(u.incomplete, 1, "RB: funding-ul neacoperit"); assert.equal(u.incompletePas, 0, "RB plătește la 4 h, nu mai des");
  assert.deepEqual([zr.long.nE, zr.long.nM, zr.short.nE, zr.short.nM], [3, 2, 1, 1], "RB rămâne în E, iese din M: nM = nE − 1");
  const retR = [r(100, 110), r(100, 90), r(100, 70), r(10, 11), r(10, 12), r(10, 9), ...RU.map((_, k) => r(10, 10 + (k + 1) / 10)), r(100, 80), r(100, 120)], mR = retR.reduce((a, b) => a + b, 0) / retR.length;
  aproape(zr.long.sE, r(100, 110) + r(100, 90) + r(100, 120) - 3 * mR, 1e-12, "long.sE (piața cu RH la bara +30)"); aproape(zr.short.sE, mR - r(100, 80), 1e-12, "short.sE");
  aproape(zr.long.sP, r(100, 110) + r(100, 90) + r(100, 120) - 3 * C, 1e-12, "long.sP (cu RB)"); assert.deepEqual([zr.long.nPiata, zr.short.nPiata], [27, 27]);
  const f21 = TPt.fundingFereastra(ok(ZR)(J.t), ZR + H4, ZR + TERMEN); assert.equal(f21.acoperit, true);
  aproape(zr.long.sM, r(100, 110) + r(100, 120) - 2 * C - 2 * f21.suma, 1e-12, "long.sM (fără RB)"); aproape(zr.short.sM, -r(100, 80) - C + f21.suma, 1e-12, "short.sM");
  /* 5. 12.12 04:12, ziua F: cererea de funding pică ⇒ ziua așteaptă */
  await jud(ZF + TERMEN + 12 * MIN);
  assert.ok(asteapta(ZF), "ziua F așteaptă funding-ul"); assert.deepEqual(J.cereri, [FD, N1].map(fJ), "FD la judecată, apoi NX1 la mijloc (ziua P a trecut de t0 + 100 h)"); assert.equal(u.faraFunding, 0);
  /* 6. 14.12 03:59, cu un minut înainte de cele 48 h ⇒ tot așteaptă; 14.12 04:01, la un minut după ⇒ fără funding, numărată; tranzacția rămâne
     în E, iese din M (H11) */
  await jud(ZF + TARZIU - MIN);
  assert.ok(asteapta(ZF), "la 48 h − 1 min ziua F tot așteaptă"); assert.equal(u.faraFunding, 0);
  await jud(ZF + TARZIU + MIN);
  const zf = zi(ZF); assert.ok(zf, "ziua F judecată la 48 h + 1 min"); assert.equal(u.faraFunding, 1); assert.deepEqual([zf.short.nE, zf.short.nM], [1, 0]);
  aproape(zf.short.sE, -r(100, 95) + (r(100, 95) + r(10, 10.5)) / 2, 1e-12, "short.sE ziua F");
  /* 7. 15.12 04:12, ziua P după 48 h: PC (a listei) fără niciun preț ⇒ faraPret 1 și faraPretPiata 1; piața doar pe monedele cu preț */
  await jud(ZP + TARZIU + 12 * MIN);
  const zp = zi(ZP); assert.ok(zp, "ziua P judecată"); assert.deepEqual([u.faraPret, u.faraPretPiata], [1, 1]); assert.equal(zp.long.nE, 1);
  aproape(zp.long.sE, r(100, 104) - (r(100, 104) + r(10, 9)) / 2, 1e-12, "piața doar pe PL și PN1");
  /* 8. 16.12 04:12, ziua Q după 48 h: QG (doar a pieței) fără preț ⇒ crește doar faraPretPiata */
  await jud(ZQ + TARZIU + 12 * MIN);
  const zq = zi(ZQ); assert.ok(zq, "ziua Q judecată"); assert.deepEqual([u.faraPret, u.faraPretPiata], [1, 2]);
  aproape(zq.long.sE, r(100, 103) - (r(100, 103) + r(10, 10)) / 2, 1e-12, "piața doar pe QL și QN1");
  /* 9. 17.12 04:12, ziua N după 48 h: niciun preț în univers ⇒ nejudecată (monedele ei nu intră la „fără preț”) */
  await jud(ZN + TARZIU + 12 * MIN);
  assert.equal(u.nejudecate, 1); assert.equal(zi(ZN), undefined); assert.deepEqual([u.faraPret, u.faraPretPiata], [1, 2]);
  assert.equal(u.zile.length, 0); assert.deepEqual(u.judecate.map((z) => z.zi), ["2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"]);
  assert.deepEqual([u.iesiriRezerva, u.incompletePas], [0, 0], "nicio ieșire din rezervă, nicio monedă cu funding des");
  stareT11 = u; acumT11 = J.t;
});

await test("T11b numărătorile ajung pe pagină (Review Focus 5): textUrmarire pe starea de la sfârșitul lui T11 spune „fără preț de ieșire”, „monedă delistată”, cererile de bare și „fără funding complet”", async () => {
  const { rezumat } = await TURA(); assert.ok(stareT11, "T11 n-a lăsat starea");
  const t = TPt.textUrmarire(rezumat(stareT11, TPt, acumT11), "long", null);
  for (const x of ["fără preț de ieșire", "1 ieșire din monede delistate", "de bare pentru monedele fără bara de ieșire pe disc (de regulă ieșite din top)", "fără funding complet"]) assert.ok(t.includes(x), "lipsește „" + x + "” din: " + t);
  assert.ok(!/undefined|NaN/.test(t), t);
});

await test("T11c prețul de ieșire lângă prag (H1, H11): gol adevărat în barele Pionex (o bară închisă după +42) ⇒ după coadă, rezerva de cel mult 6 bare (+40 și +36 se iau, +35 nu); coada care aruncă se numără în buget, iar moneda ia rezerva abia la 48 h; ieșite din ticker ⇒ ultima închidere până la +42 (nu +44); funding-ul tăiat la t1 = închiderea barei +40; rPret > 0 cu rTot < 0 ⇒ cont 0", async () => {
  const { noteaza, judeca } = await TURA(), P = TPt.PRAGURI, C = P.cost, J = lumeJ(), u = {}, Z = TT, r = (c0, c1) => c1 / c0 - 1;
  const fara = (sym, k0, k1) => { J.disc[sym] = J.disc[sym].filter((b) => b.time < Z + k0 * H4 || b.time > Z + k1 * H4); };
  /* GR (a listei): +41 și +42 lipsesc, barele +43…+45 sunt pe disc; ratele la 4 h: 0,001 la bara + 20 h, 0,004 la +40 + 4 h (t1-ul rezervei), 0,008 la +42 */
  const GR = J.moneda("GR", Z, 100, 104, { kc: 40, pana: 45, fund: rateJ(Z, (t) => (t === Z + 20 * ORA ? 0.001 : t === Z + 164 * ORA ? 0.004 : t === Z + 168 * ORA ? 0.008 : 0), 4 * ORA) }); fara(GR, 41, 42);
  const GH = J.moneda("GH", Z, 100, 100.2, { fund: rateJ(Z, (t) => (t === Z + 8 * ORA ? 0.001 : 0), 4 * ORA) });
  const G6 = J.moneda("G6", Z, 10, 11, { kc: 36, pana: 45 }); fara(G6, 37, 42);
  const G7 = J.moneda("G7", Z, 10, 12, { kc: 35, pana: 45 }); fara(G7, 36, 42);
  const GD = J.moneda("GD", Z, 10, 9, { kc: 39, pana: 39, ticker: false }), GT = J.moneda("GT", Z, 10, 10.5, { kc: 38, pana: 38 });
  const GE = J.moneda("GE", Z, 10, 8, { kc: 41, pana: 44, ticker: false }); fara(GE, 42, 42);
  const k4 = J.d.klines4h; J.d.klines4h = async (s, p) => { const o = await k4(s, p); if (s === GT) throw new Error("HTTP 429 (lumea J)"); return o; };
  noteaza(u, Z, { lista: [GR, GH].map((sym) => ({ sym, parte: "long", scor: 9, pret: 100 })) }, [[GR, 100], [GH, 100], [G6, 10], [G7, 10], [GD, 10], [GT, 10], [GE, 10]].map(([sym, c0]) => ({ sym, vol: 5e6, m: { pret: c0 } })), P);
  const z0 = u.zile[0], f = (s) => "/api/market?type=pionex_funding&symbol=" + s, jud = async (t) => { J.t = t; J.k4.length = 0; J.cereri.length = 0; await judeca(u, J.d, t, J.ticker, P); };
  /* J1, 10.12 04:12: barele de după +42 nu sunt încă închise ⇒ coada pentru cele 4 monede din ticker fără +42 (întâi a listei), fără nicio rezervă */
  await jud(Z + 43 * H4 + 12 * MIN);
  assert.deepEqual(J.k4.map((x) => x.s), [GR, G6, G7, GT]); assert.equal(u.coada.total, 4, "și cererea care aruncă se numără în buget");
  assert.deepEqual(Object.keys(z0.pret).sort(), [GD, GE, GH].sort(), "fără rezervă înainte de un gol adevărat");
  assert.deepEqual(plain(z0.pret[GD]), { c1: 9, t1: Z + 40 * H4, delistata: true }); assert.deepEqual(plain(z0.pret[GE]), { c1: 8, t1: Z + 42 * H4, delistata: true }, "ultima închidere până la +42 (+41), nu +44");
  assert.deepEqual(J.cereri, [f(GH)]); assert.equal(u.zile.length, 1);
  /* J2, 10.12 08:12: bara +43 s-a închis ⇒ gol adevărat: GR la +40 (k = 2), G6 la +36 (k = 6); G7 (+35, k = 7) și GT (nicio bară după +42) așteaptă */
  await jud(Z + 44 * H4 + 12 * MIN);
  assert.deepEqual(J.k4.map((x) => x.s), [GR, G6, G7, GT], "coada se cere din nou la fiecare judecată"); assert.equal(u.coada.total, 8);
  assert.deepEqual(plain(z0.pret[GR]), { c1: 104, t1: Z + 41 * H4, rezerva: true }); assert.deepEqual(plain(z0.pret[G6]), { c1: 11, t1: Z + 37 * H4, rezerva: true });
  assert.ok(!z0.pret[G7] && !z0.pret[GT], "+35 nu se ia; fără gol adevărat nu se ia rezerva"); assert.deepEqual(J.cereri, [f(GR)]);
  aproape(z0.fund[GR].suma, 0.005, 1e-12, "funding-ul lui GR tăiat la t1 = închiderea barei +40 (0,001 + 0,004, fără 0,008)"); assert.equal(z0.fund[GR].acoperit, true);
  /* J3, 12.12 03:59 (48 h − 1 min după termen): zi UTC nouă ⇒ G7 și GT cer iar coada; ziua tot așteaptă */
  await jud(Z + 43 * H4 + 48 * ORA - MIN);
  assert.deepEqual(J.k4.map((x) => x.s), [G7, GT]); assert.equal(u.coada.total, 10); assert.equal(u.zile.length, 1, "la 48 h − 1 min ziua așteaptă"); assert.equal(u.judecate.length, 0);
  /* J4, 12.12 04:01 (48 h + 1 min): GT la rezerva de la +38, G7 fără preț ⇒ ziua se închide */
  await jud(Z + 43 * H4 + 48 * ORA + MIN);
  assert.equal(u.zile.length, 0); assert.equal(u.judecate.length, 1); assert.deepEqual(plain(z0.pret[GT]), { c1: 10.5, t1: Z + 39 * H4, rezerva: true });
  assert.deepEqual([u.iesiriRezerva, u.delistate, u.faraPretPiata, u.faraPret, u.faraFunding, u.incomplete, u.incompletePas], [3, 2, 1, 0, 0, 0, 0]);
  const zj = u.judecate[0], rGR = r(100, 104), rGH = r(100, 100.2), mL = (rGR + rGH + r(10, 11) + r(10, 9) + r(10, 10.5) + r(10, 8)) / 6 - C;
  assert.deepEqual([zj.long.nE, zj.long.nM, zj.long.cont, zj.long.nPiata], [2, 2, 1, 6], "GH: pe preț pe plus, după funding pe minus ⇒ nu „a continuat”");
  aproape(zj.long.sP, rGR + rGH - 2 * C, 1e-12, "long.sP"); aproape(zj.long.sM, rGR - C - 0.005 + rGH - C - 0.001, 1e-12, "long.sM");
  aproape(zj.long.m, mL, 1e-12, "long.m (G7 în afara pieței)"); aproape(zj.long.sE, rGR + rGH - 2 * C - 2 * mL, 1e-12, "long.sE");
  /* J5 (mutația M18): o zi judecată prima oară după ce +43 și +44 s-au închis (colectorul oprit peste termen) ⇒ moneda ieșită din ticker, cu golul
     la +42 și barele +43…+44 închise pe disc, ia tot ultima închidere până la +42 (+41), nu +44 */
  const J5 = lumeJ(), u5 = {}, GE5 = J5.moneda("GE5", Z, 10, 8, { kc: 41, pana: 44, ticker: false }), GN5 = J5.moneda("GN5", Z, 10, 10.4);
  J5.disc[GE5] = J5.disc[GE5].filter((b) => b.time !== Z + 42 * H4);
  noteaza(u5, Z, { lista: [] }, [[GE5, 10], [GN5, 10]].map(([sym, c0]) => ({ sym, vol: 5e6, m: { pret: c0 } })), P);
  const z5 = u5.zile[0]; J5.t = Z + 45 * H4 + 12 * MIN; await judeca(u5, J5.d, J5.t, J5.ticker, P);
  assert.deepEqual(plain(z5.pret[GE5]), { c1: 8, t1: Z + 42 * H4, delistata: true }, "ultima închidere până la +42 (+41), și cu +43 / +44 închise pe disc");
  assert.deepEqual([u5.judecate.length, u5.delistate], [1, 1]);
});

await test("T11d funding-ul e gata doar cu plata de la ora ieșirii (H2): fără rata de la t1 ziua așteaptă și cererea se repetă, rata de la t1 + 4 h nu intră; funding-ul la 1 h (100 de rate, fără începutul ferestrei) ⇒ incompletePas; fără plata de la t1 nici la 48 h ⇒ faraFunding; textul le spune", async () => {
  const { noteaza, judeca, rezumat } = await TURA(), P = TPt.PRAGURI, C = P.cost, J = lumeJ(), u = {}, Z = TT, r = (c0, c1) => c1 / c0 - 1;
  const HL = J.moneda("HL", Z, 100, 101, { fund: rateJ(Z, (t) => (t === Z + 8 * ORA ? 0.001 : t === Z + 176 * ORA ? 0.5 : 0)) });
  const HP = J.moneda("HP", Z, 100, 102, { fund: rateJ(Z, () => 0.0001, ORA) }), HF = J.moneda("HF", Z, 100, 97, { fund: rateJ(Z, (t) => (t <= Z + 160 * ORA ? 0.0001 : null)) }), HN = J.moneda("HN", Z, 10, 10);
  noteaza(u, Z, { lista: [[HL, "long"], [HP, "long"], [HF, "short"]].map(([sym, parte]) => ({ sym, parte, scor: 9, pret: 100 })) }, [[HL, 100], [HP, 100], [HF, 100], [HN, 10]].map(([sym, c0]) => ({ sym, vol: 5e6, m: { pret: c0 } })), P);
  const z0 = u.zile[0], f = (s) => "/api/market?type=pionex_funding&symbol=" + s, jud = async (t) => { J.t = t; J.cereri.length = 0; await judeca(u, J.d, t, J.ticker, P); };
  /* J1, 10.12 04:12: HL are ultima plată la 00:00 (< t1 = 04:00) ⇒ nu e gata; HP are plata de la 04:00, dar nu și începutul ferestrei; HF se oprește pe 09.12 la 16:00 */
  await jud(Z + 43 * H4 + 12 * MIN);
  assert.deepEqual(J.cereri, [f(HL), f(HP), f(HF)]); assert.deepEqual(Object.keys(z0.fund), [HP], "doar HP e gata"); assert.equal(z0.fund[HP].acoperit, false); assert.equal(u.zile.length, 1);
  /* J2, 10.12 08:12: HL are plata de la 08:00 ⇒ gata, cu suma pe (bara + 4 h, t1] = 0,001 (0,5 de la t1 + 4 h nu intră); HF tot nu */
  await jud(Z + 44 * H4 + 12 * MIN);
  assert.deepEqual(J.cereri, [f(HL), f(HF)], "HL se cere din nou"); aproape(z0.fund[HL].suma, 0.001, 1e-12, "suma lui HL"); assert.equal(z0.fund[HL].acoperit, true);
  assert.ok(!z0.fund[HF]); assert.equal(u.zile.length, 1);
  /* J3, 12.12 04:01, la 48 h + 1 min: HF tot fără plata de la t1 ⇒ fără funding; ziua se închide */
  await jud(Z + 43 * H4 + 48 * ORA + MIN);
  assert.deepEqual(J.cereri, [f(HF)]); assert.equal(u.zile.length, 0); assert.deepEqual([u.faraFunding, u.incompletePas, u.incomplete], [1, 1, 0]);
  const zj = u.judecate[0]; assert.deepEqual([zj.long.nE, zj.long.nM, zj.short.nE, zj.short.nM], [2, 1, 1, 0]);
  aproape(zj.long.sM, r(100, 101) - C - 0.001, 1e-12, "long.sM doar cu HL");
  const t = TPt.textUrmarire(rezumat(u, TPt, J.t), "long", null);
  assert.ok(t.includes("ambele părți: 2 tranzacții fără funding complet (scoase din câștigul după funding), din care 1 pe monede cu funding la sub 4 h (Pionex păstrează doar ultimele 100 de rate)."), t);
  assert.ok(/ · după cost și funding \S+ pe 1 tranzacție \(1 fără funding complet, scoasă\)/.test(t), "M pe partea Long, cu HP scoasă: " + t);
});

await test("T11e o zi stricată nu oprește judecata (H4): zilele cu lista [null], „x” sau cu un simbol număr și ziua care aruncă la închidere ies numărate la „nejudecate”, fiecare cu rândul ei; ziua bună se judecă o singură dată, și la judecățile următoare; prin toată tura: POST-ul pleacă, fără „judecata a căzut”", async () => {
  const { noteaza, judeca } = await TURA(), P = TPt.PRAGURI, J = lumeJ(), jur = [], u = {}, Z = TT;
  J.d.jurnal = (...a) => jur.push(a.join(" "));
  const GB = J.moneda("GB", Z, 100, 103, { fund: rateJ(Z, () => 0.0001, 4 * ORA) }), GN = J.moneda("GN", Z, 10, 10.2), BUM = J.moneda("BUM", Z + ZI, 10, 11);
  noteaza(u, Z, { lista: [{ sym: GB, parte: "long", scor: 9, pret: 100 }] }, [[GB, 100], [GN, 10]].map(([sym, c0]) => ({ sym, vol: 5e6, m: { pret: c0 } })), P);
  /* ziua care aruncă: prețul de intrare al lui BUM se citește doar la închidere (un getter care aruncă) - ziua stă DUPĂ cea bună */
  const univD = {}; Object.defineProperty(univD, BUM, { enumerable: true, get() { throw new Error("citire stricată (lumea J)"); } });
  const zi = (k, o) => Object.assign({ zi: isoZi(Z + k * ZI), bara: Z + k * ZI, univ: {}, pret: {}, fund: {} }, o);
  u.zile.push(zi(1, { lista: [], univ: univD }), zi(-1, { lista: [null] }), zi(2, { lista: "x" }), zi(3, { lista: [{ sym: 5 }] }));
  for (const t of [Z + ZI + 43 * H4 + 12 * MIN, Z + ZI + 44 * H4 + 12 * MIN, Z + 2 * ZI + 43 * H4 + 12 * MIN]) { J.t = t; await judeca(u, J.d, t, J.ticker, P); }
  assert.deepEqual(u.judecate.map((z) => z.bara), [Z], "ziua bună, o singură dată"); assert.equal(u.judecate[0].long.nE, 1);
  assert.equal(u.nejudecate, 4); assert.equal(u.zile.length, 0);
  assert.equal(jur.length, 4, jur.join(" | ")); assert.ok(jur.every((l) => l.startsWith("trend puternic: ziua ") && l.includes("n-a putut fi judecată")), jur.join(" | "));
  assert.ok(jur.some((l) => l.includes("citire stricată (lumea J)")), jur.join(" | "));
  /* prin toată tura (starea trece prin disc, deci fără getter): ziua bună (acum 7 zile) stă în urmărire ÎNAINTEA unei zile scadente cu lista [null] */
  const L = lumeT(), bara0 = TT - 7 * ZI, i0 = L.disc[simT(1)].findIndex((b) => b.time === bara0), c0 = (i) => Number(L.disc[simT(i)][i0].close), univ = {};
  L.rate = () => { const o = [], ult = Math.floor(L.t / H4) * H4; for (let k = 0; k < 100; k++) o.push({ fundingTime: String(ult - k * H4 + 5), fundingRate: "0.0001" }); return o; };
  for (let i = 1; i <= 10; i++) univ[simT(i)] = c0(i);
  L.stare = { ultimaBara: TT - H4, urm: { zile: [{ zi: isoZi(bara0), bara: bara0, lipsa: 0, lista: [{ sym: simT(3), parte: "long", scor: 9, c0: c0(3) }], univ, pret: {}, fund: {} },
    { zi: isoZi(bara0 - ZI), bara: bara0 - ZI, lipsa: 0, lista: [null], univ: {}, pret: {}, fund: {} }], ultimaZi: TT - ZI } };
  const r1 = await L.tura(); assert.equal(r1 && r1.facut, true, JSON.stringify(r1));
  L.discLa(TT + H4); L.t = TT + 8 * ORA + 12 * MIN; const r2 = await L.tura(); assert.equal(r2 && r2.facut, true, JSON.stringify(r2)); assert.equal(L.post.length, 2);
  assert.ok(!L.jur.some((l) => l.includes("judecata a căzut")), L.jur.join(" | ")); assert.equal(L.jur.filter((l) => l.includes("n-a putut fi judecată")).length, 1, L.jur.join(" | "));
  assert.deepEqual(L.stare.urm.judecate.map((z) => z.bara), [bara0], "ziua bună, o singură dată în cele două ture"); assert.equal(L.stare.urm.nejudecate, 1);
});

await test("T11f întâi listele, peste toate zilele (H7, lumea F7 a scepticului): după o pană, ziua A (mai veche) cu 20 de monede ale pieței fără +42 și ziua B cu moneda listei fără +42, amândouă trecute de 48 h ⇒ moneda listei din B ia prima coadă, B se judecă cu ea; a 20-a monedă a pieței din A rămâne fără preț", async () => {
  const { noteaza, judeca } = await TURA(), P = TPt.PRAGURI, J = lumeJ(), u = {}, ZA = TT, ZB = TT + ZI;
  const piataA = Array.from({ length: 20 }, (_, k) => J.moneda("JPA" + String(k + 1).padStart(2, "0"), ZA, 10, 11, { coada: true })), MA = J.moneda("JPM", ZA, 10, 10.2);
  noteaza(u, ZA, { lista: [] }, [...piataA, MA].map((sym) => ({ sym, vol: 5e6, m: { pret: 10 } })), P);
  const LB = J.moneda("JLB", ZB, 100, 115, { coada: true, fund: rateJ(ZB, () => 0.0001) }), MB = J.moneda("JMD", ZB, 10, 10.1);
  noteaza(u, ZB, { lista: [{ sym: LB, parte: "long", scor: 9, pret: 100 }] }, [[LB, 100], [MB, 10]].map(([sym, c0]) => ({ sym, vol: 5e6, m: { pret: c0 } })), P);
  J.t = ZB + 43 * H4 + 48 * ORA + 12 * MIN; await judeca(u, J.d, J.t, J.ticker, P);
  const cozi = J.k4.map((x) => x.s), zb = u.judecate.find((z) => z.bara === ZB);
  assert.equal(cozi.length, 20, cozi.join(" ")); assert.equal(cozi[0], LB, "întâi moneda listei: " + cozi.slice(0, 3).join(" ")); assert.ok(!cozi.includes(piataA[19]), "a 20-a monedă a pieței rămâne fără coadă");
  assert.equal(u.faraPret, 0); assert.ok(zb, "ziua B judecată"); assert.equal(zb.long.nE, 1); assert.equal(u.faraPretPiata, 1, "JPA20, fără preț"); assert.equal(u.zile.length, 0);
});

await test("T11g plafonul urmăririi (H11): 400 de zile judecate + încă una ⇒ rămân 400, iese cea mai veche, cea nouă e ultima", async () => {
  const { noteaza, judeca } = await TURA(), P = TPt.PRAGURI, J = lumeJ(), Z = TT, gol = { nE: 0, sE: 0, sP: 0, nM: 0, sM: 0, cont: 0, m: 0, nPiata: 1 };
  const u = { judecate: Array.from({ length: 400 }, (_, k) => ({ zi: isoZi(Z - (401 - k) * ZI), bara: Z - (401 - k) * ZI, lipsa: 0, long: { ...gol }, short: { ...gol } })) };
  const A = J.moneda("PLA", Z, 10, 11); noteaza(u, Z, { lista: [] }, [{ sym: A, vol: 5e6, m: { pret: 10 } }], P);
  J.t = Z + 43 * H4 + 12 * MIN; await judeca(u, J.d, J.t, J.ticker, P);
  assert.equal(u.judecate.length, 400); assert.equal(u.judecate[0].bara, Z - 400 * ZI, "cea mai veche a ieșit"); assert.equal(u.judecate[399].bara, Z, "cea nouă e ultima");
});

await test("T11i textul urmăririi (H14): lista pe preț, piața și E; ieșirile din rezervă, monedele cu funding des și monedele universului fără bara de 00:00 la notare, doar când sunt; frazele de azi rămân; convențiile lui", () => {
  const u = { nVerdict: 26, judecate: 9, faraFunding: 1, incomplete: 1, incompletePas: 1, iesiriRezerva: 2, lipsaNotare: 5, noiNotare: 4,
    long: { ferestre: 9, tranzactii: 30, cont: 0.6, E: { est: 0.004 }, M: { est: 0.001 }, P: { est: 0.0123 }, piata: 0.0083, putere: null, verdict: null, abatere: null } };
  const t = TPt.textUrmarire(u, "long", null);
  /* revizia a doua (pe viu, #14): monedele noi (sub 85 de bare) au fraza lor; revizia ramurii (pagina-3, potrivirea-2, banii-2): lipsa de la notare
     e „fără cele 85 de bare întregi” (o monedă cu bara de 00:00, dar cu un gol, intră și ea aici), iar zilele-monedă se spun „de N ori” */
  for (const s of [" · lista pe preț +1,2%, piața +0,8%, deci față de piață +0,4% pe tranzacție · după cost și funding +0,1%", "ambele părți: 2 ieșiri la o bară de dinainte de +42 (bara +42 lipsă pe disc)",
    " · 3 tranzacții fără funding complet (scoase din câștigul după funding), din care 1 pe monede cu funding la sub 4 h (Pionex păstrează doar ultimele 100 de rate).",
    " · de 5 ori o monedă a universului fără cele 85 de bare întregi pe disc la notare (fără fișier, rămasă în urmă sau cu o bară lipsă; în afara pieței) · de 4 ori o monedă nouă în univers la notare (sub 85 de bare, adică sub 14 zile de istoric: în afara pieței și a listei, ca în studiu)"]) assert.ok(t.includes(s), "lipsește „" + s + "” din: " + t);
  assert.deepEqual(abateri(t), []); assert.ok(!/undefined|NaN/.test(t), t);
  const t1 = TPt.textUrmarire(Object.assign({}, u, { iesiriRezerva: 1, lipsaNotare: 1, noiNotare: 1, incompletePas: 1200, faraFunding: 0, incomplete: 0, faraPret: 1, delistate: 1, faraPretPiata: 1 }), "long", null);
  for (const s of ["ambele părți: 1 ieșire din monede delistate (la ultima închidere de pe disc) · 1 ieșire la o bară de dinainte de +42 (bara +42 lipsă", " · 1 tranzacție fără preț de ieșire (scoasă)",
    " · o dată, o monedă a pieței fără preț de ieșire", " · o dată, o monedă a universului fără cele 85 de bare întregi pe disc la notare", " · o dată, o monedă nouă în univers la notare (sub 85 de bare",
    " · 1.200 de tranzacții fără funding complet (scoase din câștigul după funding), din care 1.200 pe monede cu funding"])
    assert.ok(t1.includes(s), "lipsește „" + s + "” din: " + t1);
  assert.deepEqual(abateri(t1), []);
  const t20 = TPt.textUrmarire(Object.assign({}, u, { noiNotare: "20" }), "long", null);
  assert.ok(t20.includes(" · de 20 de ori o monedă nouă în univers la notare (sub 85 de bare"), t20); assert.deepEqual(abateri(t20), []);
  const t0 = TPt.textUrmarire(Object.assign({}, u, { iesiriRezerva: 0, lipsaNotare: 0, noiNotare: 0, incompletePas: 0 }), "long", null);
  for (const s of ["ieșir", "din care", "85 de bare", "monedă nouă", "de 0 ori"]) assert.ok(!t0.includes(s), "„" + s + "” cu numărătoarea la zero, în: " + t0);
  assert.ok(t0.endsWith(". Pe toată urmărirea, ambele părți: 2 tranzacții fără funding complet (scoase din câștigul după funding)."), t0);
  const tg = TPt.textUrmarire({ nVerdict: 26, long: u.long }, "long", null); assert.ok(tg.endsWith("după cost și funding +0,1%, 60 din 100 au continuat.") && !tg.includes("ambele părți"), "fără numărători, fără fraza lor: " + tg);
});

await test("T11j ordinea pașilor la preț și la bugetul cozilor (H1, H7, H4; revizia a doua): moneda ieșită din ticker, dar cu +42 exact pe disc ⇒ prețul +42, nenumărată delistată (pasul 1 înaintea pasului 2); bugetul de 20 de cozi merge întâi la ziua mai veche (mai aproape de 48 h); o zi care aruncă din prima trecere e numărată o singură dată la „nejudecate”, cu un singur rând", async () => {
  const { noteaza, judeca } = await TURA(), P = TPt.PRAGURI, Z = TT;
  /* pasul 1 (+42 exact de pe disc) înaintea pasului 2 (moneda ieșită din tickerul de acum) */
  const J = lumeJ(), u = {}, ID = J.moneda("IDC", Z, 10, 12, { ticker: false }), IN = J.moneda("INN", Z, 10, 10.5);
  noteaza(u, Z, { lista: [] }, [[ID, 10], [IN, 10]].map(([sym, c0]) => ({ sym, vol: 5e6, m: { pret: c0 } })), P);
  const z0 = u.zile[0]; J.t = Z + 43 * H4 + 12 * MIN; await judeca(u, J.d, J.t, J.ticker, P);
  assert.deepEqual(plain(z0.pret[ID]), { c1: 12, t1: Z + 43 * H4 }, "+42 exact, fără „delistata”"); assert.deepEqual([u.delistate, u.judecate.length], [0, 1]);
  /* bugetul cozilor: două zile scadente, câte 15 monede ale pieței fără +42 ⇒ primele 15 cereri sunt toate ale zilei vechi, apoi 5 ale celei noi */
  const J8 = lumeJ(), u8 = {}, ZB = Z + ZI;
  const A = Array.from({ length: 15 }, (_, k) => J8.moneda("OA" + String(k + 1).padStart(2, "0"), Z, 10, 11, { coada: true }));
  const B = Array.from({ length: 15 }, (_, k) => J8.moneda("OB" + String(k + 1).padStart(2, "0"), ZB, 10, 11, { coada: true }));
  noteaza(u8, Z, { lista: [] }, A.map((sym) => ({ sym, vol: 5e6, m: { pret: 10 } })), P); noteaza(u8, ZB, { lista: [] }, B.map((sym) => ({ sym, vol: 5e6, m: { pret: 10 } })), P);
  J8.t = ZB + 43 * H4 + 12 * MIN; await judeca(u8, J8.d, J8.t, J8.ticker, P);
  const cozi = J8.k4.map((x) => x.s); assert.equal(cozi.length, 20, cozi.join(" "));
  assert.deepEqual(cozi.slice(0, 15), A, "întâi ziua mai veche: " + cozi.slice(0, 3).join(" ")); assert.deepEqual(cozi.slice(15), B.slice(0, 5), "apoi ziua nouă");
  /* o zi ale cărei prețuri aruncă la citire încă din prima trecere (un getter) */
  const J9 = lumeJ(), jur = [], S = "BRK_USDT_PERP", pretD = {}; J9.d.jurnal = (...a) => jur.push(a.join(" "));
  Object.defineProperty(pretD, S, { enumerable: true, get() { throw new Error("preț stricat (lumea J)"); } });
  const u9 = { zile: [{ zi: isoZi(Z), bara: Z, lipsa: 0, lista: [{ sym: S, parte: "long", scor: 9, c0: 10 }], univ: { [S]: 10 }, pret: pretD, fund: {} }] };
  J9.t = Z + 43 * H4 + 12 * MIN; await judeca(u9, J9.d, J9.t, J9.ticker, P);
  assert.equal(u9.nejudecate, 1, "o singură dată la nejudecate"); assert.equal(jur.length, 1, jur.join(" | ")); assert.ok(jur[0].includes("preț stricat (lumea J)"), jur.join(" | ")); assert.equal(u9.zile.length, 0);
});

await test("T11k funding-ul lângă reguli (H2, H14; revizia a doua): plata de la 04:00 venită cu fundingTime 03:59:59,997 face funding-ul gata (ora ratei se rotunjește înainte de „≥ t1”); „funding des” pe MEDIANA pașilor: 49 de pași de 1 h, un gol de 12 h și 49 de pași de 4 h ⇒ mediana 4 h ⇒ incomplete, nu incompletePas (media, ≈ 2,6 h, ar fi spus „des”)", async () => {
  const { noteaza, judeca } = await TURA(), P = TPt.PRAGURI, Z = TT, t1 = Z + 43 * H4;
  /* ratele la 4 h, fiecare cu 3 ms ÎNAINTE de oră */
  const J = lumeJ(), u = {}, rate = (acum) => { const o = []; for (let t = Z - 2 * ZI; t - 3 <= acum; t += 4 * ORA) o.push({ fundingTime: t - 3, fundingRate: 0.0001 }); return o.slice(-100); };
  const A = J.moneda("RRA", Z, 100, 101, { fund: rate });
  noteaza(u, Z, { lista: [{ sym: A, parte: "long", scor: 9, pret: 100 }] }, [{ sym: A, vol: 5e6, m: { pret: 100 } }], P);
  J.t = t1 + 12 * MIN; await judeca(u, J.d, J.t, J.ticker, P);
  assert.equal(u.judecate.length, 1, "ziua trebuia judecată la prima judecată (plata de la t1 e în răspuns)"); assert.deepEqual([u.judecate[0].long.nE, u.judecate[0].long.nM], [1, 1]);
  /* 100 de rate ⇒ 99 de pași (49 × 1 h, 49 × 4 h, 1 × 12 h): mediana 4 h; golul de 12 h face funding-ul neacoperit */
  const J2 = lumeJ(), u2 = {}, ore = [];
  for (let k = 0; k <= 49; k++) ore.push(t1 - k * ORA);
  ore.push(t1 - 61 * ORA); for (let k = 1; k <= 49; k++) ore.push(t1 - 61 * ORA - k * 4 * ORA);
  const rate2 = () => ore.slice().sort((a, b) => a - b).map((t) => ({ fundingTime: t + 3, fundingRate: 0.0001 }));
  const B = J2.moneda("MDA", Z, 100, 101, { fund: rate2 });
  noteaza(u2, Z, { lista: [{ sym: B, parte: "long", scor: 9, pret: 100 }] }, [{ sym: B, vol: 5e6, m: { pret: 100 } }], P);
  J2.t = t1 + 12 * MIN; await judeca(u2, J2.d, J2.t, J2.ticker, P);
  assert.equal(rate2().length, 100); assert.equal(u2.judecate.length, 1);
  assert.deepEqual([u2.incomplete, u2.incompletePas], [1, 0], "mediana pașilor = 4 h: nu e funding des");
});

await test("T11l un element null sau fără bară în zilele judecate (starea de pe disc editată, JSON valid; revizia a doua) nu mai strică judecata: se scoate la citire, iar zilele scadente se judecă o singură dată, fără nicio zi numărată la „nejudecate” și fără rândul „n-a putut fi judecată”", async () => {
  const { noteaza, judeca, rezumat } = await TURA(), P = TPt.PRAGURI, J = lumeJ(), jur = [], Z = TT;
  J.d.jurnal = (...a) => jur.push(a.join(" "));
  const u = { judecate: [null, { zi: "x" }] }, A = J.moneda("NLA", Z, 10, 11), B = J.moneda("NLB", Z + ZI, 10, 12);
  noteaza(u, Z, { lista: [] }, [{ sym: A, vol: 5e6, m: { pret: 10 } }], P); noteaza(u, Z + ZI, { lista: [] }, [{ sym: B, vol: 5e6, m: { pret: 10 } }], P);
  J.t = Z + ZI + 43 * H4 + 12 * MIN; await judeca(u, J.d, J.t, J.ticker, P);
  assert.deepEqual(u.judecate.map((z) => z && z.bara), [Z, Z + ZI], "zilele judecate, fără elementele stricate");
  assert.deepEqual([u.nejudecate, u.zile.length], [0, 0]); assert.deepEqual(jur, [], jur.join(" | "));
  const rz = rezumat(u, TPt, J.t); assert.deepEqual([rz.judecate, rz.nejudecate], [2, 0]);
});

await test("T11m funding-ul la 1 h (revizia ramurii, critic-1): Pionex dă doar ultimele 100 de rate, deci cererea de la judecată nu mai ajunge până la t0; cererea de la mijlocul ferestrei (prima judecată de la t0 + 84 h, înainte de t1), ținută lângă zi de la ultima rată ≤ t0, se îmbină după oră cu cea de la judecată ⇒ acoperit, cu suma exactă pe (t0, t1]; înainte de mijloc nicio cerere; cererea picată se reia la judecata următoare, cea reușită nu se repetă; la 4 h, aceeași sumă", async () => {
  const { noteaza, judeca } = await TURA(), P = TPt.PRAGURI, C = P.cost, J = lumeJ(), u = {}, Z = TT, r = (c0, c1) => c1 / c0 - 1;
  const t0 = Z + H4, mij = t0 + 84 * ORA, t1 = Z + 43 * H4, val = (t) => ((t - Z) / ORA + 50) * 1e-6;
  /* suma ratelor de pe (t0, t1], la pasul dat, de la bara − 2 zile ca în rateJ: fiecare oră are altă rată, deci o oră lipsă sau dublă se vede */
  const suma = (pas) => { let s = 0; for (let t = Z - 2 * ZI; t <= t1; t += pas) if (t > t0) s += val(t); return s; };
  const HA = J.moneda("MJA", Z, 100, 103, { fund: rateJ(Z, val, ORA) }), HB = J.moneda("MJB", Z, 100, 102, { fund: rateJ(Z, val, ORA) }), HC = J.moneda("MJC", Z, 100, 96, { fund: rateJ(Z, val, 4 * ORA) });
  noteaza(u, Z, { lista: [[HA, "long"], [HB, "long"], [HC, "short"]].map(([sym, parte]) => ({ sym, parte, scor: 9, pret: 100 })) }, [HA, HB, HC].map((sym) => ({ sym, vol: 5e6, m: { pret: 100 } })), P);
  const z0 = u.zile[0], f = (s) => "/api/market?type=pionex_funding&symbol=" + s, jud = async (t) => { J.t = t; J.cereri.length = 0; await judeca(u, J.d, t, J.ticker, P); };
  await jud(mij - MIN);
  assert.deepEqual(J.cereri, [], "înainte de t0 + 84 h nicio cerere de funding");
  /* la mijloc: o cerere pe monedă a listei; cea a lui HB pică */
  const fB = J.fund[HB]; J.fund[HB] = null;
  await jud(mij + 30 * MIN);
  assert.deepEqual(J.cereri, [f(HA), f(HB), f(HC)]);
  const oreA = z0.mij[HA].map((x) => x[0]);
  assert.deepEqual([oreA[0], oreA[oreA.length - 1], oreA.length], [t0, mij, 85], "1 h: de la ultima rată ≤ t0 până la mijloc");
  assert.ok(!z0.mij[HB], "cererea picată nu se ține");
  assert.deepEqual(z0.mij[HC].map((x) => x[0]), Array.from({ length: 22 }, (_, k) => t0 + k * H4), "4 h: de la t0 până la mijloc");
  J.fund[HB] = fB;
  await jud(mij + H4 + 30 * MIN);
  assert.deepEqual(J.cereri, [f(HB)], "doar cererea picată se reia"); assert.deepEqual([z0.mij[HB][0][0], z0.mij[HB].length], [t0, 89], "HB cerută cu 4 h mai târziu: tot de la t0");
  await jud(mij + 2 * H4 + 30 * MIN);
  assert.deepEqual(J.cereri, [], "cererile reușite nu se repetă");
  /* judecata de la t1: ultimele 100 de rate încep la t1 − 99 h, după t0; îmbinate cu cele de la mijloc acoperă toată fereastra */
  await jud(t1 + 30 * MIN);
  assert.deepEqual(J.cereri, [f(HA), f(HB), f(HC)]); assert.equal(u.zile.length, 0, "ziua s-a judecat");
  for (const s of [HA, HB]) { assert.equal(z0.fund[s].acoperit, true, s); aproape(z0.fund[s].suma, suma(ORA), 1e-12, "suma pe (t0, t1] la 1 h, " + s); }
  assert.equal(z0.fund[HC].acoperit, true); aproape(z0.fund[HC].suma, suma(4 * ORA), 1e-12, "suma la 4 h");
  assert.deepEqual([u.faraFunding, u.incomplete, u.incompletePas], [0, 0, 0]);
  const zj = u.judecate[0]; assert.deepEqual([zj.long.nE, zj.long.nM, zj.short.nE, zj.short.nM], [2, 2, 1, 1]);
  aproape(zj.long.sM, r(100, 103) - C - suma(ORA) + r(100, 102) - C - suma(ORA), 1e-12, "long.sM cu funding-ul întreg");
  aproape(zj.short.sM, -r(100, 96) - C + suma(4 * ORA), 1e-12, "short.sM: rata pozitivă, short-ul primește");
});

await test("T11n la o judecată, o monedă se cere o singură dată, oricâte zile scadente o au în listă (revizia ramurii, observația scepticului): două zile cu aceeași monedă ⇒ o cerere, ambele zile judecate cu ea", async () => {
  const { noteaza, judeca } = await TURA(), P = TPt.PRAGURI, J = lumeJ(), u = {}, Z = TT;
  const A = J.moneda("DUA", Z, 100, 101, { pana: 48, fund: rateJ(Z, () => 0.0001, 4 * ORA) });
  for (const z of [Z, Z + ZI]) noteaza(u, z, { lista: [{ sym: A, parte: "long", scor: 9, pret: 100 }] }, [{ sym: A, vol: 5e6, m: { pret: 100 } }], P);
  J.t = Z + ZI + 43 * H4 + 12 * MIN; await judeca(u, J.d, J.t, J.ticker, P);
  assert.equal(J.cereri.filter((c) => c === "/api/market?type=pionex_funding&symbol=" + A).length, 1, J.cereri.join(" | "));
  assert.deepEqual(u.judecate.map((z) => [z.bara, z.long.nE, z.long.nM]), [[Z, 1, 1], [Z + ZI, 1, 1]]);
});

await test("T11o cererile de la mijlocul ferestrei (revizia reparațiilor, funding-2 și probe-4): doar cât mai pot ajunge înapoi la t0, de la t0 + 84 h până la t0 + 100 h (Pionex păstrează ultimele 100 de rate: la 1 h, o cerere de după t0 + 100 h nu mai are nicio rată ≤ t0); o zi trecută de prag nu mai cere nimic, nici cererile ei picate; cel mult 20 de cereri noi la o judecată; o monedă deja cerută la aceeași judecată (și cea picată) vine din răspunsul ținut și nu se numără", async () => {
  const { noteaza, judeca } = await TURA(), P = TPt.PRAGURI, J = lumeJ(), u = {}, Z = TT, f = (s) => "/api/market?type=pionex_funding&symbol=" + s;
  const A = Array.from({ length: 15 }, (_, k) => J.moneda("PA" + String(k).padStart(2, "0"), Z, 100, 101)), B = Array.from({ length: 15 }, (_, k) => J.moneda("PB" + String(k).padStart(2, "0"), Z + ZI, 100, 101));
  for (const [z, l] of [[Z, A], [Z + ZI, B]]) noteaza(u, z, { lista: l.map((sym) => ({ sym, parte: "long", scor: 9, pret: 100 })) }, l.map((sym) => ({ sym, vol: 5e6, m: { pret: 100 } })), P);
  const jud = async (t) => { J.t = t; J.cereri.length = 0; await judeca(u, J.d, t, J.ticker, P); };
  /* ziua veche e la t0 + 108 h 30 (trecută de prag), cea nouă la t0 + 84 h 30; toate cererile pică */
  await jud(Z + ZI + H4 + 84 * ORA + 30 * MIN);
  assert.deepEqual(J.cereri, B.map(f), "doar ziua aflată în fereastră");
  await jud(Z + ZI + H4 + 96 * ORA + 30 * MIN);
  assert.deepEqual(J.cereri, B.map(f), "cererile picate se reiau cât ziua e în fereastră");
  await jud(Z + ZI + H4 + 100 * ORA + 30 * MIN);
  assert.deepEqual(J.cereri, [], "de la t0 + 100 h nu se mai cere nimic");
  /* plafonul și răspunsul ținut: ziua D1 e scadentă (funding-ul lui C0 pică la judecată); ziua D2, la t0 + 96 h 30, are C0 și încă 21 de monede.
     Lista are cel mult 20 de rânduri, deci peste plafon ajunge doar o stare stricată; cu exact 20 de monede noi plafonul nu se vedea (mutația 59
     scăpase la rularea întreagă din 04.12, 14:27–14:37) ⇒ a 21-a monedă nouă nu se cere la judecata asta */
  const u2 = {}, J2 = lumeJ(), C0 = J2.moneda("PC00", Z, 100, 101), C = Array.from({ length: 21 }, (_, k) => J2.moneda("PC" + String(k + 1).padStart(2, "0"), Z + 3 * ZI, 100, 101));
  noteaza(u2, Z, { lista: [{ sym: C0, parte: "long", scor: 9, pret: 100 }] }, [{ sym: C0, vol: 5e6, m: { pret: 100 } }], P);
  noteaza(u2, Z + 3 * ZI, { lista: [C0].concat(C).map((sym) => ({ sym, parte: "long", scor: 9, pret: 100 })) }, [C0].concat(C).map((sym) => ({ sym, vol: 5e6, m: { pret: 100 } })), P);
  J2.t = Z + 43 * H4 + 30 * MIN; await judeca(u2, J2.d, J2.t, J2.ticker, P);
  assert.deepEqual(J2.cereri, [C0].concat(C.slice(0, 20)).map(f), "C0 o singură dată (picată la judecată, ținută la judecata asta), apoi 20 de cereri noi de la mijloc; a 21-a monedă nouă nu se cere (plafonul)");
});

await test("T11p răspunsul de la mijloc fără nicio rată ≤ t0 (gol sau doar ultimele 10 rate; revizia reparațiilor, funding-3) nu se ține și se reia la judecata următoare din fereastră; cel bun se ține ⇒ acoperit la judecată", async () => {
  const { noteaza, judeca } = await TURA(), P = TPt.PRAGURI, J = lumeJ(), u = {}, Z = TT, t0 = Z + H4, t1 = Z + 43 * H4, f = (s) => "/api/market?type=pionex_funding&symbol=" + s;
  const tot = rateJ(Z, () => 0.0001, ORA), S = J.moneda("GOL", Z, 100, 101, { fund: (acum) => (acum < t0 + 88 * ORA ? [] : acum < t0 + 92 * ORA ? tot(acum).slice(-10) : tot(acum)) });
  noteaza(u, Z, { lista: [{ sym: S, parte: "long", scor: 9, pret: 100 }] }, [{ sym: S, vol: 5e6, m: { pret: 100 } }], P);
  const z0 = u.zile[0], jud = async (t) => { J.t = t; J.cereri.length = 0; await judeca(u, J.d, t, J.ticker, P); };
  await jud(t0 + 84 * ORA + 30 * MIN); assert.deepEqual(J.cereri, [f(S)]); assert.ok(!(z0.mij && z0.mij[S]), "răspunsul gol nu se ține");
  await jud(t0 + 88 * ORA + 30 * MIN); assert.deepEqual(J.cereri, [f(S)], "se reia"); assert.ok(!(z0.mij && z0.mij[S]), "ultimele 10 rate, niciuna ≤ t0, nu se țin");
  await jud(t0 + 92 * ORA + 30 * MIN); assert.deepEqual(J.cereri, [f(S)], "se reia din nou"); assert.deepEqual([z0.mij[S][0][0], z0.mij[S].length], [t0, 93]);
  await jud(t1 + 30 * MIN);
  assert.equal(u.zile.length, 0, "ziua s-a judecat"); assert.equal(z0.fund[S].acoperit, true); assert.deepEqual([u.judecate[0].long.nM, u.incompletePas], [1, 0]);
});

await test("T11q cusătura dintre cererea de la mijloc și cea de la judecată (revizia reparațiilor, funding-1): la 1 h, judecata citită la t1 + 16 h 30 se lipește de ultima oră ținută la mijloc ⇒ acoperit, cu suma exactă; citită la t1 + 20 h 30, între ele lipsesc 4 plăți orare (sub cele 8,5 h ale golului) ⇒ neacoperită, numărată la funding des, scoasă din M", async () => {
  const { noteaza, judeca } = await TURA(), P = TPt.PRAGURI, Z = TT, t0 = Z + H4, t1 = Z + 43 * H4, val = (t) => ((t - Z) / ORA + 50) * 1e-6;
  const suma = () => { let s = 0; for (let t = Z - 2 * ZI; t <= t1; t += ORA) if (t > t0) s += val(t); return s; };
  for (const [dupa, acoperit] of [[16.5, true], [20.5, false]]) {
    const J = lumeJ(), u = {}, S = J.moneda("CUS", Z, 100, 103, { fund: rateJ(Z, val, ORA) });
    noteaza(u, Z, { lista: [{ sym: S, parte: "long", scor: 9, pret: 100 }] }, [{ sym: S, vol: 5e6, m: { pret: 100 } }], P);
    const z0 = u.zile[0];
    J.t = t0 + 84 * ORA + 30 * MIN; await judeca(u, J.d, J.t, J.ticker, P);
    assert.equal(z0.mij[S].length, 85, "mijlocul ținut: t0 … t0 + 84 h");
    J.t = t1 + dupa * ORA; await judeca(u, J.d, J.t, J.ticker, P);
    assert.equal(u.zile.length, 0, "ziua s-a judecat la t1 + " + dupa + " h");
    const zj = u.judecate[0];
    assert.equal(z0.fund[S].acoperit, acoperit, "t1 + " + dupa + " h");
    if (acoperit) { aproape(z0.fund[S].suma, suma(), 1e-12, "suma întreagă pe (t0, t1]"); assert.deepEqual([zj.long.nE, zj.long.nM, u.incompletePas], [1, 1, 0]); }
    else { assert.equal(z0.fund[S].des, true); assert.deepEqual([zj.long.nE, zj.long.nM, u.incompletePas, u.incomplete], [1, 0, 1, 0]); }
  }
});

await test("T11r la aceeași oră în ambele răspunsuri rămâne rata judecății (revizia reparațiilor, probe-6): mijlocul a văzut 0,01 la t0 + 80 h, judecata 0,0002 ⇒ suma cu 0,0002", async () => {
  const { noteaza, judeca } = await TURA(), P = TPt.PRAGURI, J = lumeJ(), u = {}, Z = TT, t0 = Z + H4, t1 = Z + 43 * H4, h = t0 + 80 * ORA;
  const S = J.moneda("ORA", Z, 100, 101, { fund: (acum) => rateJ(Z, (t) => (t === h ? (acum < t1 ? 0.01 : 0.0002) : 0.0001), ORA)(acum) });
  noteaza(u, Z, { lista: [{ sym: S, parte: "long", scor: 9, pret: 100 }] }, [{ sym: S, vol: 5e6, m: { pret: 100 } }], P);
  const z0 = u.zile[0];
  J.t = t0 + 84 * ORA + 30 * MIN; await judeca(u, J.d, J.t, J.ticker, P);
  assert.equal(z0.mij[S].find((x) => x[0] === h)[1], 0.01, "mijlocul a ținut 0,01");
  J.t = t1 + 30 * MIN; await judeca(u, J.d, J.t, J.ticker, P);
  assert.equal(z0.fund[S].acoperit, true); aproape(z0.fund[S].suma, 167 * 0.0001 + 0.0002, 1e-12, "rata judecății la ora din ambele răspunsuri");
});

await test("T12 o singură parte (Review Focus 2): 30 de zile judecate doar cu Short ⇒ Long fără ferestre, fără cifre și fără putere; Short cu 5 ferestre", async () => {
  const { rezumat } = await TURA(), gol = { nE: 0, sE: 0, nM: 0, sM: 0, cont: 0 };
  const u = { judecate: Array.from({ length: 30 }, (_, k) => ({ zi: isoZi(TT - (40 - k) * ZI), bara: TT - (40 - k) * ZI, long: { ...gol }, short: { nE: 2, sE: 0.004 * ((k % 3) - 1), nM: 2, sM: 0.002, cont: 1 } })) };
  const rez = rezumat(u, TPt, ACUM_T);
  assert.deepEqual({ ferestre: rez.long.ferestre, tranzactii: rez.long.tranzactii, E: rez.long.E, M: rez.long.M }, { ferestre: 0, tranzactii: 0, E: null, M: null });
  assert.equal(rez.long.putere, null); assert.equal(rez.long.cont, null); assert.equal(rez.long.verdict, null);
  assert.equal(rez.long.P, null, "fără lista pe preț"); assert.equal(rez.long.piata, null, "fără piață");
  assert.equal(rez.short.ferestre, 5); assert.equal(rez.short.tranzactii, 10);
  const t = TPt.textUrmarire(rez, "long", null);
  assert.ok(t.includes("nicio fereastră judecată încă"), t); assert.ok(!t.includes("puterea"), t);
});

/* curataBilant și BILANT_MAX, citite din rută (functions/api/istoric-bot.js): regulile pe care rezumatul trebuie să le treacă neatins */
function bilantDinRuta() {
  const src = citeste("functions", "api", "istoric-bot.js"), i = src.indexOf("function curataBilant("), j = src.indexOf("const BILANT_MAX", i);
  if (i < 0 || j < 0) throw new Error("curataBilant / BILANT_MAX lipsesc din rută");
  return { curata: new Function(src.slice(i, j) + "\nreturn curataBilant;")(), max: Number((src.slice(j).match(/^const BILANT_MAX\s*=\s*(\d+)/) || [])[1]) };
}

await test("T13 rezumatul pe 200 de zile: ferestrele lacome la ≥ 7 zile, E = raport, lista pe preț și piața (E = P − piața), puterea la 26; verdictul o dată, la a 26-a fereastră, fără poartă (doar pe cele 26 de ferestre, oricare ar fi semnul probei); abaterea de la 8; numărătorile noi; regulile lui curataBilant; ≤ 6.000 de caractere", async () => {
  const { rezumat, ferestreIndependente } = await TURA(), rnd = mulberry32(13), zile = [], B = bilantDinRuta();
  const parte = (semn) => { const nE = 1 + Math.floor(rnd() * 4), nM = nE - (rnd() < 0.25 ? 1 : 0); return { nE, sE: nE * semn * (0.01 + (rnd() - 0.5) * 0.01), nM, sM: nM * semn * (0.004 + (rnd() - 0.5) * 0.004), cont: semn > 0 ? nM : 0 }; };
  let t = TT - 420 * ZI; for (let i = 0; i < 200; i++) { t += (1 + Math.floor(rnd() * 3)) * ZI; zile.push({ zi: isoZi(t), bara: t, long: parte(1), short: parte(-1) }); }
  /* sumele zilei din H3, deterministe (fără rnd, ca seria de mai sus să rămână aceeași): piața m pe parte, lista pe preț sP = sE + nE·m, monedele
     pieței și lipsa de la notare */
  zile.forEach((z, i) => { z.lipsa = i % 9 === 0 ? 2 : 0; for (const [p, k] of [["long", 1], ["short", -1]]) { const m = k * 0.001 * ((i % 7) - 3) - 0.0013; Object.assign(z[p], { m, sP: z[p].sE + z[p].nE * m, nPiata: 40 + (i % 5) }); } });
  const lacom = (Z) => { let ult = -Infinity; const o = []; for (const z of Z.slice().sort((a, b) => a.bara - b.bara)) if (z.bara - ult >= 7 * ZI) { o.push(z); ult = z.bara; } return o; };
  const pana = (k) => { for (let n = 1; n <= zile.length; n++) if (lacom(zile.slice(0, n)).length >= k) return n; throw new Error("lumea are sub " + k + " ferestre"); };
  const N8 = pana(8), N26 = pana(26), N27 = pana(27), cl = (F, p, s, n) => F.map((z) => ({ s: z[p][s], n: z[p][n] }));
  assert.deepEqual(ferestreIndependente(zile).map((z) => z.bara), lacom(zile).map((z) => z.bara), "ferestreIndependente = lacomul la ≥ 7 zile");
  /* abaterea: sub 8 ferestre null; de la 8, media probei în afara IC 95% al urmăririi. Long: proba între marginea de sus a IC 95% și cea
     a IC 97,5% (se abate doar la 95%); Short: proba = media urmăririi (nu se abate) */
  const F8 = lacom(zile.slice(0, N8)), Ml95 = TPt.raport(cl(F8, "long", "sM", "nM"), 0.975), Ml975 = TPt.raport(cl(F8, "long", "sM", "nM"), 0.9875), Ms8 = TPt.raport(cl(F8, "short", "sM", "nM"), 0.975);
  assert.ok(Ml95.hi < Ml975.hi, "IC 95% trebuia să fie mai îngust decât IC 97,5%");
  const PROBA = { parti: { long: { verdict: "merge", test: { E: { est: 0.004 }, M: { est: (Ml95.hi + Ml975.hi) / 2 } }, expl: { E: { est: 0.004 } } }, short: { verdict: "nu-ajuta", test: { E: { est: -0.003 }, M: { est: Ms8.est } }, expl: { E: { est: -0.003 } } } } }, TPp = Object.assign({}, TPt, { PROBA });
  const rel = (a, b, ce) => aproape(a, b, Math.abs(b) * 1e-5 + 1e-15, ce);
  const r7 = rezumat({ judecate: plain(zile.slice(0, N8 - 1)) }, TPp, ACUM_T); assert.equal(r7.long.ferestre, 7); assert.equal(r7.long.abatere, null); assert.equal(r7.short.abatere, null);
  const r8 = rezumat({ judecate: plain(zile.slice(0, N8)) }, TPp, ACUM_T); assert.equal(r8.long.ferestre, 8);
  assert.equal(r8.long.abatere, true, "proba e în afara IC 95% (înăuntrul celui de 97,5%)"); assert.equal(r8.short.abatere, false, "proba = media urmăririi");
  /* puterea e mereu la 26 de ferestre, și când urmărirea are doar 8 */
  const E8 = TPt.raport(cl(F8, "long", "sE", "nE")), pu8 = TPt.putere(E8.se, E8.k, 26, 0.0013);
  assert.equal(r8.long.putere.nT, 26); rel(r8.long.putere.mde, pu8.mde, "putere.mde la 8 ferestre"); assert.equal(r8.long.putere.poate, pu8.poate);
  /* verdictul: nimic la 25 de ferestre; la 26 = verdict(E26, M26), fără poartă, cu la = acum; la 27 nu se mai schimbă */
  const u = { judecate: plain(zile.slice(0, N26 - 1)) }, r25 = rezumat(u, TPp, ACUM_T - ZI);
  assert.equal(r25.long.ferestre, 25); assert.equal(r25.long.verdict, null); assert.ok(!u.verdict || !u.verdict.long, "verdict dat la 25 de ferestre");
  u.judecate = plain(zile.slice(0, N26)); const r26 = rezumat(u, TPp, ACUM_T), F26 = lacom(zile.slice(0, N26));
  const v26 = (p, e) => TPt.verdict(TPt.raport(cl(F26, p, "sE", "nE")), TPt.raport(cl(F26, p, "sM", "nM")), { est: e });
  assert.deepEqual([v26("long", 0.004), v26("short", -0.003)], ["merge", "nu-ajuta"], "lumea e făcută să dea câte un verdict pe fiecare parte");
  assert.deepEqual(plain(u.verdict.long), { v: "merge", la: ACUM_T }); assert.deepEqual(plain(u.verdict.short), { v: "nu-ajuta", la: ACUM_T }); assert.deepEqual(plain(r26.long.verdict), { v: "merge", la: ACUM_T });
  u.judecate = plain(zile.slice(0, N27)); const r27 = rezumat(u, TPp, ACUM_T + ZI);
  assert.equal(r27.long.ferestre, 27); assert.deepEqual(plain(r27.long.verdict), { v: "merge", la: ACUM_T }, "a 27-a fereastră nu-l schimbă"); assert.deepEqual(plain(u.verdict.long), { v: "merge", la: ACUM_T });
  /* cifrele: E = raport pe ferestre, puterea la 26 de ferestre față de 0,13 pp, tranzacțiile, partea pe plus (toPrecision(6) ⇒ ±1e-5 relativ) */
  const E = TPt.raport(cl(F26, "long", "sE", "nE")), pu = TPt.putere(E.se, E.k, 26, 0.0013);
  assert.equal(r26.long.ferestre, 26); assert.equal(r26.long.E.k, 26); rel(r26.long.E.est, E.est, "E.est"); rel(r26.long.E.lo, E.lo, "E.lo"); rel(r26.long.E.hi, E.hi, "E.hi");
  rel(r26.long.putere.mde, pu.mde, "putere.mde"); assert.equal(r26.long.putere.poate, pu.poate); assert.equal(r26.long.putere.nT, 26);
  assert.equal(r26.long.tranzactii, F26.reduce((a, z) => a + z.long.nE, 0));
  rel(r26.long.cont, F26.reduce((a, z) => a + z.long.cont, 0) / F26.reduce((a, z) => a + z.long.nM, 0), "cont");
  /* lista pe preț = raportul pe (sP, nE); piața = m ponderat cu tranzacțiile listei, pe aceleași ferestre ⇒ E = P − piața (H3, designul §9) */
  const Pl = TPt.raport(cl(F26, "long", "sP", "nE")), piataL = F26.reduce((a, z) => a + z.long.nE * z.long.m, 0) / F26.reduce((a, z) => a + z.long.nE, 0);
  rel(r26.long.P.est, Pl.est, "P.est"); rel(r26.long.P.lo, Pl.lo, "P.lo"); rel(r26.long.P.hi, Pl.hi, "P.hi"); assert.equal(r26.long.P.k, 26); rel(r26.long.piata, piataL, "piața");
  aproape(r26.long.E.est, r26.long.P.est - r26.long.piata, 1e-6, "E = P − piața");
  assert.equal(r26.lipsaNotare, zile.slice(0, N26).reduce((a, z) => a + z.lipsa, 0), "lipsaNotare = suma lipsei pe zilele judecate"); assert.deepEqual([r26.iesiriRezerva, r26.incompletePas], [0, 0]);
  /* „fără poartă” (hotărârea LUI, 04.12.2026, „ok” pe demo; în locul lui H12): verdictul pe viu stă doar pe cele 26 de ferestre (IC 97,5%), fără
     semnul probei. Aceeași lume, cu proba de semn OPUS pe EXPLORARE pe ambele părți (Long −1%, Short +1%), apoi fără probă deloc ⇒ tot „merge” pe
     Long și „nu-ajuta” pe Short. Cu poarta veche (Ee = E-ul probei pe EXPLORARE) ambele ar fi ieșit „n-am-aflat”: lumea le deosebește */
  assert.deepEqual([v26("long", -0.01), v26("short", 0.01)], ["n-am-aflat", "n-am-aflat"], "poarta veche ar fi închis ambele verdicte");
  const opus = { parti: { long: { verdict: "merge", test: { E: { est: 0.01 }, M: PROBA.parti.long.test.M }, expl: { E: { est: -0.01 } } }, short: { verdict: "nu-ajuta", test: PROBA.parti.short.test, expl: { E: { est: 0.01 } } } } };
  for (const [ce, Pr] of [["semnul opus pe EXPLORARE", opus], ["fără probă", null]]) {
    const ue = { judecate: plain(zile.slice(0, N26)) }; rezumat(ue, Object.assign({}, TPt, { PROBA: Pr }), ACUM_T);
    assert.deepEqual([plain(ue.verdict.long), plain(ue.verdict.short)], [{ v: "merge", la: ACUM_T }, { v: "nu-ajuta", la: ACUM_T }], "fără poartă (" + ce + ")");
  }
  /* curataBilant (ruta) nu scoate nimic; sub BILANT_MAX */
  assert.equal(B.max, 6000);
  for (const R of [r7, r8, r26, r27]) { numereBune(R, "rezumat"); assert.deepEqual(plain(B.curata(plain(R), 0)), plain(R)); assert.ok(JSON.stringify(R).length <= B.max, JSON.stringify(R).length + " > " + B.max); }
  const txt = TPt.textUrmarire(r26, "long", null);
  for (const x of ["puterea la 26 de ferestre", "fără funding)", "verdict: MERGE (înghețat)", " · lista pe preț ", ", deci față de piață "]) assert.ok(txt.includes(x), "lipsește „" + x + "” din: " + txt);
});

await test("T13b verdictul în cinci lumi (H10): IC(E) > 0 cu IC(M) care cuprinde 0 ⇒ „ajuta-dar-pierde”; t(E) între 2,06 și 2,38 ⇒ „n-am-aflat” (IC 97,5%, nu 95%); M arătat = raportul pe (sM, nM); saltul de la 0 la 27 de ferestre ⇒ verdictul primelor 26, cu la = acum; numitorul lui M în verdict e nM, nu nE", async () => {
  const { rezumat } = await TURA(), pm = (k, a, b) => a + (k % 2 ? b : -b), rel = (a, b, ce) => aproape(a, b, Math.abs(b) * 1e-5 + 1e-15, ce);
  /* proba cu E > 0 și pe TEST, și pe EXPLORARE: verdictele nu depind de sursa lui Ee */
  const PROBA = { parti: { long: { verdict: "merge", test: { E: { est: 0.004 }, M: { est: 0.002 } }, expl: { E: { est: 0.004 } } }, short: { verdict: "n-am-aflat", test: { E: { est: -0.001 }, M: { est: -0.002 } }, expl: { E: { est: -0.001 } } } } };
  const TPp = Object.assign({}, TPt, { PROBA });
  const fer = (n, f) => Array.from({ length: n }, (_, k) => ({ zi: isoZi(TT - (400 - 7 * k) * ZI), bara: TT - (400 - 7 * k) * ZI, long: Object.assign({ cont: 0 }, f(k)), short: { nE: 0, sE: 0, nM: 0, sM: 0, cont: 0 } }));
  const lumi = {
    w1: fer(26, (k) => ({ nE: 2, sE: 2 * pm(k, 0.006, 0.002), nM: 2, sM: 2 * pm(k, 0.0005, 0.006) })),
    w2: fer(26, (k) => ({ nE: 2, sE: 2 * pm(k, 0.002, 0.00451), nM: 2, sM: 2 * 0.003 + (k % 3) * 0.0001 })),
    w3: fer(26, (k) => { const nM = k % 3 ? 3 : 1; return { nE: 3, sE: 3 * pm(k, 0.006, 0.002), nM, sM: nM * pm(k, 0.004, 0.001) }; }),
    w5: fer(26, (k) => { const nE = k === 7 ? 20 : 1; return { nE, sE: nE * pm(k, 0.006, 0.001), nM: 1, sM: pm(k, 0.004, 0.004) }; }),
  };
  lumi.w4 = lumi.w3.concat(fer(27, () => ({ nE: 4, sE: -4, nM: 4, sM: -4 })).slice(26));
  /* premisele lumilor, socotite aici cu modulul (nu cu tura) */
  const cl = (F, s, n) => F.map((z) => ({ s: z.long[s], n: z.long[n] })), v = (F, nM, p) => TPt.verdict(TPt.raport(cl(F, "sE", "nE"), p), TPt.raport(cl(F, "sM", nM || "nM"), p), { est: 0.004 });
  const E2 = TPt.raport(cl(lumi.w2, "sE", "nE")), t2 = E2.est / E2.se;
  assert.ok(t2 > 2.0595 && t2 < 2.3846, "t(E) în lumea 2 = " + t2);
  assert.deepEqual([v(lumi.w1), v(lumi.w2), v(lumi.w2, "nM", 0.975), v(lumi.w3), v(lumi.w4), v(lumi.w4.slice(1)), v(lumi.w5), v(lumi.w5, "nE")],
    ["ajuta-dar-pierde", "n-am-aflat", "merge", "merge", "n-am-aflat", "n-am-aflat", "merge", "ajuta-dar-pierde"], "premisele: w2 cu IC 95%, w4 pe toate 27 / pe ultimele 26, w5 cu numitorul nE");
  assert.ok(Math.abs(TPt.raport(cl(lumi.w3, "sM", "nE")).est - TPt.raport(cl(lumi.w3, "sM", "nM")).est) > 5e-4, "în lumea 3, M pe nE ar fi altul");
  /* tura: verdictul dat o dată, din starea fără verdict */
  for (const [nume, ast] of [["w1", "ajuta-dar-pierde"], ["w2", "n-am-aflat"], ["w3", "merge"], ["w4", "merge"], ["w5", "merge"]]) {
    const u = { judecate: plain(lumi[nume]) }, r = rezumat(u, TPp, ACUM_T);
    assert.deepEqual(plain(u.verdict.long), { v: ast, la: ACUM_T }, "lumea " + nume); assert.deepEqual(plain(r.long.verdict), { v: ast, la: ACUM_T }, "lumea " + nume + " (rezumatul)");
    assert.equal(r.long.ferestre, lumi[nume].length, "lumea " + nume);
  }
  /* M arătat (lumea 3) = raportul pe (sM, nM) al ferestrelor */
  const r3 = rezumat({ judecate: plain(lumi.w3) }, TPp, ACUM_T), M3 = TPt.raport(cl(lumi.w3, "sM", "nM"));
  rel(r3.long.M.est, M3.est, "M.est"); rel(r3.long.M.lo, M3.lo, "M.lo"); rel(r3.long.M.hi, M3.hi, "M.hi"); assert.equal(r3.long.M.n, M3.n);
});

await test("T13c rezumatul duce mai departe TOATE numărătorile urmăririi, cu valorile lor, câmp cu câmp (nimic nu dispare în tăcere; revizia a doua); lipsa de la notare trece prin judecată până în lipsaNotare (H6 → H14)", async () => {
  const { noteaza, judeca, rezumat } = await TURA(), P = TPt.PRAGURI, gol = { nE: 0, sE: 0, sP: 0, nM: 0, sM: 0, cont: 0, m: 0, nPiata: 1 };
  const u = { judecate: [{ zi: isoZi(TT - 10 * ZI), bara: TT - 10 * ZI, lipsa: 12, noi: 13, long: { ...gol }, short: { ...gol } }], zile: [{ zi: isoZi(TT), bara: TT, lista: [], univ: {} }],
    sarite: 2, nejudecate: 3, delistate: 4, faraPret: 5, faraPretPiata: 6, faraFunding: 7, incomplete: 8, incompletePas: 9, iesiriRezerva: 10, coada: { zi: null, n: 0, total: 11 } };
  const r = rezumat(u, TPt, ACUM_T);
  assert.deepEqual([r.inAsteptare, r.sarite, r.nejudecate, r.delistate, r.faraPret, r.faraPretPiata, r.faraFunding, r.incomplete, r.incompletePas, r.iesiriRezerva, r.coada, r.lipsaNotare, r.noiNotare, r.judecate, r.nVerdict],
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 1, P.ferestre], "numărătorile rezumatului, în ordine");
  /* lipsa (H6) = golul adevărat: notată 3 (fără fișier, „în urmă”, „bare lipsă”); monedele noi („bare puține”: sub 85 de bare, cu bara de 00:00)
     se numără separat, la noi (revizia a doua, pe viu: pe datele reale lipsa era numai din monede noi, iar fraza spunea „fără bara de 00:00”) */
  const J = lumeJ(), v = {}, A = J.moneda("LPA", TT, 10, 11);
  noteaza(v, TT, { lista: [] }, [{ sym: A, vol: 5e6, m: { pret: 10 } }, { sym: "LPB_USDT_PERP", vol: 5e6, m: null }, { sym: "LPC_USDT_PERP", vol: 5e6, m: { lipsa: "în urmă" } },
    { sym: "LPD_USDT_PERP", vol: 5e6, m: { lipsa: "bare puține" } }, { sym: "LPE_USDT_PERP", vol: 5e6, m: { lipsa: "bare lipsă" } }], P);
  assert.deepEqual([v.zile[0].lipsa, v.zile[0].noi], [3, 1], "notarea: golul adevărat și monedele noi, separat");
  J.t = TT + 43 * H4 + 12 * MIN; await judeca(v, J.d, J.t, J.ticker, P);
  assert.equal(v.judecate.length, 1); assert.deepEqual([v.judecate[0].lipsa, v.judecate[0].noi], [3, 1], "ziua judecată ține lipsa și monedele noi");
  const rv = rezumat(v, TPt, J.t); assert.deepEqual([rv.lipsaNotare, rv.noiNotare], [3, 1]);
  /* o zi judecată de dinainte (fără noi) ⇒ 0, nu NaN */
  assert.equal(rezumat({ judecate: [{ zi: isoZi(TT), bara: TT, lipsa: 1, long: { ...gol }, short: { ...gol } }] }, TPt, ACUM_T).noiNotare, 0);
});

await test("T14 starea stricată: citeste() ⇒ null ⇒ { facut:false, motiv:\"starea stricată\" }, 0 scrieri, 0 cereri, un singur rând de jurnal pe bară", async () => {
  const L = lumeT({ stare: null });
  assert.deepEqual(plain(await L.tura()), { facut: false, motiv: "starea stricată" });
  assert.deepEqual(plain(await L.tura(15 * MIN)), { facut: false, motiv: "starea stricată" });
  assert.equal(L.scrieri, 0); assert.equal(L.cereri.length, 0); assert.equal(L.post.length, 0);
  assert.deepEqual(L.jur, ["trend puternic: urmărirea de pe disc e stricată și n-are .bak - nu scriu nimic până nu e reparată de mână"]);
  await L.tura(4 * ORA); assert.equal(L.jur.length, 2, "la bara următoare, încă un rând"); assert.equal(L.scrieri, 0); assert.equal(L.cereri.length, 0);
});

await test("T15 acțiunile tokenizate cu simbolul fără „X” (F17: ANT_USDT_PERP are baza ANTX, prețul cu 2 zecimale): excluseCuBaza adaugă la EXCLUSE „<NUME>USDT” pentru *_USDT_PERP cu baza ≠ numele și baza ne-crypto (lista știută sau forma bazei); monedele adevărate, numele = baza și intrările stricate rămân afară; EXCLUSE nu se schimbă; tura o numără la stabile și n-o pune în univers", async () => {
  const { excluseCuBaza } = await TURA(), G = GR().GridCalcul, ex = new Set(["BTCDOMUSDT"]);
  const s = [{ symbol: "ANT_USDT_PERP", baseCurrency: "ANTX", quotePrecision: 2 }, { symbol: "TSLA_USDT_PERP", baseCurrency: "TSLAX", quotePrecision: "2" },
    { symbol: "AVAX_USDT_PERP", baseCurrency: "AVAX", quotePrecision: 3 }, { symbol: "FOO_USDT_PERP", baseCurrency: "FOOX", quotePrecision: 4 },
    { symbol: "PEPE_USDT_PERP", baseCurrency: "1000PEPE", quotePrecision: 2 }, { symbol: "BAR_USDT_PERP", baseCurrency: "IMX", quotePrecision: 2 },
    { symbol: "ANTX_USDT_PERP", baseCurrency: "ANTX", quotePrecision: 2 }, { symbol: "BTC_ETH_PERP", baseCurrency: "BTCX", quotePrecision: 2 },
    { symbol: "BAZ_USDT_PERP", baseCurrency: "BA ZX", quotePrecision: 2 }, { symbol: "qux_USDT_PERP", baseCurrency: "QUXX", quotePrecision: 2 }, null, {}, 5, "x"];
  assert.deepEqual(Array.from(excluseCuBaza(ex, s, G)).sort(), ["ANTUSDT", "BTCDOMUSDT", "TSLAUSDT"]);
  assert.deepEqual(Array.from(ex), ["BTCDOMUSDT"], "EXCLUSE neschimbat");
  assert.deepEqual(Array.from(excluseCuBaza(ex, null, G)), ["BTCDOMUSDT"], "fără listă ⇒ doar EXCLUSE");
  assert.deepEqual(Array.from(excluseCuBaza(ex, s, null)), ["BTCDOMUSDT"], "fără GridCalcul ⇒ doar EXCLUSE");
  assert.notEqual(excluseCuBaza(ex, null, G), ex, "un Set nou, nu EXCLUSE");
  assert.deepEqual(Array.from(excluseCuBaza(null, s, G)).sort(), ["ANTUSDT", "TSLAUSDT"]);
  /* în tură: C003 (Long în lumea T) cu baza C003X ⇒ numărată la stabile, universul 98 (al 100-lea și al 101-lea cad la volMin), fără C003 în listă */
  const L = lumeT(); L.d.EXCLUSE = excluseCuBaza(EXCLUSE, [{ symbol: "C003_USDT_PERP", baseCurrency: "C003X", quotePrecision: 2 }], G);
  const r = await L.tura(), c = L.corp();
  assert.equal(r && r.facut, true, JSON.stringify(r));
  assert.deepEqual([c.n.stabile, c.n.univers], [3, 98]); assert.ok(!c.lista.some((x) => x.sym === "C003_USDT_PERP"), c.lista.map((x) => x.sym).join(" "));
  assert.deepEqual(c.lista.map((x) => x.parte).sort(), ["long", "long", "long", "long", "short", "short", "short"]);
});

console.log("\nE · legarea în colector");

/* ── E. legarea în colector (scripts/colector.mjs, v101.219): importurile, modulul paginii încărcat ca celelalte, învelișul turei și rândul din
   buclă. Colectorul e CRLF pe disc: se citește cu sfârșiturile de rând aduse la LF ── */
const colectorE = () => citeste("scripts", "colector.mjs").replace(/\r\n/g, "\n");
const liniiE = () => colectorE().split("\n");

await test("E1 importurile (tura, EXCLUSE din tura căderilor, spark) pe rânduri noi, rândul turei căderilor neatins; TrendPuternic încărcat imediat după MonedeBot; lista INCARCAT neschimbată", () => {
  const L = liniiE();
  for (const r of ['import { turaTrendPuternic, excluseCuBaza } from "./lib/tura-trend-puternic.mjs";', 'import { EXCLUSE } from "./lib/tura-caderi.mjs";', 'import { spark } from "./lib/spark.mjs";',
    'import { turaCaderi as turaCaderiModul } from "./lib/tura-caderi.mjs";   // v101.168 (07.11): „📉 După o cădere mare (în probă)” - căderile de ieri pe Binance + urmărirea înainte (proba din 07.11)'])
    assert.ok(L.includes(r), "lipsește rândul: " + r);
  const iM = L.findIndex((l) => l.startsWith("const MonedeBot = incarca(")); assert.ok(iM > 0, "MonedeBot nu e încărcat");
  assert.ok(L[iM + 1].startsWith('const TrendPuternic = incarca("trend-puternic.js", "TrendPuternic");'), "rândul de după MonedeBot: " + L[iM + 1]);
  assert.deepEqual(L.filter((l) => l.startsWith("if (process.env.COLECTOR_DOAR_INCARCA)")), ['if (process.env.COLECTOR_DOAR_INCARCA) { console.log("INCARCAT", [Alerte, IndicatoriBot, Acasa, Directie, Scan, TabloBot, GridCalcul, GridClasament, JurnalTrade, Contrafactual, SemnaleBot, TabloExtra, GridProba, GridLaborator, Obiceiuri, T212, ActiuniSemnale, Consilier, Idei, ProfilMoneda, Probabilitati, GraficBot, Dovada, Asemanatoare, Consiliu, Scenariu, Sfaturi, Valoare, Perechi, Retea, Busola].every(Boolean) && NDX.length > 90); process.exit(0); }']);
  /* v100.404: de la v101.219 în sus (colectorul a urcat la v101.220), ca testul V de la capăt */
  assert.ok(+(/const VERSIUNE_COLECTOR = "v101\.(\d+)";/.exec(colectorE()) || [])[1] >= 219, "colectorul de la v101.219");
});

await test("E2 învelișul turaTrendPuternicColector: oprit din mediu, o singură tură odată, sănătatea notată doar pe { facut }, eșecul în jurnal, cererile fără contorul prețurilor, ceasul și clasamentul citite la chemare; fără Discord; barele doar de pe disc; starea cu .bak", () => {
  const s = colectorE(), i = s.indexOf("async function turaTrendPuternicColector()"), j = s.indexOf("\n}\n", i);
  assert.ok(i > 0 && j > i, "lipsește turaTrendPuternicColector");
  const f = s.slice(i, j + 3);
  for (const x of ["process.env.COLECTOR_FARA_TREND_PUTERNIC", 'SR.noteazaTura(sanatate(), "trendPuternic", true', 'SR.noteazaTura(sanatate(), "trendPuternic", false', "if (r && r.facut)", "else if (r && r.facut === false)",
    "finally", "faraContorPret: true", "acum: () => Date.now()", "clasamentInLucru: () => clasamentInLucru", "citesteCuBak(TREND_PUTERNIC_F, null)", ".stricat-", "scrieAtomic(TREND_PUTERNIC_F, o); copieBak(TREND_PUTERNIC_F);"])
    assert.ok(f.includes(x), "lipsește „" + x + "” din înveliș");
  assert.ok(!f.includes("trimiteAlerta"), "tura nu trimite pe Discord");
  const iB = f.indexOf("citesteBare:"); assert.ok(iB > 0, "lipsește citesteBare");
  const cb = f.slice(iB, f.indexOf("\n", iB));
  assert.ok(!cb.includes("cere("), "citesteBare cere ceva: " + cb); assert.ok(cb.includes('"pionex-4h"') && cb.includes(".inchise"), cb);
  assert.ok(s.includes('const TREND_PUTERNIC_F = path.join(DATA, "trend-puternic-urmarire.json"), trendPuternicMem = {};'), "fișierul urmăririi și memoria turei");
  /* F17: EXCLUSE-ul turei vine din lista simbolurilor PERP (acțiunile cu simbolul fără „X”), nu EXCLUSE-ul gol */
  assert.ok(f.includes("EXCLUSE: await excluseTrendPuternic(),"), "învelișul dă turei EXCLUSE-ul cu acțiunile după bază (F17)");
  assert.ok(s.includes("trendPuternicExcluse = excluseCuBaza(EXCLUSE, await simboluriPerpLista(), GridCalcul);"), "excluseTrendPuternic (F17)");
  assert.ok(s.indexOf("async function turaTrendPuternicColector()") < s.indexOf("async function turaProbeColector()"), "învelișul stă înaintea turaProbeColector");
});

await test("E3 rândul din buclă: imediat după tura monedelor de bot, doar la turele grele și nu în pauza de după un 429", () => {
  const L = liniiE(), i = L.indexOf('  if (val.grele) turaMonedeBotColector().catch((e) => jurnal("monede de bot", e.message));   // v101.214 (Radar v100.395): o dată pe oră (ritmul în modul)');
  assert.ok(i > 0, "rândul turei monedelor de bot s-a schimbat");
  assert.equal(L[i + 1], '  if (val.grele && greleOk) turaTrendPuternicColector().catch((e) => jurnal("trend puternic", e.message));   /* v101.219 (Radar v100.403): la fiecare tură grea, nu în pauza de după un 429; publică doar la o bară de 4 h nouă (ritmul e în modul) */');
  assert.equal(L.filter((l) => l.includes("turaTrendPuternicColector()")).length, 2, "o definiție și o chemare");
});

await test("E4 modulul paginii prin calea lui incarca din colector (new Function): SCARA înghețată de 9 praguri, masoara e funcție", () => {
  const avea = Object.prototype.hasOwnProperty.call(globalThis, "TrendPuternic"), vechi = globalThis.TrendPuternic;
  try {
    const T = new Function(citeste("public", "lib", "trend-puternic.js") + "; return TrendPuternic;")();
    assert.equal(T.SCARA.length, 9); assert.equal(typeof T.masoara, "function"); assert.equal(typeof T.lista, "function");
  } finally { if (avea) globalThis.TrendPuternic = vechi; else delete globalThis.TrendPuternic; }
});

/* E5–E10 (revizia a doua, potrivirea): învelișul pe COMPORTAMENT, nu pe șiruri. Ajutoarele scrieAtomic / copieBak / citesteCuBak și felia
   `const TREND_PUTERNIC_F = …` … turaTrendPuternicColector se taie din colector și rulează prin new Function, cu o tură prefăcută, un dosar
   DATA temporar și mediul (process.env) al lumii */
const dosareE = [];
const felieE = (a, b) => { const s = colectorE(), i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error("negăsit în colector: " + a.slice(0, 40)); return s.slice(i, j); };
/* F17: lumea dă și lista simbolurilor PERP (implicit goală), funcția pură a turei și GridCalcul; uitaExcluse() șterge pragul de 10 min */
let excluseCuBazaE = null;
try { excluseCuBazaE = (await TURA()).excluseCuBaza; } catch { excluseCuBazaE = null; }
function invelisE(turaFalsa, lume = {}) {
  const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "proba-v100403-e-")); dosareE.push(DATA);
  const W = { DATA, jur: [], note: [], chemari: [], env: {} };
  const SR = { noteazaTura: (...a) => W.note.push(a.slice(1, 3).concat(a.slice(4))), motivEroare: (e) => String((e && e.message) || e) };
  const f = new Function("process", "fs", "path", "DATA", "turaTrendPuternic", "cere", "trimite", "jurnal", "klines4h", "TrendPuternic", "GridClasament", "GridSim", "spark", "Agitate", "EXCLUSE", "SR", "sanatate", "clasamentInLucru",
    "simboluriPerpLista", "excluseCuBaza", "GridCalcul",
    felieE("function scrieAtomic(", "\nvar discordEsecDe = 0") + "\n" + felieE("const TREND_PUTERNIC_F = ", "\nasync function turaProbeColector()")
      + "\nreturn { tura: turaTrendPuternicColector, mem: trendPuternicMem, F: TREND_PUTERNIC_F, uitaExcluse: () => { trendPuternicExcluseLa = 0; } };");
  const o = f({ env: W.env }, fs, path, DATA, async (d, mem) => { W.chemari.push({ d, mem }); return turaFalsa(d, mem, W); }, async () => ({ result: false }), async () => ({ ok: true }),
    (...a) => W.jur.push(a.join(" ")), async () => [], {}, lume.GridClasament || {}, {}, () => [], { STABILE: {} }, lume.EXCLUSE || new Set(), SR, () => ({}), false,
    lume.simboluriPerpLista || (async () => []), excluseCuBazaE, GR().GridCalcul);
  return Object.assign(W, o);
}

await test("E5 starea, pe comportament: la prima pornire (fără fișier, fără .bak, fără .stricat-*) ⇒ {} (null ar spune „stricată” pentru totdeauna); scrisă ⇒ fișierul și .bak; stricat și fără .bak ⇒ null, cu fișierul păstrat ca .stricat-*, și tot null la citirea următoare (nu {} peste urmărirea pierdută); stricat, dar cu .bak ⇒ copia", async () => {
  let vazut = "nimic";
  const W = invelisE(async (d) => { vazut = d.stare.citeste(); return null; });
  await W.tura(); assert.deepEqual(vazut, {}, "prima pornire");
  const st = W.chemari[0].d.stare; st.scrie({ a: 1 });
  assert.ok(fs.existsSync(W.F) && fs.existsSync(W.F + ".bak"), "fișierul și .bak"); assert.deepEqual(st.citeste(), { a: 1 });
  fs.writeFileSync(W.F, "{"); fs.rmSync(W.F + ".bak");
  assert.equal(st.citeste(), null, "stricat, fără .bak"); assert.ok(fs.readdirSync(W.DATA).some((x) => x.includes(".stricat-")), "fișierul stricat păstrat");
  assert.equal(st.citeste(), null, "a doua citire: tot null");
  const B = invelisE(async () => null); await B.tura(); const sb = B.chemari[0].d.stare; sb.scrie({ b: 2 }); fs.writeFileSync(B.F, "{");
  assert.deepEqual(sb.citeste(), { b: 2 }, "stricat, dar cu .bak ⇒ copia");
});

await test("E6 citesteBare, pe comportament: întoarce TABLOUL inchise din data/pionex-4h/<sym>.json; fișierul lipsă sau stricat ⇒ null", async () => {
  const W = invelisE(async () => null); await W.tura();
  const d = W.chemari[0].d, dos = path.join(W.DATA, "pionex-4h"); fs.mkdirSync(dos, { recursive: true });
  const bare = [{ time: 1, open: "1", high: "1", low: "1", close: "2", volume: "1" }];
  fs.writeFileSync(path.join(dos, "AAA_USDT_PERP.json"), JSON.stringify({ inchise: bare, la: 5 })); fs.writeFileSync(path.join(dos, "BBB_USDT_PERP.json"), "{");
  const a = d.citesteBare("AAA_USDT_PERP"); assert.ok(Array.isArray(a), "nu e tablou: " + JSON.stringify(a)); assert.deepEqual(a, bare);
  assert.equal(d.citesteBare("CCC_USDT_PERP"), null, "fișierul lipsă"); assert.equal(d.citesteBare("BBB_USDT_PERP"), null, "fișierul stricat");
});

await test("E7 aceeași memorie la fiecare chemare (trendPuternicMem: ritmul de 10 min, tickerul barei și rândurile „o dată pe bară” stau în ea)", async () => {
  const W = invelisE(async (d, mem) => { mem.n = (mem.n || 0) + 1; return null; });
  await W.tura(); await W.tura();
  assert.equal(W.chemari.length, 2); assert.equal(W.chemari[0].mem, W.chemari[1].mem, "alt obiect la a doua chemare"); assert.equal(W.chemari[1].mem, W.mem); assert.equal(W.mem.n, 2);
});

await test("E8 o singură tură odată: a doua chemare, cât prima lucrează, nu pornește tura; după ce prima se termină, următoarea pornește; COLECTOR_FARA_TREND_PUTERNIC o oprește", async () => {
  let da = null; const asteapta = new Promise((r) => { da = r; });
  const W = invelisE(async () => { await asteapta; return null; });
  const p1 = W.tura(), p2 = W.tura();
  /* învelișul așteaptă întâi EXCLUSE-ul turei (F17), deci tura prefăcută e chemată după un pas: număr după 20 ms, cât prima încă lucrează */
  await new Promise((r) => setTimeout(r, 20));
  const n = W.chemari.length, ocupat = W.mem.inLucru;
  da(); await Promise.all([p1, p2]);
  assert.equal(n, 1, "a doua chemare a pornit tura în paralel"); assert.equal(ocupat, true, "inLucru cât lucrează"); assert.equal(W.mem.inLucru, false, "eliberată după");
  await W.tura(); assert.equal(W.chemari.length, 2, "după prima, următoarea pornește");
  W.env.COLECTOR_FARA_TREND_PUTERNIC = "1"; await W.tura(); assert.equal(W.chemari.length, 2, "oprită din mediu");
});

await test("E9 sănătatea, pe comportament: { facut:true } ⇒ notată reușită; { facut:false } ⇒ căzută, cu motivul; null ⇒ nimic; tura care aruncă ⇒ rândul „ESEC” în jurnal și notată căzută, iar memoria se eliberează", async () => {
  let r = { facut: true };
  const W = invelisE(async () => { if (r === "arunca") throw new Error("HTTP 500 (lumea E)"); return r; });
  await W.tura(); r = { facut: false, motiv: "ticker" }; await W.tura(); r = null; await W.tura(); r = "arunca"; await W.tura();
  assert.deepEqual(W.note, [["trendPuternic", true], ["trendPuternic", false, "trend puternic: ticker"], ["trendPuternic", false, "HTTP 500 (lumea E)"]]);
  assert.ok(W.jur.some((l) => l.startsWith("trend puternic ESEC")), W.jur.join(" | ")); assert.equal(W.mem.inLucru, false);
});

await test("E10 pauza dintre cereri chiar așteaptă (1,6 s în tură; aici 100 ms, măsurat cu performance.now: pe Windows un setTimeout de 0 ține ~1–16 ms)", async () => {
  let ms = null;
  const W = invelisE(async (d) => { const t = performance.now(); await d.pauza(100); ms = performance.now() - t; return null; });
  await W.tura(); assert.ok(ms >= 80, "a așteptat " + ms + " ms");
});

await test("E11 EXCLUSE-ul turei (F17), pe comportament: lista simbolurilor PERP bună ⇒ EXCLUSE + acțiunile cu baza în X (ANT ⇒ ANTUSDT); cerută cel mult o dată la 10 min (o listă picată nu se cere la fiecare tură grea); picată după una bună ⇒ rămâne cea bună; picată de la pornire ⇒ doar EXCLUSE, cu un singur rând în jurnal", async () => {
  let n = 0, pica = false;
  const lista = [{ symbol: "ANT_USDT_PERP", baseCurrency: "ANTX", quotePrecision: 2 }, { symbol: "AVAX_USDT_PERP", baseCurrency: "AVAX", quotePrecision: 3 }];
  const W = invelisE(async () => null, { EXCLUSE: new Set(["BTCDOMUSDT"]), simboluriPerpLista: async () => { n++; if (pica) throw new Error("lista goală (Pionex a refuzat?)"); return lista; } });
  await W.tura(); assert.deepEqual(Array.from(W.chemari[0].d.EXCLUSE || []).sort(), ["ANTUSDT", "BTCDOMUSDT"]); assert.equal(n, 1);
  await W.tura(); assert.equal(n, 1, "a doua tură grea, sub 10 min: lista nu se cere din nou"); assert.deepEqual(Array.from(W.chemari[1].d.EXCLUSE || []).sort(), ["ANTUSDT", "BTCDOMUSDT"]);
  pica = true; W.uitaExcluse(); await W.tura(); assert.equal(n, 2);
  assert.deepEqual(Array.from(W.chemari[2].d.EXCLUSE || []).sort(), ["ANTUSDT", "BTCDOMUSDT"], "picată după una bună ⇒ cea bună");
  assert.ok(W.jur.some((l) => l.includes("lista simbolurilor PERP n-a venit - rămân excluderile de dinainte")), W.jur.join(" | "));
  /* revizia ramurii (pe-viu-2): cât ține căderea, reîncercarea rămâne la 10 min, dar rândul nu se mai scrie la fiecare încercare (144 pe zi);
     la revenire, un singur rând; o cădere nouă are iar rândul ei */
  for (let k = 0; k < 3; k++) { W.uitaExcluse(); await W.tura(); }
  assert.equal(n, 5); assert.equal(W.jur.filter((l) => l.includes("lista simbolurilor PERP n-a venit")).length, 1, W.jur.join(" | "));
  pica = false; W.uitaExcluse(); await W.tura(); W.uitaExcluse(); await W.tura(); assert.equal(n, 7);
  assert.equal(W.jur.filter((l) => l.includes("lista simbolurilor PERP a revenit")).length, 1, W.jur.join(" | "));
  pica = true; W.uitaExcluse(); await W.tura(); assert.equal(W.jur.filter((l) => l.includes("lista simbolurilor PERP n-a venit")).length, 2, "o cădere nouă are rândul ei: " + W.jur.join(" | "));
  /* v100.404 (I-996, 05.12): picată de la pornire ⇒ EXCLUSE + lista de rezervă din GridClasament (ANT, IONQX… ⇒ ANTUSDT, IONQXUSDT), nu doar
     EXCLUSE (cu care ANT putea intra în univers); fără lista de rezervă (un GridClasament vechi), ca înainte */
  const Z = invelisE(async () => null, { EXCLUSE: new Set(["BTCDOMUSDT"]), simboluriPerpLista: async () => { throw new Error("lista goală (Pionex a refuzat?)"); }, GridClasament: { nuCryptoRezerva: () => ["ANT", "IONQX"] } });
  await Z.tura(); assert.deepEqual(Array.from(Z.chemari[0].d.EXCLUSE || []).sort(), ["ANTUSDT", "BTCDOMUSDT", "IONQXUSDT"], "picată de la pornire ⇒ EXCLUSE + lista de rezervă");
  assert.equal(Z.jur.filter((l) => l.includes("lista simbolurilor PERP n-a venit - EXCLUSE + lista de rezervă (ANT IONQX)")).length, 1, Z.jur.join(" | "));
  const V = invelisE(async () => null, { EXCLUSE: new Set(["BTCDOMUSDT"]), simboluriPerpLista: async () => { throw new Error("x"); } });
  await V.tura(); assert.deepEqual(Array.from(V.chemari[0].d.EXCLUSE || []), ["BTCDOMUSDT"], "fără lista de rezervă ⇒ doar EXCLUSE");
  assert.equal(V.jur.filter((l) => l.includes("lista simbolurilor PERP n-a venit - doar EXCLUSE")).length, 1, V.jur.join(" | "));
  await Z.tura(); assert.equal(Z.jur.filter((l) => l.includes("lista simbolurilor PERP")).length, 1, "sub 10 min: nicio cerere nouă, niciun rând nou");
  Z.uitaExcluse(); await Z.tura(); assert.equal(Z.jur.filter((l) => l.includes("lista simbolurilor PERP")).length, 1, "a doua încercare picată, după 10 min: niciun rând nou");
});
for (const dos of dosareE) fs.rmSync(dos, { recursive: true, force: true });

console.log("\nC · ruta trendPuternic");

/* ── C. ruta (functions/api/istoric-bot.js, action=trendPuternic): GET pentru pagină, POST de la colector, cheia KV „trend-puternic”. Tiparul
   proba-v100395 (:204-217): tokenul de probă, KV pe un Map care ține și opțiunile lui put, origin https://exemplu.test; fiecare rutaC() are IP-ul
   ei (localBuckets din functions/_shared/auth.js e al modulului: peste 30 de POST pe minut de pe același IP ⇒ 429). Ruta se încarcă leneș ── */
const RUTA = () => import(pathToFileURL(path.join(RAD, "functions", "api", "istoric-bot.js")).href);
let ipC = 0;
function rutaC() {
  const TOKEN = "proba-token-1234567890", kv = new Map(), optiuni = new Map(), ip = "10.96.40." + (++ipC), url = "https://exemplu.test/api/istoric-bot?action=trendPuternic";
  const env = { APP_API_TOKEN: TOKEN, ISTORIC: { get: async (k) => (kv.has(k) ? kv.get(k) : null), put: async (k, v, o) => { kv.set(k, v); optiuni.set(k, o); } } };
  /* antetele colectorului; o valoare null scoate antetul */
  const antete = (alte) => { const h = Object.assign({ authorization: "Bearer " + TOKEN, origin: "https://exemplu.test", "cf-connecting-ip": ip, "content-type": "application/json" }, alte || {}); for (const k of Object.keys(h)) if (h[k] == null) delete h[k]; return h; };
  /* răspunsul ca { st, j }: aserțiunile arată ce a zis ruta */
  const raspuns = async (r) => ({ st: r.status, j: await r.json().catch(() => null) });
  return {
    kv, optiuni,
    post: async (corp, alte) => raspuns(await (await RUTA()).onRequestPost({ request: new Request(url, { method: "POST", headers: antete(alte), body: typeof corp === "string" ? corp : JSON.stringify(corp) }), env })),
    get: async (alte) => raspuns(await (await RUTA()).onRequestGet({ request: new Request(url, { headers: antete(Object.assign({ origin: null, "content-type": null }, alte)) }), env })),
    tine: () => (kv.has("trend-puternic") ? JSON.parse(kv.get("trend-puternic")) : null),
  };
}
/* un rând valid cu cele 13 câmpuri ale turei (T7) și corpul cu două rânduri (un Long, un Short cu f7 null) */
const randC = (s, o) => Object.assign({ s, sym: s + "_USDT_PERP", parte: "long", scor: 9, er14: 0.85, er3: 0.4, r14: 0.21, r3: 0.05, amp: 0.043, vol: 12345678, pret: 1.2345, f7: 0.0021, spark: [1.1, 1.2, 1.3] }, o || {});
const N10 = { univers: 99, masurate: 97, puternice: 8, inUrma: 1, faraFisier: 0, bareLipsa: 1, barePutine: 0, faraFunding: 0, altNume: 1, stabile: 2 };
const corpC = (o) => Object.assign({ la: ACUM_T, bara: TT, n: Object.assign({}, N10), lista: [randC("AAA"), randC("BBB", { parte: "short", scor: 8, er14: -0.82, er3: -0.3, vol: 7777777, f7: null })], urmarire: null }, o || {});
/* lumea T13, refăcută (variabilele ei stau în testul T13): aceleași 200 de zile din mulberry32(13) și aceeași probă (M-ul Long între IC 95% și
   IC 97,5%); rezumatul la a 26-a fereastră are tot: E, M, puterea, verdictul înghețat, abaterea */
async function rezumatT13() {
  const { rezumat } = await TURA(), rnd = mulberry32(13), zile = [];
  const parte = (semn) => { const nE = 1 + Math.floor(rnd() * 4), nM = nE - (rnd() < 0.25 ? 1 : 0); return { nE, sE: nE * semn * (0.01 + (rnd() - 0.5) * 0.01), nM, sM: nM * semn * (0.004 + (rnd() - 0.5) * 0.004), cont: semn > 0 ? nM : 0 }; };
  let t = TT - 420 * ZI; for (let i = 0; i < 200; i++) { t += (1 + Math.floor(rnd() * 3)) * ZI; zile.push({ zi: isoZi(t), bara: t, long: parte(1), short: parte(-1) }); }
  const lacom = (Z) => { let ult = -Infinity; const o = []; for (const z of Z.slice().sort((a, b) => a.bara - b.bara)) if (z.bara - ult >= 7 * ZI) { o.push(z); ult = z.bara; } return o; };
  const pana = (k) => { for (let n = 1; n <= zile.length; n++) if (lacom(zile.slice(0, n)).length >= k) return n; throw new Error("lumea are sub " + TextRo.cate(k, "fereastră", "ferestre")); };
  const N8 = pana(8), N26 = pana(26), cl = (F, p, s, n) => F.map((z) => ({ s: z[p][s], n: z[p][n] })), F8 = lacom(zile.slice(0, N8));
  const Ml95 = TPt.raport(cl(F8, "long", "sM", "nM"), 0.975), Ml975 = TPt.raport(cl(F8, "long", "sM", "nM"), 0.9875), Ms8 = TPt.raport(cl(F8, "short", "sM", "nM"), 0.975);
  /* expl: E-ul probei pe EXPLORARE, din care tura ia Ee (H12, ca în T13) */
  const PROBA = { parti: { long: { verdict: "merge", test: { E: { est: 0.004 }, M: { est: (Ml95.hi + Ml975.hi) / 2 } }, expl: { E: { est: 0.004 } } }, short: { verdict: "nu-ajuta", test: { E: { est: -0.003 }, M: { est: Ms8.est } }, expl: { E: { est: -0.003 } } } } };
  return rezumat({ judecate: plain(zile.slice(0, N26)) }, Object.assign({}, TPt, { PROBA }), ACUM_T);
}

await test("C1 GET: fără cheie (și cu JSON stricat în KV) ⇒ { trendPuternic: null }; după POST ⇒ corpul curățat (n cu 0, f7 null, spark []); corpul real al turei (T7, 20 de rânduri) și rezumatul lumii T13 trec neatinse", async () => {
  const R = rutaC();
  let g = await R.get(); assert.equal(g.st, 200, JSON.stringify(g.j)); assert.deepEqual(g.j, { trendPuternic: null });
  R.kv.set("trend-puternic", "{stricat"); g = await R.get(); assert.equal(g.st, 200, JSON.stringify(g.j)); assert.deepEqual(g.j, { trendPuternic: null }); R.kv.clear();
  /* corpul cu goluri: n doar cu două chei, rândul fără f7 și spark, r14 null ⇒ ruta îl completează */
  const rand = { s: "AAA", sym: "AAA_USDT_PERP", parte: "long", scor: 9, er14: 0.85, er3: 0.4, r14: null, r3: 0.05, amp: 0.043, vol: 12345678, pret: 1.2345 };
  let p = await R.post({ la: ACUM_T, bara: TT, n: { univers: 99, masurate: 97 }, lista: [rand] });
  assert.equal(p.st, 200, JSON.stringify(p.j)); assert.deepEqual(p.j, { ok: true, lista: 1 });
  g = await R.get(); assert.equal(g.st, 200, JSON.stringify(g.j));
  assert.deepEqual(g.j, { trendPuternic: { la: ACUM_T, bara: TT, n: { univers: 99, masurate: 97, puternice: 0, inUrma: 0, faraFisier: 0, bareLipsa: 0, barePutine: 0, faraFunding: 0, altNume: 0, stabile: 0 }, lista: [Object.assign({}, rand, { f7: null, spark: [] })], urmarire: null } });
  /* corpul real al turei (lumea T7 cu 25 de monede tari: 20 de rânduri) ⇒ GET îl dă întocmai: ruta nu pierde nimic din ce trimite tura */
  if (T7.e) throw T7.e;
  const real = T7.M.corp(); assert.equal(real.lista.length, 20);
  p = await R.post(real); assert.equal(p.st, 200, JSON.stringify(p.j)); assert.deepEqual(p.j, { ok: true, lista: 20 });
  g = await R.get(); assert.deepEqual(g.j, { trendPuternic: real });
  /* rezumatul lumii T13 drept urmarire ⇒ GET îl întoarce deepEqual (curataBilant nu taie nimic) */
  const rez = await rezumatT13();
  assert.equal(rez.long.ferestre, 26); assert.deepEqual(plain(rez.long.verdict), { v: "merge", la: ACUM_T }); assert.equal(typeof rez.long.abatere, "boolean");
  assert.ok(rez.long.E && rez.long.M && rez.long.putere && rez.short.E && rez.short.putere, "rezumatul lumii T13 trebuia să fie plin");
  p = await R.post(corpC({ urmarire: rez })); assert.equal(p.st, 200, JSON.stringify(p.j));
  g = await R.get(); assert.deepEqual(g.j.trendPuternic.urmarire, plain(rez));
});

await test("C2 poarta: fără token ⇒ 401 (POST și GET); alt origin sau fără origin ⇒ 403; KV neatins; martorul: același corp, cu token și origin bun ⇒ 200", async () => {
  const R = rutaC(), c = corpC();
  let r = await R.post(c, { authorization: null }); assert.equal(r.st, 401, JSON.stringify(r.j));
  r = await R.get({ authorization: null }); assert.equal(r.st, 401, JSON.stringify(r.j));
  r = await R.post(c, { origin: "https://alt.test" }); assert.equal(r.st, 403, JSON.stringify(r.j));
  r = await R.post(c, { origin: null }); assert.equal(r.st, 403, JSON.stringify(r.j));
  assert.equal(R.kv.size, 0, "KV scris fără token sau din alt origin");
  r = await R.post(c); assert.equal(r.st, 200, "martorul: " + JSON.stringify(r.j)); assert.ok(R.kv.has("trend-puternic"));
});

await test("C3 două rânduri valide ⇒ 200 { ok: true, lista: 2 }; put fără opțiuni (fără expirationTtl: lista veche rămâne și se vede VECHE); câmpurile necunoscute (rau: „<script>”) nu se țin, nici în corp, nici în n, nici în rând", async () => {
  const R = rutaC(), c = corpC({ rau: "<script>" }); c.n.rau = 5; c.lista[0].rau = "<script>";
  const r = await R.post(c); assert.equal(r.st, 200, JSON.stringify(r.j)); assert.deepEqual(r.j, { ok: true, lista: 2 });
  assert.deepEqual([...R.kv.keys()], ["trend-puternic"]);
  assert.ok(R.optiuni.has("trend-puternic"), "put n-a fost chemat"); assert.equal(R.optiuni.get("trend-puternic"), undefined, "put cu opțiuni: " + JSON.stringify(R.optiuni.get("trend-puternic")));
  assert.ok(!R.kv.get("trend-puternic").includes("script"), R.kv.get("trend-puternic").slice(0, 300));
  assert.deepEqual(R.tine(), plain(corpC()), "fără câmpurile necunoscute, corpul ținut = cel trimis");
  assert.deepEqual((await R.get()).j, { trendPuternic: plain(corpC()) });
});

await test("C4 lista goală ⇒ 200 { ok: true, lista: 0 } (o zi fără trend nu e eșec la colector) și GET o dă goală", async () => {
  const R = rutaC(), r = await R.post(corpC({ lista: [] }));
  assert.equal(r.st, 200, JSON.stringify(r.j)); assert.deepEqual(r.j, { ok: true, lista: 0 });
  assert.deepEqual((await R.get()).j.trendPuternic.lista, []);
});

await test("C5 corpul ostil (Review Focus 4): fiecare variantă ⇒ 400 cu motivul ei (scurt, fără valoarea primită), iar KV rămâne cum era: un rând stricat strică tot corpul", async () => {
  const R = rutaC(), r0 = await R.post(corpC());
  assert.equal(r0.st, 200, "martorul (corpul bun) trebuia să treacă: " + JSON.stringify(r0.j));
  const tinut = R.kv.get("trend-puternic"), SUS = { error: "trendPuternic: la + bara + lista (0-20)" }, rand = (k) => ({ error: "trendPuternic: rând stricat (" + k + ")" });
  /* rândul stricat e al doilea, după unul bun */
  const cu = (o) => { const c = corpC(); c.lista[1] = Object.assign({}, c.lista[1], o); return c; }, fara = (k) => { const c = corpC(); delete c[k]; return c; };
  const text = JSON.stringify(corpC()), inf = text.replace('"vol":7777777', '"vol":1e400'), nan = text.replace('"pret":1.2345', '"pret":NaN');
  assert.notEqual(inf, text); assert.equal(JSON.parse(inf).lista[1].vol, Infinity, "1e400 trebuia să dea Infinity după parsare"); assert.notEqual(nan, text);
  const cazuri = [
    ["21 de rânduri", corpC({ lista: Array.from({ length: 21 }, (_, i) => randC("X" + i)) }), SUS],
    ["la lipsă", fara("la"), SUS],
    ["bara 0", corpC({ bara: 0 }), SUS],
    ["rândul null", corpC({ lista: [randC("AAA"), null] }), rand("nu e obiect")],
    ["s „<b>X</b>”", cu({ s: "<b>X</b>", sym: "<b>X</b>_USDT_PERP" }), rand("s")],
    ["s „sol”", cu({ s: "sol", sym: "sol_USDT_PERP" }), rand("s")],
    ["sym ≠ s + _USDT_PERP", cu({ sym: "AAA_USDT_PERP" }), rand("sym")],
    ["parte „sus”", cu({ parte: "sus" }), rand("parte")],
    ["scor 11", cu({ scor: 11 }), rand("scor")],
    ["scor 7.5", cu({ scor: 7.5 }), rand("scor")],
    ["scor „9” (șir)", cu({ scor: "9" }), rand("scor")],
    ["er14 „0.5” (șir)", cu({ er14: "0.5" }), rand("er14")],
    ["vol 1e400 (Infinity după parsare)", inf, rand("vol")],
    ["pret NaN (nu e JSON)", nan, { error: "JSON invalid" }],
    ["spark de 31", cu({ spark: Array(31).fill(1) }), rand("spark")],
    ["spark cu −1", cu({ spark: [1, -1, 2] }), rand("spark")],
  ];
  for (const [nume, corp, motiv] of cazuri) {
    const r = await R.post(corp);
    assert.equal(r.st, 400, nume + ": " + r.st + " " + JSON.stringify(r.j)); assert.deepEqual(r.j, motiv, nume);
    assert.equal(R.kv.get("trend-puternic"), tinut, nume + ": KV atins");
  }
});

await test("C6 urmarire și n: rezumatul peste 6.000 de semne după curățare ⇒ 200 cu urmarire null (și o listă ⇒ null); cheia „a b” și șirurile cu marcaj scoase, restul ținut; n.univers „100” / −1 / 2,5 ⇒ 0; plafonul 65.536: un corp valid de 60.000 de semne trece, unul de 70.000 ⇒ 413 și KV neatins", async () => {
  const R = rutaC(), { plafonIstoricBot } = await import(pathToFileURL(path.join(RAD, "functions", "_shared", "plafon-corp.js")).href);
  /* 24 de chei × 40 de șiruri de 24 de semne: totul trece de curățare, dar are ~26.000 de semne */
  const mare = {}; for (let i = 0; i < 24; i++) mare["k" + i] = Array.from({ length: 40 }, () => "x".repeat(24));
  let r = await R.post(corpC({ urmarire: mare })); assert.equal(r.st, 200, JSON.stringify(r.j)); assert.deepEqual(r.j, { ok: true, lista: 2 }); assert.equal(R.tine().urmarire, null);
  r = await R.post(corpC({ urmarire: [{ judecate: 3 }] })); assert.equal(r.st, 200, JSON.stringify(r.j)); assert.equal(R.tine().urmarire, null, "o listă primită drept rezumat");
  /* peste 6.000 de semne ÎNAINTE de curățare, sub ele DUPĂ: se ține ce rămâne */
  const urm = { judecate: 3, "a b": 1, rau: "<script>", lung: "y".repeat(7000), long: { ferestre: 2, "x y": 5 } };
  assert.ok(JSON.stringify(urm).length > 6000);
  r = await R.post(corpC({ urmarire: urm })); assert.equal(r.st, 200, JSON.stringify(r.j)); assert.deepEqual(R.tine().urmarire, { judecate: 3, long: { ferestre: 2 } });
  r = await R.post(corpC({ n: Object.assign({}, N10, { univers: "100", inUrma: -1, puternice: 2.5 }) })); assert.equal(r.st, 200, JSON.stringify(r.j));
  assert.deepEqual(R.tine().n, Object.assign({}, N10, { univers: 0, inUrma: 0, puternice: 0 }));
  assert.equal(plafonIstoricBot("trendPuternic"), 65536);
  const deMarime = (m) => { const c = corpC({ umplutura: "" }); c.umplutura = "z".repeat(m - JSON.stringify(c).length); const t = JSON.stringify(c); assert.equal(t.length, m); return t; };
  r = await R.post(deMarime(60000)); assert.equal(r.st, 200, JSON.stringify(r.j));
  const tinut = R.kv.get("trend-puternic"); assert.ok(!tinut.includes("umplutura"));
  r = await R.post(deMarime(70000)); assert.equal(r.st, 413, JSON.stringify(r.j)); assert.equal(R.kv.get("trend-puternic"), tinut, "KV atins de corpul prea mare");
});

console.log("\nB · pagina Sugestii (grupul trp)");

/* ── B. pagina Sugestii, grupul trp (public/lib/sugestii-ecran.js), într-un vm ca la proba-v100395 (:218-223). cuModul = false ⇒ pagina FĂRĂ
   lib/trend-puternic.js, cum o încarcă probele vechi (v100178, v100292, v100308, v100311, v100312, v100344, v100395, v100396). KVT = corpul KV
   „trend-puternic” cu 20 de rânduri: SOL Short 10, ENA Long 9, X01…X18 cu scorul 8 ── */
function ecran(cuModul) {
  const ctx = { console, escapeHtml: (s) => String(s), sugStare: { panda: {} }, getJSON: async () => ({}), navTo() {}, setTimeout, clearTimeout, Date, Math, JSON, Object, Array, Number, String, Intl, isFinite, isNaN, Promise, TextRo: globalThis.TextRo, window: null };
  vm.createContext(ctx);
  for (const f of ["latime.js", "reveniri.js", "monede-bot.js", ...(cuModul ? ["trend-puternic.js"] : []), "sugestii-ecran.js"]) vm.runInContext(citeste("public", "lib", f), ctx, { filename: f });
  return ctx;
}
const bRand = (s, parte, scor, o) => Object.assign({ s, sym: s + "_USDT_PERP", parte, scor, er14: parte === "short" ? -0.17 : 0.17, er3: parte === "short" ? -0.35 : 0.35, r14: parte === "short" ? -0.09 : 0.09,
  r3: parte === "short" ? -0.021 : 0.021, amp: 0.052, vol: 23456789, pret: 1.2345, f7: 0.0012, spark: [1.1, 1.2, 1.25, 1.3] }, o || {});
const KVT = { la: ACUM - 20 * 60000, bara: T0, n: { univers: 98, masurate: 94, puternice: 27, inUrma: 3, faraFisier: 1, bareLipsa: 0, barePutine: 0, faraFunding: 1, altNume: 0, stabile: 2 },
  lista: [bRand("SOL", "short", 10, { er14: -0.3112, er3: -0.4421, r14: -0.186, r3: -0.042, amp: 0.061, vol: 412345678, pret: 142.31, f7: 0.003 }),
    bRand("ENA", "long", 9, { er14: 0.2104, er3: 0.3307, r14: 0.31, r3: 0.068, amp: 0.083, vol: 98765432, pret: 0.8123, f7: 0.009 })]
    .concat(Array.from({ length: 18 }, (_, i) => bRand("X" + String(i + 1).padStart(2, "0"), i % 3 ? "long" : "short", 8))), urmarire: null };
/* o copie a lui KVT: o = câmpurile de sus (n se completează din KVT.n), lista = altă listă (altfel o copie a celei din KVT) */
const bKv = (o, lista) => Object.assign({}, KVT, o || {}, { n: Object.assign({}, KVT.n, (o && o.n) || {}), lista: lista || KVT.lista.map((x) => Object.assign({}, x)) });
const bTrp = (c, d, vedere) => c.sugRanduri(d, ACUM, vedere === undefined ? "sugestii" : vedere).filter((r) => r.grup === "trp");
const bGrup = (c, d) => c.sugGrupuri(d, ACUM, "sugestii").find((g) => g.k === "trp");
const bFisa = (c, d, k) => c.sugFisa(bTrp(c, d).find((r) => r.k === (k || "trp:SOL")), d, ACUM);
/* textul văzut al unui HTML (ca proba-v100312.mjs:28) */
const textHtml = (h) => String(h).replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

await test("B1 fără modul: grupul trp apare cu „aștept lista” și MĂSURĂTOARE (pastila „n”), fără rânduri; un vm doar cu TextRo (ca v100178:138) nu aruncă", () => {
  const c = ecran(false), g = bGrup(c, {});
  assert.ok(g, "grupul trp lipsește din Sugestii");
  assert.equal(g.sub, "aștept lista (colectorul o face la fiecare bară de 4 h închisă, din barele Pionex de pe disc)"); assert.equal(g.verdict, "MĂSURĂTOARE"); assert.equal(g.verdictC, "sugVerdict-n", "pastila de lângă titlu (SUG_VERDICT.trp)");
  const gk = bGrup(c, { trendPuternic: KVT }); assert.equal(gk.sub, g.sub, "fără modul, lista din KV nu se citește"); assert.equal(gk.gol, "aștept tura (la fiecare bară de 4 h închisă)");
  assert.equal(bTrp(c, { trendPuternic: KVT }).length, 0);
  const s = { TextRo: globalThis.TextRo }; vm.createContext(s); vm.runInContext(citeste("public", "lib", "sugestii-ecran.js"), s);
  assert.ok(s.sugGrupuri({ trendPuternic: KVT }, ACUM).some((x) => x.k === "trp"), "vm-ul doar cu TextRo: grupul trp"); assert.equal(s.sugRanduri({ trendPuternic: KVT }, ACUM).filter((r) => r.grup === "trp").length, 0);
});

await test("B2 ordinea: trp al treilea în Sugestii, nu pe Probe, cu titlul lui; intrările vechi din SUG_GRUPURI scrise neatinse; sugVerdicteHtml tot cu 4 celule; rândurile trp la coada lui sugRanduri (design §10), iar rândul ales implicit rămâne cel de azi", () => {
  const c = ecran(true);
  assert.deepEqual(plain(c.SUG_GRUPURI.map((g) => g[0])), ["porn", "mbot", "trp", "cad", "dir", "osc", "revUS", "revEU", "sect", "trend"]);
  /* revizia S7: singura atingere în SUG_GRUPURI e intrarea trp; celelalte rămân scrise ca în v100.402 (`["cad", "📉 …"]`, cu spațiul după virgulă) */
  const P = citeste("public", "lib", "sugestii-ecran.js");
  for (const x of c.SUG_GRUPURI) assert.ok(P.includes("[" + JSON.stringify(x[0]) + ", " + JSON.stringify(x[1]) + "]"), "SUG_GRUPURI: intrarea „" + x[0] + "” nu mai e scrisă ca în v100.402 (cu spațiu după virgulă)");
  assert.deepEqual(plain(c.SUG_VEDERI.sugestii.grupuri), ["porn", "mbot", "trp", "revUS", "revEU", "sect", "trend"]); assert.deepEqual(plain(c.SUG_VEDERI.probe.grupuri), ["cad", "dir", "osc"]);
  assert.deepEqual(plain(c.sugGrupuri({ trendPuternic: KVT }, ACUM, "sugestii").map((g) => g.k)), ["porn", "mbot", "trp", "revUS", "revEU", "sect", "trend"]);
  assert.ok(!c.sugGrupuri({ trendPuternic: KVT }, ACUM, "probe").some((g) => g.k === "trp"), "trp pe Probe");
  assert.equal(c.SUG_GRUPURI.find((g) => g[0] === "trp")[1], "🧭 Monede Pionex · trend puternic acum (scor 1–10)");
  assert.equal((c.sugVerdicteHtml({ trendPuternic: KVT }).match(/class="tbEt2"/g) || []).length, 4, "sugVerdicteHtml: 4 celule");
  const d = { trendPuternic: KVT, trend12: { top: [{ s: "AAPL", nume: "Apple", pret: 1, m12: 0.5, r60: 0.1, m6: 0.3, sector: "Technology" }] } }, g = plain(c.sugRanduri(d, ACUM).map((r) => r.grup));
  assert.ok(g.includes("trend") && g.lastIndexOf("trend") < g.indexOf("trp"), g.join(" "));
  assert.deepEqual(g.slice(g.indexOf("trp")), Array(20).fill("trp"), "rândurile trp la coadă, toate 20, unul după altul");
  assert.equal(c.sugRandAles(d, ACUM).k, "trend:AAPL", "rândul ales implicit (porn și mbot goale) rămâne cel de azi");
});

await test("B3 rândurile: cheia, simbolul Pionex, „Short ↓ · scor 10/10”, prețul cu cifrele lui, 14 z · 3 z · funding pe partea ta (o zecimală, două doar sub 0,1%)", () => {
  const c = ecran(true), l = bTrp(c, { trendPuternic: KVT });
  assert.equal(l.length, 20);
  const sol = l[0], ena = l[1];
  assert.deepEqual(plain({ k: sol.k, grup: sol.grup, tip: sol.tip, s: sol.s, tk: sol.tk, nume: sol.nume, dir: sol.dir, dirC: sol.dirC, pret: sol.pret, parte: sol.parte }),
    { k: "trp:SOL", grup: "trp", tip: "moneda", s: "SOL", tk: "SOL_USDT_PERP", nume: "", dir: "Short ↓ · scor 10/10", dirC: "short", pret: "142,3", parte: "short" });
  assert.equal(sol.sub, "14 z −18,6% · 3 z −4,2% · funding 7 z +0,3% (primești)"); assert.equal(sol.x.s, "SOL");
  assert.equal(ena.k, "trp:ENA"); assert.equal(ena.dir, "Long ↑ · scor 9/10"); assert.equal(ena.dirC, "long"); assert.equal(ena.pret, "0,8123");
  assert.equal(ena.sub, "14 z +31,0% · 3 z +6,8% · funding 7 z −0,9% (plătești)");
  /* revizia S7: pragul celor două zecimale e 0,1% - la 0,12% (X02, Long, f7 0,0012) o zecimală */
  assert.equal(l[3].k, "trp:X02"); assert.equal(l[3].sub, "14 z +9,0% · 3 z +2,1% · funding 7 z −0,1% (plătești)");
  const k = bKv(); k.lista[0].f7 = 0.0004;
  assert.equal(bTrp(c, { trendPuternic: k })[0].sub, "14 z −18,6% · 3 z −4,2% · funding 7 z +0,04% (primești)");
  assert.deepEqual(plain(bFisa(c, { trendPuternic: k })).cele[4], { et: "Funding 7 z", v: "+0,04%", sub: "pe partea ta (Short): primești" }, "fișa: două zecimale sub 0,1%");
});

await test("B4 KV ostil (Review Focus 4): simbolul cu HTML, partea „sus”, scorul 11 - fiecare stricat într-un singur câmp - sărite și numărate; er14 și r14 null ⇒ „—”", () => {
  const c = ecran(true), sol = KVT.lista[0], ena = KVT.lista[1];
  const kv = bKv({}, [sol, ena, Object.assign({}, sol, { s: "<img src=x>" }), Object.assign({}, sol, { parte: "sus" }), Object.assign({}, sol, { scor: 11 }), bRand("NUL", "short", 8, { er14: null, r14: null })]), d = { trendPuternic: kv };
  const l = bTrp(c, d);
  assert.deepEqual(plain(l.map((r) => r.k)), ["trp:SOL", "trp:ENA", "trp:NUL"]);
  assert.ok(l[2].sub.startsWith("14 z — · 3 z "), l[2].sub);
  const f = plain(bFisa(c, d, "trp:NUL")); assert.equal(f.cele[0].v, "—"); assert.ok(f.cele[0].sub.startsWith("ER — "), f.cele[0].sub); assert.ok(f.motiv.includes("pe 14 zile — cu ER —"), f.motiv);
  assert.ok(bGrup(c, d).sub.includes(" · 3 rânduri stricate sărite"), bGrup(c, d).sub);
  c.sugStare.desfacute.trp = true; const h = c.sugListaHtml(d, ACUM);
  assert.ok(h.includes("trp:NUL"), "sugListaHtml n-are rândurile trp"); assert.ok(!h.includes("<img"), "sugListaHtml conține <img");
});

await test("B4b filtrul paginii pe KV ostil (Review Focus 4, revizia S7): rândul null sau șir, scorul 8,5 / „9” / 0, simbolul mic sau de 21 de semne, câmpurile numerice ca șir / boolean / tablou, prețul 0 sau negativ, volumul și mișcarea pe zi negative - sărite și numărate; Sugestiile, „Azi:” și Probe nu aruncă", () => {
  const c = ecran(true), sol = KVT.lista[0], ena = KVT.lista[1], cu = (o) => Object.assign({}, sol, o);
  const rele = [null, "SOL", cu({ scor: 8.5 }), cu({ scor: "9" }), cu({ scor: 0 }), cu({ s: "sol" }), cu({ s: "A".repeat(21) }), cu({ pret: "1.5" }), cu({ pret: "" }), cu({ pret: true }),
    cu({ r14: true }), cu({ r3: [5] }), cu({ f7: "0.003" }), cu({ pret: 0 }), cu({ pret: -5 }), cu({ vol: -5 }), cu({ amp: -0.05 }),
    /* revizia ramurii (pagina-1): un preț pozitiv minuscul trecea de rută și de filtru, iar sugPandaPret cerea toFixed(101) și arunca */
    cu({ pret: 1e-98 }), cu({ pret: 5e-324 }), cu({ pret: 1e-13 }), cu({ pret: 1e12 })];
  const d = { trendPuternic: bKv({}, [ena].concat(rele)) };
  let l = null; assert.doesNotThrow(() => { l = bTrp(c, d); }, "sugRanduri aruncă pe un rând stricat");
  assert.deepEqual(plain(l.map((r) => r.k)), ["trp:ENA"]);
  const sub = bGrup(c, d).sub; assert.equal(rele.length, 21); assert.ok(sub.includes(" · 21 de rânduri stricate sărite · "), sub);
  for (const v of ["sugestii", "probe"]) { c.sugStare.vedere = v; c.sugStare.desfacute.trp = true; for (const f of ["sugHtml", "sugFrazaHtml", "sugListaHtml"]) assert.doesNotThrow(() => c[f](d, ACUM), f + " aruncă în vederea „" + v + "”"); }
  c.sugStare.vedere = "sugestii"; const t = textHtml(c.sugListaHtml(d, ACUM)); assert.ok(t.includes("ENA"), t.slice(0, 200)); assert.deepEqual(abateri(t), [], JSON.stringify(abateri(t)));
});

await test("B4c peste 20 de rânduri bune (Review Focus 4, revizia S7): se arată primele 20, în ordinea listei, iar tăietura nu se numără ca „stricate”; 22 bune + 3 stricate ⇒ „3 rânduri stricate sărite”", () => {
  const c = ecran(true), bune = (n) => Array.from({ length: n }, (_, i) => bRand("Y" + String(i + 1).padStart(2, "0"), i % 2 ? "long" : "short", 8));
  const d25 = { trendPuternic: bKv({}, bune(25)) }, s25 = bGrup(c, d25).sub;
  assert.deepEqual(plain(bTrp(c, d25).map((r) => r.k)), bune(20).map((x) => "trp:" + x.s)); assert.ok(!s25.includes("stricat"), s25); assert.ok(s25.includes(" · arătate primele 20 (10 Long ↑ · 10 Short ↓)"), s25);
  const sol = KVT.lista[0], rele = [Object.assign({}, sol, { s: "<img src=x>" }), Object.assign({}, sol, { parte: "sus" }), Object.assign({}, sol, { scor: 11 })];
  const d22 = { trendPuternic: bKv({}, bune(22).concat(rele)) }, s22 = bGrup(c, d22).sub;
  assert.equal(bTrp(c, d22).length, 20); assert.ok(s22.includes(" · 3 rânduri stricate sărite · "), s22);
});

await test("B4d aceeași monedă de două ori (revizia S7): rămâne primul rând, al doilea se numără la cele sărite; pe ecran un singur rând, un singur id și o singură fișă", () => {
  const c = ecran(true), sol = KVT.lista[0], ena = KVT.lista[1], d = { trendPuternic: bKv({}, [sol, Object.assign({}, sol, { parte: "long", scor: 8 }), ena]) };
  const l = bTrp(c, d); assert.deepEqual(plain(l.map((r) => r.k)), ["trp:SOL", "trp:ENA"]); assert.equal(l[0].parte, "short", "rămâne primul rând al monedei");
  assert.ok(bGrup(c, d).sub.includes(" · 1 rând stricat sărit · "), bGrup(c, d).sub);
  c.sugStare.ales = "trp:SOL"; c.sugStare.desfacute.trp = true; const h = c.sugListaHtml(d, ACUM);
  assert.equal(h.split('id="sugFisa"').length - 1, 1, "fișa apare de mai multe ori"); assert.equal(h.split('id="sugR-trp:SOL"').length - 1, 1, "id-ul rândului SOL e dublat");
});

await test("B5 VECHE și golurile: la 301 de minute „LISTĂ VECHE … (5 ore) - nu porni după ea”, la 299 „tura de la”; lista goală, fără KV, toate rândurile stricate, unul singur stricat; eroarea aducerii", () => {
  const c = ecran(true), g = (kv) => bGrup(c, kv === undefined ? {} : { trendPuternic: kv });
  const v = g(bKv({ la: ACUM - 301 * 60000 })).sub;
  assert.ok(v.startsWith("LISTĂ VECHE: colectorul n-a mai trimis din "), v); assert.ok(v.includes("(5 ore) - nu porni după ea"), v);
  const t = g(bKv({ la: ACUM - 299 * 60000 })).sub; assert.ok(t.startsWith("tura de la "), t);
  const t300 = g(bKv({ la: ACUM - 300 * 60000 })).sub; assert.ok(t300.startsWith("tura de la "), "la exact 300 de minute lista nu e încă VECHE (VECHE = după 300): " + t300);
  /* revizia S7: lista goală vine cu n.puternice 0 (o zi fără trend); 27 de puternice cu lista goală e altă poveste (B6b) */
  /* revizia ramurii (banii-3, pagina-6): „nicio monedă” e despre universul ≥ 1 M al ultimei ture, nu „acum” - lista poate fi VECHE */
  /* revizia reparațiilor (texte-1): KVT are 94 de monede măsurate din 98, deci „nicio monedă” e despre cele măsurate */
  const golT = "La ultima tură, nicio monedă dintre cele 94 măsurate (din 98 cu ≥ 1 M USDT pe zi în primele 100 Pionex) nu era în trend puternic (scor ≥ 8, fără întoarcere pe 3 zile).";
  assert.equal(g(bKv({ n: { puternice: 0 } }, [])).gol, golT);
  const gv = g(bKv({ la: ACUM - 400 * 60000, n: { puternice: 0 } }, [])); assert.equal(gv.gol, golT); assert.ok(gv.sub.startsWith("LISTĂ VECHE: colectorul n-a mai trimis din "), gv.sub);
  assert.equal(g().gol, "aștept tura (la fiecare bară de 4 h închisă)");
  const sol = KVT.lista[0], rele = [Object.assign({}, sol, { s: "<img src=x>" }), Object.assign({}, sol, { parte: "sus" }), Object.assign({}, sol, { scor: 11 })];
  assert.equal(g(bKv({}, rele)).gol, "Lista a venit stricată: 3 rânduri sărite."); assert.equal(g(bKv({}, rele.slice(1, 2))).gol, "Lista a venit stricată: 1 rând sărit.");
  assert.equal(bTrp(c, { trendPuternic: bKv({}, rele) }).length, 0);
  const de = { erori: { trendPuternic: "HTTP 500" } }; assert.equal(c.sugGolText(bGrup(c, de), de), "n-am putut aduce lista: HTTP 500");
});

await test("B5b ora listei din viitor (revizia S7): cu „la” la peste 10 minute în viitor lista nu trece drept proaspătă - spune că ora e în viitor și „nu porni după ea”; un ceas decalat cu 2 minute trece", () => {
  const c = ecran(true), g = (la) => bGrup(c, { trendPuternic: bKv({ la }) }).sub;
  for (const la of [ACUM + 24 * 3600000, Date.UTC(2099, 0, 1)]) { const s = g(la); assert.ok(s.startsWith("LISTĂ VECHE: ora listei e în viitor (" + c.sugOra(la, ACUM) + "; "), s); assert.ok(s.includes(") - nu porni după ea · 27 din cele 94 de monede măsurate (din 98 cu ≥ 1 M USDT pe zi în primele 100 Pionex)"), s); }
  const s2 = g(ACUM + 2 * 60000); assert.ok(s2.startsWith("tura de la "), s2);
});

await test("B6 o singură parte (Review Focus 2): 20 de Short ⇒ „(0 Long ↑ · 20 Short ↓)” și „arătate primele 20” din 27; 7 puternice ⇒ „azi doar 7”; fișa spune verdictul probei, nu „în lucru”", () => {
  const c = ecran(true), doarS = Array.from({ length: 20 }, (_, i) => bRand("S" + String(i + 1).padStart(2, "0"), "short", i < 4 ? 10 : 8));
  const s20 = bGrup(c, { trendPuternic: bKv({}, doarS) }).sub;
  assert.ok(s20.includes(" · 27 din cele 94 de monede măsurate (din 98 cu ≥ 1 M USDT pe zi în primele 100 Pionex) au trend puternic (scor ≥ 8) · arătate primele 20 (0 Long ↑ · 20 Short ↓)"), s20);
  const s7 = bGrup(c, { trendPuternic: bKv({ n: { puternice: 7 } }, doarS.slice(0, 7)) }).sub;
  assert.ok(s7.includes(" · 7 din cele 94 de monede măsurate (din 98 cu ≥ 1 M USDT pe zi în primele 100 Pionex) au trend puternic (scor ≥ 8) · azi doar 7 (0 Long ↑ · 7 Short ↓)"), s7);
  /* revizia S7: rândul de sub titlu întreg (ora turei, nemăsuratele, „nu șansa de câștig”); la 20 de puternice cu 20 de rânduri, nici „azi doar”, nici „arătate primele” */
  assert.equal(bGrup(c, { trendPuternic: KVT }).sub, "tura de la " + c.sugOra(KVT.la, ACUM) + " · 27 din cele 94 de monede măsurate (din 98 cu ≥ 1 M USDT pe zi în primele 100 Pionex) au trend puternic (scor ≥ 8) · arătate primele 20 (13 Long ↑ · 7 Short ↓) · 4 monede nemăsurate (bare vechi sau lipsă pe disc) · scorul = cât de drept merge acum, nu șansa de câștig");
  const s20e = bGrup(c, { trendPuternic: bKv({ n: { puternice: 20 } }, doarS) }).sub; assert.ok(!s20e.includes("azi doar") && !s20e.includes("arătate primele") && s20e.includes(" · 20 din cele 94 de monede măsurate (din 98 cu ≥ 1 M USDT pe zi în primele 100 Pionex) au trend puternic (scor ≥ 8) (0 Long ↑ · 20 Short ↓) · "), s20e);
  const f = plain(bFisa(c, { trendPuternic: bKv({}, doarS) }, "trp:S01"));
  assert.ok(f.dovada[1].startsWith("Verdictul probei pe Short (regulile scrise înainte de cifre"), f.dovada[1]);
});

await test("B6b numărătorile din n legate de rândurile arătate (revizia S7): n lipsă, n.puternice sub listă, lista goală cu 27 de puternice, n negativ / cu zecimale / peste 100 - nicio cifră care contrazice lista", () => {
  const c = ecran(true), sub = (kv) => bGrup(c, { trendPuternic: kv }).sub;
  const s0 = sub(Object.assign(bKv(), { n: undefined })); assert.ok(!s0.includes(" 0 din ") && s0.includes(" · 20 din primele 100 Pionex cu ≥ 1 M USDT pe zi au trend puternic (scor ≥ 8) (13 Long ↑ · 7 Short ↓) · scorul"), s0);
  const s3 = sub(bKv({ n: { puternice: 3 } })); assert.ok(!s3.includes("azi doar") && s3.includes(" · 20 din cele 94 de monede măsurate (din 98 cu ≥ 1 M USDT pe zi în primele 100 Pionex) au trend puternic (scor ≥ 8) (13 Long ↑ · 7 Short ↓) · "), s3);
  const gg = bGrup(c, { trendPuternic: bKv({}, []) }); assert.equal(gg.gol, "Lista a venit fără rânduri, deși tura numără 27 de monede în trend puternic (scor ≥ 8)."); assert.ok(!gg.sub.includes("arătate primele 0") && !gg.sub.includes("azi doar"), gg.sub);
  const sr = sub(bKv({ n: { puternice: 1e9, univers: -5, inUrma: -3, faraFisier: 2.5 } }));
  assert.ok(!/1000000000|1\.000\.000\.000|-5|−5|−3|nemăsurat/.test(sr) && sr.includes(" · 20 din primele 100 Pionex cu ≥ 1 M USDT pe zi au trend puternic (scor ≥ 8) (13 Long ↑ · 7 Short ↓) · scorul"), sr);
});

await test("B6c rândul de sub titlu (revizia ramurii: banii-3, pagina-3, pagina-4): cele puternice spuse din universul ≥ 1 M pe care tura l-a măsurat, nu din „primele 100”; monedele noi (sub 85 de bare) separat de cele nemăsurate; acordul la 1", () => {
  const c = ecran(true), sub = (kv) => bGrup(c, { trendPuternic: kv }).sub, unu = () => [Object.assign({}, KVT.lista[0])];
  const s1 = sub(bKv({ n: { puternice: 1, univers: 35 } }, unu()));
  assert.ok(s1.includes(" · 1 din cele 35 de monede cu ≥ 1 M USDT pe zi (din primele 100 Pionex) are trend puternic (scor ≥ 8) · azi doar 1 (0 Long ↑ · 1 Short ↓)"), s1);
  const s19 = sub(bKv({ n: { puternice: 1, univers: 19 } }, unu())); assert.ok(s19.includes(" · 1 din cele 19 monede cu ≥ 1 M USDT pe zi (din primele 100 Pionex) are "), s19);
  const sn = sub(bKv({ n: { inUrma: 1, faraFisier: 0, bareLipsa: 1, barePutine: 3 } }));
  assert.ok(sn.includes(" · 2 monede nemăsurate (bare vechi sau lipsă pe disc) · 3 monede noi (sub 85 de bare, nemăsurate) · "), sn);
  const s1n = sub(bKv({ n: { inUrma: 0, faraFisier: 0, bareLipsa: 0, barePutine: 1 } })); assert.ok(s1n.includes(" · 1 monedă nouă (sub 85 de bare, nemăsurată) · ") && !s1n.includes("nemăsurate (bare"), s1n);
  const su = sub(bKv({ n: { puternice: 1, univers: 1 } }, unu())); assert.ok(su.includes(" · 1 din singura monedă cu ≥ 1 M USDT pe zi (din primele 100 Pionex) are trend puternic"), su);
});

await test("B6d baza de sub titlu și a listei goale e ce a MĂSURAT tura (revizia reparațiilor, texte-1 și texte-2): 18 măsurate din 35 ⇒ „din cele 18 monede măsurate (din 35 …)” și „nicio monedă dintre cele 18 măsurate”; toate măsurate ⇒ forma de până acum; universul necunoscut sau mai mic decât cele puternice ⇒ forma fără cifră; măsuratele sub cele puternice ⇒ baza universului", () => {
  const c = ecran(true), g = (kv) => bGrup(c, { trendPuternic: kv });
  const n18 = { univers: 35, masurate: 18, puternice: 0, inUrma: 15, faraFisier: 2, bareLipsa: 0, barePutine: 0 }, g18 = g(bKv({ n: n18 }, []));
  assert.ok(g18.sub.includes(" · 0 din cele 18 monede măsurate (din 35 cu ≥ 1 M USDT pe zi în primele 100 Pionex) au trend puternic (scor ≥ 8) · 17 monede nemăsurate (bare vechi sau lipsă pe disc) · "), g18.sub);
  assert.equal(g18.gol, "La ultima tură, nicio monedă dintre cele 18 măsurate (din 35 cu ≥ 1 M USDT pe zi în primele 100 Pionex) nu era în trend puternic (scor ≥ 8, fără întoarcere pe 3 zile).");
  const g1 = g(bKv({ n: Object.assign({}, n18, { masurate: 1, inUrma: 32 }) }, []));
  assert.equal(g1.gol, "La ultima tură, singura monedă măsurată (din 35 cu ≥ 1 M USDT pe zi în primele 100 Pionex) nu era în trend puternic (scor ≥ 8, fără întoarcere pe 3 zile).");
  const gt = g(bKv({ n: { univers: 35, masurate: 35, puternice: 0, inUrma: 0, faraFisier: 0 } }, []));
  assert.equal(gt.gol, "La ultima tură, nicio monedă cu ≥ 1 M USDT pe zi din primele 100 Pionex nu era în trend puternic (scor ≥ 8, fără întoarcere pe 3 zile).");
  assert.ok(gt.sub.includes(" · 0 din cele 35 de monede cu ≥ 1 M USDT pe zi (din primele 100 Pionex) au trend puternic"), gt.sub);
  /* KV stricat: n lipsă, universul 0 cu lista goală, universul sub cele puternice */
  const gn = g(Object.assign(bKv({}, []), { n: undefined }));
  assert.ok(!/din cele 0|din singura/.test(gn.sub) && gn.sub.includes(" · 0 din primele 100 Pionex cu ≥ 1 M USDT pe zi au trend puternic"), gn.sub);
  assert.equal(gn.gol, "La ultima tură, lista a venit goală și fără numărătorile turei: nu știu câte monede a măsurat.");
  const g27 = g(bKv({ n: { puternice: 27, univers: 0 } }, [])); assert.ok(!g27.sub.includes("din cele 0") && g27.sub.includes(" · 27 din primele 100 Pionex cu ≥ 1 M USDT pe zi au trend puternic"), g27.sub);
  const g5 = g(bKv({ n: { univers: 5, masurate: 5, puternice: 27 } })); assert.ok(!g5.sub.includes("din cele 5") && g5.sub.includes(" · 27 din primele 100 Pionex cu ≥ 1 M USDT pe zi au trend puternic (scor ≥ 8) · arătate primele 20"), g5.sub);
  const g3 = g(bKv({ n: { univers: 35, masurate: 3, puternice: 4 } }, KVT.lista.slice(0, 4).map((x) => Object.assign({}, x))));
  assert.ok(g3.sub.includes(" · 4 din cele 35 de monede cu ≥ 1 M USDT pe zi (din primele 100 Pionex) au trend puternic"), g3.sub);
});

await test("B7 funding (Review Focus 3): f7 null ⇒ „funding necitit” pe rând, avertismentul și „—” în fișă; f7 0,012 pe Long ⇒ „Funding mare … −1,2% (plătești)”", () => {
  const c = ecran(true), k = bKv(); k.lista[0].f7 = null; k.lista[1].f7 = 0.012;
  const d = { trendPuternic: k }, l = bTrp(c, d), sol = l[0], ena = l[1];
  assert.ok(sol.sub.endsWith("funding necitit"), sol.sub);
  assert.ok(sol.avert.includes("Funding-ul n-a putut fi citit la tura asta: nu știi încă dacă pe partea asta plătești sau primești."), plain(sol.avert).join(" | "));
  assert.ok(ena.avert.includes("Funding mare pe 7 zile pe partea ta: −1,2% (plătești) - poate schimba câștigul."), plain(ena.avert).join(" | "));
  const f = plain(bFisa(c, d)); assert.equal(f.cele[4].et, "Funding 7 z"); assert.equal(f.cele[4].v, "—"); assert.equal(f.cele[4].sub, "cererea a picat sau rata e veche");
  assert.ok(!bTrp(c, { trendPuternic: KVT })[0].avert.some((a) => /^Funding/.test(a)), "f7 0,003 pe Short (sub 0,5%): fără avertisment de funding");
  /* revizia S7: pragul „peste 0,5% pe 7 zile” (design :44), pe Short: 0,51% da, 0,5% și 0,49% nu */
  const fm = (f7) => plain(bTrp(c, { trendPuternic: bKv({}, [Object.assign({}, KVT.lista[0], { f7 })]) })[0].avert).filter((a) => /^Funding mare/.test(a));
  assert.deepEqual(fm(0.0051), ["Funding mare pe 7 zile pe partea ta: +0,5% (primești) - poate schimba câștigul."]); assert.deepEqual(fm(0.005), []); assert.deepEqual(fm(0.0049), []);
});

await test("B8 fișa, cu textele întregi: celulele, avertismentele în ordine (clasamentul opus, botul pe aceeași parte, fraza fixă la coadă), motivul, regula, dovada în 7 părți - 8 pe Short din v100.404, cu regula de Short (I-994) - (cum ține proba poziția doar pe proba a7208eca6a27e890), acțiunea, eticheta", () => {
  const c = ecran(true), d = { trendPuternic: KVT, clasament: { monede: [{ simbol: "SOL_USDT_PERP", dir: "long", stare: "candidat", volum: 5e6 }] }, botiToti: [{ s: "SOL", dir: "short" }] }, f = plain(bFisa(c, d));
  /* revizia S7: celulele, avertismentele (în ordine), motivul, regula și dovada se fixează ÎNTREGI (cifrele, „primești / plătești”, partea) */
  /* revizia ramurii (pagina-5): pe Short, ER-ul și intervalul scorului au semnul minus, ca să se poată pune unul lângă altul */
  assert.deepEqual(f.cele, [{ et: "14 zile", v: "−18,6%", sub: "ER −0,31 (0 = zig-zag, −1 = linie dreaptă în jos), pe 85 de închideri de 4 h" }, { et: "3 zile", v: "−4,2%", sub: "ER −0,44 · în aceeași parte" },
    { et: "Pe zi", v: "6,1%", sub: "mișcarea medie (maxim − minim pe 24 h), 7 zile" }, { et: "Volum 24 h", v: "412,3 M USDT/zi", sub: "Pionex PERP" },
    { et: "Funding 7 z", v: "+0,3%", sub: "pe partea ta (Short): primești" }, { et: "Scorul", v: "scor 10/10", sub: TP().intervalScor(10, undefined, "short") }]);
  assert.ok(f.cele[5].sub.startsWith("ER 14 z de la −0,") && f.cele[5].sub.endsWith(" în jos (pragurile probei)"), f.cele[5].sub);
  const fe = plain(bFisa(c, d, "trp:ENA")).cele; assert.deepEqual(fe[4], { et: "Funding 7 z", v: "−0,9%", sub: "pe partea ta (Long): plătești" });
  assert.equal(fe[0].sub, "ER 0,21 (0 = zig-zag, 1 = linie dreaptă în sus), pe 85 de închideri de 4 h"); assert.equal(fe[5].sub, TP().intervalScor(9)); assert.ok(!fe[5].sub.includes("−"), fe[5].sub);
  assert.deepEqual(f.avert, ["Clasamentul Pionex (de unde vine „Pe ce aș porni”, direcția 4h + 1z) dă Long pe SOL: cele două liste spun părți opuse - alege una, nu amândouă.",
    "Ai deja un bot Short pe SOL: încă unul în aceeași parte e același pariu, nu diversificare.", "Scorul spune cât de drept a mers, nu că merge mai departe."]);
  assert.equal(f.pretNota, "închiderea ultimei bare de 4 h pe Pionex (tura de la " + c.sugOra(KVT.la, ACUM) + ")");
  assert.equal(f.motiv, "Short ↓ · scor 10/10: pe 14 zile −18,6% cu ER −0,31, pe 3 zile −4,2% în aceeași parte; între primele 100 de perpetue Pionex după volum, cu cel puțin 1 M USDT pe zi.");
  assert.equal(f.regula, "Regula (fixată 02.12.2026, înainte de cifre): barele de 4 h ÎNCHISE ale Pionex; ER 14 z = (ultima − prima închidere) / suma pașilor, pe 85 de închideri; direcția = semnul lui (minus ⇒ Short ↓, plus ⇒ Long ↑); în trend = pe 3 zile (19 închideri) în aceeași parte; scorul = decila lui |ER 14 z| pe scara probei (praguri fixe); intră scorul 8, 9 sau 10; ordinea după |ER 14 z|; cel mult 20, din ambele părți. Refăcută la fiecare bară de 4 h.");
  /* v100.404: pe Short, imediat după urmărire, regula de Short (I-994; înainte de verdict, cu cifrele placebo-ului: 42 și 12 din 1.000) ⇒ 8 părți;
     cu altă amprentă pleacă și ea (6). Textul întreg, cu toate stările de după verdict, îl ține proba v100.404 (P10, P34) */
  assert.equal(f.dovada.length, 8, f.dovada.join(" | "));
  assert.equal(f.dovada[0], TP().textDovada(10, "short")); assert.equal(f.dovada[1], TP().textVerdict("short"));
  assert.equal(f.dovada[2], "Cum ține proba poziția: intră și iese la închiderea barei de 4 h, fără impact, fără stop și fără lichidare (ca la 1x, cu marjă nelimitată); un bot real se poate lichida pe drum. În test, 3 Short au trecut pe drum de +100% contra (lichidare la 1x), iar la 2x ar fi fost lichidate cel puțin 7 Short și 30 Long; un singur Short de scor 10 (AKE, 12.11.2026, −320,4%, imposibil pentru un bot) trage media de la „scor 10 pe Short” cu −3,6 pp. La ~1.000 USDT pe monedă, ordinul e sub 1% din volumul barei de intrare în 94 din 100 de tranzacții ale listei; la 10.000 USDT, 6 din 100 trec de 10% din bară, iar acolo cifra probei e optimistă.");
  assert.equal(f.dovada[3], TP().textUrmarire(KVT.urmarire, "short"));
  const u = plain(bFisa(c, { trendPuternic: bKv({ urmarire: { nVerdict: 26, faraPret: 2 } }) })).dovada[3]; assert.ok(u.includes("2 tranzacții fără preț de ieșire (scoase)"), "rezumatul din KV ajunge la modul: " + u);
  assert.equal(u, TP().textUrmarire({ nVerdict: 26, faraPret: 2 }, "short"), "urmărirea pe partea rândului (Short), nu pe Long");
  assert.ok(f.dovada[4].startsWith("Regula de Short (scrisă pe 05.12.2026, înainte de prima judecată pe viu): la 26 de ferestre,"), f.dovada[4]);
  assert.equal(f.dovada[4], c.sugTrpNotaShort(null, true)[0], "urmărirea goală din KV ⇒ regula înainte de verdict");
  assert.equal(f.dovada[5], "Doar monedele listate azi și cu perpetuă pe Binance (pentru funding; " + TextRo.cate(TP().PROBA.scoase.faraBinance, "monedă Pionex scoasă", "monede Pionex scoase") + " fiindcă perpetua lor pe Binance nu s-a găsit după nume, deși cel puțin 2 o au sub alt nume). Lipsesc monedele delistate (de regulă prăbușite): cifrele listei și cele ale pieței ies la Short mai proaste decât au fost, la Long mai bune; diferența față de piață poate fi strâmbată în orice parte.");
  assert.ok(f.dovada[6].startsWith("Prețurile sunt ale Pionex; funding-ul din probă e al Binance (Pionex păstrează doar ~16 zile)"), f.dovada[6]);
  assert.equal(f.dovada[7], "Încercările de până acum pe aceeași idee: 03.11 (6, nedovedit), 07.11 (4, n-am aflat), 26.11 (6, 43 din 100 au continuat la ER ≥ 0,25); acum 2 verdicte (Long, Short) și o verificare la +4 h, fără verdict.");
  /* PROBA înlocuită în vm-ul paginii (doar ce citește pagina din ea): funding-ul în cele trei stări (și pragul celor două zecimale, 0,12% ⇒ 0,1%); altă amprentă ⇒ fără „Cum ține proba poziția” (martorul pazei) */
  const cuProba = (o) => { const e = ecran(true); e.TrendPuternic.PROBA = Object.assign({}, e.TrendPuternic.PROBA, o); return plain(bFisa(e, { trendPuternic: KVT })).dovada; };
  const P5 = "Prețurile sunt ale Pionex; funding-ul din probă e al Binance (Pionex păstrează doar ~16 zile)";
  assert.equal(cuProba({ avertFunding: true, difFunding: 0.002 })[6], P5 + " - ⚠ funding-ul Pionex diferă de cel din probă (diferența tipică pe 7 zile: 0,2%).");
  assert.equal(cuProba({ avertFunding: true, difFunding: 0.0012 })[6], P5 + " - ⚠ funding-ul Pionex diferă de cel din probă (diferența tipică pe 7 zile: 0,1%).");
  assert.equal(cuProba({ avertFunding: false, difFunding: 0.0005 })[6], P5 + "; pe primele 30 de monede, diferența tipică a sumelor pe 7 zile e 0,05%, sub 0,13%.");
  assert.equal(cuProba({ avertFunding: null, difFunding: null })[6], P5 + "; verificarea funding-ului n-a avut date.");
  const alta = cuProba({ amprenta: "0000000000000000" }); assert.equal(alta.length, 6, alta.join(" | ")); assert.ok(!alta.some((t) => t.startsWith("Cum ține proba poziția:")), "martorul pazei");
  assert.equal(f.actiuni[0].act, "gridDeschideMonedaDir('SOL','short')");
  assert.equal(f.actNota, "Lista nu e un semnal: fără Poartă, fără sumă. Alegi moneda și partea, apoi botul îl pui tu în Pionex.");
  assert.equal(f.verdict, TP().etichetaGrup()[0]);
});

await test("B8b celelalte părți opuse (design: două direcții opuse pentru aceeași monedă, fără avertisment = primul eșec): Monede de bot Long (nu la revenire, nu la range), botul Long (și pe SOLUSDT), botul fără poziție, clasamentul neutru nu; toate cele 5 feluri în ordine", () => {
  const c = ecran(true), av = (o) => plain(bTrp(c, Object.assign({ trendPuternic: KVT }, o))[0].avert), mb = "„Monede de bot” arată Long pe SOL (Binance Futures, pe 14 zile): părți opuse.";
  assert.equal(bTrp(c, { trendPuternic: KVT })[0].k, "trp:SOL");
  const a1 = av({ monedeBot: { monede: [{ sym: "SOLUSDT", parte: "long" }] } }); assert.ok(a1.includes(mb), a1.join(" | "));
  assert.ok(!av({ monedeBot: { monede: [{ sym: "SOLUSDT", parte: "long", revine: true }] } }).includes(mb), "la revenire partea e a trendului vechi: fără text");
  assert.ok(!av({ monedeBot: { monede: [{ sym: "SOLUSDT", parte: "short" }] } }).some((a) => a.startsWith("„Monede de bot”")), "aceeași parte: fără text");
  const a2 = av({ botiToti: [{ s: "SOL", dir: "long" }] }); assert.ok(a2.includes("Botul tău pe SOL e Long: contra trendului de acum."), a2.join(" | "));
  const a3 = av({ botiToti: [{ s: "SOL", dir: "" }] }); assert.ok(a3.includes("Ai deja un bot pe SOL (fără poziție acum): un al doilea pe aceeași monedă e același pariu."), a3.join(" | "));
  const a4 = av({ boti: [{ s: "SOL", dir: "long" }] }); assert.ok(a4.includes("Botul tău pe SOL e Long: contra trendului de acum."), "fără botiToti, din boti: " + a4.join(" | "));
  /* revizia S7: range (fără parte) și clasamentul „neutru” nu sunt părți opuse; botul cu numele Binance (SOLUSDT) se potrivește prin MonedeBot.cheie */
  assert.ok(!av({ monedeBot: { monede: [{ sym: "SOLUSDT", parte: null }] } }).some((a) => a.startsWith("„Monede de bot”")), "range (fără parte): fără text");
  assert.ok(!av({ clasament: { monede: [{ simbol: "SOL_USDT_PERP", dir: "neutru" }] } }).some((a) => a.startsWith("Clasamentul Pionex")), "clasamentul neutru: fără text");
  const a6 = av({ botiToti: [{ s: "SOLUSDT", dir: "long" }] }); assert.ok(a6.includes("Botul tău pe SOL e Long: contra trendului de acum."), "botul pe SOLUSDT: " + a6.join(" | "));
  /* toate cele 5 feluri pe același rând, în ordinea din plan (7.5): clasamentul, Monede de bot, botul, funding-ul, fraza fixă */
  const a5 = av({ trendPuternic: bKv({}, [Object.assign({}, KVT.lista[0], { f7: 0.012 })]), clasament: { monede: [{ simbol: "SOL_USDT_PERP", dir: "long" }] }, monedeBot: { monede: [{ sym: "SOLUSDT", parte: "long" }] }, botiToti: [{ s: "SOL", dir: "long" }] });
  assert.deepEqual(a5, ["Clasamentul Pionex (de unde vine „Pe ce aș porni”, direcția 4h + 1z) dă Long pe SOL: cele două liste spun părți opuse - alege una, nu amândouă.", mb, "Botul tău pe SOL e Long: contra trendului de acum.",
    "Funding mare pe 7 zile pe partea ta: +1,2% (primești) - poate schimba câștigul.", "Scorul spune cât de drept a mers, nu că merge mai departe."]);
});

await test("B9 eticheta grupului din proba înghețată, nu din KV (Review Focus 4): verdict „<script>” în KV ⇒ eticheta = TrendPuternic.etichetaGrup(); nimic din el în pagină", () => {
  const c = ecran(true), d = { trendPuternic: bKv({ verdict: "<script>" }) }, E = plain(TP().etichetaGrup());
  assert.deepEqual(plain(c.sugVerdictEt("trp", d)), E);
  const g = bGrup(c, d); assert.equal(g.verdict, E[0]); assert.equal(g.verdictC, "sugVerdict-" + E[1]);
  c.sugStare.desfacute.trp = true; const h = c.sugListaHtml(d, ACUM);
  assert.ok(h.includes("trp:SOL"), "sugListaHtml n-are rândurile trp"); assert.ok(!h.includes("<script>"), "sugListaHtml conține <script>");
});

await test("B10 convențiile lui (garda telefonului): lista desfăcută și fișa SOL, cu cele 7 părți ale dovezii (8 pe Short din v100.404), fără abateri", () => {
  const c = ecran(true), d = { trendPuternic: KVT }; c.sugStare.desfacute.trp = true;
  const lista = textHtml(c.sugListaHtml(d, ACUM)); assert.ok(lista.includes("SOL") && lista.includes("X18"), "lista desfăcută: " + lista.slice(0, 200));
  assert.deepEqual(abateri(lista), [], JSON.stringify(abateri(lista)));
  const r = bTrp(c, d)[0], f = c.sugFisa(r, d, ACUM); assert.equal(f.dovada.length, 8, "SOL e Short: + regula de Short (v100.404, I-994)");
  const fisa = textHtml(c.sugFisaHtml(f, r)); assert.ok(fisa.includes("Cum ține proba poziția:"), fisa.slice(0, 200));
  assert.deepEqual(abateri(fisa), [], JSON.stringify(abateri(fisa)));
});

await test("B10b punctul miilor (regula lui; revizia S7): +1.050,0% pe 14 zile, +2.195,0% pe 3 zile, „Pe zi” 1.200,0%, volumul 3.873,7 M USDT/zi, funding-ul mare - pe rând, în avertisment, în fișă și în motiv; garda telefonului și forma „4 cifre, virgulă” (garda nu vede „M USDT”)", () => {
  const c = ecran(true), x = Object.assign({}, KVT.lista[0], { parte: "long", er14: 0.9, er3: 0.95, r14: 10.5, r3: 21.95, amp: 12, vol: 3873712550, f7: -12.3456 });
  const d = { trendPuternic: bKv({}, [x]) }, r = bTrp(c, d)[0], f = plain(c.sugFisa(r, d, ACUM));
  assert.equal(r.sub, "14 z +1.050,0% · 3 z +2.195,0% · funding 7 z +1.234,6% (primești)");
  assert.ok(r.avert.includes("Funding mare pe 7 zile pe partea ta: +1.234,6% (primești) - poate schimba câștigul."), plain(r.avert).join(" | "));
  assert.deepEqual(f.cele.slice(0, 5).map((z) => z.v), ["+1.050,0%", "+2.195,0%", "1.200,0%", "3.873,7 M USDT/zi", "+1.234,6%"]);
  assert.ok(f.motiv.startsWith("Long ↑ · scor 10/10: pe 14 zile +1.050,0% cu ER 0,90, pe 3 zile +2.195,0% în aceeași parte;"), f.motiv);
  c.sugStare.desfacute.trp = true; c.sugStare.ales = "trp:SOL";
  for (const t of [textHtml(c.sugListaHtml(d, ACUM)), textHtml(c.sugFisaHtml(c.sugFisa(r, d, ACUM), r))]) {
    assert.deepEqual(abateri(t), [], JSON.stringify(abateri(t))); assert.ok(!/[0-9]{4},[0-9]/.test(t), "o cifră de peste 1.000 fără punctul miilor: " + (t.match(/.{0,40}[0-9]{4},[0-9].{0,20}/) || [""])[0]);
  }
});

await test("B10c scăparea cu escapeHtml-ul ADEVĂRAT din app.js (revizia S7; celelalte teste B îl țin identitate): un text cu HTML în dovadă iese scăpat în fișă; martorul: cu identitatea ar ajunge neschimbat; rezumatul ostil din KV nu ajunge HTML pe ecran", () => {
  const linie = cuTablou(citeste("public", "app.js"), RAD).split("\n").find((l) => l.startsWith("function escapeHtml(")); assert.ok(linie, "escapeHtml lipsește din app.js");
  const cuReal = (c) => { c.escapeHtml = vm.runInContext(linie + "\nescapeHtml", c); c.sugStare.desfacute.trp = true; c.sugStare.ales = "trp:SOL"; return c; };
  const rau = "Urmărirea <img src=x onerror=alert(1)> & <script>z</script>";
  const pagina = (real) => { const c = ecran(true); if (real) cuReal(c); else { c.sugStare.desfacute.trp = true; c.sugStare.ales = "trp:SOL"; } c.TrendPuternic.textUrmarire = () => rau; return c.sugListaHtml({ trendPuternic: KVT }, ACUM); };
  const h = pagina(true); assert.ok(!/<img|<script/.test(h), "HTML din dovadă în pagină"); assert.ok(h.includes("Urmărirea &lt;img src=x onerror=alert(1)&gt; &amp; &lt;script&gt;z&lt;/script&gt;"), "textul scăpat lipsește din fișă");
  assert.ok(pagina(false).includes(rau), "martorul: cu identitatea textul ajunge neschimbat (altfel testul n-ar vedea nimic)");
  const c = cuReal(ecran(true)); assert.ok(!/<img/.test(c.sugListaHtml({ trendPuternic: bKv({ urmarire: { nVerdict: "<img src=x>", short: { ferestre: 3, tranzactii: 5 } } }) }, ACUM)), "rezumatul din KV ajunge HTML în pagină");
});

await test('B11 încărcarea: tagul modulului imediat după monede-bot.js (înaintea Sugestiilor și a app.js); APP_SHELL îl ține după monede-bot.js; pas("trendPuternic") cere ruta, pas("directie") rămâne ultimul; SUG_SURSA.trp', () => {
  const H = citeste("public", "index.html"), mb = '<script src="/lib/monede-bot.js"></script>', tag = '<script src="/lib/trend-puternic.js"></script>', i = H.indexOf(tag);
  assert.ok(i > 0, "tagul lipsește"); assert.equal(H.split(tag).length, 2, "tagul nu e o singură dată"); assert.equal(i, H.indexOf(mb) + mb.length, "tagul nu e imediat după monede-bot.js");
  assert.ok(i < H.indexOf('<script src="/lib/sugestii-ecran.js') && i < H.indexOf('src="/app.js"'), "tagul vine după Sugestii sau după app.js");
  const m = citeste("public", "sw.js").match(/const APP_SHELL=(\[[^\]]*\]);/); assert.ok(m, "APP_SHELL");
  const sh = JSON.parse(m[1]), j = sh.indexOf("/lib/trend-puternic.js"); assert.ok(j > 0, "APP_SHELL fără modul"); assert.equal(sh[j - 1], "/lib/monede-bot.js"); assert.equal(sh.filter((x) => x === "/lib/trend-puternic.js").length, 1);
  const P = citeste("public", "lib", "sugestii-ecran.js"), pasi = [...P.matchAll(/pas\("([A-Za-z0-9]+)"/g)].map((x) => x[1]);
  assert.ok(P.includes('pas("trendPuternic", function () { return getJSON("/api/istoric-bot?action=trendPuternic").then(function (r) { return r && r.trendPuternic || null; }); })'), 'pas("trendPuternic")');
  assert.equal(pasi.filter((x) => x === "trendPuternic").length, 1); assert.equal(pasi[pasi.length - 1], "directie");
  assert.equal(ecran(true).SUG_SURSA.trp, "trendPuternic");
});

await test("B12 neatinse + telefon: ACTIUNI_PERMISE fără trendPuternic; corpul REAL de telefon (scripts/date/proba-telefon/trendPuternic.json) cu 1–20 de rânduri, toate bune pentru pagină; proba de telefon îl servește", () => {
  const app = cuTablou(citeste("public", "app.js"), RAD), a = app.indexOf("var ACTIUNI_PERMISE"), ap = a < 0 ? "" : app.slice(a, app.indexOf("\n", a));
  assert.ok(ap.length > 100, "ACTIUNI_PERMISE lipsește"); assert.ok(!ap.includes("trendPuternic"), "trendPuternic în ACTIUNI_PERMISE");
  const x = JSON.parse(citeste("scripts", "date", "proba-telefon", "trendPuternic.json")), k = x.raspuns && x.raspuns.trendPuternic;
  assert.ok(typeof x._nota === "string" && x._nota.length > 20, "_nota"); assert.ok(x._acum > 0, "_acum"); assert.ok(k && k.la > 0, "raspuns.trendPuternic.la");
  assert.deepEqual(Object.keys(k).sort(), ["bara", "la", "lista", "n", "urmarire"]);
  assert.ok(Array.isArray(k.lista) && k.lista.length >= 1 && k.lista.length <= 20, "rândurile: " + (k.lista && k.lista.length));
  assert.equal(ecran(true).sugTrpBune(k).length, k.lista.length, "pagina sare un rând al corpului real");
  assert.ok(citeste("scripts", "proba-ecran-telefon.mjs").includes('for (const f of ["caderi", "directie", "pareri", "probaA", "trendPuternic"])'), "proba-ecran-telefon.mjs nu servește trendPuternic");
});

/* B13 (garda demo-ului, perechea 4, 04.12.2026): fișa unui Short din listă (BTC) are „Detaliile indicatorilor”, comune tuturor fișelor de
   monede, iar poziția în banda Bollinger ieșea „-23%” cu cratimă (prețul sub banda de jos, cum stau tocmai Short-urile în trend puternic) */
await test("B13 indicatorii din fișă: poziția în banda Bollinger sub banda de jos se scrie cu minus adevărat („−23%”, nu „-23%”); între −0,5 și 0 rămâne „0%”, nu „−0%”; în bandă și peste ea neschimbat; culoarea neschimbată", () => {
  const IB = incarca(["indicatori-bot.js"], "IndicatoriBot"), c = (b) => IB.celule({ bbpos: b }).bb;
  assert.deepEqual([c(-23.2).t, c(-0.4).t, c(0).t, c(42).t, c(108.3).t], ["−23%", "0%", "0%", "42%", "108%"]);
  assert.deepEqual([c(-23.2).c, c(-0.4).c, c(42).c, c(108.3).c], ["tbWarn", "tbWarn", "bad", "tbWarn"]);
  assert.equal(abateri(c(-23.2).t + " · Bollinger").filter((a) => a.tip === "minus").length, 0, "garda convențiilor");
});

console.log("\nV · versiunea");
await test("V versiunea v100.403 (index ×4, sw, versiune.js, package + lanț imediat după v100.402, BUILD_INFO cu li403), colectorul v101.219", () => {
  const pk = JSON.parse(citeste("package.json")), bi = JSON.parse(citeste("BUILD_INFO.json"));
  assert.ok(+(/^100\.(\d+)\.0$/.exec(pk.version) || [])[1] >= 403, "package.json"); assert.ok(+(/^v100\.(\d+)$/.exec(bi.version) || [])[1] >= 403, "BUILD_INFO"); assert.ok(bi.li403 && bi.li403.length > 100, "li403");
  assert.ok((citeste("public", "index.html").match(/v100\.(\d+)/g) || []).filter((v) => +v.slice(5) >= 403).length >= 4, "index.html ×4");
  assert.ok(+(/crypto-radar-v100-(\d+)/.exec(citeste("public", "sw.js")) || [])[1] >= 403, "sw.js"); assert.ok(+(/"v100\.(\d+)"/.exec(citeste("functions", "_shared", "versiune.js")) || [])[1] >= 403, "versiune.js");
  assert.ok(pk.scripts.test.includes("npm run test:v100402 && npm run test:v100403 && "), "lanțul: test:v100403 imediat după test:v100402"); assert.equal(pk.scripts["test:v100403"], "node scripts/proba-v100403-trend-puternic.mjs");
  assert.ok(+(/const VERSIUNE_COLECTOR = "v101\.(\d+)"/.exec(citeste("scripts", "colector.mjs")) || [])[1] >= 219, "colectorul");
});

console.log(`\nproba v100.403 (trend puternic): ${teste - picate} / ${teste}`);
process.exit(picate ? 1 : 0);
