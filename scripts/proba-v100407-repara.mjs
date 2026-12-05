/* Proba v100.407 · R3 (05.12.2026, el: „fa idei”): scriptul de reparare O SINGURĂ DATĂ al barelor de 1 h salvate neîncheiate
   (scripts/repara-bare-neincheiate.mjs). Datele sunt mici și sintetice, într-un folder temporar (PROBA_TMP sau folderul temporar al sistemului),
   niciodată în data/ al proiectului. Prinde: detecția (bara înghețată da, bara corectă nu, bara Pionex încă în curs nu contează), înlocuirea în
   AMBELE fișiere, planul fără --scrie (nimic schimbat), volumul mai mic din sursă (nu înlocuiește), refuzurile (fără --dir, fără backup, backup
   fără folderele cerute, colector viu), cererea la Pionex cu endTime (parola netipărită, oprire la 401).
   Revizia 05.12: ultima bară a fiecărui fișier scrisă în curs (mtime-ul fișierului < time + 1 h + MARJA_CEAS), numărătorile pe motive,
   colectorul verificat din nou chiar înainte de scriere, fișierul schimbat între citire și scriere nu se rescrie, 401 cu două simboluri,
   mtime-ul fișierului neatins, fără .tmp în niciun folder.
     node scripts/proba-v100407-repara.mjs */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import * as R from "./repara-bare-neincheiate.mjs";
import { MARJA_CEAS } from "./lib/bare-incheiate.mjs";

const AICI = path.dirname(fileURLToPath(import.meta.url)), SCRIPT = path.join(AICI, "repara-bare-neincheiate.mjs");
let teste = 0, picate = 0;
async function test(nume, f) { teste++; await Promise.resolve().then(f).then(() => console.log(`  ok   ${nume}`)).catch((e) => { picate++; console.log(`  PICA ${nume}\n       ${String(e && e.stack || e).split("\n").slice(0, 4).join("\n       ")}`); }); }
console.log("\nV100.407 · R3 · repararea barelor de 1 h salvate neîncheiate · proba\n");

const H = 3600000, T0 = Date.parse("2026-12-03T00:00:00Z");
const TMP = fs.mkdtempSync(path.join(process.env.PROBA_TMP || os.tmpdir(), "proba-v100407-"));
const bara = (i, o, c, v, x = {}) => ({ time: T0 + i * H, open: String(o), close: String(c), high: String(x.h ?? Math.max(o, c) + 1), low: String(x.l ?? Math.min(o, c) - 1), volume: String(v) });
/* seria corectă: 6 bare, close[i] = open[i+1] */
const corecte = () => [bara(0, 100, 101, 50), bara(1, 101, 103, 60), bara(2, 103, 102, 70), bara(3, 102, 104, 80), bara(4, 104, 105, 90), bara(5, 105, 106, 95)];
/* bara 2 înghețată: salvată la jumătatea orei (close 102,5 în loc de 102, volum 30 în loc de 70) */
const inghetata = () => bara(2, 103, 102.5, 30, { h: 103.5, l: 102 });
const scrie = (f, x) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(x)); };

/* un folder „data” sintetic: istoric-1h + retea/ore (sau ore, ca în copie) + pionex-1h; pionex-1h e scris cu „la” după ultima bară.
   mtime-ul fișierelor de bare = momentul scrierii lor de colector: implicit T0 + 7 h (ultima bară încheiată demult), ca proba să nu depindă
   de ceasul mașinii; o.alte = alte simboluri cu aceleași bare (fără pionex-1h) */
function lume(nume, o = {}) {
  const dir = path.join(TMP, nume), S = "AAA_USDT_PERP";
  const ore = o.ore || corecte().map((b, i) => (i === 2 ? inghetata() : b)), ist = o.ist || corecte().map((b, i) => (i === 2 ? inghetata() : b));
  const oreDir = o.layoutCopie ? path.join(dir, "ore") : path.join(dir, "retea", "ore"), istDir = path.join(dir, "istoric-1h");
  const mt = new Date(o.mtime ?? T0 + 7 * H);
  for (const s of [S, ...(o.alte || [])]) for (const [d, x] of [[oreDir, ore], [istDir, ist]]) { const f = path.join(d, s + ".json"); scrie(f, x); fs.utimesSync(f, mt, mt); }
  if (o.pionex !== null) scrie(path.join(dir, "pionex-1h", S + ".json"), { inchise: o.pionex || corecte(), la: o.pionexLa || T0 + 6 * H + 60000 });
  if (o.pionexLa) { const f = path.join(dir, "pionex-1h", S + ".json"); fs.utimesSync(f, new Date(o.pionexLa), new Date(o.pionexLa)); }
  return { dir, S, oreDir, istDir, fOre: path.join(oreDir, S + ".json"), fIst: path.join(istDir, S + ".json") };
}
/* serverul local de probă pentru /api/market (pionex_klines cu endTime): răspunde din corecte(); laCerere() rulează ÎNAINTE de răspuns
   (acolo proba schimbă discul „între citire și scriere”); cod401 = true ⇒ 401 */
