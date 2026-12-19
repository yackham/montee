// 4.167.0 (Yann, 16/12/2026, piste 7 validée) : le tournoi cible et son plan semaine par semaine.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const E = require("../web/engine.js");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const ph = p => p.weeks.map(w => w.ph).join(",");
test("tournoi dans 5 semaines et demie : construire, les fêtes, construire, jouer, préparer, affûter", () => {
  const p = E.ciblePlan("2026-12-16", "2027-01-23");
  assert.strictEqual(ph(p), "construire,fetes,construire,jouer,preparer,affuter");
  assert.strictEqual(p.days, 38); assert.ok(p.weeks[0].now); assert.strictEqual(p.weeks[0].from, "2026-12-14");
  assert.strictEqual(p.weeks[5].to, "2027-01-22", "l'affûtage s'arrête la veille");
  assert.deepStrictEqual(p.weeks[3].it, ["m", "t1", "r"]); assert.deepStrictEqual(p.weeks[5].it, ["t1"], "pas de renfo la dernière semaine");
});
test("délai souple : loin = 8 semaines au plus, puis attente ; court = sans construire", () => {
  const p = E.ciblePlan("2026-12-16", "2027-04-17");
  assert.strictEqual(p.weeks.length, 8); assert.ok(p.wait && p.wait > "2026-12-16");
  assert.strictEqual(ph(E.ciblePlan("2026-12-16", "2026-12-31")), "jouer,preparer,affuter");
  assert.strictEqual(ph(E.ciblePlan("2026-12-16", "2026-12-19")), "affuter");
});
test("tournoi un lundi : la semaine d'avant est celle de l'affûtage", () => {
  const p = E.ciblePlan("2027-02-01", "2027-03-01");
  assert.strictEqual(p.weeks[p.weeks.length - 1].ph, "affuter"); assert.strictEqual(p.weeks[p.weeks.length - 1].to, "2027-02-28");
});
test("tournoi passé : plus de plan", () => { assert.ok(E.ciblePlan("2027-02-01", "2027-01-23").over); });
test("un seul calcul : l'app passe par E.ciblePlan, le cap et le fil rouge existants", () => {
  assert.ok(/E\.ciblePlan\(/.test(app));
  const f = app.slice(app.indexOf("function cibleData("), app.indexOf("function cibleData(") + 4000);
  assert.ok(/filRouge\(\)/.test(f) && /capData\(/.test(f), "thème = fil rouge, gain = ton cap");
});
test("l'agenda passe par l'ajout au calendrier existant", () => {
  assert.ok(/function cibleCal\(/.test(app) && /calEvents\(L\)/.test(app.slice(app.indexOf("function cibleCal("), app.indexOf("function cibleCal(") + 1200)));
});
test("jamais « joueurs inscrits »", () => {
  const i = app.indexOf("function cibleData("), j = app.indexOf("// ——— fin du tournoi cible");
  assert.ok(i > 0 && j > i); assert.ok(!/inscrits/i.test(app.slice(i, j)));
});
// 4.185.0 (Yann, 19/12/2026) : ton rythme (1 ou 2 tennis) et des séances remplacées, pas ajoutées, dans l'agenda
test("rythme à 1 tennis : plus de 2e tennis dans aucune semaine", () => {
  const p = E.ciblePlan("2026-12-16", "2027-01-23", 1);
  p.weeks.forEach(w => assert.ok(w.it.indexOf("t2") < 0, w.ph));
  assert.deepStrictEqual(p.weeks[0].it, ["t1", "r"]);
  assert.deepStrictEqual(E.ciblePlan("2026-12-16", "2027-01-23").weeks[0].it, ["t1", "t2", "r"], "2 tennis par défaut");
});
test("agenda : on ne retire que les séances du plan mises par Montée, anciennes comprises", () => {
  const m = /var CB_CAL_RE = "(.*)";/.exec(app); assert.ok(m);
  const re = new RegExp(JSON.parse('"' + m[1] + '"'));
  const T = " · ajouté par Montée";
  ["2 tennis + 1 renfo · ta 1re balle sur les points clés" + T, "1 match + 1 tennis + 1 renfo · le match contre un 15/4" + T, "20 min chez toi : gainage 3 × 30 s" + T, "15 min, léger : gainage" + T,
   "1 tennis court · intense · ton tournoi cible" + T].forEach(n => assert.ok(re.test(n), n));
  ["contre Julien Moreau" + T, "Tournoi · jusqu'au 12 janv." + T, "2 tennis + 1 renfo", "Entraînement du mardi"].forEach(n => assert.ok(!re.test(n), n));
  const g = app.slice(app.indexOf("cibleGo: function"), app.indexOf("cibleGo: function") + 2000);
  assert.ok(/cibleClear\(prev, c\)/.test(g), "un changement de tournoi remplace les séances");
});
