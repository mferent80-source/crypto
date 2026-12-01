// v100.401 (01.12.2026): garda „codul paginii schimbat ⇒ versiunea urcată”.
// De ce: de la v100.401 service worker-ul servește codul paginii (.js / .css) din coaja lui când pagina are exact versiunea lui, fără
// niciun drum la server. Asta e corect doar cât „aceeași versiune ⇒ același cod”. Un fișier al paginii schimbat SUB aceeași versiune ar
// rămâne vechi în browserele care au deja versiunea aia, până la următoarea versiune (înainte, rețeaua întâi îl aducea singură).
// Regula: dacă față de referință s-a schimbat vreun public/**/*.js sau *.css (fără sw.js), versiunea din public/sw.js trebuie să fie
// MAI MARE decât a referinței (revizia independentă: „diferită” nu ajunge - o versiune dată înapoi ar nimeri peste coaja veche a
// browserelor care o au deja). Pagina (index.html), datele (.json) și sw.js nu vin din coajă ⇒ nu cer versiune.
//   node scripts/garda-versiune-pagina.mjs [ref]      depozitul de acum față de ref (implicit origin/main); ieșire 1 dacă regula e încălcată
// Rulată din proba v100.401 (npm test, deci la fiecare „livreaza”) și din scripts/inainte-de-push.mjs (orice împingere, și cea directă).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// v100.402: și fonturile, pictogramele și manifestul vin din coajă (sw.js eStatic) ⇒ și ele cer versiune nouă când se schimbă
const E_COD = /^public\/(?!sw\.js$).+\.(js|css|woff2|png|webmanifest)$/;
const cate = (n) => (n === 1 ? "un fișier" : n < 20 ? n + " fișiere" : n + " de fișiere");
const numere = (v) => { const m = /^v(\d+)\.(\d+)$/.exec(String(v || "")); return m ? [+m[1], +m[2]] : null; };

// laZi = copia de judecat conține referința (e adusă la zi cu ea). Dacă nu o conține și are versiunea mai mică, referința a mers înainte
// fără ea: nu e o versiune dată înapoi, e o copie rămasă în urmă - garda sare și o spune (la livrare copia e adusă la zi întâi).
export function judeca({ schimbate, versiuneAcum, versiuneRef, laZi = true }) {
  const cod = (schimbate || []).filter((f) => E_COD.test(String(f).replace(/\\/g, "/")));
  if (!cod.length) return { ok: true, mesaj: "codul paginii e cel din ramura de referință - garda nu are ce cere" };
  const a = numere(versiuneAcum), r = numere(versiuneRef);
  if (!a) return { ok: false, mesaj: "nu pot citi versiunea din public/sw.js (const CACHE=\"crypto-radar-vNNN-NNN\")" };
  if (!r) return { ok: true, mesaj: cate(cod.length) + " de cod ale paginii schimbate; referința nu are o versiune de citit, deci nu am cu ce compara (" + versiuneAcum + ")" };
  const c = (a[0] - r[0]) || (a[1] - r[1]);
  if (c > 0) return { ok: true, mesaj: cate(cod.length) + " de cod ale paginii schimbate, cu versiunea urcată " + versiuneRef + " -> " + versiuneAcum };
  const lista = cod.slice(0, 6).join(", ") + (cod.length > 6 ? ", …" : "");
  if (c === 0) return { ok: false, mesaj: cate(cod.length) + " de cod ale paginii schimbate la ACEEAȘI versiune " + versiuneAcum + ": " + lista + " - urcă versiunea (index.html, sw.js, versiune.js, package.json, BUILD_INFO.json); altfel browserele care au deja " + versiuneAcum + " rămân pe codul vechi din coajă" };
  if (!laZi) return { ok: true, sarit: true, mesaj: "SAR: copia e în urma referinței (" + versiuneAcum + " față de " + versiuneRef + ") și nu o conține - adu-o la zi, iar garda judecă atunci" };
  return { ok: false, mesaj: cate(cod.length) + " de cod ale paginii schimbate, iar versiunea a mers ÎNAPOI (" + versiuneRef + " -> " + versiuneAcum + "): " + lista + " - browserele care au deja " + versiuneAcum + " ar rămâne pe codul vechi din coajă; urcă versiunea peste " + versiuneRef };
}

const versiuneDinSw = (txt) => { const m = /const CACHE="crypto-radar-v(\d+)-(\d+)";/.exec(txt || ""); return m ? "v" + m[1] + "." + m[2] : ""; };
const gitIn = (rad) => (a) => execFileSync("git", a, { cwd: rad, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const exista = (git, ref) => { try { git(["rev-parse", "--verify", "--quiet", ref + "^{commit}"]); return true; } catch { return false; } };
const contine = (git, stramos, urmas) => { try { git(["merge-base", "--is-ancestor", stramos, urmas]); return true; } catch { return false; } };
const swLa = (git, ref) => { try { return git(["show", ref + ":public/sw.js"]); } catch { return ""; } };

// depozitul de pe disc (cu tot ce e necomis) față de o ramură de referință
export function verificaDepozitul(rad, ref = "origin/main") {
  const git = gitIn(rad);
  if (!exista(git, ref)) return { ok: true, sarit: true, mesaj: "SAR: ramura " + ref + " nu există în depozitul ăsta - garda versiunii NU a judecat nimic" };
  const schimbate = git(["diff", "--name-only", ref, "--", "public"]).split(/\r?\n/).filter(Boolean);
  return judeca({ schimbate, versiuneAcum: versiuneDinSw(fs.readFileSync(path.join(rad, "public", "sw.js"), "utf8")), versiuneRef: versiuneDinSw(swLa(git, ref)), laZi: contine(git, ref, "HEAD") });
}

// un interval de împins „<ce e pe server>..<ce împing>” (din pre-push): ambele capete sunt commit-uri
export function verificaIntervalul(rad, iv) {
  const m = /^(.+?)\.\.(.+)$/.exec(String(iv || "").trim());
  if (!m) return { ok: false, mesaj: "nu pot citi intervalul „" + iv + "”" };
  const git = gitIn(rad), [, vechi, nou] = m;
  if (!exista(git, vechi) || !exista(git, nou)) return { ok: false, mesaj: "nu pot găsi capetele intervalului " + iv + " în depozit" };
  const schimbate = git(["diff", "--name-only", vechi, nou, "--", "public"]).split(/\r?\n/).filter(Boolean);
  return judeca({ schimbate, versiuneAcum: versiuneDinSw(swLa(git, nou)), versiuneRef: versiuneDinSw(swLa(git, vechi)), laZi: contine(git, vechi, nou) });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rad = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const r = verificaDepozitul(rad, process.argv[2] || "origin/main");
  console.log((r.ok ? "ok   " : "PICA ") + "garda versiunii paginii: " + r.mesaj);
  process.exit(r.ok ? 0 : 1);
}
