// Istoricul botului pastrat pe SERVERUL DE ACASA (KV local al lui wrangler,
// legat cu --kv ISTORIC de lansator). Il scrie colectorul (scripts/colector.mjs)
// o data pe minut, cat PC-ul e pornit; il citeste Tabloul, ca verdictul si
// dovada sa nu mai porneasca de la zero la fiecare deschidere.
// Pe pagina publicata (Cloudflare) nu exista ISTORIC -> 503 cu motiv, iar
// Tabloul ramane pe istoricul din browser.
import {requireApiAuth,authErrorResponse,sameOrigin} from "../_shared/auth.js";
import {uneste,FORMA_ARHIVA,ARHIVA_MAX} from "../_shared/boti-arhiva.js";
import {peCheie} from "../_shared/serializare.js";   // audit 19.10: get+put pe rand, pe cheie
import {citesteCorp} from "../_shared/corp-limitat.js";   // v100.272 (ideile auditului 29.10): plafonul corpului ÎNAINTE de citirea întreagă
import {plafonIstoricBot} from "../_shared/plafon-corp.js";   // v100.276: plafonul pe acțiune, același tabel ca în colector

const H={"content-type":"application/json","cache-control":"no-store"};
const json=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:H});
const PASTRARE_MS=7*24*3600000;
// v100.259 (auditul 23.10): alertele se țin 7 zile; plafonul e doar de siguranță. Mărimea: o alertă plină (titlu 200 + mesaj 600 de semne,
// diacritice pe 2 octeți) are ~2 KB ⇒ 3000 ≈ 6 MB în cel mai rău caz (obișnuit ~0,5 KB ⇒ ~1,5 MB), sub limita de 25 MB a unei valori KV.
// Pe viu (23.10) erau ~320 de alerte pe zi, cele mai multe grile ⇒ cele importante încap lejer în 7 zile.
export const ALERTE_MAX=3000,ALERTE_GRILA_MAX=300,ALERTE_GRILA_GET=100;
// v100.259 (auditul 23.10, punctul 10): plafonul de 3000 tăia ORICE (și în ordinea cheilor obiectului, nu după vârstă - id-urile numerice
// trec în față), iar cu arhiva la 2343 de boți, peste 3000 roata „de făcut” reîncepea. Acum: cei cu verdict cel mult maxReal (cei mai vechi
// ies), „fara-date” (~130 de octeți) până la maxTot = ARHIVA_MAX; peste total ies întâi „fara-date” cei mai vechi, după `la`.
// Mărimea în cel mai rău caz: 20.000 × ~0,13 KB + 3000 × ~1,7 KB ≈ 7,6 MB, sub limita de 25 MB a unei valori KV.
export const CF_REALI_MAX=3000;
export function taieContrafactual(m,maxReal=CF_REALI_MAX,maxTot=ARHIVA_MAX){
  const dupaLa=(a,b)=>(nr(m[a]&&m[a].la)||0)-(nr(m[b]&&m[b].la)||0),fd=[],reali=[];
  for(const id of Object.keys(m))(m[id]&&m[id].nivel==="fara-date"?fd:reali).push(id);
  fd.sort(dupaLa);reali.sort(dupaLa);
  while(reali.length>maxReal)delete m[reali.shift()];
  let peste=fd.length+reali.length-maxTot;
  while(peste>0&&fd.length){delete m[fd.shift()];peste--}
  while(peste>0&&reali.length){delete m[reali.shift()];peste--}
  return m;
}
const CAMPURI=["perechi","pretPerp","profitNet","comisioane","gridProfitBrut","investit","profitTotal","distantaLichidarePct","gridJos","gridSus"];   /* v100.374: marginile din clipa punctului (gridul se poate muta la același bot) */
// Lipsa ramane null (Number(null) ar da 0, iar un 0 in istoric ar minti).
const nr=v=>{if(typeof v==="number")return Number.isFinite(v)?v:null;if(typeof v!=="string"||!v.trim())return null;const x=Number(v);return Number.isFinite(x)?x:null};
/* v100.399 (I-976…I-978): rezumatul bilanțului „Agitate acum” vine de la colector și ajunge pe pagină ⇒ se ține doar ce e sigur: numere finite,
   true / false, null, șiruri scurte fără marcaj (date, coduri de verdict, simboluri), liste de cel mult 40, obiecte de cel mult 24 de chei
   simple, 4 trepte adâncime. Peste 6.000 de octeți nu se ține deloc (aprinderile rămân). Pagina îl mai trece o dată prin propriile gărzi. */
function curataBilant(v,adanc){
  if(v===null||typeof v==="boolean")return v;
  if(typeof v==="number")return Number.isFinite(v)?v:undefined;
  if(typeof v==="string")return /^[A-Za-z0-9 ._\/:\-]{1,24}$/.test(v)?v:undefined;
  if(typeof v!=="object"||adanc>4)return undefined;
  if(Array.isArray(v)){const l=[];for(const x of v.slice(0,40)){const c=curataBilant(x,adanc+1);if(c!==undefined)l.push(c)}return l}
  const out={};let n=0;for(const k of Object.keys(v)){if(n>=24)break;if(!/^[A-Za-z0-9]{1,16}$/.test(k))continue;const c=curataBilant(v[k],adanc+1);if(c!==undefined){out[k]=c;n++}}
  return out}
const BILANT_MAX=6000;
const idBot=v=>String(v||"").replace(/[^A-Za-z0-9_-]/g,"").slice(0,64);
const simbolKv=v=>String(v||"").toUpperCase().replace(/[^A-Z0-9_]/g,"").slice(0,40);
// v100.45 (pachetul 1): profilul monedei - 21 de cuantile pe 24 h si 12 h (jos/sus), toate si pe ultimele 30 de zile
const q21=a=>Array.isArray(a)&&a.length===21&&a.every(x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=100)?a.slice():null;   // revizia 01.10: BR avea 231% pe 24 h; un pump nu blocheaza profilul
function curataDistributie(d){if(!d||typeof d!=="object")return null;const jos=q21(d.jos),sus=q21(d.sus);return jos&&sus?{jos,sus,n:nr(d.n),nIndep:nr(d.nIndep)}:null}

// v100.85 (reveniri + short): starea de revenire a monedei din clasament - numere sau null, `revine` strict boolean
// v100.346: vocabularul verdictului calculat (scripts/lib/verdict-ferestre.mjs) - altul decât etichetele vechi ale dovezilor (fără „la fel, prea puține cazuri”)
const VF_VERDICTE=new Set(["prea devreme","mai bine","mai slab","n-am aflat"]);
function curataRevenire(r){return r&&typeof r==="object"?{cadere:nr(r.cadere),deLaMin:nr(r.deLaMin),zileDeLaMin:nr(r.zileDeLaMin),revine:r.revine===true}:null}
function curata(x){
  if(!x||typeof x!=="object")return null;
  // o intrare din viitor n-ar mai expira niciodata
  const t=nr(x.t);if(t===null||t<=0||t>Date.now()+5*60000)return null;
  const out={t};for(const k of CAMPURI)out[k]=nr(x[k]);
  return out;
}
async function citesteLista(env,bot){try{const v=JSON.parse(await env.ISTORIC.get("ist:"+bot)||"[]");return Array.isArray(v)?v:[]}catch{return []}}
async function citesteConfig(env){try{return JSON.parse(await env.ISTORIC.get("config")||"null")}catch{return null}}
// v100.175 (auditul Opus, M20): lista KV dă cel mult 1000 de chei pe pagină ⇒ se urmează cursorul (ca la deciziiBoti)
// v100.272 (ideile auditului 29.10): ultimulPlan / planuri citeau fiecare cheie „plan:” (un get pe bot, sute la fiecare cerere). Planul scris de acum
// vine în metadatele din listă; doar cheile scrise înainte (fără metadate) se mai citesc una câte una.
async function planDinCheie(env,k){const m=k&&k.metadata;if(m&&typeof m==="object"&&nr(m.la)>0)return m;try{return JSON.parse(await env.ISTORIC.get(k.name)||"null")}catch{return null}}
async function toateCheile(env,prefix){const out=[];let cursor=null;do{const l=await env.ISTORIC.list(cursor?{prefix,cursor}:{prefix});for(const k of (l&&l.keys)||[])out.push(k);cursor=l&&!l.list_complete&&l.cursor?l.cursor:null}while(cursor&&out.length<20000);return out}
// v100.196 (auditul sever, statistica 🟡2): testele bilanțurilor (ADX, becuri) pentru registrul Benjamini–Hochberg - înainte serverul le arunca
// și registrul avea doar verdictele + obiceiurile. Curățate: nume ≤ 120, p și diferența numere sau null, verdictul text scurt.
function testeCurate(l){return (Array.isArray(l)?l:[]).slice(0,20).filter(x=>x&&typeof x==="object"&&typeof x.nume==="string"&&x.nume.trim()).map(x=>({nume:x.nume.slice(0,120),p:nr(x.p),difMed:nr(x.difMed),verdict:typeof x.verdict==="string"?x.verdict.slice(0,30):null}))}
const faraKv=()=>json({error:"ISTORIC_DOAR_ACASA",detail:"Istoricul de pe server merge doar pe serverul de acasă (PORNESTE-CRYPTO-RADAR.bat)."},503);

export async function onRequestGet({request,env}){
  const auth=await requireApiAuth(request,env,"istoric-read",300,1200);if(!auth.ok)return authErrorResponse(auth,H);
  if(!env.ISTORIC?.get)return faraKv();
  return istoricGet(request,env)}
