// Proba v100.402 (01.12.2026, el: „fa idei” după raportul v100.401): ideile 1 și 2 (a 3-a exista deja - scripts/lib/sanatate-rute.mjs, I-833).
//   S. fonturile, pictogramele și manifestul unei pagini la zi vin din coajă, FĂRĂ cererea de împrospătare din spate (până acum: copia din
//      cache pe loc + o cerere la server pentru fiecare, la fiecare deschidere - vreo 15, care țin serverul ocupat); altă versiune, client
//      necunoscut, 127.0.0.1 / localhost ⇒ ca până acum
//   G. garda versiunii le cuprinde: un font / o pictogramă schimbată la aceeași versiune ⇒ pică
//   P. paza cojii (scripts/lib/paza-coaja.mjs): judecata unei măsurători cu Chrome - codul vine din coajă, pagina pornește, service worker-ul
//      nu mai face drumuri la server pentru cod și statice
//   T. unealta de măsurat e și modul (masoara), iar paza de pe VPS (scripts/vps/paza-coaja.mjs) are sarcina ei · V. versiunea
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const citeste = (...p) => fs.readFileSync(path.join(RAD, ...p), "utf8");
const modul = (...p) => import(pathToFileURL(path.join(RAD, ...p)).href);
let teste = 0, picate = 0;
async function test(nume, f) { teste++; await Promise.resolve().then(f).then(() => console.log(`  ok   ${nume}`)).catch((e) => { picate++; console.log(`  PICA ${nume}\n       ${String(e && e.stack || e).split("\n").slice(0, 3).join(" | ").slice(0, 600)}`); }); }

const SW = citeste("public", "sw.js");
const mv = /const CACHE="crypto-radar-v(\d+)-(\d+)";/.exec(SW);
const VERS = mv ? "v" + mv[1] + "." + mv[2] : "";
const PROD = "https://radar.exemplu:8443";
const pagina = (v) => `<!doctype html><html lang="ro"><head><meta charset="utf-8"/><meta content="${v}" name="app-version"/><title>Radar</title></head><body>${"x".repeat(3000)}</body></html>`;
// aceeași „lume” ca în proba v100.401: sw.js rulat cu un cache și o rețea false; eticheta arată de unde a venit un fișier
function lume({ origine = PROD } = {}) {
  const h = {}, cereri = [], depozit = new Map();
  const stare = { versiune: VERS, eticheta: "INSTALARE", retea: true };
  const cheie = (r) => { const u = new URL(typeof r === "string" ? r : r.url, origine); return u.pathname + u.search; };
  const cache = { match: async (r) => { const v = depozit.get(cheie(r)); return v === undefined ? undefined : new Response(v, { status: 200 }); }, put: async (r, res) => { depozit.set(cheie(r), await res.text()); } };
  const caches = { open: async () => cache, match: cache.match, keys: async () => [], delete: async () => true };
  const fetch = async (r) => { const k = cheie(r); cereri.push(k); if (!stare.retea) throw new TypeError("Failed to fetch"); return k === "/" ? new Response(pagina(stare.versiune), { status: 200 }) : new Response(stare.eticheta + " " + k, { status: 200 }); };
  const self = { addEventListener: (t, f) => { h[t] = f; }, location: new URL(origine), clients: { claim: async () => {}, matchAll: async () => [] }, skipWaiting: async () => {}, registration: {} };
  const ctx = { self, caches, fetch, Response, Request, Headers, URL, TextDecoder, console: { log() {}, warn() {}, error() {} }, clients: self.clients };
  vm.createContext(ctx); vm.runInContext(SW, ctx, { filename: "public/sw.js" });
  return {
    ctx, depozit, stare,
    async instaleaza() { let p = null; h.install({ waitUntil: (x) => { p = x; } }); await p; cereri.length = 0; },
    async cere(cale, { mode = "cors", clientId = "", resultingClientId = "", destination = "font" } = {}) {
      let raspuns = null; const deAsteptat = [];
      cereri.length = 0;
      h.fetch({ request: { url: origine + cale, method: "GET", mode, destination, headers: new Headers() }, clientId, resultingClientId, respondWith: (x) => { raspuns = x; }, waitUntil: (x) => { deAsteptat.push(x); } });
      if (!raspuns) return { text: "(SW-ul nu răspunde)", cereri: [...cereri] };
      let r; try { r = await raspuns; } catch (e) { return { text: "(eroare: " + e.message + ")", cereri: [...cereri] }; }
      const text = r ? await r.text() : "(gol)";
      await Promise.allSettled(deAsteptat); await new Promise((z) => setTimeout(z, 8));
      return { text, cereri: [...cereri] };
    },
    deschide(id) { return this.cere("/", { mode: "navigate", resultingClientId: id, destination: "document" }); },
  };
}
const FONT = "/fonts/ibm-plex-sans-latin-400-normal.woff2", POZA = "/icon-192.png", MANIFEST = "/manifest.webmanifest";

