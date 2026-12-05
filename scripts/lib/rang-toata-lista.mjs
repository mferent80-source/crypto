/* v100.405 (I-995, 05.12.2026, el: „5 fa”): registrul „toată lista” al listei „Pe ce aș porni” (regula 2), lângă porn2 - care NU se atinge.
   Regulile, scrise înainte de orice zi judecată: docs/cercetare/2026-12-05-toata-lista.md (§ 3). Pe scurt: fiecare notare a unei zile care are
   fișierul coșului (data/toata-lista/<zi>.json, scris o dată de tura de sugestii) se judecă prin RANGUL monedei printre celelalte monede ale
   coșului (top 100 de perpetue după volum, fără acțiuni / stabile / metale), pe 7 zile, în direcția botului, după cost (doar pe monedă); pe zi
   media rangurilor − 0,5; registrul real de 26 de ferestre (verdict-ferestre.mjs, cheia „pornTot”). Barele: doar data/pionex-1h.
   Modul pur: barele, ora cererilor și ceasul vin din afară. Probat în scripts/proba-v100405.mjs. */
import { registruFerestre, preaDevreme } from "./verdict-ferestre.mjs";

const ZI = 86400000, ORA = 3600000;
export const PORN_TOT = Object.freeze({ cheie: "pornTot", zile: 7, cost: 0.001, termenMs: 72 * ORA, nMin: 50, top: 100, cereriMax: 150, toleranta: 2 * ORA });
const SYM = /^[A-Z0-9]{1,20}_USDT_PERP$/, ZIRE = /^\d{4}-\d{2}-\d{2}$/;
function cate(n, sg, pl) { if (typeof TextRo !== "undefined" && TextRo.cate) return TextRo.cate(n, sg, pl); const k = Math.round(Number(n)), r = Math.abs(k) % 100; return !isFinite(k) ? "— " + pl : k === 1 ? "1 " + sg : k + (r >= 20 || (r === 0 && Math.abs(k) >= 100) ? " de " : " ") + pl; }

/* prima bară de la / după t, cel mult 2 h după, cu închidere > 0 (aceeași regulă ca urmarireFixa din porn2) */
export function laOra(b, t) { for (let i = 0; i < b.length; i++) if (b[i] && b[i].t >= t) return b[i].c > 0 && b[i].t - t <= PORN_TOT.toleranta ? b[i] : null; return null; }
/* ultima închidere dinainte de t (pentru o pereche delistată, după termen) */
function ultimaInainte(b, t) { let x = null; for (const y of b) if (y && y.t < t && y.c > 0) x = y; return x; }

/** Rangul lui r printre rCos (CELELALTE monede ale coșului): (#{s·r_j < s·r − cost} + ½·#{egale}) / n; sub nMin ⇒ null. */
export function rangInCos(r, rCos, semn, cost, nMin) {
  const l = Array.isArray(rCos) ? rCos.filter(Number.isFinite) : [], min = nMin == null ? PORN_TOT.nMin : nMin;
  if (!Number.isFinite(r) || l.length < min) return null;
  const s = semn === -1 ? -1 : 1, v = s * r - (Number(cost) || 0); let sub = 0, eg = 0;
  for (const x of l) { const w = s * x; if (w < v) sub++; else if (w === v) eg++; }
  return (sub + eg / 2) / l.length;
}

/** Coșul zilei din tickerele Pionex PERP: top 100 după volum, fără acțiuni (formă, bază, „de verificat”; rezerva când lista simbolurilor lipsește),
 *  fără stabile și metale (EXCLUSE). Doar spune: nu învață nimic în GridCalcul. Ce s-a scos se întoarce (doar numele din tickere). */
