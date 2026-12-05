// Sănătatea colectorului, partea a doua (colector v101.166, I-833 din auditul final 05.11.2026). Penele TĂCUTE:
//   - 03.11: 1.188 de erori HTTP 500 în 15 h de la serverul Radarului (KV-ul stricat după mutarea pe VPS), fără niciun mesaj - găsit de mână;
//   - din 04.11 tura „cazuri” n-a mai reușit (41 de „fetch failed”, fără cauză în jurnal), iar frâna și disciplina trăgeau după ea.
// Aici: (1) un contor de răspunsuri 5xx pe rută ⇒ UN mesaj după PRAG_5XX_MS continue și „a revenit” la primul răspuns bun; (2) turele care țin
// minte ce calculează (cazuri, frâna, disciplina, risc) ⇒ UN mesaj „🩺 colectorul” când una n-a reușit PRAG_TURA_MS; (3) cauza reală a unui
// „fetch failed” (codul din `cause`). Modul pur (fără rețea, fără ceas propriu); starea o ține colectorul (meta().sanatate), probat în
// scripts/proba-v100306-c2.mjs. Pragurile sunt ALESE (ce înseamnă „o pană care merită un mesaj”), nu dovedite.
import { eCadereAuth } from "./sanatate-colector.mjs";   /* revizia 05.12 (G4): parola respinsă are alerta ei; sanatate-colector.mjs n-are importuri, deci fără cerc */
export const PRAG_5XX_MS = 30 * 60000;      // 30 de minute continue de 5xx pe aceeași rută ⇒ un mesaj
export const TACERE_5XX_MS = 10 * 60000;    // „continue” = ultima eroare mai nouă de 10 min (o rută cerută o dată pe oră nu face un șir)
export const MIN_5XX = 3;                   // și cel puțin 3 erori în șir
export const PRAG_TURA_MS = 24 * 3600000;   // o tură fără nicio reușită de 24 h ⇒ „🩺 colectorul”
/* revizia I-993 (B, 05.12): notările și pașii de mai jos nu aruncă pe o stare stricată (starea vine de pe disc): o rută / o tură care nu e obiect
   se reface la notare și pleacă la pas - simetric cu pasScrieri (G1). Înainte, pas5xx, primul în tura sănătății, oprea toată tura la fiecare
   trecere, iar noteazaTura (fără try la chemare) ieșea din tura care o chema. Proba v100.404 P37 */
const eObiect = (x) => !!x && typeof x === "object" && !Array.isArray(x);

