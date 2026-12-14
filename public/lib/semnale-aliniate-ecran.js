// lib/semnale-aliniate-ecran.js — desenul paginii „Semnale aliniate” (regula e în lib/semnale-aliniate.js). html() e fără DOM și fără rețea; alnPorneste leagă pagina:
// lista vine de la colector (KV „aliniate”, la 5 minute) și se recitește la un minut cât pagina e pe ecran.
var SemnaleAliniateEcran = (function () {
  "use strict";
  var MOTIV = { vechi: "peste 2 ore", fugit: "prețul a fugit", intins: "departe de medie" };
  function curat(s) { return String(s == null ? "" : s).replace(/[^A-Za-z0-9]/g, "").slice(0, 20); }
  function zec(x, n) { return Number(x).toFixed(n).replace(".", ","); }
  function cate(n, unu, multe) { var u = n % 100; return n === 1 ? "o " + unu : n + (n > 0 && (u === 0 || u > 19) ? " de " : " ") + multe; }
  function pret(x) {
    if (!(x > 0)) return "—";
    var n = x >= 1000 ? 1 : x >= 1 ? 3 : Math.min(10, 3 - Math.floor(Math.log10(x))), p = x.toFixed(n).split(".");
    return p[0].replace(/\B(?=(\d{3})+$)/g, ".") + (p[1] ? "," + p[1] : "");
  }
  function timp(min, plin) { var h = Math.floor(min / 60), m = min % 60; return (plin ? "peste " : "") + (h ? h + " h" + (m ? " " + m + " min" : "") : m + " min"); }
  function mers(v) {
    var t = zec(Math.abs(v) * 100, 1);
    return t === "0,0" ? { c: "", t: "pe loc" } : v > 0 ? { c: "bine", t: t + "% în direcție" } : { c: "rau", t: t + "% contra" };
  }
  function celule(dir) {
    return '<span class="saTf">' + SemnaleAliniate.TF.map(function (tf) {
      var d = dir[tf], c = d > 0 ? "sus" : d < 0 ? "jos" : "stat", v = d > 0 ? "urcă" : d < 0 ? "coboară" : d === 0 ? "nehotărât" : "fără date";
      return '<span class="saC ' + c + (tf === "1m" ? " info" : "") + '" title="' + tf + ": " + v + (tf === "1m" ? " (informativ)" : "") + '"><i>' + tf + '</i><b aria-label="' + v + '">' + (d > 0 ? "▲" : d < 0 ? "▼" : "–") + "</b></span>";
    }).join("") + "</span>";
  }
  function rand(x) {
    var m = mers(x.mers), tr = x.stare === "tarziu", re = x.stare === "retragere";
    if (re) m = m.c === "rau" ? { c: "", t: "a dat înapoi " + zec(Math.abs(x.mers) * 100, 1) + "%" } : { c: "", t: "încă n-a dat înapoi" };
    return '<li class="saR"><span class="saM"><b>' + curat(x.s) + "</b><small>" + pret(x.pret) + (x.vol < SemnaleAliniate.P.volMin ? ' <em title="sub 1 milion USDT pe zi pe Pionex">rulaj mic</em>' : "") + "</small></span>" + celule(x.dir)
      + '<span class="saT"><b>' + (re ? "trage înapoi de " : "aliniat de ") + timp(x.min, x.plin) + '</b><small class="' + m.c + '">' + m.t + (tr ? '<span class="saMo"> · ' + x.motive.map(function (k) { return MOTIV[k]; }).join(", ") + "</span>" : "") + "</small></span></li>";
  }
  function grup(l, stare, titlu, sub, gol) {
    var r = l.filter(function (x) { return x.stare === stare; }).sort(function (a, b) { return a.min - b.min || (a.s < b.s ? -1 : 1); });
    var cap = "<b>" + titlu + '</b><span class="saN">' + r.length + "</span><small>" + sub + "</small>", ul = '<ul class="saL">' + r.map(rand).join("") + "</ul>";
    if (stare === "tarziu" && r.length) return '<details class="saG tarziu"><summary>' + cap + "</summary>" + ul + "</details>";
    return '<div class="saG ' + stare + '"><h5>' + cap + "</h5>" + (r.length ? ul : '<p class="saGol">' + gol + "</p>") + "</div>";
  }
  function coloana(lista, parte) {
    var l = lista.filter(function (x) { return x.parte === parte; }), L = parte === "long";
    return '<section class="saCol ' + parte + '"><h4><span>' + (L ? "LONG ▲" : "SHORT ▼") + "</span><small>" + (l.length ? cate(l.length, "monedă aliniată", "monede aliniate") : "nicio monedă aliniată") + "</small></h4>"
      + grup(l, "proaspat", "Proaspăt aliniat", "4h, 1h, 15m de cel mult 2 ore, 5m de acord", "Nicio monedă acum.")
      + grup(l, "retragere", "Retragere", L ? "trendul urcă, 5m coboară" : "trendul coboară, 5m urcă", "Nicio monedă acum.")
      + grup(l, "tarziu", "Târziu", "aliniat, dar mișcarea e deja făcută", "Nicio monedă.") + "</section>";
  }
  function piata(lista) {
    var b = lista.filter(function (x) { return x.s === "BTC"; })[0]; if (!b) return "";
    var la = lista.filter(function (x) { return x.parte === b.parte; }).length, P = b.parte.toUpperCase();
    return la >= 5 && la / lista.length >= 0.6 ? '<p class="saPiata"><b>' + la + " din " + lista.length + " sunt " + P + ", la fel ca BTC.</b> Mai multe poziții " + P + " deodată sunt în mare parte același pariu.</p>" : "";
  }
  function ora(t) { try { return new Intl.DateTimeFormat("ro-RO", { timeZone: "Europe/Bucharest", hour: "2-digit", minute: "2-digit" }).format(new Date(t)); } catch (e) { return "—"; } }
  function cap(sub) { return '<div class="sectionHead"><h3>Semnale aliniate</h3><span class="small">' + sub + '</span><button class="acBtn" type="button" id="alnTemaBtn" aria-pressed="false" data-action-click="tbTemaComuta()">Temă închisă</button></div>'; }
  function pct(v) { var t = zec(Math.abs(v) * 100, 1); return (t === "0,0" ? "" : v > 0 ? "+" : "−") + t + "%"; }
  /* jurnalul: până la verdict doar numărătoarea (câștigul arătat devreme ar împinge la hotărâri pe întâmplare) */
  function verdicte(j) { return ["proaspat", "retragere"].filter(function (k) { return j && j[k] && j[k].verdict; }).length; }
  function jurnal(j) {
    if (!j) return "";
    var T = { merge: "merge", "nu-ajuta": "nu ajută", "n-am-aflat": "n-a dat un răspuns" }, g = verdicte(j);
    return '<p class="saSub"><b>Dovada, ' + (g === 2 ? "încheiată" : g ? "pe jumătate" : "în lucru") + ".</b> " + [["proaspat", "Proaspăt aliniat"], ["retragere", "Retragere"]].map(function (k) {
      var q = j[k[0]] || { n: 0, zile: 0 }, v = q.verdict;
      return k[1] + (v ? " " + T[v.v] + ": " + pct(v.M) + " pe tranzacție la 4 ore, după comision (între " + pct(v.Mlo) + " și " + pct(v.Mhi) + "), " + pct(v.E) + " față de media pieței, din " + cate(v.n, "caz", "cazuri")
        : ": " + q.n + " din " + cate(j.minIntrari || 200, "caz", "cazuri") + ", ziua " + q.zile + " din " + j.zileVerdict);
    }).join(". ") + ". Funding-ul nu e scăzut." + (j.pierdute ? " " + (j.pierdute === 1 ? "Un caz n-a putut fi judecat" : cate(j.pierdute, "caz", "cazuri") + " n-au putut fi judecate") + "." : "")
      + (g === 2 ? "" : " Verdictul vine când se strâng și zilele, și cazurile; până atunci lista nu spune că ai un avantaj.") + "</p>";
  }
  function html(d, acum) {
    if (!d || !d.n || !Array.isArray(d.lista)) return cap("") + '<div class="card full saPag"><p class="saNota">Colectorul n-a trimis încă lista. Prima apare în cel mult 5 minute după pornirea lui.</p></div>';
    var n = d.n, min = Math.round(((acum || Date.now()) - d.la) / 60000), veche = !(min <= 15);
    return cap("lumânări închise la " + ora(d.la))
      + '<div class="card full saPag' + (veche ? " veche" : "") + '">' + (veche ? '<p class="saVeche"><b>Listă veche, de la ' + ora(d.la) + (min > 1440 ? ", de peste o zi" : "") + ".</b> Colectorul n-a mai trimis nimic; nu te lua după ea.</p>" : "")
      + '<p class="saNota">Listă de urmărit, nu semnal de intrare. ' + (verdicte(d.jurnal) ? "Ce a ieșit la probă scrie mai jos." : "Încă nu e dovedit că alinierea aduce câștig.") + '</p>' + piata(d.lista)
      + '<div class="saCols">' + coloana(d.lista, "long") + coloana(d.lista, "short") + "</div>"
      + '<p class="saSub">Măsurate: ' + cate(n.masurate, "monedă", "monede") + " din primele 100 ca rulaj pe Pionex. Scoase pentru spread peste 0,15% sau fără ordine în carte: " + n.spread + ". Nealiniate: " + n.nealiniate + ". Cu 5m nehotărât: " + n.nehotarate + ". Necitite: " + (n.lipsa + n.faraBinance + n.altPret)
      + ".</p>" + jurnal(d.jurnal) + "<details class=\"saCum\"><summary>Cum se calculează</summary><p>Un interval urcă atunci când prețul e peste media EMA 50 și media urcă; coboară când e invers. 4h, 1h și 15m trebuie să fie în același sens. 5m arată momentul. 1m e doar informativ. Târziu înseamnă una dintre: 4h, 1h și 15m sunt aliniate de peste 2 ore, prețul a mers deja cât o lumânare medie de 1h, sau e la peste 3 astfel de lumânări de medie; o monedă ajunsă aici rămâne până se rupe alinierea. Prețul, rulajul și spreadul sunt de pe Pionex, lumânările de pe Binance Futures. Lista se reface la 5 minute.</p></details></div>";
  }
  return { html: html, pret: pret, timp: timp, mers: mers, cate: cate };
})();
if (typeof globalThis !== "undefined") globalThis.SemnaleAliniateEcran = SemnaleAliniateEcran;

