/* Proba v100.407 (05.12.2026, el: „fa idei”, ideea 3): ACORDUL SURSELOR PE TOATĂ BARA. acordSurse compara doar randamentul din close la t0 și t1;
   ICP 26.11 00:00 avea același close dar alt high și alt volum ⇒ nevăzut. Acum, pe cele două bare folosite (intrare și ieșire), dacă ambele surse
   dau o/h/l: o abatere relativă > 0,1% pe oricare dintre o/h/l/c sau > 1% pe volum (dacă ambele îl au) ⇒ notarea intră în „bareDiferite”
   (separat de „diferite”, care rămân dezacordurile de randament; rau rămâne doar pentru randament). Fără o/h/l într-una din surse ⇒ ca înainte.
   Calibrarea pe copia datelor LUI (data/copie-vps-0512): 658 de perechi simbol × zi 06:00Z, 1 singură cu bara diferită (MEME 26.11, ieșirea
   03.12 06:00 = bara neîncheiată cunoscută, close + volum); pe toate orele, exact cele 31 de bare stricate cunoscute, restul de 24.879 identice.
   Revizia 05.12: pe viu ideea nu avea efect (TL.bare dădea doar {t,c}) ⇒ TL.bare dă {t,o,h,l,c,v} (B7), registrul „toată lista” rămâne identic (B8),
   cap-coadă cu barele lui porn2 fără volum (B9).
     node scripts/proba-v100407-acord.mjs */
import "./lib/text-ro-global.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as AS from "./lib/acord-surse.mjs";
import * as RTL from "./lib/rang-toata-lista.mjs";
import * as TLD from "./lib/toata-lista-disc.mjs";

let teste = 0, picate = 0;
async function test(nume, f) { teste++; await Promise.resolve().then(f).then(() => console.log(`  ok   ${nume}`)).catch((e) => { picate++; console.log(`  PICA ${nume}\n       ${String(e && e.stack || e).split("\n").slice(0, 5).join(" | ")}`); }); }
console.log("\nV100.407 · acordul surselor pe toată bara (o/h/l/c și volumul) · proba\n");

const ZI = 86400000, ORA = 3600000, ZI0 = "2026-12-10", T0 = Date.parse(ZI0 + "T06:00:00Z"), T1 = T0 + 7 * ZI, GATA = T1 + ORA;
const fis = (notari, o = {}) => Object.assign({ zi: ZI0, la: T0 - 10 * 60000, sursa: "pionex", simboluri: [], notari }, o);
const lumea = (A, B, o = {}) => ({ bareA: (s) => A[s] || [], bareB: (s) => B[s] || [], acum: o.acum || GATA + ORA, porn2: o.porn2 === undefined ? null : o.porn2 });
/* bara întreagă: o/h/l/c/v; x = abaterile față de bara de bază */
const bara = (t, c, x = {}) => Object.assign({ t, o: c * 0.99, h: c * 1.02, l: c * 0.97, c, v: 1000 }, x);
const doua = (x0 = {}, x1 = {}) => [bara(T0, 100, x0), bara(T1, 110, x1)];
const N1 = (s = "A") => [{ simbol: s + "_USDT_PERP", dir: "long" }];

