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
// „direct” = fără SW (prima vizită).
// v100.402: e și MODUL (masoara) - îl folosește paza cojii (scripts/vps/paza-coaja.mjs) - și numără drumurile făcute de service worker
// însuși la server (o a doua legătură CDP, pe ținta „service_worker”): pagina vede „din cache” și un font pe care SW-ul îl împrospătează
// în spate, deci doar de acolo se vede câte cereri pleacă de fapt (swRetea, swReteaCod, swReteaStatice).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const BROWSERE = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"];
const dorm = (ms) => new Promise((r) => setTimeout(r, ms));
const caleDin = (u) => { try { return new URL(u).pathname; } catch { return ""; } };
const eCod = (u) => { const p = caleDin(u); return /\.(js|css)$/.test(p) && p !== "/sw.js"; };
const eStatic = (u) => /\.(woff2|png|webmanifest)$/.test(caleDin(u));

// o legătură CDP pe un websocket: cdp(metodă, parametri, sesiune) + ascultători de evenimente
async function legatura(adresaWs) {
  const ws = new WebSocket(adresaWs);
  await new Promise((ok, rau) => { ws.onopen = ok; ws.onerror = () => rau(Error("nu mă pot lega la Chrome (" + adresaWs.slice(0, 40) + "…)")); });
  let id = 0; const astept = new Map(), ascult = [];
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && astept.has(m.id)) { const [ok, rau] = astept.get(m.id); astept.delete(m.id); m.error ? rau(Error(m.error.message)) : ok(m.result); } else if (m.method) for (const f of ascult) f(m); };
  const cdp = (method, params = {}, sessionId) => new Promise((ok, rau) => {
    const n = ++id, t = setTimeout(() => { astept.delete(n); rau(Error("Chrome nu a răspuns în 20 s la " + method)); }, 20000);
    astept.set(n, [(x) => { clearTimeout(t); ok(x); }, (x) => { clearTimeout(t); rau(x); }]);
    ws.send(JSON.stringify(sessionId ? { id: n, method, params, sessionId } : { id: n, method, params }));
  });
  return { cdp, ascult, inchide: () => { try { ws.close(); } catch { } } };
}

