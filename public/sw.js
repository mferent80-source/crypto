const CACHE="crypto-radar-v100-408";
const APP_SHELL=["/","/app.css","/app.js","/research-worker.js","/engine-contract.json","/manifest.webmanifest","/offline","/icon-192.png","/icon-512.png","/icon-maskable-512.png","/lib/latime.js","/lib/monede-bot.js","/lib/trend-puternic.js","/lib/semnale-aliniate.js","/lib/semnale-aliniate-ecran.js","/lib/agitate.js","/lib/agitate-ecran.js","/lib/latime-us.js","/lib/scor-zi.js","/lib/sectoare.js","/lib/macro.js","/lib/rezultate.js","/lib/asezare-paznic.js","/lib/futures-citire.js","/fonts/ibm-plex-sans-latin-400-normal.woff2","/fonts/ibm-plex-sans-latin-500-normal.woff2","/fonts/ibm-plex-sans-latin-600-normal.woff2","/fonts/ibm-plex-mono-latin-400-normal.woff2","/fonts/ibm-plex-mono-latin-500-normal.woff2","/fonts/ibm-plex-mono-latin-600-normal.woff2","/fonts/ibm-plex-sans-latin-ext-400-normal.woff2","/fonts/ibm-plex-sans-latin-ext-500-normal.woff2","/fonts/ibm-plex-sans-latin-ext-600-normal.woff2","/fonts/ibm-plex-mono-latin-ext-400-normal.woff2","/fonts/ibm-plex-mono-latin-ext-500-normal.woff2","/fonts/ibm-plex-mono-latin-ext-600-normal.woff2","/lib/grid-calcul.js","/lib/lumanari.js","/lib/grafic-bot.js","/lib/tablou-trend.js","/lib/risc-luna.js","/lib/risc-ecran.js","/lib/cont-intreg.js","/lib/verdicte.js","/lib/factori.js","/lib/disciplina.js","/lib/cont-grafice.js","/lib/cont-ecran.js","/lib/comportament-ecran.js","/lib/trade-zilei.js","/lib/trade-zilei-dovezi.js","/lib/trade-zilei-ecran.js","/lib/range-filter.js","/lib/range-filter-ecran.js","/lib/asezare-randuri.js","/lib/monte-simbol.js","/lib/monte-simbol-ecran.js","/lib/grid-sim.js","/lib/grid-sim-worker.js","/lib/grid-sim-ecran.js","/lib/carnet.js","/lib/carnet-grafice.js","/lib/carnet-ecran.js","/lib/sugestii-actiuni.js","/lib/sugestii-ecran.js","/lib/caiet.js","/lib/probe-ecran.js","/lib/curba-stop.js","/lib/conteaza.js","/lib/cap-margine.js","/lib/vremea-bot.js","/lib/salt.js","/lib/salt-ecran.js","/lib/salt-dovezi.js","/lib/salt-grafice.js","/data/salt-univers.json","/lib/valoare.js","/lib/busola.js","/lib/bot-semnal.js","/lib/pret-viu.js","/lib/miscare.js","/lib/grid-proba.js","/lib/perechi.js","/lib/grid-plan.js","/lib/profil-moneda.js","/lib/probabilitati.js","/lib/retea.js","/lib/arbori.js","/lib/dovada.js","/lib/asemanatoare.js","/lib/grid-jurnal.js","/lib/grid-umpleri.js","/lib/grid-clasament.js","/lib/grid-laborator.js","/lib/tablou-extra.js","/lib/tablou-banii.js","/lib/tablou-consilier.js","/lib/tablou-citire.js","/lib/tablou-kpi.js","/lib/tablou-mc.js","/lib/indicatori-bot.js","/lib/tv-note.js","/lib/regim-grid.js","/lib/acasa.js","/lib/acasa-ecran.js","/lib/scan.js","/lib/scan-dovezi.js","/lib/scan-ecran.js","/lib/alerte-ecran.js","/lib/alerte-registru.js","/lib/alerte-dovezi.js","/lib/alerte-grafice.js","/lib/jurnal-trade.js","/lib/statistica-trade.js","/lib/scor-sezon.js","/lib/jurnal-dovezi.js","/lib/jurnal-grafice.js","/lib/tema-devreme.js","/lib/text-ro.js","/lib/semnale-bot.js","/lib/consiliu.js","/lib/contrafactual.js","/lib/obiceiuri.js","/lib/tablou-bot.js","/lib/directie.js","/lib/alerte.js","/lib/scenariu.js","/lib/sfaturi.js","/lib/t212.js","/lib/calendar-bursa.js","/lib/actiuni-semnale.js","/lib/consilier.js","/lib/reveniri.js","/lib/idei.js","/lib/t212-ecran.js"];