// v100.336 (revizia): citirile, după autentificare - pachetul le cheamă de aici, fără să treacă de 11 ori prin parolă și prin limitarea cererilor (KV neatomic)
async function istoricGet(request,env){
  const u=new URL(request.url),action=u.searchParams.get("action")||"citeste";
  // v100.336 (I-867): pachetul paginii Piața azi - o singură cerere cu ce ține serverul de la colector. Fiecare parte = răspunsul EXACT al cererii ei
  // (aceeași funcție, chemată aici, după o singură autentificare). O parte care pică își spune eroarea, celelalte rămân; pagina cade pe cererea ei doar pentru ea.
  if(action==="pachet"){const PARTI=["clasament","piata","cont","contZile","config","sugestii","verdicteCalibrare","trend12","sectoareTop","latime","largimeCrypto"],parti={};
    await Promise.all(PARTI.map(async a=>{try{const q=new URL(u.toString());q.search="";q.searchParams.set("action",a);if(a==="sugestii")q.searchParams.set("scurt","1");const r=await istoricGet(new Request(q.toString(),{headers:request.headers}),env);parti[a]=r.ok?await r.json():{eroare:"HTTP "+r.status}}catch(e){parti[a]={eroare:String(e&&e.message||e).slice(0,160)}}}));
    return json({la:Date.now(),parti})}
  if(action==="config")return json({config:await citesteConfig(env)});
  // v100.25: arhiva botilor inchisi (toata istoria Pionex), stransa de colector; ?la=<ultima vazuta> -> fara lista daca nu s-a schimbat
  /* revizia reparațiilor (22.11, N1): `citit:false` = cheia n-a putut fi citită (nu „arhiva e goală”) - colectorul nu o ia atunci drept arhivă venită */
  if(action==="botiInchisi"){let a=null,citit=true,tA=null;try{tA=await env.ISTORIC.get("botiInchisi")}catch{citit=false}try{a=JSON.parse(tA||"null")}catch{a=null;citit=false}
    // v100.26: „completa” doar pe forma de acum (una veche are toti botii, dar fara suma pusa reala - se reface)
    const boti=a&&Array.isArray(a.boti)?a.boti:[],la=a&&nr(a.la)||null,forma=a&&nr(a.forma)||1,complet=!!(a&&a.complet)&&forma===FORMA_ARHIVA;
    if(la&&nr(u.searchParams.get("la"))===la)return json({la,complet,forma,n:boti.length,neschimbat:true,citit});
    return json({la,complet,forma,n:boti.length,boti,citit})}
  // v79 F3: clasamentul "pe care monede pornesc grid acum?", scris de colector o data pe ora
  if(action==="clasament"){let c=null,st=null;try{c=JSON.parse(await env.ISTORIC.get("clasament")||"null")}catch{c=null}try{st=JSON.parse(await env.ISTORIC.get("clasament:stare")||"null")}catch{st=null}return json({clasament:c,stare:st})}   /* v100.276: + starea turelor (de ce lipsește) */
  // v79.1: alertele colectorului (fara ntfy) - cele mai noi primele
  if(action==="raport"){let r=null;try{r=JSON.parse(await env.ISTORIC.get("raport")||"null")}catch{r=null}return json({raport:r})}
  // v100.266 (F7): rezumatul probei futures pe date noi (scris de colector o dată pe oră) - pentru cartela de pe pagina Futures
  if(action==="futuresProba"){let r=null;try{r=JSON.parse(await env.ISTORIC.get("futures-proba")||"null")}catch{r=null}return json({futuresProba:r})}
  // v100.166 (12.10, Weekly Review mutat in raport): „Săptămâna pieței” de duminica, salvata de colector ca Jurnalul s-o arate
  if(action==="raportPiata"){let r=null;try{r=JSON.parse(await env.ISTORIC.get("raport:piata")||"null")}catch{r=null}return json({raport:r})}
  /* v100.359: „v” = amprenta FNV-1a a textului din KV; pagina o trimite înapoi ⇒ aceeași versiune = „neschimbat” (369 KB economisiți la fiecare reîmprospătare) */
  if(action==="contrafactual"){const s=await env.ISTORIC.get("contrafactual")||"{}";let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}const v=s.length.toString(36)+"-"+h.toString(36);
    if(u.searchParams.get("v")===v)return json({v,neschimbat:true});let m={};try{m=JSON.parse(s)}catch{m={}}return json({v,contrafactual:m&&typeof m==="object"?m:{}})}
  if(action==="semnale"){const bot=idBot(u.searchParams.get("bot"));if(!bot)return json({error:"Lipseste bot"},400);let v=null;try{v=JSON.parse(await env.ISTORIC.get("semnale:"+bot)||"null")}catch{v=null}return json({bot,semnale:v})}
  if(action==="plan"){const bot=idBot(u.searchParams.get("bot"));if(!bot)return json({error:"Lipseste bot"},400);let p=null;try{p=JSON.parse(await env.ISTORIC.get("plan:"+bot)||"null")}catch{p=null}return json({bot,plan:p})}
  if(action==="laborator"){let c=null;try{c=JSON.parse(await env.ISTORIC.get("laborator")||"null")}catch{c=null}return json({laborator:c})}
  // v100.43 (I-466): increderea fiecarui sfat, adunata de colector pe toti botii
  if(action==="decizie"){const bot=idBot(u.searchParams.get("bot"));if(!bot)return json({error:"Lipseste bot"},400);let l=[];try{l=JSON.parse(await env.ISTORIC.get("decizii:"+bot)||"[]")}catch{l=[]}return json({bot,decizii:Array.isArray(l)?l:[]})}
  // revizia 01.10 (I5): toti botii care au decizii (si cei inchisi de mult) - socoteala nu mai uita deciziile vechi
  if(action==="deciziiBoti"){const boti=[];let cursor=null;try{do{const l=await env.ISTORIC.list(cursor?{prefix:"decizii:",cursor}:{prefix:"decizii:"});for(const k of (l&&l.keys)||[])boti.push(k.name.slice(8));cursor=l&&!l.list_complete&&l.cursor?l.cursor:null}while(cursor)}catch{}return json({boti})}
  if(action==="deciziiSocoteala"){let c=null;try{c=JSON.parse(await env.ISTORIC.get("decizii-socoteala")||"null")}catch{c=null}return json({socoteala:c})}
  // v100.54 (actiunile T212, pachetul 3): jurnalul Consilierului pe ticker, lista tickerelor cu jurnal, socoteala pe motiv si lei
  if(action==="semneAct"){const tk=idBot(u.searchParams.get("bot"));if(!tk)return json({error:"Lipseste bot"},400);let l=[];try{l=JSON.parse(await env.ISTORIC.get("semnale-act:"+tk)||"[]")}catch{l=[]}return json({bot:tk,log:Array.isArray(l)?l:[]})}
  if(action==="semneActLista"){const t=[];let cursor=null;try{do{const l=await env.ISTORIC.list(cursor?{prefix:"semnale-act:",cursor}:{prefix:"semnale-act:"});for(const k of (l&&l.keys)||[])t.push(k.name.slice(12));cursor=l&&!l.list_complete&&l.cursor?l.cursor:null}while(cursor)}catch{}return json({tickere:t})}
  if(action==="socotealaAct"){let c=null;try{c=JSON.parse(await env.ISTORIC.get("socoteala-actiuni")||"null")}catch{c=null}return json({la:c&&c.la||null,peCod:c&&c.peCod||{}})}
  // v100.51 (I-477): estimarile de perechi pe bot (colectorul, o data pe bot) si corectia pe moneda (de la 10 boti)
  /* v100.404 (I-993 (1), 05.12, el: „fa tot”): o eroare la citirea KV sau un JSON stricat dădeau tot {est:{}} ⇒ colectorul pornea de la zero și primul
     POST ștergea estimările adunate în săptămâni. Acum, ca la botiInchisi (N1): necitit ⇒ citit:false; cheia lipsă sau pachetul gol ⇒ gol:true */
  if(action==="perechiEst"){let t;try{t=await env.ISTORIC.get("perechi-est")}catch{return json({est:{},citit:false})}if(t===null||t===undefined)return json({est:{},citit:true,gol:true});
    let e=null;try{e=JSON.parse(t)}catch{e=null}if(!e||typeof e!=="object"||Array.isArray(e))return json({est:{},citit:false});return json(Object.keys(e).length?{est:e,citit:true}:{est:{},citit:true,gol:true})}
  if(action==="perechiCorectie"){let c={};try{c=JSON.parse(await env.ISTORIC.get("perechi-corectie")||"{}")}catch{c={}}return json({corectie:c&&typeof c==="object"?c:{}})}
  if(action==="cons"){const bot=idBot(u.searchParams.get("bot"));if(!bot)return json({error:"Lipseste bot"},400);let c=null;try{c=JSON.parse(await env.ISTORIC.get("cons:"+bot)||"null")}catch{c=null}return json({bot,cons:c})}
  if(action==="prob"){const bot=idBot(u.searchParams.get("bot"));if(!bot)return json({error:"Lipseste bot"},400);let p=null;try{p=JSON.parse(await env.ISTORIC.get("prob:"+bot)||"null")}catch{p=null}return json({bot,prob:p})}
  if(action==="calibrare"){let c=null;try{c=JSON.parse(await env.ISTORIC.get("calibrare")||"null")}catch{c=null}return json({calibrare:c})}
  if(action==="cazuri"){let c=null;try{c=JSON.parse(await env.ISTORIC.get("cazuri")||"null")}catch{c=null}return json({cazuri:c})}
  // v100.113: riscul boților și al acțiunilor + comportamentul (RiscLuna.raport, scris de colector o dată pe zi)
  if(action==="risc"){let r=null;try{r=JSON.parse(await env.ISTORIC.get("risc")||"null")}catch{r=null}return json({risc:r})}
  // v100.176 (contul întreg): raportul colectorului (valoare, risc, corelații, stres, reconciliere, randament) și valoarea pe zile
  if(action==="cont"){let r=null;try{r=JSON.parse(await env.ISTORIC.get("cont:raport")||"null")}catch{r=null}return json({cont:r})}
  if(action==="comportament"){let r=null;try{r=JSON.parse(await env.ISTORIC.get("comportament:raport")||"null")}catch{r=null}return json({comportament:r})}   /* v100.286: pagina Comportament (raportul colectorului) */
  // v100.177 (jurnalul verdictelor): verdictele ținute minte și calibrarea lor (cu registrul testelor și corecția pentru teste multiple)
  if(action==="verdicte"){let l=[];try{l=JSON.parse(await env.ISTORIC.get("verdicte:jurnal")||"[]")}catch{l=[]}return json({verdicte:Array.isArray(l)?l:[]})}
  if(action==="verdicteCalibrare"){let c=null;try{c=JSON.parse(await env.ISTORIC.get("verdicte:calibrare")||"null")}catch{c=null}return json({calibrare:c})}
  /* v100.341 (I-878): bilanțul pe viu al notei TradingView și al verdictului Radarului, trimis de colector (jurnalul lui, pe zile) */
  if(action==="notaTv"){let c=null;try{c=JSON.parse(await env.ISTORIC.get("nota-tv:bilant")||"null")}catch{c=null}return json({bilant:c})}
  // v100.178: volatilitatea opțiunilor (DVOL), sectorul unui simbol / universul SUA, topul pe sectoare (Sugestii)
  if(action==="dvol"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("piata:dvol")||"null")}catch{v=null}return json({dvol:v})}
  if(action==="sectoareTop"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("sugestii:sectoare")||"null")}catch{v=null}return json({sectoare:v})}
  // v100.190: „Trend 12 luni” — clasamentul robotului din premarket_scanner, pus de colector o dată pe zi (tura-trend.mjs)
  if(action==="trend12"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("sugestii:trend12")||"null")}catch{v=null}return json({trend:v})}
  if(action==="gridJurnal"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("grid:jurnal")||"null")}catch{v=null}return json(v&&typeof v==="object"?v:{jurnal:[],hartie:[],ignorati:[],sterse:[]})}   /* v100.349: jurnalul + hârtia gridului, aceleași pe telefon și PC */
  /* v100.358 (Jurnal de trade, el: „notițele pe server”): notițele de la fiecare trade, aceleași pe telefon și pe PC - {id:{t:text,m:ms}}, text gol = ștearsă */
  if(action==="jtNote"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("jurnal:note")||"null")}catch{v=null}return json(v&&typeof v==="object"&&v.note&&typeof v.note==="object"?v:{la:null,note:{}})}
  if(action==="fise"){let v=[];try{v=JSON.parse(await env.ISTORIC.get("grid:fise")||"[]")}catch{v=[]}return json({fise:Array.isArray(v)?v:[]})}   /* v100.349: fișele gridului notate (colectorul le judecă pe 1 minut) */
  if(action==="fiseUrmarire"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("grid:fiseUrmarire")||"null")}catch{v=null}return json({urmarire:v})}
  /* v100.351 (ideea 3): verdictele Simulatorului pentru un bot nou - notele (colectorul le judecă) și raportul */
  if(action==="simNote"){let v=[];try{v=JSON.parse(await env.ISTORIC.get("sim:note")||"[]")}catch{v=[]}return json({note:Array.isArray(v)?v:[]})}
  if(action==="simUrmarire"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("sim:urmarire")||"null")}catch{v=null}return json({urmarire:v})}
  if(action==="probaGrid"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("sugestii:probaGrid")||"null")}catch{v=null}return json({proba:v})}   /* v100.344: proba gridului (lista vs întâmplarea) */
  // v100.308: „📉 După o cădere mare (în probă)” — căderile de ieri pe Binance (cu etichetele A / B / C) + urmărirea înainte, puse de colector o dată pe zi (tura-caderi.mjs)
  if(action==="caderi"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("sugestii:caderi")||"null")}catch{v=null}return json({caderi:v})}
  // v100.311: „🎯 Direcția pe 7 zile (în probă)” — primele 10 monede Pionex cu direcția M1 / M2 și probabilitatea + urmărirea la 7 zile (tura-directie.mjs)
  if(action==="directie"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("sugestii:directie")||"null")}catch{v=null}return json({directie:v})}
  if(action==="oscilo"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("sugestii:oscilo")||"null")}catch{v=null}return json({oscilo:v})}   /* v100.353: Oscilo (în probă) */
  if(action==="semnaleRegistru"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("semnale:registru")||"null")}catch{v=null}return json({registru:v})}   /* v100.396 (I-958): boții de semnal pe viu */
  if(action==="deschideri"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("deschideri")||"null")}catch{v=null}return json({deschideri:v&&typeof v==="object"?v:{}})}   /* v100.396 (I-955): contorul de pagini, pe aparat */
  if(action==="alerteRegistru"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("alerte:registru")||"null")}catch{v=null}return json({registru:v})}   /* v100.367: registrul alertelor (rezumatul colectorului) */
  /* v100.374 (I-898 + I-908): drumul botului - `brut` = lista `ist:<bot>` întreagă (rămâne în KV și după închidere; `citeste` o taie după timp),
     `rarit` = copia de păstrat (`drum:<bot>`, pusă de tura probei marginii); bilanțul probei marginii pentru pagina Probe */
  if(action==="drum"){const bot=idBot(u.searchParams.get("bot"));if(!bot)return json({error:"Lipseste bot"},400);let r=null,brut=null,citit=true;
    /* `citit:false` = KV-ul n-a putut fi citit (nu „botul n-are drum”): tura probei nu-l trece atunci ca judecat */
    try{r=JSON.parse(await env.ISTORIC.get("drum:"+bot)||"null");if(u.searchParams.get("brut")!=="0"){const v=JSON.parse(await env.ISTORIC.get("ist:"+bot)||"[]");brut=Array.isArray(v)?v:[]}}catch{citit=false}
    return json({bot,brut,rarit:r,citit})}
  /* revizia reparațiilor (22.11, N7): `citit:false` = cheia n-a putut fi citită - tura cu starea pierdută nu ia asta drept „niciun verdict înghețat” */
  if(action==="probaMargine"){let v=null,citit=true,t=null;try{t=await env.ISTORIC.get("proba:margine")}catch{citit=false}try{v=JSON.parse(t||"null")}catch{v=null}return json({probaMargine:v,citit})}
  if(action==="probaTimp"){let v=null,citit=true,t=null;try{t=await env.ISTORIC.get("proba:timp")}catch{citit=false}try{v=JSON.parse(t||"null")}catch{v=null}return json({probaTimp:v,citit})}   /* v100.377: „închid după 4 ore pe minus” */
  if(action==="probaPierdere"){let v=null,citit=true,t=null;try{t=await env.ISTORIC.get("proba:pierdere")}catch{citit=false}try{v=JSON.parse(t||"null")}catch{v=null}return json({probaPierdere:v,citit})}   /* v100.377: „închid la −5% din sumă” */
  if(action==="treiLaRand"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("proba:treiLaRand")||"null")}catch{v=null}return json({treiLaRand:v})}   /* v100.360: proba „3 pierderi la rând = gata ziua” */
  // v100.312 (I-843): caietul de păreri judecate - lista (o scrie pagina) + judecățile (le scrie colectorul, tura-pareri.mjs), pe chei separate
  if(action==="pareri"){let l,j;try{l=JSON.parse(await env.ISTORIC.get("pareri:lista")||"[]");j=JSON.parse(await env.ISTORIC.get("pareri:judecate")||"{}")}catch{return json({error:"caietul nu s-a putut citi acum"},503)}if(!Array.isArray(l)||!j||typeof j!=="object"||Array.isArray(j))return json({error:"caietul nu s-a putut citi acum"},503);return json({pareri:l,judecate:j})}   /* revizia: la o eroare de citire 503, nu gol - colectorul ar fi șters judecățile */
  // v100.312: stadiul probei A (Trade-ul zilei) pentru pagina Probe - îl pune colectorul după tura probei A
  if(action==="probaA"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("sugestii:probaA")||"null")}catch{v=null}return json({probaA:v})}
  // v100.313: curba stopului (colectorul, la 6 h) - cât de des un stop la d × ATR(1h) e atins în 24 / 72 h, pe 21 de perechi, ultimele 30 de zile
  if(action==="curbaStop"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("curbaStop")||"null")}catch{v=null}return json({curbaStop:v})}
  if(action==="largimeCrypto"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("largime-crypto")||"null")}catch{v=null}return json({largime:v&&v.largime||null,la:v&&v.la||null})}
  if(action==="agitate"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("agitate")||"null")}catch{v=null}return json({agitate:v})}   /* v100.398 (I-972): ce a văzut colectorul pe lista „Agitate acum” (o dată pe minut) */
  if(action==="monedeBot"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("monede-bot")||"null")}catch{v=null}return json({monedeBot:v})}   /* v100.395: monedele de bot direcțional, de la colector (o dată pe oră) */   /* v100.331: lărgimea crypto de la colector */
  if(action==="aliniate"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("aliniate")||"null")}catch{v=null}return json({aliniate:v})}   /* v100.408: lista „Semnale aliniate” de la colector (la 5 minute) */
  if(action==="trendPuternic"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("trend-puternic")||"null")}catch{v=null}return json({trendPuternic:v})}   /* v100.403: lista „Trend puternic acum” de la colector (la o bară de 4 h nouă), curățată la POST; null = încă nimic sau cheia stricată */
  if(action==="universSua"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("univers:sua")||"null")}catch{v=null}return json({la:v&&v.la||null,harta:v&&v.harta||{}})}
  if(action==="sector"){const s=String(u.searchParams.get("s")||"").toUpperCase().replace(/[^A-Z0-9.-]/g,"").slice(0,12);let v=null;try{v=JSON.parse(await env.ISTORIC.get("univers:sua")||"null")}catch{v=null}const h=v&&v.harta&&v.harta[s];return json({s,sector:h?h[0]:null,industrie:h?h[1]:null})}
  // v100.179 (disciplina): tezele, statisticile ieșirii din bandă, lecțiile săptămânii
  if(action==="teze"){let l=[];try{l=JSON.parse(await env.ISTORIC.get("teze:t212")||"[]")}catch{l=[]}return json({teze:Array.isArray(l)?l:[]})}
  if(action==="disciplinaBanda"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("disciplina:banda")||"null")}catch{v=null}return json({banda:v})}
  if(action==="lectii"){let l=[];try{l=JSON.parse(await env.ISTORIC.get("disciplina:lectii")||"[]")}catch{l=[]}return json({lectii:Array.isArray(l)?l:[]})}
  if(action==="contZile"){let l=[];try{l=JSON.parse(await env.ISTORIC.get("cont:zile")||"[]")}catch{l=[]}return json({zile:Array.isArray(l)?l:[]})}
  // v100.117 (I-561): carnetul fișei - raportul de noapte al laboratorului (re-joc + ofertele judecate)
  if(action==="carnet"){let r=null;try{r=JSON.parse(await env.ISTORIC.get("carnet")||"null")}catch{r=null}return json({carnet:r})}
  // v100.85 (reveniri + short): istoricul listelor de monede, urmărirea lor și notările (le scrie tura sugestiilor, o dată pe zi)
  if(action==="sugestii"){let s=null,l=[];try{s=JSON.parse(await env.ISTORIC.get("sugestii")||"null")}catch{s=null}if(u.searchParams.get("scurt")==="1")return json({sugestii:s});
    if(u.searchParams.get("porn")==="1"){let l2=[];try{l2=JSON.parse(await env.ISTORIC.get("sugestii-istoric")||"[]")}catch{l2=[]}const de=new Date(Date.now()-14*86400000).toISOString().slice(0,10);return json({sugestii:s,istoric:(Array.isArray(l2)?l2:[]).filter(x=>x&&x.lista==="porn"&&String(x.zi)>=de)})}   /* v100.344: pagina Sugestii - doar notările „Pe ce aș porni” din ultimele 14 zile (pentru „nou față de ieri”), nu tot istoricul *//* v100.330 (revizia Opus): Piața azi cere doar sugestiile, fără istoricul de până la 4.000 de rânduri */try{l=JSON.parse(await env.ISTORIC.get("sugestii-istoric")||"[]")}catch{l=[]}return json({sugestii:s,istoric:Array.isArray(l)?l:[]})}
  if(action==="retea"){let r=null;try{r=JSON.parse(await env.ISTORIC.get("retea")||"null")}catch{r=null}return json({retea:r})}
  if(action==="busolaRetea"){let r=null;try{r=JSON.parse(await env.ISTORIC.get("busolaRetea")||"null")}catch{r=null}return json({busolaRetea:r})}   // v100.95 (ideea 1): bilanțul Busolei despre predicțiile 🧠
  if(action==="arbori"){let r=null;try{r=JSON.parse(await env.ISTORIC.get("arbori")||"null")}catch{r=null}return json({arbori:r})}   // v100.93: arborii (gradient boosting), aceeași formă ca retea
  if(action==="paza"){let p=null;try{p=JSON.parse(await env.ISTORIC.get("paza-boti")||"null")}catch{p=null}return json({paza:p})}   // v100.90 (I-513): starea Busolei pe boți, cu „de când”
  if(action==="mcVerdict"){let r=null;try{r=JSON.parse(await env.ISTORIC.get("mc-verdict")||"null")}catch{r=null}return json({mcVerdict:r})}
  // v100.150 (I-583): lățimea pieței pe 150 perp-uri - o cheie: { acum, istoric }; o scrie colectorul (tura-latime) la 15 minute
  if(action==="latime"){let r=null;try{r=JSON.parse(await env.ISTORIC.get("latime")||"null")}catch{r=null}
    // v100.344 (auditul 16.11): scurt=1 (pagina Sugestii) - din istoric doar începutul șirului de regim de acum și ultimul punct (tot ce-i trebuie lui
    // Latime.regimDeCand); fără el, ~2.600 de puncte (~260 KB) pentru o singură propoziție. Tabloul și Piața azi cer în continuare tot.
    if(r&&r.acum&&u.searchParams.get("scurt")==="1"&&Array.isArray(r.istoric)){const l=r.istoric.filter(x=>x&&Number.isFinite(Number(x.la))&&x.cod);let i=l.length-1;while(i>0&&l[i-1].cod===l[l.length-1].cod)i--;r={acum:r.acum,istoric:l.length?[{la:l[i].la,cod:l[i].cod},{la:l[l.length-1].la,cod:l[l.length-1].cod}]:[]}}
    return json({latime:r&&r.acum?r:null})}   // v100.141 (ideea 2): verdictul Monte Carlo al colectorului pe boți
  if(action==="ore"){const s=simbolKv(u.searchParams.get("simbol"));if(!s)return json({error:"Lipseste simbol"},400);let o=null;try{o=JSON.parse(await env.ISTORIC.get("ore:"+s)||"null")}catch{o=null}return json({simbol:s,ore:o})}
  // v100.58: toate ideile intr-o singura cerere (limita de citiri e comuna cu colectorul, acelasi IP)
  if(action==="ingustLista"){const l=[...new Set(String(u.searchParams.get("simboluri")||"").split(",").map(simbolKv).filter(Boolean))].slice(0,10),out={};for(const s of l){let v=null;try{v=JSON.parse(await env.ISTORIC.get("ingust:"+s)||"null")}catch{v=null}out[s]=v}return json({ingust:out})}
  if(action==="ingustCeas"){const b=idBot(u.searchParams.get("bot"));if(!b)return json({error:"Lipseste bot"},400);let v=null;try{v=JSON.parse(await env.ISTORIC.get("ingust-ceas:"+b)||"null")}catch{v=null}return json({bot:b,ceas:v})}   // revizia 01.10 (I6)
  if(action==="ingustUrmarire"){let v=null;try{v=JSON.parse(await env.ISTORIC.get("ingust-urmarire")||"null")}catch{v=null}return json({lista:Array.isArray(v)?v:[]})}   // v100.59 (I-480)
  if(action==="ingust"){const s=simbolKv(u.searchParams.get("simbol"));if(!s)return json({error:"Lipseste simbol"},400);let v=null;try{v=JSON.parse(await env.ISTORIC.get("ingust:"+s)||"null")}catch{v=null}return json({simbol:s,ingust:v})}   // v100.58
  if(action==="profil"){const s=simbolKv(u.searchParams.get("simbol"));if(!s)return json({error:"Lipseste simbol"},400);let p=null;try{p=JSON.parse(await env.ISTORIC.get("profil:"+s)||"null")}catch{p=null}return json({simbol:s,profil:p})}
  if(action==="socoteala"){let c=null;try{c=JSON.parse(await env.ISTORIC.get("socoteala")||"null")}catch{c=null}return json({socoteala:c})}
  if(action==="alerte"){let a=[],g=[],d={};try{a=JSON.parse(await env.ISTORIC.get("alerte")||"[]")}catch{a=[]}try{g=JSON.parse(await env.ISTORIC.get("alerte-grila")||"[]")}catch{g=[]}try{d=JSON.parse(await env.ISTORIC.get("alerte-dupa")||"{}")||{}}catch{d={}}
    // v100.149 (I-581, revizia): „ce a urmat” stă în cheia ei (alerte-dupa) - scrierea alertelor noi și judecata nu se calcă pe aceeași cheie
    // v100.259: toate cele importante (7 zile) + cele mai noi ALERTE_GRILA_GET grile, de la cea mai nouă la cea mai veche (răspunsul rămâne mic pe telefon)
    const toate=(Array.isArray(a)?a:[]).concat((Array.isArray(g)?g:[]).slice(-ALERTE_GRILA_GET)).filter(x=>x&&typeof x==="object").sort((x,y)=>y.t-x.t);
    return json({alerte:toate.map(x=>{const k=x.t+"|"+(x.bot||"");return d[k]?Object.assign({},x,{dupa:d[k]}):x})})}
  if(action==="voci"){let l=[];try{l=JSON.parse(await env.ISTORIC.get("voci")||"[]")}catch{l=[]}return json({voci:Array.isArray(l)?l:[]})}   // v100.149 (I-577): jurnalul vocilor
  // v97.6: ultimul plan scris pe un bot Pionex (nu T212, nu proba), pentru propunerea la botul nou pornit fara plan
  // v100.104 (I-537): toate planurile scrise (fără cele de probă și fără T212) - pentru pragul propus din istoria lui
  if(action==="planuri"){const out=[];try{for(const k of await toateCheile(env,"plan:")){const id=k.name.slice(5);if(/^t212-/.test(id))continue;const p=await planDinCheie(env,k);if(!p||p.proba||!(nr(p.plus)>0||nr(p.minus)>0))continue;out.push({bot:id,plan:{plus:nr(p.plus),minus:nr(p.minus),afaraOre:nr(p.afaraOre)}});if(out.length>=300)break}}catch{}return json({planuri:out})}
  // v100.104 (I-538): ferestrele ÎNGUST / LARG arătate de fișă (ultimele 60) - pentru jurnal pe orice aparat și pentru colector
  if(action==="ferestre"){let l=[];try{l=JSON.parse(await env.ISTORIC.get("ferestre")||"[]")}catch{l=[]}return json({ferestre:Array.isArray(l)?l:[]})}
  if(action==="ultimulPlan"){let bun=null;try{for(const k of await toateCheile(env,"plan:")){const id=k.name.slice(5);if(/^t212-/.test(id))continue;
      const p=await planDinCheie(env,k);if(!p||p.proba||!(p.plus>0||p.minus>0))continue;if(!bun||(p.la||0)>(bun.plan.la||0))bun={bot:id,plan:p}}}catch{bun=null}
    return json(bun||{bot:null,plan:null})}
  // v94: funding-ul pe toata piata + pozele zilnice ale pietei (Home: "ce s-a schimbat de ieri"), de la colector
  if(action==="piata"){let f=null,l=[],so=null,mc=null;try{f=JSON.parse(await env.ISTORIC.get("piata:funding")||"null")}catch{f=null}try{l=JSON.parse(await env.ISTORIC.get("piata:instantanee")||"[]")}catch{l=[]}try{so=JSON.parse(await env.ISTORIC.get("piata:socoteala")||"null")}catch{so=null}try{mc=JSON.parse(await env.ISTORIC.get("piata:macro")||"null")}catch{mc=null}return json({funding:f,instantanee:Array.isArray(l)?l:[],socoteala:so,macro:mc})}
  // v96: pagina Scan - rezumatul zilnic al monedelor si al actiunilor + numele, de la colector
  if(action==="scan"){const ia=async k=>{try{return JSON.parse(await env.ISTORIC.get(k)||"null")}catch{return null}};const urmarite=(await ia("scan:urmarite"))||[];
    if(u.searchParams.get("doar")==="urmarite")return json({urmarite});
    return json({crypto:await ia("scan:c"),actiuni:await ia("scan:a"),nume:(await ia("scan:nume"))||{},istoric:{c:await ia("scan:ist:c"),a:await ia("scan:ist:a")},urmarite})}
  if(action!=="citeste")return json({error:"Unsupported action"},400);
  const bot=idBot(u.searchParams.get("bot"));if(!bot)return json({error:"Lipseste bot"},400);
  const ore=Math.min(168,Math.max(1,Math.floor(Number(u.searchParams.get("ore")))||24));
  const de=Date.now()-ore*3600000;
  const lista=(await citesteLista(env,bot)).filter(x=>x&&x.t>=de);
  // v100.196 (auditul sever, 🔵3): citirea de pe fiecare bot (des) nu mai duce topicul ntfy (un secret: cine îl știe citește și scrie pe canal)
  // decât când canalul E ntfy - Tabloul îl arată doar atunci; action=config îl dă în continuare
  const cfg=await citesteConfig(env),config=cfg&&typeof cfg==="object"?{...cfg}:cfg;if(config&&config.canal!=="ntfy")delete config.ntfyTopic;
  return json({bot,ore,intrari:lista,config});
}

