// Tura „Semnale aliniate” a colectorului. La 5 minute: universul, prețul și spreadul de pe Pionex (2 cereri, prin serverul Radarului), lumânările de la
// Binance Futures (alt canal, alt buget: lista recitită de pe Pionex ar fi cerut ~28.800 de cereri pe zi din ~10.000). Regula: public/lib/semnale-aliniate.js;
// regulile jurnalului, scrise înaintea rezultatelor: docs/cercetare/2026-12-14-semnale-aliniate.md. Tot ce atinge rețeaua, discul și ceasul vine din `d`.
const FAPI = "https://fapi.binance.com/fapi/v1", MIN = 60000, PAS5 = 5 * MIN, ORA = 3600000, ZI = 86400000;
export const REGULI = { top: 100, limite: { "4h": 220, "1h": 260, "15m": 300, "5m": 499, "1m": 200 }, cost: 0.0013, vazutMin: 10, orizonturi: [1, 4, 24], zileVerdict: 60, minIntrari: 200, p: 0.9875, altPret: 0.03, asteptareMs: 20000, preaMultMs: 10 * MIN, totusiOre: 4, maxZile: 5, minMasurate: 0.8 };
const TIPURI = ["proaspat", "retragere"];
const r6 = (x) => Math.round(x * 1e6) / 1e6, ziua = (t) => new Date(t).toISOString().slice(0, 10);

/* numele contractului Binance: la fel, sau cu 1000 / 1000000 în față (prețul e de atâtea ori mai mare) */
export function contractBinance(s, pe) {
  for (const m of [1, 1000, 1000000]) { const n = (m === 1 ? "" : String(m)) + s + "USDT"; if (pe.has(n)) return { sym: n, mult: m }; }
  return null;
}
export function universul({ tickere, carte, simboluri, eCrypto, excluse, forma, A }) {
  const c = new Map((carte || []).map((x) => [x.symbol, x])), activ = new Set((simboluri || []).filter((x) => !x.status || x.status === "TRADING").map((x) => x.symbol)), n = { spread: 0 }, l = [];
  for (const t of tickere || []) {
    const m = /^([A-Z0-9]{1,20})_USDT_PERP$/.exec(String(t && t.symbol)); if (!m || !activ.has(t.symbol)) continue;
    if (!eCrypto(m[1]) || forma.has(m[1]) || excluse.has(m[1] + "USDT")) continue;
    const b = c.get(t.symbol) || {}, pret = Number(t.close), vol = Number(t.amount); if (!(pret > 0) || !(vol > 0)) continue;
    if (!A.spreadBun(b.bidPrice, b.askPrice)) { n.spread++; continue; }
    l.push({ s: m[1], vol, pret });
  }
  l.sort((a, b) => b.vol - a.vol || (a.s < b.s ? -1 : 1));
  return { lista: l.slice(0, REGULI.top), n };
}
/* barele rămân la scara Binance: regula și jurnalul folosesc doar raporturi de preț */
const bara = (k) => ({ time: Number(k[0]), open: Number(k[1]), high: Number(k[2]), low: Number(k[3]), close: Number(k[4]) });
const areGol = (b, pas) => b.some((x, i) => i > 0 && x.time - b[i - 1].time !== pas);
/* lumânările ținute în memorie; se aduce doar coada. O gaură între bare ⇒ istoricul întreg, cel mult o dată pe oră (gaura poate fi și la bursă) */
export async function aduBare(d, mem, sym, tf, la5) {
  const pas = d.A.PAS[tf], k = sym + "|" + tf, acum = d.acum(), T = Math.floor(la5 / pas) * pas - pas, v = mem.bare.get(k) || [], ult = v.length ? v[v.length - 1].time : null, tot = REGULI.limite[tf];
  if (!mem.gol) mem.gol = new Map();
  const reface = areGol(v, pas) && !(acum - (mem.gol.get(k) || 0) < ORA);
  if (ult !== null && ult >= T && !reface) return v;
  /* coada se numără de la ceasul de acum, nu de la începutul turei: o tură pornită târziu ar lăsa altfel un gol */
  const lipsa = ult === null || reface ? Infinity : (Math.floor(acum / pas) * pas - ult) / pas, lim = lipsa < 90 ? lipsa + 2 : tot;
  if (reface) mem.gol.set(k, acum);
  const r = await d.binance(`${FAPI}/klines?symbol=${sym}&interval=${tf}&limit=${lim}`);
  if (!Array.isArray(r) || !r.length) return v;
  const noi = r.map(bara).filter((x) => x.time + pas <= acum), o = new Map((lim === tot ? [] : v).concat(noi).map((x) => [x.time, x]));
  const t = [...o.values()].sort((a, b) => a.time - b.time).slice(-tot);
  if (lim === tot && areGol(t, pas)) mem.gol.set(k, acum);
  mem.bare.set(k, t); return t;
}

