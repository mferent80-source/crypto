/* v100.406 / colector v101.222 (05.12.2026, el: „fa idei” după raportul v100.405): ACORDUL SURSELOR. porn2 și „toată lista” judecă aceeași
   notare la aceleași ore (intrarea la t0 = zi 06:00Z, ieșirea la t1 = t0 + 7 zile), dar din două căi de date: porn2 din data/retea/ore +
   data/istoric-1h, „toată lista” din data/pionex-1h. Randamentul brut al monedei trebuie să iasă la fel; o diferență peste 0,1 pp pe aceeași bară
   = o cale stricată (pe datele LUI, 657 din 658 de perechi identice; singura diferență = o bară salvată neîncheiată în calea porn2).
   Nu schimbă niciun registru și nicio cifră. Regula: docs/cercetare/2026-12-05-toata-lista.md, § 8; proba: scripts/proba-v100406.mjs. */
import { laOra } from "./rang-toata-lista.mjs";

export const ACORD = Object.freeze({ tau: 0.001, fereastraZile: 10, raiMax: 10, textMax: 400 });   /* textMax = slice-ul din ruta (acT) */
const ZI = 86400000, ORA = 3600000, ZIRE = /^\d{4}-\d{2}-\d{2}$/, SYM = /^[A-Z0-9]{1,20}_USDT_PERP$/;
const cate = (n, sg, pl) => { if (typeof TextRo !== "undefined" && TextRo.cate) return TextRo.cate(n, sg, pl); const k = Math.round(Number(n)), r = Math.abs(k) % 100; return k === 1 ? "1 " + sg : k + (r >= 20 || (r === 0 && Math.abs(k) >= 100) ? " de " : " ") + pl; };
const pct = (v) => (v >= 0 ? "+" : "−") + Math.abs(v * 100).toFixed(1).replace(".", ",") + "%";
const r6 = (v) => Math.round(v * 1e6) / 1e6;

/** „B 10.12 (+79,2% față de +83,3%), …” - aceeași formă în jurnal și pe pagină */
export function listaRau(rau) {
  return (Array.isArray(rau) ? rau : []).map((x) => String(x.s).replace(/_USDT_PERP$/, "") + " " + String(x.zi).slice(8, 10) + "." + String(x.zi).slice(5, 7) + " (" + pct(x.a) + " față de " + pct(x.b) + ")").join(", ");
}

/** fisiere = fișierele coșului (TL.zile()); o = { bareA(s), bareB(s) ⇒ [{t,c}] crescător, acum, porn2: Set("zi|simbol") | null }.
 *  Întoarce { n, laFel, diferite, faraBare, altaBara, doarCos, zile, rau: [{zi, s, a, b}] (cele mai mari 10), text }. Barele primite nu se schimbă. */
export function acordSurse(fisiere, o) {
  o = o || {}; const acum = Number(o.acum) || 0, rau = [];
  let n = 0, laFel = 0, diferite = 0, faraBare = 0, altaBara = 0, doarCos = 0, zile = 0;
  for (const f of Array.isArray(fisiere) ? fisiere : []) {
    if (!f || typeof f !== "object" || !ZIRE.test(String(f.zi)) || !Array.isArray(f.notari)) continue;
    const t0 = Date.parse(f.zi + "T06:00:00Z"), t1 = t0 + 7 * ZI;
    if (!Number.isFinite(t0) || acum < t1 + ORA || acum >= t1 + ACORD.fereastraZile * ZI) continue;
    zile++;
    const vazut = new Set();
    for (const x of f.notari) {
      const s = x && String(x.simbol); if (!s || !SYM.test(s) || vazut.has(s)) continue;
      vazut.add(s);
      if (o.porn2 instanceof Set && !o.porn2.has(f.zi + "|" + s)) doarCos++;
      const A = (o.bareA ? o.bareA(s) : null) || [], B = (o.bareB ? o.bareB(s) : null) || [];
      const a0 = laOra(A, t0), a1 = laOra(A, t1), b0 = laOra(B, t0), b1 = laOra(B, t1);
      if (!a0 || !a1 || !b0 || !b1) { faraBare++; continue; }
      if (a0.t !== b0.t || a1.t !== b1.t) { altaBara++; continue; }
      const ra = a1.c / a0.c - 1, rb = b1.c / b0.c - 1;
      n++;
      if (Math.abs(ra - rb) > ACORD.tau) { diferite++; rau.push({ zi: f.zi, s, a: r6(ra), b: r6(rb) }); } else laFel++;
    }
  }
  rau.sort((p, q) => Math.abs(q.a - q.b) - Math.abs(p.a - p.b));
  const R = rau.slice(0, ACORD.raiMax);
  let text;
  if (!zile) text = "Acordul surselor: încă nicio notare de comparat - prima la 7 zile după notare (pionex-1h față de barele lui porn2, ±0,1 pp)";
  else {
    /* revizia wf_3bba75dd-80e: ruta păstrează 400 de semne ⇒ numărătorile ÎNAINTEA listei, în text cel mult 3 monede întregi + „și încă N”
       (lista întreagă rămâne în rau, pentru celulă și jurnal); dacă tot nu încape (simboluri lungi), scot monede întregi, nu tai la mijloc */
    const cap = "Acordul surselor (zilele judecate în ultimele " + cate(ACORD.fereastraZile, "zi", "zile") + "): "
      + (n ? laFel + " din " + cate(n, "notare", "notări") + " cu același randament la 7 zile din pionex-1h și din barele lui porn2 (±0,1 pp)" : "nicio notare cu bare în ambele surse")
      + (faraBare ? " · " + cate(faraBare, "notare", "notări") + " fără bare într-una din surse" : "")
      + (altaBara ? " · " + altaBara + " cu altă bară aleasă" : "")
      + (doarCos ? " · " + cate(doarCos, "notare", "notări") + " din coș fără notarea porn2 a zilei" : "");
    const dif = (k) => " · " + diferite + " diferă" + (k ? ": " + listaRau(rau.slice(0, k)) + (diferite > k ? " și încă " + (diferite - k) : "") : "");
    let k = Math.min(3, rau.length);
    while (k > 0 && (cap + dif(k)).length > ACORD.textMax) k--;
    text = cap + (diferite ? dif(k) : "");
  }
  return { n, laFel, diferite, faraBare, altaBara, doarCos, zile, rau: R, text };
}
