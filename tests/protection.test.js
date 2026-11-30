// Montée 4.11.8 : un adversaire déjà descendu il y a moins de 12 mois ne redescend pas (FFT, FAQ Classement Q12 et Q14).
// Retour testeur : un 15/5 annoncé « 30 en janvier » alors que Ten'Up l'avait dit protégé. Noms génériques.
// On teste la vraie fonction de app.js (oppProtUntil), extraite du fichier, avec le vrai moteur.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const E = require("../web/engine.js");
const T = require("../web/tenup.js");
const SRC = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const grab = (name) => { const i = SRC.indexOf("  function " + name + "("); assert.ok(i > 0, name); const j = SRC.indexOf("\n  function ", i + 5); return SRC.slice(i, j) + "\n"; };
const TODAY = new Date(2026, 10, 26);
function load(S) {
  const code = grab("relOnOrBefore") + grab("seasonY") + grab("protAfter") + grab("oppProtUntil") + "\nreturn oppProtUntil;";
  return new Function("E", "T", "S", "today", code)(E, T, S, () => new Date(TODAY));
}
const JANV = E.nextRelease(new Date(2027, 0, 1));
const projJanv = (prot) => { const o = { today: TODAY, release: JANV }; if (prot) o.protectUntil = prot; return o; };

test("Ten'Up l'a dit protégé pour la sortie de novembre : toujours protégé en janvier", () => {
  const f = load({ matches: [], scout: {} });
  const u = f({ tid: "42", rank: "15/5", protAt: "2026-11-03" });
  assert.ok(u && u > JANV, "protégé au-delà de janvier");
  // au plus tard descendu à la sortie d'octobre 2026 : protégé jusqu'à celle d'octobre 2027 comprise
  assert.ok(u > E.nextRelease(new Date(2027, 9, 1)) && u < E.nextRelease(new Date(2027, 10, 1)));
});

test("vu 15/4 en mars, puis 15/5 en septembre : protégé jusqu'à la sortie de septembre 2027 au moins", () => {
  const S = { matches: [], scout: { a: { rows: [{ oid: "42", date: "2026-03-10", oppRank: "15/4" }, { oid: "42", date: "2026-09-20", oppRank: "15/5" }] } } };
  const u = load(S)({ tid: "42", rank: "15/5" });
  assert.ok(u > E.nextRelease(new Date(2027, 8, 1)));
});

test("le moteur ne le fait plus descendre en janvier quand il est protégé", () => {
  const u = load({ matches: [], scout: {} })({ tid: "42", rank: "15/5", protAt: "2026-11-03" });
  const pr = E.project([], E.idx("15/5"), "H", projJanv(u));
  assert.notStrictEqual(pr.status, "descente");
});

test("remonté depuis sa descente : plus protégé (le compteur repart de zéro)", () => {
  const S = { matches: [], scout: { a: { rows: [{ oid: "42", date: "2026-02-10", oppRank: "15/4" }, { oid: "42", date: "2026-05-10", oppRank: "30" }] } } };
  assert.strictEqual(load(S)({ tid: "42", rank: "15/5" }), null);
});

test("aucune trace de descente : pas de protection inventée", () => {
  const S = { matches: [], scout: { a: { rows: [{ oid: "42", date: "2026-02-10", oppRank: "15/5" }] } } };
  assert.strictEqual(load(S)({ tid: "42", rank: "15/5" }), null);
});

test("descente vieille de plus d'un an : plus protégé", () => {
  const S = { matches: [], scout: { a: { rows: [{ oid: "42", date: "2025-06-10", oppRank: "15/4" }, { oid: "42", date: "2025-09-10", oppRank: "15/5" }] } } };
  assert.strictEqual(load(S)({ tid: "42", rank: "15/5" }), null);
});

// 4.44.3 (même retour testeur, 4e fois) : la frise de la poule (poolFuture) le donnait « 30 en janvier ». Deux causes corrigées :
// Ten'Up le garde à son classement sans en avoir les points (protection non dite avec nos mots), et un palmarès lu incomplet
// (bilan Montée plus bas que celui de Ten'Up). Noms génériques ; on teste les vraies fonctions de app.js.
const NOV30 = new Date(2026, 10, 30);
function loadPool(S) {
  const pr = SRC.match(/\n  var PROT_RE = [^\n]*/)[0] + "\n";
  const code = pr + grab("protMsg") + grab("relOnOrBefore") + grab("seasonY") + grab("protAfter") + grab("oppProtUntil") + grab("calOffsets") + grab("simProj") + grab("poolFuture") + "\nreturn { simProj, poolFuture };";
  return new Function("E", "T", "S", "today", "gainVs", code)(E, T, S, () => new Date(NOV30), () => 0);
}
// son palmarès lu : 6 victoires contre des 15/5 qui sortent en décembre, 4 contre des 30 au printemps
const ROWS = [10, 11, 12, 13, 14, 15].map((d) => ({ date: "2025-12-" + d, result: "V", oppRank: "15/5" }))
  .concat([3, 4, 5, 6].map((m) => ({ date: "2026-0" + m + "-12", result: "V", oppRank: "30" })));
function janvier(res, message) {
  const f = loadPool({ matches: [], scout: { "42": { rows: ROWS, past: [], profil: { sexe: "H" } } } });
  const x = { tid: "42", rank: "15/5", sim: { message: message || "", res } };
  const sp = f.simProj(x.sim, x.rank), z = { x, sp, rel: sp.rel, relI: E.iso(sp.rel) };
  return { sp, fu: f.poolFuture({}, z, 2) };
}

test("sans protection ni écart avec Ten'Up : la descente de janvier reste annoncée", () => {
  const { fu } = janvier([{ c: "15/5", pts: 530, quota: 305, ok: true }]);
  assert.strictEqual(fu[0].relI, "2027-01-05");
  assert.strictEqual(fu[0].dir, "down");
});

test("Ten'Up le garde 15/5 sans les points (protégé, message non reconnu) : pas de descente en janvier", () => {
  const { sp, fu } = janvier([{ c: "15/5", pts: 200, quota: 305, ok: true }]);
  assert.strictEqual(sp.kept, true);
  assert.ok(fu.every((o) => o.dir !== "down"), JSON.stringify(fu.map((o) => o.dir)));
});

test("Ten'Up lui compte plus de points que son palmarès lu : calé sur Ten'Up, il garde 15/5 en janvier", () => {
  const { sp, fu } = janvier([{ c: "15/5", pts: 750, quota: 305, ok: true }]);
  assert.notStrictEqual(sp.kept, true);
  assert.strictEqual(fu[0].rank, E.idx("15/5"));
  assert.strictEqual(fu[0].dir, "same");
});

test("message Ten'Up de protection : toujours pas de descente en janvier", () => {
  const { fu } = janvier([{ c: "15/5", pts: 200, quota: 305 }], "Votre classement n'évoluera pas : descente déjà survenue il y a moins de 12 mois");
  assert.ok(fu.every((o) => o.dir !== "down"));
});
