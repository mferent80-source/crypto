// PROBA șansei din mesajul „prețul e la X% de marginea…” (p-margine, colector v101.226) - pe date NEVĂZUTE (mers înainte), înainte de livrare.
//
// DE CE: cercetare-v100373-marginea.mjs a probat cifra la 1% … 4% de margine; mesajul pleacă SUB 1%. Scris înainte de a vedea vreun rezultat (16.12.2026).
// IPOTEZA: aceeași (Probabilitati.pentruBot, doar pe barele de până la clipa t, spune cât de des e atins un nivel la x% de preț), la x mic.
// PRAGUL, neschimbat: pe fiecare orizont, (a) Brier sub cel al ratei de bază constante; (b) în fiecare cutie cu ≥ 30 de cazuri,
//   |zis − întâmplat| ≤ 10 puncte; (c) cutiile urcă. În plus, (d) (b) ține și pe fiecare distanță luată separat (altfel o distanță o ascunde pe alta).
//   Un orizont care pică NU intră în mesaj. O singură rulare, o singură definiție; nimic ales după.
// CE SE PUNE: distanțele 0,25 / 0,5 / 0,75 / 1% (rotite), jos și sus; orizonturile 1 h și 4 h (cele din mesaj); clipe la 48 de ore.
// DATELE: toate monedele din data/istoric-1h cu ≥ 1.500 de bare (doar citire; principalul). Monedele aceleiași clipe se mișcă împreună ⇒
//   numărul de zile e scris lângă fiecare cutie, iar abaterea pe zile (media pe zi) alături.
// REZULTATUL (16.12.2026, o singură rulare, 67 de minute, 77 de monede, 20.336 de cifre): (a) (b) (c) TREC la 1 h și la 4 h (cea mai mare abatere pe
//   cutii 4,4 / 4,2 puncte; Brier 21,2 față de 24,8 și 19,6 față de 22,1). (d) PICĂ la amândouă, în trei cutii mici (153 de cazuri), mereu zis PREA
//   PUȚIN: 1 h la 0,25% (59 de cazuri: zis 46, atins 59) și la 0,5% (51: 22 ⇒ 37); 4 h la 0,5% (43: 44 ⇒ 63). După regula de mai sus cifrele NU
//   intrau; au intrat prin hotărârea lui Marius, luată după ce a văzut picarea (16.12: „da”). Deci: orientare, nu cifră probată la fiecare distanță.
//   node scripts/cercetare-v100409-marginea-aproape.mjs [--date=C:/…/istoric-1h]
import fs from "node:fs"; import vm from "node:vm"; import path from "node:path"; import { fileURLToPath } from "node:url";
const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), ORA = 3600000;
const DATE = (process.argv.find((x) => x.startsWith("--date=")) || "--date=C:/Users/Cimin/crypto/data/istoric-1h").slice(7);
const c = vm.createContext({ console, Math, Date, JSON, Number, String, Array, Object, isFinite, parseFloat, parseInt, Intl }); c.globalThis = c; c.window = c;
for (const f of ["text-ro.js", "grid-calcul.js", "probabilitati.js"]) vm.runInContext(fs.readFileSync(path.join(RAD, "public", "lib", f), "utf8"), c, { filename: f });
const PB = c.Probabilitati, X = [0.0025, 0.005, 0.0075, 0.01], H = [1, 4], R = [];
let monede = 0;
for (const fis of fs.readdirSync(DATE).filter((f) => f.endsWith(".json")).sort()) {
  let bare; try { bare = c.GridCalcul.bare(JSON.parse(fs.readFileSync(path.join(DATE, fis), "utf8"))); } catch { continue; }
  if (!bare || bare.length < 1500) continue;
  monede++;
  let k = monede;   // distanța începe diferit la fiecare monedă: altfel aceeași zi ar avea aceeași distanță la toate
  for (let i = 1200; i + 5 < bare.length; i += 48, k++) {
    const x = X[k % X.length], p = bare[i].c, rez = PB.pentruBot(bare.slice(0, i + 1), { acum: bare[i].t + ORA, pret: p, dir: "long", jos: p * (1 - x), sus: p * (1 + x) });
    if (!rez) continue;
    for (const h of H) for (const parte of ["jos", "sus"]) {
      const f = rez.iese[parte + h]; if (!f) continue;
      const fer = bare.slice(i + 1, i + 1 + h); if (fer.length < h || fer[fer.length - 1].t !== bare[i].t + h * ORA) continue;
      R.push({ t: bare[i].t, h, parte, x, p: f.p, y: (parte === "jos" ? fer.some((b) => b.l <= p * (1 - x)) : fer.some((b) => b.h >= p * (1 + x))) ? 1 : 0 });
    }
  }
}
const z1 = (v) => (Math.round(v * 1000) / 10).toFixed(1).replace(".", ","), med = (L, f) => L.reduce((s, r) => s + f(r), 0) / L.length, CUT = [0, 0.1, 0.25, 0.5, 0.75, 1.0001];
console.log(monede + " monede · " + R.length + " cifre judecate");
const cutii = (L, eticheta) => {
  let ok = true, urca = true, ant = -1;
  for (let j = 0; j + 1 < CUT.length; j++) {
    const q = L.filter((r) => r.p >= CUT[j] && r.p < CUT[j + 1]); if (!q.length) continue;
    const pm = med(q, (r) => r.p), rata = med(q, (r) => r.y), dif = Math.abs(pm - rata), zi = new Map();
    for (const r of q) { const z = Math.floor(r.t / 864e5), e = zi.get(z) || [0, 0]; e[0] += r.p - r.y; e[1]++; zi.set(z, e); }
    const pz = [...zi.values()].map((e) => e[0] / e[1]);
    if (q.length >= 30) { if (dif > 0.10) ok = false; if (rata < ant - 0.02) urca = false; ant = rata; }
    console.log("   " + eticheta + z1(CUT[j]).padStart(5) + "–" + z1(Math.min(1, CUT[j + 1])) + "%: " + String(q.length).padStart(5) + " cazuri / " + String(zi.size).padStart(3) + " zile · zis " + z1(pm).padStart(5) + " · atins " + z1(rata).padStart(5) + " · abatere " + z1(dif).padStart(4) + " (pe zile " + z1(Math.abs(med(pz, (v) => v))) + ")" + (q.length < 30 ? " nejudecată" : ""));
  }
  return { ok, urca };
};
for (const h of H) {
  const L = R.filter((r) => r.h === h), baza = med(L, (r) => r.y), br = med(L, (r) => (r.p - r.y) ** 2), b0 = med(L, (r) => (baza - r.y) ** 2);
  console.log("\n=== " + h + " h · " + L.length + " cifre · atins " + z1(baza) + "% · Brier " + z1(br) + " față de " + z1(b0) + " ⇒ (a) " + (br < b0 ? "TRECE" : "PICĂ"));
  const t = cutii(L, ""); let d = true;
  for (const x of X) d = cutii(L.filter((r) => r.x === x), "[" + String(x * 100).replace(".", ",") + "%] ").ok && d;
  console.log("   (b) " + (t.ok ? "TRECE" : "PICĂ") + " · (c) " + (t.urca ? "TRECE" : "PICĂ") + " · (d) " + (d ? "TRECE" : "PICĂ"));
}
