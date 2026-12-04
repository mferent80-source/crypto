// PROBA DE ECRAN - TELEFON (v100.122; el 07.10: „aplicația crypto se vede aiurea pe telefon”, apoi „fă” pe ideea
// „o probă care pozează automat toate paginile din meniu la 390 px”). Chrome/Edge real prin CDP, la 390×844 mobil.
//
// Ce face: deschide Radarul local cu parola din .dev.vars, intră pe FIECARE pagină din meniu (lista citită din
// index.html, nu scrisă de mână - o pagină nouă intră singură) și pică dacă:
//   - pagina e mai lată decât ecranul (se mișcă în lateral);
//   - banda de sus (lipită) e mai înaltă de 100 px (pe telefon mânca o cincime din ecran);
//   - pagina aruncă o excepție;
//   - (v100.123) bara de alegere a monedei din paginile vechi, strânsă, e mai înaltă de 120 px sau nu se desface;
//   - (v100.123) apăsarea lungă pe banda botului nu arată tot rândul sau deschide Tabloul;
//   - (v100.306, I-837) pe paginile zilnice, TEXTUL VĂZUT calcă convențiile lui: rezultate cu 2–3 zecimale, punct zecimal, minus ASCII,
//     de la 1.000 în sus fără punctul miilor, cuvintele englezești din listă - regulile și excepțiile scrise (prețurile Pionex, ecoul a ce
//     tastează omul…) stau în scripts/proba-ecran-telefon-conventii.mjs; lista întreagă se scrie în <dosar>/conventii-abateri.json.
// Poze: <dosar>/tel-<pagina>.png.
//
// Rulare (server pe :8788 - PORNESTE-CRYPTO-RADAR.bat; NU intră în npm test, ca test:ecran-grid):
//   node scripts/proba-ecran-telefon.mjs [url] [dosarPoze] [pagina1,pagina2]
import { spawn } from "node:child_process";
import { rmSync, existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { scrieStampila, servesteDepozitul } from "./lib/amprenta-ecran.mjs";
import { abateri, PAGINI_CONVENTII, TEXT_VAZUT_JS } from "./proba-ecran-telefon-conventii.mjs";

const URL_T = (process.argv[2] || "http://127.0.0.1:8788/").replace(/\/+$/, "") + "/";
const DOSAR_POZE = process.argv[3] || path.join(tmpdir(), "proba-ecran-telefon");
mkdirSync(DOSAR_POZE, { recursive: true });
const TOKEN = (() => {
  try { const m = readFileSync(new URL("../.dev.vars", import.meta.url), "utf8").match(/^APP_API_TOKEN\s*=\s*"?([^"\r\n]+)"?/m); return m ? m[1].trim() : ""; } catch { return ""; }
})();
const BROWSER = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
].find((c) => existsSync(c));
const LAT = 390, INALT = 844, BANDA_MAX = 100, BARA_MAX = 120;   // bara strânsă = rezumat + „Analizează” + rândul de stare al analizei (rămâne la vedere, acolo apar erorile); era ~280 px
const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const meniu = html.slice(html.indexOf('<div class="sideMenu">'), html.indexOf('<div class="sideFooter">'));
const PAGINI = process.argv[4] ? process.argv[4].split(",") : [...new Set([...meniu.matchAll(/data-nav="([a-z0-9]+)"/g)].map((x) => x[1]))];
const asteapta = (ms) => new Promise((r) => setTimeout(r, ms));
// v100.312 (I-845): grupurile în probă (căderi, direcție, caietul, proba A) arătau „aștept tura” pe serverul de probă (KV gol) ⇒ garda de
// convenții nu le citea niciodată textul. Acum proba le servește corpurile REALE salvate în scripts/date/proba-telefon/ (ora mutată la acum),
// fără să scrie nimic în KV. PROBA_FARA_DATE=1 ⇒ ce dă serverul.
const DATE_PROBA = (() => { const o = {}; if (process.env.PROBA_FARA_DATE) return o; try { const D = new URL("./date/proba-telefon/", import.meta.url); for (const f of ["caderi", "directie", "pareri", "probaA", "trendPuternic"]) { const x = JSON.parse(readFileSync(new URL(f + ".json", D), "utf8")); o[f] = x; } } catch {} return o; })();
function corpProba(act) {
  const x = DATE_PROBA[act]; if (!x) return null;
  const d = Date.now() - (Number(x._acum) || Date.now()), muta = (v) => { if (Array.isArray(v)) return v.map(muta); if (v && typeof v === "object") { const o = {}; for (const [k, w] of Object.entries(v)) o[k] = (k === "la" || k === "creat") && typeof w === "number" ? w + d : muta(w); return o; } return v; };
  return JSON.stringify(muta(x.raspuns));
}

