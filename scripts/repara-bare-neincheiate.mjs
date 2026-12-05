/* Repararea O SINGURĂ DATĂ a barelor de 1 h salvate neîncheiate (Radar v100.407, R3; el, 05.12.2026: „fa idei”).
   O tură scria uneori ultima bară a orei înainte să se încheie (close de la jumătatea orei, volum mai mic); bara rămânea așa în data/istoric-1h
   și/sau data/retea/ore. Scriptul:
     (a) DETECTEAZĂ pe fiecare simbol barele suspecte: close[i] ≠ open[i+1] în seria unită (istoric-1h + ore, abatere relativă > 1e-9) SAU altfel
         decât data/pionex-1h la aceeași oră (pionex-1h = adevărul, dar doar barele cu time + 1 h ≤ momentul fișierului: min(„la”, mtime));
         o bară identică cu pionex-1h nu e suspectă chiar dacă urmează o ruptură (atunci vina e a barei următoare);
         SAU (revizia 05.12) e ULTIMA bară a fișierului ei (ore sau istoric-1h, fiecare separat) și mtime(fișier) < time + 1 h + MARJA_CEAS
         (scripts/lib/bare-incheiate.mjs): „scrisă în curs” - bara de la capăt n-are o următoare care s-o contrazică; adevărul tot din pionex-1h
         dacă e închisă acolo, altfel de cerut la Pionex cu endTime. Planul și rezumatul numără barele SEPARAT pe motivul principal
         (ruptură / diferă de pionex-1h / scrisă în curs);
     (b) ÎNLOCUIEȘTE din pionex-1h (aceeași oră, volumul sursei ≥ cel de pe disc în fiecare fișier, altfel bara rămâne neatinsă și listată);
         ce pionex-1h nu are rămâne „de cerut la Pionex cu endTime” - cu --pionex le cere prin /api/market?type=pionex_klines&…&endTime=<ms>
         (serverul local, parola APP_API_TOKEN din .dev.vars, NETIPĂRITĂ), cu 1,6 s între cereri, oprire la primul 401 / 403;
     (c) SCRIE în AMBELE fișiere (ore și istoric-1h) unde bara există, atomic (fișier temporar + rename), DOAR cu --scrie; fără --scrie tipărește
         planul (simbol, ora ISO, fișier, vechi → nou, sursa); un fișier rescris a cărui ultimă bară „scrisă în curs” rămâne neînlocuită își
         păstrează mtime-ul vechi (altfel rularea următoare, cu --pionex, n-ar mai vedea-o);
     (d) cere --dir <folderul data> și --backup <fișier .tar> (făcut ÎNAINTE de operator, cu Python tarfile; aici doar se verifică existența și
         că are istoric-1h/ și retea/ore/); refuză dacă <dir>/colector.pid e viu (procesul există sau bătaia e mai nouă de 10 minute) - la pornire
         și DIN NOU chiar înainte de scriere (cererile la Pionex pot dura minute); un fișier al cărui mtime sau dimensiune s-a schimbat de la
         citire NU se rescrie (listat „schimbat între timp - rulează din nou”);
         PE VPS colectorul se oprește cu semnalul data\colector-iesi.semnal (iese curat la capătul turei și își șterge colector.pid), iar sarcina
         „Crypto Radar pornire” trebuie DEZACTIVATĂ cât rulează scriptul (altfel îl repornește) și reactivată după;
     (e) la final: „reparate N · nereparate M (lista)” + aceleași pe motive.
   Folderul orelor: <dir>/retea/ore, iar dacă nu există, <dir>/ore (așezarea copiilor de lucru).
   Valorile din plan sunt tipărite exact cum stau în fișiere (ecoul datelor, nu rezultate calculate).
     node scripts/repara-bare-neincheiate.mjs --dir <data> --backup <fișier.tar> [--pionex] [--url http://127.0.0.1:8788] [--vars .dev.vars] [--scrie]
   Proba: scripts/proba-v100407-repara.mjs */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MARJA_CEAS } from "./lib/bare-incheiate.mjs";