await test("🔑 B1 ICP: același close, alt high la intrare ⇒ randamentul e la fel, dar notarea intră în „bareDiferite” (cu textul ei înaintea listei)", () => {
  assert.deepEqual([AS.ACORD.tauBara, AS.ACORD.tauVolum], [0.001, 0.01]);
  const r = AS.acordSurse([fis(N1())], lumea({ A_USDT_PERP: doua() }, { A_USDT_PERP: doua({ h: 102 * 1.0011 }) }));
  assert.deepEqual([r.n, r.laFel, r.diferite, r.bareDiferite], [1, 1, 0, 1], JSON.stringify(r));
  assert.deepEqual(r.rau, [], "rau rămâne doar pentru randament");
  assert.deepEqual(r.bareRau, [{ zi: ZI0, s: "A_USDT_PERP", campuri: "intrare: h" }]);
  assert.equal(r.text, "Acordul surselor (zilele judecate în ultimele 10 zile): 1 din 1 notare cu același randament la 7 zile din pionex-1h și din barele lui porn2 (±0,1 pp) · 1 cu bara diferită (aceeași oră, alte valori)");
});
await test("🔑 B2 pragurile pe fiecare câmp: 0,09% pe o/h/l/c ⇒ la fel, 0,11% ⇒ diferită; volumul: 0,9% ⇒ la fel, 1,1% ⇒ diferită; la ieșire la fel ca la intrare", () => {
  const sub = { o: 99 * 1.0009, h: 102 * 0.9991, l: 97 * 1.0009, v: 1009 }, A = { A_USDT_PERP: doua() };
  assert.equal(AS.acordSurse([fis(N1())], lumea(A, { A_USDT_PERP: doua(sub, {}) })).bareDiferite, 0, "sub prag");
  for (const [k, v] of [["o", 99 * 1.0011], ["h", 102 * 0.9989], ["l", 97 * 1.0011], ["v", 1011]]) {
    assert.equal(AS.acordSurse([fis(N1())], lumea(A, { A_USDT_PERP: doua({ [k]: v }) })).bareDiferite, 1, "intrare " + k);
    assert.equal(AS.acordSurse([fis(N1())], lumea(A, { A_USDT_PERP: doua({}, { [k]: v * 110 / 100 }) })).bareDiferite, 1, "ieșire " + k);
  }
  const r = AS.acordSurse([fis(N1())], lumea(A, { A_USDT_PERP: doua({ v: 1011 }, { h: 112.2 * 1.002, l: 106.7 * 0.99 }) }));
  assert.deepEqual(r.bareRau, [{ zi: ZI0, s: "A_USDT_PERP", campuri: "intrare: v · ieșire: h, l" }]);
  const s = AS.acordSurse([fis(N1())], lumea({ A_USDT_PERP: doua({ v: 1011 }) }, A)); assert.equal(s.bareDiferite, 1, "simetric");
});
await test("🔑 B3 lipsa câmpurilor: o sursă cu {t,c} (ca TL.bare de dinainte) ⇒ se compară doar randamentul, ca înainte; fără v într-una ⇒ volumul nu se compară; scara diferită cu {t,c} rămâne „la fel”", () => {
  const scurte = { A_USDT_PERP: [{ t: T0, c: 100 }, { t: T1, c: 110 }] };
  const r = AS.acordSurse([fis(N1())], lumea(scurte, { A_USDT_PERP: doua({ h: 200 }, { v: 9 }) }));
  assert.deepEqual([r.n, r.laFel, r.bareDiferite], [1, 1, 0], JSON.stringify(r));
  const faraV = { A_USDT_PERP: doua().map((x) => { const y = Object.assign({}, x); delete y.v; return y; }) };
  assert.equal(AS.acordSurse([fis(N1())], lumea(faraV, { A_USDT_PERP: doua({ v: 5000 }) })).bareDiferite, 0, "volumul doar dacă ambele îl au");
  assert.equal(AS.acordSurse([fis(N1())], lumea(faraV, { A_USDT_PERP: doua({ h: 300 }) })).bareDiferite, 1, "o/h/l/c se compară și fără v");
  const scara = AS.acordSurse([fis(N1())], lumea(scurte, { A_USDT_PERP: [{ t: T0, c: 50 }, { t: T1, c: 55 }] }));
  assert.deepEqual([scara.laFel, scara.bareDiferite], [1, 0], "close-ul singur nu se compară bară cu bară (ca înainte, doar randamentul)");
  const nan = AS.acordSurse([fis(N1())], lumea({ A_USDT_PERP: doua({ h: NaN }) }, { A_USDT_PERP: doua({ h: 300 }) }));
  assert.equal(nan.bareDiferite, 0, "o/h/l necitibile într-o sursă ⇒ doar randamentul");
  const zero = AS.acordSurse([fis(N1())], lumea({ A_USDT_PERP: doua({ v: 0 }) }, { A_USDT_PERP: doua({ v: 0 }) }));
  assert.equal(zero.bareDiferite, 0, "volum 0 în ambele = la fel");
});
await test("🔑 B4 MEME (bara neîncheiată): close și volum diferite ⇒ numărată și în „diferite” (randament, cu monedele în listă), și în „bareDiferite”; textul bărilor stă înaintea listei", () => {
  const r = AS.acordSurse([fis(N1("MEME"))], lumea({ MEME_USDT_PERP: doua() }, { MEME_USDT_PERP: doua({}, { c: 112, v: 400 }) }));
  assert.deepEqual([r.n, r.laFel, r.diferite, r.bareDiferite], [1, 0, 1, 1], JSON.stringify(r));
  assert.equal(r.rau.length, 1);
  assert.match(r.text, / \(±0,1 pp\) · 1 cu bara diferită \(aceeași oră, alte valori\) · 1 diferă: MEME 10\.12 \(\+10,0% față de \+12,0%\)$/, r.text);
});
await test("🔑 B5 numărătorile laolaltă și textul încape în 400 de semne; bareRau cel mult 10; fără bare / altă bară nu intră în „bareDiferite”", () => {
  const N = Array.from({ length: 14 }, (_, i) => ({ simbol: "ABCDEFGHIJKLMNOPQR" + String(i).padStart(2, "0") + "_USDT_PERP", dir: "long" })), A = {}, B = {};
  N.forEach((x, i) => { A[x.simbol] = doua(); B[x.simbol] = i < 12 ? doua({}, { c: 110 * (1.02 + i / 100), h: 300 }) : doua(); });
  A.FARA_USDT_PERP = doua(); B.ALTA_USDT_PERP = [bara(T0 + ORA, 100, { h: 300 }), bara(T1, 110)]; A.ALTA_USDT_PERP = doua();
  const r = AS.acordSurse([fis(N.concat(N1("FARA"), N1("ALTA")))], lumea(A, B, { porn2: new Set([ZI0 + "|FARA_USDT_PERP"]) }));
  assert.deepEqual([r.n, r.diferite, r.bareDiferite, r.faraBare, r.altaBara, r.doarCos], [14, 12, 12, 1, 1, 15], JSON.stringify(Object.assign({}, r, { text: "" })));
  assert.equal(r.bareRau.length, 10);
  assert.ok(r.text.length <= AS.ACORD.textMax, r.text.length + ": " + r.text);
  assert.match(r.text, / · 12 cu bara diferită \(aceeași oră, alte valori\) · 12 diferă: /, r.text);
});
await test("🔑 B6 barele primite nu se schimbă (înghețate); fără nimic de comparat ⇒ bareDiferite 0 și textul de început neschimbat", () => {
  const A = { A_USDT_PERP: Object.freeze(doua().map(Object.freeze)) }, B = { A_USDT_PERP: Object.freeze(doua({ h: 300 }).map(Object.freeze)) };
  assert.equal(AS.acordSurse([fis(N1())], lumea(A, B)).bareDiferite, 1);
  const g = AS.acordSurse([], lumea({}, {})); assert.deepEqual([g.bareDiferite, g.bareRau], [0, []]);
  assert.equal(g.text, "Acordul surselor: încă nicio notare de comparat - prima la 7 zile după notare (pionex-1h față de barele lui porn2, ±0,1 pp)");
});

