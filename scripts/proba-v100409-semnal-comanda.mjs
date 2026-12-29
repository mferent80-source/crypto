/* Proba v100.409 (29.12.2026, el: „FA BUTONUL IN RADAR”): comanda de mână către botul de SEMNAL - prima rută a Radarului care poate schimba ceva
   în Pionex. Părțile: (A) regulile pure (functions/_shared/semnal-comanda.js), (B) ruta (functions/api/semnal-comanda.js) cu rețeaua falsă -
   ce pleacă la webhook, de câte ori, și ce NU pleacă -, (C) legăturile din sursă și (P) blocul comenzii din pagină, RULAT (ce cere, ce trimite
   și ce îi spune omului la fiecare fel de răspuns). Nicio cerere adevărată. Strânsă după auditul din 29.12 (trei revizori).
     node scripts/proba-v100409-semnal-comanda.mjs */
import assert from "node:assert/strict";
import fs from "node:fs";
import "./lib/text-ro-global.mjs";
import { cuTablou } from "./lib/sursa-app.mjs";
import * as SC from "../functions/_shared/semnal-comanda.js";
import { onRequestPost, reseteazaSemnalComanda } from "../functions/api/semnal-comanda.js";
import { reseteazaCacheBotOrders } from "../functions/api/bot-orders.js";
import { reseteazaRitmPionex } from "../functions/_shared/pionex.js";

const citeste = (f) => fs.readFileSync(new URL(f, import.meta.url), "utf8");
let teste = 0, picate = 0;
async function test(nume, fn) { teste++; try { await fn(); console.log(`  ok   ${nume}`); } catch (e) { picate++; console.log(`  PICA ${nume}\n       ${String(e && e.message || e).split("\n")[0]}`); } }
console.log("\nV100.409 · comanda de mână către botul de semnal · proba\n");

/* ───────── A. regulile pure ───────── */
const bot = (o = {}) => Object.assign({ id: "2660", tip: "semnal", ruleaza: true, baza: "MAGMA.PERP", quote: "USDT", pretCurent: 1.5, levier: 1, sumaAcum: 90, directie: null, pozitie: 0, pozitieBani: null, inPozitie: false, pozitieNeclara: false }, o);
const peShort = () => bot({ directie: "short", pozitie: -57, pozitieBani: 85.5, inPozitie: true });
const peLong = () => bot({ directie: "long", pozitie: 57, pozitieBani: 85.5, inPozitie: true });
const SABLON = '{"data":{"action":"{{strategy.order.action}}","contracts":"{{strategy.order.contracts}}","position_size":"{{strategy.position_size}}"},"price":"{{close}}","signal_param":"{}","signal_type":"ID-SEMNAL-DE-PROBA-0001","symbol":"{{ticker}}","time":"{{timenow}}"}';

await test("A1 num6: milionimi, în jos, fără notație științifică și fără zerouri în coadă", () => {
  assert.equal(SC.num6(6.6666669), "6.666666"); assert.equal(SC.num6(5), "5"); assert.equal(SC.num6(0.000016), "0.000016");
  assert.equal(SC.num6(0.0000004), "0"); assert.equal(SC.num6(1234.5), "1234.5"); assert.equal(SC.num6(NaN), "0"); assert.equal(SC.num6(-3), "0");
});
await test("A2 tickerTv: perpetua primește .P, moneda ciudată e refuzată", () => {
  assert.equal(SC.tickerTv("MAGMA.PERP", "USDT"), "MAGMAUSDT.P"); assert.equal(SC.tickerTv("BTC", "USDT"), "BTCUSDT");
  assert.equal(SC.tickerTv('X","a":"b', "USDT"), null); assert.equal(SC.tickerTv("", "USDT"), null);
  assert.equal(SC.tickerTv("MAGMA.PERP", 'USDT","symbol":"X'), null); assert.equal(SC.tickerTv("MAGMA.PERP", "usdt"), null); assert.equal(SC.tickerTv("MAGMA.PERP", undefined), "MAGMAUSDT.P");
});
await test("A3 pretText: fără notație științifică, fără zerouri în coadă, lipsa rămâne lipsă", () => {
  assert.equal(SC.pretText(1.5), "1.5"); assert.equal(SC.pretText(0.00001234), "0.00001234"); assert.equal(SC.pretText(64000), "64000");
  assert.equal(SC.pretText(0), null); assert.equal(SC.pretText(null), null); assert.equal(SC.pretText("abc"), null);
});
await test("🔑 A4 fără poziție: LONG și SHORT îngăduite, ÎNCHIDE refuzat", () => {
  const i = SC.ingaduite(bot()); assert.equal(i.long, true); assert.equal(i.short, true); assert.equal(typeof i.inchide, "string");
});
await test("🔑 A5 cu poziție: doar ÎNCHIDE; nicio intrare peste poziție și nicio întoarcere într-un ordin", () => {
  for (const b of [peShort(), peLong()]) { const i = SC.ingaduite(b); assert.equal(i.inchide, true); assert.equal(typeof i.long, "string"); assert.equal(typeof i.short, "string"); }
});
await test("🔑 A6 poziție neclară sau NECUNOSCUTĂ (cantitate necitită), bot oprit, preț lipsă, alt fel de bot ⇒ nimic îngăduit", () => {
  for (const b of [bot({ pozitieNeclara: true, inPozitie: true }), bot({ inPozitie: true, directie: null }), bot({ pozitie: null }), bot({ pozitie: undefined }), bot({ inPozitie: undefined }), bot({ ruleaza: false }), bot({ pretCurent: null }), bot({ pretCurent: 0 }), bot({ tip: "grid" }), null]) {
    const i = SC.ingaduite(b); for (const k of ["long", "short", "inchide"]) assert.equal(typeof i[k], "string", k);
    for (const k of ["long", "short", "inchide"]) assert.equal(SC.planComanda(b, k, 10).ok, false, k);
  }
});
await test("🔑 A7 ÎNCHIDE: partea o dă poziția citită (short ⇒ buy, long ⇒ sell), poziția de după e 0", () => {
  const s = SC.planComanda(peShort(), "inchide"); assert.equal(s.ok, true); assert.equal(s.actiune, "buy"); assert.equal(s.pozitieDupa, "0"); assert.equal(s.vazut, "short");
  const l = SC.planComanda(peLong(), "inchide"); assert.equal(l.actiune, "sell"); assert.equal(l.pozitieDupa, "0"); assert.equal(l.vazut, "long");
  assert.equal(s.contracts, SC.num6(85.5 / 90 * 100 / 1.5));   /* partea poziției din fondurile botului, la prețul de acum */
  assert.equal(SC.planComanda(bot({ directie: "short", inPozitie: true, pozitieBani: null }), "inchide").contracts, SC.num6(100 / 1.5));
  assert.equal(SC.planComanda(bot({ directie: "short", inPozitie: true, pozitie: -1, pozitieBani: 85.5, pretCurent: 1e9 }), "inchide").ok, false);   /* mărimea ar ieși zero */
  assert.equal(SC.planComanda(bot({ directie: "long", inPozitie: true, pozitie: 57, pozitieBani: 85.5, levier: 3 }), "inchide").contracts, SC.num6(85.5 / 270 * 100 / 1.5));
});
await test("🔑 A8 LONG / SHORT: mărimea = procent / preț; short-ul are poziția de după cu minus", () => {
  const l = SC.planComanda(bot(), "long", 10); assert.deepEqual([l.ok, l.actiune, l.contracts, l.pozitieDupa, l.vazut], [true, "buy", "6.666666", "6.666666", null]);
  const s = SC.planComanda(bot(), "short", 10); assert.deepEqual([s.ok, s.actiune, s.contracts, s.pozitieDupa], [true, "sell", "6.666666", "-6.666666"]);
  assert.equal(SC.planComanda(bot(), "long", 100).contracts, "66.666666");
});
await test("A9 procentul în afara 1 – 100, lipsă sau text ⇒ refuz; comanda necunoscută ⇒ refuz", () => {
  for (const p of [0, 0.5, 101, 1000, -5, null, undefined, "abc", NaN, Infinity, "50", true, [25], "0x10", { valueOf: () => 50 }]) assert.equal(SC.planComanda(bot(), "long", p).ok, false, String(p));
  assert.equal(SC.planComanda(bot(), "intoarce", 10).ok, false); assert.equal(SC.planComanda(bot(), "", 10).ok, false);
  assert.equal(SC.planComanda(bot({ pretCurent: 1e9 }), "long", 1).ok, false);   /* mărimea ar ieși zero */
});
await test("🔑 A10 mesajul: șablonul botului completat e JSON, cu toate câmpurile la locul lor", () => {
  const m = SC.umpleMesaj(SABLON, SC.planComanda(bot(), "short", 10), "MAGMAUSDT.P", 1.5, Date.parse("2026-12-29T13:09:07.432Z"));
  assert.equal(m.ok, true); const j = JSON.parse(m.mesaj);
  assert.deepEqual(j, { data: { action: "sell", contracts: "6.666666", position_size: "-6.666666" }, price: "1.5", signal_param: "{}", signal_type: "ID-SEMNAL-DE-PROBA-0001", symbol: "MAGMAUSDT.P", time: "2026-12-29T13:09:07Z" });
});
await test("🔑 A11 mesajul: șablon lipsă, fără câmpurile cunoscute, cu un câmp necunoscut sau care nu iese JSON ⇒ nu pleacă nimic", () => {
  const p = SC.planComanda(bot(), "long", 10);
  assert.equal(SC.umpleMesaj("", p, "X", 1, 0).ok, false); assert.equal(SC.umpleMesaj(null, p, "X", 1, 0).ok, false);
  assert.equal(SC.umpleMesaj('{"data":{}}', p, "X", 1, 0).ok, false);
  assert.equal(SC.umpleMesaj(SABLON.replace("{{close}}", "{{plot_0}}"), p, "X", 1, 0).ok, false);
  assert.equal(SC.umpleMesaj(SABLON.slice(0, -1), p, "X", 1, 0).ok, false);
  assert.equal(SC.umpleMesaj(SABLON, { ok: false }, "X", 1, 0).ok, false); assert.equal(SC.umpleMesaj(SABLON, p, null, 1, 0).ok, false); assert.equal(SC.umpleMesaj(SABLON, p, "X", 0, 0).ok, false);
});
await test("🔑 A12 adresa: doar https, doar www.pionex.com, doar calea de semnale", () => {
  assert.equal(SC.adresaBuna("https://www.pionex.com/signal/api/v1/signal_listener/trading_view?token=x"), true);
  for (const u of ["http://www.pionex.com/signal/api/v1/x?token=x", "https://pionex.com.rau.test/signal/api/v1/x", "https://rau.test/signal/api/v1/x", "https://www.pionex.com/api/v1/trade/order", "https://u:p@www.pionex.com/signal/api/v1/x", "https://www.pionex.com.rau.test/signal/api/", "https://www.pionex.com:8443/signal/api/v1/x", "https://www.pionex.com./signal/api/v1/x", "", null, "nu-e-adresa"]) assert.equal(SC.adresaBuna(u), false, String(u));
});

