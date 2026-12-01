// CRYPTO RADAR pe VPS - anunțul repornirii de noapte când NU a ieșit bine (v100.401, 01.12.2026; revizia independentă: „kvdiag prinde
// problema, dar rezultatul ajunge doar într-un rând de jurnal”). Chemat din radar-server\repornire-noapte.ps1, care e ținut doar în ASCII
// (PowerShell 5.1 citește greșit UTF-8 fără BOM) - de aceea textele cu diacritice stau aici, alese după un cod scurt.
//   node scripts/vps/repornire-noapte-anunt.mjs <fel> [amănunt]        fel: server | kv | colector | port
//   node scripts/vps/repornire-noapte-anunt.mjs <fel> [amănunt] --proba  doar arată ce ar trimite, fără să trimită
// Webhook-ul Discord se citește din .dev.vars (același canal ca alertele colectorului). Fără webhook: nu trimite, iese cu 0.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mesajDiscord, esteWebhookDiscord } from "../lib/canal-discord.mjs";

const JURNAL = "radar-server\\repornire-noapte.log";
export function textAnunt(fel, amanunt) {
  const a = String(amanunt || "").trim().slice(0, 300), coada = (a ? " Amănunt: " + a + "." : "") + " Jurnal pe VPS: " + JURNAL + ".";
  if (fel === "server") return { nivel: "critic", titlu: "Radarul nu a pornit după repornirea de noapte", mesaj: "Serverul nu a răspuns în 5 minute după repornire. Paza de 10 minute reîncearcă singură; până atunci Radarul și colectorul stau." + coada };
  if (fel === "kv") return { nivel: "critic", titlu: "Baza Radarului nu a trecut verificarea după repornirea de noapte", mesaj: "Serverul a pornit, dar verificarea bazei KV (kvdiag) nu spune „ok”: scrierile colectorului pot pica în tăcere. De reparat cu kv-reparare\\kv-repara.ps1." + coada };
  if (fel === "colector") return { nivel: "atentie", titlu: "Colectorul nu a pornit după repornirea de noapte", mesaj: "Serverul răspunde, dar colectorul nu a apărut în 90 de secunde. Paza de 10 minute îl pornește singură; dacă nu, alertele și judecățile stau." + coada };
  if (fel === "port") return { nivel: "atentie", titlu: "Serverul Radarului nu s-a oprit la repornirea de noapte", mesaj: "După oprirea proceselor serverului, portul 8788 încă asculta: repornirea a renunțat, iar colectorul îl pornește paza de 10 minute." + coada };
  return null;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = process.argv.slice(2), proba = arg.includes("--proba"), rest = arg.filter((x) => x !== "--proba");
  const m = textAnunt(rest[0], rest[1]);
  if (!m) { console.log("fel necunoscut: " + (rest[0] || "(lipsă)") + " - aștept server | kv | colector | port"); process.exit(2); }
  const RAD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
  const VARS = {}; try { for (const l of readFileSync(path.join(RAD, ".dev.vars"), "utf8").split(/\r?\n/)) { const x = /^([A-Z0-9_]+)\s*=\s*"?([^"]*)"?\s*$/.exec(l); if (x) VARS[x[1]] = x[2]; } } catch {}
  const WEBHOOK = process.env.DISCORD_WEBHOOK || VARS.DISCORD_WEBHOOK || "";
  const corp = mesajDiscord(m);
  if (proba) { console.log("PROBA (netrimis): " + corp.content + " | " + corp.embeds[0].description + " | webhook " + (esteWebhookDiscord(WEBHOOK) ? "găsit" : "LIPSĂ")); process.exit(0); }
  if (!esteWebhookDiscord(WEBHOOK)) { console.log("fără webhook Discord în .dev.vars - anunțul nu pleacă"); process.exit(0); }
  try { const r = await fetch(WEBHOOK, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corp), signal: AbortSignal.timeout(15000) }); console.log("Discord: " + r.status); process.exit(r.ok ? 0 : 1); }
  catch (e) { console.log("Discord picat: " + String(e && e.message || e)); process.exit(1); }
}
