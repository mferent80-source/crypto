// v100.119 (el 06.10: „o pagină de sugestii unde pui tot: boți, EU, US, absolut toate”): pagina „Sugestii” - toate listele într-un loc,
// fiecare cu istoricul ei pe 2 ani și urmărirea înainte. Un filtru, nu o predicție: o listă cu istoric slab rămâne, cu istoricul la vedere.
// sugHtml e fără DOM (proba o rulează în vm); sugPorneste aduce datele. Nimic nu se mută: listele rămân și pe Tablou, T212 și Acasă.
var sugStare = { d: {}, la: 0, inLucru: false, panda: { desfacut: false, filtru: "toate" } };   // v100.150 (I-584): pânda - pliată, filtrul ales
function sugEsc(s) { return typeof escapeHtml === "function" ? escapeHtml(s) : String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function sugP1(x) { return x == null || !isFinite(x) ? "—" : (x >= 0 ? "+" : "−") + Math.abs(x * 100).toFixed(1).replace(".", ",") + "%"; }
function sugPc(x) { return x == null || !isFinite(x) ? "—" : Math.round(x * 100) + "%"; }
function sugCate(n, sg, pl) { return typeof TextRo !== "undefined" && TextRo.cate ? TextRo.cate(n, sg, pl) : n + " " + pl; }
// revizia (M2): lista intraday de altă zi își spune data (în weekend, înainte de 10:20)
function sugOra(t, acum) { var d = new Date(t), p = function (n) { return String(n).padStart(2, "0"); }; if (!isFinite(d.getTime())) return "—"; var a = new Date(acum || Date.now()), alta = d.toDateString() !== a.toDateString(); return (alta ? p(d.getDate()) + "." + p(d.getMonth() + 1) + " " : "") + p(d.getHours()) + ":" + p(d.getMinutes()); }
// v100.262 (el 28.10: „în Sugestii să apară și direcția la boți”): direcția monedei din clasament (GridCalcul.directie pe 4h + 1z, aceeași
// ca în Fișă) cu tăria ei, ca pastilă lângă nume pe cartelele de boți; fără direcție în rând (acțiuni, clasament vechi) nu apare nimic
var SUG_DIR = { long: "↑ long", short: "↓ short", neutru: "→ neutru" }, SUG_TARIE = { tare: "tare", mediu: "mediu", slab: "slab" };
function sugDir(x) {
  var d = x && SUG_DIR[x.dir] ? x.dir : null; if (!d) return null;
  return { c: d, t: SUG_DIR[d] + (SUG_TARIE[x.tarie] ? " · " + SUG_TARIE[x.tarie] : "") };
}
function sugDirHtml(dir) {
  return dir ? '<span class="sugDir ' + dir.c + '" title="direcția trendului monedei pe 4h și 1z, ca în Fișă (long / short / neutru) și tăria lui (tare / mediu / slab); gridul se înclină după ea">' + sugEsc(dir.t) + '</span> ' : '';
}
// v100.150 (I-584): pânda - lățimea pieței pe 150 perp-uri (din KV, colectorul la 15 min) ca PRIMUL bloc al paginii: pliat la agregat,
// „arată cele 150” desface tabelul cu filtre. Fapte, nu semnal: permisiunea și fișa de intrare ale lui PAZNIC nu sunt aici (p = 0,23).
// boti = boții lui activi din /api/bot-orders, { s: "ADA", dir: "long" } (I-586: primii în tabel, CU / CONTRA direcției monedei)
function sugZec(x) { return x == null || !isFinite(x) ? "—" : (x < 0 ? "−" : "") + Math.abs(x).toFixed(1).replace(".", ","); }
function sugPandaNr(x) { return x == null || !isFinite(x) ? "—" : String(Math.round(x)); }   /* nu sugPc: aceea e pentru procente (× 100) */
// prețul își păstrează cifrele semnificative (poza 11.10: „US 0,0”, „ADA 0,2” nu spuneau nimic): ≥ 100 o zecimală, ≥ 1 două, sub 1 patru cifre semnificative
function sugPandaPret(x) { if (x == null || !isFinite(x)) return "—"; var z = x >= 100 ? 1 : x >= 1 ? 2 : Math.max(4, 3 - Math.floor(Math.log10(Math.abs(x) || 1))); return x.toFixed(z).replace(/(\.\d*?[1-9])0+$|\.0+$/, "$1").replace(".", ","); }
function sugPandaHtml(l, boti, acum) {
  var t = typeof Latime !== "undefined" ? Latime.textCitire(l, null, acum) : null, a = l && l.acum;
  var min = a ? Math.max(0, Math.round((acum - a.la) / 60000)) : null;
  var cap = '<div class="tbBlocCap sugPandaCap"><h4>Lățimea pieței · 150 perp-uri Binance</h4><span class="tbSub">' + (a ? (t.vechi ? "veche, de " + sugCate(min, "minut", "minute") : "acum " + min + " min") + " · din colector, la 15 min" : "") + '</span></div>';
  if (!a || !t) return '<div class="tbBloc sugPanda">' + cap + '<p class="tbSub">' + sugEsc(t ? t.text : "aștept lățimea pieței (vine o dată la 15 minute)") + '</p></div>';
  if (a.eroare) return '<div class="tbBloc sugPanda">' + cap + '<p class="tbCitScurt">' + sugEsc(t.text) + '</p></div>';   /* revizia (2): eroarea colectorului, nu „arată cele 0” */
  var L = a.lat, nMas = a.n - (a.lipsa || 0), regim = Latime.regimText[a.regim && a.regim.cod] || "necunoscută", deCand = Latime.regimDeCand(l.istoric, acum).text, larg = a.regim && (a.regim.cod === "LARG-SUS" || a.regim.cod === "LARG-JOS");
  var h = '<div class="tbBloc sugPanda">' + cap
    + '<p class="tbCitScurt">Piața e <b>' + sugEsc(regim) + '</b>' + (deCand ? " " + sugEsc(deCand) : "") + ': ' + sugCate(L.sus, "monedă", "monede") + ' sus, ' + L.jos + ' jos. Conturile mari sunt long pe ' + L.mariLong + ' din ' + nMas + '.' + (larg ? ' Riscul e corelat, nu diversificat.' : '') + (a.incomplet ? ' Măsurat pe ' + nMas + ' din ' + a.n + '.' : '') + '</p>'
    + '<p class="tbSub">' + L.fundExtrem + ' în funding extrem · ' + L.oiExtrem + ' în OI extrem · ' + L.volExtrem + ' cu volatilitate extremă · ' + L.bugetEpuizat + ' cu bugetul zilei epuizat</p>'
    + '<p class="tbSub sugPandaCinste">Fapte, nu semnal: filtrul de permisiune și fișa de intrare ale lui PAZNIC n-au selectat nimic (p = 0,23; 78 trade-uri pe hârtie) și nu sunt aici.</p>';
  var lb = Array.isArray(boti) ? boti : [], simb = lb.map(function (b) { return b.s; }), m = a.monede || [], f = sugStare.panda.filtru, cate = function (k) { return Latime.filtreaza(m, k, simb).length; };
  var bc = Latime.botiContra ? Latime.botiContra(l, lb) : [];   /* v100.185 (el: „ok fă idei”): boții contra direcției monedei, la vedere și cu pânda pliată */
  if (bc.length) h += '<p class="tbCitScurt sugPandaContra">⚠ Contra direcției monedei: ' + bc.map(function (x) { return '<b>' + sugEsc(x.s) + '</b> (botul ' + sugEsc(x.dirBot) + ', ' + sugEsc(x.text) + ')'; }).join("; ") + '. Direcția de aici e cea pe 84 de zile (ca în PAZNIC); pe rândul monedei, mai jos, e și trendul pe 4h+1z.</p>';
  if (!sugStare.panda.desfacut) { var nb = cate("boti");   /* v100.184 (el: „fă idei”): boții tăi la un clic, fără să cauți filtrul în tabelul desfăcut */
    return h + '<div class="sugPandaFiltre"><button type="button" class="t212BtnLinie" data-action-click="sugPandaDesfa()">arată cele ' + a.n + ' ›</button>' + (nb ? '<button type="button" class="t212BtnLinie" data-action-click="sugPanda(\'boti\')">monedele boților mei (' + nb + ') ›</button>' : '') + '</div></div>'; }
  var dirBot = function (s) { var b = lb.filter(function (x) { return x.s === s; })[0]; return b ? b.dir : null; };
  var filtre = [["toate", "toate"], ["boti", "monedele boților mei"], ["contra", "contra mulțimii"], ["extreme", "extreme"], ["sus", "SUS"], ["jos", "JOS"]];
  h += '<div class="sugPandaFiltre">' + filtre.map(function (x) { return '<button type="button" class="t212BtnLinie' + (f === x[0] ? ' ales' : '') + '" data-action-click="sugPanda(\'' + x[0] + '\')">' + sugEsc(x[1]) + ' (' + cate(x[0]) + ')</button>'; }).join("") + '</div>';
  var P = Latime.PRAGURI, prag = function (v, p, jos) { return v != null && (jos ? v <= p : v >= p) ? ' prag' : ''; };
  h += '<div class="rlTab"><table class="t212Tab sugPandaTab"><thead><tr><th>Monedă</th><th>Direcția pe 84 z</th><th>Vol pctl</th><th>Ext pctl</th><th>Buget zi</th><th>Funding</th><th>OI</th><th>Mari % long</th><th>Mici % long</th><th>Agresiune</th><th>Botul meu</th></tr></thead><tbody>'
    + Latime.filtreaza(m, f, simb).map(function (x) {
      var s = String(x.sym).replace(/USDT$/, ""), db = dirBot(s);
      var cu = !db ? null : db === "neutru" ? "neutru" : x.dir === "neclara" ? "—" : Latime.esteBotContra(db, x.dir === "SUS" ? "LARG-SUS" : "LARG-JOS") ? "CONTRA" : "CU";   /* moneda SUS + bot short = CONTRA; moneda JOS + bot long = CONTRA */
      var bz = typeof Busola !== "undefined" && Busola.adresaBusola ? Busola.adresaBusola({ simbol: s, tf: "4h" }) : null;   /* v100.183 (el: „poți face ideile”): 🧭 pe fiecare monedă, Busola pe 4h ca direcția din tabel */
      return '<tr class="sugPandaRand' + (db ? ' bot' : '') + '"><td><b>' + sugEsc(s) + '</b> <span class="tbSub">' + sugEsc(sugPandaPret(x.pret)) + '</span>' + (bz ? '<a class="sugBusola" href="' + sugEsc(bz) + '" target="_blank" rel="noopener" aria-label="deschide ' + sugEsc(s) + ' în Busola" title="deschide în Busola">🧭</a>' : '') + '</td>'
        + '<td class="' + (x.dir === "SUS" ? "good" : x.dir === "JOS" ? "bad" : "neutral") + '">' + sugEsc(x.dir === "neclara" ? "neclară" : x.dir) + (x.dir !== "neclara" && x.zileDir != null ? ' <span class="tbSub">de ' + sugCate(x.zileDir, "zi", "zile") + '</span>' : '') + '</td>'
        + '<td class="sugPandaCel' + prag(x.volPctl, P.volPctl) + '">' + sugPandaNr(x.volPctl) + '</td><td class="sugPandaCel' + prag(x.extPctl, P.extPctl) + '">' + sugPandaNr(x.extPctl) + '</td><td class="sugPandaCel' + prag(x.adrUsed, P.adrConsumat) + '">' + (x.adrUsed == null ? "—" : sugZec(x.adrUsed) + "%") + '</td>'
        + '<td class="sugPandaCel' + (prag(x.fundPctl, P.fundPctlSus) || prag(x.fundPctl, P.fundPctlJos, true)) + '">' + sugPandaNr(x.fundPctl) + '</td><td class="sugPandaCel' + prag(x.oiPctl, P.oiPctl) + '">' + sugPandaNr(x.oiPctl) + (x.oiChg != null ? ' <span class="tbSub">' + sugZec(x.oiChg) + '%</span>' : '') + '</td>'
        + '<td>' + sugPandaNr(x.lMari) + '</td><td>' + sugPandaNr(x.lMici) + '</td><td>' + sugPandaNr(x.deltaPctl) + '</td><td class="' + (cu === "CONTRA" ? "bad" : cu === "CU" ? "good" : "tbSub") + '">' + (cu || "—") + '</td></tr>';
    }).join("") + '</tbody></table></div><p class="tbSub">Percentilele sunt față de ultimele 564 de bare de 4h ale fiecărei monede; direcția = randamentul pe 84 de zile (ca în PAZNIC); conturile = Binance (poziții mari / conturi global); agresiunea = cine a fost agresorul (taker). O celulă colorată e un prag atins, nu un sfat.</p></div>';
  return h;
}
function sugPandaDesfa() { sugStare.panda.desfacut = true; sugDeseneaza(); }
// revizia (4): „pânda ›” din Tablou - pagina se ÎNCARCĂ (navTo cu load), blocul vine desfăcut, filtrul pe toate
function sugDeschidePanda() { sugStare.panda.desfacut = true; sugStare.panda.filtru = "toate"; navTo("sugestii", true); }
function sugPanda(f) { sugStare.panda.filtru = f; sugStare.panda.desfacut = true; sugDeseneaza(); }
function sugBani(v) { var n = Number(v); return isFinite(n) && n > 0 ? n.toFixed(n >= 10 ? 1 : 2).replace(".", ",") : ""; }   // poza 06.10: virgula, nu punctul; v100.183 (regula lui, 03.10): o zecimală de la 10 în sus (±0,05 = sub 0,5%), sub 10 două (stopul s-ar muta cu peste 0,5%); întregi pe pagina Trading 212
function sugSim(x) { return x.simbol || String(x.ticker || x.simbolTicker || "").split("_")[0]; }
// v100.292 (el, 01.11: „analizează foarte bine pagina de sugestii, refă-o la fel ca pe Trade 212 și verifică foarte sever condițiile care
// sugerează poziții: cât mai reale, cât mai corecte”): auditul (numărat pe ZILE, față de piața din aceleași zile, după cost) n-a găsit
// avantaj dovedit la nicio listă; el a hotărât („da scoate”) să dispară de aici listele fără avantaj: Pe revenire (monede), Pentru short,
// Idei de cumpărare, Început de urcare, Revers timpuriu, Gap / Pre-market. Rămân: Pe ce aș porni un bot, Pe revenire (acțiuni US / EU),
// Cele mai tari pe sectoare, Trend 12 luni - ca o singură LISTĂ cu FIȘA rândului ales alături (ca pe Trading 212): de ce e în listă, regula,
// cum a mers (dovada + urmărirea înainte, ÎNTREGI, nu tăiate), avertismentele („Înainte să intri”), graficul, ce faci. Verdictul fiecărei liste
// stă lângă titlu; cifrele auditului din 01.11 sunt scrise cu data lor. sugRanduri / sugGrupuri / sugFisa sunt fără DOM (proba le rulează în vm).
// v100.308 (07.11, el: „ok fă așa dar fă și sugestie de coinuri”, după proba pre-înregistrată din 07.11 - A / B / C = n-am aflat): grupul „cad”,
// căderile de ieri pe monedele Pionex, cu fapte și urmărirea înainte; ÎN PROBĂ - fără Poartă, fără sumă (colectorul: scripts/lib/tura-caderi.mjs)
var SUG_GRUPURI = [["porn", "🤖 Boți · 💡 Pe ce aș porni un bot"], ["mbot", "🎯 Monede de bot · direcție, revenire, range (agitate, cu volum real)"], ["trp", "🧭 Monede Pionex · trend puternic acum (scor 1–10)"],["cad", "📉 Monede Pionex · după o cădere mare (în probă)"], ["dir", "🎯 Monede Pionex · direcția pe 7 zile (în probă)"], ["osc", "🔁 Monede Pionex · Oscilo, canal de ±5–10% (în probă)"],["revUS", "📈 Acțiuni US · 🔁 Pe revenire"], ["revEU", "📈 Acțiuni EU (DAX, CAC, AEX + ale tale) · 🔁 Pe revenire"], ["sect", "🏆 Cele mai tari pe sectoare (acțiuni mari din SUA)"], ["trend", "📈 Trend 12 luni (în probă)"]];   /* titlurile vechilor secțiuni rămân în titlul grupului */
var SUG_VERDICT = { porn: ["N-AM AFLAT", "v"], mbot: ["FILTRU · ÎN URMĂRIRE", "p"], trp: ["MĂSURĂTOARE", "n"],cad: ["ÎN PROBĂ", "p"], dir: ["ÎN PROBĂ", "p"], osc: ["ÎN PROBĂ", "p"], revUS: ["N-AM AFLAT", "v"], revEU: ["N-AM AFLAT", "v"], sect: ["N-AM AFLAT", "v"], trend: ["ÎN PROBĂ", "p"] };
// v100.312 (el, 07.11: „pune tot ce am făcut azi pe o pagină separată” ⇒ pagina „Probe”, lib/probe-ecran.js): listele ÎN PROBĂ pe monede
// (căderi, direcție) au plecat din Sugestii pe pagina lor, cu ACELAȘI motor (listă + fișă + grafic). O singură stare, două vederi: vederea
// dă rădăcina și grupurile. Trend 12 luni rămâne în Sugestii (acolo e lista de acțiuni); pe Probe apare în „Unde e fiecare probă”.
var SUG_VEDERI = { sugestii: { el: "sugPagina", grupuri: ["porn", "mbot", "trp", "revUS", "revEU", "sect", "trend"] }, probe: { el: "prPagina", grupuri: ["cad", "dir", "osc"] } };
sugStare.vedere = sugStare.vedere || "sugestii";
function sugVedere(v) { return Object.prototype.hasOwnProperty.call(SUG_VEDERI, v) ? v : "sugestii"; }
function sugInVedere(grup, v) { return SUG_VEDERI[sugVedere(v)].grupuri.indexOf(grup) >= 0; }
// revizia: rândul ales și intervalul graficului rămân ale fiecărei pagini (un clic pe Probe nu mai mută alegerea din Sugestii)
function sugSchimbaVedere(v) {
  v = sugVedere(v); var vechi = sugVedere(sugStare.vedere); if (vechi === v) return;
  sugStare.alesV = sugStare.alesV || {}; sugStare.alesV[vechi] = { ales: sugStare.ales, tf: sugStare.tf };
  var n = sugStare.alesV[v] || {}; sugStare.ales = n.ales; sugStare.tf = n.tf; sugStare.vedere = v;
}
// v100.308: fraza urmăririi înainte a căderilor (din KV `sugestii:caderi`, urmarire.grupuri) - cifrele, fără verdict până la privirile fixate
function sugCadZi(z) { var m = String(z || "").match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + "." + m[2] + "." + m[1] : "—"; }   // ca în restul textelor lui: 06.11.2026
function sugCadUrm(c) {
  var u = c && c.urmarire, g = u && u.grupuri, E = g && g.E, P = u && u.P, v = u && u.verdict;
  if (!u) return "Urmărirea înainte pornește de la ziua UTC 07.11.2026 (regulile scrise înainte, în jurnalul probei); prima privire cu verdict: 01.03.2027.";
  var t = "Urmărit înainte de la " + sugCadZi(c.start || "2026-11-07") + ": " + sugCate(u.evenimente || 0, "cădere", "căderi") + " în " + sugCate(u.zile || 0, "zi", "zile") + " judecate"
    + (E && E.n ? "; la 7 zile, față de piața din aceleași zile, după cost și funding: media " + sugP1(E.stat) + " pe blocuri de 14 zile, mediana " + sugP1(E.mediana) + ", " + sugPc(E.pePlus) + " pe plus" : "")
    + (u.zileIncomplete ? " (" + sugCate(u.zileIncomplete, "zi incompletă", "zile incomplete") + ", scoase)" : "") + ".";
  // revizia 07.11: privirea e judecată O DATĂ, pe căderile închise până la ea, și ținută; cifrele de mai sus merg mai departe, verdictul nu
  t += v ? " Privirea din " + sugCadZi(v.la) + " (căderile până la " + sugCadZi(v.pana && v.pana.BC) + "): A " + v.A + ", B " + v.B + ", C " + v.C + "." : " Verdict abia la privirile fixate (01.03.2027, 08.11.2027); până atunci doar cifrele. Prima privire are prea puține blocuri de 14 zile ca să poată confirma ceva: verdictul adevărat e la 08.11.2027.";
  if (E && E.n >= 30 && E.stat != null && E.stat < -0.03) t += " ⚠ Datele noi arată mai rău decât istoricul (−0,1%): media sub −3%.";
  if (P) t += " Proba P (după o spălare largă cumperi piața): " + sugCate(P.episoade || 0, "episod", "episoade") + " pe date noi" + (P.episoade ? ", media " + sugP1(P.medie) : "") + (P.verdict ? " — judecată pe primele " + sugCate(P.judecate || 0, "episod", "episoade") + ": " + P.verdict : " (verdict o dată, la al 8-lea episod)") + "; pe istoric: n-am aflat (46 de episoade, +0,4%).";
  return t;
}
// v100.308 (revizia 07.11): lista nu se mai ia drept „de azi” când colectorul n-a mai trimis (peste 30 de ore)
function sugCadVeche(c, acum) { return !!(c && c.la > 0 && (acum || Date.now()) - c.la > 30 * 3600000); }
function sugCadEtichete(x) { return [x.A === true ? "A spălare" : "", x.B === "piata" ? "B cu piața" : x.B === "singura" ? "B singură" : "", x.C ? "C top 20" : ""].filter(Boolean).join(" · "); }
var SUG_TF = { moneda: [["4h", "4H", "4 ore"], ["1z", "1D", "1 zi"]], actiune: [["1h", "1h", "1 oră"], ["1z", "1d", "1 zi"]] };
// v100.311 (el: „nu vrei să-mi dai o direcție reală a unui coin” ⇒ proba din 07.11): „🎯 Direcția pe 7 zile (în probă)” - din KV `sugestii:directie`
// (scripts/lib/tura-directie.mjs). Istoricul (124 de săptămâni OOS): nici M1, nici M2 n-au prezis mai bine decât întâmplarea ⇒ fapte + urmărire, nu semnal.
function sugDirVeche(c, acum) { return !!(c && c.la > 0 && (acum || Date.now()) - c.la > 30 * 3600000); }
function sugDirSag(s) { return s > 0 ? "▲" : s < 0 ? "▼" : "·"; }
function sugDirCalib(P, I) { var c = I && I.M2 && I.M2.calibrare, b = null; if (!c || P == null || !isFinite(P)) return null; for (var i = 0; i < c.length; i++) if (!b || Math.abs(c[i][0] - P) < Math.abs(b[0] - P)) b = c[i]; return b; }
function sugDirUrm(c) {
  var u = c && c.urmarire, st = sugCadZi(c && c.start);
  var fin = " Privirile fixate: 08.05.2027 (doar cifrele) și 08.11.2027; istoricul n-a dovedit nimic, deci rămâne urmărire, nu verdict.";
  if (!u || !u.perechi) return "Urmărit înainte de la " + st + ": nicio zi judecată încă (prima, la 7 zile după start)." + fin;
  var B = u.brier || {}, pr = function (k) { return B[k] != null && B.clim != null ? "; probabilitățile " + k + " " + (B[k] < B.clim ? "mai bune" : "mai proaste") + " decât rata de bază" : ""; };
  var m = function (k) { var x = u[k] || {}, a = x.abs || {}, r = x.rel || {}; return k + " a nimerit direcția în " + sugPc(a.nimerire) + " (față de piață în " + sugPc(r.nimerire) + "), media " + sugP1(a.medie) + " pe 7 zile după cost (față de piață " + sugP1(r.medie) + ")" + pr(k); };
  var putine = u.M1 && u.M1.abs && u.M1.abs.sapt < 8 ? " Sub 8 săptămâni judecate: monedele merg împreună, deci cifrele de mai sus sunt practic o singură observație - nu trage concluzii." : "";   // revizia 07.11
  return "Urmărit înainte de la " + st + ": " + sugCate(u.perechi, "pereche judecată", "perechi judecate") + " în " + sugCate(u.zile, "zi", "zile") + "; " + m("M1") + "; " + m("M2") + "." + putine + fin;
}
// v100.353 (el, 17.11: „o listă de boți care stau într-un canal de ±5–10% și oscilează acolo”, „pe fiecare parte”, „14 zile”, apoi „continuă”):
// „🔁 Oscilo (în probă)” - din KV `sugestii:oscilo` (scripts/lib/tura-oscilo.mjs). Proba pe istoric: canalul ține mai des, gridul pe canal NU câștigă
// ⇒ fapte + urmărire, fără „Aș porni” până la verdictul scris înainte.
var OSC_IST = "Pe istoric (proba din 17.11, fixată înainte de cifre: 77 de monede, verificarea pe 31.07–29.10.2026): canalul a ținut 7 zile la Oscilo în 23,4% din cazuri, la celelalte monede în 13,9% (t 3,1: persistența e reală). Un grid neutru pe canal (20 de linii, levier 2, stopul la 1,5× lățimea, dincolo de canal) a pierdut −2,7% în 7 zile, pe celelalte −1,2% (t −0,6). În 3 din 4 cazuri canalul se sparge în 7 zile și stopul mănâncă ce au adus grilele.";
var OSC_REG = "Regulile fixate pe 17.11, înainte de date: primele 100 de monede PERP Pionex după volum, bare de 1 h, ultimele 14 zile UTC întregi. Centrul = mediana închiderilor; lățimea = cea mai mare abatere a unei închideri de la centru. Intră dacă lățimea e între 5% și 10% pe fiecare parte, mișcarea netă pe 14 zile e cel mult jumătate din lățime (nu o pantă) și prețul a trecut prin centru de cel puțin 6 ori. Judecata la 7 zile: canalul a ținut (toate închiderile în canal)? și gridul în trei variante: G1 ca în probă, G2 închis după 3 zile, G3 cu stopul la 1,2× lățimea. Privirile: la 28 și la 42 de zile judecate. „Aș porni” doar dacă la 42 canalul ține mai des decât la restul (t > 2) și o variantă de grid câștigă pe Oscilo și bate restul (t > 2,5).";
var OSC_VAR = { G1: "G1 (ca în probă)", G2: "G2 (închis la 3 zile)", G3: "G3 (stop la 1,2×)" };
function oscVeche(o, acum) { return !!(o && o.la > 0 && (acum || Date.now()) - o.la > 30 * 3600000); }
function oscPp(x) { return x == null || !isFinite(x) ? "—" : (x >= 0 ? "+" : "−") + Math.abs(x * 100).toFixed(1).replace(".", ",") + " pp"; }
function oscG(v) { return v == null || !isFinite(v) ? "—" : sugP1(v / 100); }   // gridul vine în % pe capital
function oscUrm(o) {
  var u = o && o.urmarire, st = sugCadZi(o && o.start);
  var fin = " Privirile: la 28 de zile judecate (doar cifrele) și la 42 (verdictul, după regula scrisă înainte).";
  if (!u || !u.zile) return "Urmărit înainte de la " + st + ": nicio zi judecată încă (fiecare zi se judecă la 7 zile după ea)" + (u && u.nejudecate ? "; " + sugCate(u.nejudecate, "zi notată așteaptă", "zile notate așteaptă") + " judecata" : "") + "." + fin;
  var p = u.principal || {}, G = u.G || {};
  var g = Object.keys(OSC_VAR).map(function (k) { var x = G[k] || {}; return OSC_VAR[k] + " Oscilo " + oscG(x.O) + ", restul " + oscG(x.R); }).join(" · ");
  var pr = u.privire === 2 ? " Verdictul la 42 de zile: " + (u.verdict || "—") + "." : u.privire === 1 ? " Prima privire (28 de zile): doar cifrele, fără verdict." : "";
  return "Urmărit înainte de la " + st + ": " + sugCate(u.zile, "zi judecată", "zile judecate") + (u.privire === 2 ? " (cifrele de mai jos: primele " + (u.zileVerdict || 42) + ", ale verdictului, înghețate)" : "") + " (" + sugCate(p.nO || 0, "intrare Oscilo", "intrări Oscilo") + "). Canalul a ținut 7 zile la Oscilo în " + sugPc(p.O) + ", la restul în " + sugPc(p.R) + " (pe zile " + oscPp(p.dif) + (p.t != null ? ", t " + sugZec(p.t) + " pe " + sugCate(p.blocuri || 0, "bloc", "blocuri") + " de 7 zile" : "") + "). Gridul în 7 zile, pe capital: " + g + "." + (u.zile < 28 ? " Sub 28 de zile judecate, monedele merg împreună: cifrele sunt puține observații - nu trage concluzii." : "") + pr + fin;
}
function sugPctZ(x, z) { return x == null || !isFinite(x) ? "—" : (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x * 100).toFixed(z == null ? 1 : z).replace(".", ",") + "%"; }
function sugPr(v, z) { return v == null || !isFinite(v) ? "—" : Math.abs(v * 100).toFixed(z == null ? 1 : z).replace(".", ",") + "%"; }   // mărimi (intervalul, câștigul pe grilă): fără semn, ca pe Tablou
// v100.293 (02.11, el: „gata?” ⇒ în poza de pe 8788 fișa HYPE arăta „Mișcarea pe 24 h +29,1%”): regim.r4h / r24h sunt RAPOARTE față de
// mișcarea obișnuită a monedei (percentila 75 a mișcărilor ei, GridCalcul.regimPeBare), nu procente - ca pe Acasă: „0,3×”
function sugOri(v) { return v == null || !isFinite(v) ? "—" : Number(v).toFixed(1).replace(".", ",") + "×"; }
// celula „Mișcarea pe 24 h”: mișcarea reală pe 24 h (s24h, cu semn; colectorul o trimite de la v101.160) și raportul față de obișnuit;
// cu clasamentul vechi din KV (fără s24h), doar raportul, cu unitatea lui; v100.294: cifra și unitatea legate cu spațiu fără rupere (la 1920 / 2560 „h” rămânea singur pe rând)
function sugMis(rg) { rg = rg || {}; var s = rg.s24h != null && isFinite(rg.s24h), r24 = rg.r24h != null && isFinite(rg.r24h), r4 = rg.r4h != null && isFinite(rg.r4h);
  return { v: s ? sugPctZ(rg.s24h) : r24 ? sugOri(rg.r24h) + " obișnuitul" : "—", sub: [s && r24 ? sugOri(rg.r24h) + " obișnuitul" : "", r4 ? "pe 4\u00a0h " + sugOri(rg.r4h) : ""].filter(Boolean).join(" · ") }; }
// regula revenirii pe acțiuni, din Reveniri.REGULI.actiune (cifrele textelor nu se scriu de mână; rezerva = valorile de azi)
function sugRegRev(R) { var a = R && R.REGULI && R.REGULI.actiune || {}, d = { cadere: 0.2, revenire: 0.08, maxZile: 60, minZile: 20, vechimeZile: 3, medieZile: 5, orizontZile: 10 }, o = {}, k; for (k in d) o[k] = a[k] > 0 ? a[k] : d[k]; return o; }
function sugMil(v) { return v == null || !isFinite(v) ? "—" : (v / 1e6).toFixed(1).replace(".", ",") + " M USDT/zi"; }
function sugUsd(v) { return v == null || !isFinite(v) ? "—" : "$" + Number(v).toFixed(2).replace(".", ","); }   /* v100.306 (I-837): virgula zecimală („$4,22”), prețul își păstrează cele două zecimale */
function sugPretEU(v) { return v == null || !isFinite(v) ? "—" : Number(v).toFixed(2).replace(".", ","); }   // v100.292 (revizia 01.11): EU = moneda bursei (EUR, GBp…), fără „$”
function sugScurt(s) { return String(s || "").replace(/_USDT_PERP$/, ""); }
function sugCurat(s) { return String(s || "").replace(/[^A-Za-z0-9._-]/g, ""); }
function sugDirPanda(d, s) { var m = d && d.latime && d.latime.acum && d.latime.acum.monede || [], x = null; for (var i = 0; i < m.length; i++) if (String(m[i].sym).replace(/USDT$/, "") === s) { x = m[i]; break; } return x ? { dir: x.dir, zile: x.zileDir } : null; }
// v100.306 (I-824): regula „azi nu” a paginii = cea comună (acasa-ecran.js: acAziNu - frâna zilei, pauza, piața în MIȘCARE); fără ea (probele
// vechi, în vm) doar pauza sezonului. Lista de pornire rămâne la vedere sub „azi nu: <motivul>”, nu se mai golește.
function sugAziNu() {
  if (typeof acAziNu === "function") { try { return acAziNu() || { nu: false, motiv: "" }; } catch (e) { return { nu: false, motiv: "" }; } }
  var pz = typeof acPauzaSezon === "function" ? acPauzaSezon() : null;
  return pz > 0 ? { nu: true, motiv: typeof acFrazaPauza === "function" ? acFrazaPauza(pz) : "pauza sezonului", motive: [{ cod: "pauza" }] } : { nu: false, motiv: "" };
}
// v100.344 (el, 16.11: „la interval nu doar procentul, cât și valorile”): capetele gridului propus - jos – sus - din prețul clasamentului, lățime și
// direcție, cu aceeași funcție ca tura colectorului (GridCalcul.plaseaza: înclinarea după direcție, jos cel puțin 5% din preț)
// v100.344 (el, 16.11: „Da, ca urmărire”): proba gridului - regulile în scripts/lib/proba-grid.mjs, fixate înainte de date
function sugProbaGridText(P) {
  var reg = "Proba gridului (fixată 16.11, înainte de date): cele 5 din listă față de 5 monede lichide alese la întâmplare în aceeași zi, gridul simulat 7 zile pe bare de 1 minut (Binance), după comision (0,02% pe grilă, 0,05% la capete) și funding. Cifra e pe drumul cel mai scurt prin fiecare minut (aproape de adevăr, puțin sub el); ordinea la sorți dă marginea de sus. Verdictul o singură dată, la a 26-a fereastră de 7 zile, și doar dacă ambele drumuri îl dau.";
  var r = P && P.rezumat; if (!r || !r.zile) return reg + " " + (P && P.deschise ? sugCate(P.deschise, "zi așteaptă", "zile așteaptă") + " judecata la 7 zile." : "Prima zi se alege la tura de mâine, de la 8:00.");
  var pp = function (v) { return v == null || !isFinite(v) ? "—" : (v >= 0 ? "+" : "−") + Math.abs(v * 100).toFixed(1).replace(".", ",") + " pp"; };
  return reg + " Până acum: " + sugCate(r.zile, "zi judecată", "zile judecate") + " (" + sugCate(r.ferestre || 0, "fereastră", "ferestre") + "), lista față de întâmplare " + pp(r.mediaZilelor) + " în medie" + (r.sus && r.sus.mediaZilelor != null ? " (marginea de sus " + pp(r.sus.mediaZilelor) + ")" : "") + ", pe plus în " + sugPc(r.pePlus) + " din zile · verdict: " + (r.verdict || "în probă") + (r.mde != null ? " · cu abaterea de până acum, proba prinde o diferență de cel puțin ~" + pp(r.mde).replace(/^[+−]/, "") : "") + ".";
}
function sugIntervalPret(x) {
  if (typeof GridCalcul === "undefined" || !GridCalcul.plaseaza || !(x && x.pret > 0 && x.latime > 0)) return "";
  try { var loc = GridCalcul.plaseaza(Number(x.pret), Number(x.latime), x.dir === "long" || x.dir === "short" ? x.dir : "neutru"); return loc && loc.jos > 0 && loc.sus > 0 ? sugPandaPret(loc.jos) + " – " + sugPandaPret(loc.sus) : ""; } catch (e) { return ""; }
}
// v100.344 (el, 16.11: „pare că are mereu aceleași sugestii”): de câte zile e moneda în listă, din notările colectorului (lista „porn”, zilele
// de dinainte de azi): „nou față de ieri” sau „în listă N din ultimele M zile” - repetarea se vede, nu se ghicește
function sugInLista(d, s, acum) {
  var I = d && d.sugMonede && Array.isArray(d.sugMonede.istoric) ? d.sugMonede.istoric : [], azi = sugZiDin(acum || Date.now()), pe = {}, k;
  I.forEach(function (x) { if (x && x.lista === "porn" && /^\d{4}-\d{2}-\d{2}$/.test(String(x.zi)) && (!azi || x.zi < azi)) { pe[x.zi] = pe[x.zi] || {}; pe[x.zi][sugScurt(x.simbol)] = 1; } });
  var zile = Object.keys(pe).sort().slice(-7); if (!zile.length) return "";
  var n = 0; for (k = 0; k < zile.length; k++) if (pe[zile[k]][s]) n++;
  return !pe[zile[zile.length - 1]][s] ? "nou față de ieri" + (n ? " (a mai fost " + n + " din " + sugCate(zile.length, "zi", "zile") + ")" : "") + " · " : "în listă " + n + " din ultimele " + sugCate(zile.length, "zi", "zile") + " · ";
}
// v100.395 (el, 26.11: „caută automat mereu genul ăsta de monede … verifică să fie mereu conectat la realitate și live”): monedele de bot direcțional,
// refăcute de colector o dată pe oră (lib/monede-bot.js + scripts/lib/tura-monede-bot.mjs). Vârsta listei e mereu pe rândul de sub titlu; peste 90 de
// minute: VECHE, cu roșu. Boții tăi pe monede junk stau tot acolo. Un filtru (volum real, agitată, merge drept), nu o predicție.
/* v100.396 (I-961): puterea dinainte lângă „N din 26” - ce efect poate vedea proba la 26 de ferestre cu abaterea de acum, față de efectul de bani
   scris dinainte; pp = true ⇒ valorile sunt deja în puncte procentuale (proba regulii), altfel fracții (urmărirea) */
function sugPutere(p, pp) {
  if (!p || !(p.mde > 0)) return "";
  var u = pp ? " pp" : "%", a = function (v) { var x = Math.abs(pp ? v : v * 100); return x.toFixed(x < 0.095 ? 2 : 1).replace(".", ",") + u; };
  var b = function (v) { return String(Math.round(Math.abs(pp ? v : v * 100) * 100) / 100).replace(".", ",") + u; };   /* pragul scris dinainte, cum e scris (0,13 pp) */
  return "; la " + (p.nT || 26) + " vede de la ~" + a(p.mde) + " (" + a(p.lo) + " … " + a(p.hi) + ")" + (p.poate === "nu" ? ", peste efectul care ar conta (" + b(p.bani) + ") ⇒ așa nu poate răspunde: trebuie alt orizont sau mai multe ferestre" : p.poate === "da" ? ", prinde un efect de " + b(p.bani) : p.poate === "la-limita" ? ", la limită pentru un efect de " + b(p.bani) : "");
}
function sugMbotKv(d) { return d && d.monedeBot && Array.isArray(d.monedeBot.monede) ? d.monedeBot : null; }
function sugMbotUrm(u, n) {
  // v100.396 (auditul 26.11, 🟡): zilele se suprapun (orizont 7 zile) ⇒ se spun și ferestrele INDEPENDENTE; verdictul cere 26 de ferestre (regula casei), nu 26 de zile
  var f = function (k, nume) { var x = u && u[k]; return x && x.zile ? nume + ": " + sugCate(x.zile, "zi judecată", "zile judecate") + " (" + sugCate(x.ferestre || 0, "fereastră independentă", "ferestre independente") + "), " + sugPctZ(x.medie) + " față de media monedelor citite, la 7 zile, pe plus în " + sugPc(x.pePlus) + " din zile" : nume + ": nicio zi judecată încă"; };
  return "Urmărirea înainte (o dată pe zi UTC, primele 5 pe fiecare parte; la 7 zile, cât a mers moneda în partea ei față de media " + (n ? "celor " + sugCate(n, "monedă citită", "monede citite") : "monedelor citite") + " în aceeași zi, fără cost - costul e același): " + f("short", "Doar Short") + " · " + f("long", "Doar Long") + (u && u.inAsteptare ? " · " + sugCate(u.inAsteptare, "zi așteaptă", "zile așteaptă") + " cele 7 zile" : "") + (u && u.nejudecate ? " · " + sugCate(u.nejudecate, "zi nejudecată", "zile nejudecate") + " (colectorul n-a mers la 7 zile)" : "") + ". Doar cifrele: urmărirea n-are o regulă de verdict scrisă înainte (revizia 27.11), deci nu dă verdict nici la 26 de ferestre; verdictul pe bani e la proba listei cu regula ta.";
}
// v100.396 (I-949): proba listei cu regula LUI (MACD Expo + PPST 60 %, 1 h, după cost și funding) față de martor; verdict la 26 de ferestre, înghețat
function sugMbotRegula(rg) {
  if (!rg) return "Proba listei cu regula ta (MACD Expo + PPST 60%, 1 h, după cost și funding, față de 5 monede lichide din afara listei) pornește la prima tură de după livrare; regulile ei sunt scrise dinainte.";
  var V = { merge: "verdict: lista e pe plus și peste martor", "ajuta-dar-pierde": "verdict: lista e peste martor, dar regula tot pierde", "nu-ajuta": "verdict: lista e sub martor", "n-am-aflat": "verdict: n-am aflat" };
  var P = function (x) { return x === null || x === undefined ? "—" : TextRo.pctSemn(x, 1); };
  var f = function (k, nume) { var x = rg[k]; if (!x || !x.ferestre) return nume + ": nicio fereastră încă"; return nume + ": " + sugCate(x.ferestre, "fereastră", "ferestre") + " din " + (rg.nVerdict || 26) + sugPutere(x.putere, true) + ", lista " + P(x.lista) + " pe tranzacție (" + sugCate(x.tranzactiiLista, "tranzacție", "tranzacții") + "), martorul " + P(x.martor) + (x.verdict && x.verdict !== "se-aduna" ? " · " + (V[x.verdict] || x.verdict) + (x.inghetat ? " (înghețat)" : "") : ""); };
  return "Proba listei cu regula ta (MACD Expo + PPST 60%, 1 h, cost 0,13% pe tranzacție + funding-ul real, față de cele mai lichide 5 monede din afara listei; regulile scrise înainte, 27.11): " + f("short", "Doar Short") + " · " + f("long", "Doar Long")
    + (rg.inAsteptare ? " · " + sugCate(rg.inAsteptare, "zi în așteptare", "zile în așteptare") + " (judecata la 48 h)" : "") + (rg.nejudecate ? " · " + sugCate(rg.nejudecate, "zi nejudecată", "zile nejudecate") : "") + ". Fără verdict sub " + (rg.nVerdict || 26) + " de ferestre care nu se suprapun (la 2 zile una de alta, ~2 luni).";
}
function sugMbotSub(d, acum) {
  var M = typeof MonedeBot !== "undefined" ? MonedeBot : null, kv = sugMbotKv(d); if (!M || !kv) return "aștept lista (colectorul o reface o dată pe oră, din Binance Futures, doar monedele care sunt și pe Pionex PERP)";
  var v = M.vechime(kv, acum), pj = M.botiPeJunk(kv, d.botiToti || d.boti || []);
  return (v.veche ? "LISTĂ VECHE: colectorul n-a mai reușit din " + sugOra(kv.la, acum) + " (" + M.ore(v.min) + ") - nu porni după ea · " : "tura de la " + sugOra(kv.la, acum) + " (acum " + v.min + " min) · ")
    + sugCate(kv.n || kv.monede.length, "monedă citită", "monede citite") + " pe Binance Futures (≥ 50 M USDT/zi + monedele boților tăi) · direcție " + (kv.short.length + kv.long.length) + " (" + kv.short.length + " ↓, " + kv.long.length + " ↑) · revenire " + (kv.revenire || []).length + " · range " + (kv.range || []).length
    + (pj.length ? " · ⚠ boții tăi pe monede junk: " + pj.map(function (b) { return b.s; }).join(", ") : "") + " · un filtru (volum real, agitată, merge drept), nu o predicție";
}
function sugMbotGol(d, acum) { var kv = sugMbotKv(d); return kv ? "Acum nicio monedă nu trece toate filtrele (fără junk, cel puțin 8% pe zi, pe Pionex)." : "aștept tura (o dată pe oră)"; }
// el, 26.11: „grupați doar pe direcție, range și revenire” - `fel` = short / long (direcție), revenire, range (MonedeBot.liste)
function sugMbotRand(d, m, fel, loc, acum) {
  var M = MonedeBot, s = m.s, av = [], parte = fel === "short" || fel === "long" ? fel : null, sh = parte === "short", lb = (d.botiToti || d.boti || []).filter(function (b) { return M.cheie(b.s) === s; });
  if (fel === "revenire") av.push("Pe 14 zile " + (m.parte === "short" ? "↓ JOS" : "↑ SUS") + " (" + M.pct(m.r14) + "), pe ultimele 3 zile revine " + M.pct(m.r3) + ": un bot pe direcția mare (" + (m.parte === "short" ? "Doar Short" : "Doar Long") + ") poate prinde întâi revenirea, unul pe revenire merge contra trendului mare. Nedovedit în care parte iese.");
  if (fel === "range") av.push("Fără direcție pe 14 zile (ER " + M.zec(m.er14, 2) + "), dar se mișcă " + M.pr(m.amp) + " pe zi: pentru grid neutru, nu pentru Doar Short / Doar Long. Nu e un canal verificat: poate ieși în orice parte.");
  if (parte && m.ppst1h && m.ppstCuParte === false) av.push("PPST pe 1 h e " + m.ppst1h.dir + " de " + sugCate(m.ppst1h.bare, "oră", "ore") + ": o alertă " + (sh ? "Doar Short așteaptă primul SELL" : "Doar Long așteaptă primul BUY") + (M.linia(m.ppst1h) ? " (" + M.linia(m.ppst1h) + ")" : "") + ".");
  if (parte && m.fund != null && isFinite(m.fund) && (sh ? m.fund < 0 : m.fund > 0)) av.push("Funding " + sugPctZ(m.fund, 3) + " pe decontare: pe partea asta TU plătești funding-ul (pe Pionex rata diferă puțin).");
  lb.forEach(function (b) { if (b.dir !== "long" && b.dir !== "short") av.push("Ai deja un bot pe " + s + " (fără poziție acum): încă unul pe aceeași monedă e același pariu."); else av.push(!m.parte || b.dir === m.parte ? "Ai deja un bot " + b.dir.toUpperCase() + " pe " + s + ": încă unul pe aceeași monedă e același pariu, nu diversificare." : "Botul tău pe " + s + " e " + b.dir.toUpperCase() + ": contra direcției pe 14 zile."); });
  av.push("Lista alege moneda (volum real, agitată, fără junk); nu spune că botul câștigă pe ea. Pe 1 minut comisionul rămâne problema, oricare ar fi moneda (probele PPST din 26.11).");
  var dirC = parte || (fel === "revenire" ? (m.parte === "short" ? "long" : "short") : "neutru");
  return { k: "mbot:" + fel + ":" + s, grup: "mbot", tip: "moneda", s: s, tk: s + "_USDT_PERP", nume: "", dir: M.eticheta(fel, m) + " #" + loc, dirC: dirC, pret: sugPandaPret(m.pret / M.mult(m.sym)), avert: av, x: m, parte: parte, fel: fel, loc: loc,
    sub: M.acum(m) + " · " + (M.probabil(m) ? M.probabil(m).scurt + " · " : "") + "ER 14 z " + M.zec(m.er14, 2) + " · " + M.pr(m.amp) + "/zi · vol " + M.mil(m.vol) + " · OI " + M.mil(m.oi) };
}
function sugMbotRanduri(d, acum) {
  var kv = sugMbotKv(d), l = []; if (typeof MonedeBot === "undefined" || !kv) return l;
  ["short", "long", "revenire", "range"].forEach(function (p) { (kv[p] || []).forEach(function (s, i) { var m = MonedeBot.gaseste(kv, s); if (m) l.push(sugMbotRand(d, m, p, i + 1, acum)); }); });
  return l;
}
/* v100.403 (el, 02.12: „primele 20 de monezi in trend puternic de pe pionex si directia lui”): lista colectorului (KV trend-puternic) */
function sugTrpKv(d) { return d && d.trendPuternic && Array.isArray(d.trendPuternic.lista) ? d.trendPuternic : null; }
/* revizia Sarcinii 7 (03.12): un rând e bun doar cu porțile rutei (functions/api/istoric-bot.js, POST trendPuternic) - simbolul, partea, scorul întreg 1–10,
   câmpurile numerice număr finit sau lipsă (un preț „1.5” arunca în sugPandaPret și dărâma Sugestiile, „Azi:” și Probe; r14 true ieșea „+100,0%”) - plus
   prețul > 0, volumul și mișcarea pe zi ≥ 0 (altfel „-5” pe rând); fiecare monedă o singură dată (primul rând); toate = fără plafonul de 20 (numărătoarea) */
/* revizia ramurii (pagina-1): prețul între 1e-12 și 1e12 - un preț pozitiv minuscul (1e-98) cerea în sugPandaPret toFixed(101), care aruncă */
function sugTrpBun(x) { return !!x && typeof x === "object" && /^[A-Z0-9]{1,20}$/.test(String(x.s)) && (x.parte === "long" || x.parte === "short") && x.scor === Math.round(x.scor) && x.scor >= 1 && x.scor <= 10
  && ["er14", "er3", "r14", "r3", "amp", "vol", "pret", "f7"].every(function (k) { return x[k] == null || (typeof x[k] === "number" && isFinite(x[k])); }) && (x.pret == null || (x.pret >= 1e-12 && x.pret < 1e12)) && (x.vol == null || x.vol >= 0) && (x.amp == null || x.amp >= 0); }
function sugTrpBune(kv, toate) { var vazut = {}, l = (kv && Array.isArray(kv.lista) ? kv.lista : []).filter(function (x) { if (!sugTrpBun(x) || vazut[x.s] === 1) return false; vazut[x.s] = 1; return true; }); return toate ? l : l.slice(0, 20); }
/* o numărătoare din n ca la rută (întreg ≥ 0, altfel 0) și cel mult cât universul (primele 100 Pionex) */
function sugTrpN(kv, k) { var x = kv && kv.n ? kv.n[k] : null; return typeof x === "number" && x === Math.round(x) && x >= 0 && x <= 100 ? x : 0; }
/* punctul miilor pe partea întreagă a unei cifre scrise de sugPctZ / sugPr / sugMil („+1050,0%” ⇒ „+1.050,0%”, „3873,7 M USDT/zi” ⇒ „3.873,7 M USDT/zi”),
   ca mii() din lib/trend-puternic.js; formatoarele vechi rămân cum sunt (le folosesc și celelalte grupuri) */
function sugTrpMii(t) { return String(t).replace(/\d+(?=,)/, function (p) { return p.replace(/\B(?=(\d{3})+(?!\d))/g, "."); }); }
function sugTrpSub(d, acum) {
  var TP = typeof TrendPuternic !== "undefined" ? TrendPuternic : null, kv = sugTrpKv(d);
  if (!TP || !kv) return "aștept lista (colectorul o face la fiecare bară de 4 h închisă, din barele Pionex de pe disc)";
  /* revizia Sarcinii 7: cele puternice sunt cel puțin cât lista arătată; universul 0 cu rânduri pe ecran ⇒ „—”; o oră a listei la peste 10 minute în viitor nu trece drept proaspătă */
  var v = TP.vechime(kv, acum), viitor = kv.la - (acum || Date.now()) > 10 * 60000, toate = sugTrpBune(kv, true), l = toate.slice(0, 20), nL = l.filter(function (x) { return x.parte === "long"; }).length, rau = kv.lista.length - toate.length;
  /* revizia ramurii: cele puternice se spun din universul ≥ 1 M, nu din „primele 100” (banii-3: 4 din 35, nu 4 din 100), cu verbul la singular
     pentru 1 (pagina-4); monedele noi (sub 85 de bare) nu sunt „bare vechi sau lipsă pe disc” și se spun separat (pagina-3). Revizia reparațiilor
     (texte-1, texte-2): baza e ce a MĂSURAT tura (tura publică și cu o parte din univers rămasă în urmă), universul în paranteză; universul
     necunoscut sau sub cele puternice (KV stricat) ⇒ forma fără cifră, nu „din cele 0” */
  var pt = Math.max(sugTrpN(kv, "puternice"), l.length), un = sugTrpN(kv, "univers"), ms = sugTrpN(kv, "masurate"), nem = sugTrpN(kv, "inUrma") + sugTrpN(kv, "faraFisier") + sugTrpN(kv, "bareLipsa"), noi = sugTrpN(kv, "barePutine");
  var din = un < Math.max(pt, 1) ? " din primele 100 Pionex cu ≥ 1 M USDT pe zi" : ms < un && ms >= Math.max(pt, 1) ? " din " + (ms === 1 ? "singura monedă măsurată" : "cele " + sugCate(ms, "monedă măsurată", "monede măsurate")) + " (din " + un + " cu ≥ 1 M USDT pe zi în primele 100 Pionex)"
    : " din " + (un === 1 ? "singura monedă" : "cele " + sugCate(un, "monedă", "monede")) + " cu ≥ 1 M USDT pe zi (din primele 100 Pionex)";
  return (viitor ? "LISTĂ VECHE: ora listei e în viitor (" + sugOra(kv.la, acum) + "; ceasul colectorului sau al tău greșește) - nu porni după ea · " : v.veche ? "LISTĂ VECHE: colectorul n-a mai trimis din " + sugOra(kv.la, acum) + " (" + TP.ore(v.min) + ") - nu porni după ea · " : "tura de la " + sugOra(kv.la, acum) + " · ")
    + pt + din + (pt === 1 ? " are" : " au") + " trend puternic (scor ≥ 8)" + (l.length && pt > l.length ? " · arătate primele " + l.length : pt === l.length && pt > 0 && pt < 20 ? " · azi doar " + pt : "")
    + (l.length ? " (" + nL + " Long ↑ · " + (l.length - nL) + " Short ↓)" : "") + (nem ? " · " + sugCate(nem, "monedă nemăsurată", "monede nemăsurate") + " (bare vechi sau lipsă pe disc)" : "")
    + (noi ? " · " + sugCate(noi, "monedă nouă", "monede noi") + " (sub 85 de bare, " + (noi === 1 ? "nemăsurată" : "nemăsurate") + ")" : "")
    + (rau ? " · " + sugCate(rau, "rând stricat sărit", "rânduri stricate sărite") : "") + " · scorul = cât de drept merge acum, nu șansa de câștig";
}
/* lista goală: „nicio monedă” doar când și tura numără 0 puternice (revizia Sarcinii 7); despre universul ≥ 1 M al ULTIMEI ture, nu „acum”: lista poate
   fi VECHE, iar rândul de sub titlu spune de când (revizia ramurii, banii-3 și pagina-6). Revizia reparațiilor (texte-1, texte-2): „nicio monedă”
   doar despre cele măsurate, iar fără univers (KV fără numărători) nu se spune nimic despre monede */
function sugTrpGol(d) {
  var kv = sugTrpKv(d), pt = sugTrpN(kv, "puternice"), un = sugTrpN(kv, "univers"), ms = sugTrpN(kv, "masurate"), U = " (din " + un + " cu ≥ 1 M USDT pe zi în primele 100 Pionex) nu era în trend puternic (scor ≥ 8, fără întoarcere pe 3 zile).";
  return typeof TrendPuternic === "undefined" || !kv ? "aștept tura (la fiecare bară de 4 h închisă)" : kv.lista.length ? "Lista a venit stricată: " + sugCate(kv.lista.length, "rând sărit", "rânduri sărite") + "."
    : pt ? "Lista a venit fără rânduri, deși tura numără " + sugCate(pt, "monedă", "monede") + " în trend puternic (scor ≥ 8)."
    : !un ? "La ultima tură, lista a venit goală și fără numărătorile turei: nu știu câte monede a măsurat."
    : ms > 0 && ms < un ? "La ultima tură, " + (ms === 1 ? "singura monedă măsurată" : "nicio monedă dintre cele " + ms + " măsurate") + U
    : "La ultima tură, nicio monedă cu ≥ 1 M USDT pe zi din primele 100 Pionex nu era în trend puternic (scor ≥ 8, fără întoarcere pe 3 zile).";
}
/* rândul unei monede din listă; avertismentele au textele lor (nu cele de la mbot): părțile opuse din celelalte liste, botul tău pe monedă, funding-ul */
function sugTrpRand(d, x, i, acum) {
  var TP = TrendPuternic, M = typeof MonedeBot !== "undefined" ? MonedeBot : null, S = sugCurat(x.s), fp = TP.fundParte(x.f7, x.parte), av = [];
  var Nume = function (p) { return p === "short" ? "Short" : "Long"; }, mb = M && M.gaseste ? M.gaseste(d.monedeBot, S) : null, fl = mb && M.fel ? M.fel(mb) : null;
  (d.clasament && Array.isArray(d.clasament.monede) ? d.clasament.monede : []).forEach(function (c) { if (c && sugScurt(c.simbol) === S && (c.dir === "long" || c.dir === "short") && c.dir !== x.parte) av.push("Clasamentul Pionex (de unde vine „Pe ce aș porni”, direcția 4h + 1z) dă " + Nume(c.dir) + " pe " + S + ": cele două liste spun părți opuse - alege una, nu amândouă."); });
  if ((fl === "long" || fl === "short") && fl !== x.parte) av.push("„Monede de bot” arată " + Nume(mb.parte) + " pe " + S + " (Binance Futures, pe 14 zile): părți opuse.");   /* nu la „revenire” (acolo partea e a trendului vechi) și nu la „range” */
  (d.botiToti || d.boti || []).forEach(function (b) {
    if (!b || (M && M.cheie ? M.cheie(b.s) !== M.cheie(S) : b.s !== S)) return;
    if (b.dir !== "long" && b.dir !== "short") av.push("Ai deja un bot pe " + S + " (fără poziție acum): un al doilea pe aceeași monedă e același pariu.");
    else av.push(b.dir === x.parte ? "Ai deja un bot " + Nume(b.dir) + " pe " + S + ": încă unul în aceeași parte e același pariu, nu diversificare." : "Botul tău pe " + S + " e " + Nume(b.dir) + ": contra trendului de acum.");
  });
  if (fp == null) av.push("Funding-ul n-a putut fi citit la tura asta: nu știi încă dacă pe partea asta plătești sau primești.");
  else if (Math.abs(fp) > TP.PRAGURI.fundMare) av.push("Funding mare pe 7 zile pe partea ta: " + sugTrpMii(sugPctZ(fp)) + (fp < 0 ? " (plătești)" : " (primești)") + " - poate schimba câștigul.");
  av.push("Scorul spune cât de drept a mers, nu că merge mai departe.");
  return { k: "trp:" + S, grup: "trp", tip: "moneda", s: S, tk: S + "_USDT_PERP", nume: "", dir: TP.eticheta(x.parte) + " · " + TP.textScor(x.scor), dirC: x.parte, pret: sugPandaPret(x.pret), avert: av, x: x, parte: x.parte,
    sub: "14 z " + sugTrpMii(sugPctZ(x.r14)) + " · 3 z " + sugTrpMii(sugPctZ(x.r3)) + " · " + (fp == null ? "funding necitit" : "funding 7 z " + sugTrpMii(sugPctZ(fp, Math.abs(fp * 100) >= 0.095 ? 1 : 2)) + (fp > 0 ? " (primești)" : fp < 0 ? " (plătești)" : "")) };
}
function sugTrpRanduri(d, acum) { var kv = sugTrpKv(d); return typeof TrendPuternic === "undefined" || !kv ? [] : sugTrpBune(kv).map(function (x, i) { return sugTrpRand(d, x, i, acum); }); }
/* I-994 (05.12.2026, el: „fa tot” pe backlogul I-994, varianta (a)): pe Short, „merge” / „ajută, dar pierde” se țin doar cu t peste 3,1 la 26 de
   ferestre - regula scrisă în jurnalul cercetării (docs/cercetare/2026-12-02-trend-puternic.md, rândul I-994) înainte de prima judecată pe viu
   (12.12.2026); înlocuiește nota din v100.404 (36 de liste pe cele 40 de joi ale probei, scripts/cercetare-v100404-placebo-short.mjs). Verdictul brut
   rămâne în urmărire (TP.textUrmarire), iar imediat sub el rândul de mai jos spune dacă regula îl ține, cu t-ul și pragul înghețate de tură lângă
   verdict (scripts/lib/tura-trend-puternic.mjs, PRAG_CONFIRMARE). Înainte de verdict, regula se spune cu cifrele probei (42 și 12 din 1.000: placebo-ul
   pe câte 26 de joi de test, scripts/cercetare-v100404-prag-short-26.mjs; pe blocurile din 2026 până la 28, „merge” singur cel mult 9) și doar cu
   amprenta ei: altfel dispare în loc să mintă. După verdict, cifrele
   vin din KV, deci rândul rămâne și cu altă amprentă. Proba v100.404 P10, P33–P35 */
var SUG_TRP_PRAG_SHORT = 3.1, SUG_TRP_ZI_REGULA = "05.12.2026", SUG_TRP_VM = { merge: "MERGE", "ajuta-dar-pierde": "AJUTĂ, DAR PIERDE", "nu-ajuta": "NU AJUTĂ", "n-am-aflat": "N-AM AFLAT" };
function sugTrpNr(x) { return (x < 0 ? "−" : "") + String(Math.abs(x)).replace(".", ","); }
/* t cu O zecimală (regula lui, 03.10); doar când o zecimală l-ar arăta egal cu pragul fără să fie (3,08 ⇒ „3,1”), cu zecimalele care le despart */
function sugTrpT(t, prag) {
  for (var z = 1; z <= 6; z++) { var s = t.toFixed(z); if (t === prag || Number(s) !== prag) return (Number(s) < 0 ? "−" : "") + s.replace("-", "").replace(".", ","); }
  return sugTrpNr(t);
}
function sugTrpNotaShort(u, cuProba) {
  var s = u && typeof u === "object" && u.short && typeof u.short === "object" ? u.short : null, ve = s && s.verdict && typeof s.verdict === "object" ? s.verdict.v : null;
  var V = typeof ve === "string" && Object.prototype.hasOwnProperty.call(SUG_TRP_VM, ve) ? SUG_TRP_VM[ve] : "", c = s ? s.confirmare : null, Z = SUG_TRP_ZI_REGULA, P0 = sugTrpNr(SUG_TRP_PRAG_SHORT);
  var pragOk = !!c && typeof c === "object" && typeof c.prag === "number" && isFinite(c.prag) && c.prag > 0, tOk = pragOk && typeof c.t === "number" && isFinite(c.t), P = pragOk ? sugTrpNr(c.prag) : P0;
  if (!V) return cuProba ? ["Regula de Short (scrisă pe " + Z + ", înainte de prima judecată pe viu): la 26 de ferestre, un „merge” sau un „ajută, dar pierde” pe Short se ține doar dacă câștigul față de piață e de peste " + P0 + " ori nesiguranța lui (t peste " + P0 + "; verdictul obișnuit cere 2,4). Altfel verdictul rămâne scris, dar pagina îl arată NECONFIRMAT PE SHORT și se ține drept „n-am aflat”. De ce: în proba cu 1.000 de liste alese la întâmplare (fără niciun avantaj), pe câte 26 de joi de test, pragul obișnuit ar fi dat un astfel de verdict pe Short, în medie, în 42 de liste din 1.000, de peste 3 ori mai des decât ar trebui (~13); cu " + P0 + ", în 12 (pe joile cele mai noi, până la 28, mai ales „ajută, dar pierde”; „merge” singur, cel mult 9)."] : [];
  if (ve === "nu-ajuta" || ve === "n-am-aflat") return ["Regula de Short (t peste " + P + ", scrisă pe " + Z + ") privește doar „merge” și „ajută, dar pierde”; verdictul de Short e " + V + ", deci nu s-a aplicat."];
  if (!tOk) return ["NECONFIRMAT PE SHORT: la verdictul " + V + " lipsește cifra regulii de Short (câștigul față de piață de peste " + P0 + " ori nesiguranța lui; scrisă pe " + Z + "), deci nu se poate spune că trece: pe Short ține-l drept „n-am aflat”."];
  var T = sugTrpT(c.t, c.prag);
  return [c.t > c.prag ? "Regula de Short (t peste " + P + ", scrisă pe " + Z + ", înainte de prima judecată pe viu) e trecută: la verdictul " + V + ", câștigul față de piață e de " + T + " ori nesiguranța lui."
    : "NECONFIRMAT PE SHORT: la verdictul " + V + ", câștigul față de piață e de doar " + T + " ori nesiguranța lui, deci nu trece de pragul de " + P + " al regulii de Short (scrisă pe " + Z + ", înainte de prima judecată pe viu). Liste alese la întâmplare ies așa mai des decât promite eticheta, deci pe Short ține-l drept „n-am aflat”."];
}
/* fișa rândului: faptele, de ce e în listă, regula, dovada (proba înghețată în modul, cum ține ea poziția, urmărirea pe viu, supraviețuirea, funding-ul, încercările) */
function sugTrpFisa(f, r, d, acum, bz) {
  var TP = TrendPuternic, x = r.x, kv = sugTrpKv(d) || {}, S = r.s, fp = TP.fundParte(x.f7, x.parte), Nume = x.parte === "short" ? "Short" : "Long";
  var dfz = TP.PROBA ? sugPr(TP.PROBA.difFunding, Math.abs(TP.PROBA.difFunding * 100) >= 0.095 ? 1 : 2) : "";   /* mărime, fără semn; două zecimale sub 0,1% */
  f.pretNota = "închiderea ultimei bare de 4 h pe Pionex (tura de la " + sugOra(kv.la, acum) + ")";
  /* revizia ramurii (pagina-5): pe Short ER-ul e negativ - capătul scării și intervalul scorului se spun cu semn */
  f.cele = [{ et: "14 zile", v: sugTrpMii(sugPctZ(x.r14)), sub: "ER " + TP.zec2(x.er14) + (x.parte === "short" ? " (0 = zig-zag, −1 = linie dreaptă în jos)" : " (0 = zig-zag, 1 = linie dreaptă în sus)") + ", pe 85 de închideri de 4 h" }, { et: "3 zile", v: sugTrpMii(sugPctZ(x.r3)), sub: "ER " + TP.zec2(x.er3) + " · în aceeași parte" },
    { et: "Pe zi", v: sugTrpMii(sugPr(x.amp)), sub: "mișcarea medie (maxim − minim pe 24 h), 7 zile" }, { et: "Volum 24 h", v: sugTrpMii(sugMil(x.vol)), sub: "Pionex PERP" },
    { et: "Funding 7 z", v: fp == null ? "—" : sugTrpMii(sugPctZ(fp, Math.abs(fp * 100) >= 0.095 ? 1 : 2)), sub: fp == null ? "cererea a picat sau rata e veche" : "pe partea ta (" + Nume + "): " + (fp > 0 ? "primești" : fp < 0 ? "plătești" : "nimic") },
    { et: "Scorul", v: TP.textScor(x.scor), sub: TP.intervalScor(x.scor, undefined, x.parte) }];
  f.motiv = TP.eticheta(x.parte) + " · " + TP.textScor(x.scor) + ": pe 14 zile " + sugTrpMii(sugPctZ(x.r14)) + " cu ER " + TP.zec2(x.er14) + ", pe 3 zile " + sugTrpMii(sugPctZ(x.r3)) + " în aceeași parte; între primele 100 de perpetue Pionex după volum, cu cel puțin 1 M USDT pe zi.";
  f.regula = "Regula (fixată 02.12.2026, înainte de cifre): barele de 4 h ÎNCHISE ale Pionex; ER 14 z = (ultima − prima închidere) / suma pașilor, pe 85 de închideri; direcția = semnul lui (minus ⇒ Short ↓, plus ⇒ Long ↑); în trend = pe 3 zile (19 închideri) în aceeași parte; scorul = decila lui |ER 14 z| pe scara probei (praguri fixe); intră scorul 8, 9 sau 10; ordinea după |ER 14 z|; cel mult 20, din ambele părți. Refăcută la fiecare bară de 4 h.";
  /* v100.403 (revizia 2.11): cum ține proba poziția. Sursa = jurnalul probei docs/cercetare/2026-12-02-trend-puternic.md, rândul din 03.12.2026 02:07:40
     (revizia 2.11: 3 din 202 Short peste +100% pe închideri; peste +50%: Short 7, Long 30 pe extreme; AKE 12.11.2026 r_tot −320,4%, celula short:10 −3,6 pp;
     877 din 934 sub 1% = 93,9%; la 10.000 USDT peste 10%: 38 din 493 + 19 din 441 = 57 din 934), refăcute de Claude cu un script separat. Cifrele sunt
     ale probei cu amprenta a7208eca6a27e890: dacă PROBA se schimbă vreodată, textul dispare în loc să mintă */
  var tine = TP.PROBA && TP.PROBA.amprenta === "a7208eca6a27e890" ? ["Cum ține proba poziția: intră și iese la închiderea barei de 4 h, fără impact, fără stop și fără lichidare (ca la 1x, cu marjă nelimitată); un bot real se poate lichida pe drum. În test, 3 Short au trecut pe drum de +100% contra (lichidare la 1x), iar la 2x ar fi fost lichidate cel puțin 7 Short și 30 Long; un singur Short de scor 10 (AKE, 12.11.2026, −320,4%, imposibil pentru un bot) trage media de la „scor 10 pe Short” cu −3,6 pp. La ~1.000 USDT pe monedă, ordinul e sub 1% din volumul barei de intrare în 94 din 100 de tranzacții ale listei; la 10.000 USDT, 6 din 100 trec de 10% din bară, iar acolo cifra probei e optimistă."] : [];
  /* v100.404: regula de Short (I-994, vezi sugTrpNotaShort), imediat sub urmărirea pe viu; doar pe rândurile Short */
  var notaShort = x.parte === "short" ? sugTrpNotaShort(kv.urmarire, !!(TP.PROBA && TP.PROBA.amprenta === "a7208eca6a27e890")) : [];
  f.dovada = [TP.textDovada(x.scor, x.parte), TP.textVerdict(x.parte)].concat(tine, [TP.textUrmarire(kv.urmarire, x.parte)], notaShort, [
    "Doar monedele listate azi și cu perpetuă pe Binance (pentru funding" + (TP.PROBA && TP.PROBA.scoase ? "; " + sugCate(TP.PROBA.scoase.faraBinance, "monedă Pionex scoasă", "monede Pionex scoase") + " fiindcă perpetua lor pe Binance nu s-a găsit după nume, deși cel puțin 2 o au sub alt nume" : "") + "). Lipsesc monedele delistate (de regulă prăbușite): cifrele listei și cele ale pieței ies la Short mai proaste decât au fost, la Long mai bune; diferența față de piață poate fi strâmbată în orice parte.",
    "Prețurile sunt ale Pionex; funding-ul din probă e al Binance (Pionex păstrează doar ~16 zile)" + (!TP.PROBA ? "." : TP.PROBA.avertFunding === true ? " - ⚠ funding-ul Pionex diferă de cel din probă (diferența tipică pe 7 zile: " + dfz + ")." : TP.PROBA.avertFunding === false ? "; pe primele 30 de monede, diferența tipică a sumelor pe 7 zile e " + dfz + ", sub 0,13%." : "; verificarea funding-ului n-a avut date."),
    "Încercările de până acum pe aceeași idee: 03.11 (6, nedovedit), 07.11 (4, n-am aflat), 26.11 (6, 43 din 100 au continuat la ER ≥ 0,25); acum 2 verdicte (Long, Short) și o verificare la +4 h, fără verdict."]);
  f.actiuni = [{ et: "Fișa monedei", act: "gridDeschideMonedaDir('" + S + "','" + x.parte + "')", c: "sugBtnPlin" }].concat(bz ? [{ et: "🧭 Busola, 4h", c: "", href: bz }] : []);
  f.actNota = "Lista nu e un semnal: fără Poartă, fără sumă. Alegi moneda și partea, apoi botul îl pui tu în Pionex.";
}
// grupurile paginii (titlul, verdictul, rândul de sub titlu) - sub „azi nu” titlul pornirii pierde tonul de sfat și spune de ce
function sugGrupuri(d, acum, vedere) {   // v100.312: cu `vedere`, doar grupurile ei; fără, toate (probele vechi)
  d = d || {}; var an = sugAziNu(), porn = typeof Idei !== "undefined" && d.clasament ? Idei.ideiBoti(d.clasament, [], 5) : [], pi = typeof Idei !== "undefined" && Idei.ideiBotiInfo && d.clasament ? Idei.ideiBotiInfo(d.clasament, 5) : null;
  var sa = d.sugActiuni && d.sugActiuni.sugestii, ai = d.idei && d.idei.idei, eu = sa && sa.eu, S = d.sectoare, T = d.trend12, bl = T && T.bilant, conc = T && T.concentrare;
  var jud = function (x) { return x ? sugCate(Number(x.judecate) || 0, "acțiune judecată", "acțiuni judecate") + (Number(x.fara) ? ", " + Number(x.fara) + " fără prețuri" : "") : ""; };   // numărătoarea turei de la 8:00, ca pe titlul vechi al secțiunii
  var sub = { porn: (an.nu ? "azi nu: " + an.motiv + " · " : "") + (d.clasament ? (pi ? porn.length + " din " + sugCate(pi.lichizi, "candidat lichid", "candidați lichizi") + " (≥ 1 M USDT/zi; " + pi.subPrag + " sub prag) · după câștigul estimat pe 7 zile, cu funding-ul scăzut · cel mult 2 pe aceeași direcție" + (pi.sarite ? " (" + sugCate(pi.sarite, "sărit", "săriți") + ": același pariu)" : "") : porn.length + " din clasamentul primelor 100 de monede PERP") + " · un filtru, nu o predicție" : "aștept clasamentul (colectorul îl face o dată pe oră)"),
    revUS: "au scăzut puternic și acum revin" + (ai ? " · " + sugDataLista(ai.la, ai.zi, acum) + " · " + (ai.reveniri || []).length + " din " + sugCate(Number(ai.judecate) || 0, "acțiune judecată", "acțiuni judecate") + " la 8:00 · cel mult 10 pe zi, cea mai mare cădere întâi" + (Number(ai.nReveniri) > (ai.reveniri || []).length ? " (trec regula: " + Number(ai.nReveniri) + ")" : "") : " · aștept tura de la 8:00"),
    revEU: "au scăzut puternic și acum revin" + (eu ? " · " + sugDataLista(sa.la, sa.zi, acum) + " · " + (eu.revine || []).length + " pe revenire · cel mult 10 pe zi, cea mai mare cădere întâi" : " · aștept tura de la 8:00"),
    sect: S && Array.isArray(S.sectoare) ? (S.la ? sugDataLista(S.la, null, acum) + " · " : "") + sugCate(S.sectoare.length, "sector", "sectoare") + " · " + (S.univers ? sugCate(S.univers, "firmă mare", "firme mari") : "— firme mari") + " · o dată pe zi, de la 8:00" + (S.sectoare.some(function (x) { return !(x.top || []).length; }) ? " · nicio acțiune mare cu trend în sus acum în: " + S.sectoare.filter(function (x) { return !(x.top || []).length; }).map(function (x) { return x.ro; }).join(", ") : "") : "Topul se face o dată pe zi, de la 8:00 (după închiderea bursei din SUA), din screenerul Nasdaq: cele mai mari ~25 de firme din fiecare sector, cu prețurile pe 2 ani.",
    trend: T && Array.isArray(T.top) && T.top.length ? sugTrendNota(T, acum).text : "Clasamentul vine o dată pe zi (după 8:00) de la robotul din Trading Tools: primele 20% dintre ~600 de acțiuni SUA de peste 2 mld. $ după randamentul pe lunile 2–12.",
    cad: d.caderi && d.caderi.zi ? (sugCadVeche(d.caderi, acum) ? "LISTĂ VECHE (colectorul n-a mai trimis din " + sugCadZi(d.caderi.zi) + ") · " : "") + "ziua UTC " + sugCadZi(d.caderi.zi) + ": " + sugCate(d.caderi.nE || 0, "cădere nouă", "căderi noi") + " de −25% pe Binance, " + (d.caderi.pionexLipsa ? "lista Pionex n-a venit (nu știu care sunt pe Pionex)" : (d.caderi.nPionex || 0) + " și pe Pionex") + (d.caderi.nA ? ", " + d.caderi.nA + " cu spălare de levier" : "") + (d.caderi.incomplet ? " · date incomplete (ziua nu intră în probă)" : "") + (d.caderi.inainteDeProba ? " · ziua de dinaintea probei (arătată, nu intră în urmărire)" : "") + " · cel mult 10, după lichiditate · fapte, nu semnal" : "Lista vine o dată pe zi (după 8:00) din colector: căderile de ieri pe Binance (prima zi la −25% sub maximul pe 30 de zile), doar monedele care sunt și pe Pionex.",
    osc: d.oscilo && d.oscilo.zi ? (oscVeche(d.oscilo, acum) ? "LISTĂ VECHE (colectorul n-a mai trimis din " + sugCadZi(d.oscilo.zi) + ") · " : "") + "ziua UTC " + sugCadZi(d.oscilo.zi) + " · " + (d.oscilo.nO || 0) + " din " + sugCate((d.oscilo.nO || 0) + (d.oscilo.nR || 0), "monedă", "monede") + " (primele 100 Pionex după volum) stau de 14 zile într-un canal de ±5–10%" + ((d.oscilo.nO || 0) > (d.oscilo.lista || []).length ? " · arătate primele " + (d.oscilo.lista || []).length + ", după oscilări" : "") + (d.oscilo.incomplet ? " · date incomplete" : "") + (d.oscilo.tarziu ? " · notată târziu (nu intră în urmărire)" : "") + " · pe istoric gridul pe canal a pierdut · fapte, nu semnal" : "Lista vine o dată pe zi (după 00:30 UTC, adică 02:30 iarna / 03:30 vara, ora României) din colector: monedele din primele 100 Pionex care stau de 14 zile într-un canal de ±5–10% și oscilează prin el (proba din 17.11).",   // v100.353
    dir: d.directie && d.directie.zi ? (sugDirVeche(d.directie, acum) ? "LISTĂ VECHE (colectorul n-a mai trimis din " + sugCadZi(d.directie.zi) + ") · " : "") + "ziua UTC " + sugCadZi(d.directie.zi) + " · primele 10 monede Pionex după volum, cu direcția pe 7 zile a două reguli (M1 momentum, M2 combinat)" + (d.directie.incomplet ? " · date incomplete" : "") + " · pe istoric n-au nimerit mai des decât întâmplarea · fapte, nu semnal" : "Lista vine o dată pe zi (după 8:00) din colector: primele 10 monede Pionex după volum, cu direcția pe 7 zile a două reguli fixate înainte (proba din 07.11)." };   // v100.311
  var trendV = T && Array.isArray(T.top) && T.top.length ? sugTrendNota(T, acum).vechiHtml : "";
  var titlu = { porn: an.nu ? "🤖 Boți · candidatele din clasament (azi nu pornesc)" : null, revEU: eu ? "📈 Acțiuni EU (DAX, CAC, AEX + ale tale) · " + jud(eu) + " · 🔁 Pe revenire" : null };   // v100.293 (02.11): fără numărătoarea turei sugActiuni.us pe titlul US - listele ei (urcare, revers, gap) au fost scoase pe 01.11; lista de revenire vine din tura Idei, iar numărătoarea ei e sub titlu
  var gol = { cad: d.caderi && d.caderi.zi ? (d.caderi.pionexLipsa ? "Lista Pionex n-a venit la tura de azi: căderile de pe Binance sunt numărate mai sus, dar nu știu care sunt și pe Pionex." : "În ziua UTC " + sugCadZi(d.caderi.zi) + " nicio monedă de pe Pionex n-a trecut pentru prima dată de −25% sub maximul pe 30 de zile.") : "aștept tura de la 8:00",
    osc: d.oscilo && d.oscilo.zi ? "În ziua UTC " + sugCadZi(d.oscilo.zi) + " nicio monedă din primele 100 Pionex n-a stat 14 zile într-un canal de ±5–10% cu cel puțin 6 treceri prin centru." : "aștept tura de după 00:30 UTC (02:30 iarna / 03:30 vara, ora României)",   // v100.353
    dir: d.directie && d.directie.zi ? (d.directie.pionexLipsa ? "Lista Pionex n-a venit la tura de azi: nu știu care monede sunt și pe Pionex." : "În ziua UTC " + sugCadZi(d.directie.zi) + " nicio monedă Pionex n-a avut toate datele (bare, volum, funding).") : "aștept tura de la 8:00" };   // v100.308; v100.311 dir
  sub.mbot = sugMbotSub(d, acum); gol.mbot = sugMbotGol(d, acum);   /* v100.395 */
  sub.trp = sugTrpSub(d, acum); gol.trp = sugTrpGol(d);   /* v100.403 */
  return SUG_GRUPURI.filter(function (g) { return vedere == null || sugInVedere(g[0], vedere); }).map(function (g) { var V = sugVerdictEt(g[0], d); return { k: g[0], titlu: titlu[g[0]] || g[1], verdict: V[0], verdictC: "sugVerdict-" + V[1], sub: sub[g[0]], subHtml: g[0] === "trend" && trendV ? trendV + sugEsc(sub[g[0]]) : "", gol: gol[g[0]] || "" }; });
}
// v100.312: locul = poziția în lista robotului (ordonată), nu `rang` - acela e procentilul din ~600 (0,0017 ⇒ pagina scria „locul 1.0017064846416381 din 20”)
function sugRap(n) { return n === 0 ? "azi" : n === 1 ? "mâine" : "în " + sugCate(n, "zi", "zile"); }
function sugTrendLoc(T, t) { var L = T && Array.isArray(T.top) ? T.top : [], i = L.indexOf(t); return (i >= 0 ? i + 1 : "—") + " din " + (L.length || 20); }
// v100.344 (auditul 16.11, 🔴): bilanțul lipsă sau de formă necunoscută se spune ca atare - „0 zile cu rezultat” ascundea o lună de bilanțuri aruncate
function sugTrendBilant(b) {
  if (!b) return "bilanțul robotului lipsește";
  if (b.forma) return "bilanțul robotului are o formă necunoscută (nu-l citesc)";
  var P1 = function (v) { return v == null || !isFinite(v) ? "—" : (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(1).replace(".", ",") + "%"; };   // robotul scrie procente (−18,59)
  return sugCate(b.n20 || 0, "zi", "zile") + " cu rezultat" + (b.ferestre20 != null ? " (" + sugCate(b.ferestre20, "fereastră", "ferestre") + " de 20 z)" : "")
    + (b.diferenta20 && b.diferenta20.medie != null && (b.n20 || 0) > 0 ? ", " + P1(b.diferenta20.medie) + " vs alte acțiuni" : "") + (b.verdict ? " · " + b.verdict : "");
}
function sugTrendProba(T) { var conc = T && T.concentrare; return "proba: " + sugTrendBilant(T && T.bilant) + (conc ? " · " + conc.n + " din 20 în " + sugSectorRo(conc.sector) + ": un singur pariu" : ""); }
// v100.344: sectoarele robotului (în engleză) în română, ca pe lista Sectoarelor
var SUG_SECT_RO = { "Technology": "Tehnologie", "Health Care": "Sănătate", "Healthcare": "Sănătate", "Financials": "Financiar", "Finance": "Financiar", "Energy": "Energie", "Industrials": "Industrie", "Consumer Discretionary": "Consum ciclic", "Consumer Staples": "Consum de bază", "Utilities": "Utilități", "Real Estate": "Imobiliare", "Basic Materials": "Materiale", "Materials": "Materiale", "Telecommunications": "Comunicații", "Communication Services": "Comunicații", "Necunoscut": "necunoscut" };
function sugSectorRo(s) { return SUG_SECT_RO[s] || String(s || ""); }
// v100.344 (🟡 auditul 16.11): data fiecărei liste la vedere și „VECHE” peste 30 de ore (luni dimineața „închiderea de ieri” era vineri)
var SUG_VECHE_MS = 30 * 3600000;
function sugZiRo(t) { var d = new Date(t); if (!isFinite(d.getTime())) return "—"; var p = function (n) { return String(n).padStart(2, "0"); }; return p(d.getDate()) + "." + p(d.getMonth() + 1); }
function sugVeche(la, acum) { return la > 0 && (acum || Date.now()) - la > SUG_VECHE_MS; }
// ultima ședință de bursă dinaintea zilei turei (YYYY-MM-DD): ziua lucrătoare de dinainte (sărbătorile bursei nu sunt știute aici)
function sugInchidere(zi) { var m = String(zi || "").match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return null; var t = Date.UTC(+m[1], +m[2] - 1, +m[3]); do { t -= 86400000; } while ([0, 6].indexOf(new Date(t).getUTCDay()) >= 0); var d = new Date(t), p = function (n) { return String(n).padStart(2, "0"); }; return p(d.getUTCDate()) + "." + p(d.getUTCMonth() + 1); }
function sugZiDin(la) { if (!(la > 0)) return ""; try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest" }).format(new Date(la)); } catch (e) { return ""; } }
function sugDataLista(la, zi, acum) { var z = zi || sugZiDin(la), inc = sugInchidere(z); return (sugVeche(la, acum) ? "VECHE, din " + sugZiRo(la) + " · " : "tura din " + sugZiRo(la) + " · ") + (inc ? "închiderea din " + inc : ""); }
// v100.190-192 (păstrate): nota robotului - EOD, regim, concentrarea, proba (ferestre de 20 z, diferența față de alte acțiuni, t-ul, ABATEREA), au intrat / au ieșit,
// raportările; vechimea = zile de bursă NY de la EOD până azi, minus una (EOD de ieri = proaspăt); de la 2 ⇒ VECHI (robotul n-a publicat)
function sugTrendNota(x, acum) {
  if (!x || !x.dataUltimei) return { text: "", vechime: 0 };
  var P1 = function (v) { return v == null || !isFinite(v) ? "—" : (v >= 0 ? "+" : "−") + Math.abs(v * 100).toFixed(1).replace(".", ",") + "%"; };
  var ziNY = function (t) { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t)); };
  var regim = !!(x.regim && x.regim.peste), b = x.bilant;
  var vechime = (function () { var a = Date.parse(x.dataUltimei + "T12:00:00Z"), z = Date.parse(ziNY(acum) + "T12:00:00Z"); if (!(a > 0) || !(z > a)) return 0; var n = 0; for (var t = a + 86400000; t <= z; t += 86400000) { var w = new Date(t).getUTCDay(); if (w !== 0 && w !== 6) n++; } return Math.max(0, n - 1); })();
  var nota = "EOD " + x.dataUltimei + " · regim " + (regim ? "pornit" : "OPRIT") + (x.concentrare ? " · " + x.concentrare.n + " din 20 " + x.concentrare.sector + " — un singur pariu" : "")
    + " · proba: " + sugTrendBilant(b) + (b && !b.forma && b.t20 != null ? ", t " + String(b.t20.toFixed(1)).replace(".", ",") + " („probat” cere t > 3,2 pe ≥ 12 ferestre)" : "") + (b && b.abatere && b.abatere.atinsa ? " · ABATERE: media " + P1(b.abatere.medie / 100) + " sub pragul scris înainte " + P1(b.abatere.prag / 100) : "")
    + (x.intrari && x.intrari.length ? " · au intrat: " + x.intrari.join(", ") : "") + (x.iesiri && x.iesiri.length ? " · au ieșit: " + x.iesiri.map(function (e) { return e.s; }).join(", ") : "") + (x.raportari !== "finnhub" ? " · raportările neverificate (robotul fără cheie)" : "");
  return { text: nota, vechime: vechime, vechiHtml: vechime >= 2 ? '<b class="sugTrendVechi">VECHI de ' + sugEsc(sugCate(vechime, "zi", "zile")) + ' de bursă — robotul n-a publicat</b> · ' : "" };
}
// toate rândurile, în ordinea paginii; fiecare știe lista lui, cifrele regulii și avertismentele („Înainte să intri”)
function sugRanduri(d, acum, vedere) {   // v100.312: cu `vedere`, doar rândurile grupurilor ei
  d = d || {}; var l = [], an = sugAziNu();
  var porn = typeof Idei === "undefined" || !d.clasament ? [] : Idei.ideiBoti(d.clasament, [], 5);   /* v100.306 (I-824): nici pauza nu mai golește lista */
  porn.forEach(function (x) {
    var s = sugScurt(x.simbol || x.moneda), pd = sugDirPanda(d, s), D = SUG_DIR[x.dir] ? x.dir : null, av = [], rg = x.regim || {};
    if (an.nu) av.push("Azi nu: " + an.motiv + ". Lista e de privit, nu de pornit.");
    if (x.fNecitit) av.push("Funding-ul n-a putut fi citit: ordinea e doar după scor pentru ea, fără costul de funding.");
    else if (x.fNecerut) av.push("Funding-ul n-a fost cerut încă (colectorul îl aduce, la fiecare oră, pentru candidații lichizi): ordinea e doar după scor pentru ea.");   // v100.344
    if (x.volum != null && x.volum < 1e6) av.push("Lichiditate mică: " + sugMil(x.volum) + ", sub pragul de 1 M. La un grid, ordinele tale sunt o parte vizibilă din piață: alunecare și umpleri parțiale.");
    if (pd && ((x.dir === "short" && pd.dir === "SUS") || (x.dir === "long" && pd.dir === "JOS"))) av.push("Direcțiile nu se pun de acord: pe 4h+1z trendul e " + x.dir + ", pe 84 de zile moneda e " + pd.dir + (pd.zile != null ? " de " + sugCate(pd.zile, "zi", "zile") : "") + ". Botul s-ar înclina contra mișcării lungi.");
    // v100.293 (02.11): mr = mișcarea de azi pe 24 h / pragul ei de „mișcare mare” (GridCalcul.miscareMare(...).r; pragul = percentila 90 a mișcărilor
    // ei pe o zi), trimis de colector de la v101.160; pragul în procente = |s24h| / mr. Înainte (v100.292) se compara r24h - un RAPORT față de
    // obișnuit - cu un procent, iar pragul nu ajungea pe pagină: avertismentul nu putea apărea.
    var mr = rg.mr, s24 = rg.s24h;
    if (mr != null && isFinite(mr) && mr >= 0.8 && !rg.miscare) av.push(s24 != null && isFinite(s24) && mr > 0 ? "Pe 24 h s-a mișcat " + sugPctZ(s24) + ": aproape de pragul ei de „mișcare mare” (" + sugPr(Math.abs(s24) / mr) + ", percentila 90 a mișcărilor ei pe o zi)." : "Mișcarea pe 24 h e la " + Math.round(mr * 100) + "% din pragul ei de „mișcare mare” (percentila 90 a mișcărilor ei pe o zi).");
    l.push({ k: "porn:" + s, grup: "porn", tip: "moneda", aziNu: !!an.nu, s: s, tk: s + "_USDT_PERP", nume: "", dir: D ? "4h+1z " + SUG_DIR[D] + (SUG_TARIE[x.tarie] ? " · " + SUG_TARIE[x.tarie] : "") : "", dirC: D || "", pret: sugPandaPret(x.pret), avert: av, x: x, pd: pd,
      sub: (x.net7 != null ? "7 z ~" + sugPctZ(x.net7) + (x.fNecerut ? " (funding necerut încă)" : x.fNecitit ? " (funding necitit)" : " (funding " + sugPctZ(x.f7, Math.abs(x.f7 * 100) >= 0.095 ? 1 : 2) + ")")   /* v100.396 (proba de telefon): o zecimală; două doar sub 0,1% */ + " · " : "") + sugInLista(d, s, acum) + "interval " + sugPr(x.latime) + (sugIntervalPret(x) ? " (" + sugIntervalPret(x) + ")" : "") + " · " + sugPr(x.profitGrila, 2) + " net pe grilă · ~" + Math.round(x.traversariZi || 0) + " treceri pe zi · " + sugMil(x.volum) + (pd ? " · 84 z " + pd.dir : "") });
  });
  l = l.concat(sugMbotRanduri(d, acum));   /* v100.395: monedele de bot direcțional */
  // v100.308: căderile de ieri pe monedele Pionex (în probă) - faptele pe rând, avertismentele în „Înainte să intri”
  var cd = d.caderi;
  (cd && Array.isArray(cd.lista) ? cd.lista : []).forEach(function (x) {
    var s = sugScurt(x.s), av = [], et = sugCadEtichete(x);
    av.push("Pe istoric (6.932 de căderi pe Binance, 2022–2026, cu monedele delistate), după 7 zile moneda a făcut cam cât piața: mediana −1,6% față de ea, 40% pe plus. Mai multe pierderi mici decât câștiguri; niciuna dintre regulile A / B / C n-a trecut.");
    if (x.A === true) av.push("Spălare de levier (OI " + sugPctZ(x.oi) + " în 3 zile, funding negativ): pe istoric, plusul acestui grup a venit din câteva cazuri cu funding extrem (delistări, strângeri de short), nu din preț; fără ele, cam cât piața.");
    if (x.f72 != null && isFinite(x.f72) && x.f72 <= -0.001) av.push("Funding foarte negativ (" + sugPctZ(x.f72, 3) + " pe decontare, media pe 72 h): o strângere de shorturi sau o delistare în curs; pe Pionex funding-ul e altul.");
    if (x.B === "singura") av.push("A căzut singură: BTC explică " + (x.bs != null && isFinite(x.bs) ? sugPc(Math.max(0, Math.min(1, 1 - x.bs))) : "puțin") + " din cădere. Caută întâi cauza (deblocare de tokeni, hack, delistare).");
    if (x.vol != null && x.vol < 20e6) av.push("Lichiditate mică: " + sugMil(x.vol) + " pe Binance (mediana pe 30 de zile); pe Pionex e mai mică. Ordinele tale se văd în piață.");
    if (cd.incomplet) av.push("Ziua are date incomplete (prea puține monede citite): nu intră în probă.");
    l.push({ k: "cad:" + s, grup: "cad", tip: "moneda", s: s, tk: String(x.s || ""), nume: "", dir: et, dirC: "", pret: sugPandaPret(x.c / (x.mult > 1 ? x.mult : 1)), avert: av, x: x,   /* revizia 07.11: 1000PEPE ⇒ prețul unui PEPE, ca pe Pionex */
      sub: sugPctZ(-x.cadere, 0) + " de la maximul pe 30 z" + (x.oi != null ? " · OI " + sugPctZ(x.oi, 0) + " în 3 z" : "") + (x.f72 != null ? " · funding " + sugPctZ(x.f72, 3) : "") + " · " + sugMil(x.vol) + " (locul " + (x.rang || "—") + ")" });
  });
  // v100.311: direcția pe 7 zile (în probă) - direcțiile pe rând, calibrarea istorică și contradicțiile în „Înainte să intri”
  var dd = d.directie;
  (dd && Array.isArray(dd.lista) ? dd.lista : []).forEach(function (x) {
    var s = sugScurt(x.s), av = [], cb = sugDirCalib(x.P2, dd.istoric);
    av.push("Pe istoric (124 de săptămâni, 06.2024 – 10.2026, ~217 monede pe săptămână), nici M1, nici M2 n-au nimerit direcția pe 7 zile mai des decât întâmplarea după cost (M1 50,5%, M2 51,2%)." + (cb ? " Probabilitățile M2 nu se țin pe istoric: când a spus ~" + sugPc(cb[0]) + " „sus”, a urcat " + sugPc(cb[1]) + " din cazuri." : ""));
    if (x.s1 !== x.s2) av.push("Cele două reguli se contrazic azi (M1 " + sugDirSag(x.s1) + ", M2 " + sugDirSag(x.s2) + ").");
    if (x.fund != null && isFinite(x.fund) && Math.abs(x.fund) >= 0.0005) av.push("Funding mare (" + sugPctZ(x.fund, 3) + " pe decontare, media pe 72 h): mulți pe levier într-o parte; pe Pionex funding-ul e altul.");
    l.push({ k: "dir:" + s, grup: "dir", tip: "moneda", s: s, tk: String(x.s || ""), nume: "", dir: "M1 " + sugDirSag(x.s1) + " · M2 " + sugDirSag(x.s2), dirC: "", pret: sugPandaPret(x.c / (x.mult > 1 ? x.mult : 1)), avert: av, x: x,
      sub: "P sus: M1 " + sugPc(x.P1) + " · M2 " + sugPc(x.P2) + " · 28 z " + sugPctZ(x.r28, 0) + " · BTC " + (x.btcEma < 0 ? "sub" : "peste") + " EMA50" });
  });
  // v100.353: Oscilo (în probă) - canalul pe rând, istoricul și lichiditatea în „Înainte să intri”
  var oo = d.oscilo;
  (oo && Array.isArray(oo.lista) ? oo.lista : []).forEach(function (x) {
    if (!(x && x.c > 0 && x.h > 0)) return;
    var s = sugScurt(x.s), av = ["Pe istoric gridul pus pe canal a pierdut −2,7% în 7 zile (pe celelalte monede −1,2%): în 3 din 4 cazuri canalul se sparge și stopul mănâncă grilele. Nu e un bot de pornit: lista e de urmărit."];
    if (x.poz != null && isFinite(x.poz) && Math.abs(x.poz) >= 0.7 * x.h) av.push("Prețul e lângă marginea " + (x.poz > 0 ? "de sus" : "de jos") + " a canalului (" + sugPctZ(x.poz) + " față de centru, marginea la ±" + sugPr(x.h) + ").");
    if (x.vol != null && x.vol < 1e6) av.push("Lichiditate mică: " + sugMil(x.vol) + ", sub pragul de 1 M. La un grid, ordinele tale sunt o parte vizibilă din piață.");
    if (oo.incomplet) av.push("Ziua are date incomplete (prea puține monede citite): nu intră în urmărire.");
    if (oo.tarziu) av.push("Lista a fost notată târziu (colectorul n-a mers la 00:30 UTC): o arăt, dar ziua nu intră în urmărire.");
    l.push({ k: "osc:" + s, grup: "osc", tip: "moneda", s: s, tk: String(x.s || ""), nume: "", dir: "±" + sugPr(x.h), dirC: "", pret: sugPandaPret(x.pret), avert: av, x: x,
      sub: "canal " + sugPandaPret(x.c * (1 - x.h)) + " – " + sugPandaPret(x.c * (1 + x.h)) + " · " + sugCate(x.trav, "trecere", "treceri") + " prin centru în 14 zile · acum " + sugPctZ(x.poz) + " față de centru" + (x.vol != null ? " · " + sugMil(x.vol) : "") });
  });
  var ai = d.idei && d.idei.idei, eu = d.sugActiuni && d.sugActiuni.sugestii && d.sugActiuni.sugestii.eu;
  var rev = function (x, piata) {
    var s = sugSim(x), av = [], ist = x.istoric, P = piata === "EU" ? sugPretEU : sugUsd;
    if (x.zileDeLaMin != null && x.zileDeLaMin <= 5) av.push("Revenirea are doar " + sugCate(x.zileDeLaMin, "zi", "zile") + ": prima săptămână de după un minim e cea mai zgomotoasă.");
    if (x.cadere >= 0.8) av.push("Cădere de " + sugPctZ(-x.cadere, 0) + " de la maxim: o firmă în pericol, nu o corecție.");
    av.push("Istoricul paginii intră la închiderea zilei semnalului și nu scade costul: cifrele lui sunt mai bune decât ce prinzi la deschiderea de după.");
    l.push({ k: "rev" + piata + ":" + s, grup: "rev" + piata, tip: "actiune", s: s, tk: x.ticker || s + "_US_EQ", nume: piata === "EU" ? "EU" : "", dir: "revine", dirC: "neutru", pret: P(x.pret), avert: av, x: x,
      sub: sugPctZ(-x.cadere, 0) + " de la maxim, revine · " + sugPctZ(x.deLaMin, 0) + " de la minim" + (x.zileDeLaMin != null ? " (" + sugCate(x.zileDeLaMin, "zi", "zile") + ")" : "") + " · stop " + P(x.stop) + " · țintă " + P(x.tinta) + (ist && ist.n ? " · " + sugCate(ist.n, "trade al tău", "trade-uri ale tale") + ", " + ist.pePlus + " pe plus, " + (typeof TextRo !== "undefined" && TextRo.lei ? TextRo.lei(ist.total, true) : (ist.total >= 0 ? "+" : "−") + Math.abs(Math.round(ist.total)) + " lei") : "") });
  };
  (ai && Array.isArray(ai.reveniri) ? ai.reveniri : []).forEach(function (x) { rev(x, "US"); });
  (eu && Array.isArray(eu.revine) ? eu.revine : []).forEach(function (x) { rev(x, "EU"); });
  var S = d.sectoare;
  (S && Array.isArray(S.sectoare) ? S.sectoare : []).forEach(function (sec) {
    (sec.top || []).forEach(function (t, i) {
      var av = [];
      if (t.r3 >= 1.5) av.push(sugPctZ(t.r3, 0) + " în 3 luni: verifică seria (un salt într-o zi, nu un trend).");
      if (t.max52 > -0.005) av.push("La maximul pe un an: intrarea e în vârf; stopul care urcă e tot ce te apără.");
      l.push({ k: "sect:" + t.s, grup: "sect", tip: "actiune", s: t.s, tk: t.s + "_US_EQ", nume: String(t.nume || "").slice(0, 28) + " · " + sec.ro + " " + sec.etf + " · din " + sec.n + " · " + (i + 1) + "/" + (sec.top || []).length, dir: "trend sus", dirC: "long", pret: sugUsd(t.pret), avert: av, x: t, sec: sec,
        sub: "3 luni " + sugPctZ(t.r3, 0) + " · 6 luni " + sugPctZ(t.r6, 0) + " (sectorul: " + sugPctZ(t.r6 - t.peste6, 0) + ") · " + (t.max52 > -0.005 ? "la maximul pe un an" : sugPctZ(t.max52, 0) + " de la maximul pe un an") });
    });
  });
  var T = d.trend12, conc = T && T.concentrare;
  (T && Array.isArray(T.top) ? T.top : []).forEach(function (t) {
    var av = [];
    if (conc && t.sector === conc.sector) av.push(conc.n + " din cele 20 sunt în " + sugSectorRo(conc.sector) + ": lista e un singur pariu pe sector, nu 20.");
    var rap = t.raporteaza && t.raporteaza.d ? Math.round((Date.parse(t.raporteaza.d + "T12:00:00Z") - Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(acum || Date.now())) + "T12:00:00Z")) / 86400000) : null;
    if (t.salt && t.salt.pct >= 0.5) av.push("Salt " + sugPctZ(t.salt.pct) + " într-o zi (" + sugCadZi(t.salt.d) + "): verifică seria (split, știre), nu e trend.");
    if (rap != null && rap >= 0) av.push("Raportează " + sugRap(rap) + " (" + sugCadZi(t.raporteaza.d) + "): prețul poate sări 10–20% într-o noapte.");
    l.push({ k: "trend:" + t.s, grup: "trend", tip: "actiune", s: t.s, tk: t.s + "_US_EQ", nume: String(t.nume || "").slice(0, 28) + " " + sugSectorRo(t.sector) + " · 12-1 " + sugPctZ(t.m12) + " · 60 z " + sugPctZ(t.r60) + (rap != null && rap >= 0 ? " · raportează " + sugRap(rap) : "") + (t.salt && t.salt.pct >= 0.5 ? " · salt " + sugPctZ(t.salt.pct) + " într-o zi" + (t.salt.d ? " (" + sugCadZi(t.salt.d) + ")" : "") + " — verifică seria" : ""), dir: "", dirC: "", pret: sugUsd(t.pret), avert: av, x: t,
      sub: "6 luni, fără ultima " + sugPctZ(t.m6, 0) + " · locul " + sugTrendLoc(T, t) });
  });
  l = l.concat(sugTrpRanduri(d, acum));   /* v100.403: rândurile trp la coada lui sugRanduri (design §10); pe ecran se grupează după r.grup, iar rândul ales implicit (:522) rămâne cel de azi */
  return vedere == null ? l : l.filter(function (r) { return sugInVedere(r.grup, vedere); });
}
// fișa unui rând: celulele, de ce e în listă, regula, cum a mers (dovada paginii + urmărirea înainte, întregi), ce faci
function sugFisa(r, d, acum) {
  d = d || {}; if (!r) return null;
  var V = sugVerdictEt(r.grup, d), f = { k: r.k, lista: (SUG_GRUPURI.filter(function (g) { return g[0] === r.grup; })[0] || [])[1] || "", verdict: V[0], verdictC: "sugVerdict-" + V[1], s: r.s, nume: r.nume, sub: r.sub, pret: r.pret, avert: r.avert.slice(), cele: [], dovada: [], actiuni: [], motiv: "", regula: "", pretNota: "", actNota: "" };
  var x = r.x, sm = d.sugMonede && d.sugMonede.sugestii, urmP = sugUrmPorn(sm).nou, R = typeof Reveniri !== "undefined" ? Reveniri : null, bz = typeof Busola !== "undefined" && Busola.adresaBusola ? Busola.adresaBusola({ simbol: r.s, tf: "4h" }) : null;
  if (r.grup === "porn") {
    f.pretNota = "din clasament" + (d.clasament && d.clasament.la ? ", la " + sugOra(d.clasament.la, acum) : "");
    f.cele = [{ et: "Interval", v: sugPr(x.latime), sub: (sugIntervalPret(x) ? sugIntervalPret(x) + " · " : "") + "lățimea gridului propus, de jos până sus" }, { et: "Net pe grilă", v: sugPr(x.profitGrila, 2), sub: "după comisionul de maker" }, { et: "Treceri pe zi", v: "~" + Math.round(x.traversariZi || 0), sub: "estimare" }, { et: "Grile", v: String(x.grile || "—"), sub: "pasul " + sugPr(x.pas, 2) }, { et: "Volum", v: sugMil(x.volum), sub: x.volum < 1e6 ? "sub 1 M" : "" }, { et: "Mișcarea pe 24\u00a0h", v: sugMis(x.regim).v, sub: sugMis(x.regim).sub }].concat(x.net7 != null ? [{ et: "Câștig estimat 7 z", v: sugPctZ(x.net7), sub: "7 × scor ± funding · estimare" }, { et: "Funding 7 z", v: x.fNecerut ? "necerut încă" : x.fNecitit ? "necitit" : sugPctZ(x.f7, 2), sub: "rata din ultimele 7 zile; plus = plătesc long-urile" }] : []);
    f.motiv = "Moneda e „candidat”: fără mișcare mare în ultimele 24 h, din primele 100 PERP după volum, cu cel puțin 1 M USDT/zi, ordonată după câștigul estimat pe 7 zile (7 × scor - scorul = câștig net pe grilă × treceri / grile -, cu funding-ul pe 7 zile scăzut pe jumătate din sumă) și aleasă cu cel mult 2 pe aceeași direcție. " + (SUG_DIR[x.dir] ? "Direcția 4h+1z: " + x.dir + (x.tarie ? " (" + x.tarie + ")" : "") : "Clasamentul n-are încă direcția") + (r.pd ? "; pe 84 de zile: " + r.pd.dir : "") + ".";
    f.regula = "Regula (de la 16.11; grid-clasament.js + idei.js): fără mișcare mare pe 24 h; volum ≥ 1 M USDT/zi; câștigul estimat pe 7 zile = 7 × scor − s × funding-ul pe 7 zile × 0,5 (s = +1 long, −1 short, 0 neutru); cel mult 2 pe aceeași direcție (restul ar fi același pariu). Un filtru (liniște, interval, treceri), nu o predicție; costurile sunt cele cunoscute acum: scorul singur e o trăsătură a monedei pe 83 de zile, iar ordinea lui între primele ~15 e zgomot (auditul din 16.11). Fișa îți dă setările și proba pe moneda ta.";
    var urmV2 = sugUrmPorn(sm).vechi, urmT = sugUrmPorn(sm).tot;   /* v100.405 (I-995): + toată lista, nota porn2 și „se contrazic” */
    f.dovada = ["Regula de la 16.11 (după costurile de acum): " + (urmP && urmP.n ? urmP.text : "urmărirea (la 7 zile fixe, pe zile, față de piața din aceleași zile, după cost) începe cu tura de mâine."), SUG_NOTA_PORN2]
      .concat(urmT ? ["Toată lista (top 100 Pionex): " + sugTotEt(urmT.vf)[0] + " · " + sugTotCorp(urmT) + ". Rangul unei notări = locul monedei printre celelalte monede ale coșului zilei (primele 100 de perpetue Pionex după volum, fără acțiuni și stabile), pe direcția ei, la 7 zile, după 0,1%: 0,50 = ca o monedă oarecare, 1 = cea mai bună."] : [])
      .concat(urmT && sugContrazic(urmP && urmP.vf, urmT.vf) ? ["Se contrazic: " + sugContrazicText(urmP.vf, urmT.vf) + "."] : [])
      .concat(urmT && sugAcordFisa(urmT.acord) ? [sugAcordFisa(urmT.acord)] : [])   /* v100.406: acordul surselor */
      .concat(urmV2 && urmV2.n ? ["Regula veche (ordinea după scor, până la 16.11): " + urmV2.text] : []).concat([
      "Auditul din 01.11, pe cei 941 de boți ai tăi judecați la pornire: „candidat” față de „de evitat” −0,7 pp în aceleași zile (45 de zile, t −1,1); treimea de sus a scorului: mediana +0,5%, cea de jos +1,1%. Filtrul lasă 89 din 100 de monede; scorul nu ține cont de funding și de comisionul de la pornire.",
      "Gridul îngust urmărit pe aceste monede (auditul din 01.11): −0,8% pe fereastră, pe plus în 11 din 31 de zile. Verdict: n-am aflat; ordinea după scor e un indiciu că nu ajută - de aceea, de la 16.11, ordinea e după costurile de acum. Urmărirea de mai sus amestecă până la 16.11 regula veche (ordinea după scor).",
      sugProbaGridText(d.probaGrid),
      (R && R.TEXT_SUPRAVIETUITORI_MONEDE ? R.TEXT_SUPRAVIETUITORI_MONEDE : "Doar monedele care sunt azi pe Pionex: cifra iese mai bună decât a fost în realitate.")]);
    f.actiuni = [{ et: "Fișa gridului", c: "sugBtnPlin", act: "gridDeschideMonedaDir('" + sugCurat(r.s) + "','" + (SUG_DIR[x.dir] ? x.dir : "") + "')" }].concat(bz ? [{ et: "🧭 Busola, 4h", c: "", href: bz }] : []);
    f.actNota = "Fișa dă setările și proba pe moneda ta; Busola, imaginea pe 4h.";
  } else if (r.grup === "mbot") {   // v100.395: monedele de bot - direcție / revenire / range
    var M = MonedeBot, kv = sugMbotKv(d) || {}, P = M.PRAGURI, fl = r.fel || r.parte, et = M.eticheta(fl, x), vo = x.oi > 0 ? x.vol / x.oi : null, pb = M.probabil(x);
    var acumV = !x.parte ? "→ RANGE" : (x.parte === "short" ? "↓ JOS" : "↑ SUS") + (fl === "revenire" ? " · revine " + (x.parte === "short" ? "↑" : "↓") : "");
    f.pretNota = "ultimul preț pe Binance Futures, la tura de la " + sugOra(kv.la, acum) + (M.mult(x.sym) > 1 ? ", împărțit la " + (M.mult(x.sym) === 1000 ? "1.000" : "1.000.000") + " (contractul " + x.sym.replace(/USDT$/, "") + ")" : "");   /* auditul 26.11: 1000PEPE ⇒ prețul unui PEPE, ca pe Pionex */
    f.cele = [{ et: "Direcția acum", v: acumV, sub: M.acum(x).replace(/^Acum [^:]*: /, "") },
      { et: "Direcția probabilă, 7 z", v: pb ? (pb.invers ? "se întoarce " : "continuă ") + Math.round(pb.p * 100) + "%" : "—", sub: pb ? (pb.verdict === "nedovedit" ? "NEDOVEDIT (cam cât aruncatul banului)" : pb.verdict) + " · câștig mediu " + M.pct(pb.medie) + " · " + sugCate(pb.n, "caz", "cazuri") + " pe istoric" : fl === "revenire" ? "studiul n-a despărțit revenirile pe 3 zile: cifra lui nu se aplică aici" : "fără direcție pe 14 zile: studiul nu se aplică" },
      { et: "14 zile", v: M.pct(x.r14), sub: "cât de drept: ER " + M.zec(x.er14, 2) + " (0 = zig-zag, 1 = linie dreaptă), pe bare de 4 h" }, { et: "3 zile", v: M.pct(x.r3), sub: "ER " + M.zec(x.er3, 2) + (x.revine ? " · revine contra" : " · în aceeași parte") },
      { et: "Pe zi", v: M.pr(x.amp), sub: "amplitudinea medie (maxim − minim pe 24 h), 7 zile" }, { et: "Volum 24 h", v: M.mil(x.vol), sub: "Binance Futures" }, { et: "Open interest", v: M.mil(x.oi), sub: "volumul = " + M.zec(vo) + "× OI (junk peste " + P.volOiMax + "×)" },
      { et: "Funding", v: x.fund == null ? "—" : sugPctZ(x.fund, 3), sub: "pe decontare; plus = long-urile plătesc" }, { et: "PPST 1h", v: x.ppst1h ? x.ppst1h.dir : "—", sub: x.ppst1h ? "de " + sugCate(x.ppst1h.bare, "oră", "ore") + (M.linia(x.ppst1h) ? " · " + M.linia(x.ppst1h) : "") : "" },
      { et: "Spread", v: x.sprBp == null ? "—" : M.zec(x.sprBp) + " bp", sub: "listată de " + (x.zile ? sugCate(Math.round(x.zile), "zi", "zile") : "—") }];
    f.motiv = et + " #" + r.loc + ": pe 14 zile " + M.pct(x.r14) + " cu ER " + M.zec(x.er14, 2) + ", pe 3 zile " + M.pct(x.r3) + ", se mișcă " + M.pr(x.amp) + " pe zi, cu " + M.mil(x.vol) + " volum și " + M.mil(x.oi) + " OI - trece toate filtrele de monedă reală"
      + (fl === "range" ? "; fără direcție pe 14 zile ⇒ range (grid neutru)." : fl === "revenire" ? "; pe 14 zile merge drept, dar pe 3 zile s-a întors ⇒ revenire." : "; drept pe 14 zile și în aceeași parte pe 3 zile ⇒ direcție.");
    f.regula = "Regula (fixată 26.11, înainte de urmărire): contractele USDT perpetue de pe Binance Futures care sunt și pe Pionex PERP. Fără junk: volum ≥ " + M.mil(P.volMin) + " pe 24 h, OI ≥ " + M.mil(P.oiMin) + ", volumul cel mult " + P.volOiMax + "× OI-ul, listată de cel puțin un an, spread ≤ " + P.sprMaxBp + " bp. Agitată: cel puțin " + Math.round(P.ampMin * 100) + "% pe zi. Trei feluri: DIRECȚIE = |ER pe 14 zile| ≥ " + M.zec(P.erMin, 2) + " și pe 3 zile în aceeași parte (ordinea: |ER 14 z| + ER 3 z); REVENIRE = |ER 14 z| ≥ " + M.zec(P.erMin, 2) + ", dar pe 3 zile înapoi (ordinea: cât de drept revine); RANGE = |ER 14 z| sub " + M.zec(P.erMin, 2) + " (ordinea: amplitudinea). Cel mult " + P.nLista + " pe fiecare. Refăcută o dată pe oră.";
    f.dovada = [pb ? "Direcția probabilă: " + pb.text + "." : "Direcția probabilă: " + (fl === "revenire" ? "studiul n-a despărțit monedele care pe 3 zile s-au întors, deci cifra lui nu se aplică pe o revenire." : "moneda n-are o celulă în studiu (fără parte pe 14 zile)."),
      "Studiul direcției probabile (scripts/studiu-v100395-directie-probabila.mjs, regulile scrise înainte de rulare, 26.11.2026): " + M.rezumatStudiu() + ". Cele delistate lipsesc: la short cifra iese mai proastă decât a fost, la long mai bună.",
      sugMbotUrm(kv.urmarire, kv.n), sugMbotRegula(kv.regula), "Pe 26.11 (ziua în care a fost făcută lista), pe ultimele 24 h, cu regula ta Doar Short + stop 60% pe 1 minut, toate monedele lichide ieșeau pe minus după comision - și cele din listă. Lista alege moneda; câștigul botului îl decide intervalul și costul.",
      "Prețurile și volumele sunt ale Binance Futures (reperul pieței); pe Pionex prețul, funding-ul și lichiditatea diferă puțin."];
    f.actiuni = [{ et: "Fișa monedei", c: "sugBtnPlin", act: "gridDeschideMonedaDir('" + sugCurat(r.s) + "','" + (fl === "short" || fl === "long" ? fl : "") + "')" }].concat(bz ? [{ et: "🧭 Busola, 4h", c: "", href: bz }] : []);
    f.actNota = "Lista nu duce la Poartă și nu dă o sumă: alegi moneda, apoi botul îl pui tu în Pionex.";
  } else if (r.grup === "cad") {   // v100.308: căderile de ieri (în probă)
    var cd = d.caderi || {}, bsP = x.bs != null && isFinite(x.bs) ? Math.max(0, Math.min(1, 1 - x.bs)) : null;
    f.pretNota = "închiderea zilei UTC " + sugCadZi(cd.zi) + " pe Binance (00:00 UTC)" + (x.mult > 1 ? ", împărțită la " + (x.mult === 1000 ? "1.000" : "1.000.000") + " (contractul " + (x.b || "") + ")" : "");
    f.cele = [{ et: "De la maxim", v: sugPctZ(-x.cadere, 0), sub: "față de maximul închiderilor pe 30 de zile" }, { et: "Partea pieței", v: bsP == null ? "—" : sugPc(bsP), sub: "din cădere, explicată de BTC" + (x.beta != null ? " (β " + sugZec(x.beta) + ")" : "") }, { et: "OI pe 3 zile", v: x.oi == null ? "—" : sugPctZ(x.oi), sub: "contracte deschise, Binance" }, { et: "Funding 72 h", v: x.f72 == null ? "—" : sugPctZ(x.f72, 3), sub: "media pe decontare; minus = shorturile plătesc" }, { et: "Lichiditate", v: sugMil(x.vol), sub: "mediana pe 30 de zile, locul " + (x.rang || "—") }, { et: "Etichete", v: sugCadEtichete(x) || "—", sub: "A spălare · B piață / singură · C top 20" }];
    f.motiv = "În ziua UTC " + sugCadZi(cd.zi) + " a închis pentru prima dată la " + sugPctZ(-x.cadere, 0) + " sub maximul închiderilor pe 30 de zile." + (x.A === true ? " Căderea a venit cu spălare de levier (OI " + sugPctZ(x.oi, 0) + " în 3 zile, funding negativ)." : "") + (x.B === "piata" ? " Mai mult de jumătate din cădere o explică BTC." : x.B === "singura" ? " A căzut mai mult singură decât cu piața." : "") + (x.C ? " E printre primele 20 de monede după volum." : "");
    f.regula = "Regula probei din 07.11, fixată înainte de date: prima zi la ≥ 25% sub maximul închiderilor pe 30 de zile, pe monedele cu ≥ 90 de zile de istoric și ≥ 5 M USDT/zi pe Binance (pauză de 14 zile pe monedă). A = OI −10% în 3 zile și funding negativ; B = cât din cădere explică BTC (β pe 60 de zile); C = primele 20 după volum. Cel mult 10 pe zi, după lichiditate. Fapte, nu semnal.";
    f.dovada = ["Pe istoric (Binance 2022-01 … 2026-10, 6.932 de căderi pe 583 de monede, cu cele delistate), față de media monedelor din aceeași zi, după cost (0,2%) și funding: toate căderile −0,1% la 7 zile (mediana −1,6%, 40% pe plus); A (spălare) +1,1% la 3 zile, p 0,29 — tot plusul din 13 cazuri cu funding extrem; B (cu piața vs singură) nimic; C (top 20) +0,6%, p 0,72. Verdict: n-am aflat. Proba ar fi prins un efect de ~2% (A) sau ~2,5% (C) de 8–9 ori din 10.",
      sugCadUrm(cd),
      "Prețurile sunt ale Binance (reperul pieței); pe Pionex prețul și funding-ul diferă puțin. Nu e semnal de cumpărare: de aceea lista nu duce la Poartă și nu dă o sumă."];
    f.actiuni = [{ et: "Fișa monedei", c: "sugBtnPlin", act: "gridDeschideMonedaDir('" + sugCurat(r.s) + "','')" }].concat(bz ? [{ et: "🧭 Busola, 4h", c: "", href: bz }] : []);
    f.actNota = "În probă: fără Poartă și fără sumă. Fișa îți dă proba gridului pe monedă; Busola, imaginea pe 4h.";
  } else if (r.grup === "dir") {   // v100.311: direcția pe 7 zile (în probă)
    var dd2 = d.directie || {}, I = dd2.istoric || {}, sus = function (k) { return (x["s" + k] > 0 ? "▲ sus" : "▼ jos"); };
    f.pretNota = "închiderea zilei UTC " + sugCadZi(dd2.zi) + " pe Binance (00:00 UTC)" + (x.mult > 1 ? ", împărțită la " + (x.mult === 1000 ? "1.000" : "1.000.000") + " (contractul " + (x.b || "") + ")" : "");
    f.cele = [{ et: "M1 · momentum", v: sus("1"), sub: "P sus " + sugPc(x.P1) + " (pe istoric, cam ban) · semnul celor 28 de zile" }, { et: "M2 · combinat", v: sus("2"), sub: "P sus " + sugPc(x.P2) + " · regresia înghețată" },
      { et: "28 de zile", v: sugPctZ(x.r28, 0), sub: "în abateri: " + sugZec(x.z28) }, { et: "7 zile", v: sugZec(x.z7), sub: "saltul pe 7 zile, în abateri (σ pe 30 de zile)" },
      { et: "BTC", v: sugPctZ(x.btcEma, 0), sub: "față de EMA50 · 28 z în abateri: " + sugZec(x.btc28) }, { et: "Funding 72 h", v: sugPctZ(x.fund, 3), sub: "media pe decontare; plus = long-urile plătesc" }];
    f.motiv = "Pe ziua UTC " + sugCadZi(dd2.zi) + ": M1 (momentum pe 28 de zile, " + sugPctZ(x.r28, 0) + ") spune " + sus("1") + "; M2 („judecata mea” scrisă ca regulă: momentum, saltul pe 7 zile, BTC, funding, volum) spune " + sus("2") + ", cu " + sugPc(x.P2) + " „sus”." + (x.s1 !== x.s2 ? " Cele două se contrazic." : "");
    f.regula = "Regulile probei din 07.11, fixate înainte de cifre: primele 10 monede Pionex după mediana volumului pe 30 de zile pe Binance (≥ 90 de zile de istoric, ≥ 5 M USDT/zi). M1 = semnul randamentului pe 28 de zile. M2 = regresie logistică pe 6 intrări (z28, z7, BTC pe 28 de zile, BTC față de EMA50, funding pe 72 h, volumul pe 7 zile față de 30), potrivită pe 2022-01 … 2024-05 și înghețată. Rezultatul la 7 zile: s·randament − 0,2% − s·funding, și față de media pieței.";
    f.dovada = ["Pe istoric (Binance 2022–2026, cu monedele delistate; jumătatea a doua: 124 de săptămâni, 26.894 de perechi, ~217 monede pe săptămână), după cost și funding: M1 +0,1% pe săptămână pe direcția absolută (p 0,4), cam 0 față de piață; M2 +0,4% (p 0,3), față de piață −0,3% (adică costul de 0,2% plus funding-ul; brut, cam 0). Verdict: N-AM AFLAT pe trei întrebări; pe M2 față de piață regula a dat „merge invers”, dar e costul, nu o prezicere pe dos. Direcția absolută pe 124 de săptămâni nu se poate dovedi decât la un avantaj de peste 2% pe săptămână; probabilitățile M2 au ieșit mai proaste decât rata de bază.",
      sugDirUrm(dd2),
      "Prețurile sunt ale Binance (reperul pieței); pe Pionex prețul și funding-ul diferă puțin. Nu e semnal de cumpărare sau vânzare: de aceea lista nu duce la Poartă și nu dă o sumă."];
    f.actiuni = [{ et: "Fișa monedei", c: "sugBtnPlin", act: "gridDeschideMonedaDir('" + sugCurat(r.s) + "','')" }].concat(bz ? [{ et: "🧭 Busola, 4h", c: "", href: bz }] : []);
    f.actNota = "În probă: fără Poartă și fără sumă. Fișa îți dă proba gridului pe monedă; Busola, imaginea pe 4h.";
  } else if (r.grup === "osc") {   // v100.353: Oscilo (în probă)
    var od = d.oscilo || {}, jos = x.c * (1 - x.h), sus = x.c * (1 + x.h);
    f.pretNota = "închiderea ultimei bare de 1 h a zilei UTC dinainte de " + sugCadZi(od.zi) + " (Pionex)";
    f.cele = [{ et: "Canalul", v: sugPandaPret(jos) + " – " + sugPandaPret(sus), sub: "jos – sus, din închiderile pe 14 zile" }, { et: "Lățimea", v: "±" + sugPr(x.h), sub: "cea mai mare abatere de la centru, pe fiecare parte" },
      { et: "Centrul", v: sugPandaPret(x.c), sub: "mediana închiderilor de 1 h pe 14 zile" }, { et: "Treceri prin centru", v: String(x.trav), sub: "în 14 zile (cel puțin 6 = 3 oscilări întregi)" },
      { et: "Mișcarea netă", v: sugPr(x.net), sub: "de la prima la ultima închidere; cel mult jumătate din lățime" }, { et: "Acum", v: sugPctZ(x.poz), sub: "față de centru" }].concat(x.vol != null ? [{ et: "Volum", v: sugMil(x.vol), sub: "Pionex, pe 24 h" }] : []);
    f.motiv = "În ultimele 14 zile (până la ziua UTC " + sugCadZi(od.zi) + ") prețul a stat între " + sugPandaPret(jos) + " și " + sugPandaPret(sus) + " (±" + sugPr(x.h) + " în jurul centrului " + sugPandaPret(x.c) + ") și a trecut prin centru de " + x.trav + " ori, fără pantă (mișcarea netă " + sugPr(x.net) + ").";
    f.regula = OSC_REG;
    f.dovada = [OSC_IST, oscUrm(od), "Lista nu duce la Poartă și nu dă o sumă: pe istoric gridul pus pe canal n-a câștigat. Dacă vrei totuși un bot, Simulatorul grid îți arată ce dă pe moneda asta, cu stopul tău."];
    f.actiuni = [{ et: "Fișa gridului", c: "sugBtnPlin", act: "gridDeschideMonedaDir('" + sugCurat(r.s) + "','')" }].concat(bz ? [{ et: "🧭 Busola, 4h", c: "", href: bz }] : []);
    f.actNota = "În probă: fără Poartă și fără sumă. Fișa îți dă proba gridului pe monedă; Busola, imaginea pe 4h.";
  } else if (r.grup === "revUS" || r.grup === "revEU") {
    var ai = d.idei && d.idei.idei, eu = d.sugActiuni && d.sugActiuni.sugestii && d.sugActiuni.sugestii.eu, ist = x.istoric, P = r.grup === "revEU" ? sugPretEU : sugUsd, RA = sugRegRev(R);
    var zl = r.grup === "revEU" ? (d.sugActiuni && d.sugActiuni.sugestii || {}) : (ai || {}); f.pretNota = "închiderea din " + (sugInchidere(zl.zi || sugZiDin(zl.la)) || "—") + " (Yahoo)" + (r.grup === "revEU" ? ", în moneda bursei" : "");
    f.cele = [{ et: "De la maxim", v: sugPctZ(-x.cadere, 0), sub: "pe 60 de zile de bursă" }, { et: "De la minim", v: sugPctZ(x.deLaMin, 0), sub: x.zileDeLaMin != null ? "în " + sugCate(x.zileDeLaMin, "zi", "zile") : "" }, { et: "Stop propus", v: P(x.stop), sub: (x.pret > 0 ? sugPctZ(x.stop / x.pret - 1) + " de acum · " : "") + "1% sub minimul pe " + sugCate(RA.minZile, "zi", "zile") }, { et: "Țintă", v: P(x.tinta), sub: (x.pret > 0 ? sugPctZ(x.tinta / x.pret - 1) + " · " : "") + "vechiul maxim pe " + sugCate(RA.maxZile, "zi", "zile") + ", nu o prognoză" }].concat(ist && ist.n ? [{ et: "Istoricul tău", v: sugCate(ist.n, "trade", "trade-uri"), sub: ist.pePlus + " pe plus · " + (typeof TextRo !== "undefined" && TextRo.lei ? TextRo.lei(ist.total, true) : (ist.total >= 0 ? "+" : "−") + Math.abs(Math.round(ist.total)) + " lei") }] : []);
    f.motiv = "A scăzut " + sugPctZ(-x.cadere, 0) + " de la maximul pe 60 de zile de bursă și a urcat " + sugPctZ(x.deLaMin, 0) + " de la minim: prima revenire după cădere.";
    // v100.293 (02.11): regula întreagă - condițiile din reveniri.js (vechimea minimului, media pe 5 zile) + tăietura turelor (tura-idei, tura-sugestii-actiuni: cel mult 10)
    f.regula = "Regula (reveniri.js): cădere de cel puțin " + Math.round(RA.cadere * 100) + "% de la maximul pe " + sugCate(RA.maxZile, "zi", "zile") + " de bursă, apoi prețul urcat cu cel puțin " + Math.round(RA.revenire * 100) + "% de la minimul pe " + sugCate(RA.minZile, "zi", "zile") + "."
      + " Și: minimul e vechi de cel puțin " + sugCate(RA.vechimeZile, "zi", "zile") + ", iar prețul e peste media ultimelor " + sugCate(RA.medieZile, "zi", "zile") + "; cel mult 10 pe zi, cea mai mare cădere întâi" + (r.grup === "revEU" ? "; seriile în care prețul sare într-o zi de peste 3 ori, în sus sau în jos (pence ↔ lire, split), nu intră" : "") + "."
      + " Proba istorică: intrare la închiderea zilei semnalului, " + sugCate(RA.orizontZile, "zi", "zile") + " de bursă, fără cost.";
    var dov = r.grup === "revUS" ? (R && ai ? R.textDovada(ai.dovadaReveniri, "actiuni") : null) : (eu && eu.dovada && eu.dovada.revine ? eu.dovada.revine.text : null);
    f.dovada = [dov || "Istoricul se socotește la 8:00."];
    // v100.344 (auditul 16.11): urmărirea la orizont fix, față de reperul din aceleași zile (tura acțiunilor, de la 16.11); pe EU nu exista deloc
    var uR = sugUrmRev(d, r.grup === "revEU" ? "eu" : "us");
    f.dovada.push("Urmărit înainte la orizont fix (de la 16.11): " + (uR && uR.text ? uR.text : "începe cu tura de mâine, de la 8:00: fiecare semnal o dată, de la deschiderea de după el, 10 zile de bursă, față de " + (r.grup === "revEU" ? "Euro Stoxx 50 (EXW1)" : "QQQ") + " din aceleași zile, după 0,3%."));
    if (r.grup === "revUS") f.dovada.push(ai && ai.urmarireReveniri && ai.urmarireReveniri.text ? "Urmărirea veche (semnalele de cel puțin 14 zile, la prețul de azi, numărate pe semnal, fără comparație cu piața; după comision) - spune mai ales încotro a mers piața: " + ai.urmarireReveniri.text : "Urmărirea veche (la prețul de azi, fără piață) n-are încă cifre.", "Auditul din 01.11, numărat pe zile: −6,0% după cost la 10 zile, +0,5% față de QQQ (52 de intrări, 10 zile; peste QQQ în 7 din 10 zile). Verdict: n-am aflat.");
    else f.dovada.push("Verdictul urmăririi: " + sugVerdictEt("revEU", d)[0].toLowerCase() + " (se dă o singură dată, la 26 de ferestre care nu se suprapun).");   /* v100.346: calculat */
    f.dovada.push((R && R.TEXT_SUPRAVIETUITORI ? R.TEXT_SUPRAVIETUITORI + " " : "") + "Firmele sunt cele listate azi; cele care au căzut din listă lipsesc, deci istoricul e optimist.");
    // 🔴3 (revizia 01.11): Poarta construiește tickerul `SIMBOL_US_EQ` - pe EU ar deschide alt instrument (SAP ⇒ ADR-ul american, AIR ⇒ AAR Corp)
    f.actiuni = r.grup === "revEU" ? [] : [{ et: "Poarta Trading 212", c: "sugBtnPlin", act: "sugLaPoarta('" + sugCurat(r.s) + "')" }];
    f.actNota = r.grup === "revEU" ? "Poarta știe doar acțiunile US (tickerul _US_EQ, prețurile zilnice): pe EU ar deschide alt instrument. Planul îl pui în Trading 212 pe tickerul " + sugEsc(x.ticker || r.s) + "." : "Poarta îți dă planul, stopul, mărimea și ce se mișcă la fel cu ce ai deja.";
  } else if (r.grup === "sect") {
    var S = d.sectoare || {}, sec = r.sec || {}, ist2 = S.istoric || {}, i = Number(String(r.nume).match(/ (\d+)\/\d+$/) && String(r.nume).match(/ (\d+)\/\d+$/)[1]) || 1;
    f.pretNota = "închiderea din " + (sugInchidere(sugZiDin(S.la)) || "—");
    f.cele = [{ et: "3 luni", v: sugPctZ(x.r3, 0), sub: "față de sector " + sugPctZ(x.peste3, 0) }, { et: "6 luni", v: sugPctZ(x.r6, 0), sub: "față de sector " + sugPctZ(x.peste6, 0) }, { et: "De la maximul pe un an", v: x.max52 > -0.005 ? "la maxim" : sugPctZ(x.max52, 0), sub: "" }, { et: "Locul în sector", v: i + " din " + (sec.n || "—"), sub: "firme mari judecate" }];
    f.motiv = "Trend în sus (prețul peste media de 50 de zile, ea peste cea de 200) și printre cele mai puternice 3 din sectorul " + (sec.ro || "—") + " pe 3 și 6 luni.";
    f.regula = "Regula, fixată înainte de cifre: în fiecare sector, doar acțiunile cu trend în sus (prețul peste media de 50 de zile, ea peste cea de 200), ordonate după cât au urcat pe 3 și pe 6 luni față de celelalte din sector. Un clasament, nu o predicție.";
    f.dovada = [ist2.luni ? "Pe ultimele " + ist2.luni + " luni, primele 3 din fiecare sector, ținute o lună, au făcut în medie " + sugPctZ(ist2.medie) + " pe lună față de media sectorului, pe plus în " + ist2.luniPlus + " din " + ist2.luni + " luni. ⚠ Firmele sunt cele mari de AZI (cele care au căzut din top lipsesc), deci istoricul e optimist; momentumul pe 3–12 luni are un avantaj documentat în studii, nu dovedit pe banii tăi - jurnalul verdictelor îl măsoară de acum. Istoricul paginii e fără cost." : "Istoricul se face o dată pe zi, de la 8:00.",
      "Auditul din 01.11, refăcut pe date calendaristice, după cost: +1,1% pe lună, 8 din 11 luni (t 1,1). Semnul se întoarce după cum cad granițele lunilor. Verdict: n-am aflat."];
    f.actiuni = [{ et: "Poarta Trading 212", c: "sugBtnPlin", act: "sugLaPoarta('" + sugCurat(r.s) + "')" }];
    f.actNota = "Apasă pe „Poarta Trading 212”: se deschide Poarta din Trading 212 (planul, stopul, mărimea, ce se mișcă la fel cu ce ai deja). Sectoarele sunt după clasificarea Nasdaq, care diferă uneori de cea S&P (Visa și Mastercard apar la Consum ciclic, transportul de gaze la Utilități).";
  } else if (r.grup === "trend") {
    var T = d.trend12 || {}, bl = T.bilant || {}, probat = bl && /^probat/i.test(String(bl.verdict || "")) ? "1" : "";
    f.pretNota = "închiderea din " + sugCadZi(T.dataUltimei);
    f.cele = [{ et: "Randament lunile 2–12", v: sugPctZ(x.m12), sub: "ultima lună sărită" }, { et: "60 de zile", v: sugPctZ(x.r60), sub: "" }, { et: "6 luni, fără ultima", v: sugPctZ(x.m6, 0), sub: "lunile 2–7, ca la 12-1" }, { et: "Locul", v: sugTrendLoc(T, x), sub: x.rang >= 0 && x.rang < 1 ? "în lista de azi · primele " + sugPr(Math.max(x.rang, 0.001)) + " din ~600 de acțiuni ≥ 2 mld. $" : "în lista de azi, din ~600 de acțiuni ≥ 2 mld. $" }];   /* v100.312: rang vine ca procentil (0,0017), nu ca loc ⇒ „locul 1.0017…” */
    f.motiv = "Primele 20% după randamentul pe lunile 2–12, cu momentum pozitiv; regimul (SPY peste media pe 200 de zile) e " + (T.regim && T.regim.peste ? "pornit" : "oprit") + ".";
    f.regula = "Regula, fixată înainte de cifre: primele 20% după randamentul pe lunile 2–12 (ultima lună sărită), cu momentum pozitiv, din ~600 de acțiuni SUA ≥ 2 mld. $; regim = SPY peste media pe 200 de zile. Se ține 20–60 de zile, fără stop strâns; iese când cade din top 20 % sau când regimul se oprește.";
    f.dovada = ["Pe 5 ani, față de alte acțiuni în aceleași zile, doar un indiciu (+0,8% pe 20 de zile, t ≈ 1,5 pe ferestre care nu se suprapun — sub pragul de „probat”), NEprobat pe listă istorică ⇒ în probă — nu e un buton de cumpărat. Cifrele: auditul din 14.10.",
      "Nota robotului: " + sugTrendNota(T, acum).text + ". Poarta nu dimensionează pe el până nu spune bilanțul „probat”.",
      "Judecata: jurnalul verdictelor, sursa „Trend 12 luni”, la 20 și 60 de zile față de S&P 500 (SPY); fiecare zi se judecă întreagă, ca un coș. Cifrele robotului (Decision App) nu sunt verificate aici: e o aplicație separată."];
    f.actiuni = [{ et: "Poarta Trading 212", c: "sugBtnPlin", act: "sugLaPoarta('" + sugCurat(r.s) + "','trend12','" + probat + "')" }];
    f.actNota = "Apasă pe „Poarta Trading 212”: se deschide Poarta din Trading 212, cu planul și riscul tău.";
  } else if (r.grup === "trp" && typeof TrendPuternic !== "undefined") { sugTrpFisa(f, r, d, acum, bz);   /* v100.403 */
  }
  return f;
}
// v100.196 (auditul sever 14.10, 🟡7): k = de unde vine simbolul ("trend12" = Trend 12 luni, în probă) și probat = bilanțul robotului zice „probat”;
// Poarta (t212.poartaSursa) dă atunci verdictul, dar nu dă o sumă până la „probat” - înainte fraza de sub listă promitea asta și nimic n-o făcea
function sugLaPoarta(sim, k, probat) {
  var s = String(sim || "").replace(/[^A-Za-z0-9.-]/g, "");
  if (typeof t212 !== "undefined" && t212) t212.poartaSursa = k ? { s: s.toUpperCase().replace(/[^A-Z0-9.]/g, "").slice(0, 12), k: String(k), probat: probat === true || probat === "1" } : null;
  if (typeof deschideT212 === "function") deschideT212(); setTimeout(function () { if (typeof t212BiletPentru === "function") t212BiletPentru(s); }, 900);
}
// rândul ales (implicit primul), intervalul graficului lui (implicit 1z), lumânările ținute pe cheie „rând|interval”
sugStare.graf = sugStare.graf || {}; sugStare.grafInLucru = sugStare.grafInLucru || {}; sugStare.tf = sugStare.tf || null; sugStare.ales = sugStare.ales || null;   // tf null = încă n-a ales: implicitul tipului
// v100.310 (el, 07.11: „un gol imens și o listă lungă”; ales „Primele 5, restul la un clic”): fiecare listă arată primele 5 rânduri,
// restul stau în pagină pliate (clasa sugPeste) până la „Arată încă N”; ce a deschis rămâne deschis pe aparatul ăsta; rândul ales nu se pliază
var SUG_PRIMELE = 5, SUG_DESF_CHEIE = "cryptoRadarSugDesfacuteV1";
sugStare.desfacute = sugStare.desfacute || (function () { try { var o = JSON.parse(localStorage.getItem(SUG_DESF_CHEIE) || "{}"); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } })();
function sugDesface(k) {
  k = String(k || ""); if (!k) return;
  if (sugStare.desfacute[k]) delete sugStare.desfacute[k]; else sugStare.desfacute[k] = true;
  try { localStorage.setItem(SUG_DESF_CHEIE, JSON.stringify(sugStare.desfacute)); } catch (e) {}
  sugDeseneaza();
  // la închidere lista se scurtează sub deget: butonul rămâne în ecran
  var b = !sugStare.desfacute[k] && typeof document !== "undefined" ? document.getElementById("sugMai-" + k) : null;
  if (b && b.getBoundingClientRect && b.scrollIntoView) { var r = b.getBoundingClientRect(); if (r.top < 70 || r.bottom > (window.innerHeight || 0)) b.scrollIntoView({ block: "center" }); }
}
function sugRandAles(d, acum) { var l = sugRanduri(d || sugStare.d, acum, sugVedere(sugStare.vedere)); var r = null; for (var i = 0; i < l.length; i++) if (l[i].k === sugStare.ales) r = l[i]; return r || l[0] || null; }
// intervalul implicit: monede 4h (intervalul clasamentului și al Fișei), acțiuni 1 zi; alegerea lui rămâne cât e în lista rândului
function sugTfAles(r) { var L = SUG_TF[r && r.tip] || SUG_TF.actiune; for (var i = 0; i < L.length; i++) if (L[i][0] === sugStare.tf) return L[i]; return r && r.tip === "moneda" ? L[0] : L[L.length - 1]; }
function sugBare(rasp) {
  var l = rasp && rasp.randuri ? rasp.randuri : rasp && rasp.data && rasp.data.klines ? rasp.data.klines : rasp && rasp.klines ? rasp.klines : [];
  return (Array.isArray(l) ? l : []).map(function (x) { return { t: Number(x.time != null ? x.time : x.t), o: Number(x.open != null ? x.open : x.o), h: Number(x.high != null ? x.high : x.h), l: Number(x.low != null ? x.low : x.l), c: Number(x.close != null ? x.close : x.c), v: Number(x.volume || x.v || 0) }; }).filter(function (b) { return isFinite(b.t) && b.c > 0; }).sort(function (a, b) { return a.t - b.t; });
}
// v100.292 (revizia 01.11, 🟡6): graficul stă în cache ca {la, html[, eroare]} - 5 minute (cât reîmprospătarea paginii), apoi se aduce din nou;
// eroarea (sau prea puține lumânări) se arată, dar nu se ține: următorul apel cere din nou; „în lucru” e o hartă separată, deci apelurile
// paralele pe aceeași cheie fac O cerere (înainte santinela era "", care e falsă)
var SUG_GRAF_MIN = 5 * 60000;
// v100.344: „o lumânare = …” în unitatea graficului (o monedă pe 4h nu are „zile de bursă”); acțiunile pe 1 zi rămân pe zile de bursă (implicitul)
function sugUnitate(r, tf) { return tf[0] === "4h" ? ["bară de 4 ore", "bare de 4 ore"] : tf[0] === "1h" ? ["oră", "ore"] : r && r.tip === "moneda" ? ["zi", "zile"] : null; }
function sugGrafHtml(cheie) { var g = sugStare.graf[cheie]; return g && typeof g === "object" ? String(g.html || "") : ""; }
async function sugGraficAdu(r) {
  if (!r) return; var tf = sugTfAles(r), cheie = r.k + "|" + tf[0], g = sugStare.graf[cheie];
  if (sugStare.grafInLucru[cheie] || (g && typeof g === "object" && !g.eroare && Date.now() - g.la < SUG_GRAF_MIN)) return;
  sugStare.grafInLucru[cheie] = true;
  var html = "", eroare = false;
  try {
    var u = r.tip === "moneda" ? "/api/market?type=pionex_klines&symbol=" + encodeURIComponent(r.tk) + "&interval=" + tf[1] + "&limit=180" : "/api/t212?action=preturi&interval=" + tf[1] + "&ticker=" + encodeURIComponent(r.tk);
    var b = sugBare(await getJSON(u)).slice(-180), el = typeof document !== "undefined" ? document.getElementById("sugGraf") : null, W = Math.max(300, (el && el.clientWidth) || 700);
    if (b.length < 10 || typeof GraficBot === "undefined") { html = '<p class="tbSub">Graficul apare după ce vin lumânările (cel puțin 10).</p>'; eroare = true; }
    else {
      // 🟡7: „acum” e închiderea ultimei lumânări aduse (mai proaspătă decât prețul orar din clasament; la acțiuni, ultima închidere); nivelurile sunt cele PROPUSE de regulă, nu „ale tale”
      var x = r.x || {}, niv = r.grup === "revUS" || r.grup === "revEU" ? { stop: x.stop > 0 ? x.stop : null, tinta: x.tinta > 0 ? x.tinta : null } : null;
      if (r.grup === "osc" && x.c > 0 && x.h > 0) niv = { stop: x.c * (1 - x.h), tinta: x.c * (1 + x.h), osc: true };   // v100.353: marginile canalului, nu stop / țintă
      var nivL = niv && GraficBot.niveluriActiune ? GraficBot.niveluriActiune({ pretMediu: null, stop: niv.stop, tinta: niv.tinta }).map(function (n) { if (n.k === "stop") n.t = niv.osc ? "marginea de jos a canalului" : "stopul propus"; if (n.k === "tinta") n.t = niv.osc ? "marginea de sus a canalului" : "ținta propusă"; return n; }) : null;
      var d = GraficBot.desen({ bare: b, W: W, ingust: W < 560, st: { ema: true }, actiune: true, unitate: sugUnitate(r, tf), pretViu: b[b.length - 1].c, tfGrafic: tf[1].toUpperCase(), etTf: "lumânări de " + tf[2], niv: nivL });
      html = '<div class="gbZona">' + (d.svg || "") + '</div>' + (d.valori || '') + '<div class="gbLeg">' + (d.legenda || "") + '</div>';   /* fasia valorilor, ca pe T212 (garda v100.154) */
    }
  } catch (e) { html = '<p class="tbSub">N-am putut aduce lumânările: ' + sugEsc(e && e.message || e) + '</p>'; eroare = true; }
  sugStare.graf[cheie] = { la: Date.now(), html: html, eroare: eroare }; delete sugStare.grafInLucru[cheie];
  sugDeseneaza();
}
async function sugAlege(k) { sugStare.ales = String(k || ""); sugDeseneaza(); var r = sugRandAles(); await Promise.all([sugGraficAdu(r), sugIndAdu(r)]); }   /* v100.344: + detaliile și TradingView */
function sugAlegeTf(tf) { var r = sugRandAles(); if (!r) return; var L = SUG_TF[r.tip] || SUG_TF.actiune, ok = false; for (var i = 0; i < L.length; i++) if (L[i][0] === tf) ok = true; if (!ok) return; sugStare.tf = tf; sugDeseneaza(); return sugGraficAdu(r); }
// v100.344 (🟡 auditul 16.11): celula Sectoare din istoricul VIU al paginii (era „+1,1%” scris de mână pe 01.11, iar istoricul viu spunea −0,6%)
// v100.346 (el: „DE CE TOT APARE N-AM AFLAT?”): eticheta listei calculată din urmărirea ei înainte (vf, colectorul v101.184) - regula fixată
// pe 16.11: 26 de ferestre care nu se suprapun, verdictul o singură dată (t ≥ 2); sub 26 se vede cât s-a strâns. Fără datele noi: eticheta veche.
var SUG_REPER = { porn: "CA PIAȚA", revUS: "CA QQQ", revEU: "CA INDICELE EU", sect: "CA SECTORUL" };
// v100.347 (revizia, 🟡5): „colectorul nou” = măcar o urmărire din aceeași sursă are vf; altfel (colectorul vechi / cheia scrisă înainte) eticheta veche
function sugAreVf(o) { if (!o || typeof o !== "object") return false; if (o.vf && o.vf.verdict) return true; for (var k in o) if (o[k] && typeof o[k] === "object" && o[k] !== o && sugAreVf(o[k])) return true; return false; }
function sugVf(k, d) {
  d = d || {}; var sm = d.sugMonede && d.sugMonede.sugestii, u = null;
  if (k === "porn") { if (!sm || !sugAreVf(sm.urmarire)) return null; u = sugUrmPorn(sm).nou; }
  else if (k === "revUS" || k === "revEU") { var ua = d.sugActiuni && d.sugActiuni.sugestii && d.sugActiuni.sugestii.urmarire; if (!sugAreVf(ua)) return null; u = sugUrmRev(d, k === "revUS" ? "us" : "eu"); }
  else if (k === "sect") { if (!d.sectoare || !d.sectoare.urmarire) return null; u = d.sectoare.urmarire; }
  else return null;
  return u && u.vf && u.vf.verdict ? u.vf : { ferestre: 0, nVerdict: 26, verdict: "prea devreme" };
}
function sugVerdictEt(k, d) {
  if (k === "trp" && typeof TrendPuternic !== "undefined" && TrendPuternic.etichetaGrup) return TrendPuternic.etichetaGrup();   /* v100.403: din proba înghețată în modul, nu din KV */
  var vf = sugVf(k, d), V = SUG_VERDICT[k] || ["—", "n"];
  if (!vf) return V;
  if (vf.verdict === "mai bine") return ["MAI BINE " + SUG_REPER[k], "b"];
  if (vf.verdict === "mai slab") return ["MAI SLAB " + SUG_REPER[k], "r"];
  if (vf.verdict === "n-am aflat") return ["N-AM AFLAT · " + (vf.nVerdict || 26) + " DE FERESTRE", "v"];
  return ["PREA DEVREME · " + (vf.ferestre || 0) + " DIN " + (vf.nVerdict || 26), "p"];
}
// v100.346: urmărirea înainte a topului (colectorul v101.184): primele 3 pe sector față de media sectorului, la 21 de zile de bursă, după 0,3%
function sugSectUrm(S) { var u = S && S.urmarire; if (u && !u.zile && !u.inAsteptare && u.nejudecate) return sugCate(u.nejudecate, "zi notată fără prețuri", "zile notate fără prețuri") + " (barele n-au venit nici după 45 de zile): urmărirea nu poate judeca încă nicio zi";   /* v100.348 (🔵4) */
  if (u && !u.zile && u.inAsteptare) return sugCate(u.inAsteptare, "zi notată", "zile notate") + ", judecate la 21 de zile de bursă după ce au fost notate (prima judecată după ~1 lună)";   /* v100.347 (🔵) */
  return u && u.zile ? "urmărit înainte: " + sugCate(u.zile, "zi judecată", "zile judecate") + ", " + sugPctZ(u.exces) + " față de media sectorului la 21 de zile de bursă, după 0,3%" + (u.inAsteptare ? " · " + u.inAsteptare + " în așteptare" : "") : "urmărirea înainte (primele 3 față de media sectorului, la 21 de zile de bursă, după 0,3%) începe cu tura de mâine" + (u && u.inAsteptare ? " · " + u.inAsteptare + " în așteptare" : ""); }
