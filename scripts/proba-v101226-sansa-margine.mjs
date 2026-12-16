/* Proba colectorului v101.226 (16.12.2026, el: „livreaza cand e gata setul”): mesajul „prețul e la X% de marginea…” (p-margine) spune și CÂT DE DES
   e atinsă marginea în 1 h / 4 h, din istoricul monedei (Probabilitati.pentruBot, aceeași cifră ca în capul Tabloului). Cifra la distanțe sub 1%: cât
   ține și unde a picat, în scripts/cercetare-v100409-marginea-aproape.mjs. Fără bare bune ⇒ mesajul de dinainte, literă cu literă.
     node scripts/proba-v101226-sansa-margine.mjs */
import "./lib/text-ro-global.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { cuSansa, sansaLaMargine } from "./lib/sansa-margine.mjs";

const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), ORA = 3600000;
const c = vm.createContext({ console, Math, Date, JSON, Number, String, Array, Object, isFinite, parseFloat, parseInt, Intl }); c.globalThis = c; c.window = c;
for (const f of ["text-ro.js", "grid-calcul.js", "probabilitati.js", "alerte.js"]) vm.runInContext(fs.readFileSync(path.join(RAD, "public", "lib", f), "utf8"), c, { filename: f });
const PB = c.Probabilitati, A = c.Alerte;
let teste = 0, picate = 0;
const test = (nume, f) => { teste++; try { f(); console.log("  ok   " + nume); } catch (e) { picate++; console.log("  PICA " + nume + "\n       " + String(e && e.stack || e).split("\n").slice(0, 4).join(" | ")); } };
console.log("\nColector v101.226 · șansa din mesajul de margine · proba\n");

/* 60 de zile de bare de o oră, cu un generator fix */
const T = Date.UTC(2026, 11, 16, 8);
let s = 11; const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const bareDe = (n, pana) => { let p = 100; return Array.from({ length: n }, (_, i) => { const o = p; p *= 1 + (rnd() - 0.5) * 0.012; return { t: pana - (n - i) * ORA, o, h: Math.max(o, p) * (1 + rnd() * 0.003), l: Math.min(o, p) * (1 - rnd() * 0.003), c: p, v: 1 }; }); };
const bare = bareDe(1440, T), P = bare[bare.length - 1].c;
const bot = (x = {}) => Object.assign({ id: "1", baza: "NEAR.PERP", directie: "short", pretCurent: P, gridJos: P * 0.95, gridSus: P * 1.006 }, x);

test("marginea cea mai apropiată, cu cifrele Tabloului", () => {
  const b = bot(), r = sansaLaMargine(b, bare, PB, T + 20 * 60000), t = PB.pentruBot(bare, { acum: T + 20 * 60000, pret: P, dir: "short", jos: b.gridJos, sus: b.gridSus });
  assert.equal(r.parte, "sus"); assert.equal(r.h1, t.iese.sus1.p); assert.equal(r.h4, t.iese.sus4.p); assert.ok(r.h1 > 0 && r.h4 >= r.h1 && r.h4 <= 1);
  assert.equal(sansaLaMargine(bot({ gridJos: P * 0.995, gridSus: P * 1.05 }), bare, PB, T).parte, "jos");
});
test("fără cifră când n-ar fi cinstită: bare vechi, istorie scurtă, preț afară din grid, date lipsă, calcul stricat", () => {
  assert.equal(sansaLaMargine(bot(), bare, PB, T + 4 * ORA), null, "bare mai vechi de 3 ore și jumătate");
  assert.equal(sansaLaMargine(bot(), bareDe(300, T), PB, T), null, "12 zile de istorie");
  assert.equal(sansaLaMargine(bot({ pretCurent: P * 1.01 }), bare, PB, T), null, "ieșit din grid");
  for (const x of [{ pretCurent: null }, { gridSus: null }, { gridJos: "x" }]) assert.equal(sansaLaMargine(bot(x), bare, PB, T), null);
  assert.equal(sansaLaMargine(bot(), null, PB, T), null); assert.equal(sansaLaMargine(bot(), bare, { pentruBot() { throw new Error("x"); } }, T), null);
});
/* v101.227: pe disc stau DOAR bare încheiate, iar GridCalcul.bare o mai taie pe ultima ⇒ vârsta normală ajunge la aproape 3 ore; limita de 2 ore din v101.226
   tăcea cifrele o parte din fiecare oră (prins pe VPS, 16.12, NEAR: scris la 09:16, ultima bară citită încheiată la 08:00) */
