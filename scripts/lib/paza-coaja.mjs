// v100.402 (01.12.2026, el: „fa idei”): judecata și fluxul pazei cojii. Modul pur (fără rețea, fără ceas, fără browser).
// De ce e nevoie de pază: de la v100.401 codul paginii vine din coaja service worker-ului, dar pe 127.0.0.1 / localhost calea asta e
// oprită dinadins, iar toate celelalte probe de ecran și paza paginilor de la 07:50 deschid pagina pe 127.0.0.1 ⇒ o stricăciune a cojii
// (pagina care nu pornește din ea, codul care a început să meargă iar la server) n-ar fi văzut-o nimeni. Paza de pe VPS
// (scripts/vps/paza-coaja.mjs) deschide pagina sub un nume de gazdă legat de 127.0.0.1 și judecă aici rândurile măsurătorii
// (scripts/masoara-coaja-browser.mjs - un rând pe deschidere). Pragurile sunt ALESE (ce merită un mesaj), nu dovedite.
export const MIN_COD = 100;   // pagina cere peste 100 de fișiere de cod; mult mai puține = n-a ajuns până la capăt sau s-a schimbat felul de încărcare

const cate = (n, unu, multe) => (n === 1 ? unu : n < 20 ? n + " " + multe : n + " de " + multe);
const GREU = { critic: 2, atentie: 1 };

// randuri: [{ nume, stapan (service worker-ul stăpânește pagina), html (versiunea din pagină), navTo, tablo (scripturile au rulat),
//             cod, dinCoaja, reteaPrinSw, codPicat, staticePicate, exceptii, primaExceptie, codSosit,
//             swNumarat (rețeaua țintei service worker-ului a putut fi urmărită), swRetea, swReteaCod, swReteaStatice }]
// d: { versiune (cea din depozit), serviceWorker (a preluat pagina) }
// ⇒ { ok, abateri: [{ cheie (stabilă, fără cifre - după ea se recunoaște abaterea la a doua măsurătoare), nivel, text }], rezumat }
export function judecaCoaja(randuri, d) {
  const dd = d || {}, toate = Array.isArray(randuri) ? randuri.filter(Boolean) : [], abateri = [];
  const pune = (cheie, nivel, text) => { if (!abateri.some((a) => a.cheie === cheie)) abateri.push({ cheie, nivel, text }); };
  if (!toate.length) { pune("nimic", "critic", "măsurătoarea nu a deschis nicio pagină"); return { ok: false, abateri, rezumat: "nicio deschidere" }; }
  const cuSw = toate.filter((r) => r.stapan);
  if (!dd.serviceWorker || !cuSw.length) { pune("fara-sw", "atentie", "service worker-ul nu a preluat pagina în timpul măsurătorii - coaja nu a putut fi verificată"); return { ok: false, abateri, rezumat: "fără service worker" }; }
  // pagina care nu pornește se caută la FIECARE deschidere; restul se judecă pe ultima (cea mai așezată)
  for (const r of cuSw) if (r.navTo !== "function" || r.tablo === "undefined") pune("nu-porneste", "critic", "pagina nu pornește din coajă: scripturile nu au rulat până la capăt (" + r.nume + ")");
  const r = cuSw[cuSw.length - 1];
  if (dd.versiune && r.html !== dd.versiune) pune("versiune", "atentie", "pagina servită are " + (r.html || "nicio versiune") + ", iar depozitul are " + dd.versiune);
  if (r.cod < MIN_COD) pune("putin-cod", "atentie", "doar " + cate(r.cod, "un fișier", "fișiere") + " de cod cerute de pagină (aștept peste " + MIN_COD + ")");
  if (r.dinCoaja < r.cod) pune("cod-la-retea", "atentie", "codul nu vine din coajă: " + (r.cod - r.dinCoaja) + " din " + r.cod + " fișiere au mers la server");
  if (r.codPicat > 0) pune("cod-picat", "critic", cate(r.codPicat, "un fișier", "fișiere") + " de cod au răspuns cu eroare");
  if (r.staticePicate > 0) pune("statice-picate", "atentie", cate(r.staticePicate, "un fișier static (font / pictogramă) nu a ajuns", "fișiere statice (fonturi / pictograme) nu au ajuns") + " în pagină");
  if (r.exceptii > 0) pune("erori", "atentie", cate(r.exceptii, "o eroare", "erori") + " JavaScript la deschidere, prima: " + (r.primaExceptie || "fără text"));
  // zero drumuri ale service worker-ului e cu neputință (pagina și datele trec mereu prin el) ⇒ numărătoarea n-a mers, nu „totul e bine”
  const numarat = r.swNumarat !== false && r.swRetea > 0;
  if (!numarat) pune("sw-nenumarat", "atentie", "nu am putut număra drumurile service worker-ului la server (ținta lui nu s-a lăsat urmărită) - verificarea e pe jumătate");
  else {
    /* doar cazul ascuns: pagina spune „din coajă”, dar service worker-ul tot a mers la server (altfel e același fapt cu rândul de mai sus) */
    if (r.swReteaCod > 0 && r.dinCoaja >= r.cod) pune("sw-cod", "atentie", cate(r.swReteaCod, "o cerere", "cereri") + " de cod făcute de service worker la server, deși pagina e la zi");
    if (r.swReteaStatice > 0) pune("sw-statice", "atentie", cate(r.swReteaStatice, "o cerere", "cereri") + " de fonturi / pictograme făcute de service worker la server, deși pagina e la zi");
  }
  const rezumat = r.dinCoaja + " din " + r.cod + " fișiere de cod din coajă" + (numarat ? ", " + cate(r.swRetea, "un drum", "drumuri") + " ale service worker-ului la server (pagina și datele)" : "") + (r.codSosit ? ", cod sosit în " + r.codSosit + " ms" : "");
  return { ok: !abateri.length, abateri, rezumat };
}

