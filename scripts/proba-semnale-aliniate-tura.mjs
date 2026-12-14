// Proba turei „Semnale aliniate” (scripts/lib/tura-semnale-aliniate.mjs) și a rutei ei: bursa, serverul și discul sunt prefăcute.
import assert from "node:assert/strict";
await import("../public/lib/semnale-aliniate.js"); await import("../public/lib/trend-puternic.js");
const M = await import("./lib/tura-semnale-aliniate.mjs"), api = await import("../functions/api/istoric-bot.js");
const A = globalThis.SemnaleAliniate, raport = globalThis.TrendPuternic.raport, MIN = 60000, ORA = 3600000, T0 = Date.UTC(2026, 11, 14, 12);
let n = 0; const test = async (nume, f) => { await f(); n++; console.log("✓ " + nume); };

/* piața prefăcută: 30 de monede; cele pare urcă drept, cele impare coboară; prețul e o funcție de timp, deci barele se leagă între intervale */
const pret = (s, t) => { const i = Number(s.slice(1)), d = i % 2 ? -1 : 1; return 100 + d * ((t - T0) / ORA) * 0.02; };
function lume(peste = {}) {
  const w = { piata: pret, reia: 0, acum: T0 + 30000, cereri: [], trimise: [], disc: {}, scris: 0, picaBinance: false, ...peste };
  const S = Array.from({ length: 30 }, (_, i) => "C" + i);
  w.d = {
    A, raport, acum: () => w.acum, eCrypto: () => true, formaActiuni: () => [], excluse: async () => new Set(), simboluri: async () => S.map((s) => ({ symbol: s + "_USDT_PERP", status: "TRADING" })),
    cere: async (c) => ({ data: { tickers: c.includes("pionex_book") ? S.map((s) => ({ symbol: s + "_USDT_PERP", bidPrice: "100", askPrice: s === "C3" ? "100.5" : "100.05" }))
      : S.map((s, i) => ({ symbol: s + "_USDT_PERP", close: String(w.piata(s, w.acum) * (s === "C4" ? 1.1 : 1)), amount: String(1e7 - i * 2e5) })) } }),
    binance: async (u) => {
      w.cereri.push(u); if (w.picaBinance) return null;
      if (u.includes("exchangeInfo")) return { symbols: S.filter((s) => s !== "C5").map((s) => ({ symbol: (s === "C6" ? "1000" : "") + s + "USDT", contractType: "PERPETUAL", status: "TRADING" })) };
      const q = new URL(u).searchParams, sy = q.get("symbol"), m = sy.startsWith("1000") ? 1000 : 1, s = sy.replace(/^1000/, "").replace(/USDT$/, ""), pas = A.PAS[q.get("interval")], lim = Number(q.get("limit")), cur = Math.floor(w.acum / pas) * pas;
      return Array.from({ length: lim }, (_, i) => { const t = cur - (lim - 1 - i) * pas, o = w.piata(s, t), c = w.piata(s, Math.min(t + pas, w.acum)); return [t, String(o * m), String((Math.max(o, c) + 0.05) * m), String((Math.min(o, c) - 0.05) * m), String(c * m)]; }).filter((k) => !(w.gaura && w.gaura(s, q.get("interval"), k[0])));
    },
    jurnalDisc: { citeste: () => w.disc, scrie: (j) => { w.disc = JSON.parse(JSON.stringify(j)); w.scris++; } },
    trimite: async (c, x) => { w.trimise.push(x); },
  };
  w.d.binance.reia = () => { w.reia++; return !w.interzis; };
  return w;
}
await test("tura: lista, părțile, filtrele (spread, fără Binance, alt preț), 1000X adus la scară", async () => {
  const w = lume(), r = await M.turaSemnaleAliniate(w.d, {});
  assert.deepEqual([r.n.univers, r.n.spread, r.n.faraBinance, r.n.altPret, r.n.masurate], [29, 1, 1, 1, 27]);
  const p = Object.fromEntries(r.lista.map((x) => [x.s, x.parte])); assert.equal(p.C0, "long"); assert.equal(p.C1, "short"); assert.equal(p.C6, "long");
  assert.ok(!p.C3 && !p.C4 && !p.C5); assert.equal(w.trimise.length, 1);
});
await test("a doua tură în aceeași fereastră nu cere nimic; următoarea cere doar coada", async () => {
  const w = lume(), mem = {}; await M.turaSemnaleAliniate(w.d, mem); const k = w.cereri.length;
  assert.equal(await M.turaSemnaleAliniate(w.d, mem), null); assert.equal(w.cereri.length, k);
  w.acum += 5 * MIN; await M.turaSemnaleAliniate(w.d, mem); const noi = w.cereri.slice(k);
  assert.ok(noi.length <= 27 * 2 + 2, "cereri " + noi.length); assert.ok(noi.every((u) => Number(new URL(u).searchParams.get("limit")) <= 10));
});
await test("înainte de 20 de secunde de la închiderea barei nu pornește", async () => { const w = lume({ acum: T0 + 5000 }); assert.equal(await M.turaSemnaleAliniate(w.d, {}), null); });
await test("Binance căzut ⇒ eroare, lista de dinainte rămâne, se reîncearcă", async () => {
  const w = lume(), mem = {}; await M.turaSemnaleAliniate(w.d, mem); w.acum += 5 * MIN; w.picaBinance = true;
  await assert.rejects(() => M.turaSemnaleAliniate(w.d, mem), /rămâne lista/); assert.equal(w.trimise.length, 1);
  w.picaBinance = false; await M.turaSemnaleAliniate(w.d, mem); assert.equal(w.trimise.length, 2);
});
await test("jurnal stricat pe disc ⇒ nu se scrie peste el", async () => { const w = lume({ disc: null }); await assert.rejects(() => M.turaSemnaleAliniate(w.d, {}), /stricat/); assert.equal(w.scris, 0); });
await test("notarea: doar văzute pe viu, o singură dată", () => {
  const jr = { deschise: [] }, x = (o) => ({ s: "AB", c: "ABUSDT", parte: "long", stare: "proaspat", min5: 5, ...o });
  assert.equal(M.noteaza(jr, [x(), x({ s: "CD", min5: 11 }), x({ s: "GH", stare: "tarziu" })], T0, ["ABUSDT", "ZZUSDT"]).length, 1);
  assert.deepEqual(jr.piata[T0], ["ABUSDT", "ZZUSDT"], "piața de la notare se ține");
  assert.equal(M.noteaza(jr, [x({ min5: 0 })], T0 + 235 * MIN, []).length, 0, "același pariu, sub 4 ore");
  assert.equal(M.noteaza(jr, [x({ min5: 0 })], T0 + 240 * MIN, []).length, 1);
  assert.equal(M.noteaza(jr, [x({ stare: "retragere", min5: 0 })], T0 + 5 * MIN, []).length, 1);
});
const b5 = (f, t0, t1) => { const l = new Map(); for (let t = t0; t <= t1; t += 5 * MIN) l.set(t, f(t)); return l; };
await test("judecata: M și E refăcute de mână, simetric pe SHORT", () => {
  const f = (p) => (t) => 100 * (1 + p * (t - T0) / ORA), nume = Array.from({ length: 25 }, (_, i) => "P" + i), b = (s) => b5(f(s === "AB" ? 0.01 : 0.002), T0, T0 + 24 * ORA);
  const L = M.judeca({ c: "AB", parte: "long", la: T0 }, b, nume), S = M.judeca({ c: "AB", parte: "short", la: T0 }, b, nume);
  const aprox = (x, y) => assert.ok(Math.abs(x - y) < 1e-9, x + " / " + y);
  aprox(L[4].M, 0.04 - 0.0013); aprox(L[4].E, 0.04 - 0.008); aprox(S[4].M, -0.04 - 0.0013); aprox(S[4].E, -0.04 + 0.008); aprox(L[1].M, 0.01 - 0.0013);
  assert.equal(M.judeca({ c: "AB", parte: "long", la: T0 }, b, nume.slice(0, 5)), null, "piață prea mică");
  assert.equal(M.judeca({ c: "AB", parte: "long", la: T0 }, (s) => new Map([...b(s)].slice(0, 100)), nume), null, "24 h neîmplinite");
});
await test("verdictul: nimic înainte de 60 de zile; la 60 se scrie o dată și nu se mai schimbă", () => {
  const jr = { deschise: [], zile: {}, pierdute: 0, verdict: {}, deLa: T0 }, T = T0 + 400 * 24 * ORA;
  const zi = (i, v) => { const z = new Date(T0 + i * 24 * ORA).toISOString().slice(0, 10); jr.zile[z] = { proaspat: { n: 5, M4: 5 * (v + (i % 3) * 1e-4), E4: 5 * (v + (i % 2) * 1e-4) } }; };
  for (let i = 0; i < 59; i++) zi(i, 0.004); assert.equal(M.rezumat(jr, raport, T).proaspat.verdict, null);
  zi(59, 0.004); jr.deschise.push({ tip: "proaspat", la: T0 + 59 * 24 * ORA }); assert.equal(M.rezumat(jr, raport, T).proaspat.verdict, null, "ziua 60 are cazuri nejudecate");
  jr.deschise = []; assert.equal(M.rezumat(jr, raport, T0 + 59 * 24 * ORA).proaspat.verdict, null, "ziua 60 nu s-a încheiat");
  assert.equal(M.rezumat(jr, raport, T).proaspat.verdict.v, "merge");
  for (let i = 60; i < 160; i++) zi(i, -0.05); assert.equal(M.rezumat(jr, raport, T).proaspat.verdict.v, "merge", "citit o dată");
  const rau = { deschise: [], zile: {}, pierdute: 0, verdict: {}, deLa: T0 }; for (const [z, v] of Object.entries(jr.zile).slice(0, 60)) rau.zile[z] = { retragere: { n: 5, M4: -v.proaspat.M4, E4: -v.proaspat.E4 } };
  assert.equal(M.rezumat(rau, raport, T).retragere.verdict.v, "nu-ajuta");
});
const PIATA = Array.from({ length: 30 }, (_, i) => (i === 6 ? "1000" : "") + "C" + i + "USDT").filter((s) => s !== "C5USDT"), caz = (o) => ({ s: "C0", c: "C0USDT", parte: "long", tip: "proaspat", la: T0 - 24 * ORA, ...o });
const cuCaz = (o, la = T0 - 24 * ORA) => ({ deschise: [caz({ la, ...o })], zile: {}, piata: { [la]: PIATA } });
await test("media pieței = monedele de la notare, nu cele de acum: cine a sărit între timp și a intrat în top nu o umflă", async () => {
  const la = T0 - 24 * ORA, i = (c) => Number(/C([0-9]+)/.exec(c)[1]), salt = (s, t) => pret(s, t) * (i(s) >= 25 && t > T0 - 23 * ORA ? 1.1 : 1);
  const w = lume({ piata: salt, disc: cuCaz({}) }); w.disc.piata[la] = PIATA.filter((c) => i(c) < 25); await M.turaSemnaleAliniate(w.d, {}); const z = w.disc.zile["2026-12-13"].proaspat;
  const r = (s) => salt(s, la + 4 * ORA) / salt(s, la) - 1, m = (l) => l.reduce((a, c) => a + r("C" + i(c)), 0) / l.length;
  assert.ok(Math.abs(z.E4 - (r("C0") - m(PIATA.filter((c) => i(c) < 25)))) < 2e-6); assert.ok(Math.abs(z.E4 - (r("C0") - m(PIATA))) > 0.005);
  assert.equal(w.disc.piata[la], undefined, "piața folosită se șterge");
});
await test("colectorul oprit 3 zile: cazul se judecă tot din bare, nu se pierde; peste 5 zile se numără ca pierdut", async () => {
  const la = T0 - 72 * ORA, w = lume({ disc: cuCaz({}, la) }); await M.turaSemnaleAliniate(w.d, {}); assert.equal(w.disc.zile["2026-12-11"].proaspat.n, 1); assert.equal(w.disc.pierdute, 0);
  const v = lume({ disc: cuCaz({}, T0 - 144 * ORA) }); await M.turaSemnaleAliniate(v.d, {}); assert.equal(v.disc.pierdute, 1); assert.deepEqual(v.disc.zile, {});
});
await test("moneda scoasă de pe Binance se judecă la ultimul ei preț, nu dispare din statistică", () => {
  const f = (p) => (t) => 100 * (1 + p * (t - T0) / ORA), nume = Array.from({ length: 25 }, (_, i) => "P" + i), b = (s) => b5(f(s === "AB" ? -0.1 : 0), T0, T0 + (s === "AB" ? 2 : 24) * ORA), e = { c: "AB", parte: "long", la: T0 };
  assert.equal(M.judeca(e, b, nume), null, "încă listată: așteaptă barele"); const o = M.judeca(e, b, nume, new Set(nume)); assert.ok(Math.abs(o[4].M - (-0.2 - 0.0013)) < 1e-9);
});
await test("canalul Binance oprit de altă pană se repornește; IP interzis ⇒ tura se sare", async () => {
  const w = lume(); await M.turaSemnaleAliniate(w.d, {}); assert.equal(w.reia, 1);
  const v = lume({ interzis: true }); await assert.rejects(() => M.turaSemnaleAliniate(v.d, {}), /interzis/); assert.equal(v.cereri.length, 0);
});
await test("gaura din mijlocul barelor se repară singură; cât e adevărată, istoricul se cere cel mult o dată pe oră", async () => {
  const w = lume(), mem = {}, T15 = T0 - 45 * MIN, c = () => w.cereri.filter((u) => u.includes("=C0USDT") && u.includes("=15m") && u.includes("limit=300")).length;
  w.gaura = (s, tf, t) => s === "C0" && tf === "15m" && t === T15; let r = await M.turaSemnaleAliniate(w.d, mem); assert.ok(!r.lista.some((x) => x.s === "C0")); const k = c();
  for (let i = 0; i < 6; i++) { w.acum += 5 * MIN; await M.turaSemnaleAliniate(w.d, mem); } assert.equal(c(), k);
  w.gaura = null; for (let i = 0; i < 9; i++) { w.acum += 5 * MIN; r = await M.turaSemnaleAliniate(w.d, mem); } assert.ok(r.lista.some((x) => x.s === "C0")); assert.equal(c(), k + 1);
});
await test("tura pornită târziu nu lasă 1m cu goluri", async () => {
  const w = lume(), mem = {}; await M.turaSemnaleAliniate(w.d, mem); w.acum = T0 + 8 * MIN + 10000; await M.turaSemnaleAliniate(w.d, mem); w.acum = T0 + 10 * MIN + 30000; const r = await M.turaSemnaleAliniate(w.d, mem);
  assert.ok(r.lista.length > 10 && r.lista.every((x) => x.dir["1m"] !== null));
});
await test("pauză lungă în mijlocul turei ⇒ nu publică și nu notează o oră trecută", async () => {
  const w = lume(), b = w.d.binance; let k = 0; w.d.binance = async (u) => { const r = await b(u); if (++k === 60) w.acum += 25 * MIN; return r; };
  await assert.rejects(() => M.turaSemnaleAliniate(w.d, {}), /prea mult/); assert.equal(w.trimise.length, 0); assert.equal(w.scris, 0);
});
await test("cap-coadă: ce se notează se judecă după 24 h și nu se pierde la repornire", async () => {
  const w = lume({ disc: cuCaz({}) });
  await M.turaSemnaleAliniate(w.d, {}); const z = w.disc.zile["2026-12-13"].proaspat;
  assert.equal(z.n, 1); assert.ok(!w.disc.deschise.some((e) => e.la === T0 - 24 * ORA));
  const p0 = pret("C0", T0 - 24 * ORA), p1 = pret("C0", T0 - 20 * ORA); assert.ok(Math.abs(z.M4 - (p1 / p0 - 1 - 0.0013)) < 2e-6);
});

