/* Proba v100.407 / colector v101.223 (05.12.2026, el: „fa idei”): boții de SEMNAL în tura profilului. Arhiva boților închiși dă boții de semnal
   (Pionex „smart_copy”) cu base „-” (Pionex nu le dă moneda) ⇒ simboluriProfil îi sărea și monedele lor nu mai intrau în tura profilului.
   Cât rulează, colectorul le știe moneda ⇒ o ține pe disc (data/semnal-monede.json: id → monedă) și o folosește pentru boții închiși.
     node scripts/proba-v100407-semnal.mjs */
import "./lib/text-ro-global.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import * as SM from "./lib/semnal-monede.mjs";

const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const citeste = (...p) => fs.readFileSync(path.join(RAD, ...p), "utf8").replace(/\r\n/g, "\n");
let teste = 0, picate = 0;
async function test(nume, f) { teste++; await Promise.resolve().then(f).then(() => console.log(`  ok   ${nume}`)).catch((e) => { picate++; console.log(`  PICA ${nume}\n       ${String(e && e.stack || e).split("\n").slice(0, 5).join(" | ")}`); }); }
console.log("\nV100.407 · boții de semnal în tura profilului (harta id → monedă) · proba\n");

const ACUM = Date.parse("2026-12-05T10:00:00Z");
/* botul de semnal pornit, cum îl dă /api/bot-orders (normalizeazaSemnal): tip „semnal”, baza din portofoliu („BTC.PERP”) */
const semnal = (id, baza, o = {}) => Object.assign({ id: String(id), tip: "semnal", baza, quote: "USDT", ruleaza: true, activ: false, brut: { buOrderType: "smart_copy" } }, o);
/* botul grid pornit */
const grid = (id, baza) => ({ id: String(id), baza, quote: "USDT", activ: true, ruleaza: true, brut: { buOrderType: "futures_grid" } });
/* botul închis din arhivă (brut Pionex) */
const inchisSemnal = (id, base = "-") => ({ strategyId: String(id), buOrderType: "smart_copy", base, quote: "USDT", closeTime: ACUM - 86400000, buOrderData: { quoteTotalInvestment: "50", profit: "1.2" } });
const inchisGrid = (id, base) => ({ strategyId: String(id), buOrderType: "futures_grid", base, quote: "USDT", closeTime: ACUM - 86400000, buOrderData: {} });

await test("🔑 S1 harta se actualizează DOAR din boții de semnal porniți, cu monedă validă; perechea deja știută nu mai e „nouă”", () => {
  const boti = [semnal("101", "BTC.PERP"), semnal("102", "eth.perp"), semnal("103", null), semnal("104", "-"), semnal("105", ""), grid("201", "SOL.PERP"),
    semnal("106", "X/Y"), { id: "107", buOrderType: "smart_copy", base: "-", buOrderData: { portfolio: [{ tradeBase: "DOGE.PERP" }] } }, null, semnal("", "ADA.PERP")];
  const r = SM.actualizeazaHarta(new Map(), boti, ACUM);
  assert.deepEqual([...r.harta], [["101", "BTC"], ["102", "ETH"], ["107", "DOGE"]], JSON.stringify([...r.harta]));
  assert.equal(r.noi, 3);
  const r2 = SM.actualizeazaHarta(r.harta, [semnal("101", "BTC.PERP"), grid("201", "SOL.PERP")], ACUM + 60000);
  assert.equal(r2.noi, 0, "aceeași pereche ⇒ nimic nou ⇒ fișierul nu se rescrie");
  assert.deepEqual([...r2.harta], [...r.harta]);
  const r3 = SM.actualizeazaHarta(r.harta, [semnal("108", "XRP.PERP")], ACUM);
  assert.equal(r3.noi, 1); assert.equal(r3.harta.get("108"), "XRP");
  assert.equal(r.harta.size, 3, "harta primită nu se schimbă pe loc (alta nouă)");
});

await test("🔑 S2 plafonul: cel mult ultimele 500 de perechi (cele mai vechi ies)", () => {
  let h = new Map();
  for (let i = 0; i < 510; i++) h = SM.actualizeazaHarta(h, [semnal(String(1000 + i), "BTC.PERP")], ACUM + i).harta;
  assert.equal(h.size, SM.PLAFON); assert.equal(SM.PLAFON, 500);
  assert.ok(!h.has("1000") && !h.has("1009") && h.has("1010") && h.has("1509"));
});