function sugSectIst(S) { var i = S && S.istoric; return i && i.luni ? "istoricul paginii: " + sugPctZ(i.medie) + " pe lună față de sector, pe plus în " + (i.luniPlus || 0) + " din " + sugCate(i.luni, "lună", "luni") + " (fără cost, pe firmele mari de azi)" : "auditul 01.11: +1,1% pe lună față de sector, după cost, 8 din 11 luni (t 1,1)"; }
// v100.344: urmărirea „Pe ce aș porni” - regula nouă (porn) și cea veche (pornScor). Colectorul VECHI (fără pornScor) trimite în „porn”
// regula veche: atunci ea e „vechea”, iar cea nouă n-a început (altfel pagina ar fi numit cifrele vechi „regula de la 16.11”)
function sugUrmPorn(sm) { var u = sm && sm.urmarire || {}; return u.pornScor != null ? { nou: u.porn || null, vechi: u.pornScor || null, tot: u.pornTot || null } : { nou: null, vechi: u.porn || null, tot: u.pornTot || null }; }   /* v100.405 (I-995): + tot = registrul „toată lista” */
/* v100.405 (I-995, regula 8 din docs/cercetare/2026-12-05-toata-lista.md): „se contrazic” = unul spune „mai bine”, celălalt „mai slab”; pagina o scrie pe față */
function sugContrazic(a, b) { var x = a && a.verdict, y = b && b.verdict; return (x === "mai bine" && y === "mai slab") || (x === "mai slab" && y === "mai bine"); }
function sugTotEt(vf) {
  var v = vf && vf.verdict;
  if (v === "mai bine") return ["MAI BINE CA TOP 100", "b"]; if (v === "mai slab") return ["MAI SLAB CA TOP 100", "r"];
  if (v === "n-am aflat") return ["N-AM AFLAT · " + (vf.nVerdict || 26) + " DE FERESTRE", "v"];
  return ["PREA DEVREME · " + (vf && vf.ferestre || 0) + " DIN " + (vf && vf.nVerdict || 26), "p"];
}
var SUG_TOT_CE = "rangul fiecărei notări printre monedele din top 100 Pionex, la 7 zile";
/* revizia 05.12: și cu 0 zile judecate, zilele pierdute (coș târziu / subțire / goale / fără bare) se spun - textul colectorului, nu „începe cu notările de azi” */
/* v100.406 (el, 05.12: „fa idei”): acordul surselor - aceeași notare, randamentul din pionex-1h față de cel din barele lui porn2 (± 0,1 pp) */
function sugAcordPct(v) { return (v >= 0 ? "+" : "−") + Math.abs(v * 100).toFixed(1).replace(".", ",") + "%"; }
function sugAcordLista(rau) { return (Array.isArray(rau) ? rau : []).map(function (x) { return String(x.s).replace(/_USDT_PERP$/, "") + " " + String(x.zi).slice(8, 10) + "." + String(x.zi).slice(5, 7) + " (" + sugAcordPct(x.a) + " față de " + sugAcordPct(x.b) + ")"; }).join(", "); }
function sugAcordCel(a) { return sugCate(a.diferite, "notare", "notări") + " cu alt randament în pionex-1h decât în barele lui porn2: " + sugAcordLista(a.rau) + " - una din căile de date e stricată, verdictele nu sunt de încredere până o repar"; }
function sugAcordFisa(a) { return a && typeof a === "object" && typeof a.text === "string" && a.text ? a.text.replace(/\.$/, "") + "." : null; }
function sugTotPierdute(t) { return !!(t && (t.cosTarziu || t.cosSubtire || t.goale || t.faraBare)); }
/* textul fără „Toată lista” din față (eticheta o spune deja): „din 10.12.2026: …” sau doar cifrele */
function sugTotCorp(t) { return sugTotSub(t).replace(/^Toată lista(?: \(din ([^)]*)\))?: /, function (m, z) { return z ? "din " + z + ": " : ""; }); }
function sugTotSub(t) { return t.zile || sugTotPierdute(t) ? String(t.text || "") : SUG_TOT_CE + ": " + (t.inAsteptare ? sugCate(t.inAsteptare, "zi notată", "zile notate") + ", în așteptare (judecata la 7 zile)" : "începe cu notările de azi, prima judecată la 7 zile după ele"); }
function sugContrazicText(p2, tot) { return "față de piața monedelor boților tăi „" + p2.verdict + "”, în top 100 Pionex „" + tot.verdict + "” - regula scrisă pe 05.12 ține hotărârea de toată lista"; }
/* v100.405: celula „Pe ce aș porni”, partea listei întregi (a doua etichetă în aceeași celulă; fără pornTot, nimic) */
function sugTotCelHtml(uP) {
  var t = uP && uP.tot; if (!t) return "";
  var V = sugTotEt(t.vf), p2 = uP.nou && uP.nou.vf;
  return '<span class="tbEt2 sugTotEt">Toată lista (top 100 Pionex)</span><span class="sugVerdict sugVerdict-' + V[1] + '">' + V[0] + '</span><p class="tbSub">' + sugEsc(sugTotCorp(t)) + '</p>'   /* eticheta spune deja „Toată lista” */
    + (sugContrazic(p2, t.vf) ? '<span class="sugVerdict sugVerdict-v">SE CONTRAZIC</span><p class="tbSub">' + sugEsc(sugContrazicText(p2, t.vf)) + '</p>' : "")
    + (t.acord && t.acord.diferite > 0 ? '<span class="sugVerdict sugVerdict-r">SURSELE DIFERĂ</span><p class="tbSub">' + sugEsc(sugAcordCel(t.acord)) + '</p>' : "");   /* v100.406 */
}
var SUG_NOTA_PORN2 = "Nota pentru porn2 (calibrarea din 05.12.2026, 10.000 de liste la întâmplare pe 737 de zile): față de mediana monedelor, o listă fără niciun avantaj iese în medie +2,3 pp pe o notare Long și −2,6 pp pe una Short; un verdict fals „mai bine” pe o listă numai Long în ~10% din cazuri, fals „mai slab” pe una numai Short în ~13%. Pe rang (toată lista), aceleași liste ies „mai bine” în ~2% din cazuri. De aceea hotărârea ține de toată lista.";
// v100.344: urmărirea revenirii la orizont fix (tura acțiunilor) pe piață - us / eu
function sugUrmRev(d, p) { var u = d && d.sugActiuni && d.sugActiuni.sugestii && d.sugActiuni.sugestii.urmarire; return u && u[p] && u[p].revine || null; }
function sugPutine(u) { return u && u.ferestre != null && u.ferestre < 26 && !/prea devreme/.test(String(u.text || "")) ? "puține date: " + sugCate(u.ferestre, "fereastră", "ferestre") + " de 7 zile care nu se suprapun, din 26 pentru verdict · " : "";   /* v100.346: pragul verdictului calculat */ }
function sugVerdicteHtml(d) {
  var sm = d.sugMonede && d.sugMonede.sugestii, uP = sugUrmPorn(sm), urmP = uP.nou, urmV = uP.vechi, ai = d.idei && d.idei.idei, T = d.trend12, uUS = sugUrmRev(d, "us");
  var cel = function (et, k, sub, extra) { var V = sugVerdictEt(k, d); return '<div><span class="tbEt2">' + sugEsc(et) + '</span><span class="sugVerdict sugVerdict-' + V[1] + '">' + V[0] + '</span><p class="tbSub">' + sugEsc(sub) + '</p>' + (extra || "") + '</div>'; };   /* v100.405: extra = partea „toată lista” a celulei porn */
  return '<div class="sugVerdicte" data-sug="verdicte">' + cel("Pe ce aș porni un bot", "porn", !(urmP && urmP.n) && urmV && urmV.n ? "regula veche (ordinea după scor, până la 16.11): " + sugPutine(urmV) + urmV.text : urmP && urmP.n ? sugPutine(urmP) + urmP.text : "auditul 01.11, pe boții tăi: „candidat” față de „de evitat” −0,7 pp în aceleași zile (45 de zile)", sugTotCelHtml(uP))
    /* v100.312: celula „După o cădere mare · monede” a plecat cu lista ei pe pagina Probe (rândul ei din „Unde e fiecare probă”) */
    + cel("Pe revenire · acțiuni", "revUS", uUS && uUS.n ? "la 10 zile de bursă, față de QQQ: " + uUS.text : ai && ai.urmarireReveniri && ai.urmarireReveniri.n ? "urmărit înainte (semnalele de cel puțin 14 zile, la prețul de azi, fără piață): " + ai.urmarireReveniri.text + " · urmărirea față de QQQ începe de la 16.11" : "auditul 01.11, SUA: −6,0% după cost la 10 zile, +0,5% față de QQQ")
    + cel("Cele mai tari pe sectoare", "sect", sugSectIst(d.sectoare) + " · " + sugSectUrm(d.sectoare)) + cel("Trend 12 luni", "trend", T && T.top && T.top.length ? sugTrendProba(T) : "aștept clasamentul robotului") + '</div>';
}
// v100.344 (🟡 auditul 16.11): o listă goală spune DE CE - se încarcă, sursa a picat, sau chiar nimic azi (înainte: „nimic acum” și cât se încărca)
var SUG_SURSA = { porn: "clasament", trp: "trendPuternic", cad: "caderi", dir: "directie", osc: "oscilo", revUS: "idei", revEU: "sugActiuni", sect: "sectoare", trend: "trend12" };
function sugGolText(gr, d) { var k = SUG_SURSA[gr.k], e = d && d.erori && d.erori[k]; if (e) return "n-am putut aduce lista: " + e; if (k && !(d && d[k]) && sugStare.inLucru) return "se încarcă…"; return gr.gol || "nimic acum"; }
// v100.346 (el: „CONTINUA” - „aplicăm toate modificările din paginile refăcute”): mini-graficul de pe rând, ca pe Trading 212 - 30 de închideri
// zilnice (colectorul le pune lângă rând, fără cereri în plus), verde dacă a urcat, roșu dacă a scăzut; decor (cifrele sunt pe rând). Trend 12 luni
// și listele în probă n-au seria ⇒ nimic.
function sugSparkHtml(v) {
  var c = (Array.isArray(v) ? v : []).map(Number).filter(function (x) { return isFinite(x) && x > 0; });
  if (c.length < 2) return "";
  var lo = Math.min.apply(null, c), hi = Math.max.apply(null, c), W = 72, H = 22;
  var pts = c.map(function (x, i) { return (i * W / (c.length - 1)).toFixed(1) + "," + (2 + (hi - x) / (hi - lo || 1) * (H - 4)).toFixed(1); }).join(" ");
  return '<svg class="t212Spark ' + (c[c.length - 1] >= c[0] ? "sus" : "jos") + '" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true" focusable="false"><polyline points="' + pts + '" fill="none" stroke-width="1.5"></polyline></svg>';
}
function sugListaHtml(d, acum) {
  var v = sugVedere(sugStare.vedere), g = sugGrupuri(d, acum, v), l = sugRanduri(d, acum, v), ales = sugRandAles(d, acum), f = sugFisa(ales, d, acum), h = '<section class="rlSec sugLista2" data-sug="lista"><div class="sugPandaCap"><h4>' + (v === "probe" ? "Listele în probă" : "Sugestiile") + '</h4><span class="tbSub">' + sugCate(l.length, "rând", "rânduri") + ' în ' + sugCate(g.length, "listă", "liste") + ' · atinge un rând: fișa lui, cu de ce e în listă, cum a mers regula și ce faci</span></div><div class="sugCorp" style="--n:', c = "", nVaz = 0;   // v100.310: --n = doar ce se vede (pliatele nu ocupă rânduri în grilă)
  g.forEach(function (gr) {
    c += '<h4 class="sugGrup">' + sugEsc(gr.titlu) + ' <span class="sugVerdict ' + gr.verdictC + '">' + gr.verdict + '</span><span class="tbSub">' + (gr.subHtml || sugEsc(gr.sub)) + '</span></h4>'; nVaz++;
    var rg = l.filter(function (r) { return r.grup === gr.k; }), desf = !!sugStare.desfacute[gr.k], pliate = 0;
    rg.forEach(function (r, i) {
      var e = ales && r.k === ales.k, peste = !desf && i >= SUG_PRIMELE && !e;   // v100.310: după primele 5 se pliază, afară de rândul ales
      if (peste) pliate++; else nVaz++;
      var sp = sugSparkHtml(r.x && r.x.spark);   // v100.346
      c += '<button type="button" class="sugRand' + (sp ? ' cuSpark' : '') + (r.aziNu ? ' sugAziNu' : '') + (e ? ' ales' : '') + (peste ? ' sugPeste' : '') + '" id="sugR-' + sugEsc(r.k) + '" data-grup="' + r.grup + '" aria-pressed="' + e + '" data-action-click="sugAlege(\'' + sugEsc(r.k) + '\')">'
        + '<span class="sugRandSim"><b>' + sugEsc(r.s) + '</b>' + (r.nume ? ' <span class="tbSub">' + sugEsc(r.nume) + '</span>' : '') + (r.dir ? ' <span class="sugDir ' + sugEsc(r.dirC) + '">' + sugEsc(r.dir) + '</span>' : '') + '</span><span class="sugRandPret">' + sugEsc(r.pret) + '</span>'
        + '<span class="sugRandSub tbSub">' + (sp ? '<span class="sugRandSpark" title="Ultimele 30 de zile (închiderile)">' + sp + '</span>' : '') + sugEsc(r.sub) + (r.avert.length ? ' <span class="sugAv">⚠ ' + r.avert.length + '</span>' : '') + '</span></button>';
      if (e) c += sugFisaHtml(f, r);
    });
    if (rg.length > SUG_PRIMELE && (desf || pliate > 0)) {   // v100.310: un singur buton pe listă, sub rândurile ei; spune exact ce face
      c += '<button type="button" class="sugMaiMult" id="sugMai-' + sugEsc(gr.k) + '" aria-expanded="' + desf + '" data-action-click="sugDesface(\'' + sugEsc(gr.k) + '\')">' + (desf ? "▴ Arată doar primele " + SUG_PRIMELE : "▾ Arată încă " + sugCate(pliate, "rând", "rânduri")) + '</button>'; nVaz++;
    }
    if (!rg.length) { c += '<p class="sugGol">' + sugEsc(sugGolText(gr, d)) + '</p>'; nVaz++; }
  });
  if (!ales) { c += '<p class="sugGol">' + (sugStare.inLucru ? "Se încarcă listele…" : "Nicio sugestie acum.") + '</p>'; nVaz++; }
  return h + nVaz + '">' + c + '</div></section>';
}
function sugFisaHtml(f, r) {
  if (!f) return "";
  var tf = sugTfAles(r), L = SUG_TF[r.tip] || SUG_TF.actiune, graf = sugGrafHtml(r.k + "|" + tf[0]);
  return '<section class="tbBloc sugFisa" id="sugFisa" aria-label="Fișa sugestiei"><div class="sugFisaCap"><div><span class="sugVerdict sugVerdict-n">' + sugEsc(f.lista) + '</span> <span class="sugVerdict ' + f.verdictC + '">' + f.verdict + '</span><div class="sugFisaSim">' + sugEsc(f.s) + ' <span class="tbSub">' + sugEsc(f.nume) + '</span></div><p class="tbSub">' + sugEsc(f.sub) + '</p></div><div class="sugFisaPret"><b>' + sugEsc(f.pret) + '</b><span class="tbSub">' + sugEsc(f.pretNota) + '</span></div></div>'
    + '<div class="sugCel">' + f.cele.map(function (c) { return '<div><span class="tbEt2">' + sugEsc(c.et) + '</span><b>' + sugEsc(c.v) + '</b><span class="tbSub">' + sugEsc(c.sub) + '</span></div>'; }).join("") + '</div>'
    + (f.avert.length ? '<div class="sugBlocA"><h5>Înainte să intri</h5>' + f.avert.map(function (a) { return '<p class="sugAvert">' + sugEsc(a) + '</p>'; }).join("") + '</div>' : '')
    + '<div class="sugBloc"><h5>De ce e în listă</h5><p>' + sugEsc(f.motiv) + '</p><p class="tbSub">' + sugEsc(f.regula) + '</p></div>'
    + '<div class="sugBloc"><h5>Cum a mers regula · fixată înainte de cifre</h5>' + f.dovada.map(function (t) { return '<p>' + sugEsc(t) + '</p>'; }).join("") + '</div>'
    + '<div class="sugBloc"><div class="tbInterval sugTfGrup" role="group" aria-label="Intervalul graficului ' + sugEsc(f.s) + '">' + L.map(function (t) { return '<button type="button" class="tbIntBtn" aria-pressed="' + (t[0] === tf[0]) + '" data-action-click="sugAlegeTf(\'' + t[0] + '\')">' + t[0] + '</button>'; }).join("") + '</div><div id="sugGraf">' + (graf || '<p class="tbSub">Aduc lumânările de ' + sugEsc(tf[2]) + '…</p>') + '</div></div>'
    + '<div class="sugBloc sugIndBloc">' + sugIndHtml(r) + '</div><div class="sugBloc sugTvBloc">' + sugTvHtml(r) + '</div>'
    + '<div class="sugActiuni">' + f.actiuni.map(function (a) { return a.href ? '<a class="t212BtnLinie" href="' + sugEsc(a.href) + '" target="_blank" rel="noopener">' + sugEsc(a.et) + '</a>' : '<button type="button" class="t212BtnLinie ' + sugEsc(a.c) + '" data-action-click="' + sugEsc(a.act) + '">' + sugEsc(a.et) + '</button>'; }).join("") + '<span class="tbSub">' + sugEsc(f.actNota) + '</span></div></section>';
}
// v100.344 (el, 16.11: „aplicăm toate modificările din paginile refăcute”): ca pe Tablou / T212 / Range Filter - sus fraza mare (ce e azi pe
// pagină) și „De unde știu” (fiecare sursă cu ora ei, VECHE / n-am putut aduce spuse), în fișă „Detaliile indicatorilor” (motorul Tabloului:
// calc „Analizează piața” pe bare ÎNCHISE, banda, rigla, tabelul) și nota TradingView. Lumânările detaliilor se aduc doar la clic pe rând
// (monede: 15 min / 1 oră / 4 ore / 1 zi pe Pionex; acțiuni: 1 oră / 1 zi), ținute 5 minute - la încărcarea paginii, nicio cerere în plus.
function sugFrazaHtml(d, acum) {
  var l = sugRanduri(d, acum, "sugestii"), n = {}, an = sugAziNu();
  l.forEach(function (r) { n[r.grup] = (n[r.grup] || 0) + 1; });
  var p = [];
  if (n.porn) p.push(sugCate(n.porn, "bot de privit", "boți de privit"));
  if (n.revUS || n.revEU) p.push(sugCate(n.revUS || 0, "acțiune US", "acțiuni US") + (n.revEU ? " și " + sugCate(n.revEU, "acțiune EU", "acțiuni EU") : "") + " pe revenire");
  if (n.sect) p.push(n.sect + " pe sectoare");
  if (n.trend) p.push(n.trend + " pe trend");
  var t = p.length ? "Azi: " + p.join(" · ") + "." : sugStare.inLucru ? "Se încarcă listele…" : "Nicio listă n-a venit încă.";
  return '<p class="sugFraza">' + sugEsc(t) + '</p><p class="sugFrazaSub">' + sugEsc((an.nu ? "Azi nu pornesc boți: " + an.motiv + ". " : "") + "Nicio listă n-are un avantaj dovedit: sunt filtre, nu semnale. Verdictul fiecăreia e lângă titlu, dovada în fișa rândului.") + '</p>';
}
function sugSursa(d, k, la, text, vecheMs, acum) {
  if (d.erori && d.erori[k]) return "n-am putut aduce: " + d.erori[k];
  if (!(la > 0)) return sugStare.inLucru ? "se încarcă…" : "n-a venit încă";
  var v = (acum || Date.now()) - la > vecheMs;
  return (v ? "VECHE, din " : "") + sugZiRo(la) + " " + sugOra(la, la).replace(/^\d\d\.\d\d /, "") + (text ? " · " + text : "");
}
function sugSurseHtml(d, acum) {
  d = d || {}; var ai = d.idei && d.idei.idei, sa = d.sugActiuni && d.sugActiuni.sugestii, S = d.sectoare, T = d.trend12, sm = d.sugMonede && d.sugMonede.sugestii, L = d.latime && d.latime.acum;
  var li = [
    ["Clasamentul boților", sugSursa(d, "clasament", d.clasament && d.clasament.la, "colectorul, o dată pe oră, primele 100 PERP Pionex; funding-ul pe 7 zile ținut 4 ore", 3 * 3600000, acum)],
    ["Lățimea pieței", sugSursa(d, "latime", L && L.la, "150 de perp-uri Binance, la 15 minute", 3600000, acum)],
    ["Acțiuni US pe revenire", sugSursa(d, "idei", ai && ai.la, "tura de la 8:00, închiderile Yahoo", SUG_VECHE_MS, acum)],
    ["Acțiuni EU pe revenire", sugSursa(d, "sugActiuni", sa && sa.la, "tura de la 8:00, DAX + CAC + AEX + ale tale", SUG_VECHE_MS, acum)],
    ["Sectoarele", sugSursa(d, "sectoare", S && S.la, "screenerul Nasdaq, prețurile pe 2 ani", SUG_VECHE_MS, acum)],
    ["Trend 12 luni", d.erori && d.erori.trend12 ? "n-am putut aduce: " + d.erori.trend12 : T && T.dataUltimei ? "robotul din Trading Tools, EOD " + sugCadZi(T.dataUltimei) + " · " + sugTrendBilant(T.bilant) : sugStare.inLucru ? "se încarcă…" : "n-a venit încă"],
    ["Urmărirea listei de boți", sugSursa(d, "sugMonede", sm && sm.la, "tura de la 8:00, barele de 1 oră din depozitul colectorului", SUG_VECHE_MS, acum)],
  ];
  return '<details class="sugSurse"' + (sugStare.surseDeschis ? " open" : "") + '><summary>De unde știu</summary><ul>' + li.map(function (x) { return '<li>' + sugEsc(x[0] + " · " + x[1]) + '</li>'; }).join("") + '</ul></details>';
}
var SUG_IND = { moneda: [["15M", "15 min", 15], ["60M", "1 oră", 60], ["4H", "4 ore", 240], ["1D", "1 zi", 1440]], actiune: [["1h", "1 oră", 60], ["1d", "1 zi", 1440]] };
function sugIndTf(r) { return SUG_IND[r && r.tip] || SUG_IND.actiune; }
// bara în formare iese (ca la Tabloul botului): ultima bară al cărei interval nu s-a încheiat încă
function sugIndInchise(j, min, acum) { if (!Array.isArray(j) || !j.length) return []; var t = +j[j.length - 1][0]; return isFinite(t) && t + min * 60000 > acum ? j.slice(0, -1) : j; }
// vorbele textelor: nici „botul tău”, nici „poziția ta” - o sugestie, în direcția ei (monede: orizonturile botului; acțiuni: ședințele bursei)
function sugIndVorbe(r) {
  var IB = typeof IndicatoriBot !== "undefined" ? IndicatoriBot : {}, sug = { tau: "direcția sugerată", cu: "cu direcția sugerată", gen: "sugestiei", ajuta: "direcția sugerată" };
  if (r && r.tip === "moneda") return Object.assign({ lui: "ei", istoric: "monedei", orizont: IB.ORIZONT, pred: "16 ore", sedinte: false, surse: "Radarul (bare închise, Pionex) și TradingView (bara în curs, Binance)" }, sug);
  return Object.assign({}, IB.VORBE_POZITIE || {}, sug);
}
sugStare.ind = sugStare.ind || {}; sugStare.indInLucru = sugStare.indInLucru || {};
async function sugIndAdu(r) {
  if (!r || typeof getJSON !== "function") return; var k = r.k, g = sugStare.ind[k];
  if (sugStare.indInLucru[k] || (g && Date.now() - g.la < (g.eroare ? 60000 : SUG_GRAF_MIN))) return;   // și eroarea se ține un minut: altfel fiecare clic cere iar de la Pionex
  sugStare.indInLucru[k] = true;
  var o = { la: Date.now(), l: null, tv: null, tvLa: 0, eroare: "" };
  try {
    var acum = Date.now(), tfs = sugIndTf(r);
    var rr = await Promise.all(tfs.map(function (t) { var u = r.tip === "moneda" ? "/api/market?type=pionex_klines&symbol=" + encodeURIComponent(r.tk) + "&interval=" + t[0] + "&limit=300" : "/api/t212?action=preturi&interval=" + t[0] + "&ticker=" + encodeURIComponent(r.tk); return getJSON(u).catch(function () { return null; }); }));
    var are = false;
    o.l = tfs.map(function (t, i) {
      var x = rr[i], raw = x && x.randuri ? x.randuri : x && x.data && x.data.klines ? x.data.klines : [], j = [], q = null, hp = null, er = null;
      try { j = IndicatoriBot.dinPionex(raw).filter(function (b) { return isFinite(b[0]) && Number(b[4]) > 0; }).sort(function (a, b) { return a[0] - b[0]; }); j = sugIndInchise(j, t[2], acum); } catch (e) { j = []; }
      if (j.length) are = true;
      try { if (j.length >= 60 && typeof calc === "function") q = calc(j, "auto"); else er = raw.length ? "doar " + sugCate(j.length, "bară închisă", "bare închise") : "fără lumânări"; hp = j.length >= 260 && typeof historicalProbability === "function" ? historicalProbability(j, 4) : null; } catch (e) { q = null; er = String(e && e.message || e); }
      return { tf: t[0], eticheta: t[1], q: q, hp: hp, eroare: er };
    });
    if (!are) { o.l = null; o.eroare = "nicio lumânare de la sursă"; }
    var piata = r.tip === "moneda" ? "crypto" : "actiuni", sim = r.tip === "moneda" ? r.tk : r.grup === "revEU" ? String(r.tk || r.s) : r.s;
    var tv = await getJSON("/api/market?type=tv_rating&piata=" + piata + "&simboluri=" + encodeURIComponent(sim)).catch(function () { return null; });
    o.tv = tv && tv.result !== false ? (tv.note && tv.note[sim]) || { lipsa: "necerut" } : { eroare: "TradingView nu răspunde" + (tv && tv.detail ? " (" + tv.detail + ")" : "") };
    o.tvLa = tv && Number(tv.la) > 0 ? Number(tv.la) : Date.now();
  } catch (e) { o.eroare = String(e && e.message || e); }
  sugStare.ind[k] = o; delete sugStare.indInLucru[k];
  sugDeseneaza();
}
var SUG_MASURAT = "Nedovedit: măsurată pe piață (13.11.2026, 21 de monede), metoda asta a nimerit direcția în 50 din 100 de cazuri — cât dat cu banul.", SUG_MASURAT_ACT = "Nedovedit: pe acțiuni n-a fost măsurată; pe crypto (13.11.2026, 21 de monede) a nimerit direcția în 50 din 100 de cazuri — cât dat cu banul.";
function sugIndHtml(r) {
  var g = sugStare.ind[r.k], cap = "Detaliile indicatorilor · ca pe Tabloul botului, pe bare închise (" + sugIndTf(r).map(function (x) { return x[1]; }).join(", ") + ")", sum = "", corp;
  if (!g) corp = '<p class="tbSub">Aduc lumânările pentru detalii (' + sugEsc(sugIndTf(r).map(function (x) { return x[1]; }).join(", ")) + ')…</p>';
  else if (!g.l) corp = '<p class="tbSub">N-am putut aduce lumânările: ' + sugEsc(g.eroare || "—") + '</p>';
  else if (typeof IndicatoriBot === "undefined" || typeof tbIndTabelHtml !== "function") corp = '<p class="tbSub">Detaliile se desenează cu motorul Tabloului, care nu e încărcat aici.</p>';
  else {
    var dir = r.dirC === "short" ? "short" : "long", V = sugIndVorbe(r), bd = IndicatoriBot.banda(g.l, dir);
    var tvb = g.tv && g.tv.iv && typeof TvNote !== "undefined" && IndicatoriBot.tvBanda ? IndicatoriBot.tvBanda(g.tv, bd, TvNote.clasa) : null;
    sum = IndicatoriBot.bandaHtml(bd, tvb, null, dir, sugEsc, V) + '<span class="ibGrafice">' + IndicatoriBot.riglaHtml(bd, dir, sugEsc, V) + '</span>';
    corp = tbIndTabelHtml(g.l, dir, { vorbe: V, orizont: V.orizont });
    if (r.tip !== "moneda") corp = corp.split(SUG_MASURAT).join(SUG_MASURAT_ACT);
    // revizia Opus: tbIndTabelHtml pune nota „pe acțiuni n-a fost măsurată” când primește vorbe - pe monede e nota măsurată pe crypto
    else if (IndicatoriBot.MASURAT_DIRECTIE_ACT && IndicatoriBot.MASURAT_DIRECTIE) corp = corp.split(IndicatoriBot.MASURAT_DIRECTIE_ACT).join(IndicatoriBot.MASURAT_DIRECTIE);
  }
  return '<details class="tbTrendDet sugIndDet"' + (sugStare.indDeschis ? " open" : "") + '><summary>' + sugEsc(cap) + (sum ? '<span class="tbIndSumar" aria-hidden="true">' + sum + '</span>' : '') + '</summary>' + corp + '</details>';
}
function sugTvHtml(r) {
  var g = sugStare.ind[r.k];
  if (typeof TvNote === "undefined") return '<p class="tbSub">Nota TradingView vine cu detaliile, la clic pe rând.</p>';
  return '<div class="tvNote">' + TvNote.tabel(g ? g.tv : null, { directie: r.dirC === "short" ? "short" : "long", cu: "sugestia", actiuni: r.tip !== "moneda", la: g ? g.tvLa : null }) + '</div>';
}
// tema schimbată (tbTemaComuta din app.js): graficul fișei e un SVG cu culorile temei - se aduce și se desenează din nou
function sugTemaSchimbata() { sugStare.graf = {}; var el = typeof document !== "undefined" ? document.getElementById(sugVedere(sugStare.vedere) === "probe" ? "probe" : "sugestii") : null; if (!el || !el.classList || !el.classList.contains("on")) return; sugDeseneaza(); var r = sugRandAles(); if (r) sugGraficAdu(r); }   // revizia Opus: graficul se readuce doar dacă pagina e deschisă
// „De unde știu” și detaliile rămân deschise / închise peste redesenări (<details> nu-și poartă singur starea prin innerHTML)
if (typeof document !== "undefined" && document.addEventListener) document.addEventListener("toggle", function (e) {
  var t = e && e.target; if (!t || !t.classList) return;
  if (t.classList.contains("sugSurse")) sugStare.surseDeschis = !!t.open;
  if (t.classList.contains("sugIndDet")) sugStare.indDeschis = !!t.open;
}, true);
function sugHtml(d, acum) {
  d = d || {};
  if (sugVedere(sugStare.vedere) === "probe" && typeof prHtml === "function") return prHtml(d, acum);   // v100.312: pagina Probe (lib/probe-ecran.js)
  return '<div class="rlRasp sugErou" data-sug="rasp">' + sugFrazaHtml(d, acum) + '<p class="tbSub">Nicio listă de mai jos n-are un avantaj dovedit (auditul din 01.11, numărat pe zile, față de piața din aceleași zile, după cost): verdictul fiecăreia e lângă titlu, iar cum a mers regula e în fișa fiecărui rând. Un filtru, nu o predicție - judeci tu. Căderile mari și direcția pe 7 zile (monede Pionex, în probă) sunt pe pagina lor, cu caietul de păreri: <button type="button" class="t212BtnLinie sugSpreProbe" data-action-click="navTo(\'probe\',true)">🧪 Probe ›</button></p>' + sugSurseHtml(d, acum) + '</div>'   /* v100.344: + fraza mare și „De unde știu” */   /* v100.312: legătura stă în primul paragraf - pagina își păstrează cele 5 locuri */
    + sugPandaHtml(d.latime, d.boti, acum) + sugVerdicteHtml(d) + sugListaHtml(d, acum)
    + '<p class="tbSub" data-sug="nota">Regulile au fost fixate înainte de cifre și nu se ajustează după istoric; fiecare listă își spune intrarea, ieșirea și costul în fișă. Cum e urmărită fiecare listă scrie în fișa ei: „Pe ce aș porni” la 7 zile fixe, pe zile, față de piața din aceleași zile; revenirea US și EU la 10 zile de bursă, față de QQQ / Euro Stoxx 50 din aceleași zile (de la 16.11); Sectoarele și Trendul se judecă în jurnalul verdictelor (Trendul și în bilanțul robotului). Scoase de pe pagină la cererea ta (01.11), fără avantaj dovedit: Pe revenire (monede), Pentru short, Idei de cumpărare, Început de urcare, Revers timpuriu, Gap / Pre-market.</p>';
}
// v100.243: o secțiune își schimbă cifrele pe loc. Pagina întreagă se rescrie doar la primul desen
// sau când apare ori dispare un bloc. „arată toate” nu e parte din schelet: rămâne deschisă.
// v100.288: nici `randPlin` (cardul întins pe tot rândul de lib/asezare-randuri.js): nodul rămâne, clasa o scoate doar așezarea.
function sugSchelet(h) { return String(h || "").replace(/>([^<]*)</g, "><"); }
// v100.292 (revizia 01.11, 🔴1): clasa citită din atribut - pe <svg> className e SVGAnimatedString, iar String() dă „[object SVGAnimatedString]”;
// SVG-ul graficului e un bloc întreg (formele stau în atribute: d, x, y, pe care alinierea nu le sincronizează): egal doar dacă e identic
function sugClasa(n) { var c = n && n.getAttribute ? n.getAttribute("class") : null; return String(c == null ? (typeof n.className === "string" ? n.className : "") : c); }
function sugOpac(n) { return !!n && n.nodeType === 1 && /^svg$/i.test(String(n.tagName || "")); }
function sugAcelasiNod(a, b) {
  if (!a || !b || a.nodeType !== 1 || b.nodeType !== 1 || a.tagName !== b.tagName) return false;
  if (sugOpac(a)) return a.outerHTML === b.outerHTML;
  var ca = sugClasa(a).replace(/\brandPlin\b/g, "").replace(/\s+/g, " ").trim();
  var cb = sugClasa(b).replace(/\brandPlin\b/g, "").replace(/\s+/g, " ").trim();
  if (ca !== cb) return false;
  if ((a.getAttribute("href") || "") !== (b.getAttribute("href") || "")) return false;
  if ((a.getAttribute("data-action-click") || "") !== (b.getAttribute("data-action-click") || "")) return false;
  var ae = [], be = [], i, j;
  for (i = 0; i < a.childNodes.length; i++) if (a.childNodes[i].nodeType === 1) ae.push(a.childNodes[i]);
  for (j = 0; j < b.childNodes.length; j++) if (b.childNodes[j].nodeType === 1) be.push(b.childNodes[j]);
  if (ae.length !== be.length) return false;
  for (i = 0; i < ae.length; i++) if (!sugAcelasiNod(ae[i], be[i])) return false;
  return true;
}
function sugTexte(n, L) {
  for (var i = 0; i < n.childNodes.length; i++) {
    var c = n.childNodes[i];
    if (c.nodeType === 3) L.push(c);
    else if (c.nodeType === 1) sugTexte(c, L);
  }
}
function sugPeLoc(el, h) {
  if (!el || typeof document === "undefined") return false;
  var tmp = document.createElement("div"); tmp.innerHTML = h; var nou = tmp.firstElementChild;
  if (!nou || !sugAcelasiNod(el, nou)) return false;
  var a = [], b = []; sugTexte(el, a); sugTexte(nou, b);
  if (a.length !== b.length) return false;
  for (var i = 0; i < a.length; i++) if (a[i].nodeValue !== b[i].nodeValue) a[i].nodeValue = b[i].nodeValue;
  sugPuneTitle(el, nou);
  return true;
  function sugPuneTitle(x, y) {
    if (!x || x.nodeType !== 1 || !y || y.nodeType !== 1 || !x.getAttribute || !y.getAttribute) return;
    var t = y.getAttribute("title"), i, xe = [], ye = [];
    if (t) { if (x.getAttribute("title") !== t) x.setAttribute("title", t); }
    else if (x.getAttribute("title") != null && typeof x.removeAttribute === "function") x.removeAttribute("title");
    for (i = 0; i < x.childNodes.length; i++) if (x.childNodes[i].nodeType === 1) xe.push(x.childNodes[i]);
    for (i = 0; i < y.childNodes.length; i++) if (y.childNodes[i].nodeType === 1) ye.push(y.childNodes[i]);
    for (i = 0; i < xe.length && i < ye.length; i++) sugPuneTitle(xe[i], ye[i]);
  }
}
// v100.292: ajutoarele coloanelor grilelor de carduri (v100.244) au plecat odata cu grilele; lista + fisa au latimea din CSS (container query)
function sugAlinia(vechi, nou) {
  function elemente(n) {
    var L = [], i;
    for (i = 0; i < n.childNodes.length; i++) if (n.childNodes[i].nodeType === 1) L.push(n.childNodes[i]);
    return L;
  }
  function cheieRand(n) {
    var i, c, tag, t, j, act;
    if (!n || n.nodeType !== 1) return "";
    act = n.getAttribute ? n.getAttribute("data-action-click") : null;
    if (act) return "act:" + act;
    for (i = 0; i < n.childNodes.length; i++) {
      c = n.childNodes[i];
      if (!c || c.nodeType !== 1) continue;
      tag = String(c.tagName || "").toUpperCase();
      if (tag !== "B" && tag !== "BUTTON") continue;
      t = "";
      for (j = 0; j < c.childNodes.length; j++) if (c.childNodes[j].nodeType === 3) t += c.childNodes[j].nodeValue;
      t = t.replace(/\s+/g, " ").trim();
      if (t) return tag + ":" + t;
    }
    return "";
  }
  function cheieBaza(n) {
    var cls = sugClasa(n).replace(/\brandPlin\b/g, "").replace(/\bales\b/g, "").replace(/\s+/g, " ").trim();
    return String(n.tagName || "").toUpperCase() + "." + cls;
  }
  function chei(lista) {
    var vazut = {}, out = [], i, k, b;
    for (i = 0; i < lista.length; i++) {
      k = cheieRand(lista[i]);
      if (!k) {
        b = cheieBaza(lista[i]);
        vazut[b] = (vazut[b] || 0) + 1;
        k = b + "#" + vazut[b];
      } else {
        vazut[k] = (vazut[k] || 0) + 1;
        if (vazut[k] > 1) k = k + "#" + vazut[k];
      }
      out.push(k);
    }
    return out;
  }
  function puneClasa(a, b) {
    var clsV = " " + sugClasa(a).replace(/\s+/g, " ") + " ";
    var cls = sugClasa(b).replace(/\s+/g, " ").trim();
    if (clsV.indexOf(" randPlin ") >= 0 && (" " + cls + " ").indexOf(" randPlin ") < 0) cls = (cls + " randPlin").trim();
    a.className = cls;
    if (a.setAttribute) a.setAttribute("class", cls);
  }
  function puneLegatura(a, b) {
    var i, k, v, nume = ["href", "data-action-click", "title", "aria-pressed", "aria-expanded"];   // v100.292: rândul ales își schimbă și aria-pressed, nu doar clasa; v100.310: butonul „Arată încă” - aria-expanded
    for (i = 0; i < nume.length; i++) {
      k = nume[i];
      v = b.getAttribute ? b.getAttribute(k) : null;
      if (v) a.setAttribute(k, v);
      else if (a.getAttribute && a.getAttribute(k) != null && a.removeAttribute) a.removeAttribute(k);
    }
  }
  function alinia(a, b) {
    if (!a || !b || a.nodeType !== 1 || b.nodeType !== 1) return false;
    if (String(a.tagName).toUpperCase() !== String(b.tagName).toUpperCase()) return false;
    puneClasa(a, b);
    puneLegatura(a, b);
    var ae = elemente(a), be = elemente(b), ak = chei(ae), bk = chei(be);
    var harta = {}, i, j, gasit, ordine = [], folosit = {};
    for (i = 0; i < ae.length; i++) if (!harta[ak[i]]) harta[ak[i]] = ae[i];
    for (j = 0; j < be.length; j++) {
      gasit = harta[bk[j]];
      if (gasit && !folosit[bk[j]] && sugOpac(gasit)) {   // v100.292 (revizia 01.11, 🔴1): graficul se înlocuiește întreg când diferă
        if (gasit.outerHTML === be[j].outerHTML) { folosit[bk[j]] = 1; ordine.push(gasit); } else ordine.push(be[j]);
      } else if (gasit && !folosit[bk[j]]) {
        if (!alinia(gasit, be[j])) return false;
        folosit[bk[j]] = 1;
        ordine.push(gasit);
      } else ordine.push(be[j]);
    }
    for (i = 0; i < ae.length; i++) if (!folosit[ak[i]] && ae[i].parentNode) ae[i].parentNode.removeChild(ae[i]);
    // v100.312: ordinea AMESTECATĂ (text + elemente) a nodului nou. Înainte elementele treceau la capăt, iar spațiul dintre ele rămânea
    // în față: „<b>MA</b> <span>Mastercard</span>” ieșea „ MAMastercard” după prima reîmprospătare a datelor
    var bc = [], ta = [], tot = [], ei = 0, ti = 0, c;
    for (i = 0; i < b.childNodes.length; i++) bc.push(b.childNodes[i]);
    for (i = 0; i < a.childNodes.length; i++) if (a.childNodes[i].nodeType === 3) ta.push(a.childNodes[i]);
    for (i = 0; i < bc.length; i++) {
      c = bc[i];
      if (c.nodeType === 1) { if (ei < ordine.length) tot.push(ordine[ei++]); }
      else if (c.nodeType === 3) {
        if (ti < ta.length) { if (ta[ti].nodeValue !== c.nodeValue) ta[ti].nodeValue = c.nodeValue; tot.push(ta[ti]); } else tot.push(c);
        ti++;
      }
    }
    for (i = ta.length - 1; i >= ti; i--) if (ta[i].parentNode) ta[i].parentNode.removeChild(ta[i]);
    for (j = 0; j < tot.length; j++) a.appendChild(tot[j]);
    return true;
  }
  return alinia(vechi, nou);
}
// v100.292: --n (rândurile din coloana 1, pentru grila listă + fișă) se pune după FIECARE desen: alinierea pe loc nu sincronizează style-ul,
// deci --n rămânea cel de la primul desen (01.11, poza la 1920: 5 în loc de 74 ⇒ gol în listă după 5 rânduri)
function sugPuneN(el) {
  var c = el && el.querySelector ? el.querySelector(".sugCorp") : null, n = 0, i;
  if (!c || !c.children || !c.style || !c.style.setProperty) return 0;
  for (i = 0; i < c.children.length; i++) if (c.children[i].id !== "sugFisa" && !/\bsugPeste\b/.test(sugClasa(c.children[i]))) n++;   // v100.310: nici rândurile pliate
  c.style.setProperty("--n", String(n));
  return n;
}
function sugDeseneaza() {
  if (typeof document === "undefined") return;
  // v100.312: rădăcina vederii (Sugestii / Probe); cealaltă se golește - aceleași id-uri (sugFisa, sugGraf, sugR-…) ar fi de două ori în pagină
  var vd = sugVedere(sugStare.vedere), el = document.getElementById(SUG_VEDERI[vd].el); if (!el) return;
  for (var kv in SUG_VEDERI) if (kv !== vd) { var alt = document.getElementById(SUG_VEDERI[kv].el); if (alt && alt._sugH) { alt.innerHTML = '<p class="tbSub">Se încarcă…</p>'; alt._sugH = null; alt._sugP = null; } }
  var h = sugHtml(sugStare.d, Date.now()); if (el._sugH === h) return;
  // v100.310: alinierea pe loc mută nodurile în DOM ⇒ rândul apăsat pierdea focusul (Tab o lua de la capăt); îl pun la loc, fără derulare
  var fa = document.activeElement, faId = fa && fa.id && el.contains && el.contains(fa) ? fa.id : "";
  var tmp = document.createElement("div"); tmp.innerHTML = h;
  var nou = [].slice.call(tmp.children), vechi = [].slice.call(el.children), parti = nou.map(function (c) { return c.outerHTML; }), peLoc = vechi.length === nou.length;
  if (peLoc) for (var i = 0; i < nou.length; i++) {
    if (el._sugP && el._sugP[i] === parti[i]) continue;
    if (el._sugP && sugSchelet(el._sugP[i]) === sugSchelet(parti[i]) && sugPeLoc(vechi[i], parti[i])) continue;
    if (sugAlinia(vechi[i], nou[i])) continue;
    vechi[i].outerHTML = parti[i];
  } else el.innerHTML = h;
  el._sugH = h; el._sugP = parti;
  sugPuneN(el);
  var fb = faId ? document.getElementById(faId) : null;
  if (fb && fb !== document.activeElement && fb.focus) try { fb.focus({ preventScroll: true }); } catch (e) {}
}
async function sugPorneste(fortat) {
  sugSchimbaVedere("sugestii");   // v100.312: Probe are prPorneste (aceeași stare, altă vedere)
  sugDeseneaza();
  if (sugStare.inLucru || (!fortat && Date.now() - sugStare.la < 5 * 60000)) return;
  sugStare.inLucru = true; sugStare.la = Date.now();
  var d = sugStare.d, pas = async function (k, fn) { try { d[k] = await fn(); if (d.erori) delete d.erori[k]; } catch (e) { d.erori = d.erori || {}; d.erori[k] = String(e && e.message || e).slice(0, 80); } sugDeseneaza(); };   /* v100.344: eroarea ținută pe sursă (înainte: înghițită) */
  try {
    await Promise.all([
      pas("latime", function () { return getJSON("/api/istoric-bot?action=latime&scurt=1").then(function (r) { return r && r.latime || null; }); }),   /* v100.150 (I-584): lățimea pieței + pânda */
      pas("boti", function () { return getJSON("/api/bot-orders").then(function (r) { d.botiToti = r && Array.isArray(r.bots) ? r.bots.filter(function (b) { return b && (b.activ !== false || b.ruleaza === true); }).map(function (b) { return { s: String(b.baza || "").replace(/\.PERP$/, "").toUpperCase(), dir: String(b.directie || "").toLowerCase() }; }) : [];   /* v100.395: și boții de semnal pornit (activ:false, ruleaza:true), doar pentru monedele de bot */
        return r && Array.isArray(r.bots) ? r.bots.filter(function (b) { return b && b.activ !== false; }).map(function (b) { return { s: String(b.baza || "").replace(/\.PERP$/, "").toUpperCase(), dir: String(b.directie || "").toLowerCase() }; }) : []; }); }),
      pas("cont", async function () { if (typeof contTotAsigura === "function") await contTotAsigura(); return true; }),   /* v100.306 (I-824): boții închiși, pentru frâna din regula „azi nu” */
      pas("clasament", async function () { var c = await getJSON("/api/istoric-bot?action=clasament"); return c && c.clasament || null; }),
      pas("monedeBot", function () { return getJSON("/api/istoric-bot?action=monedeBot").then(function (r) { return r && r.monedeBot || null; }); }),   /* v100.395: monedele de bot direcțional */
      pas("trendPuternic", function () { return getJSON("/api/istoric-bot?action=trendPuternic").then(function (r) { return r && r.trendPuternic || null; }); }),   /* v100.403: trend puternic acum */
      pas("sugMonede", function () { return getJSON("/api/istoric-bot?action=sugestii&porn=1"); }),   /* v100.344: istoricul doar cu notările „Pe ce aș porni” din 14 zile */
      pas("idei", function () { return getJSON("/api/t212?action=idei"); }),
      pas("sugActiuni", function () { return getJSON("/api/t212?action=sugestii"); }),
      pas("sectoare", function () { return getJSON("/api/istoric-bot?action=sectoareTop").then(function (r) { return r && r.sectoare || null; }); }),   /* v100.178 */
      pas("trend12", function () { return getJSON("/api/istoric-bot?action=trend12").then(function (r) { return r && r.trend || null; }); }),   /* v100.190 */
      pas("probaGrid", function () { return getJSON("/api/istoric-bot?action=probaGrid").then(function (r) { return r && r.proba || null; }); }),   /* v100.344: proba gridului */
      pas("caderi", function () { return getJSON("/api/istoric-bot?action=caderi").then(function (r) { return r && r.caderi || null; }); }),
      pas("directie", function () { return getJSON("/api/istoric-bot?action=directie").then(function (r) { return r && r.directie || null; }); })   /* v100.311: direcția pe 7 zile (în probă); rândul de deasupra: v100.308, căderile de ieri (în probă) */
    ]);
  } finally { sugStare.inLucru = false; }
  sugDeseneaza();
  try { var ra = sugRandAles(); await Promise.all([sugGraficAdu(ra), sugIndAdu(ra)]); } catch (e) {}   // v100.292: graficul fișei rândului ales; v100.344: + detaliile
}