test("barele împrospătate o dată pe oră dau cifra tot timpul, oricare ar fi minutul împrospătării", () => {
  const randuri = bare.map((b) => ({ time: b.t, open: String(b.o), high: String(b.h), low: String(b.l), close: String(b.c), volume: "1" })), citite = c.GridCalcul.bare(randuri);
  assert.equal(citite.length, bare.length - 1, "ultima bară încheiată e tăiată la citire");
  for (const m of [1, 16, 37, 59]) for (const dupa of [0, 30, 59, 70]) assert.ok(sansaLaMargine(bot(), citite, PB, T + (m + dupa) * 60000), `împrospătat la minutul ${m}, citit după ${dupa} min`);
  assert.equal(sansaLaMargine(bot(), citite, PB, T + 3 * ORA), null, "împrospătarea oprită de ore bune ⇒ tace");
});
const mesajul = (b) => A.evalueaza(b, {}, {}, T).mesaje.find((m) => m.cheie === "p-margine");
test("textul: cifrele intră în primul rând, sfatul rămâne pe al doilea, în limita de 160", () => {
  for (const b of [bot(), bot({ directie: "long", gridJos: P * 0.995, gridSus: P * 1.05 }), bot({ directie: "neutral" })]) {
    const m = mesajul(b), n = cuSansa(m, { parte: "sus", h1: 0.354, h4: 0.601 }), r = n.mesaj.split("\n");
    console.log("       | " + n.titlu + "\n       | " + r.join("\n       | "));
    assert.equal(r.length, 2); assert.match(r[0], /o atinge în 1 h: ~35%, în 4 h: ~60%\.$/); assert.ok(r[0].length <= 160, r[0].length + " semne");
    assert.equal(r[1], m.mesaj.split("\n")[1]); assert.equal(n.titlu, m.titlu); assert.equal(n.cheie, "p-margine"); assert.equal(n.nivel, m.nivel);
    assert.ok(!/~/.test(m.mesaj), "mesajul primit nu se schimbă pe loc");
  }
});
test("capetele: sub 1% și peste 99% nu se scriu ca siguranță", () => {
  const r = cuSansa(mesajul(bot()), { parte: "sus", h1: 0.002, h4: 0.998 }).mesaj;
  assert.match(r, /1 h: sub 1%, în 4 h: peste 99%/);
});
test("fără șansă: același mesaj, neschimbat; alt mesaj nu se atinge", () => {
  const m = mesajul(bot()); assert.equal(cuSansa(m, null), m);
  const alt = { cheie: "lich", nivel: "critic", titlu: "x", mesaj: "y.\n👉 z" }; assert.equal(cuSansa(alt, { parte: "sus", h1: 0.3, h4: 0.5 }), alt);
  const ok = { cheie: "p-margine", nivel: "info", titlu: "", mesaj: "" }; assert.equal(cuSansa(ok, { parte: "sus", h1: 0.3, h4: 0.5 }), ok);
});
test("colectorul: se socotește doar când mesajul pleacă, din barele de pe disc (fără cereri), cu plasă", () => {
  const src = fs.readFileSync(path.join(RAD, "scripts", "colector.mjs"), "utf8"), i = src.indexOf("msg.cheie === \"p-margine\""), bucata = src.slice(i - 400, i + 700);
  assert.ok(i > 0, "legat în colector"); assert.match(bucata, /for \(const msg0 of r\.mesaje\)/); assert.match(bucata, /cuSansa\(/); assert.match(bucata, /catch/); assert.ok(!/await cere\(/.test(bucata));
  assert.match(src, /VERSIUNE_COLECTOR = "v101\.(22[6-9]|2[3-9]\d|[3-9]\d\d)"/);
});
console.log(`\n${teste - picate} din ${teste} verzi`); process.exit(picate ? 1 : 0);
