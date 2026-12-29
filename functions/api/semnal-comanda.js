import {requireApiAuth,authErrorResponse,sameOrigin} from "../_shared/auth.js";
import {cuProba,pionexPrivatGet} from "../_shared/pionex.js";
import {citesteCorp} from "../_shared/corp-limitat.js";
import {normalizeaza,preturiPerp,hartaSimboluri} from "./bot-orders.js";
import {planComanda,umpleMesaj,adresaBuna,tickerTv,ingaduite,formaCunoscuta} from "../_shared/semnal-comanda.js";

// v100.409 (el, 29.12.2026: „FA BUTONUL IN RADAR”): comanda de mână către botul de SEMNAL. ⚠ PRIMA rută a Radarului care poate schimba ceva în Pionex.
// Nu folosește cheia API pentru scriere: trimite mesajul botului la webhook-ul lui de semnal, cum ar face TradingView.
// Adresa webhook-ului (cu tokenul) și mesajul (cu ID-ul semnalului) se citesc din Pionex la fiecare cerere și NU ies din server: nici spre
// pagină, nici în jurnal, nici în erori. Nici textul răspunsului Pionex nu merge în pagină (doar codul HTTP și un cod scurt).
//
//   POST {pas:"plan",    botId, comanda:"long"|"short"|"inchide", procent}   ⇒ ce AR pleca + un planId (doar citire; merge și cu comenzile oprite)
//   POST {pas:"trimite", botId, planId}                                      ⇒ trimite EXACT planul acela, dacă poziția e tot cea din plan
//
// Pazele (strânse după auditul din 29.12):
//  · parola aplicației + aceeași origine · comutatorul SEMNAL_COMENZI=1 (lipsă ⇒ nu trimite nimic);
//  · „trimite” nu primește comanda de la pagină: o ia din planul ținut pe server (planId), valabil 60 s și folosit O SINGURĂ dată - ce a văzut omul
//    în confirmare e ce pleacă, iar aceeași cerere sosită de două ori nu trimite de două ori;
//  · poziția e recitită din Pionex chiar înainte de trimitere (botul se citește ultimul) și comparată cu cea din plan: direcția ȘI cantitatea;
//  · o singură comandă pe drum pe bot, cel mult una la 5 s;
//  · după o comandă plecată, alta nu pleacă pe același bot până când poziția citită se schimbă (cel mult 60 s): Pionex arată poziția nouă cu
//    întârziere, iar o a doua comandă dată pe poziția veche ar fi aceeași comandă trimisă de două ori. Paza se pune ÎNAINTE de trimitere, se
//    ridică doar la un refuz sigur (4xx, ori 200 cu „result: false”) și se compară DOAR la trimitere, cu poziția citită atunci: o citire
//    trecătoare (neclară, ori una nouă urmată de una rămasă în urmă) nu o ridică. Prețul: o poziție redeschisă de strategie în același minut
//    nu se poate închide de aici până trece minutul (se închide din Pionex);
//  · fără reîncercare: lipsa răspunsului, 5xx și 408 înseamnă „nu știu”, nu „n-a plecat”;
//  · redirect:"manual" (workerd nu cunoaște "error": cu el cererea nici nu se construia) - un 3xx e un refuz, nu e urmat;
//  · cererea către Pionex se construiește și la „plan”: ce nu s-ar putea trimite se vede înainte de „Trimite”, nu după.
// Toate pazele sunt în memoria procesului: țin cât serverul e un singur proces și se șterg la repornire (un plan pierdut ⇒ „apasă din nou”).
const H={"content-type":"application/json","cache-control":"no-store"};
const json=(o,s=200,h={})=>new Response(JSON.stringify(o),{status:s,headers:{...H,...h}});
// refuzul rutei: „neplecat” îi spune paginii că NIMIC nu a plecat spre Pionex (altfel pagina spune „nu știu”)
const refuz=(error,s,extra={},h={})=>json({error,neplecat:true,...extra},s,h);
const PAUZA_MS=5000,TIMP_WEBHOOK_MS=8000,ASTEAPTA_MS=60000,PLAN_MS=60000,PLANURI_MAX=40;
const planuri=new Map();   // planId -> {botId, comanda, procent, vazut, pozitie, pana}: ce a fost arătat omului
const ultima=new Map();    // botId -> când a plecat ultima comandă
const inZbor=new Map();    // botId -> până când e socotită pe drum (expiră singură: o cerere abandonată poate să nu-și mai ruleze „finally”)
const asteapta=new Map();  // botId -> {vazut, pana}: direcția de dinaintea ultimei comenzi plecate; cât se mai vede ea, nu pleacă alta
export function reseteazaSemnalComanda(){planuri.clear();ultima.clear();inZbor.clear();asteapta.clear()}