const H = 3600000;
const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const TOLERANTA = 1e-9;
const CAMPURI = ["open", "high", "low", "close", "volume"];
const PID_PROASPAT_MS = 10 * 60000;
const NUME_SIMBOL = /^[A-Z0-9_]+\.json$/;

/* abatere relativă > 1e-9; ce nu e număr se compară ca text */
export function diferit(a, b) {
  const x = Number(a), y = Number(b);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return String(a) !== String(b);
  const m = Math.max(Math.abs(x), Math.abs(y));
  return m > 0 && Math.abs(x - y) / m > TOLERANTA;
}
const laFel = (a, b) => !CAMPURI.some((c) => diferit(a[c], b[c]));
export const oraIso = (t) => new Date(t).toISOString().slice(0, 16) + "Z";
const arata = (r) => `o ${r.open} h ${r.high} l ${r.low} c ${r.close} v ${r.volume}`;

/* motivele, în ordinea în care se numără (motivul principal al unei bare = primul ei); numele din rezumat */
export const MOTIVE = ["continuitate", "pionex-1h", "scrisă în curs"];
const NUME_MOTIV = { continuitate: "ruptură", "pionex-1h": "diferă de pionex-1h", "scrisă în curs": "scrisă în curs" };

/* ora ultimei bare dintr-un fișier (-Infinity dacă nu are); fișierul scris înainte ca ea să se încheie: mtime < time + 1 h + MARJA_CEAS */
const ultimaBara = (a) => { let u = -Infinity; for (const r of Array.isArray(a) ? a : []) { const t = Number(r && r.time); if (Number.isFinite(t) && t > u) u = t; } return u; };
const scrisaInCurs = (ultima, mtime) => { const mt = Number(mtime); return Number.isFinite(ultima) && Number.isFinite(mt) && mt > 0 && mt < ultima + H + MARJA_CEAS; };

/* barele suspecte ale unui simbol: [{ time, fisiere: ["ore", "istoric-1h"], motive: ["continuitate", "pionex-1h", "scrisă în curs"], adevar: bara pionex-1h | null }].
   mtime = { ore: ms, "istoric-1h": ms } (momentul scrierii fișierului): ULTIMA bară a unui fișier cu mtime < time + 1 h + MARJA_CEAS a fost
   scrisă înainte să se încheie (nicio bară după ea care s-o contrazică, de aceea criteriile vechi n-o vedeau); fără mtime nu e judecată. */
export function detecteazaSimbol({ ore, istoric, pionex, pionexPana, mtime }) {
  const serii = [["ore", ore || []], ["istoric-1h", istoric || []]];
  const harti = new Map(serii.map(([k, a]) => [k, new Map(a.map((r) => [Number(r.time), r]))]));
  const adevar = new Map();
  /* revizia 05.12 seara: și pionex-1h cu marja C8 (scriitorul lui socotește bara închisă din prima secundă a orei următoare, fără marjă) */
  for (const b of pionex || []) { const t = Number(b.time); if (Number.isFinite(t) && t + H + MARJA_CEAS <= pionexPana) adevar.set(t, b); }
  const gasite = new Map();
  for (const [k, a] of serii) {
    const alta = k === "ore" ? "istoric-1h" : "ore", ultima = ultimaBara(a), inCurs = scrisaInCurs(ultima, mtime && mtime[k]);
    for (const r of a) {
      const t = Number(r.time), p = adevar.get(t), motive = [];
      const urm = harti.get(k).get(t + H) || harti.get(alta).get(t + H);
      if (urm && diferit(r.close, urm.open)) motive.push("continuitate");
      if (p) { if (laFel(r, p)) continue; motive.push("pionex-1h"); }
      if (inCurs && t === ultima) motive.push("scrisă în curs");
      if (!motive.length) continue;
      const g = gasite.get(t) || { time: t, fisiere: [], motive: [], adevar: p || null };
      g.fisiere.push(k); for (const m of motive) if (!g.motive.includes(m)) g.motive.push(m);
      gasite.set(t, g);
    }
  }
  for (const g of gasite.values()) g.motive.sort((a, b) => MOTIVE.indexOf(a) - MOTIVE.indexOf(b));
  return [...gasite.values()].sort((a, b) => a.time - b.time);
}
/* numărătoarea pe motivul principal: „ruptură a · diferă de pionex-1h b · scrisă în curs c” */
const peMotive = (lista) => MOTIVE.map((m) => NUME_MOTIV[m] + " " + lista.filter((x) => x.motiv === m).length).join(" · ");

