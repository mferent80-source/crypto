// Proba v100.401 (01.12.2026, el: „verifică de ce radar se încarcă foarte greu” ⇒ „fa”): pagina nu mai face 111 drumuri la fiecare deschidere.
// Măsurat pe VPS în aceeași zi: la fiecare deschidere pagina cerea serverului 111 fișiere de cod (rețeaua întâi, v74.6) și nu pornea până nu
// primea răspuns la toate; serverul (wrangler dev, un fir) le servea pe rând ⇒ 1,8–2,1 s proaspăt pornit, 4,5–5,0 s după 62 h, 3,2–14,3 s când
// era ocupat. Regula nouă din sw.js, probată aici pe PURTARE (sw.js rulat cu o rețea și un cache false, ca în garzi-v746):
//   A. versiunea paginii se citește din <meta name="app-version"> al HTML-ului adus din rețea (și stă în primul KB al index.html adevărat)
//   B. la instalare, codul (.js / .css) se ține și într-o „coajă” curată: chei ?coaja=<versiune>, scrise DOAR atunci
//   C. pagina cu versiunea service worker-ului ⇒ codul vine din coajă, fără niciun drum la server
//   D. pagina cu ALTĂ versiune (livrare nouă, SW-ul vechi încă stăpân) ⇒ rețeaua întâi, ca până acum; coaja rămâne neatinsă
//   E. client necunoscut (SW repornit, worker, fără navigare văzută) ⇒ rețeaua întâi, cache-ul doar fără rețea, ca până acum
//   F. fișier care lipsește din coajă ⇒ din rețea o dată, apoi din coajă
//   G. /api/ rămâne DOAR rețea și pentru pagina la zi (banii nu vin niciodată din cache)
//   H. pe 127.0.0.1 / localhost nu se schimbă nimic (acolo se lucrează: fișierele se schimbă sub aceeași versiune)
//   I. pagina însăși (navigarea) rămâne rețeaua întâi · K. ținerea de minte a paginilor e plafonată · L. după repornirea SW-ului: rețeaua întâi
//   J. garda „codul paginii schimbat față de origin/main ⇒ versiunea urcată” · M. scripturile repornirii de noapte · V. versiunea
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const citeste = (...p) => fs.readFileSync(path.join(RAD, ...p), "utf8");
let teste = 0, picate = 0;
async function test(nume, f) { teste++; await Promise.resolve().then(f).then(() => console.log(`  ok   ${nume}`)).catch((e) => { picate++; console.log(`  PICA ${nume}\n       ${String(e && e.stack || e).split("\n").slice(0, 3).join(" | ").slice(0, 600)}`); }); }

const SW = citeste("public", "sw.js");
const mv = /const CACHE="crypto-radar-v(\d+)-(\d+)";/.exec(SW);
const VERS = mv ? "v" + mv[1] + "." + mv[2] : "";
const ALTA = "v100.999";
const PROD = "https://radar.exemplu:8443";
const pagina = (v) => `<!doctype html><html lang="ro"><head><meta name="color-scheme"/><meta charset="utf-8"/>${v ? `<meta content="${v}" name="app-version"/>` : ""}<title>Radar</title></head><body>${"x".repeat(6000)}</body></html>`;

