/* v100.404 (04.12.2026): reface cifra notei de Short din fișa „Trend puternic acum” din datele brute ale probei trend - t-ul lui E pe fiecare
   din cele 1.000 de liste la întâmplare (data/studiu-trend-puternic-placebo.json, scris de `studiu-v100403-trend-puternic.mjs --doar-placebo`
   la 03.12.2026 00:47; o copie în C:\Users\Cimin\crypto-studii\v100403). Doar citire: NU rulează studiul (fișierul placebo e în lanțul
   amprentelor). „Peste 0” = marginea de jos a IC 97,5%(E) pe TEST > 0, adică t > t(0,9875; k − 1) - fără poarta semnului din EXPLORARE (hotărârea
   lui din 04.12.2026), un astfel de rezultat pe viu ar da „merge” sau „ajută, dar pierde”.
     node scripts/cercetare-v100404-placebo-short.mjs [fișierul placebo] */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fis = process.argv[2] || path.join(RAD, "data", "studiu-trend-puternic-placebo.json");
if (!fs.existsSync(fis)) { console.log("lipsește " + fis + " (data/ nu e în git: rulează în copia în care s-a făcut studiul sau dă calea copiei din crypto-studii)"); process.exit(1); }
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(RAD, "public", "lib", "trend-puternic.js"), "utf8") + ";this.TP=TrendPuternic;", ctx);
const TP = ctx.TP, pl = JSON.parse(fs.readFileSync(fis, "utf8").replace(/^\uFEFF/, ""));
console.log("placebo: " + pl.rulari + " de rulări, sămânța " + pl.samanta + ", amprenta modulului " + pl.amprente.modul.slice(0, 16) + " · PROBA.amprenta din modul " + TP.PROBA.amprenta);
for (const parte of ["long", "short"]) {
  const k = TP.PROBA.parti[parte].test.E.k, tc = TP.cuantilaT(0.9875, k - 1), t = pl.tE[parte];
  const sus = t.filter((x) => x > tc).length, jos = t.filter((x) => x < -tc).length;
  console.log(parte + ": k " + k + " · t critic " + tc.toFixed(4) + " · peste 0: " + sus + " · sub 0: " + jos + " (în fișier, ambele: " + pl.icExclude0[parte] + ") · cât ar trebui pe o parte: " + (0.0125 * t.length).toFixed(1).replace(".", ","));
}