await test("🔑 S3 botul ÎNCHIS: base „-” cu id în hartă ⇒ moneda din hartă; fără id ⇒ sărit (null) ca azi; gridul cu base normal ⇒ neschimbat", () => {
  const h = new Map([["301", "BTC"], ["401", "PEPE"]]);
  assert.equal(SM.monedaBotInchis(inchisSemnal("301"), h), "BTC");
  assert.equal(SM.monedaBotInchis(inchisSemnal("301", ""), h), "BTC", "base gol = la fel ca „-”");
  assert.equal(SM.monedaBotInchis(Object.assign(inchisSemnal("x"), { strategyId: undefined, buOrderId: "301" }), h), "BTC", "id-ul și din buOrderId");
  assert.equal(SM.monedaBotInchis(inchisSemnal("302"), h), null);
  assert.equal(SM.monedaBotInchis(inchisGrid("401", "SOL.PERP"), h), "SOL", "baza botului bate harta");
  assert.equal(SM.monedaBotInchis(inchisGrid("402", "ETH.PERP"), new Map()), "ETH");
  assert.equal(SM.monedaBotInchis(inchisGrid("403", "-"), new Map()), null);
  assert.equal(SM.monedaBotInchis(null, h), null);
  assert.equal(SM.monedaBotInchis(inchisSemnal("301"), null), null, "fără hartă ⇒ ca azi");
});

await test("🔑 S4 fișierul stricat / lipsă ⇒ hartă goală, fără excepție; perechile proaste din fișier sunt lăsate afară", () => {
  for (const t of [null, undefined, "", "{oops", "[]", "null", "42", JSON.stringify({ perechi: "nu" }), JSON.stringify({ v: 1 })]) {
    const h = SM.citesteHarta(t); assert.ok(h instanceof Map && h.size === 0, String(t));
  }
  const h = SM.citesteHarta(JSON.stringify({ v: 1, perechi: [{ id: "1", m: "BTC", la: 1 }, { id: "2", m: "-" }, { id: "", m: "ETH" }, null, { id: "3", m: "eth" }, "x"] }));
  assert.deepEqual([...h], [["1", "BTC"], ["3", "ETH"]]);
  const lipsa = path.join(os.tmpdir(), "nu-exista-semnal-monede-" + process.pid + ".json");
  const h2 = SM.citesteFisier(fs, lipsa); assert.ok(h2 instanceof Map && h2.size === 0);
  /* drumul dus-întors: ce se scrie se citește la fel, cu ordinea păstrată */
  const r = SM.actualizeazaHarta(new Map(), [semnal("9", "BTC.PERP"), semnal("8", "SUI.PERP")], ACUM);
  const disc = SM.pentruDisc(r.harta, ACUM);
  assert.deepEqual([...SM.citesteHarta(JSON.stringify(disc))], [["9", "BTC"], ["8", "SUI"]]);
  assert.deepEqual([disc.v, disc.la, disc.perechi[0]], [1, ACUM, { id: "9", m: "BTC" }]);
});

await test("🔑 S5 simboluriProfil din colector (rulat în vm): botul de semnal închis cu base „-” intră cu moneda din hartă; fără pereche ⇒ sărit, fără „-_USDT_PERP”", async () => {
  const sursa = citeste("scripts", "colector.mjs");
  const m = sursa.match(/\nasync function simboluriProfil\(\) \{[\s\S]*?\n\}\n/);
  assert.ok(m, "simboluriProfil lipsește din colector");
  const inchisi = [inchisSemnal("501"), inchisSemnal("502"), inchisGrid("601", "SOL.PERP"), Object.assign(inchisGrid("602", "OLD.PERP"), { closeTime: ACUM - 90 * 86400000 })];
  const ctx = {
    Date: { now: () => ACUM }, Map, Number, String,
    SIMBOL_PERP_BUN: /^[A-Z0-9]{1,24}_USDT_PERP$/,
    cereBotiPorniti: async () => ({ bots: [grid("701", "ADA.PERP")] }),
    botiInchisiToti: async () => inchisi,
    simbolPerp: async (mo) => String(mo || "").toUpperCase() + "_USDT_PERP",
    TabloBot: { simboluri: (b) => ({ pionex: String(b).replace(/\.PERP$/, "") + "_USDT_PERP" }) },
    JurnalTrade: { moneda: (b) => String(b || "").toUpperCase().replace(/\.PERP$/, "") },
    SM, semnalMonede: () => new Map([["501", "BTC"]]),
  };
  vm.createContext(ctx);
  vm.runInContext(m[0] + "\nthis.f = simboluriProfil;", ctx);
  const r = JSON.parse(JSON.stringify(await ctx.f()));   /* tabloul vine din alt tărâm (vm): prototipul diferă la deepEqual strict */
  assert.deepEqual(r.map((x) => x.simbol + "=" + x.moneda), ["ADA_USDT_PERP=ADA", "BTC_USDT_PERP=BTC", "SOL_USDT_PERP=SOL"], JSON.stringify(r));
});

