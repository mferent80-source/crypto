// v100.409 (el, 29.12.2026: „FA BUTONUL IN RADAR”): comanda de mână către botul de SEMNAL - partea pură (fără rețea, fără ceas: acum vine din afară).
// Ce hotărăște: ce comenzi sunt îngăduite la poziția citită ACUM din Pionex, mărimea lor și mesajul care pleacă la webhook-ul botului.
// Mesajul e șablonul botului (userSignals.tradingviewConfig.message), completat cum îl completează TradingView la o strategie - aceleași
// înlocuiri ca în scripturile lui Pine (CM Pionex HUB: f_pxFill / f_pxNum).
// Reguli (strânse dinadins, sunt ordine pe bani):
//   - „long” / „short” DOAR cu botul fără poziție. Întoarcerea într-un singur ordin nu se face: mărimea vechii poziții în unitățile mesajului
//     nu se poate afla din cont. Întoarcere = „inchide”, apoi partea cealaltă.
//   - „inchide” DOAR cu poziție limpede; partea (sell pe long, buy pe short) o dă poziția citită, nu omul. Poziția de după = 0.
//   - poziție neclară, bot oprit, preț lipsă ⇒ nicio comandă.
//   - (auditul 29.12) „fără poziție” trebuie ȘTIUT, nu presupus: cantitățile long și short citite ca numere, un singur rând de portofoliu.
//     Câmp lipsă, text, două rânduri ⇒ poziția NU e limpede ⇒ nimic (altfel un LONG ar fi plecat peste o poziție pe care Radarul n-o vede).
// Convenția Pionex (ghidul Signal Bot): contracts × preț = procentul din fondurile botului (suma lui × levierul), capitalul fiind 100.
export const PROCENT_MIN=1,PROCENT_MAX=100;
const nr=v=>{if(v===null||v===undefined||v==="")return null;const n=Number(v);return Number.isFinite(n)?n:null};
// milionimi întregi, fără notație științifică și fără zerouri în coadă (ca f_pxNum)
export function num6(x){const u=Math.floor(x*1e6);if(!(u>0))return "0";const s=String(u).padStart(7,"0");return (s.slice(0,-6)+"."+s.slice(-6)).replace(/\.?0+$/,"")}
// numele perechii cum îl scrie TradingView în {{ticker}}: MAGMA.PERP / USDT ⇒ MAGMAUSDT.P
export function tickerTv(baza,quote){const b=String(baza||""),m=b.replace(/\.PERP$/,"");const q=String(quote||"USDT");if(!/^[A-Za-z0-9]{1,24}$/.test(m)||!/^[A-Z0-9]{2,10}$/.test(q))return null;return m+q+(/\.PERP$/.test(b)?".P":"")}
export function pretText(p){const n=nr(p);if(!(n>0))return null;let s=n.toPrecision(10);if(/e/i.test(s))s=n.toFixed(12);return s.includes(".")?s.replace(/\.?0+$/,""):s}

// ce comenzi îngăduie poziția de acum: {long,short,inchide} = true / textul refuzului
export function ingaduite(b){
  const baza="Botul de semnal",o={long:null,short:null,inchide:null};
  const tot=m=>({long:m,short:m,inchide:m});
  if(!b||b.tip!=="semnal")return tot("Nu e un bot de semnal.");
  if(!b.ruleaza)return tot(baza+" nu rulează.");
  if(b.pozitieNeclara||(b.inPozitie&&b.directie!=="long"&&b.directie!=="short"))return tot("Poziția botului nu e limpede acum (Pionex dă cifre care nu se leagă). Uită-te în Pionex.");
  if(!(nr(b.pretCurent)>0))return tot("Nu am prețul de acum al monedei.");
  const are=b.directie==="long"||b.directie==="short";
  const zero=b.inPozitie===false&&b.pozitie===0;   /* „pozitie: 0” iese doar când cantitățile au fost citite și sunt zero; lipsa lor dă null */
  o.long=are?"Botul are deja poziție. Întâi ÎNCHIDE, apoi deschizi partea cealaltă.":zero?true:"Nu știu sigur că botul e fără poziție (Pionex nu dă cantitățile în forma cunoscută). Uită-te în Pionex.";
  o.short=o.long;
  o.inchide=are?true:"Botul nu are poziție: nu e nimic de închis.";
  return o;
}