export function cosZilei(tickers, simboluri, o) {
  const G = o && o.G, GC = o && o.GC, EX = (o && o.EXCLUSE) || new Set(), tk = (Array.isArray(tickers) ? tickers : []).filter((x) => x && SYM.test(String(x.symbol || "")));
  const baza = (x) => String(x.symbol).replace(/_USDT_PERP$/, ""), inTk = new Set(tk.map(baza)), are = Array.isArray(simboluri);
  const doar = (l) => [...new Set((Array.isArray(l) ? l : []).map((n) => String(n || "").toUpperCase()))].filter((n) => inTk.has(n)).sort();
  const exclusi = {
    forma: are && G && G.nuCryptoDupaForma ? doar(G.nuCryptoDupaForma(simboluri)) : [],
    baza: are && GC && GC.nuCryptoDupaBaza ? doar(GC.nuCryptoDupaBaza(simboluri)) : [],
    deVerificat: are && GC && GC.deVerificat ? doar(GC.deVerificat(simboluri)) : [],
    rezerva: !are && GC && GC.nuCryptoRezerva ? doar(GC.nuCryptoRezerva()) : [],
    stabile: [...inTk].filter((b) => EX.has(b + "USDT")).sort(),
  };
  const afara = new Set([].concat(exclusi.forma, exclusi.baza, exclusi.deVerificat, exclusi.rezerva, exclusi.stabile));
  const ramase = tk.filter((x) => !afara.has(baza(x)));
  const top = GC && GC.topDupaVolum ? GC.topDupaVolum(ramase, PORN_TOT.top) : [];
  return { simboluri: top.map((x) => x.simbol), exclusi, sursa: are ? "pionex" : "rezerva" };
}

function valid(f) { return f && typeof f === "object" && ZIRE.test(String(f.zi)) && Number.isFinite(Date.parse(f.zi + "T06:00:00Z")) && Array.isArray(f.simboluri) && Array.isArray(f.notari) ? f : null; }
const notariDe = (f) => f.notari.filter((x) => x && typeof x === "object" && SYM.test(String(x.simbol || "")));

/** O zi: { zi, t, gata, e, judecate, faraBare, delistate, nCos, motiv: null | "asteapta" | "tarziu" | "subtire" | "goala", ranguri }.
 *  o = { bare(sym) ⇒ [{t,c}] crescător, cerut(sym) ⇒ ora ultimei cereri reușite a turei (ms) sau 0, acum }. Fișier urât ⇒ null. */
export function judecaZi(fis, o) {
  const f = valid(fis); if (!f || !o) return null;
  const t0 = Date.parse(f.zi + "T06:00:00Z"), t1 = t0 + PORN_TOT.zile * ZI, acum = Number(o.acum) || 0;
  const z = { zi: f.zi, t: t0, gata: true, e: null, judecate: 0, faraBare: 0, delistate: 0, nCos: 0, motiv: null, ranguri: [] };
  if (!(Number(f.la) < t0 + ORA)) return Object.assign(z, { motiv: "tarziu" });   /* coșul luat după închiderea barei de intrare (sau fără oră) */
  if (acum < t1 + ORA) return Object.assign(z, { gata: false, motiv: "asteapta" });
  const cerutDupa = (s) => Number(o.cerut ? o.cerut(s) : 0) >= t1 + ORA, dupaTermen = acum >= t1 + ORA + PORN_TOT.termenMs;
  const pret = new Map(); let asteapta = false;
  /* r pentru o monedă: { r } | { lipsa: "intrare" } | null (încă se așteaptă) */
  const masoara = (s) => {
    if (pret.has(s)) return pret.get(s);
    const b = (o.bare ? o.bare(s) : null) || [], a = laOra(b, t0), x = laOra(b, t1); let v;
    if (a && x) v = { r: x.c / a.c - 1 };
    else if (!cerutDupa(s)) v = null;
    else if (!a) v = { lipsa: "intrare" };
    else if (dupaTermen) { const u = ultimaInainte(b, t1); v = u ? { r: u.c / a.c - 1, delistata: true } : { lipsa: "intrare" }; }
    else v = null;
    pret.set(s, v); if (v === null) asteapta = true; return v;
  };
  const cos = [...new Set(f.simboluri.filter((s) => SYM.test(String(s))))], notari = notariDe(f);
  for (const s of cos) masoara(s);
  for (const x of notari) masoara(x.simbol);
  if (asteapta) return Object.assign(z, { gata: false, motiv: "asteapta" });
  const cuPret = cos.filter((s) => pret.get(s) && Number.isFinite(pret.get(s).r)); z.nCos = cuPret.length;
  const delistate = new Set();
  for (const s of cos.concat(notari.map((x) => x.simbol))) if (pret.get(s) && pret.get(s).delistata) delistate.add(s);
  z.delistate = delistate.size;
  let subtire = false;
  for (const x of notari) {
    const p = pret.get(x.simbol); if (!p || !Number.isFinite(p.r)) { z.faraBare++; continue; }
    const rg = rangInCos(p.r, cuPret.filter((s) => s !== x.simbol).map((s) => pret.get(s).r), x.dir === "short" ? -1 : 1, PORN_TOT.cost);
    if (rg === null) { subtire = true; continue; }
    z.ranguri.push({ simbol: x.simbol, dir: x.dir || null, rang: rg });
  }
  if (subtire) return Object.assign(z, { motiv: "subtire", ranguri: [] });
  if (!z.ranguri.length) return Object.assign(z, { motiv: "goala" });
  z.judecate = z.ranguri.length; z.e = z.ranguri.reduce((q, x) => q + x.rang, 0) / z.judecate - 0.5;
  return z;
}

