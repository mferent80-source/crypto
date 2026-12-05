/* v100.405 (I-995, 05.12.2026): discul registrului „toată lista” - fișierele coșului pe zile (data/toata-lista/<zi>.json, scrise O dată, cu .bak),
   barele de 1 h din data/pionex-1h (aceleași ca Oscilo; nimic scris în data/retea/ore sau data/istoric-1h, ca porn2 să rămână neatins),
   ora cererilor (data/toata-lista/cerute.json) și cererile de bare cu lacătul comun cu Oscilo (același fișier .tmp, aceeași memorie a barei în
   curs). Regulile: docs/cercetare/2026-12-05-toata-lista.md, § 3.4 și 3.6. Dependențele vin din colector; probat în scripts/proba-v100405.mjs. */
import { PORN_TOT } from "./rang-toata-lista.mjs";

const ZIRE = /^\d{4}-\d{2}-\d{2}$/, ZI = 86400000;
/* o = { dir, fs, path, scrieAtomic(f, o), copieBak(f), citesteCuBak(f, implicit), ceas() ⇒ ms, klines(sym) ⇒ Promise<lumânări Pionex>,
         citesteBare(sym) ⇒ { inchise } | null, lacat: { ia() ⇒ bool, lasa() }, simboluri() ⇒ Promise<lista simbolurilor Pionex | null>, G, GC, EXCLUSE, jurnal, timp() ⇒ ms (plafonul de 3 min) } */