/* numele din .tar (ustar / pax / GNU longname), citite antet cu antet, fără să încarce fișierul; se oprește când le-a găsit pe toate */
export function verificaBackup(fis, cerute) {
  const caut = cerute.map((c) => c.replace(/\/+$/, "") + "/"), gasit = new Set();
  let fd;
  try { fd = fs.openSync(fis, "r"); } catch (e) { return { ok: false, lipsa: caut, motiv: "backup-ul nu se poate deschide (" + e.code + ")" }; }
  try {
    const marime = fs.fstatSync(fd).size, h = Buffer.alloc(512);
    fs.readSync(fd, h, 0, 2, 0);
    if (h[0] === 0x1f && h[1] === 0x8b) return { ok: false, lipsa: caut, motiv: "backup-ul e comprimat (gzip) - dă un .tar necomprimat" };
    let poz = 0, numeUrmator = null;
    while (poz + 512 <= marime && gasit.size < caut.length) {
      fs.readSync(fd, h, 0, 512, poz);
      if (h.every((b) => b === 0)) break;
      const tip = String.fromCharCode(h[156] || 48);
      let lung = 0;
      if (h[124] & 0x80) { for (let i = 125; i < 136; i++) lung = lung * 256 + h[i]; } else lung = parseInt(h.toString("latin1", 124, 136).replace(/[\0 ]/g, "") || "0", 8) || 0;
      const date = () => { const b = Buffer.alloc(lung); fs.readSync(fd, b, 0, lung, poz + 512); return b; };
      let nume = h.toString("utf8", 0, 100).replace(/\0.*$/s, "");
      if (h.toString("latin1", 257, 262) === "ustar") { const pre = h.toString("utf8", 345, 500).replace(/\0.*$/s, ""); if (pre) nume = pre + "/" + nume; }
      if (tip === "x" && lung < 1 << 20) { const m = date().toString("utf8").match(/\d+ path=([^\n]*)\n/); if (m) numeUrmator = m[1]; }
      else if (tip === "L" && lung < 1 << 20) numeUrmator = date().toString("utf8").replace(/\0.*$/s, "");
      else if (tip !== "g") {
        const n = "/" + (numeUrmator || nume).replace(/\\/g, "/").replace(/^\.?\/+/, "") + (tip === "5" ? "/" : "");
        numeUrmator = null;
        for (const c of caut) if (n.includes("/" + c)) gasit.add(c);
      }
      poz += 512 + Math.ceil(lung / 512) * 512;
    }
  } finally { fs.closeSync(fd); }
  const lipsa = caut.filter((c) => !gasit.has(c));
  return { ok: !lipsa.length, lipsa, motiv: lipsa.length ? "backup-ul nu conține " + lipsa.join(", ") : "" };
}

/* colector.pid = „<pid> <ms ultima bătaie>”; viu = procesul există (și EPERM = există, în altă sesiune) SAU bătaia e mai nouă de 10 minute */
export function colectorViu(dir, acum = Date.now()) {
  let txt; try { txt = fs.readFileSync(path.join(dir, "colector.pid"), "utf8"); } catch { return null; }
  const [pid, la] = String(txt).trim().split(/\s+/).map(Number);
  let exista = false;
  if (pid > 0) { try { process.kill(pid, 0); exista = true; } catch (e) { exista = !!(e && e.code === "EPERM"); } }
  const proaspat = Number.isFinite(la) && acum - la < PID_PROASPAT_MS;
  return exista || proaspat ? { pid, la, exista, proaspat } : null;
}