/* revizia 05.12: o zi judecată o dată se îngheață (barele de 1 h stau pe disc ~20 de zile, apoi ar ieși „fără bare”); o înghețare bună = a aceleiași zile și gata */
const inghetata = (o, zi) => { const z = o && o.judecate && o.judecate[zi]; return z && typeof z === "object" && z.zi === zi && z.gata === true ? z : null; };

/** Monedele de cerut acum (notările întâi, fără dubluri): zilele ajunse la t1 + 1 h, monede fără bară de intrare sau de ieșire, necerute după t1 + 1 h. */
export function deCerut(fisiere, o) {
  const out = [], vazut = new Set(), acum = Number(o && o.acum) || 0;
  for (const fis of Array.isArray(fisiere) ? fisiere : []) {
    const f = valid(fis); if (!f || inghetata(o, f.zi)) continue;
    const t0 = Date.parse(f.zi + "T06:00:00Z"), t1 = t0 + PORN_TOT.zile * ZI;
    if (!(Number(f.la) < t0 + ORA) || acum < t1 + ORA) continue;
    for (const s of notariDe(f).map((x) => x.simbol).concat(f.simboluri.filter((x) => SYM.test(String(x))))) {
      if (vazut.has(s)) continue;
      const b = (o.bare ? o.bare(s) : null) || [];
      if (laOra(b, t0) && laOra(b, t1)) continue;
      if (Number(o.cerut ? o.cerut(s) : 0) >= t1 + ORA) continue;
      vazut.add(s); out.push(s);
    }
  }
  return out;
}

/** (revizia 05.12) Intrările lipsă, cât perechea e încă listată: zilele cu t0 + 1 h ≤ acum < t1 + 1 h, monede fără bara de intrare (notările întâi).
 *  Se cer FĂRĂ să se noteze ora (nu sunt „cerute după t1”); o pereche delistată în cele 7 zile ia apoi ultima închidere, ca la § 3.6. */
export function deCerutIntrare(fisiere, o) {
  const out = [], vazut = new Set(), acum = Number(o && o.acum) || 0;
  for (const fis of Array.isArray(fisiere) ? fisiere : []) {
    const f = valid(fis); if (!f || inghetata(o, f.zi)) continue;
    const t0 = Date.parse(f.zi + "T06:00:00Z"), t1 = t0 + PORN_TOT.zile * ZI;
    if (!(Number(f.la) < t0 + ORA) || acum < t0 + ORA || acum >= t1 + ORA) continue;
    for (const s of notariDe(f).map((x) => x.simbol).concat(f.simboluri.filter((x) => SYM.test(String(x))))) {
      if (vazut.has(s)) continue;
      if (laOra((o.bare ? o.bare(s) : null) || [], t0)) continue;
      vazut.add(s); out.push(s);
    }
  }
  return out;
}

