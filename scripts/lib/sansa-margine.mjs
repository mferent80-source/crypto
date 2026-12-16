// v101.226 (16.12.2026, el: „livreaza cand e gata setul”): șansa din mesajul „prețul e la X% de marginea…” (p-margine). Mesajul spunea că prețul
// e aproape, nu și cât de des trece pragul. Cifra = Probabilitati.pentruBot (aceeași ca în capul Tabloului): în câte dintre orele din trecutul
// monedei, aflate în aceeași stare, nivelul aflat la aceeași distanță a fost atins în 1 h / 4 h. Sub 1% de margine: pe ansamblu ține
// (abateri ≤ 4,4 puncte), dar în trei grupe mici a zis prea puțin (13–19 puncte) - cifrele și hotărârea lui: scripts/cercetare-v100409-marginea-aproape.mjs. Pur (fără rețea, fără disc); probă: scripts/proba-v101226-sansa-margine.mjs.
const ORA = 3600000;
/* v101.227: cât de veche poate fi ultima bară citită. Tura probabilităților le aduce o dată pe oră, pe disc stau doar bare încheiate, iar GridCalcul.bare
   o mai taie pe ultima ⇒ vârsta normală merge până spre 3 ore. Peste 3 ore și jumătate = împrospătarea s-a oprit ⇒ nicio cifră. */
export const BARE_VECHI_MS = 3.5 * ORA;
const nr = (v) => { if (v === null || v === undefined || v === "") return null; const x = Number(v); return Number.isFinite(x) ? x : null; };

// bare = [{t,o,h,l,c}] de 1 h (t = începutul barei). null = nu se spune nicio cifră.
export function sansaLaMargine(b, bare, Probabilitati, acum) {
  const p = nr(b && b.pretCurent), jos = nr(b && b.gridJos), sus = nr(b && b.gridSus);
  if (!(p > 0) || !(jos > 0) || !(sus > jos) || p < jos || p > sus || !Array.isArray(bare) || !bare.length) return null;
  if (acum - (bare[bare.length - 1].t + ORA) > BARE_VECHI_MS) return null;
  const parte = p - jos <= sus - p ? "jos" : "sus";   // ca în Alerte (p-margine): marginea cea mai apropiată
  let r; try { r = Probabilitati.pentruBot(bare, { acum, pret: p, dir: String(b.directie || "").toLowerCase(), jos, sus }); } catch { return null; }
  const h1 = nr(r && r.iese && r.iese[parte + "1"] && r.iese[parte + "1"].p), h4 = nr(r && r.iese && r.iese[parte + "4"] && r.iese[parte + "4"].p);
  return h1 === null || h4 === null ? null : { parte, h1, h4 };
}
const pr = (v) => (v < 0.01 ? "sub 1%" : v > 0.99 ? "peste 99%" : "~" + Math.round(v * 100) + "%");
// mesajul cu cifrele la capătul faptului (rândul 1); sfatul (rândul 2) rămâne cum e
export function cuSansa(m, s) {
  if (!m || !s || m.cheie !== "p-margine" || m.nivel === "info" || !m.mesaj) return m;
  const r = String(m.mesaj).split("\n");
  r[0] = r[0].replace(/\.$/, "") + " · o atinge în 1 h: " + pr(s.h1) + ", în 4 h: " + pr(s.h4) + ".";
  return Object.assign({}, m, { mesaj: r.join("\n") });
}