// v100.401 (01.12.2026, el: „radar se încarcă foarte greu”): codul paginii din COAJĂ. Măsurat pe VPS: la fiecare deschidere pagina cerea
// serverului 111 fișiere de cod („rețeaua întâi” de mai jos) și nu pornea până nu primea răspuns la toate - 1,8 s cu serverul proaspăt pornit,
// 3,2–14,3 s când era ocupat. Acum:
//   - la instalare, fiecare fișier de cod (.js / .css) se ține și sub o cheie curată ?coaja=<versiune>, scrisă DOAR atunci (și la prima
//     cerere a unei pagini la zi, dacă lipsea); „rețeaua întâi” scrie doar copia obișnuită, deci coaja nu se amestecă cu altă versiune;
//   - la navigare, versiunea paginii se citește din <meta name="app-version"> al HTML-ului adus din rețea și se ține minte pe clientul ei;
//   - codul vine din coajă DOAR pentru pagina care are exact versiunea service worker-ului. Altă versiune (livrare nouă, SW-ul vechi încă
//     stăpân), client necunoscut (SW repornit, worker), fără rețea ⇒ ca până acum: rețeaua întâi, cache-ul doar rezervă;
//   - pe 127.0.0.1 / localhost nu se schimbă nimic: acolo se lucrează, iar fișierele se schimbă sub aceeași versiune.
// Ține doar cât „aceeași versiune ⇒ același cod”: scripts/garda-versiune-pagina.mjs o cere la livrare. Ctrl+F5 ocolește service worker-ul.
const VERSIUNE_SW=CACHE.replace("crypto-radar-","").replace(/-(\d+)$/,".$1");
const LOCAL=/^(localhost|127\.0\.0\.1|\[::1\])$/.test(self.location.hostname||"");
const PAGINI_MAX=30;
const pagini=new Map();
function eCod(cale){return /\.(js|css)$/.test(cale)}
// v100.402: fonturile, pictogramele și manifestul sunt la fel de legate de versiune ca și codul (garda versiunii le cuprinde)
function eStatic(cale){return /\.(woff2|png|webmanifest)$/.test(cale)}
function cheieCoaja(cale){return cale+"?coaja="+VERSIUNE_SW}
function versiuneDinHtml(t){const m=/<meta\b[^>]*\bname=["']app-version["'][^>]*>/i.exec(String(t||""));const c=m&&/\bcontent=["']([^"']*)["']/i.exec(m[0]);return c?c[1]:""}
// doar capul paginii (eticheta stă în primul KB, păzit de proba v100.401); restul fluxului nu se mai citește
async function versiuneDinRaspuns(res){
  try{
    const r=res.body.getReader(),d=new TextDecoder();let t="";
    while(t.length<4096){const x=await r.read();if(x.done)break;t+=d.decode(x.value,{stream:true});if(/name=["']app-version["'][^>]*>/i.test(t))break}
    r.cancel().catch(()=>{});
    return versiuneDinHtml(t)
  }catch{return ""}
}
function tineMinte(id,versiune){pagini.set(id,versiune);while(pagini.size>PAGINI_MAX)pagini.delete(pagini.keys().next().value)}

// v100.396 (I-952, auditul 26.11): instalarea cu REVALIDARE (cache:"no-cache": serverul dă ETag + must-revalidate ⇒ fișierele neschimbate vin 304,
// nu cele ~6,3 MB la fiecare versiune) și STRICTĂ: un fișier lipsă ⇒ instalarea pică, SW-ul vechi rămâne întreg și se reîncearcă la următoarea
// verificare (înainte: acceptată și cu UN singur fișier venit ⇒ copie amestecată pentru fără rețea).
self.addEventListener("install",event=>{
  event.waitUntil(caches.open(CACHE).then(async cache=>{
    const results=await Promise.allSettled(APP_SHELL.map(async url=>{const r=await fetch(url,{cache:"no-cache"});if(!r.ok)throw Error(`${url} ${r.status}`);if(!LOCAL&&(eCod(url)||eStatic(url)))await cache.put(cheieCoaja(url),r.clone()).catch(()=>{});await cache.put(url,r)}));
    const rele=results.filter(x=>x.status==="rejected");if(rele.length)throw Error("PWA shell incomplet ("+rele.length+" din "+APP_SHELL.length+"): "+rele.slice(0,3).map(x=>String(x.reason&&x.reason.message||x.reason)).join("; "));return results
  }));
});

self.addEventListener("activate",event=>{
  event.waitUntil(
    caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener("message",event=>{
  if(event.data&&event.data.type==="SKIP_WAITING")self.skipWaiting();
});

self.addEventListener("fetch",event=>{
  const req=event.request;
  if(req.method!=="GET")return;
  const url=new URL(req.url);

  // v41: API responses are always network-only. Never serve stale market/account/history failures from Cache Storage.
  if(url.origin===self.location.origin && url.pathname.startsWith("/api/")){
    event.respondWith(fetch(req));
    return;
  }

  // v100.173 / v100.174 (auditul Opus + revizia): doar un răspuns BUN înlocuiește copia aplicației (un 502 de la tunel o suprascria); la ≥500
  // sau fără rețea se servește copia. Fără limită de timp: o copie de HTML vechi lângă JS nou (rețeaua întâi) ar strica pagina.
  if(req.mode==="navigate"){
    event.respondWith((async()=>{
      const copia=async()=>(await caches.match("/"))||(await caches.match("/offline"));   // v100.196: cheile fără redirecționare (308)
      let res;
      try{res=await fetch(req)}catch{return copia()}
      if(res&&res.ok){const copy=res.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put("/",copy)).catch(()=>{}))}
      // v100.401: versiunea paginii aduse din rețea, ținută minte pe clientul ei ÎNAINTE să plece răspunsul (cererile de cod vin după el)
      if(!LOCAL&&res&&res.ok&&event.resultingClientId)tineMinte(event.resultingClientId,versiuneDinRaspuns(res.clone()));
      if(res&&res.status>=500){const c=await caches.match("/");if(c)return c}
      return res;
    })());
    return;
  }

  // v74.6: codul (app.js, lib/*, app.css, worker-ul, contractul) e network-first,
  // ca index.html. Cache-first servea JS VECHI sub HTML NOU (badge nou, reparatii
  // lipsa) pana la a doua reincarcare. Cache-ul ramane doar rezerva fara retea.
  if(url.origin===self.location.origin&&(url.pathname.startsWith("/lib/")||/\.(js|css|json)$/.test(url.pathname))){
    const tine=(res,cheie)=>{const copy=res.clone();caches.open(CACHE).then(cache=>cache.put(cheie,copy)).catch(()=>{})};
    const dinRetea=cheieInPlus=>fetch(req).then(res=>{
        if(res&&res.ok){tine(res,req);if(cheieInPlus)tine(res,cheieInPlus)}
        return res
      }).catch(async()=>(await caches.match(req))||Response.error());
    // v100.401: din coajă doar codul unei pagini a cărei versiune o știu (navigarea ei a trecut pe aici) și e exact a mea.
    // Worker-ele rămân întregi pe drumul vechi: importScripts dinăuntrul lor are alt client (necunoscut) și vine din rețea, deci un
    // worker luat din coajă ar putea rula, în fereastra unei livrări, cu biblioteci de altă versiune (Simulatorul, Monte Carlo).
    const eWorker=req.destination==="worker"||req.destination==="sharedworker";
    const stiuta=!LOCAL&&!eWorker&&eCod(url.pathname)&&event.clientId?pagini.get(event.clientId):null;
    if(!stiuta){event.respondWith(dinRetea(null));return}
    event.respondWith((async()=>{
      if(await stiuta!==VERSIUNE_SW)return dinRetea(null);
      const cheie=cheieCoaja(url.pathname);
      const dinCoaja=await caches.open(CACHE).then(cache=>cache.match(cheie)).catch(()=>null);
      return dinCoaja||dinRetea(cheie)
    })());
    return;
  }

  if(url.origin===self.location.origin){
    const caPanaAcum=()=>
      caches.match(req).then(cached=>{
        const network=fetch(req).then(res=>{
          if(res&&res.ok){const copy=res.clone();caches.open(CACHE).then(cache=>cache.put(req,copy)).catch(()=>{})}
          return res
        }).catch(()=>cached);
        return cached||network
      });
    // v100.402: fonturile, pictogramele și manifestul unei pagini la zi vin din coajă, fără cererea de împrospătare din spate. Până acum
    // veneau pe loc din cache, dar fiecare mai făcea și un drum la server la fiecare deschidere (vreo 15, cu serverul ocupat în timpul ăsta).
    const stiutaStatic=!LOCAL&&eStatic(url.pathname)&&event.clientId?pagini.get(event.clientId):null;
    if(!stiutaStatic){event.respondWith(caPanaAcum());return}
    event.respondWith((async()=>{
      if(await stiutaStatic===VERSIUNE_SW){const staticDinCoaja=await caches.open(CACHE).then(cache=>cache.match(cheieCoaja(url.pathname))).catch(()=>null);if(staticDinCoaja)return staticDinCoaja}
      return caPanaAcum()
    })());
  }
});


self.addEventListener("push",event=>{
  let data={};try{data=event.data?event.data.json():{}}catch{data={body:event.data?event.data.text():""}}
  const title=data.title||"Crypto Radar";
  const options={
    body:data.body||"Ai o actualizare nouă.",
    icon:"/icon-192.png",
    badge:"/icon-192.png",
    tag:data.tag||"crypto-radar-alert",
    renotify:!!data.renotify,
    data:{url:data.url||"/?panel=alerts"}
  };
  event.waitUntil(self.registration.showNotification(title,options));
});
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  const url=event.notification?.data?.url||"/?panel=alerts";
  event.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(list=>{
    for(const c of list){if("focus" in c){c.navigate(url).catch(()=>{});return c.focus()}}
    return clients.openWindow?clients.openWindow(url):null
  }));
});
