/* Proba v100.407 (05.12.2026, el: „fa idei”, ideea 2): LIVRAREA NU MAI PUBLICĂ FĂRĂ PROBELE DE ECRAN. Până acum, când copia atingea public/ și
   serverul de pe 8788 servea alt cod, poarta de dinaintea împingerii scria „probele de ecran: sărite - serverul de pe 8788 servește vX, iar depozitul
   din care împingi are vY” și livrarea împingea oricum (doar un avertisment în „REZULTAT”). Acum livreaza întreabă health-ul de pe 8788 ÎNAINTE de
   rebase / npm test: altă versiune decât copia (sau niciun răspuns) ⇒ se oprește fără să atingă nimic; COPIE_FARA_ECRAN=1 o lasă să meargă ca înainte.
   Pe un depozit de încercare (ca scripts/proba-copie-de-lucru.mjs), cu un server de sănătate de probă pe un port liber (COPIE_SANATATE_URL), fără rețea.
     node scripts/proba-v100407-livrare.mjs */
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const UNEALTA = path.join(path.dirname(fileURLToPath(import.meta.url)), "copie-de-lucru.mjs");
const L = await import(pathToFileURL(UNEALTA).href);
const T = fs.mkdtempSync(path.join(os.tmpdir(), "proba-livrare-407-"));
const ORIGIN = path.join(T, "origin.git"), RAD = path.join(T, "crypto"), COPIE = path.join(T, "crypto-lucru-t1");
const sh = (cwd, ...a) => { const r = spawnSync("git", a, { cwd, encoding: "utf8" }); if (r.status !== 0) throw new Error(`git ${a.join(" ")}: ${r.stderr}`); return String(r.stdout).trim(); };
const pune = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const cfg = (cwd) => { sh(cwd, "config", "user.email", "proba@local"); sh(cwd, "config", "user.name", "proba"); sh(cwd, "config", "core.autocrlf", "false"); };
const comite = (cwd, f, s, msg) => { pune(path.join(cwd, f), s); sh(cwd, "add", "-A"); sh(cwd, "commit", "-qm", msg); };
let teste = 0, picate = 0;
async function test(nume, f) { teste++; await Promise.resolve().then(f).then(() => console.log(`  ok   ${nume}`)).catch((e) => { picate++; console.log(`  PICA ${nume}\n       ${String(e && e.stack || e).split("\n").slice(0, 6).join(" | ")}`); }); }
console.log("\nV100.407 · livrarea se oprește când 8788 servește alt cod decât copia · proba\n");