await test("🔑 A13 forma cunoscută a poziției: UN rând de portofoliu, cu ambele cantități numere; orice altceva ⇒ necunoscută", () => {
  const f = (pf) => SC.formaCunoscuta({ buOrderData: { portfolio: pf } });
  assert.equal(f([{ qtyLong: "0", qtyShort: "0" }]), true); assert.equal(f([{ qtyLong: "0", qtyShort: "-57" }]), true); assert.equal(f([{ qtyLong: 1.5, qtyShort: 0 }]), true);
  for (const pf of [[{ qtyShort: "0" }], [{ qtyLong: "0" }], [{ qtyLong: null, qtyShort: "0" }], [{ qtyLong: "", qtyShort: "0" }], [{ qtyLong: " ", qtyShort: "0" }], [{ qtyLong: "0", qtyShort: "\t" }], [{ qtyLong: "57 MAGMA", qtyShort: "0" }], [{ qtyLong: true, qtyShort: "0" }], [{ qtyLong: [0], qtyShort: "0" }],
    [{ qtyLong: "0", qtyShort: "0" }, { qtyLong: "0", qtyShort: "0" }], [], [null], "x", null, undefined]) assert.equal(f(pf), false, JSON.stringify(pf));
  assert.equal(SC.formaCunoscuta(null), false); assert.equal(SC.formaCunoscuta({}), false);
});

/* ───────── B. ruta, cu rețeaua falsă ───────── */
const TOKEN = "proba-token-1234567890", ORIGINE = "https://exemplu.test";
const ADRESA = "https://www.pionex.com/signal/api/v1/signal_listener/trading_view?token=TOKEN-SECRET-DE-PROBA-000000";
const brut = (o = {}) => ({ strategyId: o.id || "2660", buOrderId: "2b4f77e9", buOrderType: o.tip || "smart_copy", status: "open", userId: "CONT-SECRET", keyId: "CHEIE-SECRETA", base: "-", quote: "USDT",
  buOrderData: { signalName: "1", status: "main_loop", quoteTotalInvestment: "133.17", currentQuoteAmount: "90", userSignals: { tradingviewConfig: { webhookUrl: o.adresa || ADRESA, message: o.sablon === undefined ? SABLON : o.sablon } },
    portfolio: o.portfolio || [{ base: "MAGMA", tradeBase: "MAGMA.PERP", leverage: o.levier || "1", qtyLong: "qtyLong" in o ? o.qtyLong : "0", qtyShort: "qtyShort" in o ? o.qtyShort : "0", amountLong: o.amountLong ?? "0", amountShort: o.amountShort ?? "0", roundCount: 3 }] } });
const nativ = globalThis.fetch, logNativ = console.log;
let ip = 0, jurnal = [];
/* jurnalul rutei („[semnal-comanda] …”) e prins aici, ca să se poată verifica: fără adresă, fără mesaj, fără token */
console.log = (...a) => { if (typeof a[0] === "string" && a[0].startsWith("[semnal-comanda]")) jurnal.push(a.join(" ")); else logNativ(...a); };
/* rețeaua falsă: Pionex (boți, prețuri, simboluri) răspunde după `boti` (listă, sau funcție(adresă) ⇒ pagină); webhook-ul după `webhook`
   (funcție ⇒ Response / promisiune / aruncă). Ca workerd, refuză redirect:"error" - în Node ar trece și greșeala nu s-ar vedea. */