await test("S1. la instalare, fonturile, pictogramele și manifestul din APP_SHELL sunt ținute și în coajă (pe lângă cod); pagina, /offline și .json nu", async () => {
  const L = lume(); await L.instaleaza();
  const lista = vm.runInContext("APP_SHELL", L.ctx), statice = lista.filter((u) => /\.(woff2|png|webmanifest)$/.test(u));
  assert.ok(statice.length >= 15, "statice în APP_SHELL: " + statice.length);
  for (const u of statice) assert.equal(L.depozit.get(u + "?coaja=" + VERS), "INSTALARE " + u, "lipsește din coajă: " + u);
  for (const u of ["/", "/offline", "/data/salt-univers.json", "/engine-contract.json"]) assert.equal(L.depozit.has(u + "?coaja=" + VERS), false, "nu trebuia în coajă: " + u);
});
await test("S2. pagina la zi: fontul, pictograma și manifestul vin din coajă, fără NICIO cerere la server (nici cea de împrospătare din spate)", async () => {
  const L = lume(); await L.instaleaza(); L.stare.eticheta = "RETEA-ACUM"; await L.deschide("c1");
  for (const p of [FONT, POZA, MANIFEST]) {
    const r = await L.cere(p, { clientId: "c1" });
    assert.equal(r.text, "INSTALARE " + p); assert.deepEqual(r.cereri, [], p + " a făcut un drum la server: " + r.cereri.join(", "));
  }
});
await test("S3. client necunoscut sau pagină de ALTĂ versiune ⇒ ca până acum: copia din cache pe loc + cererea de împrospătare din spate; coaja neatinsă", async () => {
  const L = lume(); await L.instaleaza(); L.stare.eticheta = "RETEA-ACUM";
  const a = await L.cere(FONT, { clientId: "necunoscut" });
  assert.equal(a.text, "INSTALARE " + FONT); assert.deepEqual(a.cereri, [FONT]);
  assert.equal(L.depozit.get(FONT), "RETEA-ACUM " + FONT, "împrospătarea din spate nu a scris copia obișnuită");
  assert.equal(L.depozit.get(FONT + "?coaja=" + VERS), "INSTALARE " + FONT, "împrospătarea a scris peste coajă");
  L.stare.versiune = "v100.999"; L.stare.eticheta = "NOU"; await L.deschide("c2");
  const b = await L.cere(POZA, { clientId: "c2" });
  assert.deepEqual(b.cereri, [POZA]); assert.equal(L.depozit.get(POZA + "?coaja=" + VERS), "INSTALARE " + POZA);
});
await test("S4. pagina la zi, static care lipsește din coajă ⇒ cade pe drumul vechi (cache pe loc sau rețea), nu pe eroare", async () => {
  const L = lume(); await L.instaleaza(); await L.deschide("c1"); L.stare.eticheta = "RETEA-ACUM";
  L.depozit.delete(FONT + "?coaja=" + VERS);
  const a = await L.cere(FONT, { clientId: "c1" }); assert.equal(a.text, "INSTALARE " + FONT); assert.deepEqual(a.cereri, [FONT]);
  const b = await L.cere("/fonts/font-nou.woff2", { clientId: "c1" }); assert.equal(b.text, "RETEA-ACUM /fonts/font-nou.woff2");
});
await test("S5. ce nu e static cu extensie cunoscută (/offline, o poză .jpg) rămâne pe drumul vechi și pentru pagina la zi", async () => {
  const L = lume(); await L.instaleaza(); L.stare.eticheta = "RETEA-ACUM"; await L.deschide("c1");
  const r = await L.cere("/offline", { clientId: "c1", destination: "document" });
  assert.equal(r.text, "INSTALARE /offline"); assert.deepEqual(r.cereri, ["/offline"]);
  const j = await L.cere("/poza.jpg", { clientId: "c1", destination: "image" });
  assert.equal(j.text, "RETEA-ACUM /poza.jpg"); assert.deepEqual(j.cereri, ["/poza.jpg"]);
  assert.equal(L.depozit.has("/poza.jpg?coaja=" + VERS), false);
});
for (const gazda of ["http://127.0.0.1:8788", "http://localhost:8788"]) {
  await test("S6. pe " + gazda + " nimic schimbat: fontul unei pagini la zi face în continuare cererea de împrospătare; nicio cheie de coajă", async () => {
    const L = lume({ origine: gazda }); await L.instaleaza(); L.stare.eticheta = "RETEA-ACUM"; await L.deschide("c1");
    const r = await L.cere(FONT, { clientId: "c1" });
    assert.deepEqual(r.cereri, [FONT]); assert.equal([...L.depozit.keys()].filter((k) => k.includes("?coaja=")).length, 0);
  });
}

