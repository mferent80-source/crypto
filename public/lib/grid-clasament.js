// "Pe care monede pornesc grid ACUM?" - modul pur, probat in scripts/grid-v78.mjs.
// Se incarca DUPA grid-calcul.js. Il ruleaza colectorul de acasa o data pe ora, pe
// top 100 PERP Pionex dupa volum, cu lumanari de 4h (o cerere pe moneda); fereastra
// Grid arata lista. NU e fisa: nu probeaza pe istoric. E o sita: cele de EVITAT
// (miscare - regula dovedita) primele, apoi candidatii dupa cat ar putea aduce
// gridul pe zi (profit pe grila x traversari estimate). Clic pe moneda => fisa intreaga.
var GridClasament = (function () {
  "use strict";
  var G = GridCalcul, C = G.C;
  var BARE_2Z = 12;   // 2 zile in bare de 4h

  function judeca(simbol, b4h, volum) {
    var out = { simbol: simbol, volum: volum == null ? null : volum, pret: null, regim: null, latime: null, dir: null, tarie: null, motive: [], pas: null, grile: null, profitGrila: null, traversariZi: null, scor: null, stare: "fara-date" };
    if (!Array.isArray(b4h) || b4h.length < 50) return out;
    out.pret = b4h[b4h.length - 1].c;
    out.regim = G.regimPeBare(b4h, 1, 6);
    // latimea: max-min pe fiecare fereastra de 2 zile (12 bare), percentila 75
    var lat = [];
    for (var s = 0; s + BARE_2Z <= b4h.length; s++) {
      var mx = -Infinity, mn = Infinity;
      for (var i = s; i < s + BARE_2Z; i++) { if (b4h[i].h > mx) mx = b4h[i].h; if (b4h[i].l < mn) mn = b4h[i].l; }
      lat.push((mx - mn) / b4h[s].o);
    }
    out.latime = G.percentila(lat, 0.75);
    // 1z agregat local din 4h (6 bare = o zi): aceeasi directie ca in fisa, zero cereri in plus
    var d = G.directie(b4h, G.agrega(b4h, 86400000));
    out.dir = d.dir; out.tarie = d.tarie; out.motive = d.motive;
    // pasul: miscarea tipica pe 15 min ~ cea pe 4h / 4 (radacina din 16 bare); pas max = x3
    // v100.39 (el, 30.09: „gridurile dese sunt mult prea rare” -> gridul des mereu): Scan-ul propune gridul des (PAS_MIN, 0,30%),
    // ca fisa; inainte sqrt(PAS_MIN x pasMax) - un pas de mijloc care se muta tacut cu PAS_MIN
    out.pas = C.PAS_MIN;
    if (!(out.latime > 0) || !out.regim) return out;
    var loc = G.plaseaza(out.pret, out.latime, out.dir);
    out.grile = G.nrGrile(loc.jos, loc.sus, out.pas);
    var g = Math.pow(loc.sus / loc.jos, 1 / out.grile) - 1;
    out.pas = g;
    out.profitGrila = g - 2 * C.COMISION_GRILA;
    // traversari pe zi estimate: miscarea mediana pe 4h / pas, x 6 bare pe zi
    var m4 = [];
    for (var k = 1; k < b4h.length; k++) m4.push(Math.abs(b4h[k].c - b4h[k - 1].c) / b4h[k - 1].c);
    out.traversariZi = (G.mediana(m4) || 0) / g * 6;
    // pe INVESTITIE: profitul unei grile e pe ordinul ei (suma / grile), nu pe toata suma.
    // Ramane o estimare grosiera (traversari din inchidere in inchidere pe 4h = subestimate).
    out.scor = out.profitGrila * out.traversariZi / out.grile;
    out.stare = out.regim.miscare ? "evita" : "candidat";
    return out;
  }

  function ordoneaza(lista) {
    var rang = { evita: 0, candidat: 1, "fara-date": 2 };
    return (Array.isArray(lista) ? lista.slice() : []).sort(function (a, b) {
      var ra = rang[a.stare] == null ? 2 : rang[a.stare], rb = rang[b.stare] == null ? 2 : rang[b.stare];
      if (ra !== rb) return ra - rb;
      if (a.stare === "evita") {
        // v100.272 (ideile auditului 29.10): după cifra pe 24 h - cea din definiția comună (GridCalcul.miscareMare) care le-a pus „de evitat” -,
        // nu după maximul cu cea pe 4 h; fără ea (regim vechi), cea pe 4 h
        var c24 = function (r) { return !r ? 0 : r.r24h != null && isFinite(r.r24h) ? r.r24h : (r.r4h || 0); };
        return c24(b.regim) - c24(a.regim);
      }
      return (b.scor == null ? -Infinity : b.scor) - (a.scor == null ? -Infinity : a.scor);
    });
  }

  // tickere Pionex -> top n PERP dupa volumul in USDT (amount); volum lipsa = afara, nu 0
  function topDupaVolum(tickers, n) {
    return (Array.isArray(tickers) ? tickers : [])
      .filter(function (x) { return x && /^[A-Za-z0-9]+_USDT_PERP$/.test(String(x.symbol)) && G.eCrypto(x.symbol); })   // v100.39: fara actiuni/marfuri tokenizate · v100.364: fara nume pe care ruta le goleste (币安人生_USDT_PERP ⇒ „_USDT_PERP”, „scan  symbol error” in fiecare ora)
      .map(function (x) { var v = x.amount == null || x.amount === "" ? NaN : Number(x.amount); return { simbol: String(x.symbol), volum: v }; })
      .filter(function (x) { return isFinite(x.volum) && x.volum > 0; })
      .sort(function (a, b) { return b.volum - a.volum; }).slice(0, n || 100);
  }

  function rezumat(cl) {
    var m = cl && Array.isArray(cl.monede) ? cl.monede : [], r = { la: cl && cl.la || null, evita: 0, candidati: 0, faraDate: 0, total: m.length };
    m.forEach(function (x) { if (x.stare === "evita") r.evita++; else if (x.stare === "candidat") r.candidati++; else r.faraDate++; });
    return r;
  }

  /* v100.404 (04.12.2026, el: „FA TOT PLUS IDEI”, ideea 2 din mesajul v100.403): perpetuele al căror NUME diferă de baza Pionex (ANT_USDT_PERP are
     baza ANTX: preț cu 2 zecimale, taxa de lichidare a acțiunilor) scapă regulii de formă din GridCalcul, care citește numele. Pe 04.12 ANT era
     „candidat” Long în clasament și al 4-lea în „Pe ce aș porni”. Întoarce numele (fără _USDT_PERP) cu baza NE-crypto: în lista scrisă de mână
     sau cu forma de acțiune (se termină în X, preț cu 2 zecimale). Doar spune; învață cine cheamă (GridCalcul.invataNuCrypto: colectorul la
     pornire, tura de clasament, pagina). Stă aici, nu în grid-calcul.js: acela e în amprenta probei trend (v100.403) și o schimbare acolo ar
     rupe pre-înregistrarea. Aceeași regulă ca excluseCuBaza din tura trend (scripts/lib/tura-trend-puternic.mjs) */
  function nuCryptoDupaBaza(simboluri) {
    var out = {};
    (Array.isArray(simboluri) ? simboluri : []).forEach(function (x) {
      var m = x && typeof x === "object" ? /^([A-Z0-9]{1,20})_USDT_PERP$/.exec(String(x.symbol || "").toUpperCase()) : null, b = m ? String(x.baseCurrency || "").toUpperCase() : "";
      if (!m || !/^[A-Z0-9]{1,20}$/.test(b) || b === m[1]) return;
      if (!G.eCrypto(b) || G.nuCryptoDupaForma([{ symbol: b + "_USDT_PERP", quotePrecision: x.quotePrecision }]).length) out[m[1]] = 1;
    });
    return Object.keys(out).sort();
  }
  /* v100.404 (I-996, 05.12.2026, el: „fa tot”): lista de REZERVĂ - acțiunile pe care azi le scoate doar lista simbolurilor Pionex (forma numelui sau
     baza; nu sunt în lista scrisă de mână din GridCalcul): pe lista din 05.12, 07:26, exact acestea șase. Se învață DOAR când lista Pionex lipsește
     (colectorul la pornire, tura de clasament, pagina): altfel ANT redevenea „candidat” în „Pe ce aș porni” până la tura următoare. Lista Pionex
     rămâne sursa (un crypto viitor cu numele ANT și baza ANT n-ar fi scos cât lista vine). Proba v100.404 P23 o compară cu lista de pe 05.12 */
  var ACTIUNI_REZERVA = ["8SNDKX", "ANT", "ANTDX", "ANTOX", "GTLBX", "IONQX"];
  function nuCryptoRezerva() { return ACTIUNI_REZERVA.slice(); }
  /* v100.404 (I-996, 05.12.2026): santinela pe CONTRACT. Semnul acțiunilor tokenizate pe Pionex: pas 0,01 și preț cu 2 zecimale (TSLAX, ANT) sau impact
     maxim ≤ 0,03 (pre-IPO-urile ANTHROPIC, OPENAI). Pe lista din 05.12, 07:26 îl au 135 de perpetue, dintre care doar aceste 6 trec drept crypto - ele
     NU sunt noi (sunt printre cele 495 de nume de mai jos), deci nu se pun la verificat (MOONSHOT are exact contractul pre-IPO-urilor; azi e departe de
     topul după volum). O perpetuă NOUĂ (nume listat după 05.12) cu semnul, pe care n-o prinde nicio regulă (lista scrisă de mână, forma numelui, baza)
     ⇒ „de verificat”: cine cheamă o scoate din listele crypto (colectorul, pagina) și o spune. O monedă adevărată pusă așa la verificat se trece în
     lista de nume de mai jos, după ce el o verifică */
  var CRYPTO_CU_SEMN = ["AAVE", "BNB", "CLANKER", "GIGGLE", "MOONSHOT", "OKB"];
  function cryptoCuSemn() { return CRYPTO_CU_SEMN.slice(); }
  /* revizia hărții I-996 (05.12.2026): „NOUĂ” = un NUME care nu era pe lista Pionex din 05.12, 07:26 - cele 495 de nume ASCII *_USDT_PERP de mai jos, toate
     TRADING (cele 4 chinezești nu trec de nicio regulă). Înainte, „nouă” era orice nume afară de cele 6 de sus: o monedă veche căreia Pionex îi schimbă
     pasul sau zecimalele (SOL are azi pas 0,01 și 3 zecimale) ar fi ieșit din liste drept acțiune. Proba v100.404 P24 le compară cu fixtura de pe 05.12 */
  var PERP_0512 = "0G 2Z 3SOXXX 8SNDKX A AAOIX AAPLX AAVE AAX ACE ACT ADA AERO AGT AIGENSYN AIN AIO AIXBT AKE AKT ALABX ALCH ALGO ALL ALLO ALT AMATX AMDX AMZNX ANT ANTDX ANTHROPIC ANTOX APE API3 APPX APR APT AR ARB ARC ARIA ARKM ARMX ARX ASMLX ASTER ASTR ASTSX ATH ATOM AUCTION AVAX AVGOX AVNT AWE AXL AXS AXTIX B BABAX BABY BAN BANK BARD BASED BAT BCH BEAMX BEAT BERA BEX BICO BILL BIO BIRB BLESS BLUAI BLUR BMNRX BNB BNCX BNOX BOME BONK BR BRENTOIL BRETT BREV BROCCOLI BSB BSPX BSV BTC BTR BTW BULLA CAKE CAP CASHCAT CATI CBRS CC CEGX CETUS CF CFG CFX CHIP CHZ CIFRX CKB CLANKER CLO COAI COHRX COINX COLLECT COMP COPPER COTI CPERX CRCLX CRDOX CRMX CRO CROSS CRV CRWVX CSCOX CT CTR CVX CVXX CXMTX CYS DASH DATA DELLX DNA DODO DOGE DOGS DOS DOT DRAMX DUSK EDEN EDGE EDU EGLD EIGEN ELSA ENA ENJ ENS ENSO ERA ETC ETH ETHFI EUL EVAA EWJX EWYX EWZX FARTCOIN FET FF FHE FIL FLNCX FLOKI FLUID FOGO FOLKS FUTUX GALA GAS GENIUS GEVX GIGGLE GLWX GMEX GMX GOAT GOOGLX GPS GRAM GRASS GRT GRVT GSGX GTLBX GWEI H HANA HBAR HEMI HIMSX HOLO HOODX HPEX HUMA HYPE HYUNDAI IBMX ICNT ICP IMX INIT INJ INTCX INX IO IONQX IOST IOTA IRENX JASMY JELLYJELLY JTO JUP KAIA KAITO KAS KAT KAVA KERNEL KGEN KII KITE KLACX KMNO KNC KORUX KSM LA LAB LAYER LDO LIGHT LINEA LINK LIT LITEX LLYX LMTX LNGX LPT LRCXX LSK LTC LUNA2 LUNC LYN MAGIC MAGMA MANA MANTA MARSCOIN MAV MEGA MEME MERL MET METAX METIS MEW MMT MNT MON MOODENG MOONSHOT MOSX MOVE MOVR MPX MRNAX MRVLX MSFTX MSTRX MUBARAK MUX MYX NAORIS NATGAS NBISX NEAR NEO NETX NFLXX NIGHT NIL NIOX NKEX NMR NOKX NOT NOWX NTRX NVDAX NVDLX O OGN OKB OKLOX ON ONDO ONDSX ONT ONX OP OPEN OPENAI OPG OPN ORCA ORCLX ORDI PANWX PARTI PAXG PAYPX PENDLE PENGU PENGX PEOPLE PEPE PHA PI PIEVERSE PIPPIN PLAY PLTRX PLUME PNUT POL POLYX PONS POPCAT PORTAL POWER POWR PROS PROVE PUMP PYTH Q QCOMX QNT QNTX QQQX QTUM RATS RAVE RAY RE RENDER REZ RGTIX RIVER RKLBX ROSE RSR RTXX RUNE S SAGA SAHARA SAND SEI SENT SFP SHAZX SHIB SIREN SITMX SKHX SKHY SKL SKR SKY SKYAI SLVX SLX SMCIX SMHX SMSN SNDKX SNX SOL SOLV SOON SOXLX SOXSX SOXXX SPACE SPCX SPK SPX SPYX STABLE STAR STRK STX STXX SUI SUN SUPER SUSHI SXT SYRUP TA TAC TAKE TAO THETA TIA TNSR TOSHI TQQQX TRADOOR TRB TRIA TRUMP TRUTH TRX TSLAX TSMX TST TTEX TTWOX TURBO TUT TWT TXNX UAI UB UNGX UNHX UNI UNITREEX UP URAX URNMX US USARX USD USDC USELESS USOX USTC USUAL VET VGKX VIRTUAL VSHX VVV W WAL WDCX WIF WLD WLFI WTI XAG XAN XAU XAUT XDP XLM XLPX XLVX XMR XPD XPIN XPL XPT XRP XTZ XVG XYZX YFI YGG ZAMA ZEC ZEN ZEST ZETA ZKC ZKP ZKSYNC ZRO ZRX".split(" "), perpStiute = null;
  function perpCunoscute() { return PERP_0512.slice(); }
  function eCunoscuta(n) {
    if (!perpStiute) { perpStiute = {}; for (var i = 0; i < PERP_0512.length; i++) perpStiute[PERP_0512[i]] = 1; }
    return Object.prototype.hasOwnProperty.call(perpStiute, n);
  }
  function semnActiune(x) {
    var imp = x.maxImpactLimit == null || x.maxImpactLimit === "" ? NaN : Number(x.maxImpactLimit);
    return (Number(x.baseStep) === 0.01 && Number(x.quotePrecision) === 2) || imp <= 0.03;
  }
  function deVerificat(simboluri) {
    var l = Array.isArray(simboluri) ? simboluri : [], prinse = {}, out = {};
    G.nuCryptoDupaForma(l).concat(nuCryptoDupaBaza(l)).forEach(function (n) { prinse[n] = 1; });
    l.forEach(function (x) {
      var m = x && typeof x === "object" ? /^([A-Z0-9]{1,20})_USDT_PERP$/.exec(String(x.symbol || "").toUpperCase()) : null;
      if (!m || prinse[m[1]] || !G.eCrypto(m[1]) || eCunoscuta(m[1]) || !semnActiune(x)) return;
      out[m[1]] = 1;
    });
    return Object.keys(out).sort();
  }
  return { judeca: judeca, ordoneaza: ordoneaza, rezumat: rezumat, topDupaVolum: topDupaVolum, nuCryptoDupaBaza: nuCryptoDupaBaza, nuCryptoRezerva: nuCryptoRezerva,
    deVerificat: deVerificat, cryptoCuSemn: cryptoCuSemn, perpCunoscute: perpCunoscute };
})();
if (typeof globalThis !== "undefined") globalThis.GridClasament = GridClasament;