function retea(boti, webhook = () => new Response('{"result":true}', { status: 200 })) {
  const stare = { pionex: 0, webhook: [], ordine: [] };
  globalThis.fetch = async (url, init) => {
    const eCerere = typeof url === "object" && url !== null && typeof url.url === "string", u = eCerere ? url.url : String(url);
    if (!u.startsWith("https://api.pionex.com/")) {
      const redirect = eCerere ? url.redirect : (init && init.redirect) || "follow";
      if (redirect !== "manual" && redirect !== "follow") throw new TypeError('Invalid redirect value, must be one of "follow" or "manual"');
      const x = { u, corp: eCerere ? await url.text() : init && init.body, metoda: eCerere ? url.method : init && init.method, tip: eCerere ? url.headers.get("content-type") : null, redirect, cuTermen: !!(init && init.signal) };
      stare.webhook.push(x); return webhook(x);
    }
    stare.pionex++; stare.ordine.push(u.includes("/bot/orders") ? "boti" : u.includes("/market/tickers") ? "preturi" : "simboluri");
    const corp = u.includes("/bot/orders") ? { result: true, data: typeof boti === "function" ? boti(u) : { results: boti, nextPageToken: null } } : u.includes("/market/tickers") ? { result: true, data: { tickers: [{ symbol: "MAGMA_USDT_PERP", close: "1.5" }] } } : { result: true, data: { symbols: [] } };
    return new Response(JSON.stringify(corp), { status: 200, headers: { "content-type": "application/json" } });
  };
  return stare;
}
function curat() { reseteazaSemnalComanda(); reseteazaCacheBotOrders(); reseteazaRitmPionex(); jurnal = []; }
async function cere(corp, o = {}) {
  const h = { "content-type": "application/json", "cf-connecting-ip": "10.83.0." + (++ip % 250) };
  if (o.parola !== false) h.authorization = "Bearer " + (o.parola || TOKEN);
  if (o.origine !== false) h.origin = o.origine || ORIGINE;
  if (o.probaEcran) h["x-proba-ecran"] = "1";
  const env = { APP_API_TOKEN: TOKEN, PIONEX_API_KEY: "k", PIONEX_API_SECRET: "s" }; if (o.pornit !== false) env.SEMNAL_COMENZI = "1";
  const r = await onRequestPost({ request: new Request(ORIGINE + "/api/semnal-comanda", { method: "POST", headers: h, body: typeof corp === "string" ? corp : JSON.stringify(corp) }), env });
  const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch {}
  return { status: r.status, j, text };
}
const planul = (comanda, procent, o) => cere({ pas: "plan", botId: "2660", comanda, procent }, o);
const cuPlan = (planId, o, extra = {}) => cere({ pas: "trimite", botId: "2660", planId, ...extra }, o);
/* drumul omului: cere planul, apoi îl trimite */
async function trimite(comanda, procent, o) { const p = await planul(comanda, procent, o); if (!p.j || !p.j.plan) return p; return cuPlan(p.j.plan.planId, o); }
const faraSecrete = (t) => { for (const s of ["TOKEN-SECRET", "ID-SEMNAL-DE-PROBA", "pionex.com", "signal_type", "CONT-SECRET", "CHEIE-SECRETA", "token="]) assert.ok(!t.includes(s), "textul conține " + s); };
const peShortBrut = (o = {}) => brut({ qtyShort: "-57", amountShort: "85.5", ...o }), peLongBrut = (o = {}) => brut({ qtyLong: "57", amountLong: "85.5", ...o });
/* ceas mutat de mână: `inainte(ms)` */
async function cuCeas(fn) { const ceas = Date.now; let t = ceas(); Date.now = () => t; try { await fn((ms) => { t += ms; reseteazaCacheBotOrders(); reseteazaRitmPionex(); }); } finally { Date.now = ceas; } }
const pana = async (cond) => { for (let i = 0; i < 400 && !cond(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(cond(), "condiția așteptată nu a venit"); };

try {
  await test("🔑 B1 „plan” doar arată: ce ar pleca + un planId, fără nicio cerere la webhook și fără secrete; merge și cu comenzile oprite", async () => {
    curat(); const st = retea([peShortBrut()]);
    const r = await planul("inchide");
    assert.equal(r.status, 200); assert.deepEqual([r.j.plan.comanda, r.j.plan.actiune, r.j.plan.pozitieDupa, r.j.plan.vazut, r.j.plan.ticker, r.j.plan.botId], ["inchide", "buy", "0", "short", "MAGMAUSDT.P", "2660"]);
    assert.match(r.j.plan.planId, /^[A-Za-z0-9-]{16,64}$/); assert.equal(r.j.pornit, true); assert.equal(st.webhook.length, 0); faraSecrete(r.text);
    const o = await planul("inchide", undefined, { pornit: false }); assert.equal(o.status, 200); assert.equal(o.j.pornit, false); assert.equal(st.webhook.length, 0);
  });
  await test("🔑 B2 comutatorul oprit (din fabrică): „trimite” ⇒ 403, nimic nu pleacă, nici măcar o citire din Pionex", async () => {
    curat(); const st = retea([peShortBrut()]);
    const p = await planul("inchide"); const n = st.pionex;
    const r = await cuPlan(p.j.plan.planId, { pornit: false });
    assert.equal(r.status, 403); assert.equal(r.j.neplecat, true); assert.equal(r.j.pornit, false); assert.equal(st.webhook.length, 0); assert.equal(st.pionex, n);
    for (const v of ["0", "true", "da", 1]) { const env = { APP_API_TOKEN: TOKEN, PIONEX_API_KEY: "k", PIONEX_API_SECRET: "s", SEMNAL_COMENZI: v };
      const x = await onRequestPost({ request: new Request(ORIGINE + "/api/semnal-comanda", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + TOKEN, origin: ORIGINE, "cf-connecting-ip": "10.84.0.1" }, body: JSON.stringify({ pas: "trimite", botId: "2660", planId: p.j.plan.planId }) }), env });
      assert.equal(x.status, 403, "SEMNAL_COMENZI=" + v); }
    assert.equal(st.webhook.length, 0);
  });
  await test("🔑 B3 ÎNCHIDE pe short: O cerere, la adresa botului, POST JSON, redirect „manual”, cu termen; mesajul = șablonul completat; jurnal și răspuns fără secrete", async () => {
    curat(); const st = retea([peShortBrut()]);
    const p = await planul("inchide"); assert.equal(st.ordine.at(-1), "boti", "botul e citit ULTIMUL: " + st.ordine.join(",")); assert.ok(st.ordine.includes("preturi") && st.ordine.indexOf("preturi") < st.ordine.lastIndexOf("boti"));
    const r = await cuPlan(p.j.plan.planId); assert.equal(st.ordine.at(-1), "boti");
    assert.equal(r.status, 200); assert.equal(r.j.trimis, true); assert.equal(r.j.status, 200); assert.equal(st.webhook.length, 1);
    const w = st.webhook[0]; assert.equal(w.u, ADRESA); assert.equal(w.metoda, "POST"); assert.equal(w.redirect, "manual"); assert.equal(w.cuTermen, true); assert.match(w.tip, /^application\/json/);
    const j = JSON.parse(w.corp); assert.match(j.time, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/); delete j.time;
    assert.deepEqual(j, { data: { action: "buy", contracts: SC.num6(85.5 / 90 * 100 / 1.5), position_size: "0" }, price: "1.5", signal_param: "{}", signal_type: "ID-SEMNAL-DE-PROBA-0001", symbol: "MAGMAUSDT.P" });
    faraSecrete(r.text); assert.equal(jurnal.length, 1); faraSecrete(jurnal.join("\n")); assert.ok(jurnal[0].includes("[" + p.j.plan.planId.slice(0, 8) + "]"), "jurnalul poartă începutul planului"); assert.match(jurnal[0], /MAGMA inchide buy .* ⇒ HTTP 200$/);
  });
  await test("🔑 B4 LONG și SHORT fără poziție: mărimea = procent / preț; short-ul are poziția de după cu minus; ÎNCHIDE pe long vinde", async () => {
    curat(); let st = retea([brut()]); assert.equal((await trimite("long", 10)).status, 200);
    assert.deepEqual(JSON.parse(st.webhook[0].corp).data, { action: "buy", contracts: "6.666666", position_size: "6.666666" });
    curat(); st = retea([brut()]); assert.equal((await trimite("short", 25)).status, 200);
    assert.deepEqual(JSON.parse(st.webhook[0].corp).data, { action: "sell", contracts: "16.666666", position_size: "-16.666666" });
    curat(); st = retea([peLongBrut()]); assert.equal((await trimite("inchide")).status, 200);
    assert.deepEqual(JSON.parse(st.webhook[0].corp).data, { action: "sell", contracts: "63.333333", position_size: "0" });
  });
  await test("🔑 B5 „trimite” ia comanda din planul ținut pe SERVER: ce mai scrie pagina în cerere (altă comandă, alt procent) nu schimbă nimic", async () => {
    curat(); const st = retea([brut()]);
    const p = await planul("long", 10), r = await cuPlan(p.j.plan.planId, {}, { comanda: "short", procent: 100, vazut: "long", contracts: "999" });
    assert.equal(r.status, 200); assert.equal(st.webhook.length, 1); assert.deepEqual(JSON.parse(st.webhook[0].corp).data, { action: "buy", contracts: "6.666666", position_size: "6.666666" });
    assert.deepEqual([r.j.plan.comanda, r.j.plan.procent], ["long", 10]);
  });
  await test("🔑 B6 un plan se trimite O SINGURĂ dată (a doua oară: «nu știu», nu «nu a plecat»); planId lipsă, necunoscut, stricat sau al altui bot ⇒ 409, nimic nu pleacă", async () => {
    curat(); const st = retea([peShortBrut(), peShortBrut({ id: "2661" })]);   /* al doilea bot e în ACEEAȘI stare: doar legătura planului de bot îl oprește */
    const p = await planul("inchide"); assert.equal((await cuPlan(p.j.plan.planId)).status, 200);
    const d = await cuPlan(p.j.plan.planId); assert.equal(d.status, 409); assert.equal(d.j.neplecat, undefined, "prima cerere a trimis: a doua nu are voie să spună «nu a plecat nimic»"); assert.equal(d.j.nestiut, true); assert.match(d.j.error, /deja folosită/); assert.equal(st.webhook.length, 1);
    curat(); st.webhook.length = 0;
    for (const id of [undefined, null, "", "scurt", "plan-necunoscut-0000000000", 12345678901234567890, { a: 1 }, "__proto__", "constructor"]) { const r = await cuPlan(id); assert.equal(r.status, 409, String(id)); assert.equal(r.j.neplecat, true); }
    const q = await planul("inchide"); const alt = await cere({ pas: "trimite", botId: "2661", planId: q.j.plan.planId }); assert.equal(alt.status, 409);
    assert.equal((await cuPlan(q.j.plan.planId)).status, 409, "planul încercat pe alt bot e ars");   /* nu mai poate fi folosit nici pe botul lui */
    assert.equal(st.webhook.length, 0);
  });
  await test("🔑 B7 planul ține un minut: la 59 s încă pleacă, la 61 s nu mai pleacă nimic", async () => {
    await cuCeas(async (inainte) => {
      curat(); let st = retea([peShortBrut()]); let p = await planul("inchide"); inainte(59000); assert.equal((await cuPlan(p.j.plan.planId)).status, 200); assert.equal(st.webhook.length, 1);
      curat(); st = retea([peShortBrut()]); p = await planul("inchide"); inainte(61000); const r = await cuPlan(p.j.plan.planId); assert.equal(r.status, 409); assert.match(r.j.error, /nu mai e valabilă/); assert.equal(st.webhook.length, 0);
    });
  });
  await test("🔑 B8 poziția schimbată între plan și trimitere (direcția, cantitatea, apariția ei) ⇒ 409, nimic nu pleacă", async () => {
    const cazuri = [["inchide", peShortBrut(), peLongBrut()], ["inchide", peShortBrut(), brut({ qtyShort: "-40", amountShort: "60" })], ["inchide", peLongBrut(), brut()], ["long", brut(), peLongBrut()], ["short", brut(), peShortBrut()]];
    for (const [cmd, inainte, dupa] of cazuri) {
      curat(); const boti = [inainte], st = retea(boti); const p = await planul(cmd, 10); assert.equal(p.status, 200, cmd);
      boti[0] = dupa; const r = await cuPlan(p.j.plan.planId); assert.equal(r.status, 409, cmd); assert.equal(r.j.neplecat, true); assert.equal(st.webhook.length, 0, cmd);
    }
  });
  await test("🔑 B9 poziția NECUNOSCUTĂ nu e „fără poziție”: cantitate lipsă, null, text, două rânduri de portofoliu, niciun rând ⇒ nicio comandă", async () => {
    const rand = (o) => ({ base: "MAGMA", tradeBase: "MAGMA.PERP", leverage: "1", qtyLong: "0", qtyShort: "0", amountLong: "0", amountShort: "0", ...o });
    const cazuri = [brut({ qtyLong: undefined }), brut({ qtyShort: undefined }), brut({ qtyLong: undefined, qtyShort: undefined }), brut({ qtyLong: null }), brut({ qtyShort: "" }), brut({ qtyLong: "57 MAGMA" }), brut({ qtyShort: true }),
      brut({ portfolio: [rand({}), rand({ qtyShort: "-57", amountShort: "85.5" })] }), brut({ portfolio: [] }), brut({ portfolio: [null] }), brut({ portfolio: "x" })];
    for (const [i, b] of cazuri.entries()) for (const cmd of ["long", "short", "inchide"]) {
      curat(); const st = retea([JSON.parse(JSON.stringify(b))]); const r = await trimite(cmd, 100);
      assert.equal(r.status, 409, "cazul " + i + " " + cmd); assert.equal(r.j.neplecat, true); assert.equal(st.webhook.length, 0, "cazul " + i + " " + cmd);
    }
  });
  await test("🔑 B10 Pionex refuză (400, 404, 429, 301) ⇒ „trimis: false”, fără textul lui în pagină; o singură cerere; după pauză se poate încerca din nou", async () => {
    for (const cod of [400, 404, 429, 301]) await cuCeas(async (inainte) => {
      curat(); let raspuns = () => new Response(cod === 400 || cod === 429 ? '{"result":false,"code":"x-nu-e-cod","message":"bad TOKEN-SECRET-DE-PROBA-000000 aB3dE6gH9jK+mN2p/Q5"}' : "bad TOKEN-SECRET-DE-PROBA-000000 aB3dE6gH9jK+mN2p/Q5", { status: cod }); const st = retea([peShortBrut()], () => raspuns());
      const r = await trimite("inchide"); assert.equal(r.status, 502, "cod " + cod); assert.equal(r.j.trimis, false); assert.equal(r.j.status, cod); assert.equal(r.j.cod, null); assert.equal(r.j.raspuns, undefined); assert.equal(st.webhook.length, 1);
      faraSecrete(r.text); assert.ok(!r.text.includes("aB3dE6gH9jK") && !r.text.includes("bad "), "textul Pionex nu ajunge în pagină");
      inainte(4000); assert.equal((await trimite("inchide")).status, 429, "pauza de 5 s ține și după un refuz");
      raspuns = () => new Response("{}", { status: 200 }); inainte(2000); assert.equal((await trimite("inchide")).status, 200, "după refuz și pauză, comanda pleacă"); assert.equal(st.webhook.length, 2);
    });
  });
  await test("🔑 B11 Pionex răspunde 200 cu „result: false” ⇒ refuz (cu codul lui scurt), nu „primit”; 200 cu alt corp ⇒ primit", async () => {
    await cuCeas(async (inainte) => {
      curat(); let raspuns = () => new Response('{"result":false,"code":"SIGNAL_INVALID","message":"x TOKEN-SECRET-DE-PROBA-000000"}', { status: 200 }); const st = retea([peShortBrut()], () => raspuns());
      const r = await trimite("inchide"); assert.equal(r.status, 502); assert.equal(r.j.trimis, false); assert.equal(r.j.status, 200); assert.equal(r.j.cod, "SIGNAL_INVALID"); faraSecrete(r.text);
      raspuns = () => new Response("ok", { status: 200 }); inainte(6000);
      const r2 = await trimite("inchide"); assert.equal(r2.status, 200); assert.equal(r2.j.trimis, true); assert.equal(st.webhook.length, 2);
    });
  });
  await test("🔑 B12 Pionex răspunde 500 / 503 / 408, ori nu răspunde ⇒ „nu știu” (nu „refuz”); a doua comandă pe aceeași poziție NU pleacă un minut", async () => {
    for (const cod of [500, 503, 408, "arunca"]) await cuCeas(async (inainte) => {
      curat(); let raspuns = () => { if (cod === "arunca") throw Error("fara raspuns"); return new Response("upstream TOKEN-SECRET-DE-PROBA-000000", { status: cod }); }; const st = retea([peShortBrut()], () => raspuns());
      const r = await trimite("inchide"); assert.equal(r.status, 504, "cod " + cod); assert.equal(r.j.nestiut, true); assert.equal(r.j.trimis, undefined); assert.equal(r.j.neplecat, undefined); assert.match(r.j.error, /NU știu/); faraSecrete(r.text);
      raspuns = () => new Response("{}", { status: 200 });
      inainte(6000); const d = await trimite("inchide"); assert.equal(d.status, 409, "cod " + cod); assert.match(d.j.error, /încă nu se vede/);
      inainte(53000); assert.equal((await trimite("inchide")).status, 409, "la 59 s paza încă ține");
      assert.equal(st.webhook.length, 1);
      inainte(2000); assert.equal((await trimite("inchide")).status, 200, "după un minut omul poate încerca din nou"); assert.equal(st.webhook.length, 2);
    });
  });
  await test("🔑 B13 după o comandă primită, alta NU pleacă pe același bot cât poziția citită e tot cea veche; când poziția se schimbă, pleacă", async () => {
    await cuCeas(async (inainte) => {
      curat(); const boti = [brut()], st = retea(boti);
      assert.equal((await trimite("long", 50)).status, 200);
      inainte(4000); assert.equal((await trimite("long", 50)).status, 429);
      inainte(2000); const r = await trimite("long", 50); assert.equal(r.status, 409); assert.match(r.j.error, /încă nu se vede/); assert.equal((await trimite("short", 50)).status, 409); assert.equal(st.webhook.length, 1);
      boti[0] = peLongBrut(); inainte(6000); assert.equal((await trimite("inchide")).status, 200); assert.equal(st.webhook.length, 2); assert.equal(JSON.parse(st.webhook[1].corp).data.action, "sell");
    });
  });
  await test("🔑 B14 paza NU se ridică la o citire trecătoare: după un LONG primit, o citire neclară sau una nouă urmată de una rămasă în urmă nu lasă al doilea LONG să plece", async () => {
    for (const trecatoare of [brut({ portfolio: [] }), brut({ qtyLong: undefined }), brut({ amountLong: "50" }), peLongBrut()]) await cuCeas(async (inainte) => {
      curat(); const boti = [brut()], st = retea(boti);
      assert.equal((await trimite("long", 50)).status, 200);
      boti[0] = JSON.parse(JSON.stringify(trecatoare)); inainte(6000); await planul("long", 50); await planul("inchide");   /* Radarul citește o dată altceva */
      boti[0] = brut(); inainte(1000); const r = await trimite("long", 50); assert.equal(r.status, 409); assert.match(r.j.error, /încă nu se vede/); assert.equal(st.webhook.length, 1);
    });
  });
  await test("B14b prețul pazei, știut: o poziție redeschisă de strategie în același minut nu se poate închide de aici până trece minutul", async () => {
    await cuCeas(async (inainte) => {
      curat(); const boti = [peLongBrut()], st = retea(boti);
      assert.equal((await trimite("inchide")).status, 200);
      boti[0] = brut(); inainte(6000); assert.equal((await planul("inchide")).status, 409);
      boti[0] = peLongBrut(); inainte(14000); const r = await trimite("inchide"); assert.equal(r.status, 409); assert.match(r.j.error, /încă nu se vede/); assert.equal(st.webhook.length, 1);
      inainte(41000); assert.equal((await trimite("inchide")).status, 200); assert.equal(st.webhook.length, 2);
    });
  });
  await test("🔑 B15 două cereri DEODATĂ (două planuri, ori același plan de două ori) ⇒ o singură comandă pleacă", async () => {
    curat(); let st = retea([brut()]);
    const p1 = await planul("long", 10), p2 = await planul("long", 10);
    let r = await Promise.all([cuPlan(p1.j.plan.planId), cuPlan(p2.j.plan.planId)]);
    assert.deepEqual(r.map((x) => x.status).sort(), [200, 429]); assert.equal(st.webhook.length, 1);
    curat(); st = retea([brut()]); const p3 = await planul("long", 10);
    r = await Promise.all([cuPlan(p3.j.plan.planId), cuPlan(p3.j.plan.planId)]);
    assert.deepEqual(r.map((x) => x.status).sort(), [200, 409]); assert.equal(st.webhook.length, 1);
  });
  await test("🔑 B16 webhook LENT: cât prima comandă e pe drum, a doua (alt plan, după pauza de 5 s) NU pleacă; dacă prima nu se mai întoarce deloc, botul nu rămâne blocat pe „pe drum”", async () => {
    await cuCeas(async (inainte) => {
      curat(); let da; const st = retea([brut()], () => new Promise((ok) => { da = ok; }));
      const p1 = await planul("long", 10), p2 = await planul("long", 10), p3 = await planul("long", 10);
      const prima = cuPlan(p1.j.plan.planId); await pana(() => st.webhook.length === 1);
      inainte(6000); const a2 = await cuPlan(p2.j.plan.planId); assert.equal(a2.status, 409); assert.match(a2.j.error, /pe drum/); assert.equal(st.webhook.length, 1);
      inainte(8000); const a3 = await cuPlan(p3.j.plan.planId); assert.equal(a3.status, 409); assert.match(a3.j.error, /încă nu se vede/, "după 14 s nu mai e „pe drum”, o ține paza poziției"); assert.equal(st.webhook.length, 1);
      da(new Response("{}", { status: 200 })); assert.equal((await prima).status, 200);
    });
  });
  await test("🔑 B17 fără parolă, cu parolă greșită, fără origine, cu altă origine ⇒ refuz înainte de orice cerere", async () => {
    curat(); const st = retea([peShortBrut()]);
    for (const pas of ["plan", "trimite"]) {
      assert.equal((await cere({ pas, botId: "2660", comanda: "inchide", planId: "plan-oarecare-000000000" }, { parola: false })).status, 401);
      assert.equal((await cere({ pas, botId: "2660", comanda: "inchide", planId: "plan-oarecare-000000000" }, { parola: "alta-parola-000000000000" })).status, 401);
      assert.equal((await cere({ pas, botId: "2660", comanda: "inchide", planId: "plan-oarecare-000000000" }, { origine: false })).status, 403);
      assert.equal((await cere({ pas, botId: "2660", comanda: "inchide", planId: "plan-oarecare-000000000" }, { origine: "https://rau.test" })).status, 403);
    }
    assert.equal(st.pionex, 0); assert.equal(st.webhook.length, 0);
  });
  await test("B18 cereri stricate (corp, pas, bot, procent, comandă) ⇒ refuz cu „neplecat”; bot negăsit sau de alt fel ⇒ 404", async () => {
    curat(); const st = retea([brut(), brut({ id: "2662", tip: "futures_grid" })]);
    for (const c of ["{", "null", "[]", '"x"', JSON.stringify({ pas: "altul", botId: "2660" }), JSON.stringify({ pas: "plan", botId: "../x" }), JSON.stringify({ pas: "plan", botId: 2660 }), JSON.stringify({ pas: "plan" }), "x".repeat(5000)]) {
      const r = await cere(c); assert.ok(r.status >= 400 && r.status < 500, c.slice(0, 30)); assert.equal(r.j.neplecat, true); }
    for (const p of [0, 101, "50", true, [25], "0x10", null]) assert.equal((await planul("long", p)).status, 409, "procent " + JSON.stringify(p));
    for (const cmd of ["intoarce", "", null, ["long"], "__proto__"]) assert.equal((await planul(cmd, 10)).status, 409, "comanda " + JSON.stringify(cmd));
    assert.equal((await cere({ pas: "plan", botId: "9999", comanda: "long", procent: 10 })).status, 404); assert.equal((await cere({ pas: "plan", botId: "2662", comanda: "long", procent: 10 })).status, 404);
    assert.equal(st.webhook.length, 0);
  });
  await test("🔑 B19 adresa care nu e a Pionex (altă gazdă, http, alt port, altă cale) sau mesajul botului lipsă / necunoscut ⇒ nimic nu pleacă", async () => {
    for (const o of [{ adresa: "https://rau.test/signal/api/v1/x?token=TOKEN-SECRET-DE-PROBA-000000" }, { adresa: "http://www.pionex.com/signal/api/v1/x" }, { adresa: "https://www.pionex.com:8443/signal/api/v1/x" }, { adresa: "https://www.pionex.com/api/v1/trade/order" }, { adresa: "nu-e-adresa" },
      { sablon: "" }, { sablon: null }, { sablon: SABLON.replace("{{close}}", "{{plot_0}}") }, { sablon: '{"a":1}' }]) {
      curat(); const st = retea([brut(o)]); const r = await trimite("long", 10); assert.equal(r.status, 409, JSON.stringify(o).slice(0, 60)); assert.equal(r.j.neplecat, true); assert.equal(st.webhook.length, 0); faraSecrete(r.text);
    }
  });
  await test("B20 proba de ecran nu atinge Pionex deloc: 503 înainte de orice cerere", async () => {
    curat(); const st = retea([peShortBrut()]);
    for (const pas of ["plan", "trimite"]) assert.equal((await cere({ pas, botId: "2660", comanda: "inchide", planId: "plan-oarecare-000000000" }, { probaEcran: true })).status, 503);
    assert.equal(st.pionex, 0); assert.equal(st.webhook.length, 0);
  });
  await test("B21 levierul intră în mărimea închiderii; botul de pe pagina a doua a listei e găsit; lista necitită ⇒ refuz fără secrete", async () => {
    curat(); let st = retea([peShortBrut({ levier: "3" })]); assert.equal((await trimite("inchide")).status, 200);
    assert.equal(JSON.parse(st.webhook[0].corp).data.contracts, SC.num6(85.5 / (90 * 3) * 100 / 1.5));
    curat(); st = retea((u) => u.includes("pageToken=pag2") ? { results: [peShortBrut()], nextPageToken: null } : { results: [brut({ id: "1111" })], nextPageToken: "pag2" });
    assert.equal((await planul("inchide")).status, 200);
    curat(); globalThis.fetch = async () => new Response(JSON.stringify({ result: false, message: "bad key CHEIE-SECRETA TOKEN-SECRET-DE-PROBA-000000" }), { status: 200, headers: { "content-type": "application/json" } });
    const r = await planul("inchide"); assert.ok(r.status >= 500); assert.equal(r.j.neplecat, true); faraSecrete(r.text);
    curat(); globalThis.fetch = async () => { throw Error("connect ECONNREFUSED https://api.pionex.com/api/v1/bot/orders?key=CHEIE-SECRETA&signature=TOKEN-SECRET-DE-PROBA-000000"); };
    const e = await planul("inchide"); assert.ok(e.status >= 500); assert.equal(e.j.neplecat, true); faraSecrete(e.text);   /* textul erorii de rețea nu merge în pagină */
  });
} finally { globalThis.fetch = nativ; console.log = logNativ; }