// O „lume”: sw.js rulat într-un context al lui, cu un cache (o singură cutie, cheia = cale + interogare) și o rețea false.
// `stare.eticheta` e scrisă în fiecare răspuns al rețelei, ca să se vadă DE UNDE a venit un fișier (din instalare sau din rețeaua de acum).
function lume({ origine = PROD, depozit = new Map() } = {}) {
  const h = {}, cereri = [], atins = [];
  const stare = { versiune: VERS, eticheta: "INSTALARE", retea: true };
  const cheie = (r) => { const u = new URL(typeof r === "string" ? r : r.url, origine); return u.pathname + u.search; };
  const cache = {
    match: async (r) => { const k = cheie(r); atins.push("match " + k); const v = depozit.get(k); return v === undefined ? undefined : new Response(v, { status: 200 }); },
    put: async (r, res) => { const k = cheie(r); atins.push("put " + k); depozit.set(k, await res.text()); },
  };
  const caches = { open: async () => cache, match: cache.match, keys: async () => [], delete: async () => true };
  const fetch = async (r) => {
    const k = cheie(r); cereri.push(k);
    if (!stare.retea) throw new TypeError("Failed to fetch");
    if (k === "/") return new Response(pagina(stare.versiune), { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
    return new Response(stare.eticheta + " " + k, { status: 200 });
  };
  const self = { addEventListener: (t, f) => { h[t] = f; }, location: new URL(origine), clients: { claim: async () => {}, matchAll: async () => [] }, skipWaiting: async () => {}, registration: {} };
  const ctx = { self, caches, fetch, Response, Request, Headers, URL, TextDecoder, console: { log() {}, warn() {}, error() {} }, clients: self.clients };
  vm.createContext(ctx);
  vm.runInContext(SW, ctx, { filename: "public/sw.js" });
  return {
    ctx, depozit, stare, cheiCoaja: () => [...depozit.keys()].filter((k) => k.includes("?coaja=")),
    async instaleaza() { let p = null; h.install({ waitUntil: (x) => { p = x; } }); await p; cereri.length = 0; atins.length = 0; },
    async cere(cale, { mode = "cors", clientId = "", resultingClientId = "", destination = "script" } = {}) {
      let raspuns = null; const deAsteptat = [];
      const ev = { request: { url: origine + cale, method: "GET", mode, destination, headers: new Headers() }, clientId, resultingClientId, respondWith: (x) => { raspuns = x; }, waitUntil: (x) => { deAsteptat.push(x); } };
      cereri.length = 0; atins.length = 0;
      h.fetch(ev);
      if (!raspuns) return { text: "(SW-ul nu răspunde - browserul merge direct la rețea)", cereri: [...cereri], atins: [...atins] };
      let r;
      try { r = await raspuns; } catch (e) { return { text: "(eroare: " + e.message + ")", cereri: [...cereri], atins: [...atins] }; }
      const text = r ? await r.text() : "(gol)";
      await Promise.allSettled(deAsteptat); await new Promise((z) => setTimeout(z, 5));
      return { text, cereri: [...cereri], atins: [...atins] };
    },
    deschide(id) { return this.cere("/", { mode: "navigate", resultingClientId: id }); },
  };
}
const shell = () => { const L = lume(); return vm.runInContext("APP_SHELL", L.ctx); };

await test("A1. versiunea paginii se citește din <meta name=\"app-version\">, în orice ordine a atributelor; fără etichetă ⇒ nimic", () => {
  const f = lume().ctx.versiuneDinHtml;
  assert.equal(typeof f, "function", "sw.js nu are versiuneDinHtml");
  assert.equal(f(pagina("v100.401")), "v100.401");
  assert.equal(f('<head><meta name="app-version" content="v100.777"></head>'), "v100.777");
  assert.equal(f("<head><meta name='app-version' content='v101.5'/></head>"), "v101.5");
  assert.equal(f(pagina("")), "");
  assert.equal(f('<meta name="alt-nume" content="v100.401">'), "");
  assert.equal(f(""), ""); assert.equal(f(null), "");
});
await test("A2. index.html adevărat își spune versiunea în primul KB, aceeași cu a service worker-ului", () => {
  assert.match(VERS, /^v\d+\.\d+$/, "nu pot citi versiunea din sw.js");
  const f = lume().ctx.versiuneDinHtml, index = citeste("public", "index.html");
  assert.equal(f(index.slice(0, 1024)), VERS);
});

/* v100.402: în coajă intră și fonturile, pictogramele și manifestul (proba-v100402); pagina, /offline și .json rămân în afara ei */
await test("B1. la instalare, fiecare fișier de cod (.js / .css) din APP_SHELL e ținut și în coajă; pagina și .json nu", async () => {
  const L = lume(); await L.instaleaza();
  const lista = shell(), cod = lista.filter((u) => /\.(js|css)$/.test(u)), restul = lista.filter((u) => !/\.(js|css)$/.test(u));
  assert.ok(cod.length >= 110 && restul.length >= 15, `cod ${cod.length}, restul ${restul.length}`);
  for (const u of cod) assert.equal(L.depozit.get(u + "?coaja=" + VERS), "INSTALARE " + u, "lipsește din coajă: " + u);
  assert.equal(L.cheiCoaja().length, lista.filter((u) => /\.(js|css|woff2|png|webmanifest)$/.test(u)).length, "în coajă sunt și alte chei decât codul și staticele");
  for (const u of ["/", "/offline", "/data/salt-univers.json", "/engine-contract.json"]) assert.equal(L.depozit.has(u + "?coaja=" + VERS), false, "nu trebuia în coajă: " + u);
  for (const u of lista) assert.ok(L.depozit.has(u), "lipsește copia obișnuită: " + u);
});

await test("C1. pagina cu versiunea service worker-ului ⇒ codul vine din coajă, fără niciun drum la server", async () => {
  const L = lume(); await L.instaleaza();
  L.stare.eticheta = "RETEA-ACUM";
  const nav = await L.deschide("c1");
  assert.deepEqual(nav.cereri, ["/"]); assert.match(nav.text, new RegExp('content="' + VERS.replace(".", "\\.") + '" name="app-version"'));
  for (const p of ["/lib/acasa.js", "/app.js", "/app.css", "/lib/tablou-bot.js"]) {
    const r = await L.cere(p, { clientId: "c1" });
    assert.equal(r.text, "INSTALARE " + p, p + " nu vine din coajă");
    assert.deepEqual(r.cereri, [], p + " a mai făcut un drum la server: " + r.cereri.join(", "));
  }
});
await test("C2. toată pagina: cele peste 110 fișiere de cod din APP_SHELL se deschid cu ZERO drumuri la server", async () => {
  const L = lume(); await L.instaleaza(); L.stare.eticheta = "RETEA-ACUM"; await L.deschide("c1");
  let drumuri = 0, n = 0;
  for (const u of shell().filter((x) => /\.(js|css)$/.test(x))) { const r = await L.cere(u, { clientId: "c1" }); drumuri += r.cereri.length; n++; assert.equal(r.text, "INSTALARE " + u); }
  assert.ok(n >= 110); assert.equal(drumuri, 0);
});

await test("D1. pagina cu ALTĂ versiune (livrare nouă, SW-ul vechi încă stăpân) ⇒ rețeaua întâi, ca până acum; coaja rămâne neatinsă", async () => {
  const L = lume(); await L.instaleaza();
  L.stare.versiune = ALTA; L.stare.eticheta = "NOU";
  await L.deschide("c2");
  const r = await L.cere("/lib/acasa.js", { clientId: "c2" });
  assert.equal(r.text, "NOU /lib/acasa.js"); assert.deepEqual(r.cereri, ["/lib/acasa.js"]);
  assert.equal(L.depozit.get("/lib/acasa.js?coaja=" + VERS), "INSTALARE /lib/acasa.js", "rețeaua a scris peste coajă");
  assert.ok(!r.atins.some((a) => a.includes("?coaja=")), "o pagină cu altă versiune a atins coaja: " + r.atins.join(", "));
});
await test("D2. HTML fără etichetă de versiune (pagină de eroare a tunelului cu 200) ⇒ rețeaua întâi", async () => {
  const L = lume(); await L.instaleaza(); L.stare.versiune = ""; L.stare.eticheta = "NOU";
  await L.deschide("c3");
  const r = await L.cere("/lib/acasa.js", { clientId: "c3" });
  assert.equal(r.text, "NOU /lib/acasa.js"); assert.deepEqual(r.cereri, ["/lib/acasa.js"]);
});

await test("E1. client necunoscut (fără navigare văzută, worker, id gol) ⇒ rețeaua întâi; fără rețea ⇒ copia obișnuită din cache", async () => {
  const L = lume(); await L.instaleaza(); L.stare.eticheta = "RETEA-ACUM";
  await L.deschide("c1");
  for (const id of ["altcineva", ""]) {
    const r = await L.cere("/lib/acasa.js", { clientId: id });
    assert.equal(r.text, "RETEA-ACUM /lib/acasa.js", "client «" + id + "»"); assert.deepEqual(r.cereri, ["/lib/acasa.js"]);
  }
  assert.equal(L.depozit.get("/lib/acasa.js?coaja=" + VERS), "INSTALARE /lib/acasa.js", "un client necunoscut a scris în coajă");
  assert.equal(L.depozit.get("/lib/acasa.js"), "RETEA-ACUM /lib/acasa.js", "rețeaua întâi nu mai împrospătează copia obișnuită");
  L.stare.retea = false;
  const o = await L.cere("/lib/grid-sim.js", { clientId: "altcineva" });
  assert.equal(o.text, "INSTALARE /lib/grid-sim.js", "fără rețea nu cade pe cache");
});

await test("F1. fișier de cod care lipsește din coajă (nu e în APP_SHELL) ⇒ din rețea o dată, apoi din coajă", async () => {
  const L = lume(); await L.instaleaza(); L.stare.eticheta = "RETEA-ACUM"; await L.deschide("c1");
  const a = await L.cere("/lib/nou-venit.js", { clientId: "c1" });
  assert.equal(a.text, "RETEA-ACUM /lib/nou-venit.js"); assert.deepEqual(a.cereri, ["/lib/nou-venit.js"]);
  L.stare.eticheta = "MAI-TARZIU";
  const b = await L.cere("/lib/nou-venit.js", { clientId: "c1" });
  assert.equal(b.text, "RETEA-ACUM /lib/nou-venit.js"); assert.deepEqual(b.cereri, []);
});
await test("F2. pagina la zi, fără rețea, fișier lipsă din coajă ⇒ cade pe copia obișnuită (nu eroare)", async () => {
  const L = lume(); await L.instaleaza(); await L.deschide("c1");
  L.depozit.delete("/lib/acasa.js?coaja=" + VERS); L.stare.retea = false;
  const r = await L.cere("/lib/acasa.js", { clientId: "c1" });
  assert.equal(r.text, "INSTALARE /lib/acasa.js");
});

/* revizia independentă (01.12): `new Worker("/lib/grid-sim-worker.js")` are drept client pagina, dar `importScripts(...)` dinăuntrul lui are
   alt client (necunoscut) ⇒ rețea. Din coajă, în fereastra unei livrări ar ieși worker VECHI cu biblioteci NOI (Simulatorul și Monte Carlo
   cu cifre greșite, fără niciun semn). Worker-ele rămân deci întregi pe drumul vechi. */
for (const destinatie of ["worker", "sharedworker"]) {
  await test("W. scriptul unui " + destinatie + " NU vine din coajă nici pentru pagina la zi (bibliotecile lui vin oricum din rețea)", async () => {
    const L = lume(); await L.instaleaza(); L.stare.eticheta = "RETEA-ACUM"; await L.deschide("c1");
    for (const p of ["/lib/grid-sim-worker.js", "/research-worker.js"]) {
      const r = await L.cere(p, { clientId: "c1", destination: destinatie });
      assert.equal(r.text, "RETEA-ACUM " + p); assert.deepEqual(r.cereri, [p]);
      assert.ok(!r.atins.some((a) => a.includes("?coaja=")), "worker-ul a atins coaja: " + r.atins.join(", "));
    }
    /* același fișier cerut ca script obișnuit al paginii (nu ca worker) vine din coajă - regula e pe felul cererii, nu pe nume */
    const s = await L.cere("/lib/grid-sim.js", { clientId: "c1", destination: "script" });
    assert.deepEqual(s.cereri, []);
  });
}

await test("G1. /api/ rămâne DOAR rețea și pentru pagina la zi: niciun cache atins, nici cu rețea, nici fără", async () => {
  const L = lume(); await L.instaleaza(); L.stare.eticheta = "RETEA-ACUM"; await L.deschide("c1");
  L.depozit.set("/api/bot-orders", "VECHI api"); L.depozit.set("/api/bot-orders?coaja=" + VERS, "VECHI api din coajă");
  const r = await L.cere("/api/bot-orders", { clientId: "c1" });
  assert.equal(r.text, "RETEA-ACUM /api/bot-orders"); assert.deepEqual(r.atins, [], "API-ul a atins cache-ul: " + r.atins.join(", "));
  L.stare.retea = false;
  const o = await L.cere("/api/bot-orders", { clientId: "c1" });
  assert.match(o.text, /^\(eroare/); assert.deepEqual(o.atins, []);
});
await test("G2. fișierele .json (date) nu vin din coajă nici pentru pagina la zi", async () => {
  const L = lume(); await L.instaleaza(); L.stare.eticheta = "RETEA-ACUM"; await L.deschide("c1");
  const r = await L.cere("/data/salt-univers.json", { clientId: "c1" });
  assert.equal(r.text, "RETEA-ACUM /data/salt-univers.json"); assert.deepEqual(r.cereri, ["/data/salt-univers.json"]);
});

for (const gazda of ["http://127.0.0.1:8788", "http://localhost:8788"]) {
  await test("H. pe " + gazda + " nu se schimbă nimic: fără coajă la instalare, codul rămâne rețeaua întâi și pentru pagina la zi", async () => {
    const L = lume({ origine: gazda }); await L.instaleaza();
    assert.deepEqual(L.cheiCoaja(), []);
    L.stare.eticheta = "RETEA-ACUM"; await L.deschide("c1");
    const r = await L.cere("/lib/acasa.js", { clientId: "c1" });
    assert.equal(r.text, "RETEA-ACUM /lib/acasa.js"); assert.deepEqual(r.cereri, ["/lib/acasa.js"]);
    assert.deepEqual(L.cheiCoaja(), []);
  });
}

await test("I1. pagina însăși rămâne rețeaua întâi: HTML-ul vine mereu de la server; fără rețea, copia", async () => {
  const L = lume(); await L.instaleaza();
  const a = await L.deschide("c1"); assert.deepEqual(a.cereri, ["/"]); assert.match(a.text, /app-version/);
  L.stare.retea = false;
  const b = await L.deschide("c2"); assert.match(b.text, /app-version/, "fără rețea navigarea nu cade pe copie");
});

await test("K1. ținerea de minte a paginilor e plafonată: cea mai veche e uitată (⇒ rețeaua întâi), cea mai nouă rămâne", async () => {
  const L = lume(); await L.instaleaza(); L.stare.eticheta = "RETEA-ACUM";
  for (let i = 0; i < 45; i++) await L.deschide("n" + i);
  const veche = await L.cere("/lib/acasa.js", { clientId: "n0" }), noua = await L.cere("/lib/acasa.js", { clientId: "n44" });
  assert.deepEqual(veche.cereri, ["/lib/acasa.js"]); assert.deepEqual(noua.cereri, []);
  assert.ok(vm.runInContext("pagini.size", L.ctx) <= 30, "peste 30 de pagini ținute minte");
});

await test("L1. după repornirea service worker-ului (memorie pierdută, același cache) ⇒ pagina de dinainte e necunoscută: rețeaua întâi", async () => {
  const L = lume(); await L.instaleaza(); await L.deschide("c1");
  const L2 = lume({ depozit: L.depozit }); L2.stare.eticheta = "RETEA-ACUM";
  const r = await L2.cere("/lib/acasa.js", { clientId: "c1" });
  assert.equal(r.text, "RETEA-ACUM /lib/acasa.js"); assert.deepEqual(r.cereri, ["/lib/acasa.js"]);
});

await test("J1. garda versiunii: codul paginii schimbat la aceeași versiune ⇒ pică; cu versiunea urcată sau fără cod schimbat ⇒ trece", async () => {
  const g = await import(pathToFileURL(path.join(RAD, "scripts", "garda-versiune-pagina.mjs")).href);
  const pe = (schimbate, acum, ref) => g.judeca({ schimbate, versiuneAcum: acum, versiuneRef: ref });
  assert.equal(pe(["public/lib/acasa.js"], "v100.401", "v100.401").ok, false);
  assert.match(pe(["public/lib/acasa.js", "public/app.css"], "v100.401", "v100.401").mesaj, /2 fișiere.*v100\.401.*public\/lib\/acasa\.js/);
  assert.equal(pe(["public/lib/acasa.js"], "v100.402", "v100.401").ok, true);
  assert.equal(pe(["public/app.js"], "v100.401", "v100.401").ok, false);
  assert.equal(pe(["public/research-worker.js"], "v100.401", "v100.401").ok, false);
  /* ce nu vine din coajă nu cere versiune nouă: pagina, service worker-ul, datele, probele, serverul */
  assert.equal(pe(["public/index.html", "public/sw.js", "public/data/salt-univers.json", "scripts/colector.mjs", "functions/api/market.js", "public/engine-contract.json"], "v100.401", "v100.401").ok, true);
  assert.equal(pe([], "v100.401", "v100.401").ok, true);
  assert.equal(pe(["public/lib/acasa.js"], "", "v100.401").ok, false, "versiune necitită ⇒ nu trece");
  /* revizia independentă: „diferită” nu ajunge - o versiune dată ÎNAPOI (v100.402 ⇒ v100.401 cu alt cod) ar lăsa browserele cu SW-ul 401 pe coaja veche */
  assert.equal(pe(["public/lib/acasa.js"], "v100.401", "v100.402").ok, false, "versiunea a mers înapoi ⇒ nu trece");
  assert.match(pe(["public/lib/acasa.js"], "v100.401", "v100.402").mesaj, /ÎNAPOI/);
  assert.equal(pe(["public/lib/acasa.js"], "v100.1000", "v100.999").ok, true, "comparația e pe numere, nu pe text");
  assert.equal(pe(["public/lib/acasa.js"], "v101.1", "v100.999").ok, true);
  /* copia care nu e adusă la zi cu referința (referința a mers înainte) nu poate fi judecată: sare, spunând-o */
  const inUrma = g.judeca({ schimbate: ["public/lib/acasa.js"], versiuneAcum: "v100.401", versiuneRef: "v100.402", laZi: false });
  assert.equal(inUrma.ok, true); assert.equal(inUrma.sarit, true); assert.match(inUrma.mesaj, /SAR/);
});
await test("J3. garda versiunii rulează și la împingerea directă (hook-ul pre-push), cu ocolire numită", () => {
  const h = citeste("scripts", "inainte-de-push.mjs");
  assert.match(h, /garda-versiune-pagina\.mjs/); assert.match(h, /verificaIntervalul\(RAD, iv\)/); assert.match(h, /SARI_GARDA_VERSIUNE/);
  /* garda stă ÎNAINTEA ieșirilor timpurii ale probelor de ecran (toate sărite / nicio schimbare în public/ / serverul oprit) */
  assert.ok(h.indexOf("verificaIntervalul(RAD, iv)") < h.indexOf('probele de ecran: sărite ("'), "garda vine după o ieșire timpurie");
});
await test("J4. garda pe un interval de împins: citește versiunile din cele două capete și fișierele dintre ele", async () => {
  const g = await import(pathToFileURL(path.join(RAD, "scripts", "garda-versiune-pagina.mjs")).href);
  assert.equal(typeof g.verificaIntervalul, "function");
  /* HEAD..HEAD: nimic schimbat ⇒ trece; un capăt care nu există ⇒ nu trece în tăcere */
  assert.equal(g.verificaIntervalul(RAD, "HEAD..HEAD").ok, true);
  const rau = g.verificaIntervalul(RAD, "nu-exista-ramura-asta..HEAD"); assert.equal(rau.ok, false); assert.match(rau.mesaj, /nu pot/);
});
await test("J2. garda versiunii pe depozitul de acum, față de origin/main: trece (sau spune limpede de ce sare)", async () => {
  const g = await import(pathToFileURL(path.join(RAD, "scripts", "garda-versiune-pagina.mjs")).href);
  const r = g.verificaDepozitul(RAD);
  assert.equal(r.ok, true, r.mesaj);
  assert.ok(r.mesaj && r.mesaj.length > 10);
});

await test("M1. repornirea de noapte e în depozit (scripts/vps), doar ASCII, iar numărătoarea proceselor e învelită în @( )", () => {
  const s = citeste("scripts", "vps", "repornire-noapte.ps1"), t = citeste("scripts", "vps", "repornire-noapte-sarcina.ps1");
  for (const [nume, txt] of [["repornire-noapte.ps1", s], ["repornire-noapte-sarcina.ps1", t]]) assert.equal((txt.match(/[^\x00-\x7F]/g) || []).length, 0, nume + " are caractere ne-ASCII (PowerShell 5.1 le citește greșit fără BOM)");
  /* 01.12: `$c = colectorul; $c.Count` e gol în PowerShell 5.1 când funcția întoarce un singur proces ⇒ serverul era oprit înaintea colectorului */
  assert.equal((s.match(/=\s*(colectorul|serverulWorkerd)\b/g) || []).length, 0, "un apel de numărare fără @( )");
  assert.ok((s.match(/@\(colectorul\)/g) || []).length >= 2 && (s.match(/@\(serverulWorkerd\)/g) || []).length >= 2);
  assert.match(s, /colector-iesi\.semnal[\s\S]*Stop-Process[\s\S]*schtasks \/Run \/TN 'Crypto Radar pornire'/, "ordinea: colectorul, serverul, lansatorul");
  assert.match(s, /\$tinta\.Count -gt 15 -or \$straine\.Count/); assert.match(t, /-LogonType S4U -RunLevel Highest/); assert.match(t, /\$Ora = '04:34'/);
});
await test("M2. repornirea de noapte nu livrează singură: întreabă GitHub și sare dacă pe server e alt cod (sau nu poate întreba), ÎNAINTE să oprească ceva", () => {
  const s = citeste("scripts", "vps", "repornire-noapte.ps1");
  const iFetch = s.indexOf("git fetch --quiet origin main"), iSemnal = s.indexOf("New-Item -ItemType File -Force (Join-Path $rad 'data\\colector-iesi.semnal')");
  assert.ok(iFetch > 0 && iSemnal > 0 && iFetch < iSemnal, "întrebarea către GitHub nu e înaintea semnalului de oprire");
  const bloc = s.slice(iFetch, iSemnal);
  assert.match(bloc, /\$LASTEXITCODE -ne 0\) \{ scrie '[^']*git fetch a picat[^']*'; exit 0 \}/);
  assert.match(bloc, /\$aici -ne \$acolo\) \{[\s\S]{0,400}NU repornesc[\s\S]{0,120}exit 0/);
});
await test("M3. un eșec al repornirii de noapte pleacă pe canalul de alerte (texte cu diacritice în .mjs, alese după cod), nu rămâne doar în jurnal", async () => {
  const s = citeste("scripts", "vps", "repornire-noapte.ps1");
  for (const fel of ["server", "kv", "colector", "port"]) assert.match(s, new RegExp("anunta '" + fel + "' "), "scriptul nu anunță: " + fel);
  const a = await import(pathToFileURL(path.join(RAD, "scripts", "vps", "repornire-noapte-anunt.mjs")).href);
  for (const fel of ["server", "kv", "colector", "port"]) { const m = a.textAnunt(fel, "x"); assert.ok(m && ["critic", "atentie"].includes(m.nivel) && m.titlu.length > 20 && m.mesaj.length > 60, fel); assert.match(m.titlu + m.mesaj, /[ăâîșț]/); assert.match(m.mesaj, /Amănunt: x\./); }
  assert.equal(a.textAnunt("server", "").mesaj.includes("Amănunt"), false);
  assert.equal(a.textAnunt("altceva", "x"), null);
});
await test("M4. măsurătoarea cu Chrome adevărat a cojii e în depozit (singura probă a căii noi într-un browser: pe 127.0.0.1 calea e oprită)", () => {
  const m = citeste("scripts", "masoara-coaja-browser.mjs");
  assert.match(m, /serviceWorkerResponseSource/); assert.match(m, /--unsafely-treat-insecure-origin-as-secure/); assert.match(m, /--host-resolver-rules/);
  assert.match(m, /NU a fost pus la loc octet cu octet/);
});

await test("V. versiunea v100.401 (index, sw, versiune.js, package + lanț după v100.400, BUILD_INFO)", () => {
  const pk = JSON.parse(citeste("package.json")), bi = JSON.parse(citeste("BUILD_INFO.json"));
  assert.ok(+pk.version.split(".")[1] >= 401); assert.ok(+(/^v100\.(\d+)$/.exec(bi.version) || [])[1] >= 401); assert.ok(bi.li401 && bi.li401.length > 100); assert.match(bi.badge, /^v100\.\d+ · /);
  assert.ok((citeste("public", "index.html").match(/v100\.(\d+)/g) || []).filter((v) => +v.slice(5) >= 401).length >= 2); assert.ok(+mv[2] >= 401); assert.ok(+(/"v100\.(\d+)"/.exec(citeste("functions", "_shared", "versiune.js")) || [])[1] >= 401);
  assert.match(pk.scripts.test, /npm run test:v100400 && npm run test:v100401 && /); assert.equal(pk.scripts["test:v100401"], "node scripts/proba-v100401-coaja.mjs");
});

console.log(`\nproba v100.401 (codul paginii din coajă): ${teste - picate} / ${teste}`);
process.exit(picate ? 1 : 0);
