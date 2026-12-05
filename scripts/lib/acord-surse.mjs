/* v100.406 / colector v101.222 (05.12.2026, el: „fa idei” după raportul v100.405): ACORDUL SURSELOR. porn2 și „toată lista” judecă aceeași
   notare la aceleași ore (intrarea la t0 = zi 06:00Z, ieșirea la t1 = t0 + 7 zile), dar din două căi de date: porn2 din data/retea/ore +
   data/istoric-1h, „toată lista” din data/pionex-1h. Randamentul brut al monedei trebuie să iasă la fel; o diferență peste 0,1 pp pe aceeași bară
   = o cale stricată (pe datele LUI, 657 din 658 de perechi identice; singura diferență = o bară salvată neîncheiată în calea porn2).
   Nu schimbă niciun registru și nicio cifră. Regula: docs/cercetare/2026-12-05-toata-lista.md, § 8; proba: scripts/proba-v100406.mjs. */
import { laOra } from "./rang-toata-lista.mjs";

export const ACORD = Object.freeze({ tau: 0.001, fereastraZile: 10, raiMax: 10, textMax: 400, tauBara: 0.001, tauVolum: 0.01 });   /* textMax = slice-ul din ruta (acT) */
const ZI = 86400000, ORA = 3600000, ZIRE = /^\d{4}-\d{2}-\d{2}$/, SYM = /^[A-Z0-9]{1,20}_USDT_PERP$/;
/* v100.407 (ideea 3, ICP 26.11 00:00: același close, alt high și alt volum): bara întreagă. Doar dacă AMBELE bare au o/h/l citibile (o sursă cu
   doar {t,c} ⇒ nimic în plus, ca înainte); abaterea relativă > tauBara pe o/h/l/c sau > tauVolum pe v (doar dacă ambele au v) ⇒ câmpurile diferite.
   Pe viu: TL.bare dă {t,o,h,l,c,v} (toata-lista-disc.mjs, revizia 05.12), bare1hO al lui porn2 dă {t,o,h,l,c} fără v ⇒ se compară o/h/l/c, volumul nu.
   Calibrat pe data/copie-vps-0512: din 24.910 bare comune, exact cele 31 stricate cunoscute ies peste prag, restul identice. */
const fin = (x) => typeof x === "number" && Number.isFinite(x);
const abate = (x, y) => { const m = Math.max(Math.abs(x), Math.abs(y)); return m ? Math.abs(x - y) / m : 0; };
function campuriDiferite(a, b) {
  if (!["o", "h", "l"].every((k) => fin(a[k]) && fin(b[k]))) return [];
  const d = ["o", "h", "l", "c"].filter((k) => abate(a[k], b[k]) > ACORD.tauBara);
  if (fin(a.v) && fin(b.v) && abate(a.v, b.v) > ACORD.tauVolum) d.push("v");
  return d;
}
const cate = (n, sg, pl) => { if (typeof TextRo !== "undefined" && TextRo.cate) return TextRo.cate(n, sg, pl); const k = Math.round(Number(n)), r = Math.abs(k) % 100; return k === 1 ? "1 " + sg : k + (r >= 20 || (r === 0 && Math.abs(k) >= 100) ? " de " : " ") + pl; };
const pct = (v) => (v >= 0 ? "+" : "−") + Math.abs(v * 100).toFixed(1).replace(".", ",") + "%";
const r6 = (v) => Math.round(v * 1e6) / 1e6;

/** „B 10.12 (+79,2% față de +83,3%), …” - aceeași formă în jurnal și pe pagină */
export function listaRau(rau) {
  return (Array.isArray(rau) ? rau : []).map((x) => String(x.s).replace(/_USDT_PERP$/, "") + " " + String(x.zi).slice(8, 10) + "." + String(x.zi).slice(5, 7) + " (" + pct(x.a) + " față de " + pct(x.b) + ")").join(", ");
}
/** v100.407 (revizia 2): „A 10.12 (intrare: h), …”, cel mult 3, apoi „și încă N” - pentru rândul de jurnal al orelor diferite (bareRau) */
export function listaBare(bareRau) {
  const l = Array.isArray(bareRau) ? bareRau : [];
  return l.slice(0, 3).map((x) => String(x.s).replace(/_USDT_PERP$/, "") + " " + String(x.zi).slice(8, 10) + "." + String(x.zi).slice(5, 7) + " (" + x.campuri + ")").join(", ") + (l.length > 3 ? " și încă " + (l.length - 3) : "");
}

/** fisiere = fișierele coșului (TL.zile()); o = { bareA(s), bareB(s) ⇒ [{t,c}] sau [{t,o,h,l,c,v}] crescător, acum, porn2: Set("zi|simbol") | null }.
 *  Întoarce { n, laFel, diferite, bareDiferite, faraBare, altaBara, doarCos, zile, rau: [{zi, s, a, b}] (cele mai mari 10),
 *  bareRau: [{zi, s, campuri}] (primele 10), text }. bareDiferite se poate suprapune cu diferite (o bară cu alt close strică și randamentul).
 *  Barele primite nu se schimbă. */
export function acordSurse(fisiere, o) {
  o = o || {}; const acum = Number(o.acum) || 0, rau = [], bareRau = [];
  let n = 0, laFel = 0, diferite = 0, bareDiferite = 0, faraBare = 0, altaBara = 0, doarCos = 0, zile = 0;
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
      const d0 = campuriDiferite(a0, b0), d1 = campuriDiferite(a1, b1);
      if (d0.length || d1.length) {
        bareDiferite++;
        if (bareRau.length < ACORD.raiMax) bareRau.push({ zi: f.zi, s, campuri: [d0.length ? "intrare: " + d0.join(", ") : "", d1.length ? "ieșire: " + d1.join(", ") : ""].filter(Boolean).join(" · ") });
      }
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
      + (doarCos ? " · " + cate(doarCos, "notare", "notări") + " din coș fără notarea porn2 a zilei" : "")
      + (bareDiferite ? " · " + bareDiferite + " cu bara diferită (aceeași oră, alte valori)" : "");   /* v100.407 */
    const dif = (k) => " · " + diferite + " diferă" + (k ? ": " + listaRau(rau.slice(0, k)) + (diferite > k ? " și încă " + (diferite - k) : "") : "");
    let k = Math.min(3, rau.length);
    while (k > 0 && (cap + dif(k)).length > ACORD.textMax) k--;
    text = cap + (diferite ? dif(k) : "");
  }
  return { n, laFel, diferite, bareDiferite, faraBare, altaBara, doarCos, zile, rau: R, bareRau, text };
}
