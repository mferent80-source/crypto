/* Proba v100.404 / colector v101.220 (04.12.2026, el: „FA TOT PLUS IDEI” după mesajul final al v100.403):
   (1) pachetul perechiEst sub plafon: urmele boților ÎNCHIȘI ținute tot 72 h (ca la activi), tăierea după mărime în locul celei la 6.000 de
       intrări, plafonul pachetului în tabelul rutei. Pe viu: trimiterea picată de 992 de ori din 27.11 13:55 UTC, fără nicio alertă;
   (2) acțiunile tokenizate cu numele ≠ baza Pionex (ANT_USDT_PERP, baza ANTX) scoase din toate listele crypto, nu doar din Trend puternic.
       Pe viu (04.12 17:02 UTC): ANT era „candidat” Long în clasament și al 4-lea în „Pe ce aș porni”. grid-calcul.js NU se atinge (e în
       amprenta probei trend v100.403); regula stă în GridClasament;
   (3) regula de Short în fișa „Trend puternic acum” (I-994, scrisă pe 05.12.2026 înaintea primei judecăți pe viu: la 26 de ferestre, „merge” și
       „ajută, dar pierde” pe Short se țin doar cu t peste 3,1; calibrată pe placebo-ul înghețat, scripts/cercetare-v100404-prag-short-26.mjs);
       revizia de la 05.12 adaugă I-993 (scrierile colectorului, pe acțiune) și I-996 (lista Pionex din 05.12 ⇒ „de verificat” doar pe numele noi).
     node scripts/proba-v100404.mjs */
import "./lib/text-ro-global.mjs";
import { cuTablou } from "./lib/sursa-app.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { turaClasament } from "./lib/tura-clasament.mjs";
import { excluseCuBaza } from "./lib/tura-trend-puternic.mjs";
import * as TTP from "./lib/tura-trend-puternic.mjs";   /* I-994: tot modulul, ca un export lipsă să pice doar testele lui, nu tot fișierul */
import * as MC from "./lib/marime-corp.mjs";
import * as MCOL from "./lib/mesaje-colector.mjs";
import * as SR from "./lib/sanatate-rute.mjs";
import * as POL from "./lib/politica-alerte.mjs";
const { PRAG_APROAPE } = MC;
import { plafonIstoricBot } from "../functions/_shared/plafon-corp.js";

const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const citeste = (...p) => fs.readFileSync(path.join(RAD, ...p), "utf8").replace(/\r\n/g, "\n");
const lib = (f) => citeste("public", "lib", f);
/* module PROASPETE la fiecare cerere: lista învățată din GridCalcul (NU_CRYPTO) e stare de modul, deci fiecare probă pornește curată */
const proaspete = () => {
  const G = new Function(`${lib("grid-calcul.js")}; return GridCalcul;`)();
  const GP = new Function("GridCalcul", `${lib("grid-proba.js")}; return GridProba;`)(G);
  return { G, GP, GC: new Function("GridCalcul", `${lib("grid-clasament.js")}; return GridClasament;`)(G),
    PER: new Function("GridCalcul", "GridProba", `${lib("perechi.js")}; return Perechi;`)(G, GP), R: new Function(`${lib("reveniri.js")}; return Reveniri;`)() };
};
const FIX = JSON.parse(citeste("scripts", "date", "pionex-perp-nume-alt-04-12.json")).simboluri;
let teste = 0, picate = 0;
async function test(nume, f) { teste++; await Promise.resolve().then(f).then(() => console.log(`  ok   ${nume}`)).catch((e) => { picate++; console.log(`  PICA ${nume}\n       ${String(e && e.stack || e).split("\n").slice(0, 5).join(" | ")}`); }); }
console.log("\nV100.404 · perechiEst sub plafon · ANT scos din toate listele crypto · nota de Short · proba\n");

/* aleatorul: mulberry32 (capcana LCG) */
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const ZI = 86400000, ORA = 3600000, ACUM = Date.UTC(2026, 11, 4, 17, 26), L = (o) => JSON.stringify(o).length;

/* ── (1) perechiEst ── */
await test("🔑 P1 perechi: urmele unui bot ÎNCHIS se țin tot 72 h, ca la activi (mai vechi pleacă; nimic rămas ⇒ câmpul iese); restul intrării rămâne", () => {
  const { PER } = proaspete();
  const est = {
    a: { simbol: "A_USDT_PERP", peZi: 4, pornit: ACUM - 10 * ZI, perechi: 3, vazut: ACUM - ORA, la: 1, urme: [{ t: ACUM - 80 * ORA, n: 1 }, { t: ACUM - 2 * ORA, n: 3 }] },
    c1: { simbol: "C_USDT_PERP", peZi: 2, pornit: ACUM - 30 * ZI, perechi: 40, vazut: ACUM - 90 * ORA, la: 5, urme: [{ t: ACUM - 100 * ORA, n: 38 }, { t: ACUM - 90 * ORA, n: 40 }] },
    c2: { simbol: "C_USDT_PERP", peZi: 2, pornit: ACUM - 5 * ZI, perechi: 9, vazut: ACUM - 60 * ORA, la: 6, urme: [{ t: ACUM - 75 * ORA, n: 8 }, { t: ACUM - 70 * ORA, n: 8 }, { t: ACUM - 60 * ORA, n: 9 }] },
    c3: { simbol: "C_USDT_PERP", peZi: 2, pornit: ACUM - 9 * ZI, perechi: 1, vazut: ACUM - 8 * ZI, la: 7 },
  };
  const inainte = JSON.parse(JSON.stringify(est));
  PER.noteaza(est, [{ id: "a", perechi: 5 }], ACUM);
  assert.deepEqual(est.a.urme.map((u) => u.n), [3, 5], "activul: ca înainte (72 h + punctul nou)");
  assert.equal("urme" in est.c1, false, "închis de 90 h: toate urmele sunt peste 72 h ⇒ câmpul iese");
  assert.deepEqual(est.c2.urme.map((u) => u.t), [ACUM - 70 * ORA, ACUM - 60 * ORA], "închis de 60 h: rămân doar punctele din ultimele 72 h");
  assert.deepEqual(est.c3, inainte.c3, "fără urme: neatins");
  for (const k of ["c1", "c2"]) { const { urme: u1, ...r } = est[k], { urme: u2, ...q } = inainte[k]; assert.deepEqual(r, q, k + ": perechi, pornit, văzut, peZi neatinse (din ele se face factorul monedei)"); }
});
await test("🔑 P2 perechi: pe o lume cât cea de pe viu (208 boți închiși, 23 fără estimare, 5 urme vechi pe bot) + 6 închiși acum 30–40 h (urmele în fereastra raportului) pachetul scade cu peste 40%; factorul monedei și raportul ies identic", () => {
  const { PER } = proaspete(), r = mulberry32(20261204), est = {}, MON = Array.from({ length: 21 }, (_, i) => "M" + i + "_USDT_PERP");
  for (let i = 0; i < 208; i++) {
    const vazut = ACUM - (6.4 + 58 * r()) * ZI, pornit = vazut - (0.3 + 5 * r()) * ZI, eroare = i % 9 === 0;
    est["10" + (2600000 + i)] = { simbol: MON[i % 21], peZi: eroare ? null : 0.5 + 20 * r(), zile: eroare ? null : 30, eroare: eroare ? "prea puțin istoric înainte de pornire (3,2 zile; trebuie 7 zile)" : null,
      la: pornit + 60000, pornit, perechi: Math.round(40 * r()), vazut, urme: Array.from({ length: 5 }, (_, k) => ({ t: vazut - (4 - k) * ORA, n: k })) };
  }
  /* revizia (04.12): fără boți cu urmele în fereastra raportului [t − 48 h, t − 24 h], verificarea „raportul identic” nu putea pica (o fereastră
     a închișilor mutată la 1 h trecea verde). Șase boți închiși acum 30–40 h: raportul lor citește urmele, iar urmele trebuie să rămână */
  for (let i = 0; i < 6; i++) {
    const vazut = ACUM - (30 + 2 * i) * ORA, pornit = vazut - 3 * ZI;
    est["20" + (2600000 + i)] = { simbol: MON[i], peZi: 10, zile: 30, eroare: null, la: pornit + 60000, pornit, perechi: 20 + i, vazut, urme: Array.from({ length: 5 }, (_, k) => ({ t: vazut - (4 - k) * ORA, n: 10 + k })) };
  }
  const f0 = PER.factori(est, new Set()), r0 = Object.keys(est).map((id) => PER.raport(est[id].perechi, est[id].pornit, ACUM, est[id], { urme: est[id].urme })), l0 = L({ est });
  assert.equal(r0.filter((x) => x && /^ultimele /.test(x.fereastra)).length, 6, "cei 6 boți recenți au raportul pe urme (altfel verificarea de mai jos n-ar avea dinți)");
  PER.noteaza(est, [], ACUM);
  const l1 = L({ est });
  assert.equal(Object.keys(est).length, 214, "nicio intrare nu se pierde");
  assert.ok(l1 < 0.6 * l0, "pachetul: " + l0 + " ⇒ " + l1 + " semne");
  assert.deepEqual(PER.factori(est, new Set()), f0, "factorul monedei: identic");
  assert.deepEqual(Object.keys(est).map((id) => PER.raport(est[id].perechi, est[id].pornit, ACUM, est[id], { urme: est[id].urme })), r0, "raportul fiecărui bot: identic");
});
await test("🔑 P3 Perechi.taie: peste țintă pleacă întâi cele mai vechi ÎNCHISE (după `la`), niciodată un activ; sub țintă nu se atinge nimic; întoarce câte a tăiat", () => {
  const { PER } = proaspete(), fa = () => { const e = {}; for (let i = 1; i <= 10; i++) e["c" + i] = { simbol: "S", peZi: 1, la: i, perechi: i, pornit: 0, vazut: 1 }; e.v1 = { simbol: "S", peZi: 1, la: 0, perechi: 0, pornit: 0, vazut: 2 }; e.v2 = { simbol: "S", peZi: 1, la: 0.5, perechi: 0, pornit: 0, vazut: 2 }; return e; };
  const act = new Set(["v1", "v2"]), e0 = fa(), plin = L({ est: e0 }), una = L({ c1: e0.c1 }) - 1;
  const e = fa(), n = PER.taie(e, act, plin - 2 * una - 1);
  assert.equal(n, 3, "trei închise tăiate"); assert.deepEqual(Object.keys(e).sort(), ["c10", "c4", "c5", "c6", "c7", "c8", "c9", "v1", "v2"], "cele mai vechi închise (la 1, 2, 3); activii rămân deși sunt mai vechi");
  assert.ok(L({ est: e }) <= plin - 2 * una - 1, "sub țintă");
  const s = fa(); assert.equal(PER.taie(s, act, plin), 0); assert.deepEqual(s, fa(), "exact la țintă: neatins");
  for (const m of [0, -5, NaN, null, undefined]) { const x = fa(); assert.equal(PER.taie(x, act, m), 0, "ținta " + m); assert.deepEqual(x, fa()); }
  const doarActivi = { v1: fa().v1, v2: fa().v2 }; assert.equal(PER.taie(doarActivi, act, 10), 0, "doar activi: nimic de tăiat"); assert.equal(Object.keys(doarActivi).length, 2);
  assert.equal(PER.taie(fa(), ["v1", "v2"], plin - 1), 1, "activii pot veni și ca listă");
  const ne = { "101": { simbol: "S", peZi: 1, la: 0, perechi: 0, pornit: 0, vazut: 2 }, "7": { simbol: "S", peZi: 1, la: 5, perechi: 0, pornit: 0, vazut: 1 } };
  assert.equal(PER.taie(ne, new Set([101]), L({ est: ne }) - 1), 1); assert.deepEqual(Object.keys(ne), ["101"], "id-ul activ dat ca NUMĂR rămâne activ (cheile pachetului sunt texte)");
  /* revizia (04.12): fără lista activilor (Pionex a dat lista nulă sau trunchiată ⇒ colectorul trimite null) nu se taie NIMIC - altfel orice activ ar trece drept închis */
  for (const fara of [null, undefined, "v1", 5, {}]) { const x = fa(); assert.equal(PER.taie(x, fara, 10), 0, "fără lista activilor: " + JSON.stringify(fara)); assert.deepEqual(x, fa(), "neatins"); }
  const gol = fa(); assert.equal(PER.taie(gol, [], plin - 1), 1, "o listă GOALĂ (niciun bot pornit, răspuns întreg) e o listă: se taie");
});
await test("🔑 P4 plafonul: perechiEst are plafonul lui în tabel (256 KB); colectorul taie la 70% din el (sub pragul de 75% al alertei), nu la 6.000 de intrări", () => {
  assert.equal(plafonIstoricBot("perechiEst"), 262144); assert.equal(plafonIstoricBot("perechiCorectie"), 65536, "corecția rămâne pe plafonul obișnuit");
  assert.ok(0.7 < PRAG_APROAPE, "ținta tăierii stă sub pragul alertei „aproape de plafon”");
  const col = citeste("scripts", "colector.mjs"), i0 = col.indexOf("async function turaPerechi() {"), t = col.slice(i0, col.indexOf("// v101.69 (el: „fă 5”)", i0));
  assert.ok(i0 > 0 && t.length > 500 && t.length < 6000, "bucata turei de perechi: " + t.length + " semne");
  assert.match(col, /import \{ plafonIstoricBot \} from "\.\.\/functions\/_shared\/plafon-corp\.js";/);
  /* revizia (04.12): lista Pionex nulă / trunchiată (act.probleme, ca în comportament.mjs și tura-trei-la-rand.mjs) ⇒ taie primește null și nu atinge nimic */
  assert.match(t, /const listaIntreaga = !\(act && act\.probleme && \(act\.probleme\.listaNula \|\| act\.probleme\.trunchiat\)\);/);
  assert.match(t, /const activiId = new Set\(activi\.map\(\(a\) => a\.id\)\), taiate = Perechi\.taie\(perechiEst, listaIntreaga \? activiId : null, Math\.floor\(0\.7 \* plafonIstoricBot\("perechiEst"\)\)\);/);
  assert.ok(t.indexOf("const listaIntreaga") < t.indexOf("Perechi.taie("), "garda înaintea tăierii");
  assert.match(t, /Perechi\.factori\(perechiEst, activiId\)/); assert.doesNotMatch(t, /\b6000\b/, "tăierea la 6.000 de intrări a plecat (60000 = minutul, rămâne)");
  assert.ok(t.indexOf("Perechi.noteaza(") < t.indexOf("Perechi.taie(") && t.indexOf("Perechi.taie(") < t.indexOf('await trimite("/api/istoric-bot?action=perechiEst"'), "ordinea: urmele, tăierea, trimiterea");
});
/* I-993 (1) (05.12, el: „fa tot”): GET perechiEst întorcea {est:{}} și la o eroare KV sau la un JSON stricat ⇒ garda colectorului („nu pornesc de la
   zero”) vedea un obiect și pornea gol, iar primul POST suprascria estimările celor 208 boți. Tiparul rutei pentru aceeași problemă: botiInchisi (N1, 22.11) */