/* ───────── C. legăturile din sursă ───────── */
await test("🔑 C1 ruta: redirect „manual” (workerd nu cunoaște „error”), cererea construită și la „plan”, jurnalul fără adresă și fără mesaj", () => {
  const s = citeste("../functions/api/semnal-comanda.js"), cod = s.replace(/^\s*\/\/.*$/gm, "");
  assert.match(cod, /redirect:"manual"/); assert.ok(!/redirect:"error"/.test(cod), "redirect:\"error\" aruncă în workerd");
  assert.ok(cod.indexOf("new Request(") < cod.indexOf('if(pas==="plan"){'), "cererea se construiește înainte de ramura „plan”");
  assert.ok(!/console\.log\([^)]*(webhookUrl|mesaj|message|cfg|brutTxt|cerere)/.test(cod), "jurnalul nu scrie adresa, mesajul sau răspunsul");
  assert.ok(!/raspuns:/.test(cod), "textul răspunsului Pionex nu merge în pagină");
  assert.equal((cod.match(/fetch\(/g) || []).length, 1, "un singur fetch de scriere în rută");
});

/* ───────── P. pagina: blocul tbCmd din app.js, rulat cu un DOM minim și un apiFetch fals ───────── */
const APP = cuTablou(citeste("../public/app.js"));   /* cu modulele Tabloului, ca toate probele care citesc app.js (garda G din proba v100.392) */
const BLOC = APP.slice(APP.indexOf("var tbCmd={nod:null"), APP.indexOf("function tbSemnaleRegAdu("));
const escapeHtmlProba = (x) => String(x ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
function lume() {
  const noduri = new Map(), el = (s) => { if (!noduri.has(s)) noduri.set(s, { className: "", innerHTML: "", textContent: "", disabled: false, value: "10" }); return noduri.get(s); };
  const csm = { insertBefore() {}, querySelector: () => null }, nod = { querySelector: el, parentNode: csm };
  const cereri = []; let raspunde = () => Promise.reject(Error("fără răspuns pus"));
  const apiFetch = (url, opt) => { const corp = JSON.parse(opt.body); cereri.push({ url, corp, timeoutMs: opt.timeoutMs, metoda: opt.method }); return raspunde(corp); };
  const m = new Function("apiFetch", "document", "escapeHtml", BLOC + ";return {tbCmd,tbCmdPlan,tbCmdTrimite,tbCmdPune,tbCmdGata};")(apiFetch, {}, escapeHtmlProba);
  m.tbCmd.nod = nod;
  const L = { m, cereri, el, stare: el(".bsmCmdStare"), pct: el("#tbCmdPct"), pune: (fn) => { raspunde = fn; }, bot: (b) => m.tbCmdPune(csm, b) };
  L.bot({ id: "2660", ruleaza: true, directie: null, pozitieNeclara: false });
  return L;
}
const J = (o, s = 200) => Promise.resolve(new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } }));
const planLong = (o = {}) => J({ plan: { botId: "2660", comanda: "long", actiune: "buy", contracts: "6.666666", pozitieDupa: "6.666666", procent: 10, vazut: null, ticker: "MAGMAUSDT.P", planId: "plan-de-proba-0000000001", ...o }, stare: { moneda: "MAGMA", pret: 1.5 }, pornit: true });
const tic = () => new Promise((r) => setTimeout(r, 8));
const text = (h) => String(h).replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/g, " ").replace(/\s+/g, " ").trim();
const culoare = (L) => L.stare.className.replace("bsmCmdStare", "").trim();
async function dupaTrimite(raspuns) { const L = lume(); L.pune(() => planLong()); L.m.tbCmdPlan("long"); await tic(); L.pune((c) => (c.pas === "trimite" ? raspuns() : planLong())); L.m.tbCmdTrimite(); await tic(); return L; }