// ce s-a găsit la ambele măsurători, după CHEIE (textul poartă cifre care se schimbă: „7 din 110”, apoi „6 din 110”); rămâne textul celei de-a doua
export function repetate(prima, aDoua) { const k = new Set((prima || []).map((x) => x.cheie)); return (aDoua || []).filter((x) => k.has(x.cheie)); }

// mesajul pentru canalul de alerte: nivelul cel mai grav, toate abaterile; fără abateri ⇒ null (niciun mesaj)
export function mesajCoaja(j, motiv) {
  if (!j || j.ok || !j.abateri || !j.abateri.length) return null;
  const nivel = j.abateri.reduce((n, a) => ((GREU[a.nivel] || 0) > (GREU[n] || 0) ? a.nivel : n), "atentie");
  return {
    nivel,
    titlu: "Radarul: coaja paginii nu merge cum trebuie",
    mesaj: j.abateri.map((a) => "• " + a.text).join("\n") + "\nPână se repară, Ctrl+F5 ocolește service worker-ul și ia totul din rețea." + (motiv ? " (paza cojii, " + motiv + ")" : ""),
  };
}

// Fluxul unei ture de pază, cu tot ce atinge lumea dat din afară (ca să poată fi probat):
//   sanatos() ⇒ serverul local răspunde · masoara() ⇒ judecata unei măsurători (aruncă dacă nu a putut măsura) · asteapta(ms) · scrie(text) · anunta(mesaj)
// Regula: pe Discord pleacă un mesaj doar dacă NICIUNA din cele două măsurători (la un minut distanță) nu a ieșit bine - o pățanie trecătoare
// (o abatere sau un browser care nu a pornit) nu sună. Abaterile anunțate sunt cele de la a doua măsurătoare; cele repetate (după cheie)
// stau primele. Serverul oprit nu e treaba pazei cojii: pana lui are alerta ei, iar „coaja nu merge” ar fi un diagnostic greșit.
// ⇒ { cod: 0 bine · 1 abateri anunțate · 2 nu a putut măsura (sau serverul nu răspunde), anuntat }
export async function ruleazaPaza(o) {
  const { sanatos, masoara, asteapta, scrie, anunta, motiv = "", oData = false, pauzaMs = 60000 } = o;
  if (!(await sanatos())) { scrie("serverul nu răspunde - paza cojii nu are ce măsura (pana serverului are alerta ei)"); return { cod: 2, anuntat: false }; }
  const una = async () => { try { return { j: await masoara() }; } catch (e) { return { eroare: String(e && e.message || e).slice(0, 300) }; } };
  const spune = (x) => (x.eroare ? "măsurătoarea a picat: " + x.eroare : "abateri: " + x.j.abateri.map((a) => "[" + a.nivel + "] " + a.text).join(" | ") + " (" + x.j.rezumat + ")");
  let prima = await una(), ultima = prima;
  if (prima.j && prima.j.ok) { scrie("ok: " + prima.j.rezumat); return { cod: 0, anuntat: false }; }
  if (!oData) {
    scrie("prima măsurătoare - " + spune(prima) + " - măsor din nou peste un minut");
    await asteapta(pauzaMs);
    ultima = await una();
    if (ultima.j && ultima.j.ok) { scrie("ok la a doua măsurătoare (prima a fost o pățanie trecătoare): " + ultima.j.rezumat); return { cod: 0, anuntat: false }; }
  }
  scrie((oData ? "" : "a doua măsurătoare - ") + spune(ultima));
  if (ultima.eroare) {
    const inainte = prima !== ultima && prima.j ? "\nLa prima măsurătoare: " + prima.j.abateri.map((a) => a.text).join("; ") + "." : "";
    await anunta({ nivel: "atentie", titlu: "Radarul: paza cojii nu a putut măsura", mesaj: ultima.eroare + inainte + "\nCoaja paginii a rămas neverificată în tura asta" + (motiv ? " (" + motiv + ")" : "") + ". Jurnal pe VPS: data\\paza-coaja.log." });
    return { cod: 2, anuntat: true };
  }
  // cele văzute de ambele dăți stau primele; restul celei de-a doua măsurători după ele
  const rep = prima !== ultima && prima.j ? repetate(prima.j.abateri, ultima.j.abateri) : [];
  const abateri = [...rep, ...ultima.j.abateri.filter((a) => !rep.includes(a))];
  await anunta(mesajCoaja({ ok: false, abateri, rezumat: ultima.j.rezumat }, motiv));
  return { cod: 1, anuntat: true };
}