await test("🔑 P14 GET perechiEst: eroare KV sau JSON stricat ⇒ citit:false (nu un pachet „gol”); cheia lipsă sau pachetul gol scris ⇒ gol:true; pachetul bun trece întreg", async () => {
  const m = await import(pathToFileURL(path.join(RAD, "functions", "api", "istoric-bot.js")).href), TOKEN = "proba-token-1234567890";
  const cere = async (get) => (await m.onRequestGet({ request: new Request("https://exemplu.test/api/istoric-bot?action=perechiEst", { headers: { authorization: "Bearer " + TOKEN, "cf-connecting-ip": "10.96.4.14" } }), env: { APP_API_TOKEN: TOKEN, ISTORIC: { get } } })).json();
  assert.deepEqual(await cere(async () => { throw new Error("SQLITE_CORRUPT"); }), { est: {}, citit: false }, "eroare la citirea KV");
  assert.deepEqual(await cere(async () => '{"101":{"simbol":"A_US'), { est: {}, citit: false }, "JSON ciuntit");
  for (const x of ["[1,2]", "null", "5", '"x"']) assert.deepEqual(await cere(async () => x), { est: {}, citit: false }, "nu e un pachet: " + x);
  assert.deepEqual(await cere(async () => null), { est: {}, citit: true, gol: true }, "cheia lipsă (prima pornire)");
  assert.deepEqual(await cere(async () => "{}"), { est: {}, citit: true, gol: true }, "pachetul gol, scris de colector");
  const bun = { "101": { simbol: "A_USDT_PERP", peZi: 3.2, la: 1 }, "102": { simbol: "B_USDT_PERP", peZi: null, eroare: "lipsesc setările gridului", la: 2 } };
  assert.deepEqual(await cere(async () => JSON.stringify(bun)), { est: bun, citit: true }, "pachetul bun: întreg, fără gol");
});
await test("🔑 P15 colectorul pornește perechiEst doar dintr-o citire sigură (Perechi.dinCitire): citit:false sau un pachet gol fără gol:true ⇒ null („nu pornesc de la zero”); pachetul plin de la ruta veche trece (minutele livrării)", () => {
  const { PER } = proaspete(), plin = { "101": { simbol: "A_USDT_PERP", peZi: 3, la: 1 } };
  assert.equal(PER.dinCitire({ est: {}, citit: false }), null); assert.equal(PER.dinCitire({ est: plin, citit: false }), null, "citit:false bate orice");
  assert.equal(PER.dinCitire({ est: {} }), null, "ruta veche dădea {} și la eroare ⇒ un gol fără gol:true nu mai e primit");
  assert.equal(PER.dinCitire({ est: {}, citit: true }), null, "gol fără gol:true, oricum ar veni");
  assert.deepEqual(PER.dinCitire({ est: {}, citit: true, gol: true }), {}, "gol de-adevăratelea: pornește de la zero");
  assert.equal(PER.dinCitire({ est: plin }), plin, "ruta veche, pachet plin"); assert.equal(PER.dinCitire({ est: plin, citit: true }), plin);
  for (const x of [null, undefined, 5, "x", {}, { est: null }, { est: [] }, { est: "x" }, { est: 5 }, { est: [], gol: true }]) assert.equal(PER.dinCitire(x), null, JSON.stringify(x));
  const col = citeste("scripts", "colector.mjs"), i0 = col.indexOf("async function turaPerechi() {"), t = col.slice(i0, col.indexOf("// v101.69 (el: „fă 5”)", i0));
  assert.match(t, /const v = await cere\("\/api\/istoric-bot\?action=perechiEst"\), p = Perechi\.pornire\(v, citesteCopiePerechi\(\)\); if \(!p\) throw new Error\("perechi-est necitit - nu pornesc de la zero"\);/);
});
/* I-993 (6) (05.12): (1) apără de o citire PICATĂ; dacă baza KV își pierde cheia (bază refăcută din scanare după SQLITE_CORRUPT, 03.11; o mutare),
   ruta spune corect „gol” și colectorul ar porni de la zero. Copia de pe disc, scrisă după fiecare POST reușit, e exact ce avea KV-ul */
await test("🔑 P19 copia de pe disc a pachetului perechiEst: scrisă după fiecare trimitere reușită; KV gol + copie plină ⇒ pornește din copie (și anunță); necitit ⇒ tot nimic; fără copie ⇒ de la zero", () => {
  const { PER } = proaspete(), plin = { "101": { simbol: "A_USDT_PERP", peZi: 3, la: 1 } }, copie = { la: ACUM - ORA, est: plin };
  assert.deepEqual(PER.pornire({ est: {}, citit: true, gol: true }, copie), { est: plin, sursa: "copie" }, "KV gol, copia plină ⇒ copia");
  assert.deepEqual(PER.pornire({ est: {}, citit: true, gol: true }, null), { est: {}, sursa: "kv" }, "prima pornire: de la zero");
  assert.deepEqual(PER.pornire({ est: {}, citit: true, gol: true }, { la: 1, est: {} }), { est: {}, sursa: "kv" }, "copie goală: de la zero");
  for (const rea of [{ est: [] }, { est: "x" }, "x", 5, {}]) assert.deepEqual(PER.pornire({ est: {}, citit: true, gol: true }, rea), { est: {}, sursa: "kv" }, "copie stricată: " + JSON.stringify(rea));
  const kv = { "7": { simbol: "B_USDT_PERP", peZi: 1, la: 2 } };
  assert.deepEqual(PER.pornire({ est: kv, citit: true }, copie), { est: kv, sursa: "kv" }, "KV plin: KV-ul (copia e doar pentru cheia pierdută)");
  assert.equal(PER.pornire({ est: {}, citit: false }, copie), null, "necitit: nici din copie (KV-ul bolnav, POST-ul ar pica oricum; reîncearcă peste 10 min)");
  assert.equal(PER.pornire({ est: {} }, copie), null, "ruta veche: gol fără gol:true ⇒ necitit");
  const col = citeste("scripts", "colector.mjs"), i0 = col.indexOf("async function turaPerechi() {"), t = col.slice(i0, col.indexOf("// v101.69 (el: „fă 5”)", i0));
  assert.match(col, /var PERECHI_COPIE_F = path\.join\(DATA, "perechi-est-copie\.json"\);/);
  assert.match(col, /function citesteCopiePerechi\(\) \{ try \{ return JSON\.parse\(fs\.readFileSync\(PERECHI_COPIE_F, "utf8"\)\); \} catch \{ return null; \} \}/);
  assert.match(t, /perechiEst = p\.est; if \(p\.sursa === "copie"\) \{ jurnal\("perechi: cheia lipsea din KV - pornesc din copia de pe disc:", cate\(Object\.keys\(p\.est\)\.length, "estimare", "estimări"\)\); anuntaMesaj\(MesajeColector\.perechiDinCopie\(Object\.keys\(p\.est\)\.length\)\)\.catch\(\(e\) => jurnal\("alerta perechi", e\.message\)\); \}/);
  const iPost = t.indexOf('await trimite("/api/istoric-bot?action=perechiEst", { est: perechiEst });'), iCopie = t.indexOf("scrieAtomic(PERECHI_COPIE_F, { la: Date.now(), est: perechiEst })");
  assert.ok(iPost > 0 && iCopie > iPost && iCopie < t.indexOf('await trimite("/api/istoric-bot?action=perechiCorectie"'), "copia DUPĂ trimiterea reușită (o trimitere picată aruncă înainte), înaintea corecției");
  const m = MCOL.perechiDinCopie(208);
  assert.equal(m.nivel, "atentie"); assert.equal(m.titlu, "Estimările de perechi, refăcute din copia de pe disc");
  assert.equal(m.mesaj, "La pornirea colectorului cheia lor lipsea din baza KV a Radarului; am pornit din copia scrisă după ultima trimitere reușită (208 boți).\n👉 Aș verifica baza KV de pe VPS: o cheie pierdută poate să nu fie singura.");
  assert.match(citeste("scripts", "lib", "garda-alerte.mjs"), /co\("estimările de perechi refăcute din copie", "perechiDinCopie", MC\.perechiDinCopie\(208\)\);/);
});
/* I-993 (2) (05.12): peste plafon colectorul scria doar „perechi ESEC Corp prea mare … netrimis” în jurnal (992 de ori din 27.11), iar alerta „aproape
   de plafon” tăcea exact din clipa în care pachetul trecea de plafon (aproape = n ≤ plafon) ⇒ 7 zile fără niciun mesaj */
await test("🔑 P16 peste plafon: o alertă pe acțiune cel mult o dată la 24 h (nu pe `alerte`), textul spune ce rămâne vechi; sub plafon nimic", () => {
  const p = MC.verificaCorp("/api/istoric-bot?action=perechiEst", 300000);
  assert.equal(p.prea, true);
  assert.equal(MC.deAnuntatPrea(p, null, ACUM), true); assert.equal(MC.deAnuntatPrea(p, ACUM - ORA, ACUM), false, "în aceeași zi: tace");
  assert.equal(MC.deAnuntatPrea(p, ACUM - 24 * ORA, ACUM), true, "a doua zi: iar");
  assert.equal(MC.deAnuntatPrea(MC.verificaCorp("/api/istoric-bot?action=perechiEst", 200000), null, ACUM), false, "sub plafon (76%): nu e „peste”");
  assert.equal(MC.deAnuntatPrea(MC.verificaCorp("/api/istoric-bot?action=alerte", 9e6), null, ACUM), false, "`alerte` nu se semnalează singură (alerta ar trece iar prin trimite)");
  assert.equal(MC.deAnuntatPrea(null, null, ACUM), false);
  const m = MC.mesajPrea(p);
  /* „atenție”, ca „aproape” și „🩺 colectorul”: nu e o pierdere de bani pe loc. Pleacă și noaptea, ca ele: politica-alerte amână noaptea doar cheile
     din CHEI_NOAPTE, iar „colector” nu e acolo (îndreptat 05.12, scria greșit „doar critic pleacă oricând”) */
  /* titlul ≤ 60 de semne și fără majuscule de strigat (garda textelor, alertaTitlu); mesajul pe 2 rânduri: faptul + „👉 ” și ce aș face (alertaMesaj) */
  assert.equal(m.nivel, "atentie"); assert.equal(m.titlu, "Pachetul „perechiEst” peste plafon: nu mai pleacă");
  assert.equal(m.mesaj, "Colectorul are 293,0 KB din 256,0 KB (114%) pe action=perechiEst și nu-l trimite: ce arată el în Radar rămâne vechi (mesajul revine peste 24 h).\n👉 Aș tăia câmpul care crește (de când pică arată C:\\Users\\Cimin\\crypto\\data\\colector.log).");
  assert.ok(MC.mesajPrea(MC.verificaCorp("/api/istoric-bot?action=verdicteCalibrare", 9e6)).titlu.length <= 60, "și cu cel mai lung nume de acțiune");
  assert.match(citeste("scripts", "lib", "garda-alerte.mjs"), /co\("pachetul perechiEst peste plafon", "mesajPrea", mesajPrea\(verificaCorp\("\/api\/istoric-bot\?action=perechiEst", 300000\)\)\);/);
});
/* I-993 (4) (05.12): o scriere refuzată de server cu 4xx (câmp nou respins, parola schimbată, plafonul rutei diferit de al colectorului) închidea
   episodul în sănătatea rutelor (doar 5xx se numără), iar un 5xx pe o acțiune scrisă rar (o dată pe oră) nu face niciodată „șirul” de 30 min ⇒
   nicio voce. Plasa: pe acțiune, după ritmul ei. O pană, o voce: serverul oprit („nu răspunde”), peste plafon (P16) și 5xx-ul pe care alerta rutei
   l-a anunțat deja nu intră aici. Mesajele plasei se adună: cel mult unul pe zi (pe Discord vin deja ~124 de mesaje pe zi, I-960) */
