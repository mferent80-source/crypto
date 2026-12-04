// lib/trend-puternic.js — 🧭 Trend puternic acum (Radar v100.403, 02.12.2026): măsura (ER pe bare de 4 h ÎNCHISE), scorul pe scara înghețată,
// lista, statistica probei (raportul sumelor pe zile, metoda delta, t exact), textele. Același cod în pagină, în colector (incarca) și în studiu (vm).
// Modul pur: fără DOM, fără rețea, fără stare; la încărcare doar se pune pe globalThis. Scorul spune cât de drept a mers prețul, nu șansa de câștig.
var TrendPuternic = (function () {
  "use strict";
  var PRAGURI = { n14: 85, n3: 19, scorMin: 8, nLista: 20, volMin: 1e6, top: 100, cost: 0.0013, orizont: 42, pasMs: 4 * 3600000, vecheMin: 300, fundMare: 0.005, ferestre: 26, ferestreAbatere: 8, bani: 0.0013, z9875: 2.241403, z80: 0.841621, z975: 1.959964, golFunding: 8.5 * 3600000 };
  var SCARA = [0.0201,0.0402,0.061,0.0824,0.1025,0.1262,0.1528,0.1854,0.2328];   /* Sarcina 3: cele 9 praguri înghețate (decilele lui |ER 14 z| pe EXPLORARE) */
  var PROBA = {"studiu":"02.12.2026","test":"04.12.2025–19.11.2026","expl":"05.12.2024–20.11.2025","amprenta":"a7208eca6a27e890","parti":{"long":{"test":{"E":{"est":-0.0241228,"lo":-0.0643666,"hi":0.016121,"k":50},"M":{"est":-0.0266905,"lo":-0.0836696,"hi":0.0302886,"k":50},"cont":0.371134,"putere":{"mde":0.0550198,"lo":0.0459589,"hi":0.0685717,"poate":"nu"}},"expl":{"E":{"est":0.00831041}},"verdict":"n-am-aflat"},"short":{"test":{"E":{"est":0.0206224,"lo":-0.022706,"hi":0.0639509,"k":40},"M":{"est":0.0361428,"lo":-0.011376,"hi":0.0836616,"k":40},"cont":0.628713,"putere":{"mde":0.0591438,"lo":0.048447,"hi":0.0759593,"poate":"nu"}},"expl":{"E":{"est":-0.011991}},"verdict":"n-am-aflat"}},"celule":{"long:8":{"n":72,"k":30,"cont":0.319444,"medie":-0.0942113,"lo":-0.162542,"hi":-0.0258808,"piataCont":0.420556,"piataMedie":-0.00111494},"long:9":{"n":69,"k":33,"cont":0.405797,"medie":0.00895143,"lo":-0.0578069,"hi":0.0757097,"piataCont":0.342742,"piataMedie":-0.0187429},"long:10":{"n":150,"k":45,"cont":0.38,"medie":-0.0106758,"lo":-0.090024,"hi":0.0686724,"piataCont":0.400042,"piataMedie":-0.0177013},"short:8":{"n":43,"k":20,"cont":0.604651,"medie":0.0480531,"lo":-0.0170674,"hi":0.113174,"piataCont":0.567945,"piataMedie":-0.00454471},"short:9":{"n":70,"k":25,"cont":0.628571,"medie":0.0431313,"lo":-0.0172539,"hi":0.103517,"piataCont":0.581427,"piataMedie":-0.0019563},"short:10":{"n":89,"k":27,"cont":0.640449,"medie":0.0248917,"lo":-0.0635229,"hi":0.113306,"piataCont":0.644977,"piataMedie":0.0271427}},"placebo":{"long":0.009,"short":0.023},"avertFunding":false,"difFunding":0.000162548,"scoase":{"perechi":332,"nuCrypto":142,"faraBinance":19}};   /* Sarcina 3: cifrele înghețate ale studiului (scripts/studiu-v100403-trend-puternic.mjs) */
  var VM = { merge: "MERGE", "ajuta-dar-pierde": "AJUTĂ, DAR PIERDE", "nu-ajuta": "NU AJUTĂ", "n-am-aflat": "N-AM AFLAT" };
  var LIT = { merge: "b", "ajuta-dar-pierde": "v", "nu-ajuta": "r", "n-am-aflat": "v" };
  var VT = { merge: "MERGE (bate piața și câștigă după cost și funding)", "ajuta-dar-pierde": "AJUTĂ, DAR PIERDE (bate piața, dar după cost și funding nu câștigă sigur)", "nu-ajuta": "NU AJUTĂ (sub piață)", "n-am-aflat": "N-AM AFLAT" };
  function fin(x) { return typeof x === "number" && isFinite(x); }

  /* ── măsura ── */
  function er(c) { if (!c || c.length < 2) return null; var s = 0; for (var i = 1; i < c.length; i++) s += Math.abs(c[i] - c[i - 1]); return s > 0 ? (c[c.length - 1] - c[0]) / s : 0; }
  /* barele închise la „acum”: numere (Pionex le dă ca șiruri), t aliniat la 4 h, t + 4 h ≤ acum, crescător, fără dubluri (ultima câștigă) */
  function inchise(bare, acum) {
    var P = PRAGURI, m = {}, o = [], k;
    (Array.isArray(bare) ? bare : []).forEach(function (b) {
      var a = Array.isArray(b), x = { t: Number(a ? b[0] : b && b.time), o: Number(a ? b[1] : b && b.open), h: Number(a ? b[2] : b && b.high), l: Number(a ? b[3] : b && b.low), c: Number(a ? b[4] : b && b.close), v: Number(a ? b[5] : b && b.volume) };
      if (!fin(x.t) || !fin(x.o) || !fin(x.h) || !fin(x.l) || !fin(x.c) || !(x.c > 0) || x.t % P.pasMs !== 0 || !(x.t + P.pasMs <= acum)) return;
      if (!fin(x.v)) x.v = null;
      m[x.t] = x;
    });
    for (k in m) o.push(m[k]);
    return o.sort(function (a, b) { return a.t - b.t; });
  }
  /* bara T = ultima închisă la „acum”; ultimele 85 de închideri trebuie să fie consecutive (pas fix de 4 h), altfel moneda iese cu motivul ei */
  function masoara(bare, acum) {
    var P = PRAGURI, b = inchise(bare, acum), T = Math.floor(acum / P.pasMs) * P.pasMs - P.pasMs, i, w, k;
    if (!b.length) return { lipsa: "bare puține" };
    if (b[b.length - 1].t !== T) return { lipsa: "în urmă" };
    if (b.length < P.n14) return { lipsa: "bare puține" };
    var u = b.slice(-P.n14);
    for (i = 1; i < u.length; i++) if (u[i].t - u[i - 1].t !== P.pasMs) return { lipsa: "bare lipsă" };
    var c = u.map(function (x) { return x.c; }), c3 = c.slice(-P.n3), amp = 0, z = 0;
    /* amplitudinea medie pe zi (ultimele 7 zile = 42 de bare, câte 6): (max − min) / închiderea primei bare a zilei */
    for (w = u.length - 42; w + 6 <= u.length; w += 6) { var hi = -Infinity, lo = Infinity; for (k = w; k < w + 6; k++) { if (u[k].h > hi) hi = u[k].h; if (u[k].l < lo) lo = u[k].l; } amp += (hi - lo) / u[w].c; z++; }
    return { er14: er(c), er3: er(c3), r14: c[c.length - 1] / c[0] - 1, r3: c3[c3.length - 1] / c3[0] - 1, amp: z ? amp / z : null, pret: c[c.length - 1], bara: T, n: b.length };
  }
  /* scorul 1–10 = 1 + câte praguri ale scării sunt ≤ |ER 14 z| (egal cu pragul urcă) */
  function scor(a, scara) { var s = scara === undefined ? SCARA : scara, n = 1; if (!s || !fin(a)) return null; for (var i = 0; i < s.length; i++) if (s[i] <= a) n++; return n; }
  /* „în trend” = ultimele 3 zile nu merg înapoi: semn(ER 14 z) × ER 3 z ≥ 0 (cele care revin sunt la Monede de bot, „Revenire”) */
  function inTrend(m) { return !!m && fin(m.er14) && fin(m.er3) && m.er14 !== 0 && (m.er14 > 0 ? 1 : -1) * m.er3 >= 0; }
  /* lista: „în trend”, scor ≥ 8, volum ≥ 1 M; după |ER 14 z| descrescător, apoi simbolul; primele 20, ambele părți la un loc */
  function lista(monede, scara, P) {
    P = P || PRAGURI; var bune = [], nM = 0, nL = 0;
    (Array.isArray(monede) ? monede : []).forEach(function (x) {
      var m = x && x.m; if (!m || m.lipsa) { nL++; return; } nM++;
      var sc = scor(Math.abs(m.er14), scara);
      if (!inTrend(m) || sc == null || sc < P.scorMin || !(Number(x.vol) >= P.volMin)) return;
      var sym = String(x.sym);
      bune.push({ sym: sym, s: sym.replace(/_USDT_PERP$/, ""), parte: m.er14 < 0 ? "short" : "long", scor: sc, er14: m.er14, er3: m.er3, r14: m.r14, r3: m.r3, amp: m.amp, vol: Number(x.vol), pret: m.pret, bara: m.bara });
    });
    bune.sort(function (a, b) { return Math.abs(b.er14) - Math.abs(a.er14) || (a.sym < b.sym ? -1 : a.sym > b.sym ? 1 : 0); });
    return { lista: bune.slice(0, P.nLista), nPuternice: bune.length, nMasurate: nM, nLipsa: nL };
  }

  /* ── tranzacția (studiul și urmărirea) ── */
  /* intrarea = închiderea barei tDec + plus·pas; ieșirea = bara tDec + (42 + plus)·pas, altfel cea mai apropiată de dinainte (≤ 6 bare, după intrare) */
  function iesireDin(bare, tDec, plus) {
    var P = PRAGURI, idx = {}, i, tIn = tDec + (plus || 0) * P.pasMs, tOut = tDec + (P.orizont + (plus || 0)) * P.pasMs;
    for (i = 0; i < (bare || []).length; i++) idx[bare[i].t] = bare[i];
    if (!idx[tIn]) return null;
    for (var k = 0; k <= 6; k++) { var t = tOut - k * P.pasMs; if (t <= tIn) break; if (idx[t]) return { c0: idx[tIn].c, c1: idx[t].c, t0: tIn + P.pasMs, t1: t + P.pasMs, inapoi: k }; }
    return null;
  }
  /* funding-ul ținut în (t0, t1]: fundingTime rotunjit la ora întreagă; „acoperit” = o rată ≤ t0 și una ≥ t1 − 8 h (hotărârea lui Claude, §6.8)
     și niciun gol: două rate la rând la peste PRAGURI.golFunding, cu a doua după t0 și prima cel târziu la t1 − 8 h (revizia din 02.12.2026,
     constatarea 12: un gol din mijlocul ferestrei ar lăsa suma fără o parte din plăți, fără nicio urmă). Ratele vin crescător (bursa); altfel se sortează. */
  function timpRata(z) { return Number(Array.isArray(z) ? z[0] : z && z.fundingTime); }
  function fundingFereastra(rate, t0, t1) {
    var R = Array.isArray(rate) ? rate : [], s = 0, ina = false, dupa = false, gol = false, prev = null, ordonat = true, lim = t1 - 8 * 3600000;
    for (var i = 0; i < R.length; i++) {
      var z = R[i], a = Array.isArray(z), ft = Number(a ? z[0] : z && z.fundingTime), r = Number(a ? z[1] : z && z.fundingRate); if (!fin(ft) || !fin(r)) continue;
      var t = Math.round(ft / 3600000) * 3600000;
      if (prev !== null && t < prev) { ordonat = false; break; }
      if (prev !== null && t > t0 && prev <= lim && t - prev > PRAGURI.golFunding) gol = true;
      if (t <= t0) ina = true; if (t >= lim) dupa = true; if (t > t0 && t <= t1) s += r; prev = t;
    }
    if (!ordonat) return fundingFereastra(R.filter(function (z) { return fin(timpRata(z)); }).sort(function (x, y) { return timpRata(x) - timpRata(y); }), t0, t1);
    return { suma: s, acoperit: ina && dupa && !gol };
  }

  /* ── statistica ── */
  /* beta incompletă regularizată (fracție continuă): tiparul scripts/lib/statistica-blocuri.mjs:6-27, COPIAT în ES5 cu aceleași constante */
  function lnGamma(x) {
    var g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    var y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); var s = 1.000000000190015; for (var j = 0; j < 6; j++) s += g[j] / ++y;
    return -t + Math.log(2.5066282746310005 * s / x);
  }
  function betaFr(a, b, x) {
    var MIC = 1e-300, c = 1, d = 1 - (a + b) * x / (a + 1); if (Math.abs(d) < MIC) d = MIC; d = 1 / d; var h = d;
    for (var m = 1; m <= 400; m++) {
      var m2 = 2 * m, aa = m * (b - m) * x / ((a + m2 - 1) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < MIC) d = MIC; c = 1 + aa / c; if (Math.abs(c) < MIC) c = MIC; d = 1 / d; h *= d * c;
      aa = -(a + m) * (a + b + m) * x / ((a + m2) * (a + m2 + 1));
      d = 1 + aa * d; if (Math.abs(d) < MIC) d = MIC; c = 1 + aa / c; if (Math.abs(c) < MIC) c = MIC; d = 1 / d; var del = d * c; h *= del;
      if (Math.abs(del - 1) < 3e-14) break;
    }
    return h;
  }
  function betaInc(a, b, x) {
    if (!(x > 0)) return 0; if (x >= 1) return 1;
    var bt = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betaFr(a, b, x) / a : 1 - bt * betaFr(b, a, 1 - x) / b;
  }
  /* cuantila t EXACTĂ (§6.4): bisecție pe coada de sus P(T > t) = ½·I(df/2, ½, df/(df+t²)), 100 de pași pe [0, 1000] */
  function cuantilaT(p, df) {
    if (!(p > 0 && p < 1) || !(df > 0)) return NaN;
    if (p < 0.5) return -cuantilaT(1 - p, df);
    var lo = 0, hi = 1000, coada = 1 - p;
    for (var k = 0; k < 100; k++) { var mij = (lo + hi) / 2; if (0.5 * betaInc(df / 2, 0.5, df / (df + mij * mij)) > coada) lo = mij; else hi = mij; }
    return (lo + hi) / 2;
  }
  /* raportul sumelor pe clustere (zile): Ê = ΣS/Σn; Var = Σ(S_k − Ê·n_k)² / ((K−1)·K·n̄²), n̄ = Σn/K (metoda delta, §6.5); IC = Ê ± t(p, K−1)·SE;
     zilele cu n = 0 nu intră în K; K < 2 ⇒ null; K < 5 ⇒ fără IC (§6.3) */
  function raport(cl, p) {
    p = p == null ? 0.9875 : p;
    var c = (Array.isArray(cl) ? cl : []).filter(function (x) { return x && x.n > 0 && fin(x.s); }), k = c.length, S = 0, N = 0, q = 0, i;
    if (k < 2) return null;
    for (i = 0; i < k; i++) { S += c[i].s; N += c[i].n; }
    var est = S / N, nb = N / k;
    for (i = 0; i < k; i++) q += Math.pow(c[i].s - est * c[i].n, 2);
    var se = Math.sqrt(q / ((k - 1) * k * nb * nb));
    if (k < 5) return { est: est, se: se, lo: null, hi: null, k: k, n: N };
    var t = cuantilaT(p, k - 1);
    return { est: est, se: se, lo: est - t * se, hi: est + t * se, k: k, n: N };
  }
  /* design §8: „merge” = IC(E) > 0 și IC(M) > 0 pe TEST + E > 0 pe EXPLORARE; „ajuta-dar-pierde” = IC(E) > 0, IC(M) nu e peste 0 + E > 0 pe EXPLORARE;
     „nu-ajuta” = IC(E) < 0 pe TEST + E < 0 pe EXPLORARE; altfel „n-am-aflat”. Fără IC pe M ⇒ „n-am-aflat”. pEmp (rezerva placebo, §6.7):
     E e „peste 0” / „sub 0” dacă pEmp ≤ 0,025, după semnul lui Ê */
  function verdict(Et, Mt, Ee, pEmp) {
    var emp = fin(pEmp), ePoz = !!Et && (emp ? pEmp <= 0.025 && Et.est > 0 : fin(Et.lo) && Et.lo > 0), eNeg = !!Et && (emp ? pEmp <= 0.025 && Et.est < 0 : fin(Et.hi) && Et.hi < 0);
    var ex = Ee && fin(Ee.est) ? Ee.est : null, mAre = !!Mt && fin(Mt.lo);
    if (ePoz && ex != null && ex > 0) return !mAre ? "n-am-aflat" : Mt.lo > 0 ? "merge" : "ajuta-dar-pierde";
    if (eNeg && ex != null && ex < 0) return "nu-ajuta";
    return "n-am-aflat";
  }
  function chi2(z, k) { var a = 2 / (9 * k); return k * Math.pow(1 - a + z * Math.sqrt(a), 3); }
  /* §6.6: mde = (t(0,9875, nT−1) + t(0,80, nT−1)) · se · √(K/nT); intervalul din χ² pe K − 1 (Wilson–Hilferty, ca alerte-registru.js:70) */
  function putere(se, k, nT, bani) {
    if (!(se > 0) || !(k >= 5) || !(nT >= 2)) return null;
    var mde = (cuantilaT(0.9875, nT - 1) + cuantilaT(0.80, nT - 1)) * se * Math.sqrt(k / nT), lo = mde * Math.sqrt((k - 1) / chi2(PRAGURI.z975, k - 1)), hi = mde * Math.sqrt((k - 1) / chi2(-PRAGURI.z975, k - 1));
    return { mde: mde, lo: lo, hi: hi, k: k, nT: nT, bani: bani, poate: hi <= bani ? "da" : lo > bani ? "nu" : "la-limita" };
  }

  /* ── textele paginii ── */
  /* rezerva fără TextRo (vm, tura) = aceeași formă ca TextRo.cate: punctul miilor, „−”, „de” de la 20 */
  function cate(n, sg, pl) {
    if (typeof TextRo !== "undefined" && TextRo.cate) return TextRo.cate(n, sg, pl);
    var k = Math.round(Number(n)); if (!isFinite(k)) return "— " + pl;
    var r = Math.abs(k) % 100, t = (k < 0 ? "−" : "") + String(Math.abs(k)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return k === 1 ? "1 " + sg : t + (r >= 20 || (r === 0 && Math.abs(k) >= 100) ? " de " : " ") + pl;
  }
  function mii(v) { var p = v.split(","); p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, "."); return p.join(","); }
  /* procent cu o zecimală, semnul în față („−” tipografic), fără semn când se rotunjește la 0 */
  function pct1(x) { if (!fin(x)) return "—"; var v = mii(Math.abs(x * 100).toFixed(1).replace(".", ",")); return (v === "0,0" ? "" : x > 0 ? "+" : "−") + v + "%"; }
  /* două zecimale (ER-ul), doar „−” la negative */
  function zec2(x) { if (!fin(x)) return "—"; var v = mii(Math.abs(x).toFixed(2).replace(".", ",")); return (v === "0,00" || !(x < 0) ? "" : "−") + v; }
  function ore(min) { return min < 120 ? cate(min, "minut", "minute") : cate(Math.floor(min / 60), "oră", "ore"); }
  /* lista e VECHE dacă n-a fost scrisă de 300 de minute: 4 ore de ritm + o oră de rezervă */
  function vechime(kv, acum) { var la = kv && kv.la; if (!fin(la)) return { min: null, veche: true }; var min = Math.max(0, Math.round(((acum || Date.now()) - la) / 60000)); return { min: min, veche: min > PRAGURI.vecheMin }; }
  function eticheta(p) { return p === "short" ? "Short ↓" : "Long ↑"; }
  function textScor(n) { return "scor " + n + "/10"; }
  /* funding-ul pe 7 zile pe partea ta: f7 brut (plus = long-urile plătesc) ⇒ plus = primești, minus = plătești */
  function fundParte(f7, p) { return fin(f7) ? (p === "long" ? -f7 : f7) : null; }
  /* scara e pe |ER 14 z|; pe Short ER-ul e negativ, deci intervalul se scrie cu semn, ca să stea lângă „ER −0,20” din aceeași fișă (revizia ramurii, pagina-5) */
  function intervalScor(sc, scara, parte) {
    var S = scara === undefined ? SCARA : scara, c = " (pragurile probei)";
    if (!S || !(sc >= 1 && sc <= 10)) return "";
    if (parte === "short") return sc === 1 ? "ER 14 z peste " + zec2(-S[0]) + c : sc === 10 ? "ER 14 z de la " + zec2(-S[8]) + " în jos" + c : "ER 14 z între " + zec2(-S[sc - 1]) + " și " + zec2(-S[sc - 2]) + c;
    return sc === 1 ? "ER 14 z sub " + zec2(S[0]) + c : sc === 10 ? "ER 14 z de la " + zec2(S[8]) + " în sus" + c : "ER 14 z între " + zec2(S[sc - 2]) + " și " + zec2(S[sc - 1]) + c;
  }
  function parteDin(p) { return p === "short" ? "short" : "long"; }
  /* eticheta grupului din verdictele PROBA (niciodată din KV): [text, litera pastilei] */
  function etichetaGrup(proba) {
    var P = proba === undefined ? PROBA : proba, vL = P && P.parti && P.parti.long && P.parti.long.verdict, vS = P && P.parti && P.parti.short && P.parti.short.verdict;
    if (!VM[vL] || !VM[vS]) return ["MĂSURĂTOARE", "n"];
    return vL === vS ? ["MĂSURĂTOARE · " + VM[vL], LIT[vL]] : ["MĂSURĂTOARE · LONG " + VM[vL] + " · SHORT " + VM[vS], LIT[vL] === LIT[vS] ? LIT[vL] : "v"];
  }
  /* cifra probei pentru scorul și partea rândului (jumătatea de test), cu piața din aceleași joi lângă ea; e DESCRIPTIVĂ: sunt 6 asemenea cifre,
     fiecare cu IC 95% fără corecție, deci una poate exclude 0 din întâmplare (revizia 2.11) - verdictul probei e textVerdict, rândul de sub ea în fișă */
  function textDovada(sc, parte, proba) {
    var P = proba === undefined ? PROBA : proba, pk = parteDin(parte), cine = "După scor " + sc + " pe " + (pk === "short" ? "Short" : "Long");
    if (!P || !P.celule) return "Proba pe istoric: în lucru (studiul se rulează înainte de livrare).";
    if (!(sc >= PRAGURI.scorMin)) return cine + ": lista nu ține scoruri sub " + PRAGURI.scorMin + ".";
    var c = P.celule[pk + ":" + sc];
    if (!c || !(c.n > 0)) return cine + ": niciun caz în jumătatea de test a probei.";
    return cine + " (jumătatea de test, " + P.test + "): " + Math.round(c.cont * 100) + " din 100 au continuat 7 zile după cost și funding · câștig mediu " + pct1(c.medie) + " pe tranzacție"
      + (fin(c.lo) ? " (IC 95%: " + pct1(c.lo) + " … " + pct1(c.hi) + ")" : "") + " · " + cate(c.n, "tranzacție", "tranzacții") + " în " + cate(c.k, "joi", "joi")
      + " · toate monedele, aceeași parte, aceleași joi: " + Math.round(c.piataCont * 100) + " din 100, " + pct1(c.piataMedie)
      + " · cifră descriptivă, nu verdict (6 cifre ca ea, fiecare la 95%: una poate ieși din întâmplare; verdictul e mai jos).";
  }
  function textVerdict(parte, proba) {
    var P = proba === undefined ? PROBA : proba, pk = parteDin(parte), x = P && P.parti && P.parti[pk], Nume = pk === "short" ? "Short" : "Long";
    if (!x) return "Verdictul probei: în lucru.";
    var V = (VT[x.verdict] || VT["n-am-aflat"]) + (x.motiv ? " - " + x.motiv : "");
    /* proba a rulat, dar raportul n-a ieșit (sub 2 joi pe partea aceea): verdictul, fără cifre - nu „în lucru” */
    if (!x.test || !x.test.E) return "Verdictul probei pe " + Nume + " (regulile scrise înainte de cifre): " + V + ".";
    var pu = x.test.putere, M = x.test.M;
    return "Verdictul probei pe " + Nume + " (regulile scrise înainte de cifre, " + cate(x.test.E.k, "joi", "joi") + " de test, IC 97,5%): " + V
      + " · față de piață " + pct1(x.test.E.est) + " pe tranzacție (" + pct1(x.test.E.lo) + " … " + pct1(x.test.E.hi) + ") · după cost și funding " + pct1(M && M.est) + " (" + pct1(M && M.lo) + " … " + pct1(M && M.hi) + ")"
      + (pu ? " · puterea: vedea de la ~" + pct1(pu.mde).replace(/^\+/, "") + (pu.poate === "da" ? ", deci prinde un efect de 0,13%" : pu.poate === "nu" ? ", peste efectul care ar conta (0,13%): un „n-am aflat” aici nu spune că lista nu merge" : ", la limită pentru un efect de 0,13%") : "")
      + (fin(x.pEmpiric) ? " · semnificația lui E din 1.000 de liste la întâmplare (placebo), p = " + x.pEmpiric.toFixed(3).replace(".", ",") : "") + ".";
  }
  /* urmărirea pe viu: rezumatul turei (scripts/lib/tura-trend-puternic.mjs), cu toate numărătorile - nimic nu dispare în tăcere */
  function textUrmarire(u, parte, proba) {
    var P = proba === undefined ? PROBA : proba, pk = parteDin(parte), Nume = pk === "short" ? "Short" : "Long";
    if (!u) return "Urmărirea pe viu începe cu prima listă de la 04:00 UTC de după livrare; fiecare zi se judecă la 7 zile.";
    var x = u[pk] || {}, v = x.verdict && typeof x.verdict === "object" ? x.verdict.v : x.verdict, pp = P && P.parti && P.parti[pk];
    /* numărătorile vin din KV, iar curataBilant lasă și șiruri scurte: doar numerele > 0 contează, rotunjite, altfel 0 („1” + 2 nu mai dă „12”, „abc” nu ajunge pe ecran; revizia Sarcinii 7, F16) */
    var N = {};
    ["inAsteptare", "sarite", "nejudecate", "delistate", "iesiriRezerva", "faraPret", "faraPretPiata", "lipsaNotare", "noiNotare", "coada", "faraFunding", "incomplete", "incompletePas"]
      .forEach(function (k) { var y = typeof u[k] === "number" || typeof u[k] === "string" ? Number(u[k]) : NaN; N[k] = isFinite(y) && y > 0 ? Math.round(y) : 0; });
    var t = "Urmărirea pe viu, " + Nume + " (lista de la 04:00 UTC, judecată la 7 zile, cost 0,13% + funding-ul Pionex; piața = media universului pe aceeași parte, pe preț, după 0,13%, fără funding): ";
    /* revizia ramurii (pagina-7): verdictul doar unul din cele patru (nu „toString” moștenit), abaterea doar true. Revizia reparațiilor (texte-4):
       puterea doar cu mde > 0 și „poate” din cele trei (ca sugPutere de pe aceeași pagină); pragul verdictului e al modulului, nu nVerdict din KV
       (rezumatul trimite oricum 26, iar un 5 din KV stricat ar fi scris „verdictul s-a dat la 5”) */
    var nV = PRAGURI.ferestre, pu = x.putere && fin(x.putere.mde) && x.putere.mde > 0 && (x.putere.poate === "da" || x.putere.poate === "nu" || x.putere.poate === "la-limita") ? x.putere : null;
    var vb = typeof v === "string" && Object.prototype.hasOwnProperty.call(VM, v) ? VM[v] : "";
    /* revizia ramurii (banii-1, pagina-2): M și „au continuat” sunt pe tranzacțiile cu funding complet ale ferestrelor PĂRȚII (nM); câte au ieșit se
       spune lângă M, pe partea ei; numărătorile de mai jos sunt ale întregii urmăriri, pe ambele părți, și stau în fraza lor. Tranzacțiile și nM
       doar întregi (revizia reparațiilor, texte-4: 8,4 − 8 nu mai ajunge pe ecran) */
    var T = x.tranzactii, nM = typeof T === "number" && T === Math.round(T) && T >= 0 && typeof x.nM === "number" && x.nM === Math.round(x.nM) && x.nM >= 0 && x.nM <= T ? x.nM : null, fM = nM == null ? 0 : T - nM;
    /* peste 26: ferestrele cresc și după verdict, iar „57 de ferestre din 26” nu se mai poate citi (revizia a doua, pe viu) */
    t += !(x.ferestre > 0) ? "nicio fereastră judecată încă" : cate(x.ferestre, "fereastră", "ferestre") + (x.ferestre > nV ? " (verdictul s-a dat la " + nV + ")" : " din " + nV) + " · " + cate(T, "tranzacție", "tranzacții")
      + " · lista pe preț " + pct1(x.P && x.P.est) + ", piața " + pct1(x.piata) + ", deci față de piață " + pct1(x.E && x.E.est) + " pe tranzacție · după cost și funding " + pct1(x.M && x.M.est)
      + (fM > 0 ? " pe " + cate(nM, "tranzacție", "tranzacții") + " (" + mii(String(fM)) + " fără funding complet, " + (fM === 1 ? "scoasă" : "scoase") + ")" : "")
      + (fin(x.cont) && x.cont >= 0 && x.cont <= 1 ? ", " + Math.round(x.cont * 100) + " din 100 au continuat" : "")
      + (pu ? " · puterea la " + cate(nV, "fereastră", "ferestre") + ": vede de la ~" + pct1(pu.mde).replace(/^\+/, "")
        + (pu.poate === "da" ? ", deci prinde un efect de 0,13%" : pu.poate === "nu" ? ", peste efectul care ar conta (0,13%)" : ", la limită pentru un efect de 0,13%") : "")
      + (vb ? " · verdict: " + vb + " (înghețat)" : "") + (x.abatere === true && pp && pp.test && pp.test.M ? " · ⚠ lista pe viu se abate de la probă (proba: " + pct1(pp.test.M.est) + ")" : "");
    /* revizia ramurii (banii-2): monedele pieței și ale universului se numără în fiecare zi judecată, deci „de N ori”, nu „N monede”; lipsa de la
       notare (pagina-3, potrivirea-2) e orice monedă fără cele 85 de bare întregi, și cea care are bara de 00:00, dar are un gol */
    /* revizia reparațiilor (texte-3): etichetele spun condiția pe care o verifică codul, nu o cauză presupusă - ziua în așteptare poate fi și trecută
       de 7 zile (așteaptă prețul sau rata de la t1), rezerva se ia și la 48 h, iar coada se cere pentru orice monedă din ticker fără bara +42 pe disc */
    var ff = N.faraFunding + N.incomplete + N.incompletePas, g = [], ori = function (n, ce) { return (n === 1 ? "o dată, " : "de " + cate(n, "oară", "ori") + " ") + ce; };
    if (N.inAsteptare) g.push(cate(N.inAsteptare, "zi încă în așteptare", "zile încă în așteptare") + " (cele 7 zile, apoi prețul de ieșire și funding-ul)");
    if (N.sarite) g.push(cate(N.sarite, "zi sărită", "zile sărite") + " (lista n-a fost notată până la 08:00 UTC)");
    if (N.nejudecate) g.push(cate(N.nejudecate, "zi nejudecată", "zile nejudecate"));
    if (N.delistate) g.push(cate(N.delistate, "ieșire", "ieșiri") + " din monede delistate (la ultima închidere de pe disc)");
    if (N.iesiriRezerva) g.push(cate(N.iesiriRezerva, "ieșire", "ieșiri") + " la o bară de dinainte de +42 (bara +42 lipsă pe disc)");
    if (N.faraPret) g.push(cate(N.faraPret, "tranzacție", "tranzacții") + " fără preț de ieșire (" + (N.faraPret === 1 ? "scoasă" : "scoase") + ")");
    if (N.faraPretPiata) g.push(ori(N.faraPretPiata, "o monedă a pieței fără preț de ieșire (în afara mediei pieței)"));
    if (N.lipsaNotare) g.push(ori(N.lipsaNotare, "o monedă a universului fără cele 85 de bare întregi pe disc la notare (fără fișier, rămasă în urmă sau cu o bară lipsă; în afara pieței)"));
    if (N.noiNotare) g.push(ori(N.noiNotare, "o monedă nouă în univers la notare (sub 85 de bare, adică sub 14 zile de istoric: în afara pieței și a listei, ca în studiu)"));
    if (N.coada) g.push(cate(N.coada, "cerere", "cereri") + " de bare pentru monedele fără bara de ieșire pe disc (de regulă ieșite din top)");
    if (ff) g.push(cate(ff, "tranzacție", "tranzacții") + " fără funding complet (" + (ff === 1 ? "scoasă" : "scoase") + " din câștigul după funding)"
      + (N.incompletePas ? ", din care " + mii(String(N.incompletePas)) + " pe monede cu funding la sub 4 h (Pionex păstrează doar ultimele 100 de rate)" : ""));
    return t + "." + (g.length ? " Pe toată urmărirea, ambele părți: " + g.join(" · ") + "." : "");
  }

  return { PRAGURI: PRAGURI, SCARA: SCARA, PROBA: PROBA, er: er, inchise: inchise, masoara: masoara, scor: scor, inTrend: inTrend, lista: lista, iesireDin: iesireDin, fundingFereastra: fundingFereastra,
    cuantilaT: cuantilaT, raport: raport, verdict: verdict, putere: putere, vechime: vechime, ore: ore, eticheta: eticheta, textScor: textScor, intervalScor: intervalScor, fundParte: fundParte,
    etichetaGrup: etichetaGrup, textDovada: textDovada, textVerdict: textVerdict, textUrmarire: textUrmarire, pct1: pct1, zec2: zec2, cate: cate };
})();
if (typeof globalThis !== "undefined") globalThis.TrendPuternic = TrendPuternic;