var alnStare = { d: null, la: 0, inLucru: false, eroare: "", ceas: null };
function alnVizibil() { var p = document.getElementById("aliniate"); return !!p && p.classList.contains("on") && !document.hidden; }
function alnDeseneaza() {
  var g = document.getElementById("alnPagina"); if (!g) return;
  var desc = [].slice.call(g.querySelectorAll("details")).map(function (x) { return x.open ? x.className + "|" + (x.closest(".saCol") ? x.closest(".saCol").className : "") : ""; }), f = document.activeElement, foc = f && g.contains(f) && f.id;
  g.innerHTML = (alnStare.eroare ? '<p class="saVeche">' + alnStare.eroare + "</p>" : "") + (alnStare.d || !alnStare.eroare ? SemnaleAliniateEcran.html(alnStare.d, Date.now()) : "");
  [].forEach.call(g.querySelectorAll("details"), function (x) { if (desc.indexOf(x.className + "|" + (x.closest(".saCol") ? x.closest(".saCol").className : "")) >= 0) x.open = true; });
  if (foc && document.getElementById(foc)) document.getElementById(foc).focus({ preventScroll: true });
  if (typeof tbTemaAplica === "function") tbTemaAplica();
}
async function alnPorneste(forta) {
  if (!alnStare.ceas) {
    alnStare.ceas = setInterval(function () { if (alnVizibil()) alnPorneste(false); }, 60000);
    document.addEventListener("visibilitychange", function () { if (alnVizibil()) alnPorneste(false); });
  }
  if (alnStare.inLucru || (!forta && alnStare.d && Date.now() - alnStare.la < 50000)) return;
  alnStare.inLucru = true;
  try { var r = await getJSON("/api/istoric-bot?action=aliniate"); alnStare.d = r && r.aliniate || null; alnStare.la = Date.now(); alnStare.eroare = ""; }
  catch (e) { alnStare.eroare = "Nu am putut citi lista acum. Reîncerc peste un minut."; }
  finally { alnStare.inLucru = false; alnDeseneaza(); }
}
