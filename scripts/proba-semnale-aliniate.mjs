// Proba lui public/lib/semnale-aliniate.js (bare făcute de mână, fără rețea).
import assert from "node:assert/strict";
await import("../public/lib/semnale-aliniate.js").catch((e) => { console.log("✗ modulul lipsește: " + e.code); process.exit(1); });
const A = globalThis.SemnaleAliniate, T0 = Date.UTC(2026, 11, 14, 12), MIN = 60000;
let n = 0;
const test = (nume, f) => { f(); n++; console.log("✓ " + nume); };
const PAS = { "4h": 240, "1h": 60, "15m": 15, "5m": 5, "1m": 1 };
/* N bare închise la T0; pret(k) = închiderea barei aflate la k bare înainte de ultima */
const bare = (tf, pret, N = 300) => Array.from({ length: N }, (_, i) => {
  const k = N - 1 - i, c = pret(k), o = pret(k + 1);
  return { time: T0 - (k + 1) * PAS[tf] * MIN, open: String(o), high: String(Math.max(o, c) + 0.2), low: String(Math.min(o, c) - 0.2), close: String(c) };
});
const urca = (pas) => (k) => 1000 - k * pas, coboara = (pas) => (k) => 1000 + k * pas;
const set = (f, peste = {}) => Object.fromEntries(Object.keys(PAS).map((tf) => [tf, bare(tf, peste[tf] || f)]));

test("tot sus = LONG, tot jos = SHORT (simetric)", () => {
  const L = A.analizeaza(set(urca(0.1)), T0), S = A.analizeaza(set(coboara(0.1)), T0);
  assert.equal(L.parte, "long"); assert.equal(S.parte, "short"); assert.equal(L.stare, S.stare);
  assert.deepEqual(Object.values(L.dir), [1, 1, 1, 1, 1]); assert.deepEqual(Object.values(S.dir), [-1, -1, -1, -1, -1]);
  assert.ok(L.mers > 0 && S.mers > 0, "mersul e în partea semnalului");
});
test("1m contra nu schimbă nimic", () => {
  const a = A.analizeaza(set(urca(0.1)), T0), b = A.analizeaza(set(urca(0.1), { "1m": coboara(0.1) }), T0);
  assert.equal(b.dir["1m"], -1); assert.equal(b.parte, a.parte); assert.equal(b.stare, a.stare);
});
test("1m lipsă nu scoate moneda", () => { const s = set(urca(0.1)); delete s["1m"]; assert.equal(A.analizeaza(s, T0).parte, "long"); });
for (const tf of ["4h", "1h", "15m"]) test(tf + " contra ⇒ moneda nu apare", () => assert.equal(A.analizeaza(set(urca(0.1), { [tf]: coboara(0.1) }), T0).parte, null));
test("doar 5m contra ⇒ retragere", () => {
  const r = A.analizeaza(set(urca(0.1), { "5m": coboara(0.1) }), T0);
  assert.equal(r.stare, "retragere"); assert.equal(r.parte, "long"); assert.ok(r.mers < 0);
});
test("5m nehotărât ⇒ fără stare (se numără separat)", () => {
  const r = A.analizeaza(set(urca(0.1), { "5m": () => 1000 }), T0);
  assert.equal(r.parte, "long"); assert.equal(r.stare, null);
});
/* 15m întors sus acum 4 bare (o oră); 4h și 1h urcă de mult ⇒ alinierea are cel mult o oră */
const i15 = (k) => (k >= 4 ? 1000 + k * 0.01 : 1000.5 + (4 - k) * 0.01);
test("proaspăt: 15m s-a întors sus în ultima oră, 5m e de acord", () => {
  const r = A.analizeaza(set(urca(0.01), { "15m": i15 }), T0);
  assert.equal(r.stare, "proaspat"); assert.ok(r.min > 0 && r.min <= 60, "min " + r.min);
});
test("5m revenit după o ezitare NU face proaspătă o aliniere veche; vechimea e a alinierii 4h + 1h + 15m", () => {
  const r = A.analizeaza(set(urca(0.01), { "5m": (k) => (k >= 4 ? 1000 + k * 0.01 : 1000.5 + (4 - k) * 0.01) }), T0);
  assert.equal(r.stare, "tarziu"); assert.ok(r.motive.includes("vechi")); assert.ok(r.min > 120); assert.ok(r.min5 <= 20, "min5 " + r.min5);
});
test("târziu: aliniat de peste 2 ore", () => {
  const r = A.analizeaza(set(urca(0.1)), T0);
  assert.equal(r.stare, "tarziu"); assert.ok(r.min > 120); assert.ok(r.motive.includes("vechi"));
});
test("târziu rămâne târziu cât ține alinierea, chiar dacă prețul se întoarce puțin", () => {
  /* 5m: coboară, sare sus cu 3 (peste 1 ATR) acum 10 bare, apoi dă înapoi sub 1 ATR, dar rămâne peste medie */
  const p5 = (k) => (k >= 12 ? 1000 + k * 0.01 : k >= 6 ? 1000.5 + (12 - k) * 0.5 : 1001.2);
  const r = A.analizeaza(set(urca(0.01), { "5m": p5, "15m": (k) => (k >= 4 ? 1000 + k * 0.01 : 1003) }), T0);
  assert.equal(r.dir["5m"], 1); assert.ok(r.min < 120); assert.ok(r.mersAtr < 1, "acum sub prag: " + r.mersAtr);
  assert.equal(r.stare, "tarziu"); assert.ok(r.motive.includes("fugit"));
});
test("bara în formare nu contează", () => {
  const s = set(urca(0.1)), inainte = JSON.stringify(A.analizeaza(s, T0));
  for (const tf of Object.keys(PAS)) s[tf].push({ time: T0, open: "1000", high: "1000", low: "1", close: "1" });
  assert.equal(JSON.stringify(A.analizeaza(s, T0)), inainte);
});
test("fără privire în viitor: istoricul la τ = ce s-ar fi văzut la τ", () => {
  const val = (k) => 1000 + 8 * Math.sin(k / 9) - k * 0.02, s = set(val);
  for (const ore of [0.25, 1, 2.5, 4]) {
    const tau = T0 - ore * 3600000;
    const taiat = Object.fromEntries(Object.entries(s).map(([tf, b]) => [tf, b.filter((x) => x.time + PAS[tf] * MIN <= tau)]));
    assert.deepEqual(A.directii(s, T0, tau), A.directii(taiat, tau), ore + " h");
  }
});
test("bare puține, rupte sau vechi ⇒ motiv, nu direcție", () => {
  const s = set(urca(0.1)); s["4h"] = s["4h"].slice(-100); assert.equal(A.analizeaza(s, T0).lipsa, "4h: bare puține");
  const g = set(urca(0.1)); g["1h"].splice(250, 1); assert.equal(A.analizeaza(g, T0).lipsa, "1h: bare lipsă");
  const v = set(urca(0.1)); v["15m"].pop(); assert.equal(A.analizeaza(v, T0).lipsa, "15m: în urmă");
});
test("spreadul: până la 0,15 % trece; peste sau fără carte, nu", () => {
  assert.equal(A.spreadBun(100, 100.1), true); assert.equal(A.spreadBun(100, 100.3), false);
  assert.equal(A.spreadBun(0, 100), false); assert.equal(A.spreadBun(null, undefined), false); assert.equal(A.spreadBun(101, 100), false);
});
console.log(n + "/" + n + " bune");