/* ── TL.bare pe toată bara (revizia 05.12: ideea 3 nu avea efect pe viu, TL.bare dădea doar {t,c}) ──
   Un folder data/pionex-1h de probă (în os.tmpdir(): TEMP), scris în forma de pe disc a LUI ({ la, inchise: [{ time, open, close, high, low, volume }] },
   valorile ca text), citit de depoziteToataLista exact ca în colector.mjs (citesteBare = JSON-ul fișierului sau null). */
const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REAL_1H = path.join(RAD, "data", "copie-vps-0512", "pionex-1h");   /* copia datelor LUI: doar citită (copiată în folderul de probă) */
const sir = (x) => (typeof x === "number" ? String(Math.round(x * 1e8) / 1e8) : x);
const kl = (b) => { const k = { time: b.t }; for (const [n, m] of [["o", "open"], ["c", "close"], ["h", "high"], ["l", "low"], ["v", "volume"]]) if (n in b) k[m] = sir(b[n]); return k; };
function folder1h(peSimbol, copiate) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "proba-v100407-1h-")), p1h = path.join(dir, "pionex-1h"); fs.mkdirSync(p1h);
  for (const [s, bare] of Object.entries(peSimbol || {})) fs.writeFileSync(path.join(p1h, s + ".json"), JSON.stringify({ la: 0, inchise: bare.map(kl) }));
  for (const f of copiate || []) fs.copyFileSync(path.join(REAL_1H, f), path.join(p1h, f));
  return { dir, p1h };
}
function tlPe(p1h, dir, acum) {
  const cuBak = (f, imp) => { for (const x of [f, f + ".bak"]) { try { return JSON.parse(fs.readFileSync(x, "utf8")); } catch {} } return imp; };
  return TLD.depoziteToataLista({ dir: path.join(dir, "toata-lista"), fs, path, scrieAtomic: (f, o) => fs.writeFileSync(f, JSON.stringify(o)), copieBak: () => {}, citesteCuBak: cuBak,
    ceas: () => acum, klines: async () => [], lacat: { ia: () => true, lasa: () => {} }, simboluri: async () => [], GC: {}, G: {}, EXCLUSE: new Set(), jurnal: () => {},
    citesteBare: (s) => { try { return JSON.parse(fs.readFileSync(path.join(p1h, String(s).replace(/[^A-Z0-9_]/gi, "") + ".json"), "utf8")); } catch { return null; } } });
}
/* TL.bare de dinainte (v100.405), copiat întocmai: doar {t,c} - martorul pentru „rangul și judecata nu se schimbă” */
function bareVechi(p1h, acum) {
  return (s) => { let v = []; try { const d = JSON.parse(fs.readFileSync(path.join(p1h, String(s).replace(/[^A-Z0-9_]/gi, "") + ".json"), "utf8"));
    v = (d && Array.isArray(d.inchise) ? d.inchise : []).map((k) => ({ t: Number(k && k.time), c: Number(k && k.close) }))
      .filter((b) => Number.isFinite(b.t) && b.t > 0 && b.c > 0 && b.t + 3600000 <= acum).sort((a, b) => a.t - b.t); } catch { v = []; } return v; };
}