if (!BROWSER) { console.log("PICA: nu găsesc Chrome sau Edge"); process.exit(1); }
if (!TOKEN) { console.log("PICA: lipsește APP_API_TOKEN din .dev.vars"); process.exit(1); }
const port = 9500 + Math.floor(Math.random() * 300);
const profil = path.join(tmpdir(), "proba-ecran-telefon-" + port);
const br = spawn(BROWSER, ["--headless=new", "--disable-sync", "--disable-extensions", "--disable-gpu", `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, `--window-size=${LAT},${INALT}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
let picate = 0, PAGINI_TOTAL = PAGINI.length;
const conventii = {};   /* v100.306 (I-837): pagina -> abaterile găsite */
try {
  let t; for (let i = 0; i < 80 && !t; i++) { try { t = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((x) => x.type === "page"); } catch {} if (!t) await asteapta(250); }
  const ws = new WebSocket(t.webSocketDebuggerUrl); let id = 0; const m = new Map(); let exc = [];
  const tr = (method, params = {}) => new Promise((res) => { const n = ++id; m.set(n, res); ws.send(JSON.stringify({ id: n, method, params })); });
  ws.onmessage = (e) => { const x = JSON.parse(e.data); if (x.id && m.has(x.id)) { m.get(x.id)(x.result); m.delete(x.id); }
    if (x.method === "Runtime.exceptionThrown") { const d = x.params.exceptionDetails.exception?.description ?? x.params.exceptionDetails.text; exc.push(String(d).slice(0, 200)); }
    // audit 19.10: cererea spre serverul probat, oprită de Fetch.enable, pleacă mai departe cu antetele ei + x-proba-ecran
    if (x.method === "Fetch.requestPaused") { const u = new URL(x.params.request.url), cp = u.pathname === "/api/istoric-bot" && x.params.request.method === "GET" ? corpProba(u.searchParams.get("action")) : null;
      if (cp) { ws.send(JSON.stringify({ id: ++id, method: "Fetch.fulfillRequest", params: { requestId: x.params.requestId, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: "application/json; charset=utf-8" }], body: Buffer.from(cp).toString("base64") } })); return; }   /* v100.312 (I-845) */
      const h = Object.entries(x.params.request.headers || {}).filter(([k]) => k.toLowerCase() !== "x-proba-ecran").map(([name, value]) => ({ name, value: String(value) })); h.push({ name: "x-proba-ecran", value: "1" });
      ws.send(JSON.stringify({ id: ++id, method: "Fetch.continueRequest", params: { requestId: x.params.requestId, headers: h } })); } };
  await new Promise((r) => { ws.onopen = r; });
  await tr("Runtime.enable"); await tr("Page.enable");
  // v100.209: proba nu bate în Pionex — serverul vede antetul și nu cheamă Pionex (functions/_middleware.js + _shared/pionex.js)
  // audit 19.10: antetul DOAR pe cererile spre serverul probat (aceeași origine). Pus pe TOATE (vechiul setExtraHTTPHeaders), cererile spre
  // GitHub Pages / Binance cereau preflight CORS, refuzat ⇒ căderi false. Fetch.enable pe adresa serverului; restul pleacă neatinse.
  const ORIGINE = new URL(URL_T).origin;
  await tr("Network.enable"); await tr("Fetch.enable", { patterns: [{ urlPattern: ORIGINE + "/*" }] });
  await tr("Emulation.setDeviceMetricsOverride", { width: LAT, height: INALT, deviceScaleFactor: 2, mobile: true });
  await tr("Emulation.setTouchEmulationEnabled", { enabled: true });
  const ev = async (x) => (await tr("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }))?.result?.value;
  // SW-ul oprit, ca la proba-ecran-grid: altfel noul SW preia pagina la mijlocul probei (controllerchange ⇒ location.reload) și
  // proba vede „$ is not defined” / bara neapăsată pe o pagină care se reîncarcă
  await tr("Page.addScriptToEvaluateOnNewDocument", { source: `if (navigator.serviceWorker) { try { navigator.serviceWorker.register = () => Promise.reject(new Error("proba: sw dezactivat")); } catch {} }` });
  await tr("Page.navigate", { url: URL_T }); await asteapta(3000);
  await ev(`localStorage.setItem("cryptoRadarApiTokenV54", ${JSON.stringify(TOKEN)})`);
  await tr("Page.reload"); await asteapta(9000);
  // v100.123: întâi aplicația trebuie să fi PORNIT - un ReferenceError la încărcarea app.js lăsa paginile „ok” pe un ecran mort
  const pornita = await ev(`typeof navTo === "function" && typeof $ === "function" && typeof tbActualizeazaBanda === "function"`);
  if (!pornita || exc.length) { console.log(`PICA: aplicația n-a pornit${exc.length ? " - " + exc[0] : ""}`); process.exitCode = 1; throw new Error("aplicația n-a pornit"); }
  const ver = await ev(`(document.getElementById("antetVersiune")||{}).textContent||""`);
  console.log(`\nPROBA DE ECRAN · TELEFON ${LAT} px · ${PAGINI.length} pagini · ${ver.split(" ·")[0]}\n`);
  for (const p of PAGINI) {
    exc = [];
    const dus = await ev(`(() => { navTo(${JSON.stringify(p)},true); return (document.querySelector(".panel.on") || {}).id; })()`); await asteapta(p === "tabloubot" ? 6000 : 2500);
    // v100.192 (I-628): garda vede ce vede omul, nu doar banda de sus — (1) orice element inline cu white-space:nowrap stă pe un singur rând
    // (cifrele rupte „12-” / „1 +458,1 %” din Trend au trecut 55/55 pe 14.10); (2) nicio secțiune a paginii deschise nu iese din ecran
    const r = await ev(`(() => { scrollTo(0,0); const s = document.querySelector(".topStatus"), on = document.querySelector(".panel.on") || document.body, W = ${LAT};
      const rupte = [...on.querySelectorAll("*")].filter((e) => { const cs = getComputedStyle(e); return cs.whiteSpace === "nowrap" && cs.display === "inline" && e.getClientRects().length > 1; }).map((e) => (e.textContent || "").trim().slice(0, 40));
      const late = [...on.querySelectorAll(".rlSec, section")].filter((e) => getComputedStyle(e).display !== "none" && e.getBoundingClientRect().right > W + 1).map((e) => String(e.className || e.tagName).slice(0, 40));
      return { lat: document.documentElement.scrollWidth, banda: s ? Math.round(s.getBoundingClientRect().height) : 0, nRupte: rupte.length, rupte: rupte.slice(0, 3), nLate: late.length, late: late.slice(0, 3) }; })()`);
    const poza = await tr("Page.captureScreenshot", process.env.PROBA_POZE_INALTE ? { format: "png", captureBeyondViewport: true } : { format: "png" });   // v100.192 (I-628): PROBA_POZE_INALTE=1 ⇒ toată înălțimea
    writeFileSync(path.join(DOSAR_POZE, `tel-${p}.png`), Buffer.from(poza.data, "base64"));
    const rele = [];
    if (dus !== p) rele.push(`navTo n-a deschis pagina (a rămas „${dus}”)`);
    if (r.lat > LAT + 1) rele.push(`lată de ${r.lat} px pe ${LAT}`);
    if (r.banda > BANDA_MAX) rele.push(`banda de sus ${r.banda} px (max ${BANDA_MAX})`);
    if (r.nRupte) rele.push(`${r.nRupte} grupuri nelegabile rupte pe două rânduri („${r.rupte.join("” · „")}”)`);   // v100.192 (I-628)
    if (r.nLate) rele.push(`${r.nLate} secțiuni ies din ecran (${r.late.join(", ")})`);
    if (exc.length) rele.push("excepție: " + exc[0]);
    if (PAGINI_CONVENTII.includes(p)) {   /* v100.306 (I-837): garda convențiilor, pe textul văzut al paginii */
      const ab = abateri((await ev(TEXT_VAZUT_JS)) || ""); conventii[p] = ab;
      if (ab.length) rele.push(`${ab.length} abateri de la convenții (${[...new Set(ab.map((a) => a.tip))].join(", ")}): „${ab.slice(0, 3).map((a) => a.text).join("” · „")}”`);
    }
    if (rele.length) { picate++; console.log(`  PICA ${p}: ${rele.join(" · ")}`); } else console.log(`  ok   ${p} (banda ${r.banda} px)`);
  }
  try { writeFileSync(path.join(DOSAR_POZE, "conventii-abateri.json"), JSON.stringify(conventii, null, 1)); } catch {}
  PAGINI_TOTAL += 2;
  // v100.123: bara paginilor vechi e strânsă pe un rând și se desface la apăsare
  {
    await ev(`navTo("engine",true)`); await asteapta(2500);
    const r = await ev(`(async () => { const t = document.querySelector(".toolbar"), h = () => Math.round(t.getBoundingClientRect().height);
      const strans = h(); document.getElementById("tbarRezumat").click(); await new Promise(r => setTimeout(r, 300));
      const deschis = h(), sel = getComputedStyle(document.querySelector(".toolbar>.controls")).display; document.getElementById("tbarRezumat").click();
      return { strans, deschis, sel, text: document.getElementById("tbarRezumat").textContent }; })()`);
    const ok = r.strans <= BARA_MAX && r.deschis > r.strans + 60 && r.sel !== "none";
    if (!ok) picate++;
    console.log(`  ${ok ? "ok  " : "PICA"} bara paginilor vechi: strânsă ${r.strans} px (max ${BARA_MAX}), desfăcută ${r.deschis} px · „${r.text}”`);
  }
  // v100.123: apăsarea lungă pe banda botului arată tot rândul și NU deschide Tabloul (degetul, prin CDP)
  {
    await ev(`navTo("engine",true)`); await asteapta(1500);
    const b = await ev(`(() => { const e = document.getElementById("botStrip"); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    if (!b) console.log("  --   apăsarea lungă: niciun bot activ, banda e ascunsă - sărit");
    else {
      await tr("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: b.x, y: b.y }] }); await asteapta(900);
      await tr("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await asteapta(600);
      const r = await ev(`(() => { const p = document.getElementById("botStripTot"); return { vizibil: !!p && !p.hidden, randuri: p ? p.querySelectorAll(".bsTotRand").length : 0, pagina: (document.querySelector(".panel.on") || {}).id,
        semn: getComputedStyle(document.getElementById("botStrip"), "::after").content }; })()`);   // v100.124: „⋯” la capătul benzii
      writeFileSync(path.join(DOSAR_POZE, "tel-apasare-lunga.png"), Buffer.from((await tr("Page.captureScreenshot", { format: "png" })).data, "base64"));
      const ok = r.vizibil && r.randuri >= 4 && r.pagina === "engine" && /⋯/.test(r.semn);
      if (!ok) picate++;
      console.log(`  ${ok ? "ok  " : "PICA"} apăsarea lungă pe banda botului: panou ${r.vizibil ? "vizibil" : "ascuns"}, ${r.randuri} rânduri, pagina rămâne „${r.pagina}”, semnul ${r.semn}`);
    }
  }
  ws.close();
} finally {
  br.kill(); await asteapta(1500);
  try { rmSync(profil, { recursive: true, force: true }); } catch {}
}
console.log(`\n${PAGINI_TOTAL - picate}/${PAGINI_TOTAL} trec · poze în ${DOSAR_POZE}`);
/* v100.376: proba trecută ÎNTREAGĂ își scrie ștampila (lanțul o citește pe ultimul lui rând: scripts/stare-probe-ecran.mjs); nu cu pagini alese de mână și nu când serverul servește altă copie */
if (!picate && !process.argv[4]) { try { const RAD_E = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."); if (await servesteDepozitul(RAD_E, URL_T)) { scrieStampila(RAD_E, "proba-ecran-telefon.mjs", { url: URL_T }); console.log("ștampila probei de telefon: scrisă."); } else console.log("⚠ serverul de pe " + URL_T + " nu servește fișierele acestui depozit: ștampila probei NU se scrie."); } catch (e) { console.log("⚠ ștampila probei nu s-a putut scrie: " + e.message); } }
if (picate) process.exit(1);