export async function onRequestPost({request,env}){
  // v100.196 (auditul sever, C6): colectorul scrie zeci de chei pe minut (istoricul fiecărui bot, semnalele, paza, profilurile noaptea) - cu 30 pe
  // minut se respingea singur (306 de 429 în 7 zile, 5 alerte lipsă din Radar) ⇒ găleata lui 150; alertele au găleata LOR (nu le mai mănâncă restul)
  const u=new URL(request.url),action=u.searchParams.get("action");
  const auth=await requireApiAuth(request,env,action==="alerte"?"istoric-alerte":"istoric-write",30,150);if(!auth.ok)return authErrorResponse(auth,H);
  if(!sameOrigin(request))return json({error:"Origin rejected"},403);
  if(!env.ISTORIC?.put)return faraKv();
  const cit=await citesteCorp(request,plafonIstoricBot(action));   /* v100.276: plafonul din functions/_shared/plafon-corp.js (același tabel îl citește colectorul) */ if(cit.prea)return json({error:"Corp prea mare"},413);const text=cit.text;
  let corp;try{corp=JSON.parse(text)}catch{return json({error:"JSON invalid"},400)}
  // v100.104 (I-538): o ofertă de ferestre de la fișă - curățată; aceeași monedă + același moment = una singură; se țin ultimele 60
  if(action==="ferestre"){
    const o=corp&&corp.oferta,t=nr(o&&o.t),sim=String(o&&o.simbol||""),dir=String(o&&o.dir||"");
    if(!/^[A-Z0-9]{1,20}_USDT_PERP$/.test(sim)||!(t>0)||(dir!=="long"&&dir!=="short"))return json({error:"oferta: simbol PERP, timp și direcție"},400);
    const fer=x=>{if(!x||typeof x!=="object")return null;const j=nr(x.jos),s=nr(x.sus),lv=nr(x.levier);if(!(j>0)||!(s>j)||!(lv>0))return null;const g=nr(x.grile),sj=nr(x.stopJos),ss=nr(x.stopSus),f={jos:j,sus:s,levier:lv,stop:nr(x.stop),n:nr(x.n),oreTipic:nr(x.oreTipic)};if(g>0&&g<=500)f.grile=Math.round(g);if(sj>0&&ss>sj){f.stopJos=sj;f.stopSus=ss}return f};   /* v100.117 (I-561): + grilele și prețurile stopului (carnetul), doar când sunt valide - ofertele vechi își păstrează forma */
    const nou={simbol:sim,t:t,dir:dir,verdict:/^[a-z-]{1,12}$/.test(String(o.verdict||""))?String(o.verdict):null,rec:o.rec==="ingust"||o.rec==="larg"||o.rec==="asteapta"?o.rec:null,ultim:nr(o.ultim)>=t?nr(o.ultim):null,ta:fer(o.ta),mea:fer(o.mea)};if(o.cine==="ta"||o.cine==="mea")nou.cine=o.cine;if(o.egale===true||o.egale===false)nou.egale=o.egale;
    // audit 19.10: citeste-modifica-scrie pe rand (peCheie) - doua oferte venite deodata nu se mai sterg una pe alta
    return peCheie("kv:ferestre",async()=>{let l=[];try{l=JSON.parse(await env.ISTORIC.get("ferestre")||"[]")}catch{l=[]}if(!Array.isArray(l))l=[];
    l=l.filter(x=>!(x&&x.simbol===sim&&x.t===t));l.push(nou);l=l.slice(-60);
    await env.ISTORIC.put("ferestre",JSON.stringify(l));return json({ok:true,n:l.length})});
  }
  // v100.25: colectorul trimite botii inchisi pe bucati; se unesc cu arhiva (compact, fara dubluri); „completa” nu se mai pierde
  if(action==="botiInchisi"){
    if(!corp||!Array.isArray(corp.boti))return json({error:"Lipseste lista boti"},400);
    /* a doua trecere a reviziei (22.11, D7): cheia care NU se poate citi ⇒ 503 și nimic scris (altfel bucata trimisă devenea TOATĂ arhiva); o valoare stricată se reface */
    let a=null,tA=null;try{tA=await env.ISTORIC.get("botiInchisi")}catch{return json({error:"botiInchisi: arhiva de acum nu poate fi citită - nu scriu peste ea (reîncearcă tura viitoare)"},503)}try{a=JSON.parse(tA||"null")}catch{a=null}
    // v100.26: o arhiva de forma veche nu mai e „completa” pana nu o reface colectorul pe forma de acum
    const deAcum=!!(a&&nr(a.forma)===FORMA_ARHIVA),boti=uneste(a&&a.boti,corp.boti),complet=!!(deAcum&&a.complet)||corp.complet===true,la=Date.now(),forma=complet?FORMA_ARHIVA:(a&&nr(a.forma))||1;
    await env.ISTORIC.put("botiInchisi",JSON.stringify({la,complet,forma,boti}));
    return json({ok:true,n:boti.length,complet,forma,la});
  }
  if(action==="piata"){
    const txt=(v,k)=>typeof v==="string"?v.slice(0,k):"",sim=v=>txt(v,16).toUpperCase().replace(/[^A-Z0-9]/g,"");
    const f=corp&&corp.funding;
    if(f&&typeof f==="object")await env.ISTORIC.put("piata:funding",JSON.stringify({la:nr(corp.la)||Date.now(),n:nr(f.n),long:nr(f.long),mediana:nr(f.mediana),uzual:nr(f.uzual),raport:nr(f.raport),
      ton:f.ton==="atentie"?"atentie":"neutru",text:txt(f.text,300),inghesuiti:(Array.isArray(f.inghesuiti)?f.inghesuiti:[]).slice(0,5).map(x=>({s:sim(x&&x.s),rate:nr(x&&x.rate)})).filter(x=>x.s&&x.rate!==null)}));
    // v95: socoteala alertelor (cate miscari neobisnuite au continuat)
    const so=corp&&corp.socoteala;
    if(so&&typeof so==="object")await env.ISTORIC.put("piata:socoteala",JSON.stringify({la:nr(corp.la)||Date.now(),n:nr(so.n),n1:nr(so.n1),continua1:nr(so.continua1),n3:nr(so.n3),continua3:nr(so.continua3),text:txt(so.text,300),textVreme:txt(so.textVreme,300)}));
    // v100.172: regimul macro ținut de colector (cel anunțat pe Discord) - Dashboard-ul și „Ce spune piața acum” nu-l mai contrazic
    const mc=corp&&corp.macro;
    if(mc&&typeof mc==="object"&&["riskon","inclinat","neutru","prudent","riskoff","stres"].includes(mc.cod)){
      const o={la:nr(corp.la)||Date.now(),cod:mc.cod,scor:nr(mc.scor)};
      const c=corp&&corp.candidat,coduri=["riskon","inclinat","neutru","prudent","riskoff","stres"];
      if(c&&typeof c==="object"&&coduri.includes(c.cod)&&c.cod!==o.cod&&nr(c.la)!==null)o.candidat={cod:c.cod,la:nr(c.la)};
      await env.ISTORIC.put("piata:macro",JSON.stringify(o));
    }
    const z=corp&&corp.instantaneu;
    if(z&&typeof z==="object"&&/^\d{4}-\d{2}-\d{2}$/.test(String(z.zi))){
      let l=[];try{l=JSON.parse(await env.ISTORIC.get("piata:instantanee")||"[]")}catch{l=[]}if(!Array.isArray(l))l=[];
      const o={zi:z.zi};["fg","inMiscare","vix","ndxE50","btc","largime","fundingMed","botiTotal","t212Total","t212Ppl","t212Rez","la"].forEach(k=>{const v=nr(z[k]);if(v!==null)o[k]=v});
      // v100.40: totalul FIECARUI bot activ (id -> USDT) - „față de ieri dimineață” compara doar botii prezenti in ambele poze
      if(z.botiPeId&&typeof z.botiPeId==="object"){const m={};Object.keys(z.botiPeId).slice(0,30).forEach(k=>{const v=nr(z.botiPeId[k]);if(/^[\w-]{1,40}$/.test(k)&&v!==null)m[k]=v});o.botiPeId=m}
      l=l.filter(x=>x&&x.zi!==z.zi);l.push(o);l.sort((a,b)=>a.zi<b.zi?-1:1);
      await env.ISTORIC.put("piata:instantanee",JSON.stringify(l.slice(-14)));
    }
    return json({ok:true});
  }
  if(action==="adauga"){
    const bot=idBot(corp&&corp.bot),intrare=curata(corp&&corp.intrare);
    if(!bot||!intrare)return json({error:"Lipseste bot sau intrare valida"},400);
    const lista=await citesteLista(env,bot);
    // O intrare pe minut: a doua din acelasi minut o inlocuieste pe prima.
    const minut=Math.floor(intrare.t/60000);
    const fara=lista.filter(x=>x&&Math.floor(x.t/60000)!==minut);
    fara.push(intrare);fara.sort((a,b)=>a.t-b.t);
    const de=Date.now()-PASTRARE_MS,pastrat=fara.filter(x=>x.t>=de);
    await env.ISTORIC.put("ist:"+bot,JSON.stringify(pastrat));
    return json({ok:true,intrari:pastrat.length});
  }
  if(action==="scan"){
    // v96: un rand = rezumatul zilnic (Scan.rezumat) + pentru monede campurile din clasament; restul se arunca
    // v100.363 (auditul Scannerului, 🔴1): pAzi / chAzi (prețul și „azi” de ACUM) și mare (mișcarea mare comună) se aruncau - pagina arăta închiderea de ieri
    const NR=["p","ch","ch7","ch30","rsi","mis","dMax20","dMin20","atrPct","vol","rang","gs","grile","pas","traversari","latime","pAzi","chAzi"],BO=["e20","e50","sparge","miscare","inafara","mare"];
    const rand=x=>{if(!x||typeof x!=="object")return null;const s=String(x.s||"").toUpperCase().replace(/[^A-Z0-9.-]/g,"").slice(0,16);if(!s||!(nr(x.p)>0))return null;
      const o={s};NR.forEach(k=>{const v=nr(x[k]);if(v!==null)o[k]=v});BO.forEach(k=>{if(x[k]!==undefined)o[k]=!!x[k]});o.e200=x.e200===null||x.e200===undefined?null:!!x.e200;
      if(typeof x.tk==="string")o.tk=x.tk.replace(/[^A-Za-z0-9._]/g,"").slice(0,24);
      if(["evita","candidat","fara-date"].includes(x.stare))o.stare=x.stare;if(["long","neutru","short"].includes(x.dir))o.dir=x.dir;if(["tare","mediu","slab"].includes(x.tarie))o.tarie=x.tarie;
      o.spark=(Array.isArray(x.spark)?x.spark:[]).slice(-30).map(nr).filter(v=>v!==null&&v>0);return o};
    if(corp&&(corp.fel==="c"||corp.fel==="a")){
      const la=nr(corp.la),l=Array.isArray(corp.randuri)?corp.randuri.slice(0,300).map(rand).filter(Boolean):[];
      if(la===null||!l.length)return json({error:"Lipseste la sau randuri"},400);
      await env.ISTORIC.put("scan:"+corp.fel,JSON.stringify({la,randuri:l}));
      return json({ok:true,randuri:l.length});
    }
    if(corp&&corp.nume&&typeof corp.nume==="object"){
      const o={};Object.keys(corp.nume).slice(0,800).forEach(k=>{if(/^[ca][A-Z0-9.-]{1,16}$/.test(k)&&typeof corp.nume[k]==="string")o[k]=corp.nume[k].replace(/[<>]/g,"").slice(0,80)});
      await env.ISTORIC.put("scan:nume",JSON.stringify(o));
      return json({ok:true,nume:Object.keys(o).length});
    }
    // v96.2: simbolurile urmarite de el (alerta pe Discord la intrarea / iesirea dintr-o reteta) - lista intreaga, max 60
    if(corp&&Array.isArray(corp.urmarite)){
      const l=[...new Set(corp.urmarite.filter(x=>typeof x==="string"&&/^[ca][A-Z0-9.-]{1,16}$/.test(x)))].slice(0,60);
      await env.ISTORIC.put("scan:urmarite",JSON.stringify(l));
      return json({ok:true,urmarite:l});
    }
    // v96.2: cat a mers fiecare reteta in trecut (colectorul, o data pe zi pe piata)
    const ist=corp&&corp.istoric;
    if(ist&&(ist.fel==="c"||ist.fel==="a")){
      const sum=o=>({n:nr(o&&o.n)||0,pe:nr(o&&o.pe),med:nr(o&&o.med),zile:nr(o&&o.zile),ex:nr(o&&o.ex),exLo:nr(o&&o.exLo),exHi:nr(o&&o.exHi),exPe:nr(o&&o.exPe)}),   /* v100.363: zilele (cazurile independente) și excesul față de aceeași zi se păstrează */o={la:nr(ist.la)||Date.now(),instr:nr(ist.instr)||0,ore:(Array.isArray(ist.ore)?ist.ore:[]).slice(0,2).map(nr)};
      ["baza","trend","revenire","spargere","miscare"].forEach(k=>{const x=ist[k];o[k]={s:sum(x&&x.s),l:sum(x&&x.l)}});
      await env.ISTORIC.put("scan:ist:"+ist.fel,JSON.stringify(o));
      return json({ok:true});
    }
    return json({error:"Lipseste fel sau nume"},400);
  }
  if(action==="clasament"){
    const la=nr(corp&&corp.la),monede=corp&&Array.isArray(corp.monede)?corp.monede:null;
    if(la===null||!monede)return json({error:"Lipseste la sau monede"},400);
    // se pastreaza doar campurile cunoscute, cu numerele curatate (lipsa = null, nu 0)
    const CAMP_NR=["volum","pret","latime","pas","grile","profitGrila","traversariZi","scor"];
    // v100.293 (02.11): aceeași rotunjire ca la colector (tura-clasament.mjs deTrimis) și mr din mare.r când lipsește - ruta păstrează la fel din corpul întreg și din cel subțiat
    const rz=(v,z)=>{const x=nr(v);return x===null?null:Math.round(x*10**z)/10**z};
    const curate=monede.slice(0,150).map(m=>{if(!m||typeof m!=="object")return null;const o={simbol:String(m.simbol||"").toUpperCase().replace(/[^A-Z0-9_]/g,"").slice(0,32),stare:["evita","candidat","fara-date"].includes(m.stare)?m.stare:"fara-date",dir:["long","neutru","short"].includes(m.dir)?m.dir:null,tarie:typeof m.tarie==="string"?m.tarie.slice(0,12):null,regim:m.regim&&typeof m.regim==="object"?{r4h:rz(m.regim.r4h,4),r24h:rz(m.regim.r24h,4),miscare:!!m.regim.miscare,s24h:rz(m.regim.s24h,5),mr:rz(m.regim.mr!=null?m.regim.mr:m.regim.mare&&m.regim.mare.r,3)}:null,revenire:curataRevenire(m.revenire)};for(const k of CAMP_NR)o[k]=nr(m[k]);if(m.f7!==undefined)o.f7=nr(m.f7);if(Array.isArray(m.spark)){const sp=m.spark.map(nr).filter(v=>v>0).slice(-30);if(sp.length>=2)o.spark=sp}return o.simbol?o:null}   /* v100.344: f7 (funding-ul pe 7 zile) doar dacă a fost cerut - null = cererea a picat, lipsă = necerut */).filter(Boolean);
    // expira dupa 6 ore: un clasament de ieri nu trebuie sa arate ca unul de azi
    await env.ISTORIC.put("clasament",JSON.stringify({la,monede:curate}),{expirationTtl:6*3600});
    return json({ok:true,monede:curate.length});
  }
  // v100.276 (ideile 1–2 după v100.275): starea turelor de clasament ale colectorului - câte au picat la rând, de când, de ce. Doar numere și
  // un motiv scurt; ține 7 zile. Pagina spune motivul în loc de „n-a venit încă”.
  if(action==="clasamentStare"){
    const z=corp&&corp.stare;if(!z||typeof z!=="object")return json({error:"Lipseste stare"},400);
    const st={esecuri:Math.max(0,Math.round(nr(z.esecuri)||0)),deLa:nr(z.deLa),motiv:typeof z.motiv==="string"?z.motiv.slice(0,160):null,okLa:nr(z.okLa),la:nr(z.la)};
    await env.ISTORIC.put("clasament:stare",JSON.stringify(st),{expirationTtl:7*86400});
    return json({ok:true});
  }
  if(action==="raportPiata"){
    const la=nr(corp&&corp.la),linii=corp&&Array.isArray(corp.linii)?corp.linii.slice(0,40).map(x=>typeof x==="string"?x.slice(0,1000):"").filter(Boolean):null;
    if(la===null||!linii)return json({error:"Lipseste la sau linii"},400);
    await env.ISTORIC.put("raport:piata",JSON.stringify({la,titlu:typeof corp.titlu==="string"?corp.titlu.slice(0,80):null,linii}));
    return json({ok:true});
  }
  if(action==="futuresProba"){
    // v100.266 (F7): doar numere și verdicte scurte - un câmp străin nu trece (rezumatul îl scrie colectorul, îl citește pagina)
    const z=corp&&corp.rezumat;if(!z||typeof z!=="object")return json({error:"Lipseste rezumat"},400);
    const curat=p=>p&&typeof p==="object"?{zile:nr(p.zile),medie:nr(p.medie),ciLo:nr(p.ciLo),ciHi:nr(p.ciHi),mde:nr(p.mde),verdict:typeof p.verdict==="string"?p.verdict.slice(0,40):null}:null;
    const parti=z.parti&&typeof z.parti==="object"?z.parti:{};
    await env.ISTORIC.put("futures-proba",JSON.stringify({la:nr(corp.la),deLa:typeof z.deLa==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(z.deLa)?z.deLa:null,zile:nr(z.zile),monede:nr(z.monede),parti:{"CROWDED":curat(parti.CROWDED),"CONTRARIAN +":curat(parti["CONTRARIAN +"])}}));
    return json({ok:true});
  }
  if(action==="raport"){
    // v100.78 (revizia ideilor): 40 de randuri x 1000 de caractere - colectorul trimite pana la 19 (duminica 12 + T212 2 + autopsia
    // actiunilor 5), iar un rand rupt de TextRo.rupe are pana la 3 randuri; cu 16 x 400, Jurnalul pierdea autopsia actiunilor
    const la=nr(corp&&corp.la),linii=corp&&Array.isArray(corp.linii)?corp.linii.slice(0,40).map(x=>typeof x==="string"?x.slice(0,1000):"").filter(Boolean):null;
    if(la===null||!linii)return json({error:"Lipseste la sau linii"},400);
    await env.ISTORIC.put("raport",JSON.stringify({la,linii,saptamana:typeof corp.saptamana==="string"?corp.saptamana.slice(0,12):null}));
    return json({ok:true});
  }
  if(action==="contrafactual"){
    // audit 19.10: loturi de 200 (colectorul trimite si boții vechi, „fara-date”, cate 100 pe tura) si 3000 tinuti (500 lasau boții sa revina „de facut”)
    const l=corp&&Array.isArray(corp.boti)?corp.boti.slice(0,200):null;if(!l)return json({error:"Lipseste boti"},400);
    return peCheie("kv:contrafactual",async()=>{   // audit 19.10: pe rand
    let m={};try{m=JSON.parse(await env.ISTORIC.get("contrafactual")||"{}")}catch{m={}}
    if(!m||typeof m!=="object")m={};
    const txt=(v,k)=>typeof v==="string"?v.slice(0,k):"";
    for(const x of l){const id=idBot(x&&x.id);if(!id||!x.zice)continue;
      m[id]={nivel:["porneste","asteapta","nu","fara-date"].includes(x.zice.nivel)?x.zice.nivel:"fara-date",motive:(Array.isArray(x.zice.motive)?x.zice.motive:[]).slice(0,4).map(v=>txt(v,200)),dirTrend:txt(x.zice.dirTrend,8)||null,la:Date.now()}}
    taieContrafactual(m);   // v100.259 (punctul 10): nu mai taie „fara-date” la 3000 (roata reîncepea); vezi taieContrafactual
    await env.ISTORIC.put("contrafactual",JSON.stringify(m));
    return json({ok:true,n:Object.keys(m).length})});
  }
  if(action==="semnale"){
    const bot=idBot(corp&&corp.bot);if(!bot)return json({error:"Lipseste bot"},400);
    const txt=(v,m)=>typeof v==="string"?v.slice(0,m):"";
    const NIV=["tine","atentie","iesi","info"];
    const log=(Array.isArray(corp.log)?corp.log:[]).slice(-200).map(e=>e&&typeof e==="object"?{t:nr(e.t),cod:txt(e.cod,24).replace(/[^a-z0-9-]/g,""),nivel:NIV.includes(e.nivel)?e.nivel:"info",motiv:txt(e.motiv,200),total:nr(e.total),dreptate:e.dreptate===true?true:e.dreptate===false?false:null,totalDupa:nr(e.totalDupa),judecatLa:nr(e.judecatLa),laInchidere:e.laInchidere===true?true:undefined,
      /* v100.374 (I-910): ce a urmat la 1 h și la 4 h după sfat (totalul din drumul botului și judecata lui); `oj` = orizonturile au fost citite */
      o1:e.oj===true&&nr(e.o1)!==null?nr(e.o1):undefined,d1:e.oj===true&&typeof e.d1==="boolean"?e.d1:undefined,o4:e.oj===true&&nr(e.o4)!==null?nr(e.o4):undefined,d4:e.oj===true&&typeof e.d4==="boolean"?e.d4:undefined,oj:e.oj===true?true:undefined}:null).filter(e=>e&&e.t!==null);   // v100.43: judecata la inchiderea botului (I-466)
    const a=corp.acum&&typeof corp.acum==="object"?corp.acum:null;
    const acum=a?{la:nr(a.la),btc:a.btc&&typeof a.btc==="object"?{nivel:txt(a.btc.nivel,10),text:txt(a.btc.text,300),r:nr(a.btc.r)}:null,aglomerare:a.aglomerare&&typeof a.aglomerare==="object"?{nivel:txt(a.aglomerare.nivel,10),text:txt(a.aglomerare.text,400),semne:nr(a.aglomerare.semne),dovezi:txt(a.aglomerare.dovezi,300)}:null,afaraOre:nr(a.afaraOre),regimBtc:a.regimBtc&&typeof a.regimBtc==="object"?{r4h:nr(a.regimBtc.r4h),r24h:nr(a.regimBtc.r24h),miscare:!!a.regimBtc.miscare}:null}:null;
    await env.ISTORIC.put("semnale:"+bot,JSON.stringify({log,acum}));
    return json({ok:true,log:log.length});
  }
  if(action==="plan"){
    const bot=idBot(corp&&corp.bot);if(!bot)return json({error:"Lipseste bot"},400);
    const p=corp&&corp.plan;
    if(p===null){if(env.ISTORIC.delete)await env.ISTORIC.delete("plan:"+bot);else await env.ISTORIC.put("plan:"+bot,"null");return json({ok:true,plan:null})}   // v100.272: planul șters nu mai lasă o cheie „null” în urmă
    const poz=v=>{const x=nr(v);return x!==null&&x>0&&x<1e7?x:null};
    // v85: pe actiunile T212 (bot = "t212-<TICKER>") planul are stop, tinta si "ies la -X% de la maxim"
    const tr=poz(p&&p.trailPct);
    const plan={plus:poz(p&&p.plus),minus:poz(p&&p.minus),afaraOre:poz(p&&p.afaraOre),stop:poz(p&&p.stop),tinta:poz(p&&p.tinta),trailPct:tr!==null&&tr<=90?tr:null,la:Date.now()};
    // v100.179 (teza la intrare): de ce am intrat, ce m-ar face să ies, orizontul în zile - doar la acțiuni (t212-…); istoricul tezelor rămâne
    const txt=(s,n)=>String(s==null?"":s).replace(/[\u0000-\u001f]/g," ").trim().slice(0,n);
    if(/^t212-/.test(bot)&&p){const tz=txt(p.teza,300),inv=txt(p.invalidare,200),oz=nr(p.orizont);if(tz)plan.teza=tz;if(inv)plan.invalidare=inv;if(oz>0&&oz<=3650)plan.orizont=Math.round(oz);
      // v100.259 (auditul 23.10, punctul 7): citește-modifică-scrie pe rând (două planuri deodată nu-și mai șterg tezele)
      if(tz||inv||plan.orizont)await peCheie("kv:teze:t212",async()=>{let l=[];try{l=JSON.parse(await env.ISTORIC.get("teze:t212")||"[]")}catch{l=[]}if(!Array.isArray(l))l=[];const ult=[...l].reverse().find(x=>x&&x.tk===bot.slice(5));if(ult&&ult.teza===(tz||null)&&ult.invalidare===(inv||null)&&ult.orizont===(plan.orizont||null))return;l.push({tk:bot.slice(5),t:Date.now(),teza:tz||null,invalidare:inv||null,orizont:plan.orizont||null});await env.ISTORIC.put("teze:t212",JSON.stringify(l.slice(-2000)))})}
    // v88: planul pus de o PROBA de ecran ramane marcat, ca sa nu declanseze alerte reale (colectorul il sare)
    if(p&&p.proba===true)plan.proba=true;
    // v100.272: pe boții Pionex planul (doar numere, < 200 de octeți) stă și în metadatele cheii ⇒ ultimulPlan / planuri îl iau din listă
    await env.ISTORIC.put("plan:"+bot,JSON.stringify(plan),/^t212-/.test(bot)?undefined:{metadata:plan});
    return json({ok:true,plan});
  }
  // v100.47 (pachetul 2b): barele de 1 h ale monedei (colectorul, noaptea) - fisa Grid socoteste pe ele probabilitatile gridului propus
  if(action==="ore"){
    const s=simbolKv(corp&&corp.simbol),b=corp&&Array.isArray(corp.b)?corp.b:null;
    if(!s||!b||b.length>5000||!b.every(r=>Array.isArray(r)&&r.length===5&&r.every(x=>typeof x==="number"&&Number.isFinite(x))))return json({error:"ore nevalide"},400);
    await env.ISTORIC.put("ore:"+s,JSON.stringify({la:Date.now(),simbol:s,b}));return json({ok:true,n:b.length});
  }
  // v100.47 (I-469): situatiile asemanatoare - cazurile din arhiva cu ce se stia la pornire (colectorul, o data pe noapte)
  // v100.113: raportul riscului - un singur obiect, cu „la” (îl scrie colectorul; mărimea e păzită mai sus, 256 KB)
  // v100.176: contul întreg - raportul (cu „la”) și valoarea unei zile (o intrare pe zi, ultimele 800)
  if(action==="cont"){const r=corp&&corp.cont;if(!r||typeof r!=="object"||Array.isArray(r)||!(nr(r.la)>0))return json({error:"cont: raportul cu „la”"},400);await env.ISTORIC.put("cont:raport",JSON.stringify(r));return json({ok:true})}
  if(action==="comportament"){const r=corp&&corp.comportament;if(!r||typeof r!=="object"||Array.isArray(r)||r.forma!==1||!(nr(r.la)>0))return json({error:"comportament: raportul cu „la” și forma 1"},400);await env.ISTORIC.put("comportament:raport",JSON.stringify(r));return json({ok:true})}   /* v100.286 */
  // v100.177: un verdict sau mai multe (pagina: Poarta; colectorul: ideile, macro); un verdict pe (sursă, simbol, zi), cel mai nou rămâne
  // v100.196 (auditul sever, 🔵4 + C5): pe (sursă, simbol, zi) rămâne PRIMUL verdict - pe el a putut acționa; după un reload al paginii sau o
  // repornire a colectorului, retrimiterea de mai târziu nu-l mai înlocuiește. Verdictele PAGINII (Poarta) vin cu ora de acum: un `t` mai vechi
  // de 10 min e refuzat (umplerea din urmă, cu ora veche, o face doar colectorul: idei, Trend, sectoare)
  if(action==="verdict"){const SURSE=new Set(["poarta-t212","poarta-grid","idei","macro","top-sector","trend-12-1","scor-zi-actiuni","scor-zi-crypto"]),PAGINA=new Set(["poarta-t212","poarta-grid"]),acum=Date.now(),z=t=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Bucharest"}).format(new Date(t));   // audit 19.10: ziua la Bucuresti (ca ziRo din colector), nu UTC
    const noi=(Array.isArray(corp&&corp.verdicte)?corp.verdicte:[corp]).slice(0,500).map(v=>{if(!v||typeof v!=="object")return null;const s=String(v.s||""),k=String(v.k||"").replace(/[^A-Za-z0-9._=^-]/g,"").slice(0,32),n=String(v.n||"").toLowerCase().replace(/[^a-z-]/g,"").slice(0,20),p=nr(v.p),t=nr(v.t);
      if(!SURSE.has(s)||!k||!n||!(p>0)||!(t>0)||t>acum+300000)return null;if(PAGINA.has(s)&&t<acum-600000)return null;const o={s,k,n,p,t};const j=nr(v.j),u=nr(v.u);if(j>0&&u>j){o.j=j;o.u=u}const d=String(v.d||"").toLowerCase(),g=nr(v.g),l=nr(v.l);if(o.j&&(d==="long"||d==="short"||d==="neutru"))o.d=d;if(o.j&&g>=2&&g<=150)o.g=Math.round(g);if(o.j&&l>=1&&l<=125)o.l=l;return o}   /* v100.259: setarea porții gridului (măsura pe bani) */).filter(Boolean);
    if(!noi.length)return json({error:"verdict: s, k, n, p, t"},400);
    return peCheie("kv:verdicte:jurnal",async()=>{let l=[];try{l=JSON.parse(await env.ISTORIC.get("verdicte:jurnal")||"[]")}catch{l=[]}if(!Array.isArray(l))l=[];   // audit 19.10: pe rand
    const m=new Map();for(const x of l.concat(noi)){const c=x.s+"|"+x.k+"|"+z(x.t),v=m.get(c);if(!v||x.t<v.t)m.set(c,x)}
    const out=[...m.values()].sort((a,b)=>a.t-b.t).slice(-20000);await env.ISTORIC.put("verdicte:jurnal",JSON.stringify(out));return json({ok:true,n:out.length})})}
  if(action==="notaTv"){const c=corp,S=c&&c.serii,CHEI=["tv4h","radar4h","tv1D","radar1D"],intreg=(v)=>Number.isInteger(v)&&v>=0,bunaS=(x)=>!!x&&typeof x==="object"&&intreg(x.n)&&intreg(x.k)&&x.k<=x.n&&intreg(x.zile);
    /* judecata: lipsă sau, pe fiecare serie de 4 ore, { gata, blocuri, … } - se țin doar câmpurile știute */
    const J=c&&c.judecata,bunaJ=(x)=>!!x&&typeof x==="object"&&typeof x.gata==="boolean"&&intreg(x.blocuri),ziS=(v)=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:null;
    const curJ=(x)=>x.gata?{gata:true,blocuri:x.blocuri,deLa:ziS(x.deLa),panaLa:ziS(x.panaLa),medie:nr(x.medie),p:nr(x.p),verdict:["DOVEDIT","NEDOVEDIT"].includes(x.verdict)?x.verdict:null}:{gata:false,blocuri:x.blocuri,trebuie:intreg(x.trebuie)?x.trebuie:null};
    if(!c||typeof c!=="object"||!(nr(c.la)>0)||c.la>Date.now()+600000||!intreg(c.zile)||!S||typeof S!=="object"||!CHEI.every((k)=>bunaS(S[k]))||(J!=null&&(typeof J!=="object"||!["tv4h","radar4h"].every((k)=>bunaJ(J[k])))))return json({error:"notaTv: la + zile + serii (tv4h, radar4h, tv1D, radar1D: n, k, zile) + judecata (tv4h, radar4h)"},400);
    const serii={};CHEI.forEach((k)=>{serii[k]={n:S[k].n,k:S[k].k,zile:S[k].zile}});
    await env.ISTORIC.put("nota-tv:bilant",JSON.stringify({la:c.la,zile:c.zile,serii,judecata:J?{tv4h:curJ(J.tv4h),radar4h:curJ(J.radar4h)}:null}));return json({ok:true})}
  if(action==="verdicteCalibrare"){const c=corp;if(!c||typeof c!=="object"||!(nr(c.la)>0)||!Array.isArray(c.calibrare))return json({error:"verdicteCalibrare: la + calibrare"},400);await env.ISTORIC.put("verdicte:calibrare",JSON.stringify(c));return json({ok:true})}
  if(action==="disciplinaBanda"){if(!(nr(corp&&corp.la)>0)||!Array.isArray(corp.tabel))return json({error:"disciplinaBanda: la + tabel"},400);await env.ISTORIC.put("disciplina:banda",JSON.stringify(corp));return json({ok:true})}
  if(action==="lectie"){const x=corp;if(!x||!(nr(x.la)>0)||!x.lectie||typeof x.lectie!=="object")return json({error:"lectie: la + lectie"},400);let l=[];try{l=JSON.parse(await env.ISTORIC.get("disciplina:lectii")||"[]")}catch{l=[]}if(!Array.isArray(l))l=[];l=l.filter(y=>y&&y.sapt!==x.sapt).concat([x]).slice(-26);await env.ISTORIC.put("disciplina:lectii",JSON.stringify(l));return json({ok:true,n:l.length})}
  if(action==="dvol"){const b=nr(corp&&corp.btc),e=nr(corp&&corp.eth);if(!(nr(corp&&corp.la)>0)||!(b>0||e>0))return json({error:"dvol: la + btc/eth"},400);await env.ISTORIC.put("piata:dvol",JSON.stringify({la:nr(corp.la),btc:b,eth:e}));return json({ok:true})}
  if(action==="universSua"){const h=corp&&corp.harta;if(!h||typeof h!=="object"||!(nr(corp.la)>0))return json({error:"universSua: la + harta"},400);const o={};for(const k of Object.keys(h).slice(0,12000)){const v=h[k];if(Array.isArray(v))o[String(k).toUpperCase().replace(/[^A-Z0-9.-]/g,"").slice(0,12)]=[String(v[0]||"").slice(0,40),String(v[1]||"").slice(0,80)]}await env.ISTORIC.put("univers:sua",JSON.stringify({la:nr(corp.la),harta:o}));return json({ok:true,n:Object.keys(o).length})}
  if(action==="caderi"){if(!(nr(corp&&corp.la)>0)||!/^\d{4}-\d{2}-\d{2}$/.test(String(corp.zi||""))||!Array.isArray(corp.lista)||corp.lista.length>20||!corp.urmarire||typeof corp.urmarire!=="object")return json({error:"caderi: la + zi + lista (≤ 20) + urmarire"},400);await env.ISTORIC.put("sugestii:caderi",JSON.stringify(corp));return json({ok:true})}   /* v100.308 */
  if(action==="directie"){if(!(nr(corp&&corp.la)>0)||!/^\d{4}-\d{2}-\d{2}$/.test(String(corp.zi||""))||!Array.isArray(corp.lista)||corp.lista.length>20||!corp.urmarire||typeof corp.urmarire!=="object")return json({error:"directie: la + zi + lista (≤ 20) + urmarire"},400);await env.ISTORIC.put("sugestii:directie",JSON.stringify(corp));return json({ok:true})}   /* v100.311 */
  if(action==="oscilo"){if(!(nr(corp&&corp.la)>0)||!/^\d{4}-\d{2}-\d{2}$/.test(String(corp.zi||""))||!Array.isArray(corp.lista)||corp.lista.length>30||!corp.urmarire||typeof corp.urmarire!=="object")return json({error:"oscilo: la + zi + lista (≤ 30) + urmarire"},400);await env.ISTORIC.put("sugestii:oscilo",JSON.stringify(corp));return json({ok:true})}   /* v100.353: Oscilo (în probă), din tura-oscilo.mjs */
  /* v100.360: proba „3 la rând” (scripts/lib/tura-trei-la-rand.mjs) - doar câmpurile știute; verdictul null, "tine" sau "nu-tine" */
  if(action==="drum"){const bot=idBot(corp&&corp.bot),d=corp&&corp.drum,numN=(v)=>v===null||(typeof v==="number"&&Number.isFinite(v));
    if(!bot||!d||typeof d!=="object"||Array.isArray(d)||!(nr(d.creat)>0)||!(nr(d.inchis)>0||d.viu===true)||!Array.isArray(d.p)||!d.p.length||d.p.length>1200||!d.p.every(r=>Array.isArray(r)&&r.length===5&&nr(r[0])>0&&nr(r[1])>0&&r.every(numN)))return json({error:"drum: bot, creat, inchis, p (cel mult 1200 de rânduri [t, preț, total, perechi, grile])"},400);
    /* I-909: nota botului PORNIT (`viu:true`, fără `inchis`): până unde s-a citit drumul (`scanat`) și dacă nota e bună (`stare`) */
    const ie=d.iesire&&typeof d.iesire==="object"&&nr(d.iesire.t)>0?{t:nr(d.iesire.t),total:nr(d.iesire.total),inv:nr(d.iesire.inv)}:null,viu=d.viu===true&&!(nr(d.inchis)>0);
    await env.ISTORIC.put("drum:"+bot,JSON.stringify({la:Date.now(),creat:nr(d.creat),inchis:nr(d.inchis),viu:viu?true:undefined,scanat:viu?nr(d.scanat):undefined,stare:viu&&["ok","taiat","gol","pornit-afara","mutat"].includes(d.stare)?d.stare:undefined,p:d.p,iesire:ie}));return json({ok:true,puncte:d.p.length})}
  if(action==="probaMargine"||action==="probaPierdere"||action==="probaTimp"){const eP=action==="probaPierdere",eT=action==="probaTimp",c=corp,ent=(v)=>Number.isInteger(v)&&v>=0,num=(v)=>v===null||(typeof v==="number"&&Number.isFinite(v)),ic=(v)=>v===null||(Array.isArray(v)&&v.length===2&&v.every(x=>typeof x==="number"&&Number.isFinite(x))),VER=[null,"inchiderea","lasatul","n-am aflat"];
    const parte=(p)=>p&&typeof p==="object"&&ent(p.n)&&ent(p.zile)&&num(p.medie)&&ic(p.ic)?{n:p.n,zile:p.zile,medie:p.medie,ic:p.ic}:null,grup=(p)=>p&&typeof p==="object"&&ent(p.n)&&num(p.medie)?{n:p.n,medie:p.medie,suma:nr(p.suma)}:null;
    if(!c||typeof c!=="object"||Array.isArray(c)||c.forma!==1||!(nr(c.la)>0)||c.la>Date.now()+600000||!ent(c.n)||!ent(c.zile)||!num(c.medie)||!num(c.suma)||!ic(c.ic)||!VER.includes(c.verdict)||!ent(c.minEpisoade)||!ent(c.minZile))return json({error:action+": forma 1, la, n, zile, minEpisoade, minZile (întregi), medie / suma (număr sau null), ic (null sau două numere), verdict (null, inchiderea, lasatul, n-am aflat)"},400);
    const B=c.boti&&typeof c.boti==="object"?c.boti:{},boti={};(eT?["total","judecati","ramasi","episoade","scurt","pePlus","faraDrum","drumTaiat","gol","vechi","necititi"]:eP?["total","judecati","ramasi","episoade","pestePrag","faraDrum","drumTaiat","gol","pornitSub","vechi","necititi"]:["total","judecati","ramasi","episoade","inGrid","faraDrum","drumTaiat","gol","mutat","pornitAfara","neutri","necititi"]).forEach(k=>{boti[k]=ent(B[k])?B[k]:0});
    /* verdictul se îngheață o singură dată (tura colectorului); `verdict` de sus e cel înghețat sau null */
    const g=c.inghetat,ing=g&&typeof g==="object"&&!Array.isArray(g)&&nr(g.la)>0&&ent(g.n)&&ent(g.zile)&&num(g.medie)&&num(g.suma)&&ic(g.ic)&&VER.includes(g.verdict)&&g.verdict!==null?{la:nr(g.la),n:g.n,zile:g.zile,medie:g.medie,suma:g.suma,ic:g.ic,verdict:g.verdict,seContrazic:g.seContrazic===true}:null;
    const dupa={};[1,4,24].forEach(h=>{const q=c.dupa&&c.dupa[h];dupa[h]=q&&typeof q==="object"&&ent(q.n)&&ent(q.intorsi)&&num(q.medie)?{n:q.n,intorsi:q.intorsi,medie:q.medie}:null});
    /* auditul 22.11 (🟡): un verdict DEJA înghețat în KV nu se înlocuiește cu altul - dacă tura colectorului și-a pierdut starea și ar îngheța a doua
       oară, pe alte date, rămâne cel dintâi („o singură privire”). Revizia reparațiilor (N7): cheia care NU se poate citi ⇒ 503, nu se scrie nimic
       (altfel un verdict înghețat necitit era înlocuit); o valoare stricată (JSON) nu mai are ce păstra și se rescrie. */
    let ingF=ing,tK=null;try{tK=await env.ISTORIC.get(eT?"proba:timp":eP?"proba:pierdere":"proba:margine")}catch{return json({error:action+": bilanțul de acum nu poate fi citit - nu scriu peste el (reîncearcă tura viitoare)"},503)}
    try{const vK=JSON.parse(tK||"null"),gK=vK&&vK.inghetat;if(gK&&typeof gK==="object"&&!Array.isArray(gK)&&nr(gK.la)>0&&VER.includes(gK.verdict)&&gK.verdict!==null)ingF=gK}catch{}
    const ob={forma:1,la:c.la,n:c.n,zile:c.zile,medie:c.medie,suma:c.suma,ic:c.ic,verdict:ingF?ingF.verdict:null,inghetat:ingF,seContrazic:c.seContrazic===true,minEpisoade:c.minEpisoade,minZile:c.minZile,vechi:parte(c.vechi),nou:parte(c.nou),dupa,cuStop:grup(c.cuStop),faraStop:grup(c.faraStop),boti};
    /* v100.377: proba pierderii („închid la −5% din sumă”) - aceeași formă, cheia ei, plus pragul și coada intervalului */
    if(eT){await env.ISTORIC.put("proba:timp",JSON.stringify(Object.assign({prag:nr(c.prag),coada:nr(c.coada),ore:nr(c.ore)},ob)));return json({ok:true})}   /* v100.377: proba timpului - aceeași formă, cheia ei */
    if(eP){await env.ISTORIC.put("proba:pierdere",JSON.stringify(Object.assign({prag:nr(c.prag),coada:nr(c.coada)},ob)));return json({ok:true})}
    await env.ISTORIC.put("proba:margine",JSON.stringify(ob));return json({ok:true})}
  if(action==="treiLaRand"){const c=corp,ent=(v)=>Number.isInteger(v)&&v>=0,zi=(v)=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v),num=(v)=>v===null||(typeof v==="number"&&Number.isFinite(v)),VER=[null,"tine","nu-tine"];
    if(!c||typeof c!=="object"||Array.isArray(c)||c.forma!==1||!(nr(c.la)>0)||c.la>Date.now()+600000||!zi(c.start)||!zi(c.limita)||!(c.ultimaZi===null||zi(c.ultimaZi))||!(Number.isInteger(c.prag)&&c.prag>=1&&c.prag<=50)||![c.N,c.B,c.zileJudecate,c.asteapta,c.zileCuDeclansare,c.zileConteaza,c.nD,c.nI].every(ent)||![c.statistica,c.mecanica,c.peste].every(num)||!(c.pH0===null||(typeof c.pH0==="number"&&c.pH0>=0&&c.pH0<=1))||!VER.includes(c.verdict)||!(c.verdict===null||(c.inghetat&&typeof c.inghetat==="object"&&!Array.isArray(c.inghetat))))return json({error:"treiLaRand: forma 1, la, start, limita, prag, N, B, zile (întregi), statistica / mecanica / peste / pH0 (număr sau null), verdict (null, tine, nu-tine)"},400);
    const g=c.inghetat,o={forma:1,la:c.la,start:c.start,limita:c.limita,prag:c.prag,N:c.N,B:c.B,alfa:nr(c.alfa),zileJudecate:c.zileJudecate,ultimaZi:c.ultimaZi,asteapta:c.asteapta,zileCuDeclansare:c.zileCuDeclansare,zileConteaza:c.zileConteaza,nD:c.nD,nI:c.nI,statistica:c.statistica,mecanica:c.mecanica,peste:c.peste,pH0:c.pH0,verdict:c.verdict,verdictLa:nr(c.verdictLa),
      inghetat:g&&typeof g==="object"&&!Array.isArray(g)?{la:nr(g.la),verdict:VER.includes(g.verdict)?g.verdict:null,motiv:g.motiv==="N"||g.motiv==="limita"?g.motiv:null,pana:zi(g.pana)?g.pana:null,zile:nr(g.zile),zileConteaza:nr(g.zileConteaza),zileCuDeclansare:nr(g.zileCuDeclansare),nD:nr(g.nD),nI:nr(g.nI),statistica:nr(g.statistica),mecanica:nr(g.mecanica),peste:nr(g.peste),pH0:nr(g.pH0)}:null};
    await env.ISTORIC.put("proba:treiLaRand",JSON.stringify(o));return json({ok:true})}
  // v100.312 (I-843): o părere nouă, sau ștearsă în primele 15 minute. Ora notării o pune serverul; o oră din trecut (cel mult 3 zile) rămâne
  // marcată „trecută mai târziu”. Prețurile (la notare și la termen) le citește colectorul din Binance, din lumânarea de 1 minut a orei.
  if(action==="pareri")return peCheie("kv:pareri",async()=>{
    let l=[];try{l=JSON.parse(await env.ISTORIC.get("pareri:lista")||"[]")}catch{l=[]}if(!Array.isArray(l))l=[];
    const acum=Date.now(),op=String(corp&&corp.op||"");
    if(op==="sterge"){const id=String(corp.id||"").slice(0,40),x=l.find(p=>p&&p.id===id);if(!x)return json({error:"părerea nu există"},404);if(acum-(nr(x.creat)||0)>15*60000)return json({error:"după 15 minute o părere nu se mai șterge"},409);l=l.filter(p=>p!==x);await env.ISTORIC.put("pareri:lista",JSON.stringify(l));return json({ok:true,n:l.length})}
    if(op!=="adauga")return json({error:"op: adauga sau sterge"},400);
    const s=String(corp.s||"").toUpperCase().replace(/[^A-Z0-9]/g,"").replace(/USDT(PERP)?$/,"").slice(0,15),p=nr(corp.p),zile=nr(corp.zile),autor=corp.autor==="claude"?"claude":corp.autor==="eu"?"eu":"";
    if(!s||!(p>=0.01&&p<=0.99)||![1,3,7,14,30].includes(zile)||!autor)return json({error:"părerea: moneda, șansa între 1 și 99 %, orizontul 1, 3, 7, 14 sau 30 de zile, autorul"},400);
    let la=acum,retro=false;const lc=nr(corp.la);
    if(lc!=null){if(lc>acum+60000||lc<acum-3*864e5)return json({error:"ora notării: cel mult 3 zile în urmă"},400);if(acum-lc>10*60000){la=Math.floor(lc/60000)*60000;retro=true}}
    if(la+zile*864e5<=acum+3600000)return json({error:"termenul părerii a trecut deja (sau trece în mai puțin de o oră): rezultatul s-ar ști dinainte"},400);   /* revizia: fără păreri pe un rezultat cunoscut */
    if(l.length>=3000)return json({error:"caietul e plin (3.000 de păreri)"},409);
    const m2=nr(corp.m2),nota=String(corp.nota||"").replace(/[\u0000-\u001f]/g," ").slice(0,200).trim();
    const x={id:la.toString(36)+"-"+Math.random().toString(36).slice(2,7),s,p:Math.round(p*100)/100,zile,autor,la,creat:acum};
    if(retro)x.retro=true;if(m2!=null&&m2>0&&m2<1&&zile===7)x.m2=Math.round(m2*1000)/1000;   /* revizia: M2 prezice 7 zile - pe alt orizont comparația n-ar avea sens */if(nota)x.nota=nota;
    l.push(x);await env.ISTORIC.put("pareri:lista",JSON.stringify(l));return json({ok:true,parere:x,n:l.length});
  });
  // v100.312: judecățile caietului, scrise ÎNTREGI de colector (tura-pareri.mjs); pagina nu le atinge
  if(action==="pareriJudecate"){const j=corp&&corp.judecate;if(!(nr(corp&&corp.la)>0)||!j||typeof j!=="object"||Array.isArray(j)||Object.keys(j).length>3600)return json({error:"pareriJudecate: la + judecate (≤ 3.600)"},400);await env.ISTORIC.put("pareri:judecate",JSON.stringify(j));return json({ok:true})}
  // v100.312: stadiul probei A (Trade-ul zilei), pentru pagina Probe
  // v100.313: curba stopului - d crescător (≤ 200), p24 / p72 de aceeași lungime, între 0 și 1, necrescătoare (supraviețuire)
  if(action==="curbaStop"){const c=corp&&corp.curba,nu=x=>typeof x==="number"&&isFinite(x),okP=H=>Array.isArray(c["p"+H])&&c["p"+H].length===c.d.length&&c["p"+H].every((x,k,a)=>nu(x)&&x>=0&&x<=1&&(!k||x<=a[k-1]+1e-12));if(!c||typeof c!=="object"||!(nu(c.la)&&c.la>0)||!Array.isArray(c.d)||!c.d.length||c.d.length>200||!c.d.every((x,k)=>nu(x)&&x>0&&(!k||x>c.d[k-1]))||!okP(24)||!okP(72))return json({error:"curbaStop: la + d crescător + p24 / p72 între 0 și 1"},400);await env.ISTORIC.put("curbaStop",JSON.stringify({la:nr(c.la),zile:nr(c.zile)||30,perechi:Math.max(0,Math.round(nr(c.perechi)||0)),d:c.d.map(Number),p24:c.p24.map(Number),p72:c.p72.map(Number),n24:Math.max(0,Math.round(nr(c.n24)||0)),n72:Math.max(0,Math.round(nr(c.n72)||0))}));return json({ok:true})}
  /* v100.331 (el, 12.11: „3 … fă tot”): lărgimea crypto a Piața azi, socotită de colector la 30 min - curățată: doar numerele și stările cunoscute, fără rândurile monedelor */
  if(action==="largimeCrypto"){const L=corp&&corp.largime,la=nr(corp&&corp.la),ST=["BULLISH","BEARISH","NEUTRAL","UNAVAILABLE"],DV=["NONE","BEARISH DIVERGENCE","BULLISH DIVERGENCE"];
    if(!L||typeof L!=="object"||!(la>0)||!ST.includes(L.state))return json({error:"largimeCrypto: la + largime cu stare"},400);
    const o={state:L.state,divergence:DV.includes(L.divergence)?L.divergence:"NONE"};
    for(const k of ["score","participation","trend","above20","above50","above200","momentum","volume","highs","lows","highLow","coverage","n","total","altParticipation","benchmarkReturn","ts"])o[k]=nr(L[k]);
    for(const k of ["depth","market","source","universe"])o[k]=typeof L[k]==="string"?L[k].slice(0,60):null;
    await env.ISTORIC.put("largime-crypto",JSON.stringify({la,largime:o}));return json({ok:true})}
  /* v100.395 (el, 26.11: „caută automat mereu genul ăsta de monede”): monedele de bot direcțional - curățate: simboluri, numere, motivele de junk ca text scurt */
  /* v100.398 (I-972): aprinderile văzute de colector pe pagina „Agitate acum” - curățate câmp cu câmp (simbolul doar litere mari și cifre) */
  if(action==="agitate"){const la=nr(corp&&corp.la),ap=corp&&corp.aprinse,SA=/^[A-Z0-9]{1,15}$/;
    if(!(la>0)||!Array.isArray(ap)||ap.length>60)return json({error:"agitate: la + aprinse (cel mult 60)"},400);
    const aprinse=[];for(const x of ap){if(!x||typeof x!=="object"||!SA.test(String(x.s||""))||!(nr(x.la)>0))return json({error:"agitate: aprindere stricata"},400);aprinse.push({s:String(x.s),la:nr(x.la),amp:nr(x.amp),net:nr(x.net),ori:nr(x.ori),pret:nr(x.pret),...(x.piata===true?{piata:true}:{})})}
    const pg=corp.prag&&typeof corp.prag==="object"&&!Array.isArray(corp.prag)?{amp:nr(corp.prag.amp),ori:nr(corp.prag.ori)}:null;
    const bl=corp.bilant&&typeof corp.bilant==="object"&&!Array.isArray(corp.bilant)?curataBilant(corp.bilant,0):null,bilant=bl&&JSON.stringify(bl).length<=BILANT_MAX?bl:null;   /* v100.399: rezumatul bilanțului, curățat; prea mare ⇒ fără el */
    await env.ISTORIC.put("agitate",JSON.stringify({la,n:nr(corp.n),masurate:nr(corp.masurate),prag:pg,mesaje24:nr(corp.mesaje24)||0,aprinse,bilant}));return json({ok:true,aprinse:aprinse.length})}
  if(action==="monedeBot"){const la=nr(corp&&corp.la),mo=corp&&corp.monede,SYM=/^[\p{Lu}\p{Lo}\p{N}]{1,30}USDT$/u,S=/^[\p{Lu}\p{Lo}\p{N}]{1,30}$/u,lst=a=>Array.isArray(a)&&a.length<=10&&a.every(x=>S.test(String(x)));
    const opt=a=>a==null||lst(a);   /* el, 26.11: + revenire / range (lipsă = goale) */
    if(!(la>0)||!Array.isArray(mo)||!mo.length||mo.length>300||!lst(corp.short)||!lst(corp.long)||!opt(corp.revenire)||!opt(corp.range))return json({error:"monedeBot: la + monede (1-300) + short / long / revenire / range (≤ 10)"},400);
    const NUM=["pret","vol","oi","sprBp","zile","fund","r14","er14","r3","er3","r24","amp","taria"],monede=[];
    for(const x of mo){if(!x||typeof x!=="object"||!SYM.test(String(x.sym||""))||!S.test(String(x.s||"")))return json({error:"monedeBot: moneda stricata"},400);
      const m={sym:x.sym,s:x.s,pionex:x.pionex===true,agitata:x.agitata===true,revine:x.revine===true,parte:x.parte==="short"||x.parte==="long"?x.parte:null,ppstCuParte:typeof x.ppstCuParte==="boolean"?x.ppstCuParte:null,
        junk:Array.isArray(x.junk)?x.junk.slice(0,6).map(t=>String(t).slice(0,120)):[]};for(const k of NUM)m[k]=nr(x[k]);
      const p=x.ppst1h;m.ppst1h=p&&(p.dir==="SUS"||p.dir==="JOS")?{dir:p.dir,bare:nr(p.bare),dist:nr(p.dist),linia:nr(p.linia)}:null;monede.push(m)}
    /* v100.396 (I-961): puterea dinainte (efectul minim detectabil la 26 de ferestre), curățată câmp cu câmp */
    const PU=p=>p&&typeof p==="object"&&!Array.isArray(p)?{mde:nr(p.mde),lo:nr(p.lo),hi:nr(p.hi),n:nr(p.n),nT:nr(p.nT),bani:nr(p.bani),poate:["da","nu","la-limita"].includes(p.poate)?p.poate:null}:null;
    const U=corp.urmarire,up=k=>{const z=U&&U[k];return z?{zile:nr(z.zile)||0,ferestre:nr(z.ferestre)||0,medie:nr(z.medie),pePlus:nr(z.pePlus),putere:PU(z.putere)}:{zile:0,ferestre:0}};   /* v100.396: + ferestrele independente */
    await env.ISTORIC.put("monede-bot",JSON.stringify({la,n:nr(corp.n),nPionex:nr(corp.nPionex),monede,short:corp.short.map(String),long:corp.long.map(String),revenire:(corp.revenire||[]).map(String),range:(corp.range||[]).map(String),urmarire:{short:up("short"),long:up("long"),inAsteptare:nr(U&&U.inAsteptare)||0,nejudecate:nr(U&&U.nejudecate)||0},
      /* v100.396 (I-949): proba listei cu regula lui (rezumatul colectorului, curățat câmp cu câmp) */
      ...(corp.regula&&typeof corp.regula==="object"&&!Array.isArray(corp.regula)?{regula:(()=>{const R=corp.regula,VR=["se-aduna","merge","ajuta-dar-pierde","nu-ajuta","n-am-aflat"],pp=k=>{const z=R[k];return z&&typeof z==="object"?{ferestre:nr(z.ferestre)||0,tranzactiiLista:nr(z.tranzactiiLista)||0,tranzactiiMartor:nr(z.tranzactiiMartor)||0,lista:nr(z.lista),martor:nr(z.martor),dif:nr(z.dif),verdict:VR.includes(z.verdict)?z.verdict:"se-aduna",inghetat:nr(z.inghetat),putere:PU(z.putere)}:null};return {short:pp("short"),long:pp("long"),nVerdict:nr(R.nVerdict)||26,inAsteptare:nr(R.inAsteptare)||0,nejudecate:nr(R.nejudecate)||0}})()}:{})}));return json({ok:true,monede:monede.length})}
  /* v100.403 (el, 02.12: „in radar vreau sa pui in sugestii cu scor de la 1-10 primele 20 de monezi in trend puternic de pe pionex si directia lui”): lista „Trend
     puternic acum” de la colector (scripts/lib/tura-trend-puternic.mjs, la o bară de 4 h nouă), curățată câmp cu câmp. Un rând stricat ⇒ 400 pe tot corpul (mesajul
     spune câmpul, nu valoarea primită); câmpurile necunoscute nu se țin; lista goală = o zi fără trend, nu eroare; rezumatul urmăririi trece prin curataBilant și
     peste BILANT_MAX nu se ține; fără expirationTtl: o listă veche rămâne și pagina o arată VECHE (nu dispare). */
  /* v100.408: „Semnale aliniate” de la colector (scripts/lib/tura-semnale-aliniate.mjs), curățată câmp cu câmp; un rând stricat ⇒ 400 pe tot corpul, lista de dinainte rămâne */
  if(action==="aliniate"){const fin=v=>typeof v==="number"&&Number.isFinite(v),l=corp&&corp.lista,ob=x=>!!x&&typeof x==="object"&&!Array.isArray(x),int=v=>Number.isInteger(v)&&v>=0,TF=["4h","1h","15m","5m","1m"],MO=["vechi","fugit","intins"];
    if(!ob(corp)||!(fin(corp.la)&&corp.la>0)||!Array.isArray(l)||l.length>100)return json({error:"aliniate: la + lista (0-100)"},400);
    const rau=x=>{if(!ob(x))return "nu e obiect";if(typeof x.s!=="string"||!/^[A-Z0-9]{1,20}$/.test(x.s))return "s";if(x.parte!=="long"&&x.parte!=="short")return "parte";if(!["proaspat","retragere","tarziu"].includes(x.stare))return "stare";
      if(!ob(x.dir)||TF.some(t=>!(x.dir[t]===1||x.dir[t]===-1||x.dir[t]===0||(t==="1m"&&x.dir[t]==null))))return "dir";if(!int(x.min))return "min";if(!fin(x.mers))return "mers";if(!(fin(x.pret)&&x.pret>0))return "pret";if(!(fin(x.vol)&&x.vol>=0))return "vol";
      if(!Array.isArray(x.motive)||x.motive.length>3||x.motive.some(m=>!MO.includes(m)))return "motive";return null};
    const lista=[];for(const x of l){const k=rau(x);if(k)return json({error:"aliniate: rând stricat ("+k+")"},400);const dir={};for(const t of TF)dir[t]=x.dir[t]==null?null:x.dir[t];lista.push({s:x.s,parte:x.parte,stare:x.stare,dir,min:x.min,plin:x.plin===true,mers:x.mers,motive:x.motive.slice(),pret:x.pret,vol:x.vol})}
    const N=ob(corp.n)?corp.n:{},n={};for(const k of ["univers","spread","faraBinance","altPret","lipsa","masurate","nealiniate","nehotarate"])n[k]=int(N[k])?N[k]:0;
    const J=ob(corp.jurnal)?corp.jurnal:{},jurnal={deschise:int(J.deschise)?J.deschise:0,pierdute:int(J.pierdute)?J.pierdute:0,deLa:fin(J.deLa)?J.deLa:null,zileVerdict:int(J.zileVerdict)?J.zileVerdict:60,minIntrari:int(J.minIntrari)?J.minIntrari:200};
    for(const t of ["proaspat","retragere"]){const q=ob(J[t])?J[t]:{},w=ob(q.verdict)&&["merge","nu-ajuta","n-am-aflat"].includes(q.verdict.v)?q.verdict:null,v=w?{v:w.v}:null;if(w)for(const k of ["la","n","zile","M","Mlo","Mhi","E","Elo","Ehi"])v[k]=fin(w[k])?w[k]:null;jurnal[t]={n:int(q.n)?q.n:0,zile:int(q.zile)?q.zile:0,verdict:v}}
    await env.ISTORIC.put("aliniate",JSON.stringify({la:corp.la,n,lista,jurnal}));return json({ok:true,lista:lista.length})}
  if(action==="trendPuternic"){const fin=v=>typeof v==="number"&&Number.isFinite(v),l=corp&&corp.lista,SP=/^[A-Z0-9]{1,20}$/,NP=["er14","er3","r14","r3","amp","vol","pret","f7"];
    if(!corp||typeof corp!=="object"||Array.isArray(corp)||!(fin(corp.la)&&corp.la>0)||!(fin(corp.bara)&&corp.bara>0)||!Array.isArray(l)||l.length>20)return json({error:"trendPuternic: la + bara + lista (0-20)"},400);
    const rau=x=>{if(!x||typeof x!=="object"||Array.isArray(x))return "nu e obiect";if(typeof x.s!=="string"||!SP.test(x.s))return "s";if(x.sym!==x.s+"_USDT_PERP")return "sym";if(x.parte!=="long"&&x.parte!=="short")return "parte";if(!Number.isInteger(x.scor)||x.scor<1||x.scor>10)return "scor";
      for(const k of NP)if(x[k]!=null&&!fin(x[k]))return k;if(x.spark!=null&&!(Array.isArray(x.spark)&&x.spark.length<=30&&x.spark.every(v=>fin(v)&&v>0)))return "spark";return null};
    const lista=[];for(const x of l){const k=rau(x);if(k)return json({error:"trendPuternic: rând stricat ("+k+")"},400);const r={s:x.s,sym:x.sym,parte:x.parte,scor:x.scor};for(const c of NP)r[c]=x[c]==null?null:x[c];r.spark=x.spark==null?[]:x.spark.slice();lista.push(r)}
    const N=corp.n&&typeof corp.n==="object"&&!Array.isArray(corp.n)?corp.n:{},n={};for(const k of ["univers","masurate","puternice","inUrma","faraFisier","bareLipsa","barePutine","faraFunding","altNume","stabile"])n[k]=Number.isInteger(N[k])&&N[k]>=0?N[k]:0;
    const U=corp.urmarire,ub=U&&typeof U==="object"&&!Array.isArray(U)?curataBilant(U,0):null,urmarire=ub&&JSON.stringify(ub).length<=BILANT_MAX?ub:null;
    await env.ISTORIC.put("trend-puternic",JSON.stringify({la:corp.la,bara:corp.bara,n,lista,urmarire}));return json({ok:true,lista:lista.length})}
  if(action==="probaA"){const zp=nr(corp&&corp.zile);if(!(nr(corp&&corp.la)>0)||zp===null||!(zp>=0))return json({error:"probaA: la + zile"},400);await env.ISTORIC.put("sugestii:probaA",JSON.stringify(corp));return json({ok:true})}
  // v100.344 (16.11): proba gridului - doar numere și zile curățate; rezumatul cu verdictul scris de colector (regulile din scripts/lib/proba-grid.mjs)
  // v100.349 (auditul Grid, el: „fiecare fișă calculată se notează și se judecă după cât o ții, pe bare de 1 minut”): una pe monedă, zi (UTC) și fereastră
  // v100.349 (auditul Grid, el: „pe server”): aparatul trimite listele lui; serverul le unește cu ce are (după id, câștigă m mai mare; cele șterse nu revin)
  /* v100.358 (Jurnal de trade, el: „notițele pe server”): aparatul trimite notițele lui {id:{t,m}}; serverul le unește cu ce are - pe fiecare id
     câștigă cea scrisă mai târziu (m); textul gol rămâne ca „ștearsă” (cu m), ca o notiță ștearsă pe telefon să nu revină de pe PC. Doar text, ≤ 1000 de semne. */
  if(action==="jtNote"){const c=corp&&corp.note;if(!c||typeof c!=="object"||Array.isArray(c))return json({error:"jtNote: note {id:{t,m}}"},400);
    const curat={};for(const id of Object.keys(c).slice(0,6000)){const e=c[id];if(!/^[A-Za-z0-9_:.-]{1,60}$/.test(id)||!e||typeof e!=="object")continue;const m0=nr(e.m),m=m0>Date.now()+60000?Date.now():m0,t=typeof e.t==="string"?e.t.slice(0,1000):null;if(!(m>0)||t===null)continue;curat[id]={t,m}}   /* revizia: m din viitor ⇒ acum */
    return peCheie("kv:jurnal:note",async()=>{let v=null;try{v=JSON.parse(await env.ISTORIC.get("jurnal:note")||"null")}catch{v=null}const note=v&&v.note&&typeof v.note==="object"?v.note:{};
      let schimbat=false;for(const id of Object.keys(curat))if(!note[id]||(nr(note[id].m)||0)<curat[id].m||((nr(note[id].m)||0)===curat[id].m&&note[id].t!==curat[id].t)){note[id]=curat[id];schimbat=true}
      if(!schimbat)return json({la:v&&v.la||null,note});   // nimic nou ⇒ fără scriere în KV
      const chei=Object.keys(note);if(chei.length>6000)chei.sort((a,b)=>(nr(note[a].m)||0)-(nr(note[b].m)||0)).slice(0,chei.length-6000).forEach(k=>{delete note[k]});
      const o={la:Date.now(),note};await env.ISTORIC.put("jurnal:note",JSON.stringify(o));return json(o)});
  }
  if(action==="gridJurnal"){const c=corp||{},lista=(x,max)=>Array.isArray(x)?x.filter(e=>e&&typeof e==="object"&&!Array.isArray(e)&&typeof e.id==="string"&&e.id.length<=60&&JSON.stringify(e).length<=8000).slice(-max):null,sir=(x,max)=>Array.isArray(x)?x.filter(e=>typeof e==="string"&&e.length<=60).slice(-max):null;
    const J=lista(c.jurnal,600),Hh=lista(c.hartie,150),I=sir(c.ignorati,500),S=sir(c.sterse,2000);if(!J||!Hh||!I||!S)return json({error:"gridJurnal: listele (jurnal, hartie, ignorati, sterse)"},400);
    let v=null;try{v=JSON.parse(await env.ISTORIC.get("grid:jurnal")||"null")}catch{v=null}v=v&&typeof v==="object"?v:{jurnal:[],hartie:[],ignorati:[],sterse:[]};
    const sterse=[...new Set((Array.isArray(v.sterse)?v.sterse:[]).concat(S))].slice(-2000),sS=new Set(sterse);
    const uneste=(a,b,max)=>{const m=new Map();for(const e of (Array.isArray(a)?a:[]).concat(b)){if(!e||sS.has(e.id))continue;const x=m.get(e.id);if(!x||(Number(e.m)||0)>=(Number(x.m)||0))m.set(e.id,e)}return [...m.values()].sort((p,q)=>(Number(p.t||p.pornit)||0)-(Number(q.t||q.pornit)||0)).slice(-max)};
    const o={la:Date.now(),jurnal:uneste(v.jurnal,J,600),hartie:uneste(v.hartie,Hh,150),ignorati:[...new Set((Array.isArray(v.ignorati)?v.ignorati:[]).concat(I))].slice(-500),sterse};
    await env.ISTORIC.put("grid:jurnal",JSON.stringify(o));return json(o)}
  /* v100.351 (ideea 3): o simulare de bot nou din Simulator - o notă pe monedă, setare și zi; doar numere și felul din listă; 60 de zile, cel mult 1500 */
  if(action==="simNota"){const n=corp||{},sim=String(n.sim||"").toUpperCase().replace(/[^A-Z0-9_]/g,"").slice(0,40),t=nr(n.t),tUrm=nr(n.tUrm),p=nr(n.p),media=nr(n.media),x=n.st&&typeof n.st==="object"?n.st:{};
    /* v100.352 (auditul): nota se trimite la simulare ⇒ t din ultimele 10 minute (o notă veche s-ar judeca pe un rezultat deja știut), ultima bară cu cel mult 2 h înainte, limite pe cifre */
    if(!/^[A-Z0-9]{1,24}_USDT_PERP$/.test(sim)||!(t>0)||t>Date.now()+120000||t<Date.now()-600000||!(tUrm>0)||tUrm>t+3600000||tUrm<t-7200000||!(p>=0&&p<=1)||media===null||Math.abs(media)>1e6||!["porni","nu","alt"].includes(n.fel))return json({error:"simNota: câmpurile"},400);
    const jos=nr(x.jos),sus=nr(x.sus),gr=nr(x.grile),lev=nr(x.levier),suma=nr(x.suma);if(!(jos>0&&sus>jos&&gr>=2&&gr<=500&&lev>=1&&lev<=125&&suma>0&&suma<1e7)||!["long","short","neutru"].includes(x.dir))return json({error:"simNota: setarea"},400);
    const sj=x.stop&&nr(x.stop.jos)>0?nr(x.stop.jos):null,ss=x.stop&&nr(x.stop.sus)>0?nr(x.stop.sus):null,tp=nr(x.tp)>0?nr(x.tp):null,sr=nr(x.stopRaport)<0?nr(x.stopRaport):null;
    const fz=nr(x.fundingZi)||0;if(Math.abs(fz)>0.05)return json({error:"simNota: funding"},400);const sp=sj||ss?{}:null;if(sj)sp.jos=sj;if(ss)sp.sus=ss;   /* v100.352: stopul doar cu părțile care există */
    const st={jos,sus,grile:Math.round(gr),levier:lev,dir:x.dir,suma,stop:sp,tp,stopRaport:sr,tip:x.tip==="aritmetic"?"aritmetic":"geometric",fundingZi:fz,fundingCost:!!x.fundingCost},vN=Math.round(nr(n.v)||1);if(!(vN>=1&&vN<=99))return json({error:"simNota: v"},400);
    const k=sim+"|"+new Date(t).toISOString().slice(0,10)+"|"+[jos,sus,st.grile,lev,x.dir,sj,ss,tp,sr].map(v=>v===null?"":Number(v).toPrecision(6)).join(",");let hk=0;for(let i=0;i<k.length;i++)hk=(hk*31+k.charCodeAt(i))>>>0;
    // v100.352 (auditul): citește-modifică-scrie pe rând (două simulări trimise deodată nu-și mai șterg nota); id-ul cu amprenta setării (unic și în aceeași milisecundă)
    return peCheie("kv:sim:note",async()=>{let l=[];try{l=JSON.parse(await env.ISTORIC.get("sim:note")||"[]")}catch{l=[]}if(!Array.isArray(l))l=[];if(l.some(y=>y&&y.k===k))return json({ok:true,nou:false});
    l.push({id:sim.replace(/_USDT_PERP$/,"").slice(0,16)+"-"+t.toString(36)+"-"+hk.toString(36),k,sim,t,tUrm,st,p,media,fel:n.fel,v:vN});
    const de=Date.now()-60*86400000;await env.ISTORIC.put("sim:note",JSON.stringify(l.filter(y=>y&&y.t>de).slice(-1500)));return json({ok:true,nou:true})})}
  if(action==="simUrmarire"){if(!(nr(corp&&corp.la)>0))return json({error:"simUrmarire: la"},400);const z=corp.rezumat&&typeof corp.rezumat==="object"?corp.rezumat:{},g=v=>v&&typeof v==="object"?{n:nr(v.n),plus:nr(v.plus),medie:nr(v.medie),prezis:nr(v.prezis)}:null;
    await env.ISTORIC.put("sim:urmarire",JSON.stringify({la:nr(corp.la),rezumat:{n:nr(z.n),zile:nr(z.zile),brier:nr(z.brier),brierBaza:nr(z.brierBaza),baza:nr(z.baza),porni:g(z.porni),nu:g(z.nu),text:String(z.text||"").slice(0,600)}}));return json({ok:true})}
  if(action==="fisaNota"){const n=corp||{},sim=String(n.simbol||"").toUpperCase().replace(/[^A-Z0-9_]/g,"").slice(0,40),t=nr(n.t),H=nr(n.H);
    if(!/^[A-Z0-9]{1,24}_USDT_PERP$/.test(sim)||!(t>0)||t>Date.now()+120000||![1,2,3].includes(H)||!["long","short","neutru"].includes(n.dir)||!["porneste","asteapta","nu","fara-date"].includes(n.nivel)||!["ta","mea","des"].includes(n.cheie))return json({error:"fisaNota: câmpurile"},400);
    const pret=nr(n.pret),jos=nr(n.jos),sus=nr(n.sus),gr=nr(n.grile),lev=nr(n.levier);if(!(pret>0&&jos>0&&sus>jos&&gr>=1&&gr<=500&&lev>=1&&lev<=125))return json({error:"fisaNota: gridul"},400);
    let l=[];try{l=JSON.parse(await env.ISTORIC.get("grid:fise")||"[]")}catch{l=[]}if(!Array.isArray(l))l=[];
    const k=sim+"|"+new Date(t).toISOString().slice(0,10)+"|"+n.cheie;if(l.some(x=>x&&x.k===k))return json({ok:true,nou:false});
    l.push({id:sim.replace(/_USDT_PERP$/,"").slice(0,16)+"-"+t.toString(36),k,simbol:sim,t,H,dir:n.dir,nivel:n.nivel,cheie:n.cheie,pret,jos,sus,grile:Math.round(gr),levier:lev,stopJos:nr(n.stopJos),stopSus:nr(n.stopSus),pr:nr(n.pr),bare:[24,96].includes(nr(n.bare))?nr(n.bare):null/* v100.357 (I-896) */});
    const de=Date.now()-200*86400000;await env.ISTORIC.put("grid:fise",JSON.stringify(l.filter(x=>x&&x.t>de).slice(-4000)));return json({ok:true,nou:true})}
  if(action==="fiseUrmarire"){if(!(nr(corp&&corp.la)>0))return json({error:"fiseUrmarire: la"},400);const s=JSON.stringify({la:nr(corp.la),rezumat:corp.rezumat&&typeof corp.rezumat==="object"?corp.rezumat:{},proba:corp.proba&&typeof corp.proba==="object"?corp.proba:null,judecate:Array.isArray(corp.judecate)?corp.judecate.slice(-60):[],total:nr(corp.total),nejudecate:nr(corp.nejudecate)});if(s.length>200000)return json({error:"fiseUrmarire: prea mare"},413);await env.ISTORIC.put("grid:fiseUrmarire",s);return json({ok:true})}
  if(action==="probaGrid"){if(!(nr(corp&&corp.la)>0))return json({error:"probaGrid: la"},400);const VD=["în probă","alege mai bine decât întâmplarea","mai rău decât întâmplarea","n-am aflat"],r=corp.rezumat&&typeof corp.rezumat==="object"?corp.rezumat:{};
    const o={la:nr(corp.la),start:/^\d{4}-\d{2}-\d{2}$/.test(String(corp.start||""))?corp.start:null,deschise:nr(corp.deschise),zile:(Array.isArray(corp.zile)?corp.zile:[]).filter(z=>z&&/^\d{4}-\d{2}-\d{2}$/.test(String(z.zi))).slice(-120).map(z=>({zi:z.zi,D:nr(z.D),Dsus:nr(z.Dsus),l:nr(z.l),a:nr(z.a),nL:nr(z.nL),nA:nr(z.nA),mpL:nr(z.mpL),mpA:nr(z.mpA)})),
      rezumat:{zile:nr(r.zile),ferestre:nr(r.ferestre),medie:nr(r.medie),mediaZilelor:nr(r.mediaZilelor),sd:nr(r.sd),t:nr(r.t),mde:nr(r.mde),pePlus:nr(r.pePlus),verdict:VD.includes(r.verdict)?r.verdict:"în probă",drumuriDeAcord:r.drumuriDeAcord!==false,sus:r.sus&&typeof r.sus==="object"?{mediaZilelor:nr(r.sus.mediaZilelor),t:nr(r.sus.t),verdict:VD.includes(r.sus.verdict)?r.sus.verdict:null}:null}};
    await env.ISTORIC.put("sugestii:probaGrid",JSON.stringify(o));return json({ok:true})}
  if(action==="trend12"){if(!(nr(corp&&corp.la)>0)||!/^\d{4}-\d{2}-\d{2}$/.test(String(corp.dataUltimei||""))||!Array.isArray(corp.top)||!corp.top.length||corp.top.length>40)return json({error:"trend12: la + dataUltimei + top"},400);await env.ISTORIC.put("sugestii:trend12",JSON.stringify(corp));return json({ok:true})}
  if(action==="sectoareTop"){if(!(nr(corp&&corp.la)>0)||!Array.isArray(corp.sectoare))return json({error:"sectoareTop: la + sectoare"},400);await env.ISTORIC.put("sugestii:sectoare",JSON.stringify(corp));return json({ok:true})}
  if(action==="contZi"){const z=String(corp&&corp.z||"");if(!/^\d{4}-\d{2}-\d{2}$/.test(z)||!(nr(corp.valoare)>0))return json({error:"contZi: z și valoare"},400);
    return peCheie("kv:cont:zile",async()=>{   // v100.259 (auditul 23.10, punctul 7): pe rând
    let l=[];try{l=JSON.parse(await env.ISTORIC.get("cont:zile")||"[]")}catch{l=[]}if(!Array.isArray(l))l=[];
    const row={z,valoare:nr(corp.valoare),complet:corp.complet===true,pionex:nr(corp.pionex),t212:nr(corp.t212),salt:nr(corp.salt)};
    const tRez=nr(corp.t212Rez);if(tRez!==null)row.t212Rez=tRez;   /* v100.396 (I-947): ppl + result T212 - fluxul de bani se scoate din schimbare */
    if(typeof corp.pauza==="boolean")row.pauza=corp.pauza;const pn=nr(corp.pauzaN);if(pn>0)row.pauzaN=Math.round(pn);
    if(corp.raportStare==="ok"||corp.raportStare==="vechi"||corp.raportStare==="lipsa")row.raportStare=corp.raportStare;
    if(typeof corp.eveniment==="string")row.eveniment=String(corp.eveniment).slice(0,160);
    const laZi=nr(corp.la);if(laZi>0)row.la=Math.round(laZi);   // v100.238: ora pozei, doar dacă a venit; o citire picată nu inventează ora
    const cit=nr(corp.citit);if(cit>0)row.citit=Math.round(cit);   // v100.369: ora citirii valorii (ultima citire a zilei = închiderea ei; pagina o spune)
    if(corp.fundingAtentie==="long"||corp.fundingAtentie==="short")row.fundingAtentie=corp.fundingAtentie;   // v100.239: semnul zilei, doar aceste două; golul nu se inventează
    const rap=corp.raport;if(rap&&typeof rap==="object"&&!Array.isArray(rap)){const tot=rap.valoare?nr(rap.valoare.total):null,va=rap.risc?nr(rap.risc.var95):null,va2=rap.risc?nr(rap.risc.var95a):null;if(tot!==null||va!==null)row.raport={valoare:tot!==null?{total:tot}:null,risc:va!==null?(va2>0?{var95:va,var95a:va2}:{var95:va}):null}}   /* v100.370: + pragul „de acum” (var95a), pentru proba pe zilele reale */
    l=l.filter(x=>x&&x.z!==z).concat([row]).sort((a,b)=>a.z<b.z?-1:1).slice(-800);await env.ISTORIC.put("cont:zile",JSON.stringify(l));return json({ok:true,n:l.length})})}
  if(action==="risc"){const r=corp&&corp.risc;if(!r||typeof r!=="object"||Array.isArray(r)||!(nr(r.la)>0))return json({error:"risc: raportul cu „la”"},400);await env.ISTORIC.put("risc",JSON.stringify(r));return json({ok:true})}
  if(action==="carnet"){const r=corp&&corp.carnet;if(!r||typeof r!=="object"||Array.isArray(r)||!(nr(r.la)>0))return json({error:"carnet: raportul cu „la”"},400);await env.ISTORIC.put("carnet",JSON.stringify(r));return json({ok:true})}
  if(action==="cazuri"){const l=corp&&Array.isArray(corp.cazuri)?corp.cazuri.slice(0,6000):null;if(!l)return json({error:"Lipseste cazuri"},400);const bl=corp.bilant&&typeof corp.bilant==="object"?{adx:typeof corp.bilant.adx==="string"?corp.bilant.adx.slice(0,300):null,sem:typeof corp.bilant.sem==="string"?corp.bilant.sem.slice(0,300):null,teste:testeCurate(corp.bilant.teste)}:null;await env.ISTORIC.put("cazuri",JSON.stringify({la:nr(corp.la)||Date.now(),cazuri:l,bilant:bl}));return json({ok:true,n:l.length})}
  // v100.50 (I-472): jurnalul deciziilor - „am făcut / n-am făcut” langa actiunea Consilierului; o decizie pe verdict (cheia), ultima ramane.
  // Colectorul scrie inapoi lista cu judecata (r) - atunci corpul are „lista”.
  if(action==="decizie"){
    const bot=idBot(corp&&corp.bot);if(!bot)return json({error:"Lipseste bot"},400);
    return peCheie("kv:decizii:"+bot,async()=>{   // audit 19.10: pe rand, pe bot
    let l=[];try{l=JSON.parse(await env.ISTORIC.get("decizii:"+bot)||"[]")}catch{l=[]}if(!Array.isArray(l))l=[];
    // audit 19.10: lista judecata de colector (citita cu pana la o ora inainte) se UNESTE pe cheie cu ce e acum in KV, nu o inlocuieste:
    // decizia pusa de om intre timp ramane (cheie noua = adaugata; aceeasi cheie cu alt t / alt urmat = a omului, judecata la tura urmatoare)
    if(Array.isArray(corp.lista)){const ch=e=>e&&typeof e==="object"?(e.cheie!=null?"c:"+e.cheie:"t:"+e.t):null,kv=new Map(l.map(e=>[ch(e),e])),vazut=new Set(),out=[];
      for(const e of corp.lista.slice(-500)){const c=ch(e);if(!c||vazut.has(c))continue;vazut.add(c);const k=kv.get(c);out.push(k&&(k.t!==e.t||k.urmat!==e.urmat)?k:e)}
      for(const e of l){const c=ch(e);if(c&&!vazut.has(c)){vazut.add(c);out.push(e)}}
      l=out.slice(-500)}
    else{const cheie=String(corp.cheie||"").slice(0,200),t=nr(corp.t),total=nr(corp.total);if(!cheie||t===null||typeof corp.urmat!=="boolean")return json({error:"decizie nevalida"},400);
      l=l.filter(e=>e&&e.cheie!==cheie);l.push({cheie,t,nivel:String(corp.nivel||"").slice(0,12),titlu:String(corp.titlu||"").slice(0,200),faCe:String(corp.faCe||"").slice(0,400),urmat:corp.urmat,total,pret:nr(corp.pret),qty:nr(corp.qty),fx:nr(corp.fx)});l=l.slice(-500)}
    await env.ISTORIC.put("decizii:"+bot,JSON.stringify(l));return json({ok:true,n:l.length})});
  }
  if(action==="semneAct"){
    const tk=idBot(corp&&corp.bot);if(!tk||!Array.isArray(corp.log))return json({error:"Lipseste bot sau log"},400);
    const NV=["iesi","atentie","tine"],log=corp.log.slice(-200).filter(e=>e&&typeof e==="object"&&NV.includes(e.nivel)&&nr(e.t)!==null).map(e=>({t:nr(e.t),coduri:(Array.isArray(e.coduri)?e.coduri:[]).slice(0,8).map(c=>String(c).slice(0,40)),nivel:e.nivel,pret:nr(e.pret),qty:nr(e.qty),fx:nr(e.fx),r:e.r===0||e.r===1?e.r:undefined,bani:nr(e.bani),inLei:e.inLei===true,c5:nr(e.c5),stare:typeof e.stare==="string"&&/^(sus|lateral|jos)\|(calm|dupa-miscare)\|(departe|langa-max)$/.test(e.stare)?e.stare:undefined}));   // v100.56 (revizia 01.10, C1): starea de atunci, pentru autopsie
    await env.ISTORIC.put("semnale-act:"+tk,JSON.stringify(log));return json({ok:true,n:log.length});
  }
  if(action==="socotealaAct"){
    const p=corp&&corp.peCod;if(!p||typeof p!=="object"||Array.isArray(p))return json({error:"Lipseste peCod"},400);
    const s=JSON.stringify({la:nr(corp.la)||Date.now(),peCod:p});if(s.length>262144)return json({error:"prea mare"},413);
    await env.ISTORIC.put("socoteala-actiuni",s);return json({ok:true});
  }
  if(action==="perechiEst"||action==="perechiCorectie"){
    const o=action==="perechiEst"?corp&&corp.est:corp&&corp.corectie;if(!o||typeof o!=="object"||Array.isArray(o))return json({error:"Lipsesc estimarile"},400);
    const s=JSON.stringify(o);if(s.length>1048576)return json({error:"prea mare"},413);
    await env.ISTORIC.put(action==="perechiEst"?"perechi-est":"perechi-corectie",s);return json({ok:true,n:Object.keys(o).length});
  }
  if(action==="deciziiSocoteala"){
    if(!corp||typeof corp!=="object")return json({error:"Lipseste socoteala"},400);
    await env.ISTORIC.put("decizii-socoteala",JSON.stringify({la:nr(corp.la)||Date.now(),n:nr(corp.n),urmat:corp.urmat||null,neurmat:corp.neurmat||null,text:typeof corp.text==="string"?corp.text.slice(0,400):""}));return json({ok:true});
  }
  // v100.50 (I-474/I-473): verdictul Consilierului alcatuit de colector - acum, cel de dinainte, cand s-a schimbat si de ce
  if(action==="cons"){
    const bot=idBot(corp&&corp.bot);if(!bot||!corp.acum||typeof corp.acum!=="object")return json({error:"Lipseste bot sau acum"},400);
    const s=JSON.stringify({acum:corp.acum,inainte:corp.inainte||null,schimbatLa:nr(corp.schimbatLa),deCe:typeof corp.deCe==="string"?corp.deCe.slice(0,600):null,la:Date.now()});
    if(s.length>16384)return json({error:"cons prea mare"},413);
    await env.ISTORIC.put("cons:"+bot,s);return json({ok:true});
  }
  // v100.46 (pachetul 2a): probabilitatile botului (colectorul, o data pe ora) si calibrarea lor
  // v100.80 (rețeaua neuronală, livrarea 1): modelele de azi-noapte (antrenorul de acasă, prin colector); forma o citește Retea.prezice
  // v100.90 (I-513, paza boților): starea Busolei pe fiecare bot deschis, cu „de când” - o cheie mică, rescrisă la fiecare tură; cel mult 60 de boți
  if(action==="paza"){
    const STARI=["miscare","liniste","nu-stiu"],b=corp&&corp.boti&&typeof corp.boti==="object"?corp.boti:{},boti={};
    for(const k of Object.keys(b).slice(0,60)){const id=idBot(k),x=b[k];if(!id||id!==k||!x||typeof x!=="object")continue;boti[id]={stare:STARI.includes(x.stare)?x.stare:null,de:nr(x.de),la:nr(x.la)}}
    const bilant=Array.isArray(corp&&corp.bilant)?corp.bilant.slice(0,6).map(x=>String(x).slice(0,400)):null;   // v100.188: bilanțul alertelor de direcție (colectorul), arătat pe Tablou
    const TIPURI=["contra","dir","voci","btc"],episoade=Array.isArray(corp&&corp.episoade)?corp.episoade.slice(0,30).filter(x=>x&&TIPURI.includes(x.tip)).map(x=>({tip:x.tip,nume:String(x.nume||"").slice(0,20),la:nr(x.la),d24:nr(x.d24),d72:nr(x.d72)})):null,martori=Array.isArray(corp&&corp.episoade)?nr(corp.martori):null;   // v100.189: lista episoadelor pentru pagina Alerts
    await env.ISTORIC.put("paza-boti",JSON.stringify({la:nr(corp&&corp.la)||Date.now(),boti,bilant,episoade,martori}));return json({ok:true})
  }
  // v100.141 (ideea 2): verdictul Monte Carlo al colectorului pe fiecare bot deschis (felul, culoarea, textul scurt, de când, ultima socotire) -
  // o cheie mică, rescrisă la 15 minute; Tabloul îl arată fără să mai socotească pe telefon. Cel mult 60 de boți, textul la 400 de semne
  if(action==="mcVerdict"){
    const HOT=["tine","inchide","tpAproape","tpMargine","tpFara","stopMargine","stopLarg","plan","reporneste"],CAT=["tine","opreste","plan","zgomot","ban","reluare","alt"],STARI=["bine","rau","atentie","info"],la=nr(corp&&corp.la),b=corp&&corp.boti;
    if(la===null||!b||typeof b!=="object")return json({error:"Lipseste la / boti"},400);
    // v100.149 (I-579): + regimul Busolei (starea, câte zile de bare, textul, nevalidat) - Tabloul îl arată doar validat
    const rg=x=>x&&typeof x==="object"&&typeof x.stare==="string"?{stare:x.stare.slice(0,20),zile:nr(x.zile),text:String(x.text||"").slice(0,300),nevalidat:x.nevalidat!==false,eroare:!!x.eroare}:null;
    /* v100.384 (I-935): istoricul pe ture al verdictului (colectorul: ultimele 48) - doar numere, orele 1 / 4 / 24 și felul din listă */
    const istMc=l=>Array.isArray(l)?l.slice(-48).filter(e=>e&&typeof e==="object"&&nr(e.la)!==null).map(e=>({la:nr(e.la),pret:nr(e.pret),total:nr(e.total),dif:nr(e.dif),cat:CAT.includes(e.cat)?e.cat:null,sc:Array.isArray(e.sc)?e.sc.filter(q=>Array.isArray(q)&&[1,4,24].includes(nr(q[0]))).slice(0,3).map(q=>[nr(q[0]),nr(q[1]),nr(q[2])]):[]})):[];
    const boti={};for(const k of Object.keys(b).slice(0,60)){const id=idBot(k),x=b[k];if(!id||id!==k||!x||typeof x!=="object"||!CAT.includes(x.cat))continue;/* v100.269 (auditul MC): riscul pe 1 h / 4 h / o zi - cel mult 3 rânduri, doar ore 1 / 4 / 24 și numere */const scurt=Array.isArray(x.scurt)?x.scurt.filter(y=>y&&[1,4,24].includes(nr(y.ore))).slice(0,3).map(y=>({ore:nr(y.ore),pStop:nr(y.pStop),pLich:nr(y.pLich),p5:nr(y.p5),pTp:nr(y.pTp)})):null;/* v100.376: și șansa take-profit-ului */boti[id]={cat:x.cat,stare:STARI.includes(x.stare)?x.stare:null,text:String(x.text||"").slice(0,400),la:nr(x.la),ultima:nr(x.ultima),regim:rg(x.regim),scurt,sapt:typeof x.sapt==="string"?x.sapt.slice(0,400):null,hot:x.hot&&typeof x.hot==="object"&&HOT.includes(x.hot.cheie)?{cheie:x.hot.cheie,nume:String(x.hot.nume||"").slice(0,160),motiv:String(x.hot.motiv||"").slice(0,400),plan:!!x.hot.plan,la:nr(x.hot.la),ultima:nr(x.hot.ultima),eroare:x.hot.eroare?String(x.hot.eroare).slice(0,200):null,candidat:HOT.includes(x.hot.candidat)?x.hot.candidat:null,candNume:x.hot.candNume?String(x.hot.candNume).slice(0,160):null}:null,istoric:istMc(x.istoric)}}
    /* v100.201 (B1): raportul calibrării (colectorul), doar cifre */
    const c=corp&&corp.calibrare,cutie=x=>x&&typeof x==="object"?{de:nr(x.de),la:nr(x.la),n:nr(x.n),pMed:nr(x.pMed),rata:nr(x.rata)}:null;
    /* v100.269 (29.10, el: „un contor … gen 1-0”): scorul verdictelor - doar numere, „D/G”, cel mult 60 de boți (id-uri ca ale boților) */
    const s0=c&&c.scor&&typeof c.scor==="object"?c.scor:null,pb={};
    if(s0&&s0.peBot&&typeof s0.peBot==="object")for(const k of Object.keys(s0.peBot).slice(-60)){const id=idBot(k),x=s0.peBot[k];if(id&&id===k&&x&&typeof x==="object")pb[id]={d:nr(x.d)||0,g:nr(x.g)||0,a:nr(x.a)||0}}
    const scor=s0?{d:nr(s0.d)||0,g:nr(s0.g)||0,a:nr(s0.a)||0,egal:nr(s0.egal)||0,zile:nr(s0.zile)||0,medie:nr(s0.medie),icJos:nr(s0.icJos),icSus:nr(s0.icSus),
      plus:nr(s0.plus),laInchidere:nr(s0.laInchidere),oreMediana:nr(s0.oreMediana),difMedie:nr(s0.difMedie),difJos:nr(s0.difJos),difSus:nr(s0.difSus),ultime:String(s0.ultime||"").replace(/[^DG]/g,"").slice(-10),peBot:pb}:null;
    const calibrare=c&&typeof c==="object"&&(c.stare==="putine"||c.stare==="testat")?{stare:c.stare,n:nr(c.n),zile:nr(c.zile),brier:nr(c.brier),brierBan:nr(c.brierBan),brierBaza:nr(c.brierBaza),baza:nr(c.baza),cutii:Array.isArray(c.cutii)?c.cutii.slice(0,3).map(cutie).filter(Boolean):[],scor}:null;
    /* v100.271 (ideile auditului 29.10): riscul pe termen scurt verificat pe boții lui (raportScurt din colector) - 1 / 4 / 24 h, doar numere și verdicte din listă */
    const cs=corp&&corp.calibrareScurt,VERD=["putine","prea-putin","prea-mult","potrivit","nedecis"],vd=v=>VERD.includes(v)?v:null;
    const calibrareScurt=cs&&typeof cs==="object"&&Array.isArray(cs.ore)?{ore:cs.ore.filter(x=>x&&typeof x==="object"&&[1,4,24].includes(nr(x.ore))).slice(0,3).map(x=>({ore:nr(x.ore),n:nr(x.n),zile:nr(x.zile),pStopMed:nr(x.pStopMed),stopRata:nr(x.stopRata),stopDifJos:nr(x.stopDifJos),stopDifSus:nr(x.stopDifSus),verdictStop:vd(x.verdictStop),
      nSub5:nr(x.nSub5),sub5Rata:nr(x.sub5Rata),sub5Jos:nr(x.sub5Jos),sub5Sus:nr(x.sub5Sus),verdictP5:vd(x.verdictP5),nTp:nr(x.nTp),zileTp:nr(x.zileTp),pTpMed:nr(x.pTpMed),tpRata:nr(x.tpRata),tpDifJos:nr(x.tpDifJos),tpDifSus:nr(x.tpDifSus),verdictTp:vd(x.verdictTp),/* v100.376: verificarea șansei take-profit-ului */tine:nr(x.tine),necitit:nr(x.necitit),expirat:nr(x.expirat),deschise:nr(x.deschise)}))}:null;
    /* v100.351: bilanțul hotărârilor („Ce fac cu botul ăsta?”) judecate pe barele reale - numere și textul colectorului */
    const hh=corp&&corp.hotarari,hotarari=hh&&typeof hh==="object"?{j1:nr(hh.j1),j7:nr(hh.j7),alt:nr(hh.alt),bun:nr(hh.bun),tin:nr(hh.tin),tBun:nr(hh.tBun),astept:nr(hh.astept),nejud:nr(hh.nejud),medie:nr(hh.medie),jos:nr(hh.jos),sus:nr(hh.sus),text:String(hh.text||"").slice(0,1100)/* v100.356: + calibrarea (I-893) */,
      /* v100.355 (regula B): verdictul bilanțului - stare din listă, numere */ verdict:hh.verdict&&typeof hh.verdict==="object"&&["prea-putine","n-am-aflat","au-pierdut","au-batut"].includes(hh.verdict.stare)?{stare:hh.verdict.stare,n:nr(hh.verdict.n),privire:nr(hh.verdict.privire),t:nr(hh.verdict.t),final:hh.verdict.final===true}:null,calMedie:nr(hh.calMedie),
      /* v100.356 (I-893): verdictul calibrării - aceeași formă */ cal:hh.cal&&typeof hh.cal==="object"&&["prea-putine","n-am-aflat","au-pierdut","au-batut"].includes(hh.cal.stare)?{stare:hh.cal.stare,n:nr(hh.cal.n),privire:nr(hh.cal.privire),t:nr(hh.cal.t),final:hh.cal.final===true}:null}:null;
    /* v100.356 (I-895): partea nevăzută re-măsurată lunar - doar întreagă și plauzibilă (0 ≤ cifră < 10, data zz.ll.aaaa) */
    const nv=corp&&corp.nevazut,bunNv=(o)=>!!o&&typeof o==="object"&&["zi1","zi3","zi7","pasMic"].every((k)=>{const v=nr(o[k]);return v!==null&&v>=0&&v<10}),
      unNv=(o)=>({zi1:nr(o.zi1),zi3:nr(o.zi3),zi7:nr(o.zi7),pasMic:nr(o.pasMic)}),
      nevazut=nv&&typeof nv==="object"&&/^\d{2}\.\d{2}\.\d{4}$/.test(String(nv.la))&&bunNv(nv.m15)&&bunNv(nv.h1)?{la:String(nv.la),monede:nr(nv.monede),m15:unNv(nv.m15),h1:unNv(nv.h1)}:null;
    await env.ISTORIC.put("mc-verdict",JSON.stringify({la,boti,calibrare,calibrareScurt,hotarari,nevazut}));return json({ok:true})
  }
  // v100.150 (I-583): lățimea pieței - validată strict (numere finite, simboluri = litere/cifre din orice alfabet + USDT, 1-30 de semne - Binance are
  // și TUSDT / 4USDT și perp-uri cu nume chinezești (币安人生USDT); cel mult 200 de monede, dir din listă);
  // istoricul regimului în aceeași cheie (un punct pe tură, 30 de zile) - o singură scriere pe tură
  if(action==="latime"){
    const DIR=["SUS","JOS","neclara"],COD=["LARG-SUS","LARG-JOS","AMESTECAT","NECUNOSCUT"],la=nr(corp&&corp.la),lat=corp&&corp.lat,rg=corp&&corp.regim,mo=corp&&corp.monede;
    const CAMP=["n","sus","jos","neclar","lipsa","bugetEpuizat","volExtrem","oiExtrem","fundExtrem","mariLong"],CM=["pret","zileDir","volPctl","extPctl","adrUsed","frAcum","fundPctl","oiChg","oiPctl","lMari","lMici","diverg","deltaPctl"];
    if(la===null||!lat||typeof lat!=="object"||!rg||!COD.includes(rg.cod)||!Array.isArray(mo)||mo.length>200)return json({error:"Lipseste la / lat / regim sau prea multe monede"},400);
    const L={};for(const k of CAMP){const v=nr(lat[k]);if(v===null&&lat[k]!=null)return json({error:"lat."+k+" nu e numar"},400);L[k]=v}
    const monede=[];for(const x of mo){if(!x||typeof x!=="object"||!/^[\p{Lu}\p{Lo}\p{N}]{1,30}USDT$/u.test(String(x.sym||""))||!DIR.includes(x.dir))return json({error:"moneda stricata"},400);const m={sym:x.sym,dir:x.dir};for(const k of CM)m[k]=nr(x[k]);monede.push(m)}
    const acum={la,n:nr(corp.n),lipsa:nr(corp.lipsa)||0,incomplet:corp.incomplet===true,eroare:typeof corp.eroare==="string"?corp.eroare.slice(0,200):null,regim:{cod:rg.cod,pctSus:nr(rg.pctSus),pctJos:nr(rg.pctJos)},lat:L,monede};
    let vechi=null;try{vechi=JSON.parse(await env.ISTORIC.get("latime")||"null")}catch{vechi=null}
    let istoric=vechi&&Array.isArray(vechi.istoric)?vechi.istoric:[];
    // revizia (2c): un punct NECUNOSCUT (colectorul n-a putut măsura) nu intră în istoric - ar tăia seria „de când”
    if(rg.cod!=="NECUNOSCUT"&&!istoric.some(p=>p&&p.la===la))istoric.push({la,cod:rg.cod,pctSus:nr(rg.pctSus),pctJos:nr(rg.pctJos),mariLong:L.mariLong});
    const de=la-30*86400000;istoric=istoric.filter(p=>p&&nr(p.la)!==null&&p.la>=de).sort((p,q)=>p.la-q.la).slice(-3000);
    await env.ISTORIC.put("latime",JSON.stringify({acum,istoric}));return json({ok:true,monede:monede.length,istoric:istoric.length})
  }
  // v100.149 (I-577): jurnalul vocilor - o intrare la fiecare schimbare a frazei (cel mult 300, 60 de zile); vociDupa = judecata după 24 h
  if(action==="voci"){
    const x=corp&&corp.intrare,la=nr(x&&x.la),bot=idBot(x&&x.bot);
    if(la===null||!bot)return json({error:"Lipseste la / bot"},400);
    const semn=v=>v===1||v===-1?v:0,sg=x.semne&&typeof x.semne==="object"?x.semne:{};
    const intrare={la,bot,simbol:simbolKv(x.simbol),pret:nr(x.pret),dir:["long","short","neutru"].includes(x.dir)?x.dir:"neutru",text:String(x.text||"").slice(0,300),nivel:["info","atentie"].includes(x.nivel)?x.nivel:"info",contrazic:!!x.contrazic,semne:{grafic:semn(sg.grafic),busola:semn(sg.busola),mc:semn(sg.mc)}};
    return peCheie("kv:voci",async()=>{   // v100.259 (auditul 23.10, punctul 7): vocile și judecata lor (vociDupa) pe aceeași cheie, pe rând
    let l=[];try{l=JSON.parse(await env.ISTORIC.get("voci")||"[]")}catch{l=[]}if(!Array.isArray(l))l=[];
    if(!l.some(y=>y&&y.la===la&&y.bot===bot)){l.push(intrare);l.sort((p,q)=>p.la-q.la)}
    const de=Date.now()-60*86400000;l=l.filter(y=>y&&y.la>=de).slice(-600);   // revizia: 600, ca 30 de zile să încapă
    await env.ISTORIC.put("voci",JSON.stringify(l));return json({ok:true,voci:l.length})})
  }
  if(action==="vociDupa"){
    const l0=Array.isArray(corp&&corp.lista)?corp.lista:[];
    return peCheie("kv:voci",async()=>{   // v100.259 (punctul 7)
    let l=[];try{l=JSON.parse(await env.ISTORIC.get("voci")||"[]")}catch{l=[]}if(!Array.isArray(l))l=[];let n=0;
    for(const d of l0.slice(0,100)){const la=nr(d&&d.la),bot=idBot(d&&d.bot),p=nr(d&&d.pret24);if(la===null||!bot||p===null)continue;const y=l.find(z=>z&&z.la===la&&z.bot===bot);if(y&&!y.dupa){y.dupa={pret:p,pretDir:d.pretDir===1||d.pretDir===-1?d.pretDir:0};n++}}
    if(n)await env.ISTORIC.put("voci",JSON.stringify(l));return json({ok:true,judecate:n})})
  }
  // v100.149 (I-581): „ce a urmat” după alertă - prețul după 24 h, scris de colector
  if(action==="alerteDupa"){
    const l0=Array.isArray(corp&&corp.lista)?corp.lista:[];let d={};try{d=JSON.parse(await env.ISTORIC.get("alerte-dupa")||"{}")||{}}catch{d={}}let n=0;
    for(const x of l0.slice(0,100)){const t=nr(x&&x.t),bot=idBot(x&&x.bot),p=nr(x&&x.pret24);if(t===null||!bot||p===null)continue;const k=t+"|"+bot;if(!d[k]){d[k]={pret:p};n++}}
    const de=Date.now()-PASTRARE_MS;for(const k of Object.keys(d)){if(Number(k.split("|")[0])<de)delete d[k]}
    if(n)await env.ISTORIC.put("alerte-dupa",JSON.stringify(d));return json({ok:true,judecate:n})
  }
  if(action==="sugestii"){
    // v100.85 (reveniri + short): istoricul (piața + boții lui), urmărirea și notările zilei - curățate; notările fără dubluri, 150 de zile
    const dv=x=>x&&typeof x==="object"?{n:nr(x.n),saptamani:nr(x.saptamani),pePlus:nr(x.pePlus),medie:nr(x.medie),mediana:nr(x.mediana),baza:x.baza&&typeof x.baza==="object"?{n:nr(x.baza.n),pePlus:nr(x.baza.pePlus),medie:nr(x.baza.medie)}:null,eticheta:["mai bine","mai slab","cam la fel","n-am aflat","la fel, prea puține cazuri"].includes(x.eticheta)?x.eticheta:null,putine:x.putine===true}:null;
    const bt=x=>x&&typeof x==="object"?{n:nr(x.n),pePlus:nr(x.pePlus),mediana:nr(x.mediana),reper:x.reper&&typeof x.reper==="object"?{n:nr(x.reper.n),pePlus:nr(x.reper.pePlus),mediana:nr(x.reper.mediana)}:null}:null;
    const ur=x=>x&&typeof x==="object"?{n:nr(x.n),pePlus:nr(x.pePlus),medie:nr(x.medie),zile:nr(x.zile),exces:nr(x.exces),zilePeste:nr(x.zilePeste),ferestre:nr(x.ferestre),zileCuPiata:nr(x.zileCuPiata),nejudecate:nr(x.nejudecate),inAsteptare:nr(x.inAsteptare),text:typeof x.text==="string"?x.text.slice(0,600):null,vf:x.vf&&typeof x.vf==="object"?{ferestre:nr(x.vf.ferestre),nVerdict:nr(x.vf.nVerdict),medie:nr(x.vf.medie),sd:nr(x.vf.sd),t:nr(x.vf.t),verdict:VF_VERDICTE.has(x.vf.verdict)?x.vf.verdict:null}:null,peZile:Array.isArray(x.peZile)?x.peZile.filter(z=>z&&/^\d{4}-\d{2}-\d{2}$/.test(String(z.zi))).slice(-90).map(z=>({zi:z.zi,n:nr(z.n),lista:nr(z.lista),piata:nr(z.piata),exces:nr(z.exces)})):[]}:null;   /* v100.333 (graficul „Listele Radarului”): seria pe zile, curățată, cel mult 90 */   /* v100.292: + zile, exces, zilePeste (orizont fix) */
    /* v100.405 (I-995): „toată lista” - doar cheile știute; peZile cel mult 60 (zi, n, rang); verdictul doar unul din VF_VERDICTE */
    /* v100.406: acordul surselor (pionex-1h față de barele lui porn2) - numerele, cel mult 10 rânduri {zi, s, a, b}, textul */
    const acT=x=>({n:nr(x.n),laFel:nr(x.laFel),diferite:nr(x.diferite),faraBare:nr(x.faraBare),altaBara:nr(x.altaBara),doarCos:nr(x.doarCos),zile:nr(x.zile),rau:Array.isArray(x.rau)?x.rau.filter(z=>z&&/^\d{4}-\d{2}-\d{2}$/.test(String(z.zi))&&/^[A-Z0-9]{1,20}_USDT_PERP$/.test(String(z.s))).slice(0,10).map(z=>({zi:z.zi,s:z.s,a:nr(z.a),b:nr(z.b)})):[],text:typeof x.text==="string"?x.text.slice(0,400):null,...(x.bareDiferite!==undefined?{bareDiferite:nr(x.bareDiferite),bareRau:Array.isArray(x.bareRau)?x.bareRau.filter(z=>z&&/^\d{4}-\d{2}-\d{2}$/.test(String(z.zi))&&/^[A-Z0-9]{1,20}_USDT_PERP$/.test(String(z.s))).slice(0,10).map(z=>({zi:z.zi,s:z.s,campuri:String(z.campuri==null?"":z.campuri).replace(/[<>&"']/g,"").slice(0,60)})):[]}:{})});
    const urT=x=>x&&typeof x==="object"?{vf:x.vf&&typeof x.vf==="object"?{ferestre:nr(x.vf.ferestre),nVerdict:nr(x.vf.nVerdict),medie:nr(x.vf.medie),sd:nr(x.vf.sd),t:nr(x.vf.t),verdict:VF_VERDICTE.has(x.vf.verdict)?x.vf.verdict:null}:null,n:nr(x.n),zile:nr(x.zile),judecate:nr(x.judecate),faraBare:nr(x.faraBare),delistate:nr(x.delistate),cosTarziu:nr(x.cosTarziu),cosSubtire:nr(x.cosSubtire),goale:nr(x.goale),inAsteptare:nr(x.inAsteptare),prima:/^\d{4}-\d{2}-\d{2}$/.test(String(x.prima))?x.prima:null,text:typeof x.text==="string"?x.text.slice(0,600):null,peZile:Array.isArray(x.peZile)?x.peZile.filter(z=>z&&/^\d{4}-\d{2}-\d{2}$/.test(String(z.zi))).slice(-60).map(z=>({zi:z.zi,n:nr(z.n),rang:nr(z.rang)})):[],...(x.acord&&typeof x.acord==="object"?{acord:acT(x.acord)}:{})}:null;
    const d=corp&&corp.dovada||{},w=corp&&corp.urmarire||{},zi=/^\d{4}-\d{2}-\d{2}$/.test(String(corp&&corp.zi))?corp.zi:new Date().toISOString().slice(0,10);
    await env.ISTORIC.put("sugestii",JSON.stringify({la:nr(corp&&corp.la)||Date.now(),zi,dovada:{revenire:{piata:dv(d.revenire&&d.revenire.piata),boti:bt(d.revenire&&d.revenire.boti)},short:{piata:dv(d.short&&d.short.piata),boti:bt(d.short&&d.short.boti)}},urmarire:{revenire:ur(w.revenire),short:ur(w.short),porn:ur(w.porn),...(w.pornScor?{pornScor:ur(w.pornScor)}:{}),...(w.pornTot?{pornTot:urT(w.pornTot)}:{}),revenireFata:ur(w.revenireFata),shortFata:ur(w.shortFata)}}));   /* v100.405 (I-995): + pornTot, registrul „toată lista” */   /* v100.344: pornScor = regula veche (ordinea după scor), judecată separat */   /* v100.331: listele față de piață */   /* v100.292: și „Pe ce aș porni” (orizont fix) */
    let ist=[];try{ist=JSON.parse(await env.ISTORIC.get("sugestii-istoric")||"[]")}catch{ist=[]}if(!Array.isArray(ist))ist=[];
    for(const x of (Array.isArray(corp&&corp.noi)?corp.noi:[]).slice(0,20)){const s=simbolKv(x&&x.simbol),p=nr(x&&x.pret),l=x&&x.lista==="short"?"short":x&&x.lista==="revenire"?"revenire":x&&x.lista==="porn"?"porn":null;const dr=x&&(x.dir==="long"||x.dir==="short"||x.dir==="neutru")?x.dir:null;if(!s||!(p>0)||!l)continue;if(!ist.some(y=>y.zi===zi&&y.simbol===s&&y.lista===l)){const e=dr?{zi,simbol:s,pret:p,lista:l,dir:dr}:{zi,simbol:s,pret:p,lista:l};if(l==="porn"&&x.reg===2)e.reg=2;ist.push(e)}}   /* v100.344: reg 2 = regula nouă a listei de boți */
    const de=new Date(Date.now()-150*86400000).toISOString().slice(0,10);
    await env.ISTORIC.put("sugestii-istoric",JSON.stringify(ist.filter(y=>y.zi>=de).slice(-4000)));
    return json({ok:true,istoric:ist.length});
  }
  if(action==="retea"){
    const m=corp&&corp.modele,v=corp&&typeof corp.versiune==="string"?corp.versiune.slice(0,16):null;
    if(!m||typeof m!=="object"||!v)return json({error:"Lipseste modele sau versiune"},400);
    const bun=x=>x&&typeof x==="object"&&x.norm&&Array.isArray(x.norm.m)&&x.norm.m.length<=64&&Array.isArray(x.ansamblu)&&x.ansamblu.length>=1&&x.ansamblu.length<=5;
    if(Object.keys(m).length>12||!Object.values(m).every(bun))return json({error:"Modele nevalide"},400);
    await env.ISTORIC.put("retea",JSON.stringify({la:nr(corp.la)||Date.now(),versiune:v,modele:m}));return json({ok:true,n:Object.keys(m).length});
  }
  // v100.93 (arborii): modelele de arbori de la colector - cel mult 12, fiecare cu baza/pas numere și semi = ≤ 5 semințe × ≤ 200 de arbori de ≤ 64 de noduri
  // ([k, prag, stânga, dreapta] sau [-1, valoare]); corpul ≤ 2 MB (mai sus). Cheia KV „arbori”, citită de pagini cu GET
  if(action==="arbori"){
    const m=corp&&corp.modele,v=corp&&typeof corp.versiune==="string"?corp.versiune.slice(0,16):null;
    if(!m||typeof m!=="object"||!v)return json({error:"Lipseste modele sau versiune"},400);
    const nod=x=>Array.isArray(x)&&(x[0]===-1?x.length===2&&typeof x[1]==="number":x.length===4&&x.every(y=>typeof y==="number"));
    const bun=x=>x&&typeof x==="object"&&typeof x.baza==="number"&&typeof x.pas==="number"&&Array.isArray(x.semi)&&x.semi.length>=1&&x.semi.length<=5&&x.semi.every(s=>Array.isArray(s)&&s.length<=200&&s.every(a=>Array.isArray(a)&&a.length>=1&&a.length<=64&&a.every(nod)));
    if(Object.keys(m).length>12||!Object.values(m).every(bun))return json({error:"Modele nevalide"},400);
    await env.ISTORIC.put("arbori",JSON.stringify({la:nr(corp.la)||Date.now(),versiune:v,modele:m}));return json({ok:true,n:Object.keys(m).length});
  }
  // v100.95 (ideea 1): bilanțul Busolei despre predicțiile 🧠 ale Radarului (din-radar-bilant.json, urcat de colector): doar cheile știute,
  // cifrele numere sau null (lipsa = null, nu 0), verdictul ei ca text scurt. Cheia KV „busolaRetea”, citită de pagini cu GET
  if(action==="busolaRetea"){
    const r=corp&&corp.retea,la=nr(corp&&corp.la);
    if(!(la>0)||!r||typeof r!=="object")return json({error:"Lipseste la sau retea"},400);
    const intreg=x=>Number.isInteger(x)&&x>=0,cifra=x=>x===null||x===undefined||(typeof x==="number"&&Number.isFinite(x));
    if(!intreg(r.judecate)||!intreg(r.independente)||!["brier","brierBaza","castig","icJos","icSus"].every(k=>cifra(r[k]))||typeof r.verdict!=="string"||r.verdict.length>40)return json({error:"Bilant nevalid"},400);
    const retea={judecate:r.judecate,independente:r.independente,brier:r.brier??null,brierBaza:r.brierBaza??null,castig:r.castig??null,icJos:r.icJos??null,icSus:r.icSus??null,verdict:r.verdict};
    // v100.96 (ideea 1): simboluri / asteptare opționale - dacă vin, întregi ≥ 0 (altfel 400); lipsă = nu se scriu
    for(const k of ["simboluri","asteptare"]){if(r[k]===undefined||r[k]===null)continue;if(!intreg(r[k]))return json({error:"Bilant nevalid"},400);retea[k]=r[k]}
    // revizia 🟡5: „trimise” (câte predicții îi trimite Radarul acum) e opțional, dar dacă vine trebuie să fie un întreg ≥ 0
    const tr=corp.trimise;if(tr!==undefined&&tr!==null&&!(Number.isInteger(tr)&&tr>=0))return json({error:"Bilant nevalid"},400);
    await env.ISTORIC.put("busolaRetea",JSON.stringify({la,retea,trimise:Number.isInteger(tr)?tr:null}));return json({ok:true});
  }
  if(action==="prob"){
    const bot=idBot(corp&&corp.bot),rez=corp&&corp.rez;if(!bot||!rez||typeof rez!=="object")return json({error:"Lipseste bot sau rez"},400);
    const s=JSON.stringify(rez);if(s.length>16384)return json({error:"rez prea mare"},413);
    await env.ISTORIC.put("prob:"+bot,s);return json({ok:true});
  }
  if(action==="calibrare"){
    const c=corp&&corp.cal;if(!c||typeof c!=="object")return json({error:"Lipseste cal"},400);
    const out={};for(const k of Object.keys(c).slice(0,40)){const t=String(k).replace(/[^a-z0-9-]/g,"").slice(0,24),x=c[k];
      if(!t||!x||!Array.isArray(x.cutii)||x.cutii.length!==5||!x.cutii.every(q=>q&&nr(q.n)>=0&&nr(q.k)>=0&&nr(q.k)<=nr(q.n)))return json({error:"cutii nevalide: "+t},400);
      out[t]={cutii:x.cutii.map(q=>{const o={n:nr(q.n),k:nr(q.k)};if(nr(q.sp)!==null&&nr(q.sp)>=0&&nr(q.sp)<=nr(q.n))o.sp=nr(q.sp);return o})}}   /* v100.196 (🟡5): k poate fi fracționar, sp păstrat */
    await env.ISTORIC.put("calibrare",JSON.stringify({la:nr(corp.la)||Date.now(),cal:out}));return json({ok:true});
  }
  // v100.45 (pachetul 1): profilul monedei (colectorul, noaptea) -> KV profil:<SIMBOL>
  // revizia 01.10 (I6): ceasul gridului ingust tinut minte de colector pe bot (banda Tabloului il citeste, nu-l recalculeaza)
  if(action==="ingustCeas"){
    const b=idBot(corp&&corp.bot),c=corp&&corp.ceas;if(!b||!c||typeof c!=="object"||!(nr(c.inchideLa)>0)||!(nr(c.ore)>0))return json({error:"Lipseste bot sau ceas"},400);
    await env.ISTORIC.put("ingust-ceas:"+b,JSON.stringify({ingust:true,ore:nr(c.ore),inchideLa:nr(c.inchideLa)}),{expirationTtl:3*86400});return json({ok:true});
  }
  // v100.59 (I-480): urmarirea inainte a gridului ingust - lista notelor (cel mult 2000), doar campurile cunoscute
  if(action==="ingustUrmarire"){
    const DIR=["long","short","neutru"],l=(Array.isArray(corp&&corp.lista)?corp.lista:[]).slice(-2000).map(e=>{if(!e||typeof e!=="object")return null;const s=simbolKv(e.simbol),la=nr(e.la),ore=nr(e.ore),lat=nr(e.latime),pas=nr(e.pas);
      if(!s||!(la>0)||!DIR.includes(e.dir)||!(ore>0)||!(lat>0)||!(pas>0))return null;const r=e.r&&typeof e.r==="object"&&e.r.lipsa===true?{lipsa:true}:e.r&&typeof e.r==="object"&&nr(e.r.net)!==null?{net:nr(e.r.net),oprit:e.r.oprit===true,lichidat:e.r.lichidat===true}:undefined;
      return {simbol:s,la,dir:e.dir,ore,latime:lat,pas,propus:e.propus===true,...(e.reg===2?{reg:2}:{}),...(r?{r}:{})}}).filter(Boolean);   /* v100.345: reg 2 = notările listei de la 16.11 */
    await env.ISTORIC.put("ingust-urmarire",JSON.stringify(l));return json({ok:true,n:l.length});
  }
  // v100.58: gridul ingust al unei monede sugerate (colectorul, la 6 h) - doar campurile cunoscute
  if(action==="ingust"){
    const s=simbolKv(corp&&corp.simbol),x=corp&&corp.ingust;if(!s||!x||typeof x!=="object")return json({error:"Lipseste simbol sau ingust"},400);
    const st=x.setare&&typeof x.setare==="object"?x.setare:null,t=x.test&&typeof x.test==="object"?x.test:{},DIR=["long","short","neutru"];
    const out={propus:x.propus===true,motiv:String(x.motiv||"").slice(0,240),dir:DIR.includes(x.dir)?x.dir:null,H:nr(x.H),ore:nr(x.ore),latime:nr(x.latime),pas:nr(x.pas),la:nr(x.la)||Date.now(),zile:nr(x.zile),
      setare:st?{dir:DIR.includes(st.dir)?st.dir:null,pret:nr(st.pret),jos:nr(st.jos),sus:nr(st.sus),grile:nr(st.grile),pas:nr(st.pas),levier:nr(st.levier),levierSigur:nr(st.levierSigur),pesteSigur:st.pesteSigur===true,lichidare:nr(st.lichidare),stop:st.stop&&typeof st.stop==="object"?{jos:nr(st.stop.jos),sus:nr(st.stop.sus)}:null,suma:nr(st.suma)}:null,
      test:{n:nr(t.n),nIndep:nr(t.nIndep),mediana:nr(t.mediana),medie:nr(t.medie),pePlus:nr(t.pePlus),ic:Array.isArray(t.ic)?t.ic.slice(0,2).map(nr):null,celMaiRau:nr(t.celMaiRau),perechiZi:nr(t.perechiZi),lichidari:nr(t.lichidari)}};
    await env.ISTORIC.put("ingust:"+s,JSON.stringify(out),{expirationTtl:86400});return json({ok:true});   // revizia 01.10: expira dupa 24 h
  }
  if(action==="profil"){
    const s=simbolKv(corp&&corp.simbol),p=corp&&corp.profil;if(!s||!p||typeof p!=="object")return json({error:"Lipseste simbol sau profil"},400);
    // v100.52 (actiunile T212): forma actiunii - 1 si 5 zile de bursa, saritura la deschidere, zilele-eveniment
    if(p.piata==="actiuni"){
      const z1=curataDistributie(p.z1),z5=curataDistributie(p.z5),sj=p.sar&&q21(p.sar.jos);if(!z1||!z5||!sj)return json({error:"profil de actiune fara distributii valide"},400);
      const e=p.evenimente&&typeof p.evenimente==="object"?p.evenimente:{};
      const out={v:1,piata:"actiuni",simbol:typeof p.simbol==="string"?p.simbol.slice(0,40):s,la:nr(p.la)||Date.now(),deLa:nr(p.deLa),panaLa:nr(p.panaLa),zile:nr(p.zile),z1,z5,sar:{jos:sj,n:nr(p.sar.n)},
        evenimente:{n:nr(e.n)||0,zile:Array.isArray(e.zile)?e.zile.map(nr).filter(x=>x!==null).slice(-20):[],mediana:nr(e.mediana),max:nr(e.max)}};
      await env.ISTORIC.put("profil:"+s,JSON.stringify(out));return json({ok:true});
    }
    const z24=curataDistributie(p.z24),z12=curataDistributie(p.z12);if(!z24||!z12)return json({error:"profil fara distributii valide"},400);
    const r30=p.r30&&typeof p.r30==="object"?{z24:curataDistributie(p.r30.z24),z12:curataDistributie(p.r30.z12)}:null;
    const bo=p.boti&&typeof p.boti==="object"?{n:nr(p.boti.n),pePlus:nr(p.boti.pePlus),net:nr(p.boti.net),oreMediana:nr(p.boti.oreMediana)}:null;
    const out={v:1,simbol:typeof p.simbol==="string"?p.simbol.slice(0,40):s,la:nr(p.la)||Date.now(),deLa:nr(p.deLa),panaLa:nr(p.panaLa),zile:nr(p.zile),z24,z12,r30:r30&&r30.z24&&r30.z12?r30:null,boti:bo};
    await env.ISTORIC.put("profil:"+s,JSON.stringify(out));
    return json({ok:true});
  }
  // v100.43 (I-466): socoteala sfaturilor pe toti botii (colectorul, o data pe ora) - {la, boti, peCod:{cod:{n,judecate,corecte,bani,baniN,ic,stare,nume}}}
  if(action==="socoteala"){
    const pc=corp&&corp.peCod&&typeof corp.peCod==="object"?corp.peCod:null;if(!pc)return json({error:"lipseste peCod"},400);
    const STARI=["necunoscut","ajuta","nesigur","tace"],out={},oriz=(o)=>o&&typeof o==="object"&&nr(o.judecate)!==null&&nr(o.corecte)!==null?{judecate:nr(o.judecate),corecte:nr(o.corecte),zile:nr(o.zile),rataZile:nr(o.rataZile),reper:nr(o.reper)}:null;   /* v100.374 (I-910) */
    Object.keys(pc).slice(0,40).forEach(k=>{const x=pc[k],c=String(k).replace(/[^a-z0-9-]/g,"").slice(0,24);if(!c||!x||typeof x!=="object")return;
      out[c]={n:nr(x.n),judecate:nr(x.judecate),corecte:nr(x.corecte),bani:nr(x.bani),baniN:nr(x.baniN),zile:nr(x.zile),rataZile:nr(x.rataZile),reper:nr(x.reper),p:nr(x.p),baniPeste:nr(x.baniPeste),fel:x.fel==="tine"?"tine":x.fel==="iesi"?"iesi":null,ic:Array.isArray(x.ic)?x.ic.slice(0,2).map(nr):null,stare:STARI.includes(x.stare)?x.stare:"necunoscut",nume:typeof x.nume==="string"?x.nume.slice(0,60):c,la1:oriz(x.la1),la4:oriz(x.la4)}});
    await env.ISTORIC.put("socoteala",JSON.stringify({la:nr(corp.la)||Date.now(),boti:nr(corp.boti),peCod:out}));
    return json({ok:true,coduri:Object.keys(out).length});
  }
  if(action==="laborator"){
    const la=nr(corp&&corp.la),q=corp&&Array.isArray(corp.intrebari)?corp.intrebari:null;
    if(la===null||!q)return json({error:"Lipseste la sau intrebari"},400);
    const g=x=>x&&typeof x==="object"?{n:nr(x.n),nEf:nr(x.nEf),pePlus:nr(x.pePlus),mediana:nr(x.mediana),ic:Array.isArray(x.ic)?[nr(x.ic[0]),nr(x.ic[1])]:null}:null;
    const txt=(v,m)=>typeof v==="string"?v.slice(0,m):"";
    // v100.349 (auditul Grid, 🔴): netul (dif, p) rămâne - fără el laboratorul nu intra niciodată în corecția BH (tura verdictelor citește de aici)
    const net=x=>x&&typeof x==="object"?{stare:["testat","putine"].includes(x.stare)?x.stare:null,dif:nr(x.dif),p:nr(x.p),pMin:nr(x.pMin),ic:Array.isArray(x.ic)?[nr(x.ic[0]),nr(x.ic[1])]:null,blocuri:nr(x.blocuri),simboluri:nr(x.simboluri)}:null;
    const curQ=x=>x&&typeof x==="object"?{id:txt(x.id,32).replace(/[^a-z0-9-]/g,""),titlu:txt(x.titlu,160),eticheteA:txt(x.eticheteA,40),eticheteB:txt(x.eticheteB,40),verdict:["dovedit","contrazis","n-am-aflat"].includes(x.verdict)?x.verdict:"n-am-aflat",A:g(x.A),B:g(x.B),alegere:{A:g(x.alegere&&x.alegere.A),B:g(x.alegere&&x.alegere.B)},nevazut:{A:g(x.nevazut&&x.nevazut.A),B:g(x.nevazut&&x.nevazut.B)},net:net(x.net)}:null;
    const curate=q.slice(0,10).map(curQ).filter(Boolean);
    // v100.349: blocurile de 60 de zile înghețate (colectorul le ține pe disc și le retrimite) - verdictul o singură dată pe bloc
    const bl=corp&&corp.blocuri&&typeof corp.blocuri==="object"&&Array.isArray(corp.blocuri.blocuri)?{start:nr(corp.blocuri.start),urmator:nr(corp.blocuri.urmator),blocuri:corp.blocuri.blocuri.slice(-40).map(b=>b&&typeof b==="object"?{de:nr(b.de),pana:nr(b.pana),la:nr(b.la),intrebari:(Array.isArray(b.intrebari)?b.intrebari:[]).slice(0,10).map(curQ).filter(Boolean)}:null).filter(Boolean)}:null;
    // v101.9: „gridul dupa planul tau” pe monedele laboratorului - curatat: simbol A-Z0-9_, numere sau null, cel mult 30
    const v2=x=>x&&typeof x==="object"?{levier:nr(x.levier),jos:nr(x.jos),sus:nr(x.sus),laStop:nr(x.laStop),laTinta:nr(x.laTinta),n:nr(x.n),stop:nr(x.stop),tinta:nr(x.tinta),inGrid:nr(x.inGrid),lichidari:nr(x.lichidari),mediaUsdt:nr(x.mediaUsdt),ceaMaiProastaUsdt:nr(x.ceaMaiProastaUsdt),oreTipic:nr(x.oreTipic)}:null;
    const pm=corp&&corp.planMonede&&typeof corp.planMonede==="object"&&Array.isArray(corp.planMonede.monede)?corp.planMonede:null;
    const planMonede=pm?{dir:pm.dir==="short"?"short":"long",zile:nr(pm.zile),plan:{plus:nr(pm.plan&&pm.plan.plus),minus:nr(pm.plan&&pm.plan.minus)},suma:nr(pm.suma),levier:nr(pm.levier),nota:txt(pm.nota,200),
      monede:pm.monede.map(x=>x&&typeof x==="object"?{simbol:txt(x.simbol,40).toUpperCase().replace(/[^A-Z0-9_]/g,""),botulTau:x.botulTau===true,ta:v2(x.ta),mea:v2(x.mea),taS:v2(x.taS),meaS:v2(x.meaS)}:null).filter(x=>x&&x.simbol).slice(0,30)}:null;
    await env.ISTORIC.put("laborator",JSON.stringify({la,H:nr(corp.H),monede:nr(corp.monede),ferestre:nr(corp.ferestre),intrebari:curate,planMonede,blocuri:bl,sursaLista:corp.sursaLista==="propuse"?"propuse":"volum"}),{expirationTtl:3*24*3600});
    return json({ok:true,intrebari:curate.length});
  }
  // v100.367 (el 19.11: dreptatea „spun cinstit + registru”): rezumatul registrului alertelor, curățat (≤ 40 de feluri, cifre, verdictul din listă)
  // v100.396 (I-955): contorul de deschideri al paginilor (14 zile pe aparat, cel mult 6 aparate) - din el se hotărăște ce pagini vechi se încarcă la cerere
  if(action==="deschideri"){
    const ap=String(corp&&corp.aparat||""),Z=corp&&corp.zile;if(!/^[a-z0-9]{12}$/.test(ap)||!Z||typeof Z!=="object"||Array.isArray(Z))return json({error:"deschideri: aparat + zile"},400);
    const zile={};for(const z of Object.keys(Z).filter(z=>/^\d{4}-\d{2}-\d{2}$/.test(z)).sort().slice(-15)){const p=Z[z];if(!p||typeof p!=="object")continue;const o={};for(const k of Object.keys(p).slice(0,120)){const n=nr(p[k]);if(/^[A-Za-z0-9_-]{1,40}$/.test(k)&&n!==null&&n>=0&&n<=100000)o[k]=Math.round(n)}zile[z]=o}
    return peCheie("kv:deschideri",async()=>{let v={};try{v=JSON.parse(await env.ISTORIC.get("deschideri")||"{}")||{}}catch{v={}}if(typeof v!=="object"||Array.isArray(v))v={};
      v[ap]={la:Date.now(),zile};const ap6=Object.keys(v).sort((a,b)=>(v[b].la||0)-(v[a].la||0)).slice(0,6),o={};for(const k of ap6)o[k]=v[k];
      await env.ISTORIC.put("deschideri",JSON.stringify(o));return json({ok:true,aparate:ap6.length})});
  }
  // v100.396 (I-958): registrul boților de semnal pe viu - rezumatul colectorului (regula scrisă înainte, verdict la 30) + ultimele 20 de tranzacții
  if(action==="semnaleRegistru"){
    const r=corp&&corp.rezumat;if(!r||typeof r!=="object"||Array.isArray(r)||!(nr(r.la)>0))return json({error:"semnaleRegistru: rezumatul cu „la”"},400);
    const VS=["se-aduna","opreste","castiga","n-am-aflat"],rz={la:nr(r.la),n:nr(r.n)||0,medie:nr(r.medie),lo:nr(r.lo),hi:nr(r.hi),sumaNet:nr(r.sumaNet),pePlus:nr(r.pePlus),nVerdict:nr(r.nVerdict)||30,reper:nr(r.reper),verdict:VS.includes(r.verdict)?r.verdict:"se-aduna",inghetat:nr(r.inghetat),
      cifreInghetate:r.cifreInghetate&&typeof r.cifreInghetate==="object"?{n:nr(r.cifreInghetate.n),medie:nr(r.cifreInghetate.medie),lo:nr(r.cifreInghetate.lo),hi:nr(r.cifreInghetate.hi)}:null};   /* revizia: cifrele din clipa înghețării */
    const ult=(Array.isArray(corp.ultime)?corp.ultime:[]).slice(-20).map(x=>x&&typeof x==="object"?{bot:String(x.bot||"").slice(0,40),moneda:String(x.moneda||"").slice(0,24),d:x.d==="long"||x.d==="short"?x.d:null,la:nr(x.la),net:nr(x.net),pus:nr(x.pus),pct:nr(x.pct)}:null).filter(Boolean);
    await env.ISTORIC.put("semnale:registru",JSON.stringify({rezumat:rz,ultime:ult}));return json({ok:true,n:rz.n});
  }
  if(action==="alerteRegistru"){
    const r=corp&&corp.rezumat;if(!r||typeof r!=="object"||Array.isArray(r)||!(nr(r.la)>0))return json({error:"alerteRegistru: rezumatul cu „la”"},400);
    const V=["se-aduna","peste","sub","n-am-aflat"],fel=(v)=>String(v||"").replace(/[^a-z0-9-]/gi,"").slice(0,32);
    const o={la:nr(r.la),deLa:nr(r.deLa),total:nr(r.total),prag:{zile:nr(r.prag&&r.prag.zile),cazuri:nr(r.prag&&r.prag.cazuri)},feluri:(Array.isArray(r.feluri)?r.feluri:[]).slice(0,40).map((f)=>({fel:fel(f&&f.fel),piata:f&&f.piata==="crypto"?"crypto":"actiuni",h:nr(f&&f.h),n:nr(f&&f.n),judecate:nr(f&&f.judecate),zile:nr(f&&f.zile),medie:nr(f&&f.medie),lo:nr(f&&f.lo),hi:nr(f&&f.hi),pePlus:nr(f&&f.pePlus),verdict:V.includes(f&&f.verdict)?f.verdict:"se-aduna",ferestre:nr(f&&f.ferestre),nVerdict:nr(f&&f.nVerdict),corectie:nr(f&&f.corectie),inghetat:!!(f&&f.inghetat===true),medieAcum:nr(f&&f.medieAcum),
      /* v100.396 (I-961): puterea dinainte */ putere:f&&f.putere&&typeof f.putere==="object"?{mde:nr(f.putere.mde),lo:nr(f.putere.lo),hi:nr(f.putere.hi),n:nr(f.putere.n),nT:nr(f.putere.nT)}:null,bani:nr(f&&f.bani),poate:["da","nu","la-limita"].includes(f&&f.poate)?f.poate:null}   /* v100.396 (I-946) */)).filter((f)=>f.fel)};
    await env.ISTORIC.put("alerte:registru",JSON.stringify(o));return json({ok:true,feluri:o.feluri.length});
  }
  if(action==="alerte"){
    const a=corp&&corp.alerta;
    const t=nr(a&&a.t),titlu=a&&typeof a.titlu==="string"?a.titlu.slice(0,200):"";
    if(t===null||!titlu)return json({error:"Lipseste t sau titlu"},400);
    const NIVEL=["info","atentie","critic"];
    const msj=typeof a.mesaj==="string"?a.mesaj:"";   /* v100.367 (auditul 19.11, 🔴2): ca pe Discord (2.000), cu „…” când e tăiat; cheia până la 64; doarRadar / repetare; primit = sosirea */
    const intrare={t,nivel:NIVEL.includes(a.nivel)?a.nivel:"info",titlu,mesaj:msj.length>2000?msj.slice(0,1999)+"…":msj,bot:idBot(a.bot)||null,cheie:typeof a.cheie==="string"?a.cheie.replace(/[^A-Za-z0-9_-]/g,"").slice(0,64):null,pret:nr(a.pret),simbol:simbolKv(a.simbol)||null,doarRadar:a.doarRadar===true,repetare:a.repetare===true,primit:Date.now()};   // v100.149 (I-581): prețul și simbolul botului la alertă
    // v100.259 (auditul 23.10): păstrarea pe TIMP (7 zile), nu „ultimele 100” (~7,5 ore: turaDupa24h nu găsea nimic peste 24 h, iar alertele
    // critice de noapte erau împinse afară de grile). Grilele („grila”, doar în Radar) stau în cheia lor, cu plafonul lor (ALERTE_GRILA_MAX)
    const grila=intrare.cheie==="grila",cheieKv=grila?"alerte-grila":"alerte",plafon=grila?ALERTE_GRILA_MAX:ALERTE_MAX;
    return peCheie("kv:alerte",async()=>{   // audit 19.10: pe rand - alertele venite deodata (colectorul, coada KV) nu se mai sterg una pe alta
    let lista=[];try{lista=JSON.parse(await env.ISTORIC.get(cheieKv)||"[]")}catch{lista=[]}
    if(!Array.isArray(lista))lista=[];
    if(!grila)lista=lista.filter(x=>x&&x.cheie!=="grila");   // v100.259: grilele vechi din lista comună (dinainte de despărțire) ies la prima scriere
    lista.push(intrare);lista.sort((x,y)=>x.t-y.t);
    const de=Date.now()-PASTRARE_MS;lista=lista.filter(x=>x&&x.t>=de).slice(-plafon);
    await env.ISTORIC.put(cheieKv,JSON.stringify(lista));
    return json({ok:true,alerte:lista.length})});
  }
  // v100.259 (auditul 23.10, punctul 7): pagina scrie pragul / frâna, colectorul scrie colectorLa în fiecare minut - pe rând (peCheie)
  if(action==="config")return peCheie("kv:config",async()=>{
    const vechi=(await citesteConfig(env))||{},nou={...vechi};
    if(corp&&corp.canal!=null){const c=String(corp.canal);if(!["radar","ntfy","telegram","discord"].includes(c))return json({error:"canal invalid"},400);nou.canal=c}
    if(corp&&corp.ntfyTopic!=null){if(!/^[A-Za-z0-9_-]{8,64}$/.test(String(corp.ntfyTopic)))return json({error:"ntfyTopic invalid"},400);nou.ntfyTopic=String(corp.ntfyTopic)}
    const la=nr(corp&&corp.colectorLa);if(la!==null)nou.colectorLa=la;
    // v100.43 (I-468): pragurile franei contului (USDT pe zi, USDT pe 7 zile, cati boti pe minus la rand) - puse de el din pagina
    if(corp&&corp.frana&&typeof corp.frana==="object"){const p=v=>{const x=nr(v);return x!==null&&x>0&&x<1e6?x:null};const fr={zi:p(corp.frana.zi),sapt:p(corp.frana.sapt),rand:p(corp.frana.rand),boti:corp.frana.boti==null?null:p(corp.frana.boti)};if(fr.zi===null||fr.sapt===null||fr.rand===null)return json({error:"frana: trei numere pozitive (zi, sapt, rand)"},400);if(corp.frana.boti!=null&&fr.boti===null)return json({error:"frana: boti, un număr pozitiv"},400);nou.frana={zi:fr.zi,sapt:fr.sapt,rand:Math.round(fr.rand)};if(fr.boti!==null)nou.frana.boti=Math.round(fr.boti)}   /* v100.280: + boti (boți porniți pe zi), opțional */
    // v100.103 (I-536): pragul lui de ieșire, în % din sumă (pierdere, țintă) + orele afară; null = șters
    if(corp&&Object.prototype.hasOwnProperty.call(corp,"prag")){if(corp.prag===null)delete nou.prag;else{const q=corp.prag||{},pi=nr(q.pierdere),ti=nr(q.tinta),o=nr(q.afaraOre);if(!(pi>0&&pi<100&&ti>0&&ti<100&&(o===null||(o>0&&o<=240))))return json({error:"prag: pierderea și ținta în % (între 0 și 100), orele între 1 și 240"},400);nou.prag={pierdere:pi,tinta:ti,afaraOre:o===null?12:o}}}
    await env.ISTORIC.put("config",JSON.stringify(nou));
    return json({ok:true,config:nou});
  });
  return json({error:"Unsupported action"},400);
}
