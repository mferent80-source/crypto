// lib/semnale-aliniate.js — Semnale aliniate: monede cu 4h, 1h și 15m în același sens; 5m dă momentul, 1m e doar afișat.
// Regula (scrisă la 14.12.2026, ÎNAINTE de primele date; nu se reglează după rezultate): direcția unui interval = închiderea față de EMA 50
// și panta EMA pe 3 bare, pe bare ÎNCHISE. Modul pur: fără DOM, fără rețea. Lista e de urmărit; nu e dovedit că alinierea aduce câștig.
var SemnaleAliniate = (function () {
  "use strict";
  var MIN = 60000, PAS = { "4h": 240 * MIN, "1h": 60 * MIN, "15m": 15 * MIN, "5m": 5 * MIN, "1m": MIN };
  var TF = ["4h", "1h", "15m", "5m", "1m"], BAZA = ["4h", "1h", "15m"];
  /* aliniat = 4h, 1h și 15m în același sens; târziu = aliniat de peste 2 h, SAU prețul a mers deja ≥ 1 ATR(1h) de la aliniere, SAU e la ≥ 3 ATR(1h) de EMA 50 pe 1h */
  var P = { ema: 50, panta: 3, incalzire: 150, vechiMin: 120, fugitAtr: 1, intinsAtr: 3, atr: 14, spread: 0.0015, volMin: 1e6 };

  function inchise(bare, tf, acum) {
    var m = {}, o = [], k, pas = PAS[tf];
    (Array.isArray(bare) ? bare : []).forEach(function (b) {
      var x = { t: Number(b.time), h: Number(b.high), l: Number(b.low), c: Number(b.close) };
      if (isFinite(x.t) && isFinite(x.h) && isFinite(x.l) && isFinite(x.c) && x.c > 0 && x.t + pas <= acum) m[x.t] = x;
    });
    for (k in m) o.push(m[k]);
    return o.sort(function (a, b) { return a.t - b.t; });
  }
  function serie(bare, tf, acum) {
    var b = inchise(bare, tf, acum), pas = PAS[tf], i, p, e = 0, a = 2 / (P.ema + 1), ema = [], dir = [];
    if (b.length < P.incalzire + P.panta) return { lipsa: "bare puține" };
    if (b[b.length - 1].t !== Math.floor(acum / pas) * pas - pas) return { lipsa: "în urmă" };
    for (i = 1; i < b.length; i++) if (b[i].t - b[i - 1].t !== pas) return { lipsa: "bare lipsă" };
    for (i = 0; i < b.length; i++) {
      e = i ? e + a * (b[i].c - e) : b[i].c; ema.push(e);
      p = i >= P.incalzire ? ema[i] - ema[i - P.panta] : null;
      dir.push(p == null ? null : b[i].c > e && p > 0 ? 1 : b[i].c < e && p < 0 ? -1 : 0);
    }
    return { b: b, ema: ema, dir: dir, pas: pas };
  }
  /* direcția cunoscută la τ = a ultimei bare închise până la τ */
  function laMoment(s, tau) { var i = Math.floor((tau - s.b[0].t) / s.pas) - 1; return i < 0 ? null : s.dir[Math.min(i, s.dir.length - 1)]; }
  function directii(seturi, acum, tau) {
    var o = {};
    TF.forEach(function (tf) { var s = serie(seturi[tf], tf, acum); o[tf] = s.lipsa ? null : laMoment(s, tau == null ? acum : tau); });
    return o;
  }
  function atr(b) { var s = 0, i; for (i = b.length - P.atr; i < b.length; i++) s += Math.max(b[i].h, b[i - 1].c) - Math.min(b[i].l, b[i - 1].c); return s / P.atr; }
  /* de când ține fără pauză condiția, mergând înapoi pe închiderile seriei; plin = istoricul s-a terminat (ține de cel puțin atât) */
  function deCand(s, bun) {
    var i, j = null;
    for (i = s.b.length - 1; i >= 0; i--) { if (!bun(s.b[i].t + s.pas, i)) break; j = i; }
    return j == null ? null : { i: j, la: s.b[j].t + s.pas, pret: s.b[j].c, plin: j === 0 || s.dir[j - 1] == null };
  }
  function analizeaza(seturi, acum) {
    var S = {}, dir = {}, i, tf;
    for (i = 0; i < 4; i++) { tf = TF[i]; S[tf] = serie(seturi[tf], tf, acum); if (S[tf].lipsa) return { parte: null, lipsa: tf + ": " + S[tf].lipsa }; }
    S["1m"] = serie(seturi["1m"], "1m", acum);
    TF.forEach(function (t) { dir[t] = S[t].lipsa ? null : S[t].dir[S[t].dir.length - 1]; });
    var d = dir["4h"];
    if (!d || dir["1h"] !== d || dir["15m"] !== d) return { parte: null, dir: dir };
    var b5 = S["5m"].b, pret = b5[b5.length - 1].c, A = atr(S["1h"].b), e1 = S["1h"].ema[S["1h"].ema.length - 1], d5 = dir["5m"];
    var baza = function (tau) { return BAZA.every(function (t) { return laMoment(S[t], tau) === d; }); };
    var r = { parte: d > 0 ? "long" : "short", dir: dir, stare: null, motive: [], pret: pret };
    if (d5 === 0) return r;
    var z = deCand(S["5m"], function (tau, k) { return S["5m"].dir[k] === d5 && baza(tau); });
    if (!z) return { parte: null, lipsa: "5m: în urmă" };
    /* min5 = de când ține starea pe 5m (jurnalul notează doar intrările proaspete). Dacă 5m e de acord, vechimea și mersul se numără de la alinierea
       4h + 1h + 15m: o ezitare pe 5m nu face proaspătă o aliniere veche. La retragere rămân de la întoarcerea lui 5m. */
    r.min5 = Math.round((acum - z.la) / MIN);
    if (d5 === d) z = deCand(S["5m"], baza);
    r.min = Math.round((acum - z.la) / MIN); r.plin = z.plin;
    r.mers = d * (pret / z.pret - 1); r.mersAtr = d * (pret - z.pret) / A; r.intins = d * (pret - e1) / A;
    if (d5 !== d) { r.stare = "retragere"; return r; }
    if (r.min > P.vechiMin) r.motive.push("vechi");
    /* târziu ține cât ține alinierea: pragurile se judecă la fiecare bară de 5m de la aliniere, cu ATR-ul și media de atunci (altfel moneda sare înapoi la „proaspăt”) */
    var H = S["1h"], fugit = false, intins = false;
    for (i = z.i; i < b5.length; i++) {
      var j = Math.floor((b5[i].t + S["5m"].pas - H.b[0].t) / H.pas) - 1; if (j < P.atr) continue;
      var Aj = atr(H.b.slice(j - P.atr, j + 1));
      if (d * (b5[i].c - z.pret) / Aj >= P.fugitAtr) fugit = true;
      if (d * (b5[i].c - H.ema[j]) / Aj >= P.intinsAtr) intins = true;
    }
    if (fugit) r.motive.push("fugit");
    if (intins) r.motive.push("intins");
    r.stare = r.motive.length ? "tarziu" : "proaspat";
    return r;
  }
  function spread(bid, ask) { bid = Number(bid); ask = Number(ask); return bid > 0 && ask >= bid ? (ask - bid) / ((ask + bid) / 2) : null; }
  function spreadBun(bid, ask) { var s = spread(bid, ask); return s != null && s <= P.spread; }

  return { P: P, TF: TF, PAS: PAS, directii: directii, analizeaza: analizeaza, spread: spread, spreadBun: spreadBun };
})();
if (typeof globalThis !== "undefined") globalThis.SemnaleAliniate = SemnaleAliniate;
