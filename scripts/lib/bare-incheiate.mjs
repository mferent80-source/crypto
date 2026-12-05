/* v100.407 (05.12.2026): barele de 1 h care ajung PE DISC. Trei drumuri (tura profilului, tura probabilităților, tura rețelei) cer la Pionex
   pagina cea nouă (60M, limit=500, fără endTime) și scriau pe disc și bara abia începută; când moneda nu mai era cerută, bara rămânea
   înghețată (BTC 25.11 00:00 în data/istoric-1h: volum 18,2 în loc de ~1.000). Modul separat, nu în tura-retea.mjs: îl cheamă toate trei
   scriitoarele din colector (două nu țin de rețea), iar fișierul nu intră în hash-ul antrenorilor (retea/hash-cod.mjs).
   Probat în scripts/proba-v100407.mjs. */
export const ORA = 3600000;
/* pericolul = pagina mai VECHE decât ceasul serverului: pagina 60M vine din cache-ul paginii (functions/api/market.js, ttlLumanari('60M')
   = 90 s), deci una luată la 23:59:50, cu bara de 23:00 încă în curs, e servită la fel până la 00:01:20. Bara se socotește încheiată abia
   la 150 s după sfârșitul ei = 90 s cache + 60 s ceas / latență. Proba (R1i) cere MARJA_CEAS ≥ ttl 60M × 1000 + 60 s, citit din market.js.
   Marja se socotește față de momentul CERERII paginii celei noi (ceasCereri), nu față de scriere: paginarea înapoi poate ține minute. */
export const MARJA_CEAS = 150000;
/* rândul null / fără timp nu e „ora 0” (Number(null) = 0 ar trece ca bară încheiată) */
const tBara = (r) => { const x = Array.isArray(r) ? r[0] : r && r.time; return x === null || x === undefined || x === "" ? NaN : Number(x); };
const volBara = (r) => { const x = Array.isArray(r) ? r[5] : r && r.volume; if (x === null || x === undefined || x === "") return null; const v = Number(x); return Number.isFinite(v) ? v : null; };

/* R1: doar barele încheiate (time + 1 h + MARJA_CEAS ≤ acum), aceleași obiecte, în aceeași ordine; rândul fără timp nu se scrie.
   acum urât aruncă: scriitoarea prinde și NU rescrie fișierul cu o listă goală. Calculele din memorie primesc mai departe rândurile întregi. */
export function doarIncheiate(randuri, acum) {
  const a = Number(acum);
  if (acum === null || acum === undefined || !Number.isFinite(a)) throw new Error("doarIncheiate: ceas nevalid (" + acum + ")");
  if (!Array.isArray(randuri)) return [];
  return randuri.filter((r) => { const t = tBara(r); return Number.isFinite(t) && t + ORA + MARJA_CEAS <= a; });
}

/* revizia 2: ceasul pentru doarIncheiate = ora PRIMEI cereri a paginii celei noi (60M fără endTime) a simbolului în tura curentă - o
   tură care paginează înapoi 20 de pagini (2 s fiecare) ar scrie altfel cu ceasul de după paginare și ar lăsa să treacă bara în curs din
   pagina cea nouă, venită din cache. pentru(s) dă ora și o uită; fără cerere (doar ce era pe disc) ⇒ acum. Un ceas nou pe fiecare tură. */
export function ceasCereri(acum = () => Date.now()) {
  const la = new Map();
  const noteaza = (s) => { const k = String(s); if (!la.has(k)) la.set(k, acum()); };
  return {
    noteaza,
    dinCale(cale) {
      const c = String(cale || ""), i = c.indexOf("?");
      if (i < 0) return;
      const q = new URLSearchParams(c.slice(i + 1));
      if (q.get("type") === "pionex_klines" && q.get("interval") === "60M" && !q.get("endTime") && q.get("symbol")) noteaza(q.get("symbol"));
    },
    pentru(s) { const k = String(s), t = la.has(k) ? la.get(k) : acum(); la.delete(k); return t; },
  };
}

/* R2: două copii ale aceleiași ore - rămâne cea cu VOLUMUL mai mare (volumul unei bare doar crește până se încheie); la egalitate, sau
   când cea nouă n-are volum, rămâne cea existentă; existenta fără volum cedează celei noi care are. Folosită de scripts/lib/tura-retea.mjs;
   retea/date.mjs ține aceeași regulă scrisă pe loc (fișierul e în hash-ul antrenorilor, un import de aici ar rămâne nevăzut acolo). */
export function maiPlina(existenta, noua) {
  if (existenta === undefined || existenta === null) return noua;
  const ve = volBara(existenta), vn = volBara(noua);
  if (vn === null) return existenta;
  return ve === null || vn > ve ? noua : existenta;
}