await test("🔑 B7 TL.bare dă {t,o,h,l,c,v} (numere) din fișierele pionex-1h; câmp lipsă / gol / necitibil ⇒ lipsește din bară (acordul îl sare); filtrul pe c și t rămâne cel vechi", () => {
  const { dir, p1h } = folder1h({ A_USDT_PERP: doua(), F_USDT_PERP: [{ t: T0, c: 100 }, { t: T1, c: 110, o: "", h: "x", v: null }] });
  try {
    const TL = tlPe(p1h, dir, GATA + ORA);
    assert.deepEqual(TL.bare("A_USDT_PERP"), doua(), "bara întreagă, ca numere");
    assert.deepEqual(TL.bare("F_USDT_PERP"), [{ t: T0, c: 100 }, { t: T1, c: 110 }], "fără o/h/l/v citibile pe disc ⇒ doar {t,c}");
    assert.deepEqual(TL.bare("Z_USDT_PERP"), [], "fără fișier");
    const r = AS.acordSurse([fis(N1("F"))], { bareA: TL.bare, bareB: () => doua({ h: 300 }), acum: GATA + ORA });
    assert.deepEqual([r.n, r.bareDiferite], [1, 0], "o sursă fără o/h/l ⇒ doar randamentul, ca înainte");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

await test("🔑 B8 registrul „toată lista” nu se schimbă: urmarireRang, laJudecata, deCerut și deCerutIntrare IDENTICE (deepEqual) cu TL.bare nou față de TL.bare vechi ({t,c}) - pe date de probă și pe copia datelor LUI", () => {
  /* date de probă: 60 de monede, bare orare cu valori text, o bară cu close 0, una neîncheiată, una fără volum, ordine amestecată */
  const per = {};
  for (let i = 0; i < 60; i++) {
    const l = []; for (let t = T0 - 2 * ORA; t <= T1 + 3 * ORA; t += ORA) l.push({ t, o: 10 + i, h: 11 + i + (t % 7), l: 9 + i, c: 10 + i + Math.sin(t / ORA + i) * (1 + i / 10), v: 1000 + i });
    if (i === 3) l[2].c = 0; if (i === 4) delete l[5].v; if (i === 5) l.reverse(); if (i === 6) l.splice(1, 5);   /* C06 fără bara de intrare (nici în 2 h) */
    if (i === 7) l.length = 100;   /* C07 fără bara de ieșire */
    per["C" + String(i).padStart(2, "0") + "_USDT_PERP"] = l;
  }
  const cos = Object.keys(per), not = cos.slice(0, 12).map((s, i) => ({ simbol: s, dir: i % 3 ? "long" : "short" }));
  const fisiere = [fis(not, { simboluri: cos }), fis(not.slice(0, 4), { zi: "2026-12-11", simboluri: cos }), fis(not, { zi: "2026-12-09", simboluri: cos, la: T0 })];
  const cazuri = [[fisiere, per, null, [GATA + ORA, GATA + 80 * ORA, T0 + 3 * ORA]]];
  /* copia datelor LUI (data/copie-vps-0512/pionex-1h, 219 perechi): coșul = toate, 3 zile (judecată după termen, judecată înainte de termen, în așteptare) */
  const reale = fs.existsSync(REAL_1H) ? fs.readdirSync(REAL_1H).filter((f) => /^[A-Z0-9]{1,20}_USDT_PERP\.json$/.test(f)).sort() : [];
  if (reale.length) {
    const cosR = reale.map((f) => f.replace(/\.json$/, "")), z = (zi) => { const t = Date.parse(zi + "T06:00:00Z"); return { zi, la: t - 600000, sursa: "pionex", simboluri: cosR, notari: cosR.filter((_, i) => i % 9 === 0).map((s, i) => ({ simbol: s, dir: i % 2 ? "short" : "long" })) }; };
    cazuri.push([["2026-11-20", "2026-11-25", "2026-11-28"].map(z), null, reale, [Date.parse("2026-12-05T00:00:00Z")]]);
  }
  let judecateReale = 0;
  for (const [fs0, per0, copiate, ore] of cazuri) {
    const { dir, p1h } = folder1h(per0, copiate);
    try {
      for (const acum of ore) for (const cerut of [() => 0, () => acum]) {
        const TL = tlPe(p1h, dir, acum), V = bareVechi(p1h, acum);
        for (const f of fs0) for (const s of f.simboluri) assert.deepEqual(TL.bare(s).map((b) => ({ t: b.t, c: b.c })), V(s), s + ": t și c ca înainte");
        const ruleaza = (bare) => { const ing = []; const u = RTL.urmarireRang(fs0, { bare, cerut, acum, laJudecata: (zi, x) => ing.push([zi, x]) });
          return { u, ing, dc: RTL.deCerut(fs0, { bare, cerut, acum }), dci: RTL.deCerutIntrare(fs0, { bare, acum }) }; };
        const nou = ruleaza(TL.bare), vechi = ruleaza(V);
        assert.deepEqual(nou, vechi, "registrul diferă la acum = " + new Date(acum).toISOString());
        if (copiate && cerut() === acum) judecateReale = nou.u.judecate;
      }
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
  console.log("       (date de probă" + (reale.length ? " + copia LUI: " + reale.length + " perechi, " + judecateReale + " notări judecate" : "; copia LUI lipsește") + ")");
});

await test("🔑 B9 cap-coadă: TL.bare REAL (folder pionex-1h de probă) față de barele lui porn2 {t,o,h,l,c} fără v: același close, alt high la intrare ⇒ bareDiferite = 1; aceleași o/h/l/c ⇒ 0 (volumul nu se compară, B n-are)", () => {
  const { dir, p1h } = folder1h({ A_USDT_PERP: doua(), B_USDT_PERP: doua({ v: 5 }, { v: 99999 }) });
  try {
    const TL = tlPe(p1h, dir, GATA + ORA), faraV = (x) => ({ t: x.t, o: x.o, h: x.h, l: x.l, c: x.c });
    const B = { A_USDT_PERP: doua({ h: 102 * 1.005 }).map(faraV), B_USDT_PERP: doua().map(faraV) };
    const r = AS.acordSurse([fis(N1("A"))], { bareA: TL.bare, bareB: (s) => B[s] || [], acum: GATA + ORA });
    assert.deepEqual([r.n, r.laFel, r.diferite, r.bareDiferite], [1, 1, 0, 1], JSON.stringify(r));
    assert.deepEqual(r.bareRau, [{ zi: ZI0, s: "A_USDT_PERP", campuri: "intrare: h" }]);
    assert.match(r.text, / · 1 cu bara diferită \(aceeași oră, alte valori\)$/);
    const q = AS.acordSurse([fis(N1("B"))], { bareA: TL.bare, bareB: (s) => B[s] || [], acum: GATA + ORA });
    assert.deepEqual([q.n, q.laFel, q.bareDiferite], [1, 1, 0], "volumul diferit în TL, dar B fără volum ⇒ nu se compară");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

/* revizia 2 (05.12): „bareDiferite” trebuie să ajungă și unde se uită el - jurnalul colectorului și ruta (nu doar textul fișei) */
const citesteR = (...p) => fs.readFileSync(path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), ...p), "utf8").replace(/\r\n/g, "\n");
const TS = await import(new URL("./lib/tura-sugestii.mjs", import.meta.url).href);
function tura(T, bare1h) {
  const trimise = [], jur = [], reg = {};
  const tickers = Array.from({ length: 60 }, (_, i) => ({ symbol: "C" + String(i).padStart(2, "0") + "_USDT_PERP", close: "100", amount: String(1e6 * (100 - i)) }));
  const ist = [{ lista: "porn", reg: 2, zi: ZI0, simbol: "A_USDT_PERP", dir: "long" }];
  const d = { acum: GATA + ORA, zi: "2026-12-17", ora: 8, stare: {}, scrieStare: () => {},
    Reveniri: { REGULI: { moneda: {} }, puncte: () => ({}), dovada: () => null, dovadaBoti: () => ({ revenire: null, short: null }), urmarire: () => ({ n: 0 }) },
    Idei: { reveniriBoti: () => [], shortBoti: () => [], ideiBoti: () => [] },
    G: { agrega: () => [] }, simboluriDepozit: () => [], bare1h, boti: async () => [],
    cere: async (u) => (/sugestii/.test(u) ? { istoric: ist } : /clasament/.test(u) ? { clasament: { monede: [] } } : { data: { tickers } }),
    trimite: async (u, c) => { trimise.push([u, c]); return { ok: true }; }, jurnal: (...a) => jur.push(a.join(" ")),
    registru: { citeste: (k) => reg[k] || null, scrie: (k, r) => { reg[k] = r; } }, toataLista: T };
  return { d, trimise, jur };
}
const TLf = (bare) => ({ zile: () => [fis(N1("A"))], bare, cerut: () => 0, cereBare: async () => ({}), citeste: () => true, scrie: () => false, judecate: () => ({}), ingheata: () => true, ceas: () => GATA + ORA, simboluri: async () => [] });
await test("🔑 B10 tura: aceeași închidere, alt maxim la intrare ⇒ rând în jurnal „toată lista: ORELE DIFERĂ la 1 notare - A 10.12 (intrare: h)”; orele la fel ⇒ niciun rând", async () => {
  assert.equal(typeof AS.listaBare, "function", "lipsește AS.listaBare");
  const A = { A_USDT_PERP: doua() }, faraV = (x) => ({ t: x.t, o: x.o, h: x.h, l: x.l, c: x.c });
  const w = tura(TLf((s) => A[s] || []), (s) => (s === "A_USDT_PERP" ? doua({ h: 102 * 1.005 }).map(faraV) : []));
  await TS.turaSugestii(w.d);
  const ac = w.trimise[0][1].urmarire.pornTot.acord; assert.deepEqual([ac.n, ac.diferite, ac.bareDiferite], [1, 0, 1], JSON.stringify(ac));
  assert.ok(w.jur.some((x) => x === "toată lista: ORELE DIFERĂ la 1 notare - A 10.12 (intrare: h) (pionex-1h față de barele lui porn2, același randament)"), w.jur.join(" | "));
  const ok = tura(TLf((s) => A[s] || []), (s) => (A[s] || []).map(faraV)); await TS.turaSugestii(ok.d);
  assert.ok(!ok.jur.some((x) => /ORELE DIFERĂ|SURSELE DIFERĂ/.test(x)), ok.jur.join(" | "));
  /* listaBare: cel mult 3, apoi „și încă N” */
  const l = Array.from({ length: 5 }, (_, i) => ({ zi: ZI0, s: "M" + i + "_USDT_PERP", campuri: "ieșire: c, v" }));
  assert.equal(AS.listaBare(l), "M0 10.12 (ieșire: c, v), M1 10.12 (ieșire: c, v), M2 10.12 (ieșire: c, v) și încă 2");
});
await test("🔑 B11 ruta: bareDiferite trece ca număr, bareRau curățat (cel mult 10, zi / simbol valide, câmpurile doar text scurt); fără ele ⇒ cheile vechi neschimbate", () => {
  const src = citesteR("functions", "api", "istoric-bot.js"), m = src.match(/const acT=x=>[^\n]*;/); assert.ok(m, "acT");
  const nr = (v) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : null);
  const acT = new Function("nr", m[0] + " return acT;")(nr);
  const r = acT({ n: 3, laFel: 3, diferite: 0, bareDiferite: "2", text: "x", rau: [], bareRau: [{ zi: ZI0, s: "A_USDT_PERP", campuri: "intrare: h" }, { zi: "rau", s: "A_USDT_PERP", campuri: "c" }, { zi: ZI0, s: "<b>", campuri: "c" }, { zi: ZI0, s: "B_USDT_PERP", campuri: "<script>" + "x".repeat(200) }].concat(Array.from({ length: 12 }, () => ({ zi: ZI0, s: "C_USDT_PERP", campuri: "c" }))) });
  assert.equal(r.bareDiferite, 2);
  assert.equal(r.bareRau.length, 10); assert.deepEqual(r.bareRau[0], { zi: ZI0, s: "A_USDT_PERP", campuri: "intrare: h" });
  assert.ok(r.bareRau.every((x) => x.zi === ZI0 && /^[A-Z0-9]{1,20}_USDT_PERP$/.test(x.s) && typeof x.campuri === "string" && x.campuri.length <= 60), JSON.stringify(r.bareRau));
  assert.ok(!r.bareRau.some((x) => /</.test(x.campuri)), "câmpurile fără < >");
  /* cel mai lung text real (ambele capete, toate 5 câmpurile, 46 de semne) trece ÎNTREG, nu tăiat la „ieșire: o, h, l” */
  const lung = "intrare: o, h, l, c, v · ieșire: o, h, l, c, v";
  assert.equal(acT({ n: 1, laFel: 1, diferite: 0, text: "t", rau: [], bareDiferite: 1, bareRau: [{ zi: ZI0, s: "A_USDT_PERP", campuri: lung }] }).bareRau[0].campuri, lung);
  const v = acT({ n: 1, laFel: 1, diferite: 0, text: "t", rau: [] });
  assert.deepEqual(Object.keys(v).sort(), ["altaBara", "diferite", "doarCos", "faraBare", "laFel", "n", "rau", "text", "zile"], "acordul vechi (fără bareDiferite) ⇒ aceleași chei ca în v100.406");
});

console.log(`\n${teste - picate}/${teste} trec` + (picate ? ` · ${picate} PICĂ` : ""));
process.exit(picate ? 1 : 0);