async function serverPionex() {
  const st = { cereri: [], cod401: false, laCerere: null };
  const srv = http.createServer((q, s) => {
    const u = new URL(q.url, "http://x"); st.cereri.push({ u, auth: q.headers.authorization });
    if (st.laCerere) st.laCerere(u);
    if (st.cod401) { s.writeHead(401); s.end("{}"); return; }
    const et = Number(u.searchParams.get("endTime")), n = Number(u.searchParams.get("limit"));
    const klines = corecte().filter((x) => x.time < et).slice(-n).reverse();
    s.writeHead(200, { "content-type": "application/json" }); s.end(JSON.stringify({ result: true, data: { klines } }));
  });
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  st.url = "http://127.0.0.1:" + srv.address().port; st.inchide = () => new Promise((ok) => srv.close(ok));
  return st;
}
const VARS = path.join(TMP, "vars-proba"), PAROLA = "parola-de-proba-XYZ-123";
fs.writeFileSync(VARS, "ALTCEVA=1\nAPP_API_TOKEN=" + PAROLA + "\n");
const cuPionex = (L, b, url) => ruleaza(["--dir", L.dir, "--backup", b, "--scrie", "--pionex", "--url", url, "--vars", VARS], { REPARA_PAUZA_MS: "10" });
/* bara 5 (ultima) scrisă la jumătatea ei: close 105,5 în loc de 106, volum 40 în loc de 95 */
const inCurs = () => bara(5, 105, 105.5, 40, { h: 106, l: 104 });
/* un .tar minim (ustar), ca cel făcut de Python tarfile: doar numele contează pentru verificare */
function tar(fis, nume) {
  const blocuri = [];
  for (const n of nume) {
    const h = Buffer.alloc(512), date = Buffer.from("{}"), oct = (x, l) => x.toString(8).padStart(l - 1, "0") + "\0";
    h.write(n, 0, 100, "utf8"); h.write(oct(0o644, 8), 100); h.write(oct(0, 8), 108); h.write(oct(0, 8), 116); h.write(oct(date.length, 12), 124);
    h.write(oct(Math.floor(Date.now() / 1000), 12), 136); h.write("        ", 148); h.write(n.endsWith("/") ? "5" : "0", 156); h.write("ustar\0", 257); h.write("00", 263);
    let s = 0; for (const b of h) s += b; h.write(s.toString(8).padStart(6, "0") + "\0 ", 148);
    blocuri.push(h); if (!n.endsWith("/")) { const d = Buffer.alloc(512); date.copy(d); blocuri.push(d); }
  }
  blocuri.push(Buffer.alloc(1024)); fs.writeFileSync(fis, Buffer.concat(blocuri)); return fis;
}
const tarBun = (nume) => tar(path.join(TMP, nume + ".tar"), ["data/istoric-1h/", "data/istoric-1h/AAA_USDT_PERP.json", "data/retea/ore/", "data/retea/ore/AAA_USDT_PERP.json"]);
function ruleaza(args, env = {}) {
  return new Promise((ok) => {
    const c = spawn(process.execPath, [SCRIPT, ...args], { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
    let out = ""; c.stdout.on("data", (d) => (out += d)); c.stderr.on("data", (d) => (out += d));
    c.on("close", (cod) => ok({ cod, out }));
  });
}
const citesteJ = (f) => JSON.parse(fs.readFileSync(f, "utf8"));

await test("🔑 D1 detecția: bara înghețată (close ≠ open-ul următoarei, altfel decât pionex-1h) e prinsă; bara corectă NU", () => {
  const ore = corecte().map((b, i) => (i === 2 ? inghetata() : b));
  const r = R.detecteazaSimbol({ ore, istoric: corecte(), pionex: corecte(), pionexPana: T0 + 6 * H });
  assert.deepEqual(r.map((x) => [x.time, x.fisiere.join("+")]), [[T0 + 2 * H, "ore"]], JSON.stringify(r));
  assert.ok(r[0].motive.includes("continuitate") && r[0].motive.includes("pionex-1h"), JSON.stringify(r[0].motive));
  assert.equal(r[0].adevar.close, "102");
  assert.deepEqual(R.detecteazaSimbol({ ore: corecte(), istoric: corecte(), pionex: corecte(), pionexPana: T0 + 6 * H }), []);
});
await test("🔑 D2 fără pionex-1h: continuitatea singură prinde bara (de cerut la Pionex); ultima bară fără următoare nu e judecată fără sursă", () => {
  const ore = corecte().map((b, i) => (i === 2 ? inghetata() : i === 5 ? bara(5, 105, 105.5, 10) : b));
  const r = R.detecteazaSimbol({ ore, istoric: null, pionex: [], pionexPana: 0 });
  assert.deepEqual(r.map((x) => [x.time, x.adevar]), [[T0 + 2 * H, null]]);
  assert.deepEqual(r[0].motive, ["continuitate"]);
});
await test("🔑 D3 bara Pionex încă în curs (time + 1 h > momentul fișierului) nu e adevăr: nici nu acuză, nici nu repară", () => {
  /* bara 5 de pe disc e corectă; pionex-1h are bara 5 „în curs” (alt close, volum mic) - nu contează */
  const pionex = corecte().map((b, i) => (i === 5 ? bara(5, 105, 105.2, 40) : b));
  assert.deepEqual(R.detecteazaSimbol({ ore: corecte(), istoric: corecte(), pionex, pionexPana: T0 + 5 * H + 1800000 }), []);
  /* aceeași bară 5 pe disc ca în Pionex „în curs”, iar Pionex o știe închisă: e prinsă */
  const ore = corecte().map((b, i) => (i === 5 ? bara(5, 105, 105.2, 40) : b));
  assert.deepEqual(R.detecteazaSimbol({ ore, istoric: null, pionex: corecte(), pionexPana: T0 + 6 * H + MARJA_CEAS }).map((x) => x.time), [T0 + 5 * H]);
});
await test("🔑 D4 abaterea relativă: 1e-12 nu e ruptură (scrierea diferită a aceluiași preț); 1e-6 este", () => {
  const ore = corecte(); ore[3] = { ...ore[3], open: "102.0000000000001" };
  assert.deepEqual(R.detecteazaSimbol({ ore, istoric: null, pionex: [], pionexPana: 0 }), []);
  const ore2 = corecte(); ore2[3] = { ...ore2[3], open: "102.0001" };
  assert.deepEqual(R.detecteazaSimbol({ ore: ore2, istoric: null, pionex: [], pionexPana: 0 }).map((x) => x.time), [T0 + 2 * H]);
});
await test("🔑 D5 „scrisă în curs”: ULTIMA bară a fiecărui fișier cu mtime(fișier) < time + 1 h + MARJA_CEAS e suspectă (fără ruptură, fără pionex-1h); granița exactă; adevărul din pionex-1h doar dacă e închisă acolo", () => {
  const ore = corecte().map((b, i) => (i === 5 ? inCurs() : b)), sf = T0 + 6 * H + MARJA_CEAS;
  /* fără pionex-1h: doar mtime-ul o acuză; în celălalt fișier (mtime bun) aceeași bară nu e atinsă */
  let r = R.detecteazaSimbol({ ore, istoric: corecte(), pionex: [], pionexPana: 0, mtime: { ore: sf - 1, "istoric-1h": sf } });
  assert.deepEqual(r.map((x) => [x.time, x.fisiere.join("+"), x.motive.join("+"), x.adevar]), [[T0 + 5 * H, "ore", "scrisă în curs", null]], JSON.stringify(r));
  /* granița: mtime = time + 1 h + MARJA_CEAS ⇒ încheiată, nu e suspectă; fără mtime (apel vechi) ⇒ nu e judecată */
  assert.deepEqual(R.detecteazaSimbol({ ore, istoric: null, pionex: [], pionexPana: 0, mtime: { ore: sf } }), []);
  assert.deepEqual(R.detecteazaSimbol({ ore, istoric: null, pionex: [], pionexPana: 0 }), []);
  /* doar ULTIMA bară: o bară mai veche nu e acuzată de mtime (chiar dacă mtime-ul e mic) */
  r = R.detecteazaSimbol({ ore: corecte().slice(0, 3), istoric: null, pionex: [], pionexPana: 0, mtime: { ore: T0 } });
  assert.deepEqual(r.map((x) => x.time), [T0 + 2 * H]);
  /* și în istoric-1h, independent de ore */
  r = R.detecteazaSimbol({ ore: corecte(), istoric: ore, pionex: [], pionexPana: 0, mtime: { ore: sf + H, "istoric-1h": T0 + 5 * H + 1800000 } });
  assert.deepEqual(r.map((x) => [x.time, x.fisiere.join("+")]), [[T0 + 5 * H, "istoric-1h"]]);
  /* pionex-1h o are ÎNCHISĂ: adevărul e de acolo (și motivul pionex-1h, primul) */
  r = R.detecteazaSimbol({ ore, istoric: null, pionex: corecte(), pionexPana: T0 + 6 * H + MARJA_CEAS, mtime: { ore: T0 + 5 * H + 1800000 } });
  assert.deepEqual(r.map((x) => [x.time, x.motive.join("+"), x.adevar && x.adevar.close]), [[T0 + 5 * H, "pionex-1h+scrisă în curs", "106"]]);
  /* pionex-1h o are, dar ÎN CURS (time + 1 h > momentul fișierului): nu e adevăr ⇒ de cerut la Pionex */
  r = R.detecteazaSimbol({ ore, istoric: null, pionex: corecte(), pionexPana: T0 + 5 * H + 1800000, mtime: { ore: T0 + 5 * H + 1800000 } });
  assert.deepEqual(r.map((x) => [x.time, x.motive.join("+"), x.adevar]), [[T0 + 5 * H, "scrisă în curs", null]]);
  /* bara scrisă în curs, dar identică cu pionex-1h închisă (a prins-o întâmplător întreagă) ⇒ nu e suspectă */
  assert.deepEqual(R.detecteazaSimbol({ ore: corecte(), istoric: null, pionex: corecte(), pionexPana: T0 + 6 * H + MARJA_CEAS, mtime: { ore: T0 } }), []);
});
await test("🔑 D7 pionex-1h cu marja C8: bara „închisă” acolo sub MARJA_CEAS înainte de `la` (scriitorul pionex-1h n-are marjă) NU e adevăr; granița exactă e", () => {
  const ore = corecte().map((b, i) => (i === 5 ? inCurs() : b)), mt = { ore: T0 + 5 * H + 1800000 };
  /* pionex-1h a prins și el bara 5 la 2 s după oră (aceeași bară neîncheiată): nu o face „bună”, rămâne suspectă, de cerut la Pionex */
  const pion = corecte().map((b, i) => (i === 5 ? inCurs() : b));
  let r = R.detecteazaSimbol({ ore, istoric: null, pionex: pion, pionexPana: T0 + 6 * H + 2000, mtime: mt });
  assert.deepEqual(r.map((x) => [x.time, x.motive.join("+"), x.adevar]), [[T0 + 5 * H, "scrisă în curs", null]], JSON.stringify(r));
  /* granița: la = time + 1 h + MARJA_CEAS ⇒ adevăr */
  r = R.detecteazaSimbol({ ore, istoric: null, pionex: corecte(), pionexPana: T0 + 6 * H + MARJA_CEAS, mtime: mt });
  assert.deepEqual(r.map((x) => [x.time, x.adevar && x.adevar.close]), [[T0 + 5 * H, "106"]]);
  r = R.detecteazaSimbol({ ore, istoric: null, pionex: corecte(), pionexPana: T0 + 6 * H + MARJA_CEAS - 1, mtime: mt });
  assert.deepEqual(r.map((x) => [x.time, x.adevar]), [[T0 + 5 * H, null]]);
});
await test("🔑 D6 continuitatea peste fișiere: bara următoare există DOAR în celălalt fișier (ore 0–2, istoric-1h 3–5) ⇒ ruptura tot e prinsă", () => {
  const ore = corecte().slice(0, 3).map((b, i) => (i === 2 ? inghetata() : b)), istoric = corecte().slice(3);
  const r = R.detecteazaSimbol({ ore, istoric, pionex: [], pionexPana: 0 });
  assert.deepEqual(r.map((x) => [x.time, x.fisiere.join("+"), x.motive.join("+")]), [[T0 + 2 * H, "ore", "continuitate"]], JSON.stringify(r));
  /* și invers: ruptura în istoric-1h, bara următoare doar în ore */
  const r2 = R.detecteazaSimbol({ ore: corecte().slice(3), istoric: ore, pionex: [], pionexPana: 0 });
  assert.deepEqual(r2.map((x) => [x.time, x.fisiere.join("+")]), [[T0 + 2 * H, "istoric-1h"]], JSON.stringify(r2));
});
await test("🔑 C1 fără --scrie: planul tipărit (simbol, ora ISO, fișier, vechi → nou, sursa), fișierele NEATINSE octet cu octet", async () => {
  const L = lume("plan"), b = tarBun("plan"), inainte = [fs.readFileSync(L.fOre, "utf8"), fs.readFileSync(L.fIst, "utf8")];
  const r = await ruleaza(["--dir", L.dir, "--backup", b]);
  assert.equal(r.cod, 0, r.out);
  assert.deepEqual([fs.readFileSync(L.fOre, "utf8"), fs.readFileSync(L.fIst, "utf8")], inainte);
  assert.match(r.out, /AAA_USDT_PERP 2026-12-03T02:00Z retea\/ore: .*c 102\.5 v 30 → .*c 102 v 70 · sursa pionex-1h/);
  assert.match(r.out, /AAA_USDT_PERP 2026-12-03T02:00Z istoric-1h: /);
  assert.match(r.out, /reparabile 1 · nereparate 0/); assert.match(r.out, /nimic scris/);
});
await test("🔑 C2 cu --scrie: bara înlocuită în AMBELE fișiere (retea/ore și istoric-1h), restul neschimbat, fără .tmp rămas", async () => {
  const L = lume("scrie"), b = tarBun("scrie");
  const r = await ruleaza(["--dir", L.dir, "--backup", b, "--scrie"]);
  assert.equal(r.cod, 0, r.out);
  for (const f of [L.fOre, L.fIst]) assert.deepEqual(citesteJ(f), corecte(), f);
  for (const d of [L.oreDir, L.istDir]) assert.deepEqual(fs.readdirSync(d).filter((x) => x.endsWith(".tmp")), [], d);
  assert.match(r.out, /reparate 1 · nereparate 0/);
  /* a doua rulare: nimic de reparat */
  const r2 = await ruleaza(["--dir", L.dir, "--backup", b, "--scrie"]);
  assert.match(r2.out, /reparate 0 · nereparate 0/);
});
await test("🔑 C3 așezarea copiei (ore/ direct sub --dir, nu retea/ore/): găsită și reparată la fel; bara corectă dintr-un singur fișier nu e atinsă", async () => {
  const L = lume("copie", { layoutCopie: true, ist: corecte() }), b = tar(path.join(TMP, "copie.tar"), ["istoric-1h/x.json", "ore/x.json"]);
  const istInainte = fs.readFileSync(L.fIst, "utf8"), vechi = new Date(T0 + 8 * H);
  fs.utimesSync(L.fIst, vechi, vechi);
  const mtInainte = fs.statSync(L.fIst).mtimeMs;
  const r = await ruleaza(["--dir", L.dir, "--backup", b, "--scrie"]);
  assert.equal(r.cod, 0, r.out);
  assert.deepEqual(citesteJ(L.fOre), corecte()); assert.equal(fs.readFileSync(L.fIst, "utf8"), istInainte);
  assert.equal(fs.statSync(L.fIst).mtimeMs, mtInainte, "fișierul corect a fost rescris (mtime schimbat)");
  assert.match(r.out, /· 1 fișiere rescrise/);
});
await test("🔑 C4 volumul din sursă mai mic decât cel de pe disc ⇒ NU înlocuiește, bara rămâne în lista nereparatelor", async () => {
  const pionex = corecte().map((b, i) => (i === 2 ? bara(2, 103, 102, 20) : b));
  const L = lume("volum", { pionex }), b = tarBun("volum"), inainte = fs.readFileSync(L.fOre, "utf8");
  const r = await ruleaza(["--dir", L.dir, "--backup", b, "--scrie"]);
  assert.equal(r.cod, 0, r.out);
  assert.equal(fs.readFileSync(L.fOre, "utf8"), inainte);
  assert.match(r.out, /reparate 0 · nereparate 1 \(AAA_USDT_PERP 2026-12-03T02:00Z: volum mai mic în sursă/);
});
await test("🔑 C5 refuzuri: fără --dir; fără --backup; backup inexistent; backup fără retea/ore/; colector.pid viu ⇒ cod 2, nimic scris", async () => {
  const L = lume("refuz"), inainte = fs.readFileSync(L.fOre, "utf8");
  const r0 = await ruleaza(["--scrie"]); assert.equal(r0.cod, 2, r0.out); assert.match(r0.out, /--dir/);
  const r1 = await ruleaza(["--dir", L.dir, "--scrie"]); assert.equal(r1.cod, 2, r1.out); assert.match(r1.out, /backup/i);
  const r2 = await ruleaza(["--dir", L.dir, "--backup", path.join(TMP, "nu-exista.tar"), "--scrie"]); assert.equal(r2.cod, 2, r2.out);
  const fara = tar(path.join(TMP, "fara-ore.tar"), ["data/istoric-1h/x.json"]);
  const r3 = await ruleaza(["--dir", L.dir, "--backup", fara, "--scrie"]); assert.equal(r3.cod, 2, r3.out); assert.match(r3.out, /retea\/ore\//);
  fs.writeFileSync(path.join(L.dir, "colector.pid"), process.pid + " " + Date.now());
  const r4 = await ruleaza(["--dir", L.dir, "--backup", tarBun("refuz"), "--scrie"]); assert.equal(r4.cod, 2, r4.out); assert.match(r4.out, /colector/);
  /* refuzul spune cum se oprește colectorul pe VPS și că sarcina de pornire trebuie dezactivată (altfel îl repornește) */
  assert.match(r4.out, /colector-iesi\.semnal/); assert.match(r4.out, /DEZACTIV/); assert.match(r4.out, /„Crypto Radar pornire”/);
  assert.equal(fs.readFileSync(L.fOre, "utf8"), inainte);
  /* un pid mort, cu bătaie veche, nu oprește repararea */
  fs.writeFileSync(path.join(L.dir, "colector.pid"), "999999 " + (Date.now() - 3600000));
  const r5 = await ruleaza(["--dir", L.dir, "--backup", tarBun("refuz"), "--scrie"]); assert.equal(r5.cod, 0, r5.out);
});
await test("🔑 C5b colector.pid viu LA PORNIRE ⇒ refuz ÎNAINTE de orice: niciun plan, nicio cerere la Pionex (nu abia la scriere, după minute de cereri)", async () => {
  const L = lume("refuz-pornire", { pionex: null }), b = tarBun("refuz-pornire"), inainte = fs.readFileSync(L.fOre, "utf8"), P = await serverPionex();
  try {
    fs.writeFileSync(path.join(L.dir, "colector.pid"), process.pid + " " + Date.now());
    const r = await cuPionex(L, b, P.url);
    assert.equal(r.cod, 2, r.out); assert.match(r.out, /REFUZ: colectorul pare să ruleze/);
    assert.equal(P.cereri.length, 0, "a cerut la Pionex cu colectorul pornit");
    const rp = await ruleaza(["--dir", L.dir, "--backup", b]);
    assert.equal(rp.cod, 2, rp.out); assert.doesNotMatch(rp.out, /nimic scris/);
    assert.equal(fs.readFileSync(L.fOre, "utf8"), inainte);
  } finally { await P.inchide(); }
});
await test("🔑 P1 --pionex: barele fără pionex-1h cerute cu endTime prin /api/market (parola trimisă, NETIPĂRITĂ), o cerere pe simbol; 401 ⇒ oprire la PRIMA, al doilea simbol nici cerut, nici atins", async () => {
  const L = lume("pionex", { pionex: null, alte: ["BBB_USDT_PERP"] }), b = tarBun("pionex"), P = await serverPionex();
  try {
    const r = await cuPionex(L, b, P.url);
    assert.equal(r.cod, 0, r.out);
    assert.ok(!r.out.includes(PAROLA), "parola tipărită");
    assert.equal(P.cereri.length, 2, "o cerere pe simbol: " + P.cereri.map((c) => c.u.search).join(" | "));
    assert.deepEqual(P.cereri.map((c) => c.u.searchParams.get("symbol")), ["AAA_USDT_PERP", "BBB_USDT_PERP"]);
    const u = P.cereri[0].u;
    assert.deepEqual([u.pathname, u.searchParams.get("type"), u.searchParams.get("symbol"), u.searchParams.get("interval")], ["/api/market", "pionex_klines", "AAA_USDT_PERP", "60M"]);
    assert.ok(Number(u.searchParams.get("endTime")) >= T0 + 3 * H && Number(u.searchParams.get("limit")) >= 1);
    assert.equal(P.cereri[0].auth, "Bearer " + PAROLA);
    for (const d of [L.oreDir, L.istDir]) for (const s of ["AAA_USDT_PERP", "BBB_USDT_PERP"]) assert.deepEqual(citesteJ(path.join(d, s + ".json")), corecte(), d + " " + s);
    assert.match(r.out, /sursa Pionex endTime/); assert.match(r.out, /reparate 2 · nereparate 0/);
    /* 401: se oprește la prima cerere; BBB rămâne în lista de cerut, fișierele lui neatinse octet cu octet */
    const L2 = lume("pionex401", { pionex: null, alte: ["BBB_USDT_PERP"] }); P.cod401 = true; P.cereri.length = 0;
    const bbb = [L2.oreDir, L2.istDir].map((d) => path.join(d, "BBB_USDT_PERP.json")), bbbInainte = bbb.map((f) => fs.readFileSync(f, "utf8"));
    const r2 = await cuPionex(L2, b, P.url);
    assert.equal(P.cereri.length, 1, "după 401 a mai plecat o cerere"); assert.match(r2.out, /401/); assert.match(r2.out, /reparate 0 · nereparate 2/);
    assert.match(r2.out, /BBB_USDT_PERP 2026-12-03T02:00Z: de cerut la Pionex cu endTime/);
    assert.deepEqual(bbb.map((f) => fs.readFileSync(f, "utf8")), bbbInainte);
    assert.ok(!r2.out.includes(PAROLA));
  } finally { await P.inchide(); }
});
await test("🔑 C6 „scrisă în curs”: ultima bară scrisă la jumătatea orei (fără ruptură, fără pionex-1h) e prinsă, numărată SEPARAT pe motive, listată de cerut la Pionex, apoi reparată cu --pionex", async () => {
  /* bara 2 înghețată (ruptură) + bara 5 scrisă în curs: fișierele scrise la 05:30Z, în mijlocul barei 5 */
  const ser = () => corecte().map((x, i) => (i === 2 ? inghetata() : i === 5 ? inCurs() : x));
  const L = lume("incurs", { pionex: null, ore: ser(), ist: ser(), mtime: T0 + 5 * H + 1800000 }), b = tarBun("incurs");
  const inainte = [fs.readFileSync(L.fOre, "utf8"), fs.readFileSync(L.fIst, "utf8")];
  const r = await ruleaza(["--dir", L.dir, "--backup", b]);
  assert.equal(r.cod, 0, r.out);
  assert.deepEqual([fs.readFileSync(L.fOre, "utf8"), fs.readFileSync(L.fIst, "utf8")], inainte);
  assert.match(r.out, /detectate 2 bare suspecte/);
  assert.match(r.out, /ruptură 1 · diferă de pionex-1h 0 · scrisă în curs 1/);
  assert.match(r.out, /AAA_USDT_PERP 2026-12-03T05:00Z: de cerut la Pionex cu endTime/);
  assert.match(r.out, /reparabile 0 · nereparate 2/);
  const P = await serverPionex();
  try {
    const r2 = await cuPionex(L, b, P.url);
    assert.equal(r2.cod, 0, r2.out);
    assert.equal(P.cereri.length, 1);
    assert.deepEqual(citesteJ(L.fOre), corecte()); assert.deepEqual(citesteJ(L.fIst), corecte());
    assert.match(r2.out, /AAA_USDT_PERP 2026-12-03T05:00Z retea\/ore: .*c 105\.5 v 40 → .*c 106 v 95 · sursa Pionex endTime \(scrisă în curs\)/);
    assert.match(r2.out, /reparate 2 · nereparate 0/);
    assert.match(r2.out, /scrisă în curs: reparate 1, nereparate 0/);
    /* revizia 2: fișierul cu ultima bară reparată primește mtime NOU ⇒ rularea a treia nu mai vede nimic */
    const r3 = await ruleaza(["--dir", L.dir, "--backup", b]);
    assert.match(r3.out, /detectate 0 bare suspecte/, r3.out);
    assert.ok(fs.statSync(L.fOre).mtimeMs > T0 + 6 * H + MARJA_CEAS, "mtime-ul nou");
  } finally { await P.inchide(); }
});
await test("🔑 C8 --pionex: bara cerută cu endTime abia încheiată (sub MARJA_CEAS de la sfârșit) NU e adevăr - rămâne nereparată, cu motivul; restul se repară", async () => {
  const ser = () => corecte().map((x, i) => (i === 2 ? inghetata() : i === 5 ? inCurs() : x));
  const L = lume("pionex-prea-nou", { pionex: null, ore: ser(), ist: ser(), mtime: T0 + 5 * H + 1800000 }), b = tarBun("pionex-prea-nou"), P = await serverPionex();
  try {
    const r = await ruleaza(["--dir", L.dir, "--backup", b, "--scrie", "--pionex", "--url", P.url, "--vars", VARS], { REPARA_PAUZA_MS: "10", REPARA_ACUM_MS: String(T0 + 6 * H + 20000) });
    assert.equal(r.cod, 0, r.out);
    assert.match(r.out, /reparate 1 · nereparate 1/, r.out);
    assert.match(r.out, /2026-12-03T05:00Z.*bara încă se poate schimba/);
    /* sfatul spune ORA de după care bara devine adevăr (time + 1 h + MARJA_CEAS), nu „peste 3 minute” (greșit la bara orei curente) */
    assert.match(r.out, /2026-12-03T05:00Z.*rulează din nou după 2026-12-03T06:02:30Z/);
    assert.doesNotMatch(r.out, /peste 3 minute/);
    for (const f of [L.fOre, L.fIst]) { const x = citesteJ(f); assert.equal(x[2].close, "102", f); assert.equal(x[5].close, "105.5", f + ": bara 5 neatinsă"); }
  } finally { await P.inchide(); }
});
await test("🔑 C9 motivul principal = PRIMUL: ultima bară scrisă în curs care diferă și de pionex-1h închisă se numără la „diferă de pionex-1h”, nu la „scrisă în curs”", async () => {
  const ser = () => corecte().map((x, i) => (i === 2 ? inghetata() : i === 5 ? inCurs() : x));
  const L = lume("doua-motive", { ore: ser(), ist: ser(), mtime: T0 + 5 * H + 1800000, pionexLa: T0 + 6 * H + MARJA_CEAS + 60000 }), b = tarBun("doua-motive");
  const r = await ruleaza(["--dir", L.dir, "--backup", b, "--scrie"]);
  assert.equal(r.cod, 0, r.out);
  assert.match(r.out, /pe motivul principal: ruptură 1 · diferă de pionex-1h 1 · scrisă în curs 0/, r.out);
  assert.match(r.out, /pe motive \(motivul principal al barei\): ruptură: reparate 1, nereparate 0 · diferă de pionex-1h: reparate 1, nereparate 0 · scrisă în curs: reparate 0, nereparate 0/, r.out);
});
await test("🔑 C7 fișier rescris pentru o bară mai veche, cu ultima bară „scrisă în curs” încă nereparată ⇒ mtime-ul vechi PĂSTRAT, ca rularea următoare (cu --pionex) s-o vadă tot", async () => {
  const ser = () => corecte().map((x, i) => (i === 2 ? inghetata() : i === 5 ? inCurs() : x)), mt = T0 + 5 * H + 1800000;
  /* pionex-1h știe barele 0-4 închise, bara 5 doar în curs (nu e adevăr) */
  const L = lume("incurs-pastrat", { ore: ser(), ist: ser(), mtime: mt, pionexLa: mt }), b = tarBun("incurs-pastrat");
  const r = await ruleaza(["--dir", L.dir, "--backup", b, "--scrie"]);
  assert.equal(r.cod, 0, r.out);
  assert.match(r.out, /reparate 1 · nereparate 1/);
  for (const f of [L.fOre, L.fIst]) { assert.equal(citesteJ(f)[2].close, "102", f); assert.equal(fs.statSync(f).mtimeMs, mt, f); }
  const r2 = await ruleaza(["--dir", L.dir, "--backup", b]);
  assert.match(r2.out, /ruptură 0 · diferă de pionex-1h 0 · scrisă în curs 1/);
  assert.match(r2.out, /AAA_USDT_PERP 2026-12-03T05:00Z: de cerut la Pionex cu endTime/);
});
await test("🔑 S1 colectorul pornit între citire și scriere (colector.pid viu apărut în timpul cererilor) ⇒ REFUZ cod 2, NIMIC scris, mesajul cu semnalul și sarcina", async () => {
  const L = lume("viu-intre", { pionex: null }), b = tarBun("viu-intre"), P = await serverPionex();
  const inainte = [fs.readFileSync(L.fOre, "utf8"), fs.readFileSync(L.fIst, "utf8")];
  P.laCerere = () => fs.writeFileSync(path.join(L.dir, "colector.pid"), process.pid + " " + Date.now());
  try {
    const r = await cuPionex(L, b, P.url);
    assert.equal(P.cereri.length, 1);
    assert.equal(r.cod, 2, r.out);
    assert.deepEqual([fs.readFileSync(L.fOre, "utf8"), fs.readFileSync(L.fIst, "utf8")], inainte);
    assert.match(r.out, /REFUZ/); assert.match(r.out, /nimic scris/); assert.match(r.out, /colector-iesi\.semnal/); assert.match(r.out, /„Crypto Radar pornire”/);
    for (const d of [L.oreDir, L.istDir]) assert.deepEqual(fs.readdirSync(d).filter((x) => x.endsWith(".tmp")), [], d);
  } finally { await P.inchide(); }
});
await test("🔑 S2 fișierul schimbat între citire și scriere (doar mtime-ul; doar dimensiunea) NU se rescrie, e listat „schimbat între timp - rulează din nou”; celălalt fișier se scrie", async () => {
  const P = await serverPionex();
  try {
    /* ore: același conținut, alt mtime ⇒ ore neatins, istoric-1h reparat */
    const L = lume("schimbat-mtime", { pionex: null }), b = tarBun("schimbat-mtime"), oreInainte = fs.readFileSync(L.fOre, "utf8");
    P.laCerere = () => { const t = new Date(T0 + 9 * H); fs.writeFileSync(L.fOre, oreInainte); fs.utimesSync(L.fOre, t, t); };
    const r = await cuPionex(L, b, P.url);
    assert.equal(r.cod, 0, r.out);
    assert.equal(fs.readFileSync(L.fOre, "utf8"), oreInainte); assert.equal(fs.statSync(L.fOre).mtimeMs, T0 + 9 * H);
    assert.deepEqual(citesteJ(L.fIst), corecte());
    assert.match(r.out, /schimbat între timp - rulează din nou/); assert.match(r.out, /reparate 0 · nereparate 1/); assert.match(r.out, /· 1 fișiere rescrise/);
    /* istoric-1h: altă dimensiune, același mtime (pus la loc) ⇒ istoric-1h neatins, ore reparat */
    const L2 = lume("schimbat-marime", { pionex: null }), b2 = tarBun("schimbat-marime"), istNou = fs.readFileSync(L2.fIst, "utf8") + " ";
    const mt = fs.statSync(L2.fIst).mtime;
    P.laCerere = () => { fs.writeFileSync(L2.fIst, istNou); fs.utimesSync(L2.fIst, mt, mt); };
    const r2 = await cuPionex(L2, b2, P.url);
    assert.equal(r2.cod, 0, r2.out);
    assert.equal(fs.readFileSync(L2.fIst, "utf8"), istNou);
    assert.deepEqual(citesteJ(L2.fOre), corecte());
    assert.match(r2.out, /schimbat între timp - rulează din nou/); assert.match(r2.out, /reparate 0 · nereparate 1/);
  } finally { await P.inchide(); }
});
await test("🔑 B1 verificaBackup citește numele din .tar (și cu prefix de folder), fără să încarce tot fișierul", () => {
  assert.equal(R.verificaBackup(tarBun("b1"), ["istoric-1h", "retea/ore"]).ok, true);
  const v = R.verificaBackup(tar(path.join(TMP, "b1b.tar"), ["istoric-1h/a.json"]), ["istoric-1h", "retea/ore"]);
  assert.equal(v.ok, false); assert.deepEqual(v.lipsa, ["retea/ore/"]);
});

try { fs.rmSync(TMP, { recursive: true, force: true }); } catch {}
console.log(`\n${teste - picate}/${teste} trecute`);
if (picate) process.exit(1);