await test("🔑 S6 colectorul ține harta: citită leneș (fără TDZ), actualizată în turaSemnale din boții porniți, scrisă cu scrieAtomic doar la perechi noi", () => {
  const s = citeste("scripts", "colector.mjs");
  assert.match(s, /import \* as SM from "\.\/lib\/semnal-monede\.mjs";/);
  assert.match(s, /var SEMNAL_MONEDE_FIS = path\.join\(DATA, "semnal-monede\.json"\)/);
  assert.match(s, /function semnalMonede\(\) \{/);
  const t = s.slice(s.indexOf("async function turaSemnale("), s.indexOf("async function tura()"));
  assert.match(t, /notezMonedeSemnal\(boti, acum\)/, "turaSemnale nu ține harta");
  const n = s.slice(s.indexOf("function notezMonedeSemnal("), s.indexOf("function notezMonedeSemnal(") + 900);
  assert.match(n, /SM\.actualizeazaHarta\(semnalMonede\(\), boti, acum\)/);
  assert.match(n, /if \(!r\.noi\) return;/); assert.match(n, /scrieAtomic\(SEMNAL_MONEDE_FIS, SM\.pentruDisc\(/);
  /* unealta din jurnal poate scrie fișierul cât colectorul merge (harta lui e deja în memorie) ⇒ la scriere, perechile de pe disc se păstrează */
  assert.match(n, /SM\.imbinaFaraSuprascriere\(r\.harta, \[\.\.\.SM\.citesteFisier\(fs, SEMNAL_MONEDE_FIS\)\]/, "scrierea colectorului ar șterge perechile puse de unealtă");
});

/* unealta O dată: reface harta din jurnale */
const SCR = process.env.PROBA_SCRATCH || fs.mkdtempSync(path.join(os.tmpdir(), "proba-v100407-"));
await test("🔑 S7 perechile din liniile „semnal: urmăresc <id> <MONEDA> semnal …” (și fără diacritice); moneda „—” sau rândurile străine ⇒ afară", () => {
  const text = [
    "2026-11-23T10:00:00.000Z semnal: urmăresc 111 BTC semnal 1× · fără poziție",
    "2026-11-23T10:01:00.000Z semnal: urmaresc 112 ETH semnal 3x",
    "2026-11-23T10:02:00.000Z semnal: urmăresc 113 — semnal",
    "2026-11-23T10:03:00.000Z semnal: paza 111 BTC semnal",
    "gunoi fără dată semnal: urmăresc 114 SUI semnal 2×",
    "",
  ].join("\r\n");
  const p = SM.perechiDinJurnal(text);
  assert.deepEqual(p.map((x) => [x.id, x.m]), [["111", "BTC"], ["112", "ETH"], ["114", "SUI"]]);
  /* îmbinarea: perechea știută nu se suprascrie; cele din jurnal (mai vechi) stau înaintea celor vii, ca plafonul să taie întâi din ele */
  const vii = new Map(); for (let i = 0; i < 498; i++) vii.set("v" + i, "BTC");
  vii.set("111", "XRP");
  const r = SM.imbinaFaraSuprascriere(vii, p);
  /* revizia v100.407: „noi” = perechile din jurnal RĂMASE în hartă după plafon (112 a fost tăiată ⇒ 1, nu 2) */
  assert.equal(r.noi, 1); assert.equal(r.harta.size, 500); assert.equal(r.harta.get("111"), "XRP");
  assert.ok(!r.harta.has("112") && r.harta.has("114") && r.harta.has("v0"), "plafonul taie întâi perechile din jurnal");
});

await test("🔑 S8 unealta semnal-monede-din-jurnal.mjs: reface harta din jurnalele date, NU suprascrie perechile existente, scrie atomic", () => {
  const harta = path.join(SCR, "semnal-monede.json"), j1 = path.join(SCR, "colector.log.1"), j2 = path.join(SCR, "colector.log");
  fs.writeFileSync(harta, JSON.stringify({ v: 1, perechi: [{ id: "111", m: "XRP", la: 5 }] }));
  fs.writeFileSync(j1, "2026-11-23T10:00:00.000Z semnal: urmăresc 111 BTC semnal 1×\n2026-11-23T10:01:00.000Z semnal: urmăresc 112 ETH semnal 3×\n");
  fs.writeFileSync(j2, "2026-11-24T10:00:00.000Z semnal: urmăresc 113 SOL semnal 1×\n2026-11-24T10:00:00.000Z altceva\n");
  const r = spawnSync(process.execPath, [path.join(RAD, "scripts", "semnal-monede-din-jurnal.mjs"), "--harta", harta, j1, j2, path.join(SCR, "lipsa.log")], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const h = SM.citesteFisier(fs, harta);
  assert.deepEqual([...h], [["112", "ETH"], ["113", "SOL"], ["111", "XRP"]], JSON.stringify([...h]));
  assert.match(r.stdout, /2 perechi noi/); assert.match(r.stdout, /lipsa\.log/);
  assert.ok(!fs.existsSync(harta + ".tmp"));
  /* a doua rulare: nimic nou, fișierul neatins */
  const inainte = fs.readFileSync(harta, "utf8");
  const r2 = spawnSync(process.execPath, [path.join(RAD, "scripts", "semnal-monede-din-jurnal.mjs"), "--harta", harta, j1, j2], { encoding: "utf8" });
  assert.equal(r2.status, 0); assert.match(r2.stdout, /nicio pereche nouă/); assert.equal(fs.readFileSync(harta, "utf8"), inainte);
  /* fără jurnale ⇒ cod de ieșire 2 și folosirea */
  const r3 = spawnSync(process.execPath, [path.join(RAD, "scripts", "semnal-monede-din-jurnal.mjs"), "--harta", harta], { encoding: "utf8" });
  assert.equal(r3.status, 2);
});

/* ---------- revizia v100.407: ordinea după ora din jurnal, „N perechi noi” = cele rămase după plafon ---------- */
await test("🔑 S10 perechiDinJurnal ține ora liniei (prefixul ISO; fără oră ⇒ null); ordoneazaDupaOra: de la cea mai veche la cea mai nouă, stabil, fără oră ⇒ întâi, lista primită neatinsă", () => {
  const p = SM.perechiDinJurnal([
    "2026-11-24T10:00:00.000Z semnal: urmăresc 2 ETH semnal 1×",
    "gunoi fără dată semnal: urmăresc 9 SUI semnal 2×",
    "2026-11-23T10:00:00.000Z semnal: urmăresc 1 BTC semnal 1×",
  ].join("\r\n"));
  assert.deepEqual(p.map((x) => [x.id, x.m, x.la]), [["2", "ETH", Date.parse("2026-11-24T10:00:00.000Z")], ["9", "SUI", null], ["1", "BTC", Date.parse("2026-11-23T10:00:00.000Z")]]);
  assert.equal(typeof SM.ordoneazaDupaOra, "function");
  assert.deepEqual(SM.ordoneazaDupaOra(p).map((x) => x.id), ["9", "1", "2"]);
  assert.deepEqual(p.map((x) => x.id), ["2", "9", "1"], "lista primită nu se reordonează pe loc");
  assert.deepEqual(SM.ordoneazaDupaOra([{ id: "a", m: "BTC", la: 5 }, { id: "b", m: "ETH", la: 5 }, { id: "c", m: "SOL", la: 1 }]).map((x) => x.id), ["c", "a", "b"], "aceeași oră ⇒ ordinea din jurnal");
  assert.deepEqual(SM.ordoneazaDupaOra(null), []);
});

await test("🔑 S11 imbinaFaraSuprascriere: „noi” = perechile din jurnal RĂMASE în hartă după plafon (nu cele adunate înainte de tăiere)", () => {
  const vii = new Map(); for (let i = 0; i < 499; i++) vii.set("v" + i, "BTC");
  const r = SM.imbinaFaraSuprascriere(vii, [{ id: "j1", m: "ETH" }, { id: "j2", m: "SOL" }, { id: "j3", m: "SUI" }]);
  assert.equal(r.harta.size, 500); assert.deepEqual(["j1", "j2", "j3"].filter((x) => r.harta.has(x)), ["j3"]);
  assert.equal(r.noi, 1);
  const plin = new Map(); for (let i = 0; i < 500; i++) plin.set("v" + i, "BTC");
  const r2 = SM.imbinaFaraSuprascriere(plin, [{ id: "j1", m: "ETH" }]);
  assert.equal(r2.noi, 0, "harta plină: perechea din jurnal e tăiată pe loc ⇒ nimic nou"); assert.equal(r2.harta.size, 500); assert.ok(!r2.harta.has("j1"));
});

await test("🔑 S12 unealta: perechile ordonate după ora din jurnal oricum ar veni argumentele (cel nou întâi); aceeași monedă văzută de două ori ⇒ cea mai nouă; „N perechi noi” după plafon; N = 0 ⇒ fișierul neatins", () => {
  const UN = path.join(RAD, "scripts", "semnal-monede-din-jurnal.mjs");
  const nou = path.join(SCR, "s12-colector.log"), vechi = path.join(SCR, "s12-colector.log.1"), harta = path.join(SCR, "s12-harta.json");
  fs.writeFileSync(vechi, "2026-11-23T10:00:00.000Z semnal: urmăresc 111 BTC semnal 1×\n2026-11-23T10:01:00.000Z semnal: urmăresc 112 ETH semnal 1×\n2026-11-23T10:02:00.000Z semnal: urmăresc 114 DOGE semnal 1×\n");
  fs.writeFileSync(nou, "2026-11-24T10:00:00.000Z semnal: urmăresc 113 SOL semnal 1×\n2026-11-24T10:05:00.000Z semnal: urmăresc 114 PEPE semnal 1×\n");
  fs.rmSync(harta, { force: true });
  const r = spawnSync(process.execPath, [UN, "--harta", harta, nou, vechi], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.deepEqual([...SM.citesteFisier(fs, harta)], [["111", "BTC"], ["112", "ETH"], ["113", "SOL"], ["114", "PEPE"]], r.stdout);
  assert.match(r.stdout, /4 perechi noi \(4 în total\)/);
  /* plafonul: 499 știute + 4 din jurnal ⇒ rămâne doar cea mai nouă (114, 24.11 10:05) ⇒ „1 pereche nouă” */
  const stiute = []; for (let i = 0; i < 499; i++) stiute.push({ id: "v" + i, m: "BTC" });
  fs.writeFileSync(harta, JSON.stringify({ v: 1, la: 1, perechi: stiute }));
  const r2 = spawnSync(process.execPath, [UN, "--harta", harta, nou, vechi], { encoding: "utf8" });
  assert.equal(r2.status, 0, r2.stderr + r2.stdout);
  const h2 = SM.citesteFisier(fs, harta);
  assert.equal(h2.size, 500); assert.equal(h2.get("114"), "PEPE"); assert.ok(!h2.has("111") && !h2.has("112") && !h2.has("113"));
  assert.match(r2.stdout, /: 1 pereche nouă \(500 în total\)/, r2.stdout);
  /* harta plină (500): perechile din jurnal sunt tăiate pe loc ⇒ N = 0 ⇒ fișierul rămâne neatins */
  const plin = []; for (let i = 0; i < 500; i++) plin.push({ id: "w" + i, m: "BTC" });
  const textPlin = JSON.stringify({ v: 1, la: 1, perechi: plin }); fs.writeFileSync(harta, textPlin);
  const r3 = spawnSync(process.execPath, [UN, "--harta", harta, nou, vechi], { encoding: "utf8" });
  assert.equal(r3.status, 0, r3.stderr + r3.stdout); assert.match(r3.stdout, /nicio pereche nouă/, r3.stdout);
  assert.equal(fs.readFileSync(harta, "utf8"), textPlin, "N = 0 ⇒ fișierul nu se scrie"); assert.ok(!fs.existsSync(harta + ".tmp"));
});

await test("🔑 S9 fișierele noi: capete LF, comentariile fără „//” la mijlocul rândului", () => {
  for (const f of ["scripts/lib/semnal-monede.mjs", "scripts/semnal-monede-din-jurnal.mjs", "scripts/proba-v100407-semnal.mjs"]) {
    /* v100.408: capetele se judecă în git, nu pe disc (pe Windows, autocrlf pune CRLF la orice descărcare proaspătă și proba pica fără vină) */
    const eol = process.getBuiltinModule("node:child_process").execFileSync("git", ["ls-files", "--eol", f], { cwd: RAD, encoding: "utf8", windowsHide: true });
    const t = fs.readFileSync(path.join(RAD, f), "utf8").replace(/\r\n/g, "\n");
    assert.match(eol, /^i\/lf/, f + " are CRLF în git");
    for (const l of t.split("\n")) assert.ok(!/[;)}\]]\s+\/\/ /.test(l), f + ": // la mijlocul rândului: " + l.slice(0, 80));
  }
});

console.log(`\n${teste - picate}/${teste} trec${picate ? ` · ${picate} PICĂ` : ""}\n`);
process.exit(picate ? 1 : 0);