const RAP = "/api/istoric-bot?action=raport", e400 = { status: 400, message: "Lipsesc estimarile" };
await test("🔑 P20 scrierile colectorului: o acțiune refuzată la rând peste pragul ei (≥ 3 încercări și ≥ max(1 h, 3 × ritmul reușitelor)) ⇒ UN mesaj pe episod, cel mult unul pe zi (cele noi așteaptă mesajul următor); reușita îl închide („a revenit”, doar în Radar)", () => {
  const st = {};
  for (let i = 0; i < 6; i++) SR.noteazaScriere(st, RAP, true, ACUM - (10 - i) * ORA);   /* ritmul: o dată pe oră */
  SR.noteazaScriere(st, RAP, false, ACUM - 2 * ORA, e400); SR.noteazaScriere(st, RAP, false, ACUM - ORA, e400);
  assert.deepEqual(SR.pasScrieri(st, ACUM).cazute, [], "2 încercări: încă nu");
  SR.noteazaScriere(st, RAP, false, ACUM - 10 * 60000, e400);
  assert.deepEqual(SR.pasScrieri(st, ACUM).cazute, [], "3 încercări, dar abia 2 h din pragul de 3 h (3 × ritmul orar)");
  const c = SR.pasScrieri(st, ACUM + ORA).cazute;
  assert.deepEqual(c, [{ actiune: "raport", de: ACUM - 2 * ORA, n: 3, status: 400, motiv: "Lipsesc estimarile", ore: 3 }]);
  assert.deepEqual(SR.pasScrieri(st, ACUM + 2 * ORA).cazute, [], "o dată pe episod");
  const IDEI = "/api/t212?action=idei";
  for (let i = 0; i < 4; i++) SR.noteazaScriere(st, IDEI, false, ACUM + i * 20 * 60000, { status: 403, message: "Origine refuzata" });
  assert.deepEqual(SR.pasScrieri(st, ACUM + 2 * ORA).cazute, [], "a doua acțiune pică după 1 h, dar mesajul zilei a plecat la +1 h: așteaptă");
  assert.deepEqual(SR.pasScrieri(st, ACUM + 25 * ORA).cazute.map((x) => [x.actiune, x.status, x.ore]), [["t212·idei", 403, 25]], "în mesajul de a doua zi (alt drum decât istoric-bot: cu numele rutei)");
  SR.noteazaScriere(st, RAP, true, ACUM + 26 * ORA);
  assert.deepEqual(SR.pasScrieri(st, ACUM + 26 * ORA), { cazute: [], revenite: [{ actiune: "raport", ore: 28 }] });
  assert.deepEqual(SR.pasScrieri(st, ACUM + 27 * ORA).revenite, [], "„a revenit” o singură dată");
  assert.ok(SR.noteazaScriere(st, RAP, false, ACUM, null) === st && SR.noteazaScriere(null, RAP, true, ACUM) === null, "o notare stricată nu aruncă (nu strică scrierea)");
});
await test("🔑 P21 plasa: serverul oprit și refuzul local nu intră; 5xx tace cât alerta rutei l-a anunțat, pe o acțiune rară vorbește; zilnică pică abia după 3 zile; fără ritm știut ⇒ 1 h", () => {
  const st = {};
  for (let i = 0; i < 4; i++) SR.noteazaScriere(st, RAP, true, ACUM - (10 - i) * ORA);
  for (let i = 0; i < 9; i++) { SR.noteazaScriere(st, RAP, false, ACUM - (8 - i) * ORA, new Error("fetch failed")); SR.noteazaScriere(st, RAP, false, ACUM - (8 - i) * ORA, Object.assign(new Error("Corp prea mare: 66,9 KB din 64,0 KB (105%) pe action=raport, netrimis"), { status: 413, cod: "Corp prea mare", local: true })); }
  assert.deepEqual(SR.pasScrieri(st, ACUM + 9 * ZI), { cazute: [], revenite: [] }, "fără răspuns / peste plafon: nimic aici, oricât ar ține");
  const rar = {};
  for (let i = 0; i < 4; i++) SR.noteazaScriere(rar, RAP, true, ACUM - (10 - i) * ORA);
  for (let i = 0; i < 4; i++) { SR.noteazaRaspuns(rar, RAP, 500, ACUM - (3 - i) * ORA); SR.noteazaScriere(rar, RAP, false, ACUM - (3 - i) * ORA, { status: 500 }); }
  assert.equal(SR.pas5xx(rar, ACUM).cadere.length, 0, "o dată pe oră: alerta 5xx a rutei nu vede un șir");
  assert.deepEqual(SR.pasScrieri(rar, ACUM).cazute.map((x) => [x.actiune, x.status, x.n, x.motiv]), [["raport", 500, 4, "HTTP 500"]], "acțiunea rară: plasa vorbește");
  const des = {};
  for (let i = 0; i < 4; i++) SR.noteazaScriere(des, RAP, true, ACUM - (10 - i) * ORA);
  for (let m = 0; m <= 180; m += 5) { SR.noteazaRaspuns(des, RAP, 500, ACUM - 3 * ORA + m * 60000); SR.noteazaScriere(des, RAP, false, ACUM - 3 * ORA + m * 60000, { status: 500 }); }
  assert.equal(SR.pas5xx(des, ACUM).cadere.length, 1, "la 5 minute: alerta 5xx a rutei");
  assert.deepEqual(SR.pasScrieri(des, ACUM).cazute, [], "… iar plasa tace (o pană, o voce)");
  const z = {}, ZIL = "/api/istoric-bot?action=risc";
  for (let i = 0; i < 4; i++) SR.noteazaScriere(z, ZIL, true, ACUM - (10 - i) * ZI);
  for (let i = 0; i < 5; i++) SR.noteazaScriere(z, ZIL, false, ACUM - 2 * ZI + i * ORA, { status: 403, message: "Origine refuzata" });
  assert.deepEqual(SR.pasScrieri(z, ACUM).cazute, [], "zilnică: 2 zile nu ajung");
  assert.equal(SR.pasScrieri(z, ACUM + ZI).cazute.length, 1, "la 3 zile: da");
  const nou = {}, NOU = "/api/istoric-bot?action=noua";
  for (let i = 0; i < 3; i++) SR.noteazaScriere(nou, NOU, false, ACUM + i * 20 * 60000, { status: 400, message: "x" });
  assert.equal(SR.pasScrieri(nou, ACUM + ORA).cazute.length, 1, "fără nicio reușită (ritm necunoscut): pragul de 1 h");
  const doua = {};
  for (let i = 0; i < 2; i++) SR.noteazaScriere(doua, NOU, false, ACUM + i * ORA, { status: 400, message: "x" });
  assert.deepEqual(SR.pasScrieri(doua, ACUM + 5 * ZI).cazute, [], "două încercări nu ajung, oricât ar trece");
  SR.noteazaScriere(doua, NOU, true, ACUM + 6 * ZI);
  assert.deepEqual(SR.pasScrieri(doua, ACUM + 6 * ZI).revenite, [], "„a revenit” doar după un episod anunțat");
  assert.deepEqual(SR.pasScrieri({}, ACUM), { cazute: [], revenite: [] });
});
await test("🔑 P22 colectorul: trimite notează rezultatul fiecărei scrieri (refuzul local poartă „local”); tura sănătății trimite „🩺” cu acțiunile căzute; mesajul pe 2 rânduri, primul ≤ 160 de semne", () => {
  const col = citeste("scripts", "colector.mjs"), f = col.slice(col.indexOf("function trimite(cale, corp) {"), col.indexOf("// v100.40 (audit 30.09): Discord refuzat"));
  assert.match(f, /return cere\(cale, \{ method: "POST", body, headers: \{ "content-type": "application\/json", origin: BAZA \} \}\)\.then\(\(r\) => \{ SR\.noteazaScriere\(sanatate\(\), cale, true, Date\.now\(\)\); return r; \}, \(e\) => \{ SR\.noteazaScriere\(sanatate\(\), cale, false, Date\.now\(\), e\); throw e; \}\);/);
  assert.match(f, /\{ status: 413, cod: "Corp prea mare", local: true \}/);
  const iS = col.indexOf("async function turaSanatate() {"), s = col.slice(iS, col.indexOf("// v101.166 (I-831)", iS));
  assert.ok(iS > 0 && s.length > 200, "tura sănătății găsită: " + s.length);
  assert.match(s, /const st = sanatate\(\), acum = Date\.now\(\), p = SR\.pas5xx\(st, acum\), t = SR\.pasTure\(st, acum\), w = SR\.pasScrieri\(st, acum, \{ citireRea: !!meta\(\)\.citireRea \}\);/);
  assert.match(s, /if \(!\(p\.cadere\.length \|\| p\.revenit\.length \|\| t\.cazute\.length \|\| t\.revenite\.length \|\| w\.cazute\.length \|\| w\.revenite\.length\)\) return;/, "fără asta, căderile marcate „anunțat” s-ar pierde");
  assert.match(s, /if \(w\.cazute\.length\) \{ jurnal\("sanatate: scrieri refuzate la rând - " \+ w\.cazute\.map\(\(x\) => x\.actiune \+ " \(" \+ x\.status \+ "\)"\)\.join\(", "\)\); await trimiteAlerta\(MesajeColector\.scrieriCazute\(w\.cazute\), null, "sanatate-scrieri"\); \}/);
  assert.match(s, /if \(w\.revenite\.length\) \{ jurnal\("sanatate: scrierile trec iar - " \+ w\.revenite\.map\(\(x\) => x\.actiune\)\.join\(", "\)\); await trimiteAlerta\(MesajeColector\.scrieriRevenite\(w\.revenite\), null, "sanatate-scrieri"\); \}/);
  const m = MCOL.scrieriCazute([{ actiune: "perechiCorectie", de: Date.UTC(2026, 11, 5, 7), n: 4, status: 400, motiv: "Lipsesc estimarile", ore: 3 }]);
  assert.equal(m.nivel, "atentie"); assert.equal(m.cheie, "sanatate-scrieri"); assert.equal(m.titlu, "🩺 colectorul: „perechiCorectie” nu mai intră în Radar");
  assert.equal(m.mesaj, "Serverul nu primește pachetul perechiCorectie de la 05.12 09:00 (4 încercări, HTTP 400: Lipsesc estimarile): ce arată el în Radar rămâne vechi.\n👉 Aș citi cauza în jurnalul colectorului de pe VPS, C:\\Users\\Cimin\\crypto\\data\\colector.log.");
  const lung = MCOL.scrieriCazute([{ actiune: "verdicteCalibrareLunga", de: Date.UTC(2026, 11, 5, 7), n: 21, status: 400, motiv: "Camp necunoscut in pachet: " + "x".repeat(200), ore: 3 }]);
  assert.ok(lung.mesaj.split("\n")[0].length <= 160, "motivul lung se taie, coada rămâne: " + lung.mesaj.split("\n")[0].length); assert.match(lung.mesaj.split("\n")[0], /…\): ce arată el în Radar rămâne vechi\.$/);
  const m2 = MCOL.scrieriCazute([{ actiune: "a", de: 1, n: 3, status: 400, motiv: "x", ore: 2 }, { actiune: "b", de: 2, n: 5, status: 403, motiv: "y", ore: 4 }]);
  assert.equal(m2.titlu, "🩺 colectorul: 2 pachete nu mai intră în Radar"); assert.match(m2.mesaj, /: ce arată ele în Radar rămâne vechi\.\n👉 /);
  /* mai multe: nume + cod, cel mai vechi început o dată, „și încă N” în loc de un cuvânt tăiat la mijloc („risc de…”) */
  const T5 = Date.UTC(2026, 11, 5, 7), m3 = MCOL.scrieriCazute([{ actiune: "raport", de: T5 - 3 * ORA, n: 3, status: 400, motiv: "x", ore: 3 }, { actiune: "t212·idei", de: T5 - 2 * ORA, n: 6, status: 403, motiv: "y", ore: 2 }, { actiune: "risc", de: T5 - 80 * ORA, n: 4, status: 500, motiv: "HTTP 500", ore: 80 }]);
  assert.equal(m3.mesaj.split("\n")[0], "Serverul nu primește 3 pachete: raport (HTTP 400), t212·idei (HTTP 403), risc (HTTP 500), cel mai vechi de la 02.12 01:00: ce arată ele în Radar rămâne vechi.");
  const m9 = MCOL.scrieriCazute(Array.from({ length: 9 }, (_, i) => ({ actiune: "verdicteCalibrare" + i, de: T5 - ORA, n: 3, status: 400, motiv: "x", ore: 1 })));
  assert.ok(m9.mesaj.split("\n")[0].length <= 160, "9 pachete: " + m9.mesaj.split("\n")[0].length); assert.match(m9.mesaj.split("\n")[0], /\(HTTP 400\) și încă \d+ pachete, cel mai vechi de la 05\.12 08:00: ce arată ele în Radar rămâne vechi\.$/); assert.doesNotMatch(m9.mesaj, /…/);
  const r = MCOL.scrieriRevenite([{ actiune: "perechiCorectie", ore: 5 }]);
  assert.equal(r.nivel, "info"); assert.equal(r.doarRadar, true); assert.equal(r.titlu, "🩺 colectorul: „perechiCorectie” intră iar în Radar");
  assert.equal(r.mesaj, "Serverul confirmă iar pachetul, după 5 h fără confirmare.", "neutru: episodul poate fi un refuz sau o expirare (revizia D)");
  assert.equal(MCOL.scrieriRevenite([{ actiune: "a", ore: 2 }, { actiune: "b", ore: 7 }]).mesaj, "Serverul confirmă iar pachetele, după cel mult 7 h fără confirmare.");
  const g = citeste("scripts", "lib", "garda-alerte.mjs");
  assert.match(g, /co\("o scriere refuzată la rând", "scrieriCazute", MC\.scrieriCazute\(/); assert.match(g, /co\("scrierile trec iar", "scrieriRevenite", MC\.scrieriRevenite\(/);
});
/* Harta I-993 (fluxul wf_69ae11e7-fe9, 05.12), golurile G1–G5 ale plasei, verificate pe cod înainte: fiecare probă de aici pica pe codul de la 07:44 */
await test("🔑 P28 plasa nu aruncă pe o stare stricată (G1): altfel tura sănătății cădea DUPĂ ce pas5xx și pasTure își marcaseră căderile „anunțat” ⇒ mesajele lor pierdute definitiv", () => {
  for (const s of [{ scrieri: "x" }, { scrieri: { raport: null } }, { scrieri: [] }, { scrieri: { raport: "x", risc: 5 } }]) assert.doesNotThrow(() => SR.pasScrieri(s, ACUM), JSON.stringify(s));
  assert.deepEqual(SR.pasScrieri(null, ACUM), { cazute: [], revenite: [] });
  const st = { scrieri: { raport: null } };
  for (let m = 0; m <= 40; m += 5) SR.noteazaRaspuns(st, RAP, 500, ACUM - 40 * 60000 + m * 60000);
  assert.equal(SR.pas5xx(st, ACUM).cadere.length, 1, "5xx anunțat (și marcat)");
  assert.deepEqual(SR.pasScrieri(st, ACUM), { cazute: [], revenite: [] }, "… iar plasa nu aruncă după el");
  assert.ok(!("raport" in st.scrieri), "intrarea stricată ștearsă");
  const t = { scrieri: "x" }; for (let i = 0; i < 3; i++) SR.noteazaScriere(t, RAP, false, ACUM - (2 - i) * ORA, e400);
  assert.equal(t.scrieri.raport && t.scrieri.raport.n, 3, "notarea pe o stare stricată o reface, nu pică tăcut");
  const u = { scrieri: { raport: "x" } }; SR.noteazaScriere(u, RAP, false, ACUM, e400); assert.equal(u.scrieri.raport.n, 1, "intrarea stricată, refăcută la notare");
});
await test("🔑 P29 plasa (G2): o scriere care expiră la rând (TimeoutError / AbortError, fără status) se numără „fără răspuns la timp” - serverul viu care nu răspunde nu e „serverul oprit”; conexiunea refuzată rămâne afară; textul fără „HTTP 0”", () => {
  const st = {}, ex = (name) => Object.assign(new Error("The operation was aborted"), { name });
  for (let i = 0; i < 6; i++) SR.noteazaScriere(st, RAP, true, ACUM - (10 - i) * ORA);
  for (let i = 3; i >= 0; i--) SR.noteazaScriere(st, RAP, false, ACUM - i * ORA, ex(i % 2 ? "TimeoutError" : "AbortError"));
  const c = SR.pasScrieri(st, ACUM).cazute;
  assert.deepEqual(c.map((x) => [x.actiune, x.status, x.n, x.motiv]), [["raport", 0, 4, "fără răspuns la timp"]]);
  /* revizia scepticului (D): la expirare cererea poate să fi ajuns ⇒ „nu confirmă” și „poate fi vechi” (titlul la fel); și pe rândul cu mai multe
     pachete: toate expirate ⇒ „nu confirmă”, amestecate ⇒ „nu primește sau nu confirmă” (cel puțin unul refuzat sigur ⇒ „rămâne vechi”) */
  const m1 = MCOL.scrieriCazute(c);
  assert.equal(m1.titlu, "🩺 colectorul: serverul nu confirmă „raport”");
  assert.equal(m1.mesaj.split("\n")[0], "Serverul nu confirmă pachetul raport de la 04.12 16:26 (4 încercări, fără răspuns la timp): ce arată el în Radar poate fi vechi.");
  const exp2 = MCOL.scrieriCazute([c[0], Object.assign({}, c[0], { actiune: "risc", de: ACUM - ORA, n: 3, ore: 1 })]);
  assert.equal(exp2.titlu, "🩺 colectorul: serverul nu confirmă 2 pachete");
  assert.equal(exp2.mesaj.split("\n")[0], "Serverul nu confirmă 2 pachete: raport (fără răspuns), risc (fără răspuns), cel mai vechi de la 04.12 16:26: ce arată ele în Radar poate fi vechi.");
  const mix = MCOL.scrieriCazute([c[0], { actiune: "risc", de: ACUM - ORA, n: 3, status: 400, motiv: "x", ore: 1 }]);
  assert.equal(mix.titlu, "🩺 colectorul: 2 pachete refuzate sau neconfirmate");
  assert.equal(mix.mesaj.split("\n")[0], "Serverul nu primește sau nu confirmă 2 pachete: raport (fără răspuns), risc (HTTP 400), cel mai vechi de la 04.12 16:26: ce arată ele în Radar rămâne vechi.");
  const ref = {}; for (let i = 0; i < 6; i++) SR.noteazaScriere(ref, RAP, false, ACUM - i * ORA, Object.assign(new Error("fetch failed"), { name: "TypeError" }));
  assert.deepEqual(SR.pasScrieri(ref, ACUM + ZI).cazute, [], "conexiunea refuzată: pe „serverul nu răspunde”, nu aici");
  /* (găsit pe drum, aceeași clasă ca la santinelă) mai multe pachete cu numele de 40 de semne (cât lasă cheia rutei): rândul rămâne sub 160 */
  const m40 = MCOL.scrieriCazute(Array.from({ length: 9 }, (_, i) => ({ actiune: "a".repeat(38) + String(i).padStart(2, "0"), de: ACUM - ORA, n: 3, status: 400, motiv: "x", ore: 1 }))).mesaj.split("\n")[0];
  assert.ok(m40.length <= 160, m40.length + " " + m40);
});
/* revizia scepticului (A): P30 de dinainte era lunar și nu chema pasScrieri între notări - o lume pe care colectorul n-o atinge (curățenia de 30 de
   zile ștergea ritmul lunar de fiecare dată). Cazul real e raportul de duminică (colector.mjs, turaRaport): reîncercat la fiecare tură doar duminica
   de la 20:00, ritmul lui e de 7 zile ⇒ fără plafon, primul mesaj ar fi venit după 3 × 7 = 21 de zile */
await test("🔑 P30 plasa (G3): pragul are plafon de 72 h - raportul de duminică refuzat (ritm de 7 zile) vorbește după 3 zile, nu după 21; pasul chemat la fiecare tură, ca în colector; un singur mesaj", () => {
  const st = {}, DUM = Date.UTC(2026, 10, 1, 18), cazute = [];   /* duminică 01.11.2026, 20:00 ora României */
  const pas = (t) => { for (const x of SR.pasScrieri(st, t).cazute) cazute.push([x.actiune, x.status, Math.round((t - DUM) / ORA)]); };
  for (let s = 0; s < 6; s++) { const t = DUM + s * 7 * ZI; SR.noteazaScriere(st, RAP, true, t); for (let h = 0; h < 7 * 24; h++) pas(t + h * ORA); }
  const T = DUM + 6 * 7 * ZI;   /* a 7-a duminică: refuzat la fiecare tură (un minut), 20:00–23:59 */
  for (let m = 0; m < 240; m++) { SR.noteazaScriere(st, RAP, false, T + m * 60000, e400); pas(T + m * 60000); }
  for (let h = 4; h < 30 * 24; h++) pas(T + h * ORA);
  assert.deepEqual(cazute, [["raport", 400, 6 * 7 * 24 + 72]], "un mesaj, la 72 h după prima cădere: " + JSON.stringify(cazute));
  assert.equal(SR.PRAG_SCRIERE_MAX_MS, 72 * ORA);
});
await test("🔑 P31 plasa (G4): parola respinsă (AUTH_*: 401 / 429) NU intră - are alerta ei („authRespins”, la 3 minute, repetată la 3 h); un 403 obișnuit intră", () => {
  const st = {}, alt = {};
  for (let i = 0; i < 6; i++) { SR.noteazaScriere(st, RAP, true, ACUM - (12 - i) * ORA); SR.noteazaScriere(alt, RAP, true, ACUM - (12 - i) * ORA); }
  for (let i = 5; i >= 0; i--) {
    SR.noteazaScriere(st, RAP, false, ACUM - i * ORA, Object.assign(new Error("Neautorizat"), { status: 401, cod: "AUTH_INVALID" }));
    SR.noteazaScriere(st, RAP, false, ACUM - i * ORA, Object.assign(new Error("HTTP 429 AUTH_RATE_LIMITED"), { status: 429 }));
    SR.noteazaScriere(alt, RAP, false, ACUM - i * ORA, { status: 403, message: "Origine refuzata" });
  }
  assert.deepEqual(SR.pasScrieri(st, ACUM).cazute, []); assert.equal(SR.pasScrieri(alt, ACUM).cazute.length, 1);
});
await test("🔑 P32 plasa (G5): clasamentul NU intră - are alerta lui (3 ture picate ⇒ „Clasamentul pieței nu ajunge pe server”, reîncercat la 10 min); alte acțiuni, da", () => {
  const st = {}, CL = "/api/istoric-bot?action=clasament";
  for (let i = 0; i < 6; i++) { SR.noteazaScriere(st, CL, true, ACUM - (12 - i) * ORA); SR.noteazaScriere(st, RAP, true, ACUM - (12 - i) * ORA); }
  for (let i = 3; i >= 0; i--) { SR.noteazaScriere(st, CL, false, ACUM - i * ORA, e400); SR.noteazaScriere(st, RAP, false, ACUM - i * ORA, e400); }
  assert.deepEqual(SR.pasScrieri(st, ACUM).cazute.map((x) => x.actiune), ["raport"]);
  assert.ok(SR.SCRIERI_CU_ALERTA_PROPRIE && SR.SCRIERI_CU_ALERTA_PROPRIE.has("clasament"));
});
/* Revizia scepticului I-993 (05.12, fiecare punct văzut pe cod întâi): mesajele turei de sănătate (cheile „sanatate-5xx / -ture / -scrieri” din
   colector.mjs, turaSanatate) cădeau sub regula repetărilor (aceeași cheie sub 24 h, fără escaladare ⇒ doar Radar): a doua tură căzută în aceeași
   zi, alta decât prima, nu mai ajungea pe telefon; la scrieri, și o cursă la granița de 24 h. Precedentul: I-943 a scos din regulă cheia
   „colector”, cu același motiv - sănătatea își are pragurile ei („o dată pe episod”, cel mult un mesaj de scrieri pe zi) */
await test("🔑 P36 (I-993) sănătatea colectorului ajunge mereu pe Discord: a doua cădere din aceeași zi (altă tură, altă rută, altă scriere) nu mai rămâne doar în Radar; cheile se iau chiar din tura sănătății", () => {
  const col = citeste("scripts", "colector.mjs"), iS = col.indexOf("async function turaSanatate() {"), s = col.slice(iS, col.indexOf("// v101.166 (I-831)", iS));
  const chei = [...new Set([...s.matchAll(/, null, "(sanatate-[a-z0-9-]+)"\);/g)].map((x) => x[1]))].sort();
  assert.deepEqual(chei, ["sanatate-5xx", "sanatate-scrieri", "sanatate-ture"]);
  for (const k of chei) {
    const st = {}, m = { nivel: "atentie", cheie: k, titlu: "🩺 colectorul: tura „cazuri” nu mai reușește" };
    assert.equal(POL.mereuPeDiscord(k, m), true, k);
    assert.equal(POL.repetare(st, m, k, null, ACUM), false, "prima: " + k);
    assert.equal(POL.repetare(st, m, k, null, ACUM + 5 * ORA), false, "a doua, după 5 h: " + k);
    assert.equal(POL.repetare(st, m, k, null, ACUM + 24 * ORA - 4000), false, "la granița de 24 h: " + k);
  }
  /* martorul: o cheie obișnuită rămâne sub regula repetărilor */
  const st = {}, m = { nivel: "atentie", titlu: "Consilierul" };
  assert.equal(POL.repetare(st, m, "consilier-x", "B1", ACUM), false); assert.equal(POL.repetare(st, m, "consilier-x", "B1", ACUM + 5 * ORA), true);
});
/* (B) simetria lui G1: pas5xx și pasTure aruncau și ele pe o stare stricată (rute:{x:null} ⇒ „reading 'revenit'”, rute:"x" ⇒ „Cannot delete
   property '0'”, ture:{x:null} ⇒ „reading 'revenita'”). pas5xx e primul în tura sănătății: un st.rute stricat oprea toată tura, la fiecare
   trecere; un st.ture stricat pierdea ce marcase deja pas5xx „anunțat”. La fel notările: noteazaTura nu e prinsă de niciun try la chemare
   (colector.mjs: în catch-ul turelor și în .catch-ul frânei), deci o aruncare acolo ieșea din tură */
await test("🔑 P37 (I-993) pas5xx, pasTure și notările lor nu aruncă pe o stare stricată (simetric cu G1): intrarea stricată pleacă, cea bună se anunță, notarea reface starea", () => {
  for (const s of [{ rute: "x" }, { rute: { x: null } }, { rute: [] }, { rute: { x: "y", z: 5 } }, { ture: "x" }, { ture: { x: null } }, { ture: [] }, { ture: { x: "y", z: 5 } }]) {
    assert.doesNotThrow(() => SR.pas5xx(s, ACUM), "pas5xx " + JSON.stringify(s)); assert.doesNotThrow(() => SR.pasTure(s, ACUM), "pasTure " + JSON.stringify(s));
  }
  assert.deepEqual(SR.pas5xx(null, ACUM), { cadere: [], revenit: [] }); assert.deepEqual(SR.pasTure(null, ACUM), { cazute: [], revenite: [] });
  const st = { rute: { stricata: null }, ture: { stricata: "x" } };
  for (let m = 0; m <= 40; m += 5) SR.noteazaRaspuns(st, RAP, 500, ACUM - 40 * 60000 + m * 60000);
  SR.noteazaTura(st, "cazuri", false, ACUM - 25 * ORA, "fetch failed");
  assert.deepEqual(SR.pas5xx(st, ACUM).cadere.map((x) => x.ruta), ["istoric-bot·raport"], "ruta bună se anunță"); assert.ok(!("stricata" in st.rute), "cea stricată pleacă");
  assert.deepEqual(SR.pasTure(st, ACUM).cazute.map((x) => x.tura), ["cazuri"]); assert.ok(!("stricata" in st.ture));
  const t = { rute: "x", ture: "y" }, u = { rute: { "istoric-bot·raport": 5 }, ture: { cazuri: "z" } };
  for (const s of [t, u]) {
    assert.doesNotThrow(() => SR.noteazaRaspuns(s, RAP, 500, ACUM), JSON.stringify(s)); assert.doesNotThrow(() => SR.noteazaTura(s, "cazuri", false, ACUM, "x"), JSON.stringify(s));
    assert.equal(s.rute["istoric-bot·raport"].n, 1, "notarea reface ruta"); assert.equal(s.ture.cazuri.n, 1, "notarea reface tura");
  }
  assert.equal(SR.noteazaTura(null, "cazuri", true, ACUM), null, "o notare pe nimic nu aruncă");
  /* revizia finală (05.12): și starea întreagă a sănătății, în colector (alerte-stare.json, „sanatate”): o listă sau un text ⇒ refăcută {}, nu
     păstrată (pas5xx / pasTure / pasScrieri ar fi întors gol pentru totdeauna, iar JSON-ul listei pierde câmpurile scrise pe ea) */
  const fSan = (citeste("scripts", "colector.mjs").match(/\nfunction sanatate\(\) \{[^\r\n]*?\}(?=\s*(\/\*[^\r\n]*)?\r?\n)/) || [""])[0];
  assert.ok(fSan, "function sanatate() pe un rând în colector");
  for (const [v, nou] of [[[], true], ["x", true], [5, true], [null, true], [undefined, true], [{ rute: {} }, false]]) {
    const M = { sanatate: v }, r = new Function("meta", fSan + "\nreturn sanatate();")(() => M);
    assert.ok(r && typeof r === "object" && !Array.isArray(r), JSON.stringify(v)); assert.equal(M.sanatate, r, "ținută în meta"); if (!nou) assert.equal(r, v, "starea bună rămâne aceeași"); else assert.deepEqual(r, {});
  }
  /* mutațiile 95 / 97: o listă în locul hărții e tot stare stricată - intrările ei (cu nume „0”) nu se anunță, nici ca rută, nici ca tură */
  const cad = { de: ACUM - 60 * 60000, n: 40, ultim: ACUM - 60000, status: 500, anuntat: false }, tc = { de: ACUM - 30 * ORA, n: 9, motiv: "x", anuntat: false };
  assert.deepEqual(SR.pas5xx({ rute: [cad] }, ACUM), { cadere: [], revenit: [] }, "rute ca listă"); assert.deepEqual(SR.pasTure({ ture: [tc] }, ACUM), { cazute: [], revenite: [] }, "ture ca listă");
  assert.equal(SR.pas5xx({ rute: { r: Object.assign({}, cad) } }, ACUM).cadere.length, 1, "aceeași intrare, într-o hartă, se anunță (proba de control)"); assert.equal(SR.pasTure({ ture: { t: Object.assign({}, tc) } }, ACUM).cazute.length, 1);
});
/* (H) hotărârea, scrisă: o scriere refuzată de limita de ritm a serverului (429 RATE_LIMITED, fără AUTH_) SE numără. „Trece singură, nu e cădere”
   (sanatate-colector.mjs) e spus despre citirea boților; la scrieri, pragul (≥ 3 încercări și ≥ 1 h / 3 × ritmul) lasă deja să treacă o limită
   scurtă, iar una care ține peste prag înseamnă un pachet care nu ajunge. Pe MAU, 19.10–06.11: 2 RATE_LIMITED, niciunul la rând */
await test("P38 (I-993) plasa: 429 RATE_LIMITED fără AUTH_ - o limită scurtă nu sună (nici „a revenit”), una care ține peste prag da, cu HTTP 429; parola respinsă rămâne afară (P31)", () => {
  const st = {}, rl = Object.assign(new Error("HTTP 429 RATE_LIMITED"), { status: 429 });
  for (let i = 0; i < 6; i++) SR.noteazaScriere(st, RAP, true, ACUM - (12 - i) * ORA);
  SR.noteazaScriere(st, RAP, false, ACUM - 10 * 60000, rl); SR.noteazaScriere(st, RAP, false, ACUM - 5 * 60000, rl);
  assert.deepEqual(SR.pasScrieri(st, ACUM), { cazute: [], revenite: [] }, "două refuzuri în 10 minute: nimic");
  SR.noteazaScriere(st, RAP, true, ACUM); assert.deepEqual(SR.pasScrieri(st, ACUM), { cazute: [], revenite: [] }, "trecută singură: nici „a revenit”");
  for (let i = 4; i >= 0; i--) SR.noteazaScriere(st, RAP, false, ACUM + (10 - i) * ORA, rl);
  assert.deepEqual(SR.pasScrieri(st, ACUM + 10 * ORA).cazute.map((x) => [x.actiune, x.status, x.n]), [["raport", 429, 5]], "ține de 4 h (pragul: 3 h): un mesaj");
});
/* (E) o pană, o voce: un server agățat (citirea boților și scrierile expiră) are deja vocea „nu pot citi boții” (colector.mjs, citireRea: la 10 min,
   repetată la 3 h). Expirările scrierilor nu mai vorbesc a doua oară cât citirea pică: rămân nemarcate și vorbesc după, dacă citirea revine și
   ele tot nu trec. Un refuz (4xx / 5xx) e altă pană și vorbește oricum */
await test("🔑 P39 (I-993) o pană, o voce: cât citirea boților pică, scrierile EXPIRATE tac fără să fie marcate; după revenirea citirii vorbesc; un refuz 4xx vorbește oricum; colectorul dă pasului starea citirii", () => {
  const st = {}, ex = Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" });
  for (let i = 0; i < 6; i++) SR.noteazaScriere(st, RAP, true, ACUM - (12 - i) * ORA);
  for (let i = 4; i >= 0; i--) SR.noteazaScriere(st, RAP, false, ACUM - i * ORA, ex);
  assert.deepEqual(SR.pasScrieri(st, ACUM, { citireRea: true }).cazute, [], "serverul agățat: vorbește doar citirea boților");
  assert.equal(st.scrieri.raport.anuntat, false, "nemarcată: nu se pierde");
  assert.deepEqual(SR.pasScrieri(st, ACUM + 10 * 60000, { citireRea: false }).cazute.map((x) => [x.actiune, x.status]), [["raport", 0]], "citirea a revenit, scrierea tot nu: acum vorbește");
  const s4 = {}; for (let i = 0; i < 6; i++) SR.noteazaScriere(s4, RAP, true, ACUM - (12 - i) * ORA);
  for (let i = 4; i >= 0; i--) SR.noteazaScriere(s4, RAP, false, ACUM - i * ORA, e400);
  assert.equal(SR.pasScrieri(s4, ACUM, { citireRea: true }).cazute.length, 1, "un refuz 4xx e altă pană: vorbește");
  assert.deepEqual(SR.pasScrieri(st, ACUM + ORA), { cazute: [], revenite: [] }, "fără al treilea argument: ca înainte (anunțată deja)");
  const col = citeste("scripts", "colector.mjs"), iS = col.indexOf("async function turaSanatate() {"), s = col.slice(iS, col.indexOf("// v101.166 (I-831)", iS));
  assert.match(s, /w = SR\.pasScrieri\(st, acum, \{ citireRea: !!meta\(\)\.citireRea \}\);/);
});
/* Cerința din backlog („Pagina trebuie să arate eroarea, nu să crape”; revizia scepticului): pe pagină, estimarea perechilor apare doar ca motiv de
   atenție în Consilier („Gridul încheie X perechi pe zi; fișa aștepta Y”). Cu citirea picată (citit:false sau cererea căzută), motivul dispărea fără
   urmă. Acum „Restul” spune că verificarea n-a rulat; verdictul și motivele rămân neschimbate */
const NECITIT = { titlu: "Verificarea perechilor n-a rulat", text: "Estimarea perechilor nu s-a putut citi de pe server, deci nu pot spune dacă gridul încheie sub jumătate din perechile așteptate. Încerc iar peste 10 minute." };
await test("🔑 P40 (I-993) pagina: estimarea perechilor necitită (citit:false sau cererea picată) ⇒ „Verificarea perechilor n-a rulat” în „Restul” Consilierului, verdictul neschimbat; golul adevărat și ruta veche nu o spun", async () => {
  const app = cuTablou(citeste("public", "app.js")), i0 = app.indexOf("var tbPerechi={"), f = app.slice(i0, app.indexOf("function tbPerechiPt(", i0));
  assert.ok(i0 > 0 && f.length > 100, "felia tbPerechi");
  const stare = async (r0) => {
    const c = { getJSON: (u) => /perechiEst/.test(u) ? (r0 instanceof Error ? Promise.reject(r0) : Promise.resolve(r0)) : Promise.resolve({ corectie: {} }) };
    vm.createContext(c); vm.runInContext(f + ";tbPerechiAdu();", c); await new Promise((r) => setTimeout(r, 20)); return JSON.parse(JSON.stringify(vm.runInContext("tbPerechi", c)));
  };
  assert.equal((await stare({ est: {}, citit: false })).citit, false, "citirea KV picată");
  assert.equal((await stare(new Error("HTTP 500"))).citit, false, "cererea picată");
  assert.equal((await stare({ est: {}, citit: true, gol: true })).citit, true, "gol de-adevăratelea");
  assert.equal((await stare({ est: { "1": { peZi: 2 } } })).citit, true, "ruta veche, fără câmpul citit");
  assert.match(citeste("public", "lib", "tablou-consilier.js"), /perechi:tbPerechiPt\(b\),[^\n]*\n\s*perechiNecitit:typeof tbPerechi!=="undefined"&&tbPerechi\.citit===false,/);
  const ctx = { TextRo: globalThis.TextRo }; vm.createContext(ctx);
  for (const fn of ["grid-calcul.js", "tablou-extra.js", "alerte.js", "scenariu.js", "directie.js", "sfaturi.js", "semnale-bot.js", "consiliu.js", "probabilitati.js", "grafic-bot.js"]) vm.runInContext(lib(fn), ctx, { filename: fn });
  const C = vm.runInContext("Consiliu", ctx), x = (o) => Object.assign({ sm: { nivel: "tine", cod: "tine", motiv: "nimic nu cere o mișcare", faCe: "L-aș lăsa să lucreze." }, concret: [], sfaturi: [], consilier: [], socoteala: {} }, o);
  const pl = (v) => JSON.parse(JSON.stringify(v)), fara = pl(C.alcatuieste(x())), cu = pl(C.alcatuieste(x({ perechiNecitit: true })));
  assert.deepEqual(cu.rest.filter((r) => r.titlu === NECITIT.titlu), [NECITIT]);
  assert.equal(fara.rest.some((r) => r.titlu === NECITIT.titlu), false);
  assert.equal(cu.nivel, fara.nivel); assert.deepEqual(cu.motive, fara.motive); assert.equal(cu.titlu, fara.titlu);
});
/* I-993 (5) (05.12): clasamentul (de unde vin „Pe ce aș porni”, „Ce aș cumpăra azi”, „Idei de azi”) stătea pe plafonul implicit de 64 KB la ~74%
   (KV din 04.12: 47,4 KB), chiar sub pragul alertei de 75%, fără nicio tăiere după mărime; pe 29.10 un câmp nou l-a dus peste 64 KB și pagina a
   rămas o zi fără clasament. Plafonul lui în tabel, ca la caderi / directie: 128 KB (47,4 KB = 37%) */
await test("🔑 P18 plafonul clasamentului: 128 KB în tabelul comun (ruta și colectorul); clasamentul de azi (47,4 KB) stă sub pragul alertei; starea clasamentului rămâne pe implicit", () => {
  assert.equal(plafonIstoricBot("clasament"), 131072); assert.equal(plafonIstoricBot("clasamentStare"), 65536, "starea turelor: neatinsă");
  const v = MC.verificaCorp("/api/istoric-bot?action=clasament", Math.round(47.4 * 1024));
  assert.equal(v.prea, false); assert.equal(v.aproape, false, "47,4 KB din 128 KB: " + v.text);
  assert.equal(MC.verificaCorp("/api/istoric-bot?action=clasament", 70000).prea, false, "68,4 KB (ca pe 29.10) încape acum");
});
await test("🔑 P17 colectorul: trimite anunță „peste plafon” (cheia „acțiune:prea” pe disc, separată de „aproape”) ÎNAINTE de refuz; tura de perechi își notează reușita și căderea în sănătate (ca celelalte 12 ture)", () => {
  const col = citeste("scripts", "colector.mjs"), f = col.slice(col.indexOf("function trimite(cale, corp) {"), col.indexOf("// v100.40 (audit 30.09): Discord refuzat"));
  assert.match(f, /if \(v && v\.prea\) \{ if \(deAnuntatPrea\(v, marimeVazuta\(\)\[v\.actiune \+ ":prea"\], Date\.now\(\)\)\) \{ marimeVazuta\(\)\[v\.actiune \+ ":prea"\] = Date\.now\(\); try \{ scrieAtomic\(MARIME_FIS, marimeAnuntata\); \} catch \{\} jurnal\("corp PESTE plafon:", v\.text\); anuntaMesaj\(mesajPrea\(v\)\)\.catch\(\(e\) => jurnal\("alerta plafon", e\.message\)\); \}/);
  assert.ok(f.indexOf("deAnuntatPrea(") < f.indexOf("return Promise.reject("), "anunțul înaintea refuzului");
  assert.match(col, /import \{ verificaCorp, deAnuntatAproape, mesajAproape, deAnuntatPrea, mesajPrea \} from "\.\/lib\/marime-corp\.mjs";/);
  const i0 = col.indexOf("async function turaPerechi() {"), t = col.slice(i0, col.indexOf("// v101.69 (el: „fă 5”)", i0));
  assert.match(t, /await trimite\("\/api\/istoric-bot\?action=perechiCorectie", \{ corectie \}\);\n\s+SR\.noteazaTura\(sanatate\(\), "perechi", true, Date\.now\(\)\);/);
  assert.match(t, /\} catch \(e\) \{ jurnal\("perechi ESEC", SR\.motivEroare\(e\)\); SR\.noteazaTura\(sanatate\(\), "perechi", false, Date\.now\(\), SR\.motivEroare\(e\)\); perechiLa = Date\.now\(\) - 50 \* 60000; \}/);
});

/* ── (2) acțiunile tokenizate cu numele ≠ baza ── */
await test("🔑 P5 GridClasament.nuCryptoDupaBaza pe lista Pionex de azi: ANT (baza ANTX) + 3SOXXX și 8SNDKX (deja scoase altfel); nicio monedă (0G, 2Z, DATA, EDEN, LIT, PUMP, numele chinezești)", () => {
  const { G, GC } = proaspete();
  assert.deepEqual(GC.nuCryptoDupaBaza(FIX), ["3SOXXX", "8SNDKX", "ANT"]);
  assert.equal(G.eCrypto("ANT_USDT_PERP"), true, "funcția doar spune, nu învață");
  assert.deepEqual(GC.nuCryptoDupaBaza([{ symbol: "AVA_USDT_PERP", baseCurrency: "AVAX", quotePrecision: 2 }, { symbol: "FOO_USDT_PERP", baseCurrency: "FOOX", quotePrecision: 4 },
    { symbol: "BAR_USDT_PERP", baseCurrency: "BARX", quotePrecision: 2 }, { symbol: "BARX_USDT_PERP", baseCurrency: "BARX", quotePrecision: 2 }, { symbol: "QQ_USDT", baseCurrency: "QQQX", quotePrecision: 2 },
    { symbol: "GLD_USDT_PERP", baseCurrency: "XAUT", quotePrecision: 2 }, null, {}, { symbol: "Z_USDT_PERP" }, { symbol: "Y_USDT_PERP", baseCurrency: "ab-c", quotePrecision: 2 }]), ["BAR", "GLD"],
    "baza crypto cu X (AVAX) sau cu prețul la 4 zecimale rămâne; baza cu formă de acțiune sau din lista scrisă (aurul XAUT) iese; numele = baza, spotul, gunoiul: nimic");
  assert.deepEqual(GC.nuCryptoDupaBaza(null), []); assert.deepEqual(GC.nuCryptoDupaBaza("x"), []);
  /* revizia (04.12): cele două copii ale regulii legate - Trend puternic (excluseCuBaza, neatinsă: e în tura probei) și clasamentul (nuCryptoDupaBaza)
     dau aceeași mulțime, pe lista de azi și pe cazurile de margine; dacă una se schimbă fără cealaltă, proba pică */
  const leg = (l) => [...excluseCuBaza(new Set(), l, proaspete().G)].map((s) => s.replace(/USDT$/, "")).sort();
  const MARGINI = [{ symbol: "AVA_USDT_PERP", baseCurrency: "AVAX", quotePrecision: 2 }, { symbol: "FOO_USDT_PERP", baseCurrency: "FOOX", quotePrecision: 4 }, { symbol: "BAR_USDT_PERP", baseCurrency: "BARX", quotePrecision: 2 },
    { symbol: "BARX_USDT_PERP", baseCurrency: "BARX", quotePrecision: 2 }, { symbol: "QQ_USDT", baseCurrency: "QQQX", quotePrecision: 2 }, { symbol: "GLD_USDT_PERP", baseCurrency: "XAUT", quotePrecision: 2 }, null, {}, { symbol: "Z_USDT_PERP" }];
  assert.deepEqual(leg(FIX), proaspete().GC.nuCryptoDupaBaza(FIX), "aceeași mulțime ca Trend puternic, pe lista Pionex de azi");
  assert.deepEqual(leg(MARGINI), proaspete().GC.nuCryptoDupaBaza(MARGINI), "aceeași mulțime ca Trend puternic, pe cazurile de margine");
});
const H4 = 4 * ORA, T0K = Date.UTC(2026, 5, 1);
function klines(seed) { const r = mulberry32(seed), out = []; let p = 0.5 + r() * 100; for (let i = 0; i < 501; i++) { const o = p; p = p * (1 + (r() - 0.5) * 0.04); out.push({ time: T0K + i * H4, open: String(o), high: String(Math.max(o, p) * 1.01), low: String(Math.min(o, p) * 0.99), close: String(p), volume: "1" }); } return out; }
async function turaCu(simboluriPerp) {
  const { G, GC, R } = proaspete(), j = [], sim = ["BTC_USDT_PERP", "ANT_USDT_PERP", "SOL_USDT_PERP", "ETH_USDT_PERP", "0G_USDT_PERP"];
  const r = await turaClasament({ cere: async (u) => (/pionex_tickers/.test(u) ? { data: { tickers: sim.map((s, i) => ({ symbol: s, amount: String(1e9 - i * 1e6), close: "1" })) } } : { data: { klines: klines(sim.indexOf(decodeURIComponent(u.match(/symbol=([^&]+)/)[1])) + 1) } }),
    trimite: async () => ({ ok: true }), jurnal: (...a) => j.push(a.join(" ")), pauza: async () => {}, pauzaMs: 0, GridCalcul: G, GridClasament: GC, Reveniri: R, top: 100, acum: () => T0K + 500 * H4, simboluriPerp });
  return { r, j, G };
}
await test("🔑 P6 tura de clasament învață și după bază ⇒ ANT iese din clasament (deci și din „Pe ce aș porni”); monedele cu alt nume (0G) rămân; fără listă, ca înainte", async () => {
  const { r, j, G } = await turaCu(async () => FIX), sim = r.monede.map((m) => m.simbol);
  assert.ok(!sim.includes("ANT_USDT_PERP"), "ANT a ieșit: " + sim.join(" ")); assert.ok(sim.includes("BTC_USDT_PERP") && sim.includes("0G_USDT_PERP"), sim.join(" "));
  assert.equal(G.eCrypto("ANT_USDT_PERP"), false); assert.equal(G.eCrypto("0G_USDT_PERP"), true);
  assert.ok(j.some((x) => x.startsWith("clasament: simboluri noi cu formă de acțiune (numele sau baza se termină în X, preț cu 2 zecimale), scoase din clasamentul crypto până la verificare:") && / ANT( |$)/.test(x)), j.join(" | "));
  const v = await turaCu(undefined); assert.ok(v.r.monede.some((m) => m.simbol === "ANT_USDT_PERP"), "fără lista simbolurilor (probele vechi): ca înainte");
  /* v100.404 (I-996, 05.12): lista picată ⇒ tura merge mai departe, dar ANT iese tot, din lista de rezervă (înainte rămânea „candidat” până la tura următoare) */
  const p = await turaCu(async () => { throw new Error("Pionex a refuzat"); });
  assert.ok(p.r.monede.length === 4 && !p.r.monede.some((m) => m.simbol === "ANT_USDT_PERP"), "lista picată: tura merge mai departe, fără ANT: " + p.r.monede.map((m) => m.simbol).join(" "));
  assert.ok(p.j.some((x) => x.startsWith("clasament: lista simbolurilor") && /lista de rezervă: 8SNDKX ANT ANTDX ANTOX GTLBX IONQX/.test(x)), p.j.join(" | "));
  const g = await turaCu(async () => []); assert.ok(!g.r.monede.some((m) => m.simbol === "ANT_USDT_PERP"), "lista goală: tot rezerva");
});
await test("🔑 P7 pagina învață și după bază (ANT în „scoase din listele crypto” pe Acasă, eCrypto fals); o pagină fără GridClasament nu aruncă", async () => {
  const A = cuTablou(citeste("public", "app.js")), s = A.slice(A.indexOf("var grSimbPerpP=null;"), A.indexOf('if(typeof window!=="undefined")window.addEventListener("DOMContentLoaded",function(){setTimeout(nuCryptoInvataPagina,1500)});'));
  const ruleaza = async (cuGC, raspuns) => { const { G, GC } = proaspete(); let desenat = 0; const ctx = { GridCalcul: G, acasa: { d: { tickers: [] } }, acasaDeseneaza: () => { desenat++; }, getJSON: raspuns || (async () => ({ data: { symbols: FIX } })) };
    if (cuGC) ctx.GridClasament = GC; vm.createContext(ctx); vm.runInContext(s + "; this.f = nuCryptoInvataPagina; this.noi = () => nuCryptoNoi;", ctx); await ctx.f(); return { G, noi: [...ctx.noi()], desenat }; };
  const a = await ruleaza(true); assert.deepEqual(a.noi, ["8SNDKX", "ANTDX", "GTLBX", "ANT"]); assert.equal(a.G.eCrypto("ANT_USDT_PERP"), false); assert.equal(a.desenat, 1);
  const b = await ruleaza(false); assert.deepEqual(b.noi, ["8SNDKX", "ANTDX", "GTLBX"], "fără GridClasament: doar forma numelui, ca înainte"); assert.equal(b.G.eCrypto("ANT_USDT_PERP"), true);
  /* v100.404 (I-996, 05.12): lista picată sau goală ⇒ lista de rezervă (înainte rămânea doar lista scrisă de mână, cu ANT „crypto”) */
  for (const r of [async () => { throw new Error("fetch failed"); }, async () => ({ data: { symbols: [] } }), async () => null]) {
    const c = await ruleaza(true, r); assert.deepEqual(c.noi, ["8SNDKX", "ANT", "ANTDX", "ANTOX", "GTLBX", "IONQX"], "rezerva: " + c.noi.join(" ")); assert.equal(c.G.eCrypto("ANT_USDT_PERP"), false); assert.equal(c.desenat, 1);
  }
  /* revizia (04.12): garda din app.js sare pe tăcute peste învățarea după bază dacă grid-clasament.js n-ar mai fi încărcat înaintea lui app.js */
  const H = citeste("public", "index.html"), iGC = H.indexOf('<script src="/lib/grid-clasament.js">'), iApp = H.indexOf('<script defer="" src="/app.js">');
  assert.ok(iGC > 0 && iApp > iGC, "grid-clasament.js (sincron) înaintea lui app.js: " + iGC + " / " + iApp);
});
/* I-996 (05.12): ANT (baza ANTX) și formele de acțiune se învață doar din lista simbolurilor Pionex; dacă cererea pică la pornire și la tura de
   clasament (repornirea de noapte, o livrare), acțiunea redevine „candidat” în „Pe ce aș porni”. Lista de rezervă = ce se învață azi DOAR din
   lista Pionex (nu e în lista scrisă de mână din GridCalcul); se folosește doar când lista lipsește - Pionex rămâne sursa (un crypto „ANT” viitor
   cu baza ANT n-ar fi scos de rezervă cât lista vine) */
const FIX5 = JSON.parse(citeste("scripts", "date", "pionex-perp-05-12.json")).simboluri;
await test("🔑 P23 lista de rezervă (I-996): exact acțiunile învățate azi doar din lista Pionex (fixtura de pe 05.12), fiecare încă acțiune; colectorul o învață la pornire când lista pică", () => {
  const { G, GC } = proaspete(), rez = GC.nuCryptoRezerva();
  assert.deepEqual(rez, ["8SNDKX", "ANT", "ANTDX", "ANTOX", "GTLBX", "IONQX"]);
  rez.push("ALTCEVA"); assert.equal(GC.nuCryptoRezerva().length, 6, "copie, nu lista însăși");
  const dinLista = [...new Set(G.nuCryptoDupaForma(FIX5).concat(GC.nuCryptoDupaBaza(FIX5)))].filter((n) => G.eCrypto(n)).sort();
  assert.deepEqual(GC.nuCryptoRezerva(), dinLista, "rezerva = ce se învață azi DOAR din listă (nu e în lista scrisă de mână): nici în plus, nici lipsă");
  for (const n of GC.nuCryptoRezerva()) assert.ok(FIX5.some((x) => x.symbol === n + "_USDT_PERP" && x.status === "TRADING"), n + " încă listată");
  const col = citeste("scripts", "colector.mjs");
  assert.match(col, /\.catch\(\(e\) => \{ const r = GridCalcul\.invataNuCrypto\(GridClasament\.nuCryptoRezerva\(\)\); jurnal\("la pornire: lista simbolurilor", e && e\.message, r\.length \? "- folosesc lista de rezervă: " \+ r\.join\(" "\) : ""\); \}\);/);
});
/* I-996 (05.12), santinela pe contract: o perpetuă NOUĂ (nu era pe lista din 05.12), luată drept crypto, cu contract de acțiune tokenizată (pas 0,01 și preț
   cu 2 zecimale, sau impact maxim ≤ 0,03), pe care n-o prinde nicio regulă ⇒ „de verificat”. Pe lista din 05.12 semnul îl au 135 de perpetue, dintre care
   doar 6 trec drept crypto (AAVE, BNB, CLANKER, GIGGLE, MOONSHOT, OKB): nu sunt noi, deci nu se pun la verificat */
const NEWCO = { symbol: "NEWCO_USDT_PERP", baseCurrency: "NEWCO", baseStep: "0.01", quotePrecision: 2, maxImpactLimit: "0.1", status: "TRADING" };
const NEWB = { symbol: "NEWB_USDT_PERP", baseCurrency: "NEWB", baseStep: "0.001", quotePrecision: 3, maxImpactLimit: "0.03", status: "TRADING" };
await test("🔑 P24 GridClasament.deVerificat (I-996): pe lista din 05.12 nimic; o perpetuă nouă cu contract de acțiune, neprinsă de nicio regulă ⇒ de verificat; prinsă de formă, de bază, de lista scrisă de mână sau cu contract de monedă ⇒ nu", () => {
  const { G, GC } = proaspete();
  assert.deepEqual(GC.deVerificat(FIX5), [], "lista de azi: nicio perpetuă de verificat");
  assert.deepEqual(GC.cryptoCuSemn(), ["AAVE", "BNB", "CLANKER", "GIGGLE", "MOONSHOT", "OKB"]);
  /* revizia scepticului I-996: și aici "" / null = lipsă (NaN), ca în grid-clasament.js - Number("") e 0, deci ar fi trecut drept „impact ≤ 0,03” */
  const num = (v) => (v === "" || v === null || v === undefined ? NaN : Number(v));
  const semn = (x) => (num(x.baseStep) === 0.01 && num(x.quotePrecision) === 2) || num(x.maxImpactLimit) <= 0.03, nume = (x) => x.symbol.replace(/_USDT_PERP$/, "");
  assert.equal(semn({ baseStep: "0.1", quotePrecision: 4, maxImpactLimit: "" }), false); assert.equal(semn({ baseStep: "0.1", quotePrecision: 4, maxImpactLimit: null }), false);
  const prinse = new Set(G.nuCryptoDupaForma(FIX5).concat(GC.nuCryptoDupaBaza(FIX5)));
  assert.deepEqual(FIX5.filter((x) => semn(x) && G.eCrypto(nume(x)) && !prinse.has(nume(x))).map(nume).sort(), GC.cryptoCuSemn(), "cele știute = exact perpetuele luate azi drept crypto care au semnul");
  const ren = FIX5.map((x) => (GC.cryptoCuSemn().includes(nume(x)) ? Object.assign({}, x, { symbol: "N" + x.symbol, baseCurrency: "N" + x.baseCurrency }) : x));
  assert.deepEqual(GC.deVerificat(ren), ["NAAVE", "NBNB", "NCLANKER", "NGIGGLE", "NMOONSHOT", "NOKB"], "aceleași contracte sub nume noi ⇒ de verificat");
  /* revizia hărții I-996 (05.12): „nouă” = un NUME care nu era pe lista din 05.12 (495 de nume ASCII), nu „orice nume afară de cele 6”: altfel o monedă
     veche căreia Pionex îi schimbă pasul sau zecimalele (SOL are azi pas 0,01 și 3 zecimale) ieșea din liste drept acțiune */
  const TOATE = JSON.parse(citeste("scripts", "date", "pionex-perp-05-12.json")).numeToate.split(" ");
  assert.equal(TOATE.length, 495); assert.deepEqual(GC.perpCunoscute(), TOATE, "cele 495 de nume de pe 05.12");
  const kc = GC.perpCunoscute(); kc.push("ALTCEVA"); assert.equal(GC.perpCunoscute().length, 495, "copie, nu lista însăși");
  for (const n of GC.cryptoCuSemn().concat(FIX5.map(nume).filter((n) => /^[A-Z0-9]{1,20}$/.test(n)))) assert.ok(TOATE.includes(n), n + " e printre cele de pe 05.12");
  assert.deepEqual(GC.deVerificat([{ symbol: "SOL_USDT_PERP", baseCurrency: "SOL", baseStep: "0.01", quotePrecision: 2, maxImpactLimit: "0.15" },
    { symbol: "ETH_USDT_PERP", baseCurrency: "ETH", baseStep: "0.001", quotePrecision: 2, maxImpactLimit: "0.02" }, NEWCO]), ["NEWCO"], "monedă veche cu contractul schimbat: nu; numele nou: da");
  assert.deepEqual(GC.deVerificat([NEWCO, NEWB,
    { symbol: "COINZ_USDT_PERP", baseCurrency: "COINZ", baseStep: "1", quotePrecision: 5, maxImpactLimit: "0.1" },          /* contract de monedă */
    { symbol: "FOOX_USDT_PERP", baseCurrency: "FOOX", baseStep: "0.01", quotePrecision: 2, maxImpactLimit: "0.1" },          /* forma numelui: prinsă altfel */
    { symbol: "BARR_USDT_PERP", baseCurrency: "BARRX", baseStep: "0.01", quotePrecision: 2, maxImpactLimit: "0.1" },         /* baza: prinsă altfel */
    { symbol: "XAU_USDT_PERP", baseCurrency: "XAU", baseStep: "0.001", quotePrecision: 2, maxImpactLimit: "0.02" },          /* lista scrisă de mână */
    { symbol: "GOLDY_USDT_PERP", baseCurrency: "GOLDY", baseStep: "0.1", quotePrecision: 4, maxImpactLimit: "" },             /* impact lipsă: nu e 0 */
    { symbol: "SILV_USDT_PERP", baseCurrency: "SILV", baseStep: "0.1", quotePrecision: 4, maxImpactLimit: null },
    { symbol: "NEWCO_USDT", baseCurrency: "NEWCO", baseStep: "0.01", quotePrecision: 2 }, null, {}, { symbol: "x" }, NEWCO]), ["NEWB", "NEWCO"]);
  assert.deepEqual(GC.deVerificat(null), []); assert.deepEqual(GC.deVerificat("x"), []);
  assert.equal(G.eCrypto("NEWCO_USDT_PERP"), true, "funcția doar spune, nu învață");
  const c = GC.cryptoCuSemn(); c.push("ALTCEVA"); assert.equal(GC.cryptoCuSemn().length, 6, "copie, nu lista însăși");
});
await test("🔑 P25 colectorul (I-996): la fiecare listă PERP proaspătă, santinela scoate perpetuele de verificat din listele crypto și le spune O DATĂ pe simbol, și peste reporniri; pe lista de azi tace; o santinelă stricată nu strică lista", async () => {
  const col = citeste("scripts", "colector.mjs"), i0 = col.indexOf("// v101.181 (I-887): lista întreagă a simbolurilor PERP"), s = col.slice(i0, col.indexOf("async function simbolPerp(moneda) {", i0));
  assert.ok(i0 > 0 && s.length > 300 && s.length < 9000, "felia: " + s.length);
  assert.match(s, /simboluriLista = l; simboluriListaLa = Date\.now\(\); santinelaActiuni\(l\); \}/, "santinela pe fiecare listă proaspătă, înainte s-o primească cineva");
  /* citesteCuBak / copieBak ca în colector (rândurile de lângă scrieAtomic): fișierul stricat ⇒ copia .bak */
  const cuBak = (fi, implicit) => { try { return JSON.parse(fs.readFileSync(fi, "utf8")); } catch {} try { return JSON.parse(fs.readFileSync(fi + ".bak", "utf8")); } catch {} return implicit; };
  const porneste = (DATA, lista, GCx, scrie, POLx) => {
    const { G, GC } = proaspete(), W = { jur: [], mesaje: [], G };
    const f = new Function("cere", "GridCalcul", "GridClasament", "MesajeColector", "anuntaMesaj", "jurnal", "fs", "path", "DATA", "scrieAtomic", "citesteCuBak", "copieBak", "POL", s + "\nreturn { lista: simboluriPerpLista, uita: () => { simboluriListaLa = 0; }, laPornire: typeof santinelaLaPornire === \"function\" ? santinelaLaPornire : null, dimineata: typeof santinelaDimineata === \"function\" ? santinelaDimineata : null };");
    return Object.assign(W, f(async () => { if (lista instanceof Error) throw lista; return { data: { symbols: lista } }; }, G, GCx || GC, MCOL, async (m) => { W.mesaje.push(m); }, (...a) => W.jur.push(a.join(" ")), fs, path, DATA, scrie || ((fi, o) => fs.writeFileSync(fi, JSON.stringify(o))), cuBak, (fi) => { try { fs.copyFileSync(fi, fi + ".bak"); } catch {} }, POLx || { eNoapte: () => false }));
  };
  const D1 = fs.mkdtempSync(path.join(os.tmpdir(), "proba-v100404-sant-")), D2 = fs.mkdtempSync(path.join(os.tmpdir(), "proba-v100404-sant-"));
  try {
    const a = porneste(D1, FIX5.concat(NEWCO));
    assert.equal((await a.lista()).length, FIX5.length + 1);
    assert.equal(a.G.eCrypto("NEWCO_USDT_PERP"), false, "scoasă din listele crypto (clasamentul și Trend puternic trec amândouă prin eCrypto)");
    assert.equal(a.mesaje.length, 1); assert.deepEqual(a.mesaje[0], MCOL.actiuniDeVerificat([{ nume: "NEWCO", pas: "0.01", zecimale: 2, impact: "0.1" }]));
    assert.ok(a.jur.includes("santinela: perpetue noi cu contract de acțiune, neprinse de nicio regulă, scoase din listele crypto până la verificare: NEWCO"), a.jur.join(" | "));
    assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(D1, "actiuni-de-verificat.json"), "utf8")).anuntate), ["NEWCO"]);
    a.uita(); await a.lista(); assert.equal(a.mesaje.length, 1, "aceeași listă, proaspătă din nou: niciun mesaj în plus");
    const b = porneste(D1, FIX5.concat(NEWCO)); await b.lista();
    assert.equal(b.G.eCrypto("NEWCO_USDT_PERP"), false, "după repornire: tot scoasă"); assert.equal(b.mesaje.length, 0, "după repornire: niciun mesaj");
    const c = porneste(D1, FIX5.concat(NEWCO, NEWB)); await c.lista();
    assert.equal(c.mesaje.length, 1); assert.deepEqual(c.mesaje[0], MCOL.actiuniDeVerificat([{ nume: "NEWB", pas: "0.001", zecimale: 3, impact: "0.03" }]), "doar cea nouă");
    const d = porneste(D2, FIX5); await d.lista();
    assert.equal(d.mesaje.length, 0); assert.equal(fs.existsSync(path.join(D2, "actiuni-de-verificat.json")), false, "lista de azi: tace, nu scrie nimic");
    const e = porneste(D2, FIX5.concat(NEWCO), { deVerificat: () => { throw new Error("stricată"); } });
    assert.equal((await e.lista()).length, FIX5.length + 1, "o santinelă stricată nu strică lista"); assert.ok(e.jur.includes("santinela stricată"), e.jur.join(" | "));
    /* revizia finală (05.12): discul refuză scrierea ⇒ mesajul pleacă totuși (înainte: excepția oprea și mesajul, la fiecare listă, deci niciodată), o
       singură dată cât trăiește procesul */
    const D3 = fs.mkdtempSync(path.join(os.tmpdir(), "proba-v100404-sant-"));
    try {
      const w = porneste(D3, FIX5.concat(NEWCO), null, () => { throw new Error("EPERM disc"); }); await w.lista();
      assert.equal(w.mesaje.length, 1, "scrierea picată nu oprește mesajul"); assert.equal(w.G.eCrypto("NEWCO_USDT_PERP"), false);
      assert.ok(w.jur.some((x) => x.startsWith("santinela: n-am putut nota") && x.includes("EPERM disc")), w.jur.join(" | "));
      w.uita(); await w.lista(); assert.equal(w.mesaje.length, 1, "aceeași viață a procesului: nu se repetă");
    } finally { fs.rmSync(D3, { recursive: true, force: true }); }
    /* revizia scepticului I-996 (b, c): la PORNIRE, numele anunțate se învață din fișier înainte de orice listă - o repornire cu lista Pionex picată le
       lăsa crypto până la prima listă bună (rezerva ține doar acțiunile de pe 05.12); fișierul are copie .bak, ca celelalte stări ale colectorului */
    assert.ok(fs.existsSync(path.join(D1, "actiuni-de-verificat.json.bak")), "copia .bak scrisă după scriere");
    const f = porneste(D1, new Error("Pionex a refuzat")); assert.equal(typeof f.laPornire, "function", "santinelaLaPornire în felie");
    f.laPornire(); assert.equal(f.G.eCrypto("NEWCO_USDT_PERP"), false, "repornire cu lista picată: NEWCO tot scoasă"); assert.equal(f.G.eCrypto("NEWB_USDT_PERP"), false);
    assert.ok(f.jur.some((x) => x.startsWith("la pornire: perpetue de verificat (din actiuni-de-verificat.json), scoase din listele crypto:") && / NEWCO/.test(x) && / NEWB/.test(x)), f.jur.join(" | "));
    await assert.rejects(f.lista(), /Pionex a refuzat/); assert.equal(f.mesaje.length, 0, "niciun mesaj la pornire");
    fs.writeFileSync(path.join(D1, "actiuni-de-verificat.json"), '{"anuntate":{"NEW');
    const g = porneste(D1, new Error("x")); g.laPornire(); assert.equal(g.G.eCrypto("NEWCO_USDT_PERP"), false, "fișierul stricat ⇒ copia .bak");
    const g2 = porneste(D1, FIX5.concat(NEWCO)); await g2.lista(); assert.equal(g2.mesaje.length, 0, "fișierul stricat, lista proaspătă: santinela citește copia .bak, deci nu spune iar");
    /* o monedă verificată intră în lista numelor (perpCunoscute) ⇒ nu se mai învață; nume urâte din fișier, la fel */
    fs.writeFileSync(path.join(D1, "actiuni-de-verificat.json"), JSON.stringify({ anuntate: { SOL: 1, "A B": 1, "<x>": 1, NEWCO: 1 } }));
    const h = porneste(D1, new Error("x")); h.laPornire(); assert.equal(h.G.eCrypto("SOL_USDT_PERP"), true, "numele de pe 05.12 nu se învață"); assert.equal(h.G.eCrypto("NEWCO_USDT_PERP"), false);
    assert.ok(h.jur.some((x) => /: NEWCO$/.test(x)), "doar NEWCO: " + h.jur.join(" | "));
    const k = porneste(D2, new Error("x")); fs.rmSync(path.join(D2, "actiuni-de-verificat.json"), { force: true }); k.laPornire(); assert.deepEqual(k.jur, [], "fără fișier: tăcere");
    const z = porneste(D1, new Error("x"), { perpCunoscute: () => { throw new Error("stricată"); } }); assert.doesNotThrow(() => z.laPornire()); assert.ok(z.jur.some((x) => x.startsWith("santinela la pornire")), z.jur.join(" | "));
    assert.match(col, /\nsantinelaLaPornire\(\);[^\n]*\nsimboluriPerpLista\(\)\.then\(/, "la pornire, înaintea listei");
    /* el, 05.12 („4 dimineata”): NOAPTEA (POL.eNoapte, 23–07 ora României) perpetua iese din liste pe loc (și rândul de pe Acasă e pe loc, din pagină),
       dar mesajul așteaptă dimineața: notat în fișier (trece de o repornire), trimis de bucla de fiecare minut după 07:00, o singură dată */
    const D4 = fs.mkdtempSync(path.join(os.tmpdir(), "proba-v100404-sant-")), ceas = { noapte: true }, POLn = { eNoapte: () => ceas.noapte }, FI4 = path.join(D4, "actiuni-de-verificat.json");
    try {
      const n1 = porneste(D4, FIX5.concat(NEWCO), null, null, POLn); assert.equal(typeof n1.dimineata, "function", "santinelaDimineata în felie");
      await n1.lista(); assert.equal(n1.G.eCrypto("NEWCO_USDT_PERP"), false, "noaptea: scoasă din liste pe loc"); assert.equal(n1.mesaje.length, 0, "noaptea: niciun mesaj");
      assert.ok(n1.jur.some((x) => x.startsWith("santinela: perpetue noi") && x.endsWith("NEWCO · mesajul pleacă dimineața, de la 07:00")), n1.jur.join(" | "));
      const f1 = JSON.parse(fs.readFileSync(FI4, "utf8")); assert.deepEqual(Object.keys(f1.anuntate), ["NEWCO"]); assert.deepEqual(f1.dimineata, [{ nume: "NEWCO", pas: "0.01", zecimale: 2, impact: "0.1" }]);
      n1.uita(); await n1.lista(); n1.dimineata(); assert.equal(n1.mesaje.length, 0, "tot noapte: nimic"); assert.equal(JSON.parse(fs.readFileSync(FI4, "utf8")).dimineata.length, 1, "nicio dublură");
      /* NEWB vine tot noaptea, după o repornire: se adaugă la cele de dimineață */
      const n2 = porneste(D4, FIX5.concat(NEWCO, NEWB), null, null, POLn); await n2.lista(); assert.equal(n2.mesaje.length, 0);
      assert.deepEqual(JSON.parse(fs.readFileSync(FI4, "utf8")).dimineata.map((x) => x.nume), ["NEWCO", "NEWB"]);
      /* dimineața (altă repornire): bucla le trimite într-un singur mesaj, apoi fișierul nu le mai ține */
      ceas.noapte = false; const z1 = porneste(D4, new Error("x"), null, null, POLn); z1.dimineata();
      assert.equal(z1.mesaje.length, 1); assert.deepEqual(z1.mesaje[0], MCOL.actiuniDeVerificat([{ nume: "NEWCO", pas: "0.01", zecimale: 2, impact: "0.1" }, { nume: "NEWB", pas: "0.001", zecimale: 3, impact: "0.03" }]));
      const f2 = JSON.parse(fs.readFileSync(FI4, "utf8")); assert.ok(!("dimineata" in f2), "golită după trimitere"); assert.ok(!("dimineata" in JSON.parse(fs.readFileSync(FI4 + ".bak", "utf8"))), "și copia .bak (altfel un fișier stricat le-ar retrimite)"); assert.deepEqual(Object.keys(f2.anuntate).sort(), ["NEWB", "NEWCO"]);
      z1.dimineata(); assert.equal(z1.mesaje.length, 1, "a doua oară: nimic"); assert.ok(z1.jur.some((x) => x === "santinela: dimineața, mesajul ținut noaptea: NEWCO NEWB"), z1.jur.join(" | "));
      /* ziua: ca înainte, pe loc */
      const zi = porneste(D4, FIX5.concat(NEWCO, NEWB, { ...NEWCO, symbol: "NEWD_USDT_PERP", baseCurrency: "NEWD" }), null, null, POLn); await zi.lista(); assert.equal(zi.mesaje.length, 1); assert.ok(!("dimineata" in JSON.parse(fs.readFileSync(FI4, "utf8"))));
      /* fișier fără „dimineata”, stricat sau cu intrări urâte: tăcere, fără excepție */
      for (const v of [{ anuntate: {} }, { anuntate: {}, dimineata: "x" }, { anuntate: {}, dimineata: [null, 5, { nume: "<b>" }] }]) {
        fs.writeFileSync(FI4, JSON.stringify(v)); fs.rmSync(FI4 + ".bak", { force: true }); const q = porneste(D4, new Error("x"), null, null, POLn); assert.doesNotThrow(() => q.dimineata()); assert.equal(q.mesaje.length, 0, JSON.stringify(v));
      }
      /* noaptea, cu discul care refuză scrierea: nu se poate ține pentru dimineață ⇒ mesajul pleacă pe loc (altfel s-ar pierde) */
      ceas.noapte = true; fs.rmSync(FI4, { force: true }); fs.rmSync(FI4 + ".bak", { force: true });
      const nr = porneste(D4, FIX5.concat(NEWCO), null, () => { throw new Error("EPERM disc"); }, POLn); await nr.lista(); assert.equal(nr.mesaje.length, 1, "noaptea, disc refuzat: pe loc");
      assert.match(col, /\n  santinelaDimineata\(\);[^\n]*\n/, "bucla o cheamă la fiecare tură");
    } finally { fs.rmSync(D4, { recursive: true, force: true }); }
  } finally { fs.rmSync(D1, { recursive: true, force: true }); fs.rmSync(D2, { recursive: true, force: true }); }
});
await test("🔑 P26 pagina (I-996): perpetuele de verificat ies și din listele paginii și se spun separat pe Acasă, la vedere; fără GridClasament.deVerificat (pagină veche în cache), ca înainte", async () => {
  const A = cuTablou(citeste("public", "app.js")), s = A.slice(A.indexOf("var grSimbPerpP=null;"), A.indexOf('if(typeof window!=="undefined")window.addEventListener("DOMContentLoaded",function(){setTimeout(nuCryptoInvataPagina,1500)});'));
  const ruleaza = async (fara) => { const { G, GC } = proaspete(); let desenat = 0;
    const ctx = { GridCalcul: G, GridClasament: fara ? Object.assign({}, GC, { deVerificat: undefined }) : GC, acasa: { d: { tickers: [] } }, acasaDeseneaza: () => { desenat++; }, getJSON: async () => ({ data: { symbols: FIX5.concat(NEWCO) } }) };
    vm.createContext(ctx); vm.runInContext(s + "; this.f = nuCryptoInvataPagina; this.noi = () => nuCryptoNoi; this.dv = () => nuCryptoDeVerificat;", ctx); await ctx.f(); return { G, noi: [...ctx.noi()], dv: [...ctx.dv()], desenat }; };
  const a = await ruleaza(false); assert.deepEqual(a.dv, ["NEWCO"]); assert.ok(!a.noi.includes("NEWCO"), a.noi.join(" ")); assert.equal(a.G.eCrypto("NEWCO_USDT_PERP"), false); assert.equal(a.desenat, 1);
  const b = await ruleaza(true); assert.deepEqual(b.dv, []); assert.equal(b.G.eCrypto("NEWCO_USDT_PERP"), true);
  const E = lib("acasa-ecran.js"), t = E.slice(E.indexOf("function acNuCryptoTxt() {"), E.indexOf("function acasaDeseneaza() {"));
  const txt = (noi, dv) => { const c = { nuCryptoNoi: noi, nuCryptoDeVerificat: dv, escapeHtml: (x) => String(x).replace(/</g, "&lt;") }; vm.createContext(c); vm.runInContext(t + "; this.r = acNuCryptoTxt();", c); return c.r; };
  const DV = ' · <b class="bad">de verificat</b> (perpetue noi cu contract de acțiune, neprinse de nicio regulă; scoase din liste până le verifici): ';
  assert.equal(txt([], ["NEWCO"]), DV + "NEWCO");
  assert.equal(txt(["ANT"], ["NEWCO", "NEWB"]), " · scoase din listele crypto (par acțiuni: numele sau baza Pionex se termină în X, preț cu 2 zecimale): ANT" + DV + "NEWCO, NEWB");
  assert.equal(txt([], ["A<b"]), DV + "A&lt;b", "numele trec prin escapeHtml");
  assert.equal(txt([], []), "");
});
await test("P27 mesajul santinelei (I-996): exact, sub limitele gărzii; mai multe ⇒ numele care încap + „și încă N”; înregistrat în gardă", () => {
  const u = MCOL.actiuniDeVerificat([{ nume: "NEWCO", pas: "0.01", zecimale: 2, impact: "0.1" }]);
  assert.equal(u.nivel, "atentie"); assert.equal(u.titlu, "🔎 Pionex: „NEWCO” pare acțiune, nu monedă");
  assert.equal(u.mesaj, "Perpetuă nouă, cu contract de acțiune (pas 0,01, preț cu 2 zecimale), pe care n-o prinde nicio regulă: am scos-o din listele de boți până o verifici.\n👉 Aș căuta-o pe Pionex: dacă e monedă, îmi spui și o readuc în liste.");
  assert.equal(MCOL.actiuniDeVerificat([{ nume: "NEWB", pas: "0.001", zecimale: 3, impact: "0.03" }]).mesaj.split("\n")[0], "Perpetuă nouă, cu contract de acțiune (impact maxim 0,03), pe care n-o prinde nicio regulă: am scos-o din listele de boți până o verifici.");
  const lung = MCOL.actiuniDeVerificat([{ nume: "ABCDEFGHIJKLMNOPQRST", pas: "0.01", zecimale: 2 }]);
  assert.ok(lung.titlu.length <= 60 && lung.titlu.includes("ABCDEFGHIJKLMNOPQRST"), lung.titlu);
  const m = MCOL.actiuniDeVerificat(["NEWA", "NEWB", "NEWC"].map((nume) => ({ nume, pas: "0.01", zecimale: 2 })));
  assert.equal(m.titlu, "🔎 Pionex: 3 perpetue noi par acțiuni, nu monede");
  assert.equal(m.mesaj, "Pe Pionex au apărut NEWA, NEWB, NEWC, cu contract de acțiune, neprinse de nicio regulă: scoase din listele de boți până le verifici.\n👉 Aș căuta-le pe Pionex: dacă una e monedă, îmi spui și o readuc în liste.");
  const r1 = MCOL.actiuniDeVerificat(Array.from({ length: 12 }, (_, i) => ({ nume: "NEWA" + i, pas: "0.01", zecimale: 2 }))).mesaj.split("\n")[0];
  assert.ok(r1.length <= 160 && /^Pe Pionex au apărut NEWA0, NEWA1(, NEWA\d+)* și încă \d+ perpetue, cu contract de acțiune/.test(r1), r1.length + " " + r1);
  /* numele cele mai lungi pe care le primește regula (20 de semne): unul încape tot, rândul rămâne sub 160 */
  const r2 = MCOL.actiuniDeVerificat(Array.from({ length: 12 }, (_, i) => ({ nume: "ABCDEFGHIJKLMNOPQR" + String(i).padStart(2, "0"), pas: "0.01", zecimale: 2 }))).mesaj.split("\n")[0];
  assert.ok(r2.length <= 160 && /^Pe Pionex au apărut ABCDEFGHIJKLMNOPQR00 și încă 11 perpetue, /.test(r2), r2.length + " " + r2);
  const r3 = MCOL.actiuniDeVerificat(Array.from({ length: 120 }, (_, i) => ({ nume: "ABCDEFGHIJKLMNOPQ" + String(i).padStart(3, "0"), pas: "0.01", zecimale: 2 }))).mesaj.split("\n")[0];
  assert.ok(r3.length <= 160, r3.length + " " + r3);
  const GA = citeste("scripts", "lib", "garda-alerte.mjs");
  assert.match(GA, /co\("o perpetuă de verificat", "actiuniDeVerificat", MC\.actiuniDeVerificat\(\[\{ nume: "NEWCO"/); assert.match(GA, /co\("trei perpetue de verificat", "actiuniDeVerificat", MC\.actiuniDeVerificat\(/);
});
await test("P8 Acasă: textul spune „numele sau baza Pionex se termină în X” (ANT nu se termină în X, baza lui, ANTX, da)", () => {
  const E = lib("acasa-ecran.js"), s = E.slice(E.indexOf("function acNuCryptoTxt() {"), E.indexOf("function acasaDeseneaza() {"));
  const c = { nuCryptoNoi: ["8SNDKX", "ANT"], escapeHtml: (x) => String(x) }; vm.createContext(c); vm.runInContext(s + "; this.r = acNuCryptoTxt();", c);
  assert.equal(c.r, " · scoase din listele crypto (par acțiuni: numele sau baza Pionex se termină în X, preț cu 2 zecimale): 8SNDKX, ANT");
});
await test("P9 colectorul învață și după bază la PORNIRE, cu același rând în jurnal; grid-calcul.js NU are regula (rămâne în amprenta probei trend)", () => {
  const c = citeste("scripts", "colector.mjs");
  assert.match(c, /simboluriPerpLista\(\)\.then\(\(l\) => \{ const noi = GridCalcul\.invataNuCrypto\(GridCalcul\.nuCryptoDupaForma\(l\)\.concat\(GridClasament\.nuCryptoDupaBaza\(l\)\)\); if \(noi\.length\) jurnal\("la pornire: simboluri cu formă de acțiune \(numele sau baza se termină în X, preț cu 2 zecimale\), scoase din listele crypto până la verificare:"/);
  assert.doesNotMatch(lib("grid-calcul.js"), /baseCurrency/);
});

/* ── (3) nota de Short în fișa trend ── */
function ecran() {
  const ctx = { console, escapeHtml: (s) => String(s), sugStare: { panda: {} }, getJSON: async () => ({}), navTo() {}, setTimeout, clearTimeout, Date, Math, JSON, Object, Array, Number, String, Intl, isFinite, isNaN, Promise, TextRo: globalThis.TextRo, window: null };
  vm.createContext(ctx);
  for (const f of ["latime.js", "reveniri.js", "monede-bot.js", "trend-puternic.js", "sugestii-ecran.js"]) vm.runInContext(lib(f), ctx, { filename: f });
  return ctx;
}
const ACUMT = Date.UTC(2026, 11, 2, 9, 30), T0T = Date.UTC(2026, 11, 2, 4);
const rand = (s, parte, scor) => ({ s, sym: s + "_USDT_PERP", parte, scor, er14: parte === "short" ? -0.31 : 0.21, er3: parte === "short" ? -0.44 : 0.33, r14: parte === "short" ? -0.186 : 0.31, r3: parte === "short" ? -0.042 : 0.068, amp: 0.06, vol: 98765432, pret: 1.2345, f7: 0.003, spark: [1, 1.1] });
const KV = { la: ACUMT - 20 * 60000, bara: T0T, n: { univers: 98, masurate: 94, puternice: 2, inUrma: 0, faraFisier: 0, bareLipsa: 0, barePutine: 0, faraFunding: 0, altNume: 0, stabile: 2 }, lista: [rand("SOL", "short", 10), rand("ENA", "long", 9)], urmarire: null };
/* I-994 (05.12.2026, el: „fa tot” pe backlogul I-994, varianta (a)): nota din v100.404 devine REGULA de Short, scrisă cu data în jurnalul cercetării
   înainte de prima judecată pe viu (12.12.2026): la 26 de ferestre, „merge” / „ajută, dar pierde” pe Short se țin doar cu t > 3,1 (cuantila 98,75% a
   placebo-ului înghețat pe câte 26 de joi de test, 3,057, refăcută de scripts/cercetare-v100404-prag-short-26.mjs). Verdictul brut rămâne scris
   (backlogul: „pagina arată verdictul brut și, lângă el, «neconfirmat pe Short»”); tura îngheață lângă el t-ul primelor 26 de ferestre și pragul,
   fiindcă după a 27-a fereastră E din KV e pe toate ferestrele. 42 / 12 din 1.000 = placebo-ul pe câte 26 de joi de test, la 2,385 / la 3,1.
   Cifra veche, 36 pe cele 40 de joi ale probei, rămâne în jurnal și în scripts/cercetare-v100404-placebo-short.mjs */
const NOTA = "Regula de Short (scrisă pe 05.12.2026, înainte de prima judecată pe viu): la 26 de ferestre, un „merge” sau un „ajută, dar pierde” pe Short se ține doar dacă câștigul față de piață e de peste 3,1 ori nesiguranța lui (t peste 3,1; verdictul obișnuit cere 2,4). Altfel verdictul rămâne scris, dar pagina îl arată NECONFIRMAT PE SHORT și se ține drept „n-am aflat”. De ce: în proba cu 1.000 de liste alese la întâmplare (fără niciun avantaj), pe câte 26 de joi de test, pragul obișnuit ar fi dat un astfel de verdict pe Short, în medie, în 42 de liste din 1.000, de peste 3 ori mai des decât ar trebui (~13); cu 3,1, în 12 (pe joile cele mai noi, până la 28, mai ales „ajută, dar pierde”; „merge” singur, cel mult 9).";
/* revizia scepticului I-994 (05.12, refăcută de scripts/cercetare-v100404-prag-short-26.mjs, partea „B pe blocuri”): media de 12 ascunde timpul -
   5 din 15 blocuri (toate din 12.02.2026 încoace) trec de 1,25% la 3,1, cel mult 28 din 1.000; „merge” singur (verdictul pe bani) cel mult 9 */
const eNotaShort = (x) => /^Regula de Short|^NECONFIRMAT PE SHORT/.test(x);
await test("🔑 P10 fișa trend, înainte de verdict: regula de Short (I-994) doar pe rândurile Short, imediat după urmărire, doar cu amprenta probei (citează cifrele ei: altfel dispare în loc să mintă)", () => {
  const c = ecran(), d = { trendPuternic: KV }, fisa = (k) => c.sugFisa(c.sugRanduri(d, ACUMT, "sugestii").filter((r) => r.grup === "trp").find((r) => r.k === k), d, ACUMT);
  const fs1 = fisa("trp:SOL"), fl = fisa("trp:ENA");
  assert.ok(fs1.dovada.includes(NOTA), "Short: " + JSON.stringify(fs1.dovada).slice(0, 400)); assert.ok(!fl.dovada.some(eNotaShort), "Long: fără notă");
  assert.ok(fs1.dovada.indexOf(NOTA) === fs1.dovada.indexOf(c.TrendPuternic.textUrmarire(KV.urmarire, "short")) + 1, "imediat după urmărirea pe viu");
  c.TrendPuternic.PROBA = Object.assign({}, c.TrendPuternic.PROBA, { amprenta: "alta" }); assert.ok(!fisa("trp:SOL").dovada.some(eNotaShort), "altă probă, înainte de verdict: nota dispare");
  assert.ok(fs.existsSync(path.join(RAD, "scripts", "cercetare-v100404-placebo-short.mjs")) && fs.existsSync(path.join(RAD, "scripts", "cercetare-v100404-prag-short-26.mjs")), "scripturile care refac cifrele sunt păstrate");
});
/* lumea I-994: n zile la 7 zile (fiecare o fereastră), pe ambele părți nE 2 și E = a ± b pe rând ⇒ la 26 de ferestre Ê = a, SE = b / 5, deci t = 5a / b
   exact; M = E + m (m < 0 coboară IC(M) ⇒ „ajută, dar pierde”) */
const ZT = Date.UTC(2026, 11, 5);
function lumeI994(n, a, b, m = 0) {
  const p = (i) => { const e = a + (i % 2 ? -b : b); return { sE: 2 * e, nE: 2, sM: 2 * (e + m), nM: 2, sP: 2 * e, m: 0, cont: 1 }; };
  return { judecate: Array.from({ length: n }, (_, i) => ({ zi: new Date(ZT + i * 7 * ZI).toISOString().slice(0, 10), bara: ZT + i * 7 * ZI, long: p(i), short: p(i) })), zile: [] };
}
/* curataBilant și BILANT_MAX, citite din rută (ca în proba v100.403, T13): regulile pe care rezumatul trebuie să le treacă neatins */
function bilantDinRuta() {
  const src = citeste("functions", "api", "istoric-bot.js"), i = src.indexOf("function curataBilant("), j = src.indexOf("const BILANT_MAX", i);
  if (i < 0 || j < 0) throw new Error("curataBilant / BILANT_MAX lipsesc din rută");
  return { curata: new Function(src.slice(i, j) + "\nreturn curataBilant;")(), max: Number((src.slice(j).match(/^const BILANT_MAX\s*=\s*(\d+)/) || [])[1]) };
}
await test("🔑 P33 (I-994) tura: la verdictul de pe viu, pe Short, t-ul primelor 26 de ferestre și pragul 3,1 se îngheață lângă verdictul brut (neschimbat); pe Long nimic; o stare veche sau stricată nu inventează un t", () => {
  const TP = ecran().TrendPuternic, ACUMV = ZT + 400 * ZI, rez = (u) => TTP.rezumat(u, TP, ACUMV);
  assert.deepEqual(TTP.PRAG_CONFIRMARE, { short: 3.1 }, "pragul regulii, doar pe Short");
  const cazuri = [[0.0054, 0, "merge", 2.7], [0.007, 0, "merge", 3.5], [0.0062, 0, "merge", 3.1], [0.0054, -0.003, "ajuta-dar-pierde", 2.7], [-0.007, 0, "nu-ajuta", -3.5], [0.004, 0, "n-am-aflat", 2]];
  for (const [a, m, v, t] of cazuri) {
    const u = lumeI994(26, a, 0.01, m), r = rez(u);
    assert.equal(r.short.verdict.v, v, "verdictul brut, neschimbat de regulă (t " + t + ")"); assert.deepEqual(r.short.confirmare, { t, prag: 3.1 }, "t " + t);
    assert.deepEqual(u.confirmare.short, { t, prag: 3.1 }, "înghețat în stare (t " + t + ")"); assert.equal(r.long.confirmare, null, "pe Long fără regulă"); assert.ok(!("long" in u.confirmare), "pe Long nimic în stare");
  }
  /* înghețat: a 27-a fereastră schimbă E din rezumat, nu t-ul verdictului */
  const u = lumeI994(26, 0.0054, 0.01); rez(u); u.judecate.push({ zi: "x", bara: ZT + 26 * 7 * ZI, long: { sE: 0.2, nE: 2, sM: 0.2, nM: 2, sP: 0.2, m: 0, cont: 1 }, short: { sE: 0.2, nE: 2, sM: 0.2, nM: 2, sP: 0.2, m: 0, cont: 1 } });
  const r27 = rez(u); assert.equal(r27.short.ferestre, 27); assert.notEqual(r27.short.E.est, 0.0054); assert.deepEqual(r27.short.confirmare, { t: 2.7, prag: 3.1 }, "t-ul rămâne cel de la 26"); assert.equal(r27.short.verdict.v, "merge");
  /* verdictul dat prima oară cu 27 de ferestre deja judecate: t-ul e tot pe primele 26 (ca verdictul), nu pe toate */
  const u27 = lumeI994(27, 0.0054, 0.01); assert.deepEqual(rez(u27).short.confirmare, { t: 2.7, prag: 3.1 }, "pe primele 26");
  /* starea de dinainte (verdict dat de un colector vechi, fără confirmare): nu se inventează nimic, verdictul nu se rescrie */
  const uv = lumeI994(26, 0.0054, 0.01); uv.verdict = { short: { v: "merge", la: 7 } }; const rv = rez(uv);
  assert.equal(rv.short.confirmare, null); assert.deepEqual(rv.short.verdict, { v: "merge", la: 7 }); assert.ok(!(uv.confirmare && uv.confirmare.short), "nimic scris după verdict");
  /* starea stricată */
  for (const [cf, asteptat] of [["x", null], [{ short: "x" }, null], [{ short: { t: "abc", prag: 3.1 } }, { t: null, prag: 3.1 }], [{ short: { t: 2.7, prag: -1 } }, null], [{ short: { t: 2.7, prag: 3.1, x: "<b>" } }, { t: 2.7, prag: 3.1 }]]) {
    const us = lumeI994(26, 0.0054, 0.01); us.verdict = { short: { v: "merge", la: 7 } }; us.confirmare = cf;
    assert.deepEqual(rez(us).short.confirmare, asteptat, JSON.stringify(cf));
  }
  /* revizia finală (05.12): t „rotunjit la 6 zecimale”, cum scrie rândul I-994 din jurnal - nu la 6 cifre semnificative (3,1000006 ⇒ 3,100001, peste
     prag; cu 6 cifre ar fi ieșit 3,1, deci „neconfirmat”) */
  assert.deepEqual(TTP.confirmare("short", { est: 3.1000006, se: 1 }), { t: 3.100001, prag: 3.1 }); assert.deepEqual(TTP.confirmare("short", { est: 31.0000004, se: 10 }), { t: 3.1, prag: 3.1 });
  assert.deepEqual(TTP.confirmare("short", { est: -12.3456789, se: 1 }), { t: -12.345679, prag: 3.1 }); assert.deepEqual(TTP.confirmare("short", { est: 1, se: 0 }), { t: null, prag: 3.1 }); assert.equal(TTP.confirmare("long", { est: 1, se: 1 }), null);
  /* ruta lasă rezumatul neatins, sub plafon */
  const B = bilantDinRuta(), rr = rez(lumeI994(26, 0.0054, 0.01));
  assert.deepEqual(B.curata(JSON.parse(JSON.stringify(rr)), 0), JSON.parse(JSON.stringify(rr))); assert.ok(JSON.stringify(rr).length <= B.max, JSON.stringify(rr).length + " > " + B.max);
});
const notaDupa = (u, amprenta) => {
  const c = ecran(); if (amprenta) c.TrendPuternic.PROBA = Object.assign({}, c.TrendPuternic.PROBA, { amprenta });
  const d = { trendPuternic: Object.assign({}, KV, { urmarire: u }) }, fisa = (k) => c.sugFisa(c.sugRanduri(d, ACUMT, "sugestii").filter((r) => r.grup === "trp").find((r) => r.k === k), d, ACUMT);
  const f = fisa("trp:SOL"), i = f.dovada.indexOf(c.TrendPuternic.textUrmarire(u, "short")); assert.ok(i >= 0, "urmărirea lipsește din fișă");
  return { nota: f.dovada[i + 1], urm: f.dovada[i], fl: fisa("trp:ENA") };
};
const urmV = (v, cf) => ({ nVerdict: 26, long: { ferestre: 26, tranzactii: 52, verdict: { v: "merge", la: ACUMT } }, short: Object.assign({ ferestre: 26, tranzactii: 52, verdict: v == null ? null : { v, la: ACUMT } }, cf === undefined ? {} : { confirmare: cf }) });
/* t cu O zecimală (regula lui, 03.10); doar când o zecimală l-ar arăta egal cu pragul fără să fie (3,08 ⇒ „3,1”), cu zecimalele care le despart */
const NEC = (V, t, p = "3,1") => "NECONFIRMAT PE SHORT: la verdictul " + V + ", câștigul față de piață e de doar " + t + " ori nesiguranța lui, deci nu trece de pragul de " + p + " al regulii de Short (scrisă pe 05.12.2026, înainte de prima judecată pe viu). Liste alese la întâmplare ies așa mai des decât promite eticheta, deci pe Short ține-l drept „n-am aflat”.";
const NEC0 = (V) => "NECONFIRMAT PE SHORT: la verdictul " + V + " lipsește cifra regulii de Short (câștigul față de piață de peste 3,1 ori nesiguranța lui; scrisă pe 05.12.2026), deci nu se poate spune că trece: pe Short ține-l drept „n-am aflat”.";
const TRECE = (V, t, p = "3,1") => "Regula de Short (t peste " + p + ", scrisă pe 05.12.2026, înainte de prima judecată pe viu) e trecută: la verdictul " + V + ", câștigul față de piață e de " + t + " ori nesiguranța lui.";
const NAPL = (V) => "Regula de Short (t peste 3,1, scrisă pe 05.12.2026) privește doar „merge” și „ajută, dar pierde”; verdictul de Short e " + V + ", deci nu s-a aplicat.";
await test("🔑 P34 (I-994) fișa trend, după verdict: verdictul brut rămâne în urmărire, iar imediat sub el regula spune dacă îl ține (t și pragul din KV); fără t ⇒ NECONFIRMAT; doar pe Short; și cu altă amprentă (cifrele vin din KV)", async () => {
  const { abateri } = await import(pathToFileURL(path.join(RAD, "scripts", "proba-ecran-telefon-conventii.mjs")).href);
  const caz = (v, cf, amp) => notaDupa(urmV(v, cf), amp);
  /* revizia scepticului I-994: SUG_TRP_VM e a doua tabelă de etichete (VM din modul nu e exportată) ⇒ legată aici de textul modulului, verdict cu verdict */
  const c0 = ecran(); assert.deepEqual(Object.keys(c0.SUG_TRP_VM).sort(), ["ajuta-dar-pierde", "merge", "n-am-aflat", "nu-ajuta"]);
  for (const v of Object.keys(c0.SUG_TRP_VM)) assert.ok(c0.TrendPuternic.textUrmarire(urmV(v), "short").includes("verdict: " + c0.SUG_TRP_VM[v] + " (înghețat)"), "eticheta paginii = a modulului: " + v);
  const x = caz("merge", { t: 2.7, prag: 3.1 }); assert.ok(x.urm.includes("verdict: MERGE (înghețat)"), "brutul rămâne: " + x.urm); assert.equal(x.nota, NEC("MERGE", "2,7"));
  assert.ok(!x.fl.dovada.some(eNotaShort), "Long: fără notă, și după verdict");
  assert.equal(caz("ajuta-dar-pierde", { t: 2.7, prag: 3.1 }).nota, NEC("AJUTĂ, DAR PIERDE", "2,7"));
  assert.equal(caz("merge", { t: 3.1, prag: 3.1 }).nota, NEC("MERGE", "3,1"), "egal cu pragul nu trece (regula cere „peste”)");
  assert.equal(caz("merge", { t: 3.08, prag: 3.1 }).nota, NEC("MERGE", "3,08"), "lângă prag: zecimalele care-l despart de 3,1");
  assert.equal(caz("merge", { t: 3.12, prag: 3.1 }).nota, TRECE("MERGE", "3,12")); assert.equal(caz("merge", { t: 3.1004, prag: 3.1 }).nota, TRECE("MERGE", "3,1004"));
  assert.equal(caz("merge", { t: 3.5, prag: 3.1 }).nota, TRECE("MERGE", "3,5")); assert.equal(caz("ajuta-dar-pierde", { t: 3.5, prag: 3.1 }).nota, TRECE("AJUTĂ, DAR PIERDE", "3,5"));
  assert.equal(caz("merge", { t: 3.2, prag: 3.3 }).nota, NEC("MERGE", "3,2", "3,3"), "pragul înghețat în KV, nu al paginii"); assert.equal(caz("merge", { t: 3.4, prag: 3.3 }).nota, TRECE("MERGE", "3,4", "3,3"));
  assert.equal(caz("merge", { t: -0.5, prag: 3.1 }).nota, NEC("MERGE", "−0,5"), "minusul tipografic");
  for (const cf of [undefined, null, "x", { t: "abc", prag: 3.1 }, { t: null, prag: 3.1 }, { t: 3.5 }, { t: 3.5, prag: -1 }, { t: 3.5, prag: "3.1" }]) assert.equal(caz("merge", cf).nota, NEC0("MERGE"), "fără t valid: " + JSON.stringify(cf));
  assert.equal(caz("nu-ajuta", { t: -3.5, prag: 3.1 }).nota, NAPL("NU AJUTĂ")); assert.equal(caz("n-am-aflat", { t: 2, prag: 3.1 }).nota, NAPL("N-AM AFLAT")); assert.equal(caz("nu-ajuta").nota, NAPL("NU AJUTĂ"));
  assert.equal(caz("merge", { t: 2.7, prag: 3.1 }, "alta").nota, NEC("MERGE", "2,7"), "după verdict nota stă pe KV, nu pe amprenta probei");
  assert.equal(caz(null).nota, NOTA, "fără verdict încă: regula, cu cifrele probei"); assert.equal(caz("<script>").nota, NOTA, "verdict necunoscut în KV: ca fără verdict");
  assert.ok(!eNotaShort(String(caz(null, undefined, "alta").nota)), "fără verdict și cu altă probă: regula (care citează cifrele probei) dispare");
  for (const t of [NOTA, NEC("MERGE", "2,7"), NEC("MERGE", "3,08"), NEC0("AJUTĂ, DAR PIERDE"), TRECE("MERGE", "3,5"), NAPL("NU AJUTĂ")]) assert.deepEqual(abateri(t), [], t);
});
await test("P35 (I-994) legătura: pragul turei = pragul paginii = pragul din rândul I-994 al jurnalului cercetării; ziua paginii = ziua rândului; designul §9, BUILD_INFO și tura nu mai spun „notă, nu regulă”", () => {
  const c = ecran(), J = citeste("docs", "cercetare", "2026-12-02-trend-puternic.md"), r = J.split("\n").filter((l) => /^- \d\d\.\d\d\.\d{4} \d\d:\d\d:\d\d · I-994 /.test(l));
  assert.equal(r.length, 1, "un singur rând I-994 în jurnal"); assert.ok(J.indexOf(r[0]) > J.indexOf("- 04.12.2026 18:46:16 · Hotărârea lui"), "după hotărârea din 04.12 (capitolul 15 se scrie doar la capăt)");
  assert.equal(TTP.PRAG_CONFIRMARE.short, c.SUG_TRP_PRAG_SHORT); assert.match(r[0], /pragul t pe Short la 26 de ferestre = 3,1 /); assert.equal(String(c.SUG_TRP_PRAG_SHORT).replace(".", ","), "3,1");
  assert.equal(r[0].slice(2, 12), c.SUG_TRP_ZI_REGULA, "ziua regulii de pe pagină = ziua rândului");
  const D = citeste("docs", "superpowers", "specs", "2026-12-02-trend-puternic-design.md"); assert.doesNotMatch(D, /e o notă, nu o regulă/); assert.match(D, /I-994/);
  const B = JSON.parse(citeste("BUILD_INFO.json")).li404; assert.match(B, /I-994/); assert.doesNotMatch(B, /nota de calibrare/);
  assert.doesNotMatch(citeste("scripts", "lib", "tura-trend-puternic.mjs"), /notă, nu regulă/);
});

/* ── (2b) ideile de bot din clasamentul din KV ── */
await test("🔑 P13 ideile de bot („Pe ce aș porni”, pe revenire, pentru short) sar o perpetuă pe care GridCalcul o știe acțiune (ANT învățat), cât clasamentul din KV o mai are; fără GridCalcul sau neînvățată: ca înainte", () => {
  /* revizia (04.12): pagina învață ANT la +1,5 s, dar clasamentul din KV îl mai are până la prima tură de clasament (cel mult o oră); în ora aceea
     Sugestii / Tabloul / Grid îl arătau al 4-lea, în timp ce Acasă scria că e scos. Același filtru și în tura sugestiilor a colectorului (notările „porn”) */
  const cl = { monede: [
    { simbol: "LIT_USDT_PERP", stare: "candidat", dir: "short", scor: 0.3, volum: 5e7, f7: 0 },
    { simbol: "ANT_USDT_PERP", stare: "candidat", dir: "short", scor: 0.29, volum: 5e7, f7: 0, revenire: { revine: true } },
    { simbol: "INJ_USDT_PERP", stare: "candidat", dir: "neutru", scor: 0.2, volum: 5e7, f7: 0, revenire: { revine: true } }] };
  const idei = (G) => { const ctx = G ? { GridCalcul: G } : {}; vm.createContext(ctx); vm.runInContext(lib("idei.js") + "; this.I = Idei;", ctx); return ctx.I; };
  const nume = (l) => Array.from(l, (x) => x.simbol.replace("_USDT_PERP", ""));   /* tabloul din vm are alt prototip: refăcut aici, ca deepEqual strict să compare doar conținutul */
  const { G } = proaspete(); G.invataNuCrypto(["ANT"]); const I = idei(G);
  assert.deepEqual(nume(I.ideiBoti(cl, [], 5)), ["LIT", "INJ"], "„Pe ce aș porni”: fără ANT");
  assert.deepEqual(nume(I.shortBoti(cl, [], 5)), ["LIT"], "pentru short: fără ANT"); assert.deepEqual(nume(I.reveniriBoti(cl, [], 5)), ["INJ"], "pe revenire: fără ANT");
  assert.equal(I.ideiBotiInfo(cl, 5).candidati, 2, "candidații numărați fără acțiune");
  assert.deepEqual(nume(idei(null).ideiBoti(cl, [], 5)), ["LIT", "ANT", "INJ"], "fără GridCalcul: ca înainte");
  assert.deepEqual(nume(idei(proaspete().G).ideiBoti(cl, [], 5)), ["LIT", "ANT", "INJ"], "ANT neînvățat (GridCalcul proaspăt: nici lista Pionex, nici rezerva n-au ajuns la el): rămâne, nu se ghicește");   /* revizia hărții I-996: cu rezerva, lista picată ÎL învață */
});

/* ── versiunile și amprenta probei trend ── */
await test("P11 versiunile: Radar de la v100.404 în sus (versiune.js, package.json, index.html, sw.js, BUILD_INFO li404), colector de la v101.220 în sus", () => {
  /* v100.405: „de la … în sus” (Radarul a urcat la v100.405, colectorul la v101.221), ca P-ul de versiuni din proba v100.403 */
  const v = /export const VERSIUNE = "v100\.(\d+)";/.exec(citeste("functions", "_shared", "versiune.js")); assert.ok(v && Number(v[1]) >= 404, "versiune.js");
  const p = JSON.parse(citeste("package.json")); assert.ok(Number(p.version.split(".")[1]) >= 404, p.version); assert.equal(p.scripts["test:v100404"], "node scripts/proba-v100404.mjs"); assert.match(p.scripts.test, /npm run test:v100403 && npm run test:v100404/);
  const H = citeste("public", "index.html"), hv = H.match(/v100\.\d{3}\b/g) || []; assert.ok(hv.length >= 4 && hv.every((x) => Number(x.slice(5)) >= 404), hv.join(" ")); assert.doesNotMatch(H, /v100\.403/);
  const s = /^const CACHE="crypto-radar-v100-(\d+)";/.exec(citeste("public", "sw.js")); assert.ok(s && Number(s[1]) >= 404, "sw.js");
  const B = JSON.parse(citeste("BUILD_INFO.json")); assert.ok(Number(String(B.version).slice(5)) >= 404, B.version); assert.ok(B.li404 && B.li404.length > 200, "li404");
  const c = /const VERSIUNE_COLECTOR = "v101\.(\d+)";/.exec(citeste("scripts", "colector.mjs")); assert.ok(c && Number(c[1]) >= 220, "colector");
});
await test("🔑 P12 amprentele probei trend NEschimbate (studiul, regulile modulului, grid-calcul.js) - pre-înregistrarea din 03.12 rămâne valabilă", async () => {
  const S = await import(pathToFileURL(path.join(RAD, "scripts", "studiu-v100403-trend-puternic.mjs")).href), a = S.amprente();
  assert.deepEqual([a.studiu, a.modul, a.grid], ["8419880a57b4ba1b2f3852a9dd3413503c192b2c6af95d9c0696cc02a365b4d7", "398a03735e377ca2c66cb850b926c9e09454ae7dac7e1b5f3e4046196f1b0144", "e623cbb29232d4621b6dfe6bd112320e8ad91b6c3988586c12cef7e37fd1180a"]);
});

console.log(`\n${teste - picate}/${teste} trecute`);
if (picate) process.exitCode = 1;