export function depoziteToataLista(o) {
  const { dir, fs, path } = o, fis = (zi) => path.join(dir, zi + ".json"), FC = path.join(dir, "cerute.json"), cache = new Map();
  try { fs.mkdirSync(dir, { recursive: true }); } catch {}
  const ceas = () => (o.ceas ? o.ceas() : Date.now());
  let cerute = null;
  const ceruteToate = () => { if (!cerute) { const c = o.citesteCuBak(FC, null); cerute = c && typeof c === "object" && !Array.isArray(c) ? c : {}; } return cerute; };
  function citeste(zi) { if (!ZIRE.test(String(zi))) return null; const v = o.citesteCuBak(fis(zi), null); return v && typeof v === "object" && !Array.isArray(v) && v.zi === zi ? v : null; }
  function scrie(zi, f) {
    if (!ZIRE.test(String(zi)) || citeste(zi) || fs.existsSync(fis(zi))) return false;   /* o dată pe zi: nu se rescrie (nici peste un fișier stricat) */
    o.scrieAtomic(fis(zi), f); o.copieBak(fis(zi)); return true;
  }
  function zile() {
    let n = []; try { n = fs.readdirSync(dir).filter((x) => /^\d{4}-\d{2}-\d{2}\.json$/.test(x)).map((x) => x.slice(0, 10)).sort(); } catch { n = []; }
    return n.slice(-480).map(citeste).filter(Boolean).slice(-400);   /* revizia 05.12: TOATE zilele citibile (cel mult 400), ca registrul - textul și registrul pe aceleași zile */
  }
  /* revizia 05.12: zilele judecate, înghețate (data/toata-lista/judecate.json + .bak): barele lor ies de pe disc după ~20 de zile */
  const FJ = path.join(dir, "judecate.json"); let judec = null;
  const judecate = () => { if (!judec) { const j = o.citesteCuBak(FJ, null); judec = j && typeof j === "object" && !Array.isArray(j) ? j : {}; } return judec; };
  function ingheata(zi, z) {
    if (!ZIRE.test(String(zi)) || !z || typeof z !== "object" || z.zi !== zi) return false;
    const j = judecate(); j[zi] = z;
    try { o.scrieAtomic(FJ, j); o.copieBak(FJ); } catch (e) { o.jurnal && o.jurnal("toată lista: judecate.json nescris", e && e.message); }
    return true;
  }
  /* barele închise de 1 h ({t,o,h,l,c,v}, crescător) de pe disc; ținute în memorie cât trăiește obiectul (o tură), recitite după o cerere.
     v100.407 (revizia 05.12, ideea 3): și o/h/l/v (doar pentru acordul surselor pe toată bara); un câmp lipsă / gol / necitibil lipsește din bară.
     Filtrul și ordinea rămân pe t și c, ca înainte: registrul (rang-toata-lista.mjs) citește doar t și c ⇒ neschimbat (proba-v100407-acord.mjs, B8). */
  const nr = (x) => { const v = typeof x === "number" ? x : typeof x === "string" && x.trim() !== "" ? Number(x) : NaN; return Number.isFinite(v) ? v : undefined; };
  const bara = (k) => {
    const b = { t: Number(k && k.time), o: nr(k && k.open), h: nr(k && k.high), l: nr(k && k.low), c: Number(k && k.close), v: nr(k && k.volume) };
    for (const n of ["o", "h", "l", "v"]) if (b[n] === undefined) delete b[n];
    return b;
  };
  function bare(s) {
    if (cache.has(s)) return cache.get(s);
    let v = []; try { const d = o.citesteBare(s), acum = ceas(); v = (d && Array.isArray(d.inchise) ? d.inchise : []).map(bara)
      .filter((b) => Number.isFinite(b.t) && b.t > 0 && b.c > 0 && b.t + 3600000 <= acum).sort((a, b) => a.t - b.t); } catch { v = []; }
    cache.set(s, v); return v;
  }
  const cerut = (s) => { const v = Number(ceruteToate()[s]); return Number.isFinite(v) ? v : 0; };
  /* cererile: cel mult cereriMax, doar cu lacătul (cât Oscilo lucrează, nimic); ora se notează doar dacă tickerele turei au venit (reteaOk) și
     (revizia 05.12) doar pentru cererile care au primit RĂSPUNS (și o coadă goală e răspuns; 429 / timeout nu). O pereche care crapă în 3 ture în care
     alte cereri au mers se socotește răspuns (nu mai răspunde). 3 erori la rând sau 3 min ⇒ oprire, restul la tura următoare. faraOra: intrările (deCerutIntrare) */
  const FE = path.join(dir, "esecuri.json"), timp = () => (o.timp ? o.timp() : Date.now());
  async function cereBare(lista, reteaOk, faraOra) {
    const l = [...new Set((Array.isArray(lista) ? lista : []).filter((s) => /^[A-Z0-9]{1,20}_USDT_PERP$/.test(String(s))))].slice(0, PORN_TOT.cereriMax);
    if (!l.length) return { cerute: 0, erori: 0 };
    if (!o.lacat || !o.lacat.ia()) { o.jurnal && o.jurnal("toată lista: barele nu se cer acum (Oscilo lucrează la barele de 1 h), tura următoare"); return { cerute: 0, erori: 0, sarit: true }; }
    const raspuns = [], picate = [], pana = timp() + 3 * 60000; let erori = 0, sir = 0, oprit = false, cerute = 0;
    try {
      for (const s of l) {
        if (timp() > pana) { oprit = true; break; }
        cerute++;
        try { await o.klines(s); raspuns.push(s); sir = 0; } catch { erori++; picate.push(s); if (++sir >= 3) { oprit = true; break; } }
        cache.delete(s);
      }
    } finally { o.lacat.lasa(); }
    if (oprit) o.jurnal && o.jurnal("toată lista: cererile de bare oprite (" + (sir >= 3 ? "3 erori la rând" : "3 min") + "), restul la tura următoare");
    if (reteaOk === true && !faraOra) {
      const c = ceruteToate(), t = ceas(); let e = {}; const e0 = o.citesteCuBak(FE, null); if (e0 && typeof e0 === "object" && !Array.isArray(e0)) e = e0;
      for (const s of raspuns) { c[s] = t; delete e[s]; }
      if (raspuns.length) for (const s of picate) { const n = (Array.isArray(e[s]) ? Number(e[s][0]) || 0 : 0) + 1; e[s] = [n, t]; if (n >= 3) { c[s] = t; delete e[s]; } }
      for (const k of Object.keys(c)) if (!(t - Number(c[k]) < 40 * ZI)) delete c[k];   /* ora contează doar în jurul lui t1 */
      for (const k of Object.keys(e)) if (!(Array.isArray(e[k]) && t - Number(e[k][1]) < 40 * ZI)) delete e[k];
      try { o.scrieAtomic(FC, c); o.copieBak(FC); o.scrieAtomic(FE, e); o.copieBak(FE); } catch (er) { o.jurnal && o.jurnal("toată lista: cerute.json nescris", er && er.message); }
    }
    return { cerute, erori, oprit };
  }
  return { citeste, scrie, zile, bare, cerut, cereBare, judecate, ingheata, simboluri: o.simboluri || (async () => null), G: o.G, GC: o.GC, EXCLUSE: o.EXCLUSE, ceas };
}
