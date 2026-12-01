// v100.401 (01.12.2026): măsurătoarea cu Chrome ADEVĂRAT (prin CDP) a cojii din sw.js: de unde vine fiecare fișier de cod al paginii la
// deschidere și cât durează. La cerere, nu în npm test (cere Chrome și un server pornit). E singura probă a căii noi într-un browser:
// pe 127.0.0.1 / localhost coaja e oprită dinadins, deci probele de ecran obișnuite (toate pe 127.0.0.1) nu o ating.
// Nu atinge /api cu parolă (fără parolă ⇒ 401, ieftin); doar deschide pagina, ca un om.
//   node scripts/masoara-coaja-browser.mjs <adresa> [--mapeaza gazda=ip] [--nesigur origine] [--reincarcari N] [--poza fisier.png]
//                                          [--alta-versiune cale\index.html]   (schimbă o clipă versiunea din HTML: „livrare nouă sub SW vechi”; pune la loc)
// Pe serverul unei copii (node scripts/copie-de-lucru.mjs server <nume>), calea nouă se vede doar sub un nume de gazdă care nu e local:
//   node scripts/masoara-coaja-browser.mjs http://radar.test:8788/ --mapeaza radar.test=127.0.0.1 --nesigur http://radar.test:8788 --alta-versiune public\index.html
//   (aștept: cu service worker, cod din coajă = tot, rețea = 0; cu altă versiune în HTML: coajă = 0, rețea = tot)
// Purtarea veche, pentru comparație:  node scripts/masoara-coaja-browser.mjs http://127.0.0.1:8788/
// Pe adresa adevărată (după livrare):  node scripts/masoara-coaja-browser.mjs https://mau.tail9144fe.ts.net:8443/
// Sursa unui răspuns, după CDP: „coaja” = service worker-ul l-a dat din Cache Storage; „rețea prin SW” = SW-ul a mers la server;
// „direct” = fără SW (prima vizită). Ieșirea: un rând JSON pe deschidere + un tabel.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";

const arg = process.argv.slice(2);
const adresa = arg[0];
const opt = (n, d) => { const i = arg.indexOf(n); return i >= 0 && arg[i + 1] ? arg[i + 1] : d; };
const mapare = opt("--mapeaza", ""), nesigur = opt("--nesigur", ""), reincarcari = +opt("--reincarcari", "3"), poza = opt("--poza", ""), altaVers = opt("--alta-versiune", "");
if (!adresa) { console.log("lipsă: adresa"); process.exit(1); }

