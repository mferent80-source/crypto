/* Proba colectorului v101.228 (24.12.2026, el: „fa si ideea”): cheia Pionex a expirat pe 22.12.2026 la 02:03 și, până pe 24.12 la 15:32,
   colectorul a trimis de 16 ori „Crypto Radar nu mai poate citi botul” cu textul Pionex în engleză între paranteze („Apikey has expired”),
   fără să spună ce e de făcut. Acum, când Pionex spune că a expirat cheia, mesajul o spune pe românește și spune pasul următor.
   Orice altă pană păstrează mesajul de dinainte, literă cu literă.
     node scripts/proba-v101228-cheie-expirata.mjs */
import "./lib/text-ro-global.mjs";
import assert from "node:assert/strict";
import * as MC from "./lib/mesaje-colector.mjs";

let teste = 0, picate = 0;
const test = (nume, f) => { teste++; try { f(); console.log("  ok   " + nume); } catch (e) { picate++; console.log("  PICA " + nume + "\n       " + String(e && e.stack || e).split("\n").slice(0, 4).join("\n       ")); } };
console.log("\nColector v101.228 · cheia Pionex expirată · proba\n");

const EXPIRATA = "Pionex bot API: Apikey has expired";                 /* textul adevărat din data/colector.log, 22 – 24.12.2026 */

test("cheia expirată: titlul o spune, pe românește, și păstrează cuvintele de care depinde Tabloul", () => {
  const m = MC.citireRea(190, EXPIRATA);
  assert.equal(m.nivel, "critic");
  assert.match(m.titlu, /nu mai poate citi/i);                         /* TabloExtra.alertaRezolvata leagă „citește din nou” de el */
  assert.match(m.titlu, /cheia Pionex a expirat/);
  assert.ok(m.titlu.length <= 60, "titlul are " + m.titlu.length + " semne");
});

test("cheia expirată: mesajul spune de când și ce e de făcut, fără textul în engleză", () => {
  const m = MC.citireRea(190, EXPIRATA), r = m.mesaj.split("\n");
  assert.equal(r.length, 2); assert.ok(r[1].startsWith("👉 "));
  assert.match(r[0], /190 de minute/);
  assert.match(r[1], /cheie Pionex nouă/); assert.match(r[1], /Enable reading/); assert.match(r[1], /Bot reading/); assert.match(r[1], /\.dev\.vars/); assert.match(r[1], /reporni Radarul/);
  assert.ok(r[1].length <= 110, "rândul 2 are " + r[1].length + " semne");
  assert.doesNotMatch(m.mesaj, /expired|Apikey/i);
  assert.doesNotMatch(m.mesaj, /Enable trading|Enable transfer/);       /* nu îl îndemn să bifeze dreptul de a tranzacționa */
});

test("și celelalte scrieri ale aceleiași erori sunt prinse", () => {
  for (const e of ["Apikey has expired", "Pionex bot API: API key has expired", "pionex bot api: apikey has EXPIRED", "Pionex: Apikey expired"])
    assert.match(MC.citireRea(15, e).titlu, /cheia Pionex a expirat/, e);
});

test("orice altă pană: mesajul de dinainte, literă cu literă", () => {
  for (const [min, e] of [[12, "HTTP 502"], [10, "Pionex rate limit"], [45, "Pionex bot API: HTTP 500"], [20, ""], [20, undefined], [30, "The operation was aborted due to timeout"], [30, "token expired on server"]]) {
    const m = MC.citireRea(min, e), s = String(e || ""), scurt = s.length <= 60 ? s : s.slice(0, 59).replace(/\s+\S*$/, "") + "…";
    assert.equal(m.titlu, "Crypto Radar nu mai poate citi botul", String(e));
    assert.equal(m.mesaj, "De " + (min === 1 ? "1 minut" : min + (min % 100 === 0 || min % 100 > 19 ? " de" : "") + " minute") + " (" + scurt + ") alertele nu mai sunt de încredere până se rezolvă.", String(e));
    assert.equal(m.nivel, "critic");
  }
});

test("perechea „citește din nou” a rămas", () => { assert.match(MC.citireDinNou().titlu, /citește din nou/i); });

console.log("\n" + (teste - picate) + " din " + teste + " trec" + (picate ? " · " + picate + " PICĂ" : ""));
process.exit(picate ? 1 : 0);
