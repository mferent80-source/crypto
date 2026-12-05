// v100.276 (30.10, el: „ok fă idei” - ideea 3 după v100.275): plafonul corpului pe acțiune, într-un SINGUR loc. Ruta istoric-bot îl aplică
// (citesteCorp), colectorul îl verifică ÎNAINTE de trimitere (scripts/lib/marime-corp.mjs). Pe 29.10 un câmp nou pe clasament a trecut de
// 64 KB și serverul l-a refuzat tăcut o zi întreagă; acum colectorul spune „X KB din Y KB” și anunță de la 75%.
// În semne (ca text.length din citesteCorp), nu în octeți. Aceleași valori ca lanțul de până la v100.275.
const ISTORIC_BOT = {
  cazuri: 1048576, retea: 524288, arbori: 2097152, ore: 524288, scan: 393216, botiInchisi: 393216, ingustUrmarire: 524288,
  risc: 262144, carnet: 262144, latime: 262144, cont: 1048576, verdicteCalibrare: 262144, universSua: 1048576,
  sectoareTop: 262144, trend12: 262144, caderi: 131072, directie: 131072, disciplinaBanda: 524288, comportament: 524288,
  pareriJudecate: 786432,   /* v100.312 (I-843): până la 3.600 de judecăți × ~170 de semne */
  jtNote: 524288,   /* v100.358: notițele Jurnalului de trade - la prima urcare pleacă toate cele din browser */
  monedeBot: 262144,   /* v100.395: ~40-80 de monede × ~600 de semne (motivele de junk, PPST 1h); 26.11: 24 KB cu 43 */
  perechiEst: 262144,   /* v100.404: ~170 de semne pe bot închis (ținut pentru factorul monedei) + urmele de 72 h ale celor activi (~2,2 KB pe bot); pe implicitul
                           de 64 KB trimiterea a picat din 27.11 (04.12: 208 boți = 63,8 KB, din care 29,1 KB urme vechi). Colectorul taie la 70% (Perechi.taie) */
  clasament: 131072,   /* v100.404 (I-993 (5), el: „fa tot”): 100 de monede; 04.12 = 47,4 KB, adică 74% din implicitul de 64 KB, chiar sub alerta de 75%
                          (29.10: un câmp nou l-a dus peste 64 KB și pagina a rămas o zi fără clasament). La 128 KB: 37% */
};
export const PLAFON_IMPLICIT = 65536;
export const PLAFON_T212 = 262144;
export function plafonIstoricBot(action) { return Object.prototype.hasOwnProperty.call(ISTORIC_BOT, action) ? ISTORIC_BOT[action] : PLAFON_IMPLICIT; }
// calea unei cereri a colectorului ⇒ { actiune, plafon } sau null (rută fără plafon știut aici)
export function plafonCale(cale) {
  const s = String(cale || ""), m = /^\/api\/istoric-bot\?(?:[^#]*&)?action=([A-Za-z0-9]+)/.exec(s);
  if (m) return { actiune: m[1], plafon: plafonIstoricBot(m[1]) };
  if (/^\/api\/t212(\?|$)/.test(s)) { const a = /[?&]action=([A-Za-z0-9]+)/.exec(s); return { actiune: "t212" + (a ? ":" + a[1] : ""), plafon: PLAFON_T212 }; }
  return null;
}
