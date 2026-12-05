/* Radar v100.407 / colector v101.223 (05.12.2026, el: „fa idei”): moneda boților de SEMNAL (Pionex „smart_copy”) după ce s-au închis.
   Arhiva boților închiși (action=botiInchisi) îi dă cu base „-” (Pionex nu le dă moneda; buOrderData are doar sumele, signalName, reasonBy) ⇒
   simboluriProfil îi sărea și monedele lor ieșeau din tura profilului. Cât rulează, moneda e știută (portofoliul, normalizeazaSemnal) ⇒ colectorul
   ține pe disc o hartă id → monedă (data/semnal-monede.json) și o folosește pentru boții închiși fără bază. Funcții pure (fără disc, fără ceas),
   în afară de citesteFisier / scrieFisier, care primesc fs-ul. */

export const PLAFON = 500;
const MONEDA = /^[A-Z0-9]{1,24}$/;

/* „btc.perp” ⇒ „BTC”; „-”, gol, „X/Y” ⇒ null */
export function monedaCurata(v) {
  if (typeof v !== "string") return null;
  const m = v.trim().toUpperCase().replace(/\.PERP$/, "");
  return MONEDA.test(m) ? m : null;
}

const idBot = (b) => String(b && (b.id || b.strategyId || b.buOrderId) || "");
const eSemnal = (b) => !!b && (b.tip === "semnal" || b.buOrderType === "smart_copy" || !!(b.brut && b.brut.buOrderType === "smart_copy"));
/* moneda unui bot de semnal pornit: baza normalizată („BTC.PERP”), altfel portofoliul brut, altfel base */
function monedaSemnalPornit(b) {
  const d = b.buOrderData || (b.brut && b.brut.buOrderData) || {}, p = Array.isArray(d.portfolio) && d.portfolio[0] && typeof d.portfolio[0] === "object" ? d.portfolio[0] : {};
  return monedaCurata(b.baza) || monedaCurata(p.tradeBase) || monedaCurata(b.base);
}

/* boti = lista boților porniți. Întoarce { harta (nouă; cea primită rămâne neatinsă), noi }. Doar boții de semnal, doar monedă validă;
   peste PLAFON ies cele mai vechi perechi (ordinea = ordinea în care au fost văzute). */
export function actualizeazaHarta(harta, boti, acum) {
  const h = new Map(harta instanceof Map ? harta : []);
  let noi = 0;
  for (const b of Array.isArray(boti) ? boti : []) {
    if (!eSemnal(b)) continue;
    const id = idBot(b), m = id ? monedaSemnalPornit(b) : null;
    if (!id || !m || h.get(id) === m) continue;
    h.delete(id); h.set(id, m); noi++;
  }
  while (h.size > PLAFON) h.delete(h.keys().next().value);
  return { harta: h, noi };
}

/* moneda unui bot ÎNCHIS (brut Pionex): baza lui când e validă (gridul, neschimbat), altfel portofoliul, altfel harta după id; altfel null (sărit) */
export function monedaBotInchis(x, harta) {
  if (!x) return null;
  const din = monedaCurata(x.base);
  if (din) return din;
  const d = x.buOrderData || {}, p = Array.isArray(d.portfolio) && d.portfolio[0] && typeof d.portfolio[0] === "object" ? d.portfolio[0] : {};
  const port = monedaCurata(p.tradeBase);
  if (port) return port;
  const id = String(x.strategyId || x.buOrderId || x.id || "");
  return id && harta instanceof Map ? monedaCurata(harta.get(id)) : null;
}

/* textul fișierului ⇒ Map id → monedă; stricat / lipsă / altă formă ⇒ hartă goală, fără excepție */
export function citesteHarta(text) {
  const h = new Map();
  let o = null;
  try { o = JSON.parse(String(text)); } catch { return h; }
  if (!o || typeof o !== "object" || !Array.isArray(o.perechi)) return h;
  for (const p of o.perechi) {
    if (!p || typeof p !== "object") continue;
    const id = typeof p.id === "string" || typeof p.id === "number" ? String(p.id) : "", m = monedaCurata(p.m);
    if (id && m) { h.delete(id); h.set(id, m); }
  }
  while (h.size > PLAFON) h.delete(h.keys().next().value);
  return h;
}

export function pentruDisc(harta, acum) {
  return { v: 1, la: acum, perechi: [...(harta instanceof Map ? harta : [])].map(([id, m]) => ({ id, m })) };
}

export function citesteFisier(fs, fis) {
  let t = null;
  try { t = fs.readFileSync(fis, "utf8"); } catch { return new Map(); }
  return citesteHarta(t);
}

/* scrierea atomică (tmp + fsync + rename), ca scrieAtomic din colector - pentru unealta din jurnal */
export function scrieFisier(fs, fis, harta, acum) {
  const tmp = fis + ".tmp", fd = fs.openSync(tmp, "w");
  try { fs.writeSync(fd, JSON.stringify(pentruDisc(harta, acum))); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, fis);
}

/* liniile „semnal: urmăresc <id> <MONEDA> semnal …” ale jurnalului colectorului (textBanda: „BTC semnal 1× · …”; „—” = fără monedă ⇒ afară).
   la = ora liniei în ms, din prefixul ISO pe care îl pune jurnal() din colector; linie fără oră ⇒ null */
const ORA_LINIE = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)\s/;
export function perechiDinJurnal(text) {
  const out = [];
  for (const l of String(text || "").split(/\r?\n/)) {
    const r = /semnal: urm(?:ă|a)resc\s+(\S+)\s+(\S+)\s+semnal\b/.exec(l);
    if (!r) continue;
    const m = monedaCurata(r[2]);
    if (!m) continue;
    const o = ORA_LINIE.exec(l), la = o ? Date.parse(o[1]) : NaN;
    out.push({ id: r[1], m, la: Number.isFinite(la) ? la : null });
  }
  return out;
}

/* revizia v100.407: perechile de la cea mai veche la cea mai nouă după ora liniei, oricum au venit jurnalele (argumentele uneltei); aceeași oră ⇒
   ordinea primită; fără oră ⇒ întâi (cele mai vechi, prime la plafon). Listă nouă, cea primită rămâne neatinsă. */
export function ordoneazaDupaOra(perechi) {
  const cheie = (p) => (p && typeof p.la === "number" && Number.isFinite(p.la) ? p.la : -Infinity);
  return (Array.isArray(perechi) ? perechi : []).map((p, i) => [p, i]).sort((a, b) => (cheie(a[0]) - cheie(b[0])) || (a[1] - b[1])).map((x) => x[0]);
}

/* perechile din jurnal adăugate la hartă FĂRĂ să suprascrie ce e deja știut (harta vie bate jurnalul vechi). Perechile din jurnal sunt mai vechi
   decât cele vii ⇒ stau ÎNAINTEA lor, ca plafonul să taie întâi din ele. Revizia v100.407: „noi” = perechile din jurnal RĂMASE după plafon. */
export function imbinaFaraSuprascriere(harta, perechi) {
  const vechi = harta instanceof Map ? harta : new Map(), dinJurnal = new Map();
  for (const p of Array.isArray(perechi) ? perechi : []) {
    const id = p && p.id ? String(p.id) : "", m = p ? monedaCurata(p.m) : null;
    if (!id || !m || vechi.has(id)) continue;
    dinJurnal.delete(id); dinJurnal.set(id, m);
  }
  const h = new Map([...dinJurnal, ...vechi]);
  while (h.size > PLAFON) h.delete(h.keys().next().value);
  let noi = 0;
  for (const id of dinJurnal.keys()) if (h.has(id)) noi++;
  return { harta: h, noi };
}