/* notarea: doar intrările văzute pe viu; aceeași monedă, parte și tip cel mult o dată la 4 ore (orizontul verdictului: altfel o ezitare pe 5m ar număra
   același pariu de mai multe ori). Odată cu prima notare a turei se ține și lista monedelor măsurate ATUNCI: ea e piața la judecată */
export function noteaza(jr, lista, la5, piata) {
  const noi = [];
  for (const x of lista) {
    if (!TIPURI.includes(x.stare) || !(x.min5 <= REGULI.vazutMin)) continue;
    if (jr.deschise.some((e) => e.s === x.s && e.parte === x.parte && e.tip === x.stare && la5 - e.la < REGULI.totusiOre * ORA)) continue;
    const e = { s: x.s, c: x.c, parte: x.parte, tip: x.stare, la: la5 }; jr.deschise.push(e); noi.push(e);
  }
  if (noi.length) { jr.piata = jr.piata || {}; jr.piata[la5] = piata; }
  return noi;
}
/* judecata, după 24 h întregi: M = în partea semnalului minus costul; E = față de media monedelor măsurate la notare, aceeași parte, aceeași fereastră.
   inchideri(contract) = Map ora închiderii → preț; un contract scos de pe bursă (lipsește din pe) se închide la ultimul lui preț */
export function judeca(e, inchideri, piata, pe) {
  const d = e.parte === "long" ? 1 : -1, o = {};
  const la = (sym, t) => { const m = inchideri(sym); if (!m) return null; if (m.has(t)) return m.get(t); if (!pe || pe.has(sym)) return null; let u = null; for (const [k, v] of m) if (k >= e.la && k <= t) u = v; return u; };
  const p0 = la(e.c, e.la); if (!p0) return null;
  for (const h of REGULI.orizonturi) {
    const t = e.la + h * ORA, p1 = la(e.c, t); if (!p1) return null;
    let s = 0, n = 0;
    for (const z of piata) { const a = la(z, e.la), c = la(z, t); if (a && c) { s += c / a - 1; n++; } }
    if (n < 20 || n < REGULI.minMasurate * piata.length) return null;
    const r = d * (p1 / p0 - 1); o[h] = { M: r - REGULI.cost, E: r - d * (s / n) };
  }
  return o;
}
export function aduna(jr, e, o) {
  const z = ziua(e.la), k = (jr.zile[z] = jr.zile[z] || {}), t = (k[e.tip] = k[e.tip] || { n: 0 }); t.n++;
  for (const h of REGULI.orizonturi) for (const c of ["M", "E"]) t[c + h] = r6((t[c + h] || 0) + o[h][c]);
}
/* verdictul se citește O dată, pe 4 h, când tipul are 60 de zile și 200 de intrări, numai din zile UTC încheiate și judecate până la capăt; apoi rămâne scris */
export function rezumat(jr, raport, acum) {
  const o = {};
  for (const tip of TIPURI) {
    const ramase = new Set(jr.deschise.filter((e) => e.tip === tip).map((e) => ziua(e.la)));
    const z = Object.entries(jr.zile).filter(([k]) => k < ziua(acum) && !ramase.has(k)).map(([, x]) => x[tip]).filter((x) => x && x.n > 0), n = z.reduce((a, x) => a + x.n, 0);
    if (!jr.verdict[tip] && z.length >= REGULI.zileVerdict && n >= REGULI.minIntrari) {
      const r = (c) => raport(z.map((x) => ({ n: x.n, s: x[c + 4] })), REGULI.p), M = r("M"), E = r("E");
      jr.verdict[tip] = { v: M.lo > 0 && E.lo > 0 ? "merge" : E.hi < 0 ? "nu-ajuta" : "n-am-aflat", la: acum, n, zile: z.length, M: r6(M.est), Mlo: r6(M.lo), Mhi: r6(M.hi), E: r6(E.est), Elo: r6(E.lo), Ehi: r6(E.hi) };
    }
    o[tip] = { n, zile: z.length, verdict: jr.verdict[tip] || null };
  }
  return { ...o, deschise: jr.deschise.length, pierdute: jr.pierdute, deLa: jr.deLa, zileVerdict: REGULI.zileVerdict, minIntrari: REGULI.minIntrari };
}

