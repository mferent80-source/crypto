// v100.402 (01.12.2026, el: „fa idei”): PAZA COJII pe VPS - sarcina programată „Crypto Radar paza cojii” (dimineața la 07:46) și la cerere.
// De la v100.401 codul paginii vine din coaja service worker-ului, dar pe 127.0.0.1 / localhost calea asta e oprită dinadins, iar paza
// paginilor de la 07:50 și toate probele de ecran deschid pagina pe 127.0.0.1 ⇒ fără paza asta, o stricăciune a cojii n-ar vedea-o nimeni
// până nu o vede omul. Aici pagina se deschide în Chrome fără fereastră sub numele „radar.paza”, legat de 127.0.0.1 doar pentru browserul
// ăsta (--host-resolver-rules): același server local, dar o origine care nu e locală, deci coaja e pornită. Fără parola aplicației (pagina
// se deschide și fără ea; cererile de date răspund 401, ieftin) și fără nicio scriere în Radar.
// Judecata și fluxul sunt în scripts/lib/paza-coaja.mjs (probate în proba v100.402): service worker-ul preia pagina, codul vine tot din
// coajă, pagina pornește, service worker-ul nu mai face drumuri la server pentru cod și fonturi. Pe Discord pleacă un mesaj doar dacă
// NICIUNA din două măsurători la un minut distanță nu a ieșit bine. Serverul oprit nu se anunță de aici (pana lui are alerta ei).
//   node scripts/vps/paza-coaja.mjs [--port=8788] [--motiv=dimineata] [--fara-discord] [--o-data]
// Ieșire: 0 bine · 1 abateri (anunțate) · 2 paza nu a putut măsura sau serverul nu răspunde. Jurnal: data/paza-coaja.log.
import { readFileSync, appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { masoara } from "../masoara-coaja-browser.mjs";
import { judecaCoaja, ruleazaPaza } from "../lib/paza-coaja.mjs";
import { mesajDiscord, esteWebhookDiscord } from "../lib/canal-discord.mjs";

const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const PORT = String(Number(arg("port", "8788")) || 8788), MOTIV = arg("motiv", "verificare"), FARA_DISCORD = process.argv.includes("--fara-discord"), O_DATA = process.argv.includes("--o-data");
// o măsurătoare ține ~25 s; 3 minute e termenul peste care browserul e oprit oricum (două măsurători + pauza încap în cele 12 minute ale sarcinii)
const GAZDA = "radar.paza", ADRESA = "http://" + GAZDA + ":" + PORT + "/", TERMEN_MS = 3 * 60000;
const JURNAL = path.join(RAD, "data", "paza-coaja.log");
const scrie = (t) => { const r = new Date().toISOString() + " " + t; console.log(r); try { mkdirSync(path.dirname(JURNAL), { recursive: true }); appendFileSync(JURNAL, r + "\n"); } catch {} };
// webhook-ul canalului de alerte (același ca al colectorului); din .dev.vars se citește DOAR el
let WEBHOOK = process.env.DISCORD_WEBHOOK || "";
if (!WEBHOOK) { try { for (const l of readFileSync(path.join(RAD, ".dev.vars"), "utf8").split(/\r?\n/)) { const m = /^DISCORD_WEBHOOK\s*=\s*"?([^"]*)"?\s*$/.exec(l); if (m) WEBHOOK = m[1]; } } catch {} }
const versiuneaDepozitului = () => { try { return (/<meta content="(v[\d.]+)" name="app-version"/.exec(readFileSync(path.join(RAD, "public", "index.html"), "utf8")) || [])[1] || ""; } catch { return ""; } };

async function anunta(m) {
  if (!m) return;
  if (FARA_DISCORD) { scrie("anunț (netrimis, --fara-discord): " + m.titlu + " | " + m.mesaj.replace(/\n/g, " ")); return; }
  if (!esteWebhookDiscord(WEBHOOK)) { scrie("fără webhook Discord în .dev.vars - anunțul nu pleacă: " + m.titlu); return; }
  try { const r = await fetch(WEBHOOK, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(mesajDiscord(m)), signal: AbortSignal.timeout(15000) }); scrie("Discord: " + r.status); } catch (e) { scrie("Discord picat: " + String(e && e.message || e)); }
}

scrie("paza cojii (" + MOTIV + ") pe " + ADRESA + " ⇒ 127.0.0.1:" + PORT);
const r = await ruleazaPaza({
  motiv: MOTIV, oData: O_DATA, scrie, anunta,
  asteapta: (ms) => new Promise((z) => setTimeout(z, ms)),
  sanatos: async () => { try { const h = await fetch("http://127.0.0.1:" + PORT + "/api/market?type=health", { signal: AbortSignal.timeout(8000) }); const j = h.ok ? await h.json() : null; return !!(j && j.ok === true && j.service === "crypto-radar"); } catch { return false; } },
  // gazda e legată de 127.0.0.1 chiar aici: paza nu poate fi trimisă la alt server
  masoara: async () => { const m = await masoara({ adresa: ADRESA, mapare: GAZDA + "=127.0.0.1", nesigur: "http://" + GAZDA + ":" + PORT, reincarcari: 2, termenMs: TERMEN_MS }); return judecaCoaja(m.randuri, { versiune: versiuneaDepozitului(), serviceWorker: m.serviceWorker }); },
});
process.exit(r.cod);
