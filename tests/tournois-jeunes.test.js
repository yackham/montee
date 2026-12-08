// Montée 4.135 (audit personas B1, Yann 8/12/2026) : un jeune voit les tournois jeunes de son âge ; un adulte ou un âge inconnu, jamais.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const T = require("../web/tenup.js");
const SRC = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const body = (name) => { const i = SRC.indexOf("  function " + name + "("); assert.ok(i > 0, name); const j = SRC.indexOf("\n  function ", i + 5); return SRC.slice(i, j); };
const mk = (age) => new Function("T", "tuMe", body("tzYoung") + body("tzYouthOut") + "return tzYouthOut;")(T, () => ({ age }));
test("youthMax lit l'âge le plus haut d'un public jeune", () => {
  assert.equal(T.youthMax("Tournoi jeunes 13-14 ans"), 14);
  assert.equal(T.youthMax("U12 garçons"), 12);
  assert.equal(T.youthMax("17/18 ans"), 18);
  assert.equal(T.youthMax("Open Jeunes"), null);
  assert.equal(T.youthMax("35 ans et +"), null);
});
test("adulte ou âge inconnu : les tournois jeunes restent écartés (règle 4.9.2)", () => {
  for (const a of [0, null, 19, 34, 52]) { const f = mk(a); assert.equal(f("TMC orange"), true); assert.equal(f("Tournoi jeunes 13-14 ans"), true); assert.equal(f("Open du TC Exemple"), false); }
});
test("un jeune de 14 ans voit les tournois de son âge, pas ceux des plus petits", () => {
  const f = mk(14);
  assert.equal(f("Tournoi jeunes 13-14 ans"), false);
  assert.equal(f("Open Jeunes"), false);
  assert.equal(f("17/18 ans"), false);
  assert.equal(f("U12 garçons"), true);
  assert.equal(f("Open du TC Exemple"), false);
});
test("la liste et l'épreuve passent par la même règle", () => {
  assert.match(body("tzYouth"), /tzYouthOut\(/);
  assert.match(body("tzEp"), /tzYouthOut\(et\)/);
});
