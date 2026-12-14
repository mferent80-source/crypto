// Proba paginii „Semnale aliniate”: textul desenat (fără DOM) și legăturile ei în aplicație.
import "./lib/text-ro-global.mjs"; import assert from "node:assert/strict"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { cuTablou } from "./lib/sursa-app.mjs";
await import("../public/lib/semnale-aliniate.js"); await import("../public/lib/semnale-aliniate-ecran.js");
const E = globalThis.SemnaleAliniateEcran, RAD = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), citeste = (...p) => fs.readFileSync(path.join(RAD, ...p), "utf8");
let n = 0; const test = (nume, f) => { f(); n++; console.log("✓ " + nume); };
const LA = Date.UTC(2026, 11, 14, 18, 10), D = { "4h": 1, "1h": 1, "15m": 1, "5m": 1, "1m": null };
const x = (o) => ({ s: "AB", parte: "long", stare: "proaspat", dir: D, min: 21, plin: false, mers: 0.0034, motive: [], pret: 1.5, vol: 5e6, ...o });
const d = (lista, o = {}) => ({ la: LA, n: { univers: 100, spread: 63, faraBinance: 2, altPret: 1, lipsa: 1, masurate: 96, nealiniate: 30, nehotarate: 2 }, lista, jurnal: { proaspat: { n: 3, zile: 2, verdict: null }, retragere: { n: 1, zile: 1, verdict: null }, zileVerdict: 60, minIntrari: 200, pierdute: 0 }, ...o });
const t = (h) => h.replace(/<[^>]+>/g, " ").replace(/ +/g, " ");