// ⇒ { randuri: [un rând pe deschidere], serviceWorker: a preluat pagina, indexPusLaLoc }
export async function masoara(o) {
  // termenMs: termenul ÎNTREGII măsurători - e aici, nu la cel care cheamă, ca oprirea browserului și ștergerea profilului (finally) să
  // ruleze și la depășire (revizia v100.402: un Promise.race pus în afară lăsa măsurătoarea pierzătoare să meargă mai departe)
  const { adresa, mapare = "", nesigur = "", reincarcari = 3, poza = "", altaVers = "", spune = () => {}, termenMs = 0 } = o || {};
  if (!adresa) throw Error("lipsă: adresa");
  const BROWSER = BROWSERE.find((p) => fs.existsSync(p));
  if (!BROWSER) throw Error("nu găsesc Chrome sau Edge");
  const origine = new URL(adresa).origin;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), "radar-coaja-"));
  // portul de depanare îl alege Chrome și îl scrie în profil (fără ciocniri cu probele de ecran sau cu alt Chrome - ca paza paginilor)
  const steaguri = ["--headless=new", "--disable-sync", "--disable-extensions", "--disable-gpu", "--remote-debugging-port=0", `--user-data-dir=${profil}`, "--window-size=1440,900", "--no-first-run"];
  if (mapare) steaguri.push(`--host-resolver-rules=MAP ${mapare.split("=")[0]} ${mapare.split("=")[1]}`);
  if (nesigur) steaguri.push(`--unsafely-treat-insecure-origin-as-secure=${nesigur}`);
  const br = spawn(BROWSER, [...steaguri, "about:blank"], { stdio: "ignore" });
  // browserul se oprește cu tot arborele lui (pe Windows copiii nu mor odată cu părintele); profilul se șterge după ce își dă drumul la fișiere
  const curata = async () => {
    try { if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(br.pid), "/T", "/F"], { stdio: "ignore" }); else br.kill(); } catch { }
    for (let i = 0; i < 6; i++) { await dorm(700); try { fs.rmSync(profil, { recursive: true, force: true }); } catch { } if (!fs.existsSync(profil)) break; }
  };
  const randuri = []; let stapan = false, indexPusLaLoc = null, pag = null, brw = null;
  const lucru = (async () => {
    let tinta = null, versiune = null, port = null;
    for (let i = 0; i < 80 && !port; i++) { try { port = Number(fs.readFileSync(path.join(profil, "DevToolsActivePort"), "utf8").split(/\r?\n/)[0]) || null; } catch { } if (!port) await dorm(250); }
    if (!port) throw Error("Chrome nu a pornit portul de depanare");
    for (let i = 0; i < 40 && !tinta; i++) { try { tinta = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((x) => x.type === "page"); versiune = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { } if (!tinta) await dorm(250); }
    if (!tinta) throw Error("Chrome nu a dat nicio pagină pe portul de depanare");
    pag = await legatura(tinta.webSocketDebuggerUrl);
    const cdp = pag.cdp;
    const evalueaza = async (expr) => { const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error("evaluare: " + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text)); return r.result.value; };

    let cereri = new Map(), ultima = Date.now(), incarcat = false, exceptii = [], swCereri = [];
    // a doua legătură, pe browser: țintele „service_worker” ale originii, cu rețeaua lor urmărită
    const sesiuniSw = new Set(), atasate = new Set();
    try {
      brw = await legatura(versiune.webSocketDebuggerUrl);
      brw.ascult.push((m) => {
        if ((m.method === "Target.targetCreated" || m.method === "Target.targetInfoChanged") && m.params.targetInfo.type === "service_worker" && String(m.params.targetInfo.url).startsWith(origine) && !atasate.has(m.params.targetInfo.targetId)) {
          const tid = m.params.targetInfo.targetId; atasate.add(tid);
          /* ținta se socotește urmărită doar DUPĂ ce rețeaua ei a pornit (altfel „zero cereri” ar însemna „nu am văzut”, nu „nu au fost”) */
          brw.cdp("Target.attachToTarget", { targetId: tid, flatten: true }).then((r) => brw.cdp("Network.enable", {}, r.sessionId).then(() => { sesiuniSw.add(r.sessionId); })).catch(() => { atasate.delete(tid); });
        } else if (m.method === "Target.targetDestroyed") atasate.delete(m.params.targetId);
        else if (m.method === "Target.detachedFromTarget") sesiuniSw.delete(m.params.sessionId);
        else if (m.method === "Network.requestWillBeSent" && m.sessionId && sesiuniSw.has(m.sessionId)) { ultima = Date.now(); swCereri.push(m.params.request.url); }
      });
      await brw.cdp("Target.setDiscoverTargets", { discover: true });
    } catch { brw = null; }

    pag.ascult.push((m) => {
      if (m.method === "Network.requestWillBeSent") { ultima = Date.now(); cereri.set(m.params.requestId, { url: m.params.request.url, tip: m.params.type }); }
      else if (m.method === "Network.responseReceived") { ultima = Date.now(); const c = cereri.get(m.params.requestId) || {}; const r = m.params.response; Object.assign(c, { url: r.url, status: r.status, sw: !!r.fromServiceWorker, sursa: r.serviceWorkerResponseSource || "", disc: !!r.fromDiskCache }); cereri.set(m.params.requestId, c); }
      /* o cerere care nu a primit niciun răspuns (service worker-ul a dat eroare, rețeaua a căzut); cele anulate de navigare nu se pun */
      else if (m.method === "Network.loadingFailed" && !m.params.canceled) { const c = cereri.get(m.params.requestId); if (c) c.picat = true; }
      else if (m.method === "Page.loadEventFired") incarcat = true;
      else if (m.method === "Runtime.exceptionThrown") exceptii.push(String(m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || m.params.exceptionDetails.text).split("\n")[0].slice(0, 160));
    });
    await cdp("Page.enable"); await cdp("Network.enable"); await cdp("Runtime.enable");
    await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

    const linistit = async (maxMs = 25000) => { const t0 = Date.now(); while (Date.now() - t0 < maxMs) { if (incarcat && Date.now() - ultima > 1500) return true; await dorm(150); } return false; };
    async function deschide(nume, cum) {
      cereri = new Map(); incarcat = false; exceptii = []; swCereri = []; ultima = Date.now();
      const t0 = Date.now();
      await cum();
      const gata = await linistit();
      const perf = JSON.parse(await evalueaza(`(()=>{const n=performance.getEntriesByType('navigation')[0]||{};const r=performance.getEntriesByType('resource').filter(e=>/\\.(js|css)(\\?|$)/.test(e.name)&&!/\\/sw\\.js/.test(e.name));const m=document.querySelector('meta[name="app-version"]');return JSON.stringify({dcl:Math.round(n.domContentLoadedEventEnd||0),load:Math.round(n.loadEventEnd||0),codSosit:Math.round(Math.max(0,...r.map(e=>e.responseEnd))),html:m?m.content:'',antet:((document.getElementById('antetVersiune')||{}).textContent||'').slice(0,12),navTo:typeof navTo,tablo:typeof TabloBot,stapan:!!(navigator.serviceWorker&&navigator.serviceWorker.controller)})})()`));
      const toate = [...cereri.values()], c = toate.filter((x) => eCod(x.url)), sw = [...swCereri];
      const r = {
        nume, gata, ms: Date.now() - t0, ...perf,
        cod: c.length, dinCoaja: c.filter((x) => x.sw && x.sursa === "cache-storage").length, reteaPrinSw: c.filter((x) => x.sw && x.sursa === "network").length,
        direct: c.filter((x) => !x.sw).length, alteSurse: [...new Set(c.filter((x) => x.sw && !["cache-storage", "network"].includes(x.sursa)).map((x) => x.sursa || "?"))].join(","),
        pagina: toate.filter((x) => x.tip === "Document").map((x) => (x.sw ? "SW:" + x.sursa : "direct") + " " + x.status).join(" | "),
        api: toate.filter((x) => /\/api\//.test(x.url)).length, altele: toate.filter((x) => !eCod(x.url) && x.tip !== "Document" && !/\/api\//.test(x.url)).length,
        codPicat: c.filter((x) => x.picat || (x.status && x.status >= 400)).length, exceptii: exceptii.length, primaExceptie: exceptii[0] || "",
        // fonturile / pictogramele / manifestul care nu au ajuns în pagină (eroare sau fără răspuns)
        statice: toate.filter((x) => eStatic(x.url)).length, staticePicate: toate.filter((x) => eStatic(x.url) && (x.picat || (x.status && x.status >= 400))).length,
        // drumurile făcute de service worker însuși la server în timpul deschiderii (adevărul despre „câte cereri pleacă”)
        swNumarat: !!brw && sesiuniSw.size > 0, swRetea: sw.length, swReteaCod: sw.filter(eCod).length, swReteaStatice: sw.filter(eStatic).length, swReteaApi: sw.filter((u) => /\/api\//.test(u)).length,
      };
      randuri.push(r); spune(r);
      return r;
    }

    await deschide("prima vizită (fără service worker)", () => cdp("Page.navigate", { url: adresa }));
    for (let i = 0; i < 120 && !stapan; i++) { await dorm(500); stapan = await evalueaza("!!(navigator.serviceWorker&&navigator.serviceWorker.controller)").catch(() => false); }
    spune({ serviceWorker: stapan ? "stăpân pe pagină" : "NU a preluat pagina în 60 s" });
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
      indexPusLaLoc = true; spune({ indexPusLaLoc: true });
      await dorm(2500);
      await deschide("înapoi la versiunea service worker-ului", () => cdp("Page.reload", { ignoreCache: false }));
    }
    if (poza) { const s = await cdp("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(poza, Buffer.from(s.data, "base64")); spune({ poza }); }
    return { randuri, serviceWorker: stapan, indexPusLaLoc };
  })();
  lucru.catch(() => {});   /* după un termen depășit, lucrul rămas cade când se oprește browserul - să nu rămână o respingere netratată */
  let ceas = null;
  try {
    if (!(termenMs > 0)) return await lucru;
    return await Promise.race([lucru, new Promise((_, rau) => { ceas = setTimeout(() => rau(Error("măsurătoarea a depășit " + Math.round(termenMs / 1000) + " s")), termenMs); })]);
  } finally { if (ceas) clearTimeout(ceas); if (pag) pag.inchide(); if (brw) brw.inchide(); await curata(); }
}

export function tabel(randuri) {
  const linii = ["deschiderea".padEnd(58) + " " + "cod".padStart(5) + " " + "coajă".padStart(7) + " " + "rețea".padStart(7) + " " + "direct".padStart(6) + " " + "cod sosit".padStart(10) + " " + "load".padStart(8) + " " + "exc.".padStart(5) + " " + "SW→server: cod / statice / tot".padStart(32) + "  pagina · HTML · scripturi rulate"];
  for (const r of randuri) linii.push(r.nume.padEnd(58) + " " + String(r.cod).padStart(5) + " " + String(r.dinCoaja).padStart(7) + " " + String(r.reteaPrinSw).padStart(7) + " " + String(r.direct).padStart(6) + " " + (r.codSosit + " ms").padStart(10) + " " + (r.load + " ms").padStart(8) + " " + String(r.exceptii).padStart(5) + " " + (r.swNumarat ? r.swReteaCod + " / " + r.swReteaStatice + " / " + r.swRetea : "nenumărat").padStart(32) + "  " + r.pagina + " · " + r.html + " · " + (r.navTo === "function" && r.tablo !== "undefined" ? "da" : "NU (" + r.navTo + "/" + r.tablo + ")"));
  return linii.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = process.argv.slice(2), opt = (n, d) => { const i = arg.indexOf(n); return i >= 0 && arg[i + 1] ? arg[i + 1] : d; };
  let cod = 0;
  try {
    const r = await masoara({ adresa: arg[0], mapare: opt("--mapeaza", ""), nesigur: opt("--nesigur", ""), reincarcari: +opt("--reincarcari", "3"), poza: opt("--poza", ""), altaVers: opt("--alta-versiune", ""), spune: (x) => console.log(JSON.stringify(x)) });
    console.log("\n" + tabel(r.randuri));
  } catch (e) { cod = 1; console.log("PICA: " + (e && e.stack || e)); }
  process.exit(cod);
}