/* ruta: corpul adevărat al turei trece, corpul ostil nu */
const kv = new Map(), env = { APP_API_TOKEN: "x".repeat(40), ISTORIC: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } } };
const ant = { authorization: "Bearer " + env.APP_API_TOKEN, "content-type": "application/json", origin: "http://x", "cf-connecting-ip": "203.0.113.9" };
const post = (x) => api.onRequestPost({ env, request: new Request("http://x/api/istoric-bot?action=aliniate", { method: "POST", headers: ant, body: JSON.stringify(x) }) });
const w0 = lume(); await M.turaSemnaleAliniate(w0.d, {}); const corp = w0.trimise[0];
await test("ruta: corpul turei se scrie și se citește la fel", async () => {
  const r = await post(corp); assert.equal(r.status, 200, await r.clone().text());
  const g = await (await api.onRequestGet({ env, request: new Request("http://x/api/istoric-bot?action=aliniate", { headers: ant }) })).json();
  assert.deepEqual(g.aliniate.lista, corp.lista); assert.deepEqual(g.aliniate.n, corp.n); assert.equal(g.aliniate.la, corp.la);
});
await test("ruta: rând stricat, listă prea lungă sau fără cheie ⇒ refuz, KV neatins", async () => {
  const inainte = kv.get("aliniate"), cu = (o) => ({ ...corp, lista: [{ ...corp.lista[0], ...o }] });
  for (const o of [{ s: "<b>" }, { parte: "sus" }, { stare: "x" }, { pret: "1" }, { min: -1 }, { dir: { "4h": 5 } }, { motive: ["<i>"] }]) assert.equal((await post(cu(o))).status, 400, JSON.stringify(o));
  assert.equal((await post({ ...corp, lista: Array.from({ length: 101 }, () => corp.lista[0]) })).status, 400);
  assert.equal((await api.onRequestPost({ env, request: new Request("http://x/api/istoric-bot?action=aliniate", { method: "POST", headers: { ...ant, authorization: "" }, body: JSON.stringify(corp) }) })).status, 401);
  assert.equal(kv.get("aliniate"), inainte);
});
console.log(n + "/" + n + " bune");