// planul comenzii: {ok:true, actiune, contracts, pozitieDupa, procent, text} sau {ok:false, motiv}
export function planComanda(b,comanda,procent){
  if(comanda!=="long"&&comanda!=="short"&&comanda!=="inchide")return {ok:false,motiv:"Comandă necunoscută."};
  const ing=ingaduite(b);if(ing[comanda]!==true)return {ok:false,motiv:ing[comanda]};
  const pret=nr(b.pretCurent);
  if(comanda==="inchide"){
    // mărimea din mesaj e orientativă (poziția de după = 0 spune „tot”): partea pe care o are poziția din fondurile botului, ca la o strategie
    const bani=nr(b.pozitieBani),suma=nr(b.sumaAcum),lev=nr(b.levier)||1;
    const parte=bani>0&&suma>0?Math.min(PROCENT_MAX,Math.max(PROCENT_MIN,bani/(suma*lev)*100)):PROCENT_MAX;
    const actiune=b.directie==="long"?"sell":"buy";
    const ci=num6(parte/pret);if(ci==="0")return {ok:false,motiv:"Mărimea iese zero la prețul de acum."};
    return {ok:true,comanda,actiune,contracts:ci,pozitieDupa:"0",procent:null,vazut:b.directie};
  }
  const p=typeof procent==="number"?nr(procent):null;   /* doar număr: true, [25], "0x10" nu sunt procente */
  if(p===null||p<PROCENT_MIN||p>PROCENT_MAX)return {ok:false,motiv:`Procentul trebuie să fie între ${PROCENT_MIN} și ${PROCENT_MAX}.`};
  const c=num6(p/pret);if(c==="0")return {ok:false,motiv:"Mărimea iese zero la prețul de acum."};
  return {ok:true,comanda,actiune:comanda==="long"?"buy":"sell",contracts:c,pozitieDupa:(comanda==="short"?"-":"")+c,procent:p,vazut:null};
}

// mesajul de trimis: șablonul botului + valorile planului. Întoarce {ok:true,mesaj} sau {ok:false,motiv}. Șablonul ține ID-ul semnalului: nu se tipărește.
export function umpleMesaj(sablon,plan,ticker,pret,acumMs){
  if(typeof sablon!=="string"||!sablon)return {ok:false,motiv:"Pionex nu a dat mesajul botului."};
  for(const c of ["{{strategy.order.action}}","{{strategy.order.contracts}}","{{strategy.position_size}}"])if(!sablon.includes(c))return {ok:false,motiv:"Mesajul botului din Pionex nu are forma cunoscută."};
  const pt=pretText(pret);if(!pt||!ticker||!plan||!plan.ok)return {ok:false,motiv:"Lipsește prețul, perechea sau planul."};
  const ora=new Date(acumMs).toISOString().replace(/\.\d{3}Z$/,"Z");
  const m=sablon.split("{{strategy.order.action}}").join(plan.actiune).split("{{strategy.order.contracts}}").join(plan.contracts)
    .split("{{strategy.position_size}}").join(plan.pozitieDupa).split("{{strategy.order.price}}").join(pt).split("{{close}}").join(pt)
    .split("{{ticker}}").join(ticker).split("{{timenow}}").join(ora);
  if(m.includes("{{"))return {ok:false,motiv:"Mesajul botului are un câmp pe care Radarul nu-l cunoaște."};
  try{const j=JSON.parse(m);if(!j||typeof j!=="object")throw 0}catch{return {ok:false,motiv:"Mesajul botului, completat, nu e JSON."}}
  return {ok:true,mesaj:m};
}

// adresa webhook-ului: doar https, doar Pionex, doar calea de semnale. Altfel nu pleacă nimic.
export function adresaBuna(url){
  try{const u=new URL(String(url));return u.protocol==="https:"&&u.hostname==="www.pionex.com"&&u.port===""&&u.pathname.startsWith("/signal/api/")&&!u.username&&!u.password}catch{return false}
}

// răspunsul brut al Pionex are forma în care poziția se poate citi fără presupuneri: UN rând de portofoliu, cu ambele cantități numere.
export function formaCunoscuta(brut){
  const pf=brut&&brut.buOrderData&&brut.buOrderData.portfolio;
  if(!Array.isArray(pf)||pf.length!==1||!pf[0]||typeof pf[0]!=="object")return false;
  return [pf[0].qtyLong,pf[0].qtyShort].every(v=>(typeof v==="number"||(typeof v==="string"&&v.trim()!==""))&&nr(v)!==null);
}