/* serverul de sănătate de probă: răspunde cu versiunea din `servit` (null ⇒ 404); /__versiune?v=X o schimbă (npx-ul fals o cheamă: „serverul a reîncărcat”) */
let servit = "v2.0";
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/__versiune?v=")) { servit = decodeURIComponent(q.url.slice("/__versiune?v=".length)); r.writeHead(200); r.end("ok"); return; }
  if (servit && q.url.startsWith("/api/market")) { r.writeHead(200, { "content-type": "application/json" }); r.end(JSON.stringify({ ok: true, version: servit })); } else { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
const URL_SAN = "http://127.0.0.1:" + srv.address().port + "/api/market?type=health";
const URL_MORT = "http://127.0.0.1:9/api/market?type=health";
/* unealta rulată ASINCRON (serverul de probă trăiește în același proces) */
const unealta = (env, ...a) => new Promise((ok) => {
  const c = spawn(process.execPath, [UNEALTA, ...a], { cwd: RAD, env: { ...process.env, COPIE_RADACINA: RAD, COPIE_FARA_SERVER: "1", COPIE_FARA_COLECTOR: "1", COPIE_SANATATE_URL: URL_SAN, ...env } });
  let text = "", out = ""; c.stdout.on("data", (d) => { text += d; out += d; }); c.stderr.on("data", (d) => { text += d; });
  c.on("close", (cod) => ok({ cod, text, out }));
});
/* ultimul rând al ieșirii standard (avertismentele lui node merg pe stderr și pot veni după) */
const ultimul = (r) => r.out.trim().split(/\r?\n/).pop();

/* depozitul de încercare: origin + principalul + copia t1; npm test lasă un semn (ca să se vadă dacă a rulat) */
sh(T, "init", "--bare", "-b", "main", ORIGIN);
sh(T, "clone", ORIGIN, RAD); cfg(RAD); sh(RAD, "checkout", "-b", "main");
pune(path.join(RAD, "package.json"), JSON.stringify({ name: "p", scripts: { test: "node test.js" } }));
pune(path.join(RAD, "test.js"), "require('fs').appendFileSync(require('path').join(require('os').tmpdir(), 'proba-livrare-407-npm-test.txt'), 'x'); process.exit(0)\n");
pune(path.join(RAD, "functions", "_shared", "versiune.js"), 'export const VERSIUNE = "v1.0";\n');
pune(path.join(RAD, "public", "index.html"), '<meta content="v1.0" name="app-version">\n');
pune(path.join(RAD, "a.txt"), "a 1\n");
sh(RAD, "add", "-A"); sh(RAD, "commit", "-qm", "inceput"); sh(RAD, "push", "-q", "origin", "main");
const SEMN = path.join(os.tmpdir(), "proba-livrare-407-npm-test.txt");
const npmRulat = () => fs.existsSync(SEMN);
const fărăSemn = () => { try { fs.rmSync(SEMN, { force: true }); } catch {} };

await test("🔑 L0 funcția pură: atinge public/ + altă versiune pe 8788 ⇒ oprire cu motivul cerut; aceeași versiune sau fără public/ ⇒ nimic; fără răspuns ⇒ oprire; COPIE_FARA_ECRAN ⇒ doar rândul de avertisment", () => {
  assert.equal(typeof L.verdictServerEcran, "function");
  assert.deepEqual(L.verdictServerEcran({ atinsePublic: true, servit: "v100.405", copie: "v100.407", nume: "idei407" }),
    { opreste: true, motiv: "serverul de pe 8788 servește v100.405, copia are v100.407: pornește-l cu node scripts/copie-de-lucru.mjs server idei407" });
  assert.equal(L.verdictServerEcran({ atinsePublic: true, servit: "v100.407", copie: "v100.407", nume: "x1" }), null);
  assert.equal(L.verdictServerEcran({ atinsePublic: false, servit: "v100.405", copie: "v100.407", nume: "x1" }), null, "fără public/ poarta nu rulează probele ⇒ nimic de oprit");
  assert.deepEqual(L.verdictServerEcran({ atinsePublic: true, servit: null, copie: "v100.407", nume: "x1" }),
    { opreste: true, motiv: "serverul de pe 8788 nu răspunde, copia are v100.407: pornește-l cu node scripts/copie-de-lucru.mjs server x1" });
  assert.deepEqual(L.verdictServerEcran({ atinsePublic: true, servit: null, copie: null, nume: "x1" }).opreste, true, "nici copia fără versiune nu trece");
  const f = L.verdictServerEcran({ atinsePublic: true, servit: "v100.405", copie: "v100.407", nume: "x1", faraEcran: true });
  assert.equal(f.opreste, false); assert.match(f.text, /^⚠ COPIE_FARA_ECRAN=1: livrez deși serverul de pe 8788 servește v100\.405, copia are v100\.407 /);
  /* revizia v100.407: pe 8788 e chiar serverul COPIEI, rămas pe Functions vechi ⇒ „server <nume>” n-ar repara nimic (ar zice „rulează deja”) ⇒ repornește-l */
  assert.deepEqual(L.verdictServerEcran({ atinsePublic: true, servit: "v100.405", copie: "v100.407", nume: "x1", serverulCopiei: true, reconstruit: true }),
    { opreste: true, motiv: "serverul de pe 8788 servește v100.405, copia are v100.407: e serverul copiei x1, dar n-a luat Functions de acum nici după reconstruirea Worker-ului — repornește-l: node scripts/copie-de-lucru.mjs server x1 --opreste, apoi node scripts/copie-de-lucru.mjs server x1" });
  assert.equal(L.verdictServerEcran({ atinsePublic: true, servit: "v100.405", copie: "v100.407", nume: "x1", serverulCopiei: true }).motiv,
    "serverul de pe 8788 servește v100.405, copia are v100.407: e serverul copiei x1, dar n-a luat Functions de acum — repornește-l: node scripts/copie-de-lucru.mjs server x1 --opreste, apoi node scripts/copie-de-lucru.mjs server x1");
  assert.equal(L.verdictServerEcran({ atinsePublic: true, servit: "v100.405", copie: "v100.407", nume: "x1", serverulCopiei: false, reconstruit: true }).motiv,
    "serverul de pe 8788 servește v100.405, copia are v100.407: pornește-l cu node scripts/copie-de-lucru.mjs server x1", "serverul ALTEI copii ⇒ tot „server <nume>”");
  assert.equal(L.verdictServerEcran({ atinsePublic: true, servit: "v100.405", copie: "v100.407", nume: "x1", serverulCopiei: true, reconstruit: true, faraEcran: true }).opreste, false);
  assert.equal(L.verdictServerEcran({ atinsePublic: true, servit: "v100.407", copie: "v100.407", nume: "x1", serverulCopiei: true, reconstruit: true }), null);
  assert.equal(L.textRezultat({ motiv: L.verdictServerEcran({ atinsePublic: true, servit: "vX", copie: "vY", nume: "n1" }).motiv }),
    "REZULTAT: NIMIC publicat — serverul de pe 8788 servește vX, copia are vY: pornește-l cu node scripts/copie-de-lucru.mjs server n1.");
});

await test("🔑 L1 livreaza cu public/ atins și 8788 pe altă versiune ⇒ cod 1, NIMIC publicat, fără rebase, fără npm test, origin neatins", async () => {
  assert.equal((await unealta({}, "porneste", "t1")).cod, 0);
  cfg(COPIE);
  comite(COPIE, "functions/_shared/versiune.js", 'export const VERSIUNE = "v2.0";\n', "v2");
  comite(COPIE, "public/index.html", '<meta content="v2.0" name="app-version">\n', "pagina v2");
  /* altcineva a urcat între timp: un rebase s-ar vedea în copie */
  const ALT = path.join(T, "alt"); sh(T, "-c", "core.autocrlf=false", "clone", ORIGIN, ALT);   /* fără CRLF la clonare: altfel commitul vecinei rescrie toate fișierele */ cfg(ALT); comite(ALT, "a.txt", "a 2\n", "vecina"); sh(ALT, "push", "-q", "origin", "main");
  const headInainte = sh(COPIE, "rev-parse", "HEAD"), originInainte = sh(T, "--git-dir", ORIGIN, "rev-parse", "main");
  servit = "v1.0"; fărăSemn();
  const r = await unealta({}, "livreaza", "t1");
  assert.equal(r.cod, 1, r.text);
  assert.equal(ultimul(r), "REZULTAT: NIMIC publicat — serverul de pe 8788 servește v1.0, copia are v2.0: pornește-l cu node scripts/copie-de-lucru.mjs server t1.", r.text);
  assert.equal(sh(COPIE, "rev-parse", "HEAD"), headInainte, "copia neatinsă (fără rebase)");
  assert.equal(sh(T, "--git-dir", ORIGIN, "rev-parse", "main"), originInainte, "nimic împins");
  assert.equal(npmRulat(), false, "npm test nu a rulat");
});

await test("🔑 L2 8788 nu răspunde ⇒ tot oprit (nici un server, nici probe)", async () => {
  fărăSemn();
  const r = await unealta({ COPIE_SANATATE_URL: URL_MORT }, "livreaza", "t1");
  assert.equal(r.cod, 1, r.text);
  assert.equal(ultimul(r), "REZULTAT: NIMIC publicat — serverul de pe 8788 nu răspunde, copia are v2.0: pornește-l cu node scripts/copie-de-lucru.mjs server t1.");
  assert.equal(npmRulat(), false);
});

await test("🔑 L3 COPIE_FARA_ECRAN=1 ⇒ livrarea merge ca înainte (rândul de avertisment scris), publicată", async () => {
  servit = "v1.0"; fărăSemn();
  const r = await unealta({ COPIE_FARA_ECRAN: "1" }, "livreaza", "t1");
  assert.equal(r.cod, 0, r.text);
  assert.match(r.text, /⚠ COPIE_FARA_ECRAN=1: livrez deși serverul de pe 8788 servește v1\.0, copia are v2\.0/);
  assert.match(ultimul(r), /^REZULTAT: PUBLICAT /);
  assert.equal(npmRulat(), true, "npm test a rulat");
  assert.equal(sh(T, "--git-dir", ORIGIN, "show", "main:public/index.html"), '<meta content="v2.0" name="app-version">');
});

await test("🔑 L4 aceeași versiune pe 8788 ⇒ publicată fără niciun rând nou; fără public/ atins ⇒ nu întreabă serverul (8788 mort nu oprește livrarea)", async () => {
  comite(COPIE, "public/index.html", '<meta content="v2.0" name="app-version">\n<!-- 2 -->\n', "pagina 2");
  servit = "v2.0"; fărăSemn();
  const r = await unealta({}, "livreaza", "t1");
  assert.equal(r.cod, 0, r.text); assert.doesNotMatch(r.text, /COPIE_FARA_ECRAN|8788 servește/); assert.equal(npmRulat(), true);
  comite(COPIE, "b.txt", "b\n", "fara pagina"); fărăSemn();
  const r2 = await unealta({ COPIE_SANATATE_URL: URL_MORT }, "livreaza", "t1");
  assert.equal(r2.cod, 0, r2.text); assert.match(ultimul(r2), /^REZULTAT: PUBLICAT /);
});

await test("🔑 L5 legăturile: verificarea stă ÎNAINTEA rebase-ului și a lui npm test, după fetch; adresa de sănătate a probelor vechi neschimbată; avertismentele tot 9", () => {
  const c = fs.readFileSync(UNEALTA, "utf8").replace(/\r\n/g, "\n");
  const iF = c.indexOf('const f = git(dest, "fetch", "origin");'), iV = c.indexOf("verdictServerEcran({"), iR = c.indexOf('const rb = git(dest, "rebase", "origin/main");'), iN = c.indexOf('if (!ruleaza(dest, "npm", ["test"]))');
  assert.ok(iF > 0 && iV > iF && iR > iV && iN > iR, [iF, iV, iR, iN].join(" "));
  /* revizia v100.407: reconstruirea Worker-ului copiei vine ÎNAINTEA verificării (după fetch), ca verificarea să citească health-ul de după ea */
  const iP = c.indexOf("function livreazaPasi("), iW = c.indexOf("construiesteWorkerulCopiei(", iP);
  assert.ok(iP > 0 && iW > iF && iW < iV, "reconstruirea copiei înaintea verificării: " + [iF, iW, iV].join(" "));
  assert.ok(c.includes('const SANATATE = "http://127.0.0.1:8788/api/market?type=health";'), "proba v100.377 citește rândul ăsta");
  assert.equal((c.match(/s\.avert\.push\(/g) || []).length, 9, "proba v100.377 (C4) numără avertismentele");
  assert.ok(fs.readFileSync(UNEALTA, "utf8").includes("\r\n"), "capetele de rând CRLF ale uneltei rămân");
});

/* ---------- revizia v100.407: Functions atinse ⇒ Worker-ul copiei reconstruit ÎNAINTEA verificării ----------
   npx-ul fals (primul în PATH) ține locul lui „npx wrangler pages functions build”: notează unde și cu ce a rulat și, dacă i se dă adresa, îi spune
   serverului de probă că „a reîncărcat” (servește versiunea copiei). Copia are worker-local + radar-local.toml (ignorate în git, ca în proiect). */
const BIN = path.join(T, "bin"), SEMN_NPX = path.join(T, "npx-semn.txt");
pune(path.join(T, "npx-fals.mjs"), [
  'import fs from "node:fs"; import http from "node:http";',
  'fs.appendFileSync(process.env.PROBA_NPX_SEMN, process.cwd() + "\\t" + process.argv.slice(2).join(" ") + "\\n");',
  'const u = process.env.PROBA_NPX_SCHIMBA;',
  'if (u) await new Promise((ok) => http.get(u, (r) => { r.resume(); r.on("end", ok); }).on("error", ok));',
  ""].join("\n"));
pune(path.join(BIN, "npx.cmd"), `@"${process.execPath}" "${path.join(T, "npx-fals.mjs")}" %*\r\n`);
pune(path.join(BIN, "npx"), `#!/bin/sh\nexec "${process.execPath}" "${path.join(T, "npx-fals.mjs")}" "$@"\n`); try { fs.chmodSync(path.join(BIN, "npx"), 0o755); } catch {}
const CHEIE_PATH = Object.keys(process.env).find((k) => k.toUpperCase() === "PATH") || "PATH";
const cuNpxFals = (env = {}) => ({ [CHEIE_PATH]: BIN + path.delimiter + process.env[CHEIE_PATH], PROBA_NPX_SEMN: SEMN_NPX, ...env });
const construiri = () => { try { return fs.readFileSync(SEMN_NPX, "utf8").split("\n").filter(Boolean); } catch { return []; } };
const fărăConstruiri = () => { try { fs.rmSync(SEMN_NPX, { force: true }); } catch {} };
/* un „server al copiei” fals: un node care doar stă, cu linia de comandă a serverului copiei (wrangler … dev --persist-to <copie>\.wrangler\state) */
pune(path.join(T, "server-fals.mjs"), "setInterval(() => {}, 1000);\n");
const pornesteServerFals = () => spawn(process.execPath, [path.join(T, "server-fals.mjs"), "wrangler@4.137.0", "dev", "--persist-to", path.join(COPIE, ".wrangler", "state")], { stdio: "ignore" });

await test("🔑 L6 pe 8788 e serverul COPIEI, rămas pe Functions vechi și după reconstruire ⇒ oprit, iar mesajul spune „repornește-l” (nu „server <nume>”, care ar zice „rulează deja”)", async () => {
  comite(COPIE, ".gitignore", "/worker-local/\n/radar-local.toml\n", "ignor worker-local");
  fs.mkdirSync(path.join(COPIE, "worker-local"), { recursive: true }); pune(path.join(COPIE, "radar-local.toml"), 'main = "worker-local/index.js"\n');
  comite(COPIE, "functions/_shared/versiune.js", 'export const VERSIUNE = "v3.0";\n', "v3");
  comite(COPIE, "public/index.html", '<meta content="v3.0" name="app-version">\n', "pagina v3");
  const headInainte = sh(COPIE, "rev-parse", "HEAD"), originInainte = sh(T, "--git-dir", ORIGIN, "rev-parse", "main");
  servit = "v2.0"; fărăSemn(); fărăConstruiri();
  const fals = pornesteServerFals();
  try {
    await new Promise((ok) => setTimeout(ok, 500));
    const r = await unealta(cuNpxFals({ COPIE_FARA_SERVER: "" }), "livreaza", "t1");
    assert.equal(r.cod, 1, r.text);
    assert.equal(ultimul(r), "REZULTAT: NIMIC publicat — serverul de pe 8788 servește v2.0, copia are v3.0: e serverul copiei t1, dar n-a luat Functions de acum nici după reconstruirea Worker-ului — repornește-l: node scripts/copie-de-lucru.mjs server t1 --opreste, apoi node scripts/copie-de-lucru.mjs server t1.", r.text);
    const b = construiri(); assert.equal(b.length, 1, "o reconstruire, înaintea verificării: " + b.join(" | "));
    assert.equal(path.resolve(b[0].split("\t")[0]).toLowerCase(), path.resolve(COPIE).toLowerCase(), "în copie"); assert.match(b[0], /pages functions build functions --outdir worker-local/);
    assert.ok(r.text.indexOf("Reconstruiesc Worker-ul copiei t1") >= 0 && r.text.indexOf("Reconstruiesc Worker-ul copiei t1") < r.text.indexOf("Copia atinge public/"), "întâi reconstruirea, apoi verdictul");
    assert.equal(sh(COPIE, "rev-parse", "HEAD"), headInainte, "copia neatinsă (fără rebase)");
    assert.equal(sh(T, "--git-dir", ORIGIN, "rev-parse", "main"), originInainte, "nimic împins");
    assert.equal(npmRulat(), false, "npm test nu a rulat");
  } finally { fals.kill(); }
});

await test("🔑 L7 pe 8788 e serverul ALTEI copii (niciun proces al copiei) ⇒ tot oprit, cu „server <nume>”; reconstruirea a rulat oricum ÎNAINTEA verificării", async () => {
  servit = "v2.0"; fărăSemn(); fărăConstruiri();
  const r = await unealta(cuNpxFals(), "livreaza", "t1");
  assert.equal(r.cod, 1, r.text);
  assert.equal(ultimul(r), "REZULTAT: NIMIC publicat — serverul de pe 8788 servește v2.0, copia are v3.0: pornește-l cu node scripts/copie-de-lucru.mjs server t1.", r.text);
  assert.equal(construiri().length, 1, "reconstruirea înaintea verificării");
  assert.equal(npmRulat(), false);
});

await test("🔑 L8 serverul copiei pe Functions vechi, reconstruirea îl aduce la zi ⇒ livrarea BUNĂ trece (înainte era oprită pe nedrept); rebase-ul care aduce Functions noi ⇒ reconstruit încă o dată", async () => {
  const ALT = path.join(T, "alt"); sh(ALT, "pull", "-q", "origin", "main"); comite(ALT, "functions/alt.js", "export const A = 1;\n", "vecina functions"); sh(ALT, "push", "-q", "origin", "main");
  servit = "v2.0"; fărăSemn(); fărăConstruiri();
  const r = await unealta(cuNpxFals({ PROBA_NPX_SCHIMBA: URL_SAN.replace(/\/api\/market.*$/, "/__versiune?v=v3.0") }), "livreaza", "t1");
  assert.equal(r.cod, 0, r.text); assert.match(ultimul(r), /^REZULTAT: PUBLICAT /); assert.doesNotMatch(r.text, /NIMIC publicat|COPIE_FARA_ECRAN/);
  assert.match(r.text, /Serverul 8788 răspunde cu numărul de versiune al copiei: health v3\.0/);
  assert.equal(construiri().length, 2, "înaintea verificării + după rebase-ul care a adus functions/alt.js: " + construiri().join(" | "));
  assert.equal(npmRulat(), true);
  assert.equal(sh(T, "--git-dir", ORIGIN, "show", "main:public/index.html"), '<meta content="v3.0" name="app-version">');
});

await test("🔑 L9 COPIE_FARA_ECRAN=1 tot merge și pe drumul cu reconstruirea (serverul rămas vechi ⇒ doar avertismentul), publicată", async () => {
  comite(COPIE, "functions/_shared/versiune.js", 'export const VERSIUNE = "v4.0";\n', "v4");
  comite(COPIE, "public/index.html", '<meta content="v4.0" name="app-version">\n', "pagina v4");
  servit = "v3.0"; fărăSemn(); fărăConstruiri();
  const r = await unealta(cuNpxFals({ COPIE_FARA_ECRAN: "1" }), "livreaza", "t1");
  assert.equal(r.cod, 0, r.text);
  assert.match(r.text, /⚠ COPIE_FARA_ECRAN=1: livrez deși serverul de pe 8788 servește v3\.0, copia are v4\.0/);
  assert.match(ultimul(r), /^REZULTAT: PUBLICAT /); assert.equal(construiri().length, 1); assert.equal(npmRulat(), true);
  assert.equal(sh(T, "--git-dir", ORIGIN, "show", "main:public/index.html"), '<meta content="v4.0" name="app-version">');
});

/* revizia 2: o livrare care atinge DOAR functions/ (fără public/) - Worker-ul copiei tot se reconstruiește, o dată, înainte de npm test;
   prinde mutantul care reconstruiește doar când e atins și public/ */
await test("🔑 L10 commit DOAR în functions/ (fără public/, fără versiune nouă) ⇒ publicată, Worker-ul copiei reconstruit o dată, înaintea lui npm test", async () => {
  comite(COPIE, "functions/x.js", "export const X = 1;\n", "doar functions");
  servit = "v4.0"; fărăSemn(); fărăConstruiri();
  const r = await unealta(cuNpxFals(), "livreaza", "t1");
  assert.equal(r.cod, 0, r.text); assert.match(ultimul(r), /^REZULTAT: PUBLICAT /, r.text);
  assert.equal(construiri().length, 1, "o reconstruire: " + construiri().join(" | "));
  const iW = r.text.indexOf("Reconstruiesc Worker-ul copiei t1"), iN = r.text.indexOf("npm test…");
  assert.ok(iW >= 0 && iN > iW, "reconstruirea înaintea lui npm test: " + [iW, iN].join(" "));
  assert.equal(npmRulat(), true);
  assert.equal(sh(T, "--git-dir", ORIGIN, "show", "main:functions/x.js"), "export const X = 1;");
});

srv.close(); fărăSemn();
try { fs.rmSync(T, { recursive: true, force: true }); } catch {}
console.log(`\n${teste - picate}/${teste} trec` + (picate ? ` · ${picate} PICĂ` : ""));
process.exit(picate ? 1 : 0);