await test("G1. garda versiunii cuprinde și staticele din coajă: un font / o pictogramă / manifestul schimbat la aceeași versiune ⇒ pică", async () => {
  const g = await modul("scripts", "garda-versiune-pagina.mjs");
  const pe = (f, acum, ref) => g.judeca({ schimbate: f, versiuneAcum: acum, versiuneRef: ref });
  for (const f of ["public/fonts/ibm-plex-sans-latin-400-normal.woff2", "public/icon-192.png", "public/manifest.webmanifest"]) {
    assert.equal(pe([f], "v100.402", "v100.402").ok, false, f); assert.equal(pe([f], "v100.403", "v100.402").ok, true, f);
  }
  assert.equal(pe(["public/index.html", "public/sw.js", "public/offline.html", "public/data/salt-univers.json"], "v100.402", "v100.402").ok, true);
});

const rand = (o) => Object.assign({ nume: "deschiderea 1 cu service worker", gata: true, html: "v100.402", navTo: "function", tablo: "object", stapan: true, cod: 110, dinCoaja: 110, reteaPrinSw: 0, direct: 0, codPicat: 0, exceptii: 0, primaExceptie: "", swRetea: 9, swReteaCod: 0, swReteaStatice: 0, swNumarat: true }, o || {});
const prima = (o) => rand(Object.assign({ nume: "prima vizită (fără service worker)", stapan: false, dinCoaja: 0, direct: 110, swRetea: 0, swNumarat: false }, o || {}));
await test("P1. paza cojii: o măsurătoare bună (prima vizită + două deschideri din coajă) ⇒ nicio abatere", async () => {
  const P = await modul("scripts", "lib", "paza-coaja.mjs");
  const r = P.judecaCoaja([prima(), rand(), rand({ nume: "deschiderea 2 cu service worker" })], { versiune: "v100.402", serviceWorker: true });
  assert.deepEqual(r.abateri, []); assert.equal(r.ok, true); assert.match(r.rezumat, /110 din 110 fișiere de cod din coajă/);
});
await test("P2. paza cojii: codul prin rețea, pagina care nu pornește, altă versiune, service worker-ul care nu preia, erori ⇒ abateri numite, cu nivelul lor", async () => {
  const P = await modul("scripts", "lib", "paza-coaja.mjs");
  const pe = (randuri, d) => P.judecaCoaja(randuri, Object.assign({ versiune: "v100.402", serviceWorker: true }, d || {}));
  const a = pe([prima(), rand({ dinCoaja: 0, reteaPrinSw: 110, swReteaCod: 110 })]);
  assert.equal(a.ok, false); assert.match(a.abateri[0].text, /nu vine din coajă.*110 din 110/); assert.equal(a.abateri[0].nivel, "atentie");
  assert.equal(a.abateri.length, 1, "același fapt spus de două ori: " + a.abateri.map((x) => x.text).join(" | "));
  const b = pe([prima(), rand({ navTo: "undefined" })]);
  assert.equal(b.abateri[0].nivel, "critic"); assert.match(b.abateri[0].text, /nu pornește/);
  assert.match(pe([prima(), rand({ html: "v100.401" })]).abateri[0].text, /v100\.401.*v100\.402/);
  const c = pe([prima()], { serviceWorker: false }); assert.equal(c.ok, false); assert.match(c.abateri[0].text, /nu a preluat pagina/);
  assert.match(pe([prima(), rand({ exceptii: 2, primaExceptie: "TypeError: x" })]).abateri[0].text, /2 erori.*TypeError: x/);
  assert.match(pe([prima(), rand({ codPicat: 3 })]).abateri[0].text, /3 fișiere de cod/);
  assert.match(pe([prima(), rand({ cod: 12, dinCoaja: 12 })]).abateri[0].text, /doar 12 fișiere de cod/);
  /* drumurile făcute de service worker însuși (numărate pe ținta lui): cod sau statice la rețea deși pagina le-a primit „din cache” */
  assert.match(pe([prima(), rand({ swReteaStatice: 14 })]).abateri[0].text, /14 cereri.*fonturi/);
  assert.match(pe([prima(), rand({ swReteaCod: 5 })]).abateri[0].text, /5 cereri de cod/);
  /* dacă ținta service worker-ului nu a putut fi urmărită, paza o spune - nu trece în tăcere pe jumătate de verificare */
  assert.match(pe([prima(), rand({ swNumarat: false })]).abateri[0].text, /nu am putut număra/);
  /* revizia: zero drumuri ale service worker-ului e cu neputință (pagina și datele trec mereu prin el) ⇒ tot „nenumărat”, nu „ok” */
  assert.equal(pe([prima(), rand({ swNumarat: true, swRetea: 0 })]).abateri[0].cheie, "sw-nenumarat");
  /* revizia: fonturile / pictogramele care nu ajung în pagină (ramura nouă stricată ar da eroare) nu mai trec drept „ok” */
  const f = pe([prima(), rand({ staticePicate: 3 })]); assert.equal(f.ok, false); assert.equal(f.abateri[0].cheie, "statice-picate"); assert.match(f.abateri[0].text, /3 .*nu au ajuns în pagină/);
  assert.equal(pe([]).ok, false);
  /* fiecare abatere are o cheie stabilă (fără cifre), ca să poată fi recunoscută la a doua măsurătoare */
  assert.equal(a.abateri[0].cheie, "cod-la-retea"); assert.equal(b.abateri[0].cheie, "nu-porneste"); assert.equal(c.abateri[0].cheie, "fara-sw");
});
await test("P4. revizia: aceeași stricăciune cu ALTE cifre la a doua măsurătoare (7 fișiere la server, apoi 6) e recunoscută după cheie, nu după text", async () => {
  const P = await modul("scripts", "lib", "paza-coaja.mjs");
  const d = { versiune: "v100.402", serviceWorker: true };
  const unu = P.judecaCoaja([prima(), rand({ dinCoaja: 103, reteaPrinSw: 7 })], d), doi = P.judecaCoaja([prima(), rand({ dinCoaja: 104, reteaPrinSw: 6, exceptii: 1, primaExceptie: "x" })], d);
  assert.notEqual(unu.abateri[0].text, doi.abateri[0].text);
  const r = P.repetate(unu.abateri, doi.abateri);
  assert.deepEqual(r.map((x) => x.cheie), ["cod-la-retea"]); assert.match(r[0].text, /6 din 110/, "se păstrează textul celei de-a doua măsurători");
});
const paza = async (masuratori, d) => {
  const P = await modul("scripts", "lib", "paza-coaja.mjs");
  const jurnal = [], anunturi = [], pauze = []; let i = 0;
  const bun = { ok: true, abateri: [], rezumat: "110 din 110" }, rau = (n) => ({ ok: false, abateri: [{ cheie: "cod-la-retea", nivel: "atentie", text: "codul nu vine din coajă: " + n + " din 110 fișiere au mers la server" }], rezumat: "rău" });
  const r = await P.ruleazaPaza(Object.assign({
    sanatos: async () => true, asteapta: async (ms) => { pauze.push(ms); }, scrie: (t) => jurnal.push(t), anunta: async (m) => { anunturi.push(m); }, motiv: "proba",
    masoara: async () => { const x = masuratori[i++]; if (x === "bun") return bun; if (x === "pica") throw Error("Chrome nu a pornit"); return rau(x); },
  }, d || {}));
  return { r, jurnal, anunturi, pauze, masurat: i };
};
await test("P5. fluxul pazei: bine din prima ⇒ o singură măsurătoare, niciun anunț; abatere, apoi bine ⇒ niciun anunț", async () => {
  const a = await paza(["bun"]); assert.equal(a.r.cod, 0); assert.equal(a.masurat, 1); assert.equal(a.anunturi.length, 0); assert.match(a.jurnal.join(" "), /ok: 110 din 110/);
  const b = await paza([7, "bun"]); assert.equal(b.r.cod, 0); assert.equal(b.masurat, 2); assert.equal(b.anunturi.length, 0); assert.deepEqual(b.pauze, [60000]);
});
await test("P6. fluxul pazei: stricăciune la AMBELE măsurători, cu cifre diferite (7, apoi 6) ⇒ anunț, cod 1 (înainte ar fi ieșit „ok”)", async () => {
  const a = await paza([7, 6]);
  assert.equal(a.r.cod, 1); assert.equal(a.anunturi.length, 1); assert.match(a.anunturi[0].mesaj, /6 din 110/); assert.match(a.anunturi[0].titlu, /coaj/i);
});
await test("P7. fluxul pazei: o măsurătoare care pică se reia o dată (o pățanie trecătoare nu sună); pică de două ori ⇒ „nu a putut măsura”, cod 2", async () => {
  const a = await paza(["pica", "bun"]); assert.equal(a.r.cod, 0); assert.equal(a.anunturi.length, 0); assert.equal(a.masurat, 2);
  const b = await paza(["pica", "pica"]); assert.equal(b.r.cod, 2); assert.equal(b.anunturi.length, 1); assert.match(b.anunturi[0].titlu, /nu a putut măsura/); assert.match(b.anunturi[0].mesaj, /Chrome nu a pornit/);
  /* abatere, apoi măsurătoare picată: niciuna n-a ieșit bine ⇒ anunț, cu ce s-a văzut prima dată */
  const c = await paza([7, "pica"]); assert.equal(c.r.cod, 2); assert.equal(c.anunturi.length, 1); assert.match(c.anunturi[0].mesaj, /7 din 110/);
});
await test("P8. fluxul pazei: serverul oprit ⇒ nicio măsurătoare și NICIUN anunț de „coajă” (pana serverului are alerta ei), cod 2; --o-data ⇒ fără a doua măsurătoare", async () => {
  const a = await paza(["bun"], { sanatos: async () => false }); assert.equal(a.r.cod, 2); assert.equal(a.masurat, 0); assert.equal(a.anunturi.length, 0); assert.match(a.jurnal.join(" "), /serverul nu răspunde/);
  const b = await paza([7, "bun"], { oData: true }); assert.equal(b.r.cod, 1); assert.equal(b.masurat, 1); assert.equal(b.anunturi.length, 1); assert.deepEqual(b.pauze, []);
});
await test("P3. paza cojii: mesajul pentru Discord are titlu, nivelul cel mai grav și toate abaterile; fără abateri ⇒ niciun mesaj", async () => {
  const P = await modul("scripts", "lib", "paza-coaja.mjs");
  const j = P.judecaCoaja([prima(), rand({ navTo: "undefined", exceptii: 1, primaExceptie: "ReferenceError: y" })], { versiune: "v100.402", serviceWorker: true });
  const m = P.mesajCoaja(j, "dimineata");
  assert.equal(m.nivel, "critic"); assert.match(m.titlu, /coaj/i); assert.match(m.mesaj, /nu pornește/); assert.match(m.mesaj, /ReferenceError: y/); assert.match(m.mesaj, /Ctrl\+F5/);
  assert.equal(P.mesajCoaja(P.judecaCoaja([prima(), rand()], { versiune: "v100.402", serviceWorker: true }), "dimineata"), null);
});