// „/api/istoric-bot?action=paza” ⇒ „istoric-bot·paza”; „/api/market?type=pionex_klines&symbol=…” ⇒ „market·pionex_klines”; fără simbol, fără pagină
export function cheieRuta(cale) {
  const s = String(cale || ""), i = s.indexOf("?"), p = (i < 0 ? s : s.slice(0, i)).replace(/^\/api\//, "").replace(/^\/+/, "");
  const q = i < 0 ? "" : s.slice(i + 1), m = /(?:^|&)(?:action|type)=([A-Za-z0-9_-]{1,40})/.exec(q);
  return p + (m ? "·" + m[1] : "");
}
// status = codul HTTP al răspunsului (0 / null = fără răspuns: serverul oprit, conexiune ruptă - asta o anunță deja „serverul nu răspunde”)
// revizia v100.306: rutele care au deja alerta lor la o pană (bot-orders ⇒ „nu mai poate citi botul”) nu intră aici - o pană, o voce
export const RUTE_CU_ALERTA_PROPRIE = new Set(["bot-orders"]);
export function noteazaRaspuns(st, cale, status, acum) {
  try {
    const s = Number(status) || 0; if (!s) return st;
    if (RUTE_CU_ALERTA_PROPRIE.has(cheieRuta(cale))) return st;
    if (!eObiect(st.rute)) st.rute = {};
    const rute = st.rute, k = cheieRuta(cale), r = eObiect(rute[k]) ? rute[k] : (rute[k] = { de: null, n: 0, ultim: 0, anuntat: false });
    if (s >= 500) {
      if (!r.de || acum - r.ultim > TACERE_5XX_MS) { r.de = acum; r.n = 0; }
      r.n++; r.ultim = acum; r.status = s;
    } else {
      if (r.anuntat) r.revenit = { la: acum, n: r.n, de: r.de };
      r.de = null; r.n = 0; r.anuntat = false;
    }
  } catch {}
  return st;
}
// ⇒ { cadere: [{ ruta, de, n, status, minute }] (de anunțat ACUM, o dată pe episod), revenit: [{ ruta, minute, n }] }
export function pas5xx(st, acum) {
  const out = { cadere: [], revenit: [] };
  try {
    if (!eObiect(st) || !eObiect(st.rute)) return out;   /* o stare stricată o reface notarea următoare (noteazaRaspuns) */
    for (const [ruta, r] of Object.entries(st.rute)) {
      if (!eObiect(r)) { delete st.rute[ruta]; continue; }
      if (r.revenit) { out.revenit.push({ ruta, n: r.revenit.n, minute: Math.round((r.revenit.la - (r.revenit.de || r.revenit.la)) / 60000) }); delete r.revenit; }
      if (r.de && !r.anuntat && r.n >= MIN_5XX && acum - r.ultim <= TACERE_5XX_MS && acum - r.de >= PRAG_5XX_MS) {
        r.anuntat = true; out.cadere.push({ ruta, de: r.de, n: r.n, status: r.status || 500, minute: Math.round((acum - r.de) / 60000) });
      }
      // rutele liniștite de o zi ies din stare (starea nu crește fără plafon)
      if (!r.de && !r.anuntat && !r.revenit && acum - (r.ultim || 0) > 86400000) delete st.rute[ruta];
    }
  } catch {}
  return out;
}

// ---------------- turele care țin minte ce calculează ----------------
// st.ture[tura] = { okLa, de (primul eșec de după ultima reușită), motiv, n, anuntat }
export function noteazaTura(st, tura, ok, acum, motiv) {
  try {
    if (!eObiect(st.ture)) st.ture = {};
    const ture = st.ture, t = eObiect(ture[tura]) ? ture[tura] : (ture[tura] = { okLa: null, de: null, motiv: null, n: 0, anuntat: false });
    if (ok) { if (t.anuntat) t.revenita = { la: acum, de: t.de, motiv: t.motiv }; t.okLa = acum; t.de = null; t.n = 0; t.anuntat = false; t.motiv = null; }
    else { if (!t.de) t.de = acum; t.n++; t.motiv = String(motiv || "fără motiv").slice(0, 160); }
  } catch {}
  return st;
}
// ⇒ { cazute: [{ tura, de, n, motiv, ore }] (de anunțat acum, o dată pe episod), revenite: [{ tura, ore }] }
export function pasTure(st, acum) {
  const out = { cazute: [], revenite: [] };
  try {
    if (!eObiect(st) || !eObiect(st.ture)) return out;   /* o stare stricată o reface notarea următoare (noteazaTura) */
    for (const [tura, t] of Object.entries(st.ture)) {
      if (!eObiect(t)) { delete st.ture[tura]; continue; }
      if (t.revenita) { out.revenite.push({ tura, ore: Math.round((t.revenita.la - (t.revenita.de || t.revenita.la)) / 3600000) }); delete t.revenita; }
      if (t.de && !t.anuntat && acum - t.de >= PRAG_TURA_MS) { t.anuntat = true; out.cazute.push({ tura, de: t.de, n: t.n, motiv: t.motiv, ore: Math.round((acum - t.de) / 3600000) }); }
    }
  } catch {}
  return out;
}

/* ---------------- v101.220 (Radar v100.404, I-993 (4), 05.12.2026): scrierile colectorului, pe acțiune ----------------
   perechiEst a picat 7 zile fără nicio voce. Golurile de până acum: un refuz 4xx închidea episodul 5xx al rutei; un 5xx pe o acțiune scrisă rar
   (o dată pe oră) nu face niciodată „șirul” de 30 min al lui pas5xx. Aici fiecare trimitere își notează rezultatul. O acțiune care nu mai trece
   ⇒ un mesaj, după un prag pe ritmul ei: ≥ MIN_SCRIERI încercări la rând și ≥ max(PRAG_SCRIERE_MS, 3 × intervalul median dintre ultimele reușite)
   (o acțiune zilnică pică abia după 3 zile). O pană, o voce: fără răspuns (anunță „serverul nu răspunde”), refuzul local peste plafon (are alerta
   lui) și 5xx-ul anunțat deja de pas5xx nu intră. Mesajele se adună, cel mult unul pe PAUZA_SCRIERI_MS: pe Discord vin deja ~124 pe zi (I-960).
   Pragurile sunt ALESE, nu dovedite. st.scrieri[actiune] = { ruta, ok: [ultimele reușite], de, n, status, motiv, ultim, anuntat } */
export const MIN_SCRIERI = 3;
export const PRAG_SCRIERE_MS = 3600000;
export const PAUZA_SCRIERI_MS = 24 * 3600000;
const OK_TINUTE = 6;
/* revizia 05.12 (harta I-993, G1–G5, fiecare văzută pe cod întâi): (G3) pragul are plafon de 72 h - raportul de duminică (ritm de 7 zile) ar fi
   așteptat 3 × 7 = 21 de zile (îndreptat după sceptic: „o acțiune lunară” nu-și ține ritmul, curățenia de 30 de zile îl șterge, deci pragul ei e 1 h);
   (G4) parola respinsă (AUTH_*) are alerta ei („authRespins”, la 3 minute) și nu intră; (G5) clasamentul are alerta lui (3 ture picate,
   stare-clasament.mjs) și nu intră - o pană, o voce; (G2) o scriere care EXPIRĂ (TimeoutError / AbortError: serverul viu, dar nu răspunde -
   sanatate-colector.mjs nu-l numără „oprit”) se numără, cu status 0 și motivul „fără răspuns la timp”; (G1) pasScrieri nu aruncă pe o stare
   stricată: tura sănătății o cheamă DUPĂ pas5xx și pasTure, care își marchează căderile „anunțat”, deci o aruncare le-ar fi pierdut mesajele */
export const PRAG_SCRIERE_MAX_MS = 72 * 3600000;
export const SCRIERI_CU_ALERTA_PROPRIE = new Set(["clasament"]);
/* „istoric-bot·perechiEst” ⇒ „perechiEst” (numele din mesaje); celelalte rute își păstrează numele („t212·idei”) */
const actiuneScriere = (cale) => cheieRuta(cale).replace(/^istoric-bot·/, "");
/* intervalul median dintre reușitele ținute minte; 0 = necunoscut (mai puțin de două) */
function ritmScriere(ok) {
  const t = (Array.isArray(ok) ? ok : []).filter((x) => Number(x) > 0).sort((a, b) => a - b), d = [];
  for (let i = 1; i < t.length; i++) d.push(t[i] - t[i - 1]);
  return d.length ? d.sort((a, b) => a - b)[Math.floor((d.length - 1) / 2)] : 0;
}
/* o notare nu aruncă niciodată: o pană a contabilității nu are voie să strice scrierea pe care o notează */
export function noteazaScriere(st, cale, ok, acum, e) {
  try {
    const status = ok ? 0 : Number(e && e.status) || 0, expirat = !ok && !status && !!e && /^(TimeoutError|AbortError)$/.test(String(e.name || ""));
    if (!ok && ((!status && !expirat) || (e && e.local) || eCadereAuth(e))) return st;
    const k = actiuneScriere(cale); if (SCRIERI_CU_ALERTA_PROPRIE.has(k)) return st;
    if (!eObiect(st.scrieri)) st.scrieri = {};
    const s = st.scrieri, w = eObiect(s[k]) ? s[k] : (s[k] = { ruta: cheieRuta(cale), ok: [], de: null, n: 0, anuntat: false });
    w.ultim = acum;
    if (ok) {
      if (w.anuntat) w.revenita = { la: acum, de: w.de };
      w.ok = (Array.isArray(w.ok) ? w.ok : []).concat(acum).slice(-OK_TINUTE); w.de = null; w.n = 0; w.anuntat = false; w.status = null; w.motiv = null;
    } else {
      if (!w.de) w.de = acum;
      w.n = (Number(w.n) || 0) + 1; w.status = status; w.motiv = expirat ? "fără răspuns la timp" : String((e && e.message) || "HTTP " + status).slice(0, 160);
    }
  } catch {}
  return st;
}
/* ⇒ { cazute: [{ actiune, de, n, status, motiv, ore }] (de anunțat acum, o dată pe episod), revenite: [{ actiune, ore }] }
   opt.citireRea (revizia scepticului, E): citirea boților pică acum (colector.mjs, meta().citireRea - alerta ei vine la 10 min, repetată la 3 h) */
export function pasScrieri(st, acum, opt) {
  const out = { cazute: [], revenite: [] };
  try {
    if (!eObiect(st) || !eObiect(st.scrieri)) return out;   /* o stare stricată o reface notarea următoare (noteazaScriere) */
    const s = st.scrieri, gata = [];
    for (const [k, w] of Object.entries(s)) {
      if (!eObiect(w)) { delete s[k]; continue; }
      if (w.revenita) { out.revenite.push({ actiune: k, ore: Math.round((w.revenita.la - (w.revenita.de || w.revenita.la)) / 3600000) }); delete w.revenita; }
      /* o pană, o voce: un server agățat (citirea și scrierile expiră) are deja vocea citirii; scrierile EXPIRATE tac fără să fie marcate și vorbesc
         după, dacă citirea revine și ele tot nu trec. Un refuz (status ≠ 0) e altă pană și vorbește oricum. Proba v100.404 P39 */
      if (w.de && !w.status && opt && opt.citireRea) continue;
      if (w.de && !w.anuntat && w.n >= MIN_SCRIERI && acum - w.de >= Math.min(PRAG_SCRIERE_MAX_MS, Math.max(PRAG_SCRIERE_MS, 3 * ritmScriere(w.ok)))) {
        const r = w.status >= 500 && st.rute && st.rute[w.ruta];
        if (!(r && r.anuntat)) gata.push([k, w]);
      }
      /* acțiunile nescrise de o lună ies din stare (starea nu crește fără plafon) */
      if (!w.de && acum - (Number(w.ultim) || 0) > 30 * 86400000) delete s[k];
    }
    if (gata.length && !(acum - (Number(st.scrieriMesajLa) || 0) < PAUZA_SCRIERI_MS)) {
      st.scrieriMesajLa = acum;
      for (const [k, w] of gata) { w.anuntat = true; out.cazute.push({ actiune: k, de: w.de, n: w.n, status: w.status, motiv: w.motiv, ore: Math.round((acum - w.de) / 3600000) }); }
    }
  } catch {}
  return out;
}

// cauza reală a unei erori de rețea: undici dă „fetch failed”, cu motivul în `cause` (UND_ERR_SOCKET, ECONNRESET, ECONNREFUSED, …)
export function motivEroare(e) {
  const m = String((e && e.message) || e || "eroare"), c = e && e.cause;
  if (!c) return m;
  const prima = c && Array.isArray(c.errors) && c.errors.length ? c.errors[0] : c;
  const cod = (prima && prima.code) || (c && c.code) || (prima && prima.name !== "Error" && prima.name) || "", text = prima && prima.message ? String(prima.message) : "";
  const det = [cod, text && text !== cod ? text : ""].filter(Boolean).join(": ");
  return det ? m + " (" + det.slice(0, 120) + ")" : m;
}