test("lista proaspătă: vechimea, mersul cu o zecimală, fără avertisment de listă veche", () => { const h = t(E.html(d([x()]), LA + 6e4)); assert.match(h, /aliniat de 21 min/); assert.match(h, /0,3% în direcție/); assert.doesNotMatch(h, /Listă veche/); });
test("SHORT-ul aflat pe câștig se spune „în direcție”, nu cu minus", () => assert.match(t(E.html(d([x({ parte: "short", mers: 0.012 })]), LA)), /1,2% în direcție/));
test("retragerea spune cât a dat înapoi", () => { assert.match(t(E.html(d([x({ stare: "retragere", mers: -0.013 })]), LA)), /a dat înapoi 1,3%/); assert.match(t(E.html(d([x({ stare: "retragere", mers: 0.01 })]), LA)), /încă n-a dat înapoi/); });
test("peste 15 minute lista se arată veche", () => { assert.doesNotMatch(t(E.html(d([]), LA + 15 * 6e4)), /Listă veche/); assert.match(t(E.html(d([]), LA + 16 * 6e4)), /Listă veche/); });
test("fără date: spune ce urmează, nu o listă goală", () => { for (const v of [null, {}, { n: {} }]) assert.match(t(E.html(v, LA)), /n-a trimis încă lista/); });
test("jurnalul: înainte de verdict doar numărătoarea; după, cifrele", () => {
  const i = t(E.html(d([]), LA)); assert.match(i, /3 din 200 de cazuri, ziua 2 din 60/); assert.match(i, /Dovada, în lucru/); assert.match(i, /funding/i); assert.match(i, /Încă nu e dovedit/); assert.match(t(E.html(d([], { jurnal: { ...d([]).jurnal, pierdute: 4 } }), LA)), /4 cazuri n-au putut fi judecate/);
  const v = d([]); v.jurnal.proaspat.verdict = { v: "nu-ajuta", M: -0.0021, Mlo: -0.004, Mhi: -0.0004, E: -0.001, n: 900 }; const h = t(E.html(v, LA));
  assert.match(h, /Proaspăt aliniat nu ajută: −0,2% pe tranzacție/); assert.match(h, /între −0,4% și 0,0%/); assert.doesNotMatch(h, /Încă nu e dovedit/); assert.match(h, /Dovada, pe jumătate/);
  v.jurnal.retragere.verdict = { ...v.jurnal.proaspat.verdict, v: "merge" }; assert.doesNotMatch(t(E.html(v, LA)), /în lucru|când se strâng/);
});
test("același pariu: doar când BTC e în listă și majoritatea merge cu el", () => {
  const l = ["BTC", "A", "B", "C", "E"].map((s) => x({ s, parte: "short" })); assert.match(t(E.html(d(l), LA)), /5 din 5 sunt SHORT, la fel ca BTC/);
  assert.doesNotMatch(t(E.html(d(l.slice(1)), LA)), /la fel ca BTC/);
});
test("simbol ostil: nu ajunge cod în pagină", () => assert.doesNotMatch(E.html(d([x({ s: '<img src=x onerror="1">' })]), LA), /<img/));
test("legăturile: meniu, telefon, paletă, pornire, temă, scripturi, coajă", () => {
  const ix = citeste("public", "index.html"), app = cuTablou(citeste("public", "app.js"), RAD), sw = citeste("public", "sw.js");
  assert.equal(ix.split("navTo('aliniate',true)").length, 2); assert.equal(ix.split("moreNav('aliniate',true)").length, 2); assert.equal(ix.split('<section class="panel" id="aliniate">').length, 2);
  assert.ok(ix.indexOf('src="/lib/semnale-aliniate.js"') < ix.indexOf('src="/lib/semnale-aliniate-ecran.js"')); assert.ok(sw.includes('"/lib/semnale-aliniate.js"') && sw.includes('"/lib/semnale-aliniate-ecran.js"'));
  assert.match(app, /else if\(id==="aliniate"\)\{if\(typeof alnPorneste==="function"\)alnPorneste\(false\)\}/);
  for (const re of [/NAV_CU_LOAD=new Set\(\[[^\]]*"aliniate"/, /PAGINI_ZILNICE=\[[^\]]*"aliniate"/, /"agitate","aliniate","deriv","probe"\]\.includes\(id\)/, /"alnTemaBtn"/, /\["Semnale aliniate[^"]*","aliniate"\]/]) assert.match(app, re);
});
test("tema de zi: panoul își rescrie culoarea textului (moștenită de la body ar fi aproape albă pe alb)", () => { assert.match(citeste("public", "app.css"), /#aliniate\{color:var\(--text\)\}/); });
test("colectorul: tura e în buclă, după valul greu, cu jurnalul pe disc", () => {
  const c = citeste("scripts", "colector.mjs"); assert.match(c, /if \(val\.grele && greleOk\) turaAliniateColector\(\)\.catch/); assert.match(c, /citesteCuBak\(ALINIATE_F, null\)/); assert.ok(c.indexOf("var ALINIATE_F") < c.lastIndexOf("\nbucla();"));
});
test("poarta de telefon (14.12): estimarea negativă cu minus adevărat pe Acasă, sumele în dolari cu punctul de mii în Consiliu, programul Busolei la 4 ore", () => {
  const ac = citeste("public", "lib", "acasa-ecran.js"), m = ac.match(/String\(x\.prognoza\)((?:\.replace\([^"]*"[^"]*"\))+)/); assert.ok(m);
  const f = new Function("x", "return String(x.prognoza)" + m[1]); assert.equal(f({ prognoza: "-0.2%" }), "−0,2%"); assert.equal(f({ prognoza: "0.3%" }), "0,3%");
  const co = citeste("public", "lib", "consiliu.js"), u = co.match(/var USD = (function \(v, m\) \{.*?\n?.*?\+ sg; \})/); assert.ok(u); const USD = new Function("return " + u[1])();
  assert.equal(USD(-1023.6, "USD"), "−1.023,6 $"); assert.equal(USD(1234567.8, "USD"), "+1.234.567,8 $"); assert.equal(USD(-999.4, "USD"), "−999,4 $"); assert.equal(USD(102360, "GBX"), "+1.023,6 £");
  assert.match(citeste("public", "lib", "busola.js"), /PROGRAM_MASURARE = \["03:05", "07:05", "11:05", "15:05", "19:05", "23:05"\]/);
});
console.log(n + "/" + n + " bune");