const r2 = (v) => (Number.isFinite(v) ? v.toFixed(2).replace(".", ",") : "—");
const dataRo = (zi) => zi.slice(8, 10) + "." + zi.slice(5, 7) + "." + zi.slice(0, 4);
/** Urmărirea „toată lista”: fiecare fișier de coș judecat, registrul real (cheia pornTot, 7 zile). o = { bare, cerut, acum, registru, laRegistru, judecate (zi ⇒ ziua înghețată), laJudecata(zi, z) }. */
export function urmarireRang(fisiere, o) {
  o = o || {}; const zile = [], peZile = []; let judecate = 0, faraBare = 0, delistate = 0, cosTarziu = 0, cosSubtire = 0, goale = 0, inAsteptare = 0, prima = null;
  const l = (Array.isArray(fisiere) ? fisiere : []).map(valid).filter(Boolean).sort((a, b) => (a.zi < b.zi ? -1 : a.zi > b.zi ? 1 : 0));
  const vazute = new Set();
  for (const f of l) {
    if (vazute.has(f.zi)) continue; vazute.add(f.zi); if (!prima) prima = f.zi;
    const zI = inghetata(o, f.zi), z = zI || judecaZi(f, o); if (!z) continue;
    if (!zI && z.gata && typeof o.laJudecata === "function") o.laJudecata(f.zi, z);   /* revizia 05.12: ziua gata se îngheață o dată */
    if (!z.gata) { inAsteptare++; zile.push({ t: z.t, gata: false }); continue; }
    faraBare += z.faraBare; delistate += z.delistate;
    if (z.motiv === "tarziu") { cosTarziu++; continue; }
    if (z.motiv === "subtire") { cosSubtire++; continue; }
    if (z.motiv === "goala" || z.e === null) { goale++; continue; }
    judecate += z.judecate; zile.push({ t: z.t, e: z.e }); peZile.push({ zi: z.zi, n: z.judecate, rang: Math.round((z.e + 0.5) * 1e4) / 1e4 });
  }
  const R = registruFerestre(o.registru || null, zile, PORN_TOT.zile * ZI);
  if (typeof o.laRegistru === "function") o.laRegistru(R.reg);
  const rm = peZile.length ? peZile.reduce((q, x) => q + x.rang, 0) / peZile.length : null;
  const bucati = [cate(peZile.length, "zi judecată", "zile judecate"), cate(judecate, "notare", "notări")];
  if (rm !== null) bucati.push("rangul mediu " + r2(rm) + " (0,50 = ca o monedă oarecare din top 100)");
  if (faraBare) bucati.push(cate(faraBare, "notare fără bare", "notări fără bare"));
  if (delistate) bucati.push(cate(delistate, "monedă delistată (ultima închidere)", "monede delistate (ultima închidere)"));
  if (cosTarziu) bucati.push(cate(cosTarziu, "zi cu coșul luat târziu", "zile cu coșul luat târziu"));
  if (cosSubtire) bucati.push(cate(cosSubtire, "zi cu coșul sub 50", "zile cu coșul sub 50"));
  if (goale) bucati.push(cate(goale, "zi fără nicio notare judecabilă", "zile fără nicio notare judecabilă"));
  let text = "Toată lista" + (prima ? " (din " + dataRo(prima) + ")" : "") + ": " + bucati.join(" · ");
  if (!R.reg.verdict) text += " · " + preaDevreme(R.vf.ferestre, cate);
  return { vf: R.vf, n: judecate, zile: peZile.length, judecate, faraBare, delistate, cosTarziu, cosSubtire, goale, inAsteptare, prima, peZile: peZile.slice(-60), text };
}