async function botDeSemnal(env,botId,semnal){
  let tok=null;
  for(let i=0;i<10;i++){
    const {data:d}=await pionexPrivatGet(env,"/api/v1/bot/orders",tok?{limit:100,pageToken:tok}:{limit:100},semnal);
    if(!d||d.result!==true)throw Object.assign(Error("Pionex nu a dat lista boților."),{status:502});
    const l=Array.isArray(d.data?.results)?d.data.results:[];
    const b=l.find(x=>x&&x.buOrderType==="smart_copy"&&String(x.strategyId??x.buOrderId??"")===botId);
    if(b)return b;
    tok=typeof d.data?.nextPageToken==="string"&&/^[A-Za-z0-9]{1,64}$/.test(d.data.nextPageToken)?d.data.nextPageToken:null;
    if(!tok)break;
  }
  return null;
}

export async function onRequestPost({request,env}){
  env=cuProba(env,request);
  const auth=await requireApiAuth(request,env,"semnal-comanda",12);
  if(!auth.ok)return authErrorResponse(auth,H);
  if(!sameOrigin(request))return refuz("Origin rejected",403);
  if(env.__probaEcran)return refuz("probă de ecran: fără cereri către Pionex",503);
  const corp=await citesteCorp(request,2000);if(corp.prea)return refuz("Cerere prea mare.",413);
  let c;try{c=JSON.parse(corp.text)}catch{return refuz("Cerere stricată.",400)}
  if(!c||typeof c!=="object")return refuz("Cerere stricată.",400);
  const pas=c.pas,botId=typeof c.botId==="string"&&/^[A-Za-z0-9_-]{1,64}$/.test(c.botId)?c.botId:null;
  if(pas!=="plan"&&pas!=="trimite")return refuz("Pas necunoscut.",400);
  if(!botId)return refuz("Bot necunoscut.",400);
  const pornit=env.SEMNAL_COMENZI==="1";
  let cerut;   // ce se cere: la „plan” vine din pagină; la „trimite” DOAR din planul ținut pe server
  if(pas==="plan")cerut={comanda:c.comanda,procent:c.procent};
  else{
    if(!pornit)return refuz("Comenzile de mână sunt oprite pe serverul ăsta.",403,{pornit:false});
    const planId=typeof c.planId==="string"&&/^[A-Za-z0-9-]{16,64}$/.test(c.planId)?c.planId:null,pl=planId?planuri.get(planId):null;
    // un plan se folosește o singură dată. Sosit a doua oară (aceeași cerere livrată de două ori), prima poate să fi trimis ⇒ „nu știu”, nu „nu a plecat”.
    if(pl&&pl.folosit)return json({nestiut:true,error:"Confirmarea asta a fost deja folosită o dată. NU știu dacă prima cerere a ajuns la Pionex: uită-te în Pionex înainte să apeși din nou.",pornit},409);
    if(!pl||Date.now()>pl.pana||pl.botId!==botId){if(pl)planuri.delete(planId);return refuz("Confirmarea nu mai e valabilă (a expirat sau a fost deja folosită). Apasă din nou.",409,{pornit})}
    pl.folosit=true;
    cerut=pl;
  }

  let brut,preturi,harta;
  try{
    [preturi,harta]=await Promise.all([preturiPerp().catch(()=>({})),hartaSimboluri().catch(()=>null)]);
    brut=await botDeSemnal(env,botId,request.signal);   // botul ULTIMUL: poziția e cea mai proaspătă citire dinaintea trimiterii
  }catch(e){return refuz("Nu am putut citi botul din Pionex acum. Încearcă din nou.",e&&e.status>=400&&e.status<600?e.status:502)}   // textul erorii nu merge în pagină (poate purta o adresă sau o cheie)
  if(!brut)return refuz("Nu găsesc botul de semnal printre boții porniți.",404);
  const b=normalizeaza(brut,preturi||{},harta);
  if(!formaCunoscuta(brut))b.pozitieNeclara=true;   // poziția necunoscută nu e „fără poziție”
  const t=Date.now(),dir=b.pozitieNeclara?"neclar":(b.directie??null);
  const plan=planComanda(b,cerut.comanda,cerut.procent);
  const stare={directie:b.directie,pozitie:b.pozitie,pozitieBani:b.pozitieBani,pret:b.pretCurent,moneda:String(b.baza||"").replace(/\.PERP$/,""),ingaduite:ingaduite(b)};
  if(!plan.ok)return refuz(plan.motiv,409,{stare,pornit});
  const cfg=brut.buOrderData&&brut.buOrderData.userSignals&&brut.buOrderData.userSignals.tradingviewConfig||{};
  const ticker=tickerTv(b.baza,b.quote);
  const m=umpleMesaj(cfg.message,plan,ticker,b.pretCurent,t);
  if(!m.ok)return refuz(m.motiv,409,{stare,pornit});
  if(!adresaBuna(cfg.webhookUrl))return refuz("Adresa de semnal dată de Pionex nu e cea așteptată: nu trimit nimic.",409,{stare,pornit});
  let cerere;
  try{cerere=new Request(new URL(cfg.webhookUrl).href,{method:"POST",headers:{"content-type":"application/json; charset=utf-8"},body:m.mesaj,redirect:"manual"})}
  catch{return refuz("Nu pot pregăti cererea către Pionex pe serverul ăsta: nu trimit nimic.",500,{stare,pornit})}
  // ce vede omul înainte de „Trimite”: fără ID-ul semnalului, fără adresă
  const deAratat={botId,comanda:plan.comanda,actiune:plan.actiune,contracts:plan.contracts,pozitieDupa:plan.pozitieDupa,procent:plan.procent,vazut:plan.vazut,ticker};
  if(pas==="plan"){
    for(const [k,v] of planuri)if(t>v.pana)planuri.delete(k);
    while(planuri.size>=PLANURI_MAX)planuri.delete(planuri.keys().next().value);
    const planId=crypto.randomUUID();
    planuri.set(planId,{botId,comanda:plan.comanda,procent:plan.procent,vazut:plan.vazut,pozitie:b.pozitie??null,pana:t+PLAN_MS});
    return json({plan:{...deAratat,planId,tineMs:PLAN_MS},stare,pornit});
  }

  // --- trimiterea ---
  if(plan.vazut!==cerut.vazut||(b.pozitie??null)!==cerut.pozitie)return refuz("Poziția botului s-a schimbat de când ai apăsat. Uită-te din nou.",409,{stare,pornit});
  if((inZbor.get(botId)||0)>t)return refuz("O comandă e încă pe drum. Așteaptă răspunsul ei.",409,{stare,pornit});
  if(t-(ultima.get(botId)||0)<PAUZA_MS)return refuz("Abia a plecat o comandă. Mai așteaptă câteva secunde.",429,{stare,pornit},{"retry-after":"5"});
  const a=asteapta.get(botId);if(a&&t>=a.pana)asteapta.delete(botId);else if(a&&dir===a.vazut)return refuz("Comanda dinainte încă nu se vede în poziția din Pionex. Aștept să apară (cel mult un minut), ca să nu trimit același lucru de două ori. Uită-te în Pionex.",409,{stare,pornit});
  // rezervarea: totul e scris ÎNAINTE de primul await al trimiterii (două cereri sosite deodată nu trec amândouă)
  ultima.set(botId,t);inZbor.set(botId,t+TIMP_WEBHOOK_MS+5000);asteapta.set(botId,{vazut:dir,pana:t+ASTEAPTA_MS});
  const semn=`${stare.moneda} ${plan.comanda} ${plan.actiune} ${plan.contracts} după ${plan.pozitieDupa} [${String(c.planId).slice(0,8)}]`;
  try{
    let r;
    try{r=await fetch(cerere,{signal:AbortSignal.timeout(TIMP_WEBHOOK_MS)})}
    catch{
      console.log(`[semnal-comanda] ${semn} ⇒ FĂRĂ RĂSPUNS`);
      return json({nestiut:true,error:"Pionex n-a răspuns la timp. NU știu dacă a primit comanda: uită-te în Pionex înainte să apeși din nou.",plan:deAratat,stare,pornit},504);
    }
    const brutTxt=await r.text().catch(()=>"");
    console.log(`[semnal-comanda] ${semn} ⇒ HTTP ${r.status}`);
    // 5xx și 408: Pionex a pățit ceva la mijloc, comanda poate să fi intrat ⇒ „nu știu” (paza rămâne pusă), nu „refuz” după care omul ar apăsa din nou.
    if(r.status>=500||r.status===408)return json({nestiut:true,status:r.status,error:`Pionex a răspuns cu o eroare a lui (${r.status}). NU știu dacă a primit comanda: uită-te în Pionex înainte să apeși din nou.`,plan:deAratat,stare,pornit},504);
    // refuz sigur: orice alt cod în afară de 2xx (și un 3xx: redirectul nu e urmat), ori 2xx cu „result: false” în corp.
    let o=null;try{o=JSON.parse(brutTxt)}catch{}
    const refuzat=!r.ok||!!(o&&typeof o==="object"&&o.result===false);
    if(refuzat)asteapta.delete(botId);   // nu a intrat nimic: omul poate încerca din nou după pauză
    const cod=o&&typeof o==="object"&&typeof o.code==="string"&&/^[A-Z0-9_]{1,40}$/.test(o.code)?o.code:null;
    return json({trimis:!refuzat,status:r.status,cod,plan:deAratat,stare,pornit,la:t},refuzat?502:200);
  }finally{inZbor.delete(botId)}
}