const BROWSER = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find((p) => fs.existsSync(p));
if (!BROWSER) { console.log("PICA: nu găsesc Chrome sau Edge"); process.exit(1); }
const port = 9300 + Math.floor(Math.random() * 400);
const profil = fs.mkdtempSync(path.join(os.tmpdir(), "radar-coaja-"));
const steaguri = ["--headless=new", "--disable-sync", "--disable-extensions", "--disable-gpu", `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, "--window-size=1440,900", "--no-first-run"];
if (mapare) steaguri.push(`--host-resolver-rules=MAP ${mapare.split("=")[0]} ${mapare.split("=")[1]}`);
if (nesigur) steaguri.push(`--unsafely-treat-insecure-origin-as-secure=${nesigur}`);
const br = spawn(BROWSER, [...steaguri, "about:blank"], { stdio: "ignore" });
const dorm = (ms) => new Promise((r) => setTimeout(r, ms));
let cod = 0;
const curata = () => { try { br.kill(); } catch { } setTimeout(() => { try { fs.rmSync(profil, { recursive: true, force: true }); } catch { } }, 800); };

try {
  let tinta = null;
  for (let i = 0; i < 60 && !tinta; i++) { await dorm(250); try { tinta = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((x) => x.type === "page"); } catch { } }
  if (!tinta) throw Error("Chrome nu a pornit portul de depanare");
  const ws = new WebSocket(tinta.webSocketDebuggerUrl);
  await new Promise((ok, rau) => { ws.onopen = ok; ws.onerror = () => rau(Error("nu mă pot lega la Chrome")); });
  let id = 0; const astept = new Map(); const ascult = [];
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && astept.has(m.id)) { const [ok, rau] = astept.get(m.id); astept.delete(m.id); m.error ? rau(Error(m.error.message)) : ok(m.result); } else if (m.method) for (const f of ascult) f(m); };
  const cdp = (method, params = {}) => new Promise((ok, rau) => { const n = ++id; astept.set(n, [ok, rau]); ws.send(JSON.stringify({ id: n, method, params })); });
  const evalueaza = async (expr) => { const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error("evaluare: " + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text)); return r.result.value; };

  let cereri = new Map(), ultima = Date.now(), incarcat = false, exceptii = [];
  ascult.push((m) => {
    if (m.method === "Network.requestWillBeSent") { ultima = Date.now(); cereri.set(m.params.requestId, { url: m.params.request.url, tip: m.params.type }); }
    else if (m.method === "Network.responseReceived") { ultima = Date.now(); const c = cereri.get(m.params.requestId) || {}; const r = m.params.response; Object.assign(c, { url: r.url, status: r.status, sw: !!r.fromServiceWorker, sursa: r.serviceWorkerResponseSource || "", disc: !!r.fromDiskCache }); cereri.set(m.params.requestId, c); }
    else if (m.method === "Page.loadEventFired") incarcat = true;
    else if (m.method === "Runtime.exceptionThrown") exceptii.push(String(m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || m.params.exceptionDetails.text).split("\n")[0].slice(0, 160));
  });
  await cdp("Page.enable"); await cdp("Network.enable"); await cdp("Runtime.enable");
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  const eCod = (u) => { try { const p = new URL(u).pathname; return /\.(js|css)$/.test(p) && p !== "/sw.js"; } catch { return false; } };
  const linistit = async (maxMs = 25000) => { const t0 = Date.now(); while (Date.now() - t0 < maxMs) { if (incarcat && Date.now() - ultima > 1500) return true; await dorm(150); } return false; };
  const randuri = [];
  async function deschide(nume, cum) {
    cereri = new Map(); incarcat = false; exceptii = []; ultima = Date.now();
    const t0 = Date.now();
    await cum();
    const gata = await linistit();
    const perf = JSON.parse(await evalueaza(`(()=>{const n=performance.getEntriesByType('navigation')[0]||{};const r=performance.getEntriesByType('resource').filter(e=>/\\.(js|css)(\\?|$)/.test(e.name)&&!/\\/sw\\.js/.test(e.name));const m=document.querySelector('meta[name="app-version"]');return JSON.stringify({dcl:Math.round(n.domContentLoadedEventEnd||0),load:Math.round(n.loadEventEnd||0),codSosit:Math.round(Math.max(0,...r.map(e=>e.responseEnd))),html:m?m.content:'',antet:((document.getElementById('antetVersiune')||{}).textContent||'').slice(0,12),navTo:typeof navTo,tablo:typeof TabloBot,stapan:!!(navigator.serviceWorker&&navigator.serviceWorker.controller)})})()`));
    const toate = [...cereri.values()], c = toate.filter((x) => eCod(x.url));
    const r = {
      nume, gata, ms: Date.now() - t0, ...perf,
      cod: c.length, dinCoaja: c.filter((x) => x.sw && x.sursa === "cache-storage").length, reteaPrinSw: c.filter((x) => x.sw && x.sursa === "network").length,
      direct: c.filter((x) => !x.sw).length, alteSurse: [...new Set(c.filter((x) => x.sw && !["cache-storage", "network"].includes(x.sursa)).map((x) => x.sursa || "?"))].join(","),
      pagina: toate.filter((x) => x.tip === "Document").map((x) => (x.sw ? "SW:" + x.sursa : "direct") + " " + x.status).join(" | "),
      api: toate.filter((x) => /\/api\//.test(x.url)).length, altele: toate.filter((x) => !eCod(x.url) && x.tip !== "Document" && !/\/api\//.test(x.url)).length,
      codPicat: c.filter((x) => x.status && x.status >= 400).length, exceptii: exceptii.length, primaExceptie: exceptii[0] || "",
    };
    randuri.push(r); console.log(JSON.stringify(r));
    return r;
  }

  await deschide("prima vizită (fără service worker)", () => cdp("Page.navigate", { url: adresa }));
  let stapan = false;
  for (let i = 0; i < 120 && !stapan; i++) { await dorm(500); stapan = await evalueaza("!!(navigator.serviceWorker&&navigator.serviceWorker.controller)").catch(() => false); }
  console.log(JSON.stringify({ serviceWorker: stapan ? "stăpân pe pagină" : "NU a preluat pagina în 60 s" }));
  await dorm(3000);   /* instalarea își termină scrierile */
  for (let i = 1; i <= reincarcari; i++) await deschide("deschiderea " + i + " cu service worker", () => cdp("Page.reload", { ignoreCache: false }));

  if (altaVers) {
    const orig = fs.readFileSync(altaVers), sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
    const txt = orig.toString("utf8"), m = /<meta content="(v\d+\.\d+)" name="app-version"\/>/.exec(txt);
    if (!m) throw Error("nu găsesc eticheta de versiune în " + altaVers);
    try {
      fs.writeFileSync(altaVers, txt.replace(m[0], '<meta content="v100.999" name="app-version"/>'));
      await dorm(2500);
      await deschide("pagina cu ALTĂ versiune (v100.999) sub același service worker", () => cdp("Page.reload", { ignoreCache: false }));
    } finally { fs.writeFileSync(altaVers, orig); }
    if (sha(fs.readFileSync(altaVers)) !== sha(orig)) throw Error("index.html NU a fost pus la loc octet cu octet");
    console.log(JSON.stringify({ indexPusLaLoc: true }));
    await dorm(2500);
    await deschide("înapoi la versiunea service worker-ului", () => cdp("Page.reload", { ignoreCache: false }));
  }
  if (poza) { const s = await cdp("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(poza, Buffer.from(s.data, "base64")); console.log(JSON.stringify({ poza })); }

  console.log("\n%-58s %5s %7s %7s %6s %7s %7s %5s %s".replace(/%-?\d*s/g, "%s"), "deschiderea".padEnd(58), "cod".padStart(5), "coajă".padStart(7), "rețea".padStart(7), "direct".padStart(6), "cod sosit".padStart(10), "load".padStart(7), "exc.".padStart(5), " pagina · HTML · scripturi rulate");
  for (const r of randuri) console.log("%s %s %s %s %s %s %s %s %s", r.nume.padEnd(58), String(r.cod).padStart(5), String(r.dinCoaja).padStart(7), String(r.reteaPrinSw).padStart(7), String(r.direct).padStart(6), (r.codSosit + " ms").padStart(10), (r.load + " ms").padStart(7), String(r.exceptii).padStart(5), " " + r.pagina + " · " + r.html + " · " + (r.navTo === "function" && r.tablo !== "undefined" ? "da" : "NU (" + r.navTo + "/" + r.tablo + ")"));
} catch (e) { cod = 1; console.log("PICA: " + (e && e.stack || e)); }
finally { curata(); }
await dorm(1200);
process.exit(cod);
