/* Radar v100.407 / colector v101.223 (05.12.2026): unealta O dată - reface harta id → monedă a boților de semnal (data/semnal-monede.json) din
   liniile „semnal: urmăresc <id> <MONEDA> semnal …” ale jurnalelor colectorului, pentru boții de semnal închiși ÎNAINTE ca harta să existe.
   Perechile deja în hartă nu se suprascriu (harta vie bate jurnalul vechi). Scrierea e atomică; fără pereche nouă fișierul rămâne neatins.
     node scripts/semnal-monede-din-jurnal.mjs [--harta <cale>] data/colector.log data/colector.log.1 data/colector.log.2 data/colector.log.3
   Implicit harta = data/semnal-monede.json din proiect. Colectorul o citește o singură dată (la prima nevoie) ⇒ după unealtă, harta nouă intră
   în tura profilului de la următoarea pornire a colectorului (sau acum, dacă el n-a citit-o încă). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as SM from "./lib/semnal-monede.mjs";

const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = process.argv.slice(2);
let harta = path.join(RAD, "data", "semnal-monede.json");
const jurnale = [];
for (let i = 0; i < arg.length; i++) {
  if (arg[i] === "--harta") { harta = path.resolve(arg[++i] || ""); continue; }
  jurnale.push(arg[i]);
}
if (!jurnale.length) {
  console.log("Folosire: node scripts/semnal-monede-din-jurnal.mjs [--harta <cale>] <colector.log> [colector.log.1 …]");
  process.exit(2);
}

let perechi = [];
/* revizia v100.407: perechile se ordonează după ora liniei din jurnal (de la cea mai veche la cea mai nouă), oricum ar veni argumentele: ordinea
   din fișier decide ce taie plafonul (întâi cele mai vechi), iar un id văzut de două ori rămâne cu ultima monedă și la locul ultimei vederi */
for (const j of jurnale) {
  let t = null;
  try { t = fs.readFileSync(j, "utf8"); } catch (e) { console.log("  sărit (nu se poate citi): " + j + " · " + e.code); continue; }
  const p = SM.perechiDinJurnal(t);
  console.log("  " + j + ": " + p.length + (p.length === 1 ? " linie" : " linii") + " „semnal: urmăresc”");
  perechi.push(...p);
}
perechi = SM.ordoneazaDupaOra(perechi);
/* „N perechi noi” = cele rămase în hartă după plafon; N = 0 ⇒ fișierul nu se scrie */
const vechi = SM.citesteFisier(fs, harta), r = SM.imbinaFaraSuprascriere(vechi, perechi);
if (!r.noi) { console.log("Harta " + harta + ": nicio pereche nouă (" + vechi.size + " știute) - fișierul rămâne neatins."); process.exit(0); }
SM.scrieFisier(fs, harta, r.harta, Date.now());
console.log("Harta " + harta + ": " + r.noi + (r.noi === 1 ? " pereche nouă" : " perechi noi") + " (" + r.harta.size + " în total).");