export async function turaSemnaleAliniate(d, mem) {
  const acum = d.acum(), la5 = Math.floor(acum / PAS5) * PAS5, A = d.A;
  if (mem.la5 === la5 || acum - la5 < REGULI.asteptareMs) return null;
  if (!mem.bare) mem.bare = new Map();
  if (!mem.jr) { const j = d.jurnalDisc.citeste(); if (!j) throw new Error("jurnalul alinierilor e stricat pe disc - nu scriu peste el"); mem.jr = { deschise: [], zile: {}, pierdute: 0, verdict: {}, piata: {}, deLa: acum, ...j }; }
  if (d.binance.reia && !d.binance.reia()) throw new Error("Binance a interzis IP-ul (418) - sar tura");
  const [tk, bk, simboluri, excluse] = await Promise.all([d.cere("/api/market?type=pionex_tickers&market=PERP"), d.cere("/api/market?type=pionex_book&market=PERP"), d.simboluri(), d.excluse()]);
  const tickere = tk && tk.data && tk.data.tickers, carte = bk && bk.data && bk.data.tickers;
  if (!Array.isArray(tickere) || !tickere.length || !Array.isArray(carte) || !carte.length) throw new Error("lista sau cartea Pionex n-a venit");
  if (!mem.pe || acum - mem.peLa > 6 * ORA) {
    const i = await d.binance(FAPI + "/exchangeInfo"); if (!i || !Array.isArray(i.symbols)) throw new Error("lista Binance n-a venit");
    mem.pe = new Set(i.symbols.filter((x) => x.contractType === "PERPETUAL" && x.status === "TRADING").map((x) => x.symbol)); mem.peLa = acum;
  }
  const U = universul({ tickere, carte, simboluri, eCrypto: d.eCrypto, excluse, forma: new Set(d.formaActiuni(simboluri)), A });
  const n = { univers: U.lista.length, spread: U.n.spread, faraBinance: 0, altPret: 0, lipsa: 0, masurate: 0, nealiniate: 0, nehotarate: 0 }, lista = [], masurate = [], contract = new Map();
  const lucru = U.lista.slice(); let i = 0;
  const unul = async (u) => {
    const c = contractBinance(u.s, mem.pe); if (!c) { n.faraBinance++; return; }
    contract.set(u.s, c);
    const set = {}; for (const tf of ["4h", "1h", "15m", "5m"]) set[tf] = await aduBare(d, mem, c.sym, tf, la5);
    const u5 = set["5m"][set["5m"].length - 1];
    if (u5 && Math.abs(u5.close / c.mult / u.pret - 1) > REGULI.altPret) { n.altPret++; return; }
    let r = A.analizeaza(set, la5); if (r.lipsa) { n.lipsa++; return; }
    n.masurate++; masurate.push(c.sym);
    if (!r.parte) { n.nealiniate++; return; } if (!r.stare) { n.nehotarate++; return; }
    set["1m"] = await aduBare(d, mem, c.sym, "1m", la5); r = A.analizeaza(set, la5);
    lista.push({ s: u.s, c: c.sym, min5: r.min5, parte: r.parte, stare: r.stare, dir: r.dir, min: r.min, plin: !!r.plin, mers: r6(r.mers), motive: r.motive, pret: u.pret, vol: Math.round(u.vol) });
  };
  await Promise.all(Array.from({ length: 4 }, async () => { while (i < lucru.length) await unul(lucru[i++]); }));
  if (n.masurate < REGULI.minMasurate * (n.univers - n.faraBinance)) throw new Error("prea puține monede măsurate (" + n.masurate + " din " + n.univers + ") - rămâne lista de dinainte");
  lista.sort((a, b) => a.min - b.min || (a.s < b.s ? -1 : 1));

  if (d.acum() - la5 > REGULI.preaMultMs) throw new Error("tura a durat prea mult - las lista de dinainte, nu notez la un preț vechi");

  /* jurnalul: întâi judec ce a împlinit 24 h, apoi notez ce e nou. După o oprire lungă barele din memorie nu ajung: istoric mai lung, cel mult 5 zile */
  const jr = mem.jr, gata = jr.deschise.filter((e) => la5 - e.la >= ZI), idx = new Map(), piataDin = (e) => (jr.piata && jr.piata[e.la]) || [];
  const prea = (e) => la5 - e.la > REGULI.maxZile * ZI, deAdus = new Map();
  for (const e of gata) if (!prea(e)) for (const s of new Set([e.c, ...piataDin(e)])) deAdus.set(s, Math.min(deAdus.get(s) || Infinity, e.la));
  const cozi = [...deAdus]; let q = 0;
  const unaCoada = async ([s, la]) => {
    let b = la5 - la > 40 * ORA ? await d.binance(`${FAPI}/klines?symbol=${s}&interval=5m&limit=1500`) : null;
    b = Array.isArray(b) ? b.map(bara).filter((x) => x.time + PAS5 <= la5) : la5 - la > 40 * ORA ? [] : await aduBare(d, mem, s, "5m", la5);
    idx.set(s, new Map(b.map((x) => [x.time + PAS5, x.close])));
  };
  await Promise.all(Array.from({ length: 4 }, async () => { while (q < cozi.length) await unaCoada(cozi[q++]); }));
  const scoase = new Set();
  for (const e of gata) {
    const o = prea(e) ? null : judeca(e, (s) => idx.get(s), piataDin(e), mem.pe);
    if (o) aduna(jr, e, o); else if (prea(e)) jr.pierdute++; else continue;
    scoase.add(e);
  }
  jr.deschise = jr.deschise.filter((e) => !scoase.has(e));
  noteaza(jr, lista, la5, masurate);
  const folosite = new Set(jr.deschise.map((e) => String(e.la))); for (const k of Object.keys(jr.piata || {})) if (!folosite.has(k)) delete jr.piata[k];
  const rez = rezumat(jr, d.raport, acum); d.jurnalDisc.scrie(jr);
  /* memoria: contractele din univers; la cele ieșite între timp doar 5m, cât mai au o notare de judecat */
  const acumIn = new Set([...contract.values()].map((c) => c.sym)), tin5 = new Set(jr.deschise.flatMap((e) => [e.c, ...piataDin(e)]));
  for (const k of mem.bare.keys()) { const [s, tf] = k.split("|"); if (!acumIn.has(s) && !(tf === "5m" && tin5.has(s))) { mem.bare.delete(k); mem.gol.delete(k); } }
  await d.trimite("/api/istoric-bot?action=aliniate", { la: la5, n, lista: lista.map(({ c, min5, ...x }) => x), jurnal: rez });
  mem.la5 = la5;
  return { facut: true, n, lista };
}