await test("P0 blocul comenzii din pagină există și se poate rula singur", () => { assert.ok(BLOC.length > 2000 && BLOC.includes("function tbCmdTrimite(")); lume(); });
await test("🔑 P1 după „Trimite”: «primit» doar la trimis:true, «refuzat» doar când o spune ruta; orice alt răspuns ⇒ «Nu știu… uită-te în Pionex»", async () => {
  const cazuri = [
    ["primit", () => J({ trimis: true, status: 200 }), "good", /Pionex a primit .*BUY · deschide LONG pe MAGMA/],
    ["refuz spus de Pionex", () => J({ trimis: false, status: 400, cod: "SIGNAL_INVALID" }, 502), "bad", /Pionex a refuzat .*400, SIGNAL_INVALID.*Nu a intrat nimic/],
    ["nu știu, spus de rută", () => J({ nestiut: true, error: "Pionex n-a răspuns la timp. NU știu dacă a primit comanda." }, 504), "tbWarn", /NU știu dacă a primit/],
    ["planul sosit a doua oară", () => J({ nestiut: true, error: "Confirmarea asta a fost deja folosită o dată. NU știu dacă prima cerere a ajuns la Pionex." }, 409), "tbWarn", /NU știu dacă prima cerere a ajuns/],
    ["refuzul rutei dinaintea trimiterii", () => J({ error: "Poziția botului s-a schimbat de când ai apăsat. Uită-te din nou.", neplecat: true }, 409), "bad", /Poziția botului s-a schimbat.*Nu a plecat nimic/],
    ["parola respinsă", () => J({ error: "AUTH_INVALID", authenticated: false }, 401), "bad", /Parola aplicației e respinsă.*Nu a plecat nimic/],
    ["frâna de ritm", () => J({ error: "RATE_LIMITED", authenticated: false }, 429), "bad", /Prea multe cereri.*Nu a plecat nimic/],
    ["200 cu corpul rupt pe drum", () => Promise.resolve(new Response('{"trimis":tr', { status: 200 })), "tbWarn", /Nu știu dacă a ajuns.*Uită-te în Pionex/],
    ["200 cu {}", () => J({}), "tbWarn", /Nu știu dacă a ajuns/],
    ["502 HTML de la proxy", () => Promise.resolve(new Response("<html>Bad Gateway</html>", { status: 502 })), "tbWarn", /Nu știu dacă a ajuns.*502/],
    ["503 serverul repornit la mijloc", () => Promise.resolve(new Response("Your worker restarted mid-request", { status: 503 })), "tbWarn", /Nu știu dacă a ajuns.*503/],
    ["500 fără JSON", () => Promise.resolve(new Response("Internal Error", { status: 500 })), "tbWarn", /Nu știu dacă a ajuns/],
    ["500 cu un error care nu e al rutei", () => J({ error: "ceva" }, 500), "tbWarn", /Nu știu dacă a ajuns/],
    ["429 fără codul frânei", () => J({ error: "altceva" }, 429), "tbWarn", /Nu știu dacă a ajuns/],
    ["rețeaua pică", () => Promise.reject(Error("Failed to fetch")), "tbWarn", /Nu știu dacă a ajuns.*Failed to fetch/],
  ];
  for (const [nume, fn, cls, re] of cazuri) { const L = await dupaTrimite(fn); assert.equal(culoare(L), cls, nume); assert.match(text(L.stare.innerHTML), re, nume); assert.ok(!/Nu a plecat nimic|Nu a intrat nimic/.test(text(L.stare.innerHTML)) || cls === "bad", nume); assert.equal(L.m.tbCmd.plan, null, nume); assert.equal(L.m.tbCmd.ocupat, false, nume); }
});
await test("🔑 P2 „Trimite” trimite DOAR numărul planului confirmat (fără comandă, fără procent); trei apăsări ⇒ o cerere; procentul schimbat după confirmare nu contează", async () => {
  const L = lume(); L.pct.value = "10"; L.pune(() => planLong()); L.m.tbCmdPlan("long"); await tic();
  assert.deepEqual(L.cereri[0].corp, { pas: "plan", botId: "2660", comanda: "long", procent: 10 });
  L.pct.value = "100"; L.pune(() => J({ trimis: true, status: 200 })); L.m.tbCmdTrimite(); L.m.tbCmdTrimite(); L.m.tbCmdTrimite(); await tic(); L.m.tbCmdTrimite(); await tic();
  assert.equal(L.cereri.length, 2); assert.deepEqual(L.cereri[1].corp, { pas: "trimite", botId: "2660", planId: "plan-de-proba-0000000001" }); assert.equal(L.cereri[1].metoda, "POST"); assert.ok(L.cereri[1].timeoutMs >= 30000, "pagina așteaptă mai mult decât poate dura serverul");
});
await test("🔑 P3 confirmarea spune exact planul primit de la server (partea, ordinul, mărimea, moneda); cu comenzile oprite butonul „Trimite” e stins", async () => {
  let L = lume(); L.pune(() => planLong()); L.m.tbCmdPlan("long"); await tic(); let t = text(L.stare.innerHTML);
  assert.match(t, /Trimiți către Pionex: BUY · deschide LONG pe MAGMA/); assert.match(t, /Ordinul cumpără \(buy\)/); assert.match(t, /Mărimea 10% din fondurile botului/); assert.match(t, /Poziția de după LONG/); assert.match(t, /Trimite: BUY · deschide LONG/); assert.ok(!/disabled/.test(L.stare.innerHTML));
  L = lume(); L.pune(() => planLong({ comanda: "short", actiune: "sell", pozitieDupa: "-16.6", procent: 25 })); L.m.tbCmdPlan("short"); await tic(); t = text(L.stare.innerHTML);
  assert.match(t, /SELL · deschide SHORT pe MAGMA/); assert.match(t, /Ordinul vinde \(sell\)/); assert.match(t, /Mărimea 25% din fondurile/); assert.match(t, /Poziția de după SHORT/);
  L = lume(); L.bot({ id: "2660", ruleaza: true, directie: "short" }); L.pune(() => planLong({ comanda: "inchide", actiune: "buy", pozitieDupa: "0", procent: null, vazut: "short" })); L.m.tbCmdPlan("inchide"); await tic(); t = text(L.stare.innerHTML);
  assert.match(t, /ÎNCHIDE SHORT pe MAGMA/); assert.match(t, /Ordinul cumpără \(buy\)/); assert.match(t, /Mărimea toată poziția/); assert.match(t, /Poziția de după zero/);
  L = lume(); L.pune(() => J({ plan: { botId: "2660", comanda: "long", actiune: "buy", contracts: "1", pozitieDupa: "1", procent: 10, vazut: null, planId: "plan-de-proba-0000000001" }, stare: { moneda: "MAGMA", pret: 1.5 }, pornit: false })); L.m.tbCmdPlan("long"); await tic();
  assert.match(L.stare.innerHTML, /data-act="trimite" disabled/); assert.match(text(L.stare.innerHTML), /OPRITE/);
});
await test("🔑 P4 planul rămâne legat de botul și de poziția din card: sosit pentru alt bot, pentru altă poziție sau altă comandă ⇒ aruncat; bot schimbat înainte de „Trimite” ⇒ nicio cerere", async () => {
  let L = lume(); L.pune(() => planLong({ botId: "2661" })); L.m.tbCmdPlan("long"); await tic(); assert.equal(L.m.tbCmd.plan, null); assert.match(text(L.stare.innerHTML), /s-a schimbat/);
  L = lume(); let da; L.pune(() => new Promise((ok) => { da = ok; })); L.m.tbCmdPlan("long"); L.bot({ id: "2661", ruleaza: true, directie: null }); da(await planLong()); await tic(); assert.equal(L.m.tbCmd.plan, null, "planul cerut pentru botul dinainte");
  L = lume(); L.pune(() => planLong({ comanda: "inchide", actiune: "buy", pozitieDupa: "0", vazut: "short" })); L.m.tbCmdPlan("inchide"); await tic(); assert.equal(L.m.tbCmd.plan, null, "serverul vede short, cardul arată fără poziție");
  L = lume(); L.pune(() => planLong({ comanda: "short", actiune: "sell" })); L.m.tbCmdPlan("long"); await tic(); assert.equal(L.m.tbCmd.plan, null, "altă comandă decât cea apăsată");
  L = lume(); L.pune(() => J({ plan: { botId: "2660", comanda: "long", actiune: "buy", procent: 10, vazut: null }, stare: {}, pornit: true })); L.m.tbCmdPlan("long"); await tic(); assert.equal(L.m.tbCmd.plan, null, "plan fără număr");
  L = lume(); L.pune(() => planLong()); L.m.tbCmdPlan("long"); await tic(); assert.ok(L.m.tbCmd.plan); L.m.tbCmd.botId = "2661"; L.m.tbCmdTrimite(); await tic(); assert.equal(L.cereri.length, 1, "botul din card nu mai e cel al planului"); assert.equal(L.m.tbCmd.plan, null);
});
await test("🔑 P5 cardul redesenat: altă poziție ⇒ confirmarea cade („Apasă din nou”); alt bot ⇒ zona se golește; aceeași stare ⇒ confirmarea rămâne", async () => {
  let L = lume(); L.pune(() => planLong()); L.m.tbCmdPlan("long"); await tic(); assert.ok(L.m.tbCmd.plan);
  L.bot({ id: "2660", ruleaza: true, directie: null, pozitieNeclara: false }); assert.ok(L.m.tbCmd.plan, "aceeași stare");
  L.bot({ id: "2660", ruleaza: true, directie: "long" }); assert.equal(L.m.tbCmd.plan, null); assert.match(text(L.stare.innerHTML), /Poziția botului s-a schimbat/);
  assert.equal(L.el('[data-cmd="long"]').disabled, true); assert.equal(L.el('[data-cmd="short"]').disabled, true); assert.equal(L.el('[data-cmd="inchide"]').disabled, false);
  L.bot({ id: "2661", ruleaza: true, directie: "long" }); assert.equal(L.stare.innerHTML, "");
  L.bot({ id: "2661", ruleaza: false, directie: "long" }); for (const k of ["long", "short", "inchide"]) assert.equal(L.el('[data-cmd="' + k + '"]').disabled, true, "bot oprit: " + k);
  L.bot({ id: "2661", ruleaza: true, directie: null, pozitieNeclara: true }); for (const k of ["long", "short", "inchide"]) assert.equal(L.el('[data-cmd="' + k + '"]').disabled, true, "poziție neclară: " + k);
  L.bot({ id: "2661", ruleaza: true, directie: null }); assert.equal(L.el('[data-cmd="long"]').disabled, false); assert.equal(L.el('[data-cmd="inchide"]').disabled, true);
});
await test("🔑 P6 confirmarea ține sub un minut: „Trimite” apăsat după 56 s nu mai trimite nimic", async () => {
  const L = lume(); L.pune(() => planLong()); L.m.tbCmdPlan("long"); await tic(); const ceas = Date.now, t0 = ceas();
  try { Date.now = () => t0 + 56000; L.m.tbCmdTrimite(); await tic(); } finally { Date.now = ceas; }
  assert.equal(L.cereri.length, 1); assert.equal(L.m.tbCmd.plan, null); assert.match(text(L.stare.innerHTML), /a expirat/);
  const M = lume(); M.pune(() => planLong()); M.m.tbCmdPlan("long"); await tic(); M.pune(() => J({ trimis: true, status: 200 }));
  try { Date.now = () => t0 + 50000; M.m.tbCmdTrimite(); await tic(); } finally { Date.now = ceas; }
  assert.equal(M.cereri.length, 2, "la 50 s încă se trimite");
});
await test("P7 ce vine de la server nu ajunge HTML în pagină; un plan cerut cât altul e în lucru nu pornește a doua cerere", async () => {
  let L = lume(); L.pune(() => J({ error: '<img src=x onerror="alert(1)">', neplecat: true }, 409)); L.m.tbCmdPlan("long"); await tic(); assert.ok(!L.stare.innerHTML.includes("<img"), "eroarea planului e escapată");
  L = await dupaTrimite(() => J({ error: "<b>x</b>", neplecat: true }, 409)); assert.ok(!L.stare.innerHTML.includes("<b>x"));
  L = await dupaTrimite(() => J({ trimis: false, status: 400, cod: "<i>" }, 502)); assert.ok(!L.stare.innerHTML.includes("<i>"));
  L = lume(); L.pune(() => new Promise(() => {})); L.m.tbCmdPlan("long"); L.m.tbCmdPlan("short"); await tic(); assert.equal(L.cereri.length, 1);
});
await test("P8 pagina: nodul comenzii e pus în cardul de semnal la fiecare desenare; niciun buton nu trimite dintr-o singură apăsare", () => {
  assert.match(APP, /csm\.innerHTML=hsm\}tbCmdPune\(csm,b\)/);
  assert.ok(!/data-cmd="[a-z]+"[^>]*data-act="trimite"/.test(APP), "niciun buton nu trimite dintr-o singură apăsare");
  assert.ok(!/idCerere|p\._pct/.test(BLOC), "pagina nu mai trimite comanda sau procentul la „trimite”");
});
await test("C3 proba e legată în npm test", () => {
  const pk = JSON.parse(citeste("../package.json"));
  assert.equal(pk.scripts["test:v100409"], "node scripts/proba-v100409-semnal-comanda.mjs"); assert.match(pk.scripts.test + " " + Object.entries(pk.scripts).filter(([k]) => /^test:lant-/.test(k)).map(([, v]) => v).join(" "), /npm run test:v100409(\s|$)/);
});

console.log(`\n${teste - picate} / ${teste} teste trec.\n`);
process.exit(picate ? 1 : 0);