await test("T1. unealta de măsurat e și modul: exportă masoara(), iar rulată direct rămâne unealta de linie de comandă; numără și drumurile service worker-ului", () => {
  const m = citeste("scripts", "masoara-coaja-browser.mjs");
  assert.match(m, /export async function masoara\(/); assert.match(m, /Target\.attachToTarget/); assert.match(m, /service_worker/); assert.match(m, /swReteaStatice/);
  assert.match(m, /process\.argv\[1\] && path\.resolve\(process\.argv\[1\]\) === fileURLToPath\(import\.meta\.url\)/);
  /* revizia: portul de depanare îl alege Chrome (fără ciocniri cu probele de ecran), termenul e ÎN unealtă (ca oprirea browserului și ștergerea
     profilului să ruleze și la depășire), iar ținta service worker-ului se socotește urmărită doar după ce rețeaua ei a pornit */
  assert.match(m, /--remote-debugging-port=0/); assert.match(m, /DevToolsActivePort/); assert.doesNotMatch(m, /Math\.random\(\)/);
  assert.match(m, /termenMs/); assert.match(m, /staticePicate/);
  assert.match(m, /brw\.cdp\("Network\.enable", \{\}, r\.sessionId\)\.then\(\(\) => \{ sesiuniSw\.add\(r\.sessionId\); \}\)/);
});
await test("T2. paza de pe VPS deschide pagina sub un nume de gazdă legat de 127.0.0.1 (singurul fel în care coaja e pornită pe serverul local), fără parolă", () => {
  const p = citeste("scripts", "vps", "paza-coaja.mjs"), s = citeste("scripts", "vps", "paza-coaja-sarcina.ps1");
  assert.match(p, /radar\.paza/); assert.match(p, /mapare: GAZDA \+ "=127\.0\.0\.1"/); assert.match(p, /judecaCoaja/); assert.match(p, /ruleazaPaza\(/); assert.match(p, /mesajDiscord/); assert.match(p, /paza-coaja\.log/);
  assert.match(p, /termenMs: TERMEN_MS/); assert.match(s, /New-TimeSpan -Minutes 12/);
  assert.doesNotMatch(p, /APP_API_TOKEN/, "paza cojii nu are nevoie de parola aplicației");
  assert.match(s, /Crypto Radar paza cojii/); assert.match(s, /-LogonType S4U -RunLevel Limited/); assert.match(s, /'07:46'/);
  assert.equal((s.match(/[^\x00-\x7F]/g) || []).length, 0, "scriptul sarcinii are caractere ne-ASCII");
});

await test("V. versiunea v100.402 (index, sw, versiune.js, package + lanț după v100.401, BUILD_INFO)", () => {
  const pk = JSON.parse(citeste("package.json")), bi = JSON.parse(citeste("BUILD_INFO.json"));
  assert.ok(+pk.version.split(".")[1] >= 402); assert.ok(+(/^v100\.(\d+)$/.exec(bi.version) || [])[1] >= 402); assert.ok(bi.li402 && bi.li402.length > 100);
  assert.ok((citeste("public", "index.html").match(/v100\.(\d+)/g) || []).filter((v) => +v.slice(5) >= 402).length >= 2); assert.ok(+mv[2] >= 402); assert.ok(+(/"v100\.(\d+)"/.exec(citeste("functions", "_shared", "versiune.js")) || [])[1] >= 402);
  assert.match(pk.scripts.test, /npm run test:v100401 && npm run test:v100402 && /); assert.equal(pk.scripts["test:v100402"], "node scripts/proba-v100402-coaja-statice.mjs");
});

console.log(`\nproba v100.402 (staticele din coajă + paza cojii): ${teste - picate} / ${teste}`);
process.exit(picate ? 1 : 0);