/* cum se oprește colectorul (același text la pornire și la refuzul de dinaintea scrierii) */
const OPRESTE_COLECTORUL = "Oprește-l întâi: pe VPS cu semnalul data\\colector-iesi.semnal (iese curat la capătul turei și își șterge colector.pid) "
  + "și DEZACTIVEAZĂ sarcina „Crypto Radar pornire” cât rulează scriptul (altfel îl repornește), apoi reactiveaz-o; dacă nu rulează, șterge fișierul.";
const descrieViu = (dir, viu) => path.join(dir, "colector.pid") + ": PID " + viu.pid + (viu.exista ? ", procesul există" : "") + (viu.proaspat ? ", bătaie mai nouă de 10 minute" : "");
const citesteJson = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
/* mtime + dimensiunea, citite ÎNAINTE de conținut: o schimbare după ele se vede la scriere */
const stare = (f) => { try { const s = fs.statSync(f); return { mtimeMs: s.mtimeMs, size: s.size }; } catch { return null; } };
function scrieAtomic(fis, obj) {
  const tmp = fis + ".repara.tmp", fd = fs.openSync(tmp, "w");
  try { fs.writeSync(fd, JSON.stringify(obj)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, fis);
}
function citesteParola(fis) {
  const o = {};
  for (const l of fs.readFileSync(fis, "utf8").split(/\r?\n/)) { const i = l.indexOf("="); if (i > 0) o[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
  return o.APP_API_TOKEN || "";
}
function argumente(argv) {
  const a = { scrie: false, pionex: false, url: "http://127.0.0.1:8788", vars: path.join(RAD, ".dev.vars") };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    if (x === "--scrie") a.scrie = true;
    else if (x === "--pionex") a.pionex = true;
    else if (["--dir", "--backup", "--url", "--vars"].includes(x)) a[x.slice(2)] = argv[++i];
    else throw new Error("argument necunoscut: " + x);
  }
  return a;
}
const asteapta = (ms) => new Promise((ok) => setTimeout(ok, ms));

/* barele cerute la Pionex cu endTime, în bucăți de cel mult 400 de ore; întoarce { bare: Map(time → bară), oprit: motiv | null, erori: Map(time → motiv) } */
async function cerePionex(simbol, timpi, { url, parola, pauzaMs, primaCerere }) {
  const bare = new Map(), erori = new Map();
  const bucati = []; let b = [];
  for (const t of timpi) { if (b.length && t - b[0] > 400 * H) { bucati.push(b); b = []; } b.push(t); }
  if (b.length) bucati.push(b);
  for (const bc of bucati) {
    if (!primaCerere.prima) await asteapta(pauzaMs);
    primaCerere.prima = false;
    const tMin = bc[0], tMax = bc[bc.length - 1], limit = Math.min(500, Math.round((tMax - tMin) / H) + 3);
    const q = new URL("/api/market", url);
    q.search = new URLSearchParams({ type: "pionex_klines", symbol: simbol, interval: "60M", limit: String(limit), endTime: String(tMax + H) }).toString();
    let r;
    try { r = await fetch(q, { headers: { authorization: "Bearer " + parola, accept: "application/json" }, signal: AbortSignal.timeout(20000) }); }
    catch (e) { for (const t of bc) erori.set(t, "cererea la Pionex a eșuat (" + (e && e.name) + ")"); continue; }
    if (r.status === 401 || r.status === 403) { for (const t of bc) erori.set(t, "Pionex: HTTP " + r.status); return { bare, erori, oprit: "HTTP " + r.status }; }
    let j = null; try { j = await r.json(); } catch {}
    const k = j && j.data && Array.isArray(j.data.klines) ? j.data.klines : null;
    if (!r.ok || !k) { for (const t of bc) erori.set(t, "Pionex: " + (r.ok ? String(j && j.error || "răspuns fără bare") : "HTTP " + r.status)); continue; }
    /* revizia 2: aceeași regulă ca scriitoarele colectorului - bara e adevăr abia la MARJA_CEAS după sfârșit (pagina poate veni din cache);
       REPARA_ACUM_MS doar pentru probă */
    const acum = Number(process.env.REPARA_ACUM_MS) || Date.now(), preaNoua = new Set();
    for (const x of k) {
      const t = Number(x.time);
      if (!bc.includes(t)) continue;
      if (t + H + MARJA_CEAS <= acum) bare.set(t, { time: t, open: x.open, close: x.close, high: x.high, low: x.low, volume: x.volume });
      else preaNoua.add(t);
    }
    for (const t of bc) if (!bare.has(t)) erori.set(t, preaNoua.has(t) ? "Pionex: bara încă se poate schimba (sub " + Math.round(MARJA_CEAS / 1000) + " s de la închidere) - rulează din nou după " + new Date(t + H + MARJA_CEAS).toISOString().slice(0, 19) + "Z" : "Pionex n-a dat bara");
  }
  return { bare, erori, oprit: null };
}

export async function main(argv, log = console.log) {
  let a;
  try { a = argumente(argv); } catch (e) { log("REFUZ: " + e.message); return 2; }
  if (!a.dir) { log("REFUZ: lipsește --dir <folderul data> (explicit, ca să nu repar alt folder decât cel ales)"); return 2; }
  const dir = path.resolve(a.dir);
  if (!fs.existsSync(path.join(dir, "istoric-1h"))) { log("REFUZ: " + dir + " nu are istoric-1h/"); return 2; }
  const oreRel = fs.existsSync(path.join(dir, "retea", "ore")) ? "retea/ore" : fs.existsSync(path.join(dir, "ore")) ? "ore" : null;
  if (!oreRel) { log("REFUZ: " + dir + " nu are nici retea/ore/, nici ore/"); return 2; }
  const viu = colectorViu(dir);
  if (viu) { log("REFUZ: colectorul pare să ruleze (" + descrieViu(dir, viu) + "). " + OPRESTE_COLECTORUL); return 2; }
  if (!a.backup) { log("REFUZ: lipsește --backup <fișier .tar> (făcut ÎNAINTE, cu Python tarfile, cu istoric-1h/ și " + oreRel + "/)"); return 2; }
  if (!fs.existsSync(a.backup)) { log("REFUZ: backup-ul " + a.backup + " nu există"); return 2; }
  const vb = verificaBackup(a.backup, ["istoric-1h", oreRel]);
  if (!vb.ok) { log("REFUZ: " + vb.motiv); return 2; }

  const dOre = path.join(dir, ...oreRel.split("/")), dIst = path.join(dir, "istoric-1h"), dPx = path.join(dir, "pionex-1h");
  const simboluri = [...new Set([...fs.readdirSync(dOre), ...fs.readdirSync(dIst)].filter((f) => NUME_SIMBOL.test(f)))].sort();
  log(`Repararea barelor neîncheiate · ${dir} (ore: ${oreRel}/) · ${simboluri.length} simboluri · ${a.scrie ? "SCRIE" : "doar planul (fără --scrie)"}`);

  const lucru = [], stari = new Map(), ultimaInCurs = new Map();
  for (const f of simboluri) {
    const s = f.replace(/\.json$/, "");
    const fO = path.join(dOre, f), fI = path.join(dIst, f), stO = stare(fO), stI = stare(fI);
    const ore = citesteJson(fO), istoric = citesteJson(fI);
    const fp = path.join(dPx, f), px = citesteJson(fp);
    const pionex = Array.isArray(px) ? px : px && Array.isArray(px.inchise) ? px.inchise : [];
    let pionexPana = 0;
    if (pionex.length) { const mt = fs.statSync(fp).mtimeMs, la = px && Number(px.la); pionexPana = Number.isFinite(la) && la > 0 ? Math.min(la, mt) : mt; }
    const mtime = { ore: stO ? stO.mtimeMs : NaN, "istoric-1h": stI ? stI.mtimeMs : NaN };
    const susp = detecteazaSimbol({ ore: Array.isArray(ore) ? ore : null, istoric: Array.isArray(istoric) ? istoric : null, pionex, pionexPana, mtime });
    if (susp.length) { lucru.push({ s, f, ore, istoric, susp }); stari.set(fO, stO); stari.set(fI, stI); }
    for (const [fis, arr, st] of [[fO, ore, stO], [fI, istoric, stI]]) { const u = ultimaBara(arr); if (st && scrisaInCurs(u, st.mtimeMs)) ultimaInCurs.set(fis, u); }
  }
  const toate = lucru.flatMap((x) => x.susp.map((g) => ({ ...g, s: x.s, motiv: g.motive[0] })));
  const cuAdevar = toate.filter((g) => g.adevar).length;
  log(`detectate ${toate.length} bare suspecte pe ${lucru.length} simboluri (pe motivul principal: ${peMotive(toate)}) · cu adevărul în pionex-1h ${cuAdevar} · de cerut la Pionex cu endTime ${toate.length - cuAdevar}`);

  /* sursele pentru barele fără pionex-1h */
  const dePionex = new Map(), eroriPionex = new Map();
  const faraSursa = lucru.map((x) => ({ s: x.s, timpi: x.susp.filter((g) => !g.adevar).map((g) => g.time) })).filter((x) => x.timpi.length);
  if (faraSursa.length && a.pionex) {
    let parola = "";
    try { parola = citesteParola(a.vars); } catch (e) { log("Pionex: nu pot citi " + a.vars + " (" + e.code + ") - barele rămân nereparate"); }
    if (parola) {
      /* 1,6 s între cereri; REPARA_PAUZA_MS doar pentru probă */
      const pe = process.env.REPARA_PAUZA_MS, pauzaMs = pe !== undefined && Number(pe) >= 0 ? Number(pe) : 1600;
      const primaCerere = { prima: true };
      for (const x of faraSursa) {
        const r = await cerePionex(x.s, x.timpi, { url: a.url, parola, pauzaMs, primaCerere });
        for (const [t, b] of r.bare) dePionex.set(x.s + "|" + t, b);
        for (const [t, m] of r.erori) eroriPionex.set(x.s + "|" + t, m);
        if (r.oprit) { log("Pionex: " + r.oprit + " - mă opresc, restul cererilor nu mai pleacă"); break; }
      }
    } else if (!eroriPionex.size) log("Pionex: APP_API_TOKEN lipsește din " + a.vars + " - barele rămân nereparate");
  } else if (faraSursa.length) log("(fără --pionex: barele fără pionex-1h rămân în lista de cerut la Pionex cu endTime)");

  let confirmate = 0;
  const reparabile = [], nereparate = [], deScris = new Map(), inlocuite = new Set();
  for (const x of lucru) {
    const fisiere = [["ore", x.ore, path.join(dOre, x.f), oreRel], ["istoric-1h", x.istoric, path.join(dIst, x.f), "istoric-1h"]];
    for (const g of x.susp) {
      const cheie = x.s + "|" + g.time, src = g.adevar || dePionex.get(cheie) || null, sursa = g.adevar ? "pionex-1h" : "Pionex endTime", motiv = g.motive[0];
      if (!src) { nereparate.push({ motiv, text: `${x.s} ${oraIso(g.time)}: ${eroriPionex.get(cheie) || "de cerut la Pionex cu endTime"}` }); continue; }
      const actiuni = [], mari = [];
      for (const [k, arr, fis, eticheta] of fisiere) {
        if (!Array.isArray(arr)) continue;
        const i = arr.findIndex((r) => Number(r.time) === g.time);
        if (i < 0 || laFel(arr[i], src)) continue;
        if (Number(src.volume) < Number(arr[i].volume)) { mari.push(`${eticheta} ${arr[i].volume} > ${src.volume}`); continue; }
        actiuni.push({ k, arr, i, fis, eticheta });
      }
      if (mari.length) { nereparate.push({ motiv, text: `${x.s} ${oraIso(g.time)}: volum mai mic în sursă (${mari.join("; ")})` }); continue; }
      if (!actiuni.length) { confirmate++; log(`${x.s} ${oraIso(g.time)}: ${sursa} o confirmă așa cum e pe disc - nimic de schimbat`); continue; }
      const nou = { time: g.time, open: src.open, close: src.close, high: src.high, low: src.low, volume: src.volume };
      for (const ac of actiuni) {
        log(`${x.s} ${oraIso(g.time)} ${ac.eticheta}: ${arata(ac.arr[ac.i])} → ${arata(nou)} · sursa ${sursa} (${g.motive.join(" + ")})`);
        ac.arr[ac.i] = { ...ac.arr[ac.i], ...nou };
        deScris.set(ac.fis, ac.arr); inlocuite.add(ac.fis + "|" + g.time);
      }
      reparabile.push({ motiv, s: x.s, time: g.time, fisiere: actiuni.map((ac) => [ac.fis, ac.eticheta]) });
    }
  }
  const conf = confirmate ? ` · confirmate corecte ${confirmate}` : "";
  const rezumat = (cuvant, rep, ner) => {
    const lista = ner.length ? " (" + ner.map((n) => n.text).join(" · ") + ")" : "";
    log(`pe motive (motivul principal al barei): ` + MOTIVE.map((m) => `${NUME_MOTIV[m]}: ${cuvant} ${rep.filter((r) => r.motiv === m).length}, nereparate ${ner.filter((n) => n.motiv === m).length}`).join(" · "));
    return `${cuvant} ${rep.length} · nereparate ${ner.length}${lista}${conf}`;
  };
  if (!a.scrie) { log(`plan: ${rezumat("reparabile", reparabile, nereparate)} - nimic scris (fără --scrie)`); return 0; }

  /* colectorul DIN NOU, chiar înainte de scriere: cererile la Pionex pot dura minute, iar sarcina de pornire îl poate reporni între timp */
  const viuAcum = colectorViu(dir);
  if (viuAcum) { log("REFUZ: colectorul a pornit între timp (" + descrieViu(dir, viuAcum) + ") - nimic scris. " + OPRESTE_COLECTORUL); return 2; }
  /* fiecare fișier: mtime + dimensiunea recitite; schimbate de la citire ⇒ NU se scrie (ar pierde ce a scris altcineva între timp) */
  const schimbate = new Set();
  for (const [fis, arr] of deScris) {
    const inainte = stari.get(fis), acum = stare(fis);
    if (!inainte || !acum || acum.mtimeMs !== inainte.mtimeMs || acum.size !== inainte.size) { schimbate.add(fis); continue; }
    scrieAtomic(fis, arr);
    /* ultima bară „scrisă în curs” rămasă neînlocuită (de cerut la Pionex): mtime-ul vechi pus la loc, altfel rularea următoare n-o mai vede */
    const u = ultimaInCurs.get(fis);
    if (u !== undefined && !inlocuite.has(fis + "|" + u)) fs.utimesSync(fis, new Date(), inainte.mtimeMs / 1000);
  }
  const reparate = [];
  for (const r of reparabile) {
    const ramase = r.fisiere.filter(([fis]) => schimbate.has(fis));
    if (ramase.length) nereparate.push({ motiv: r.motiv, text: `${r.s} ${oraIso(r.time)}: ${ramase.map(([, e]) => e).join(" + ")} schimbat între timp - rulează din nou` });
    else reparate.push(r);
  }
  const sch = schimbate.size ? ` · ${schimbate.size} fișiere schimbate între timp, nescrise (rulează din nou): ${[...schimbate].map((f) => path.relative(dir, f)).join(", ")}` : "";
  log(`${rezumat("reparate", reparate, nereparate)} · ${deScris.size - schimbate.size} fișiere rescrise${sch}`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((cod) => { process.exitCode = cod; }, (e) => { console.log("EROARE: " + (e && e.message)); process.exitCode = 1; });
}
