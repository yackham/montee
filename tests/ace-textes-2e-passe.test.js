// 4.109.0 (2e passe d'audit, nuit du 7 au 8/12/2026 : « pas de conseils bateau ») : Ace s'appuie sur tes matchs programmés et tes chiffres.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
test("plus de « il faut aller chercher les perfs » : un constat chiffré (coNoLeak) pour Courbes et pour Ace", () => {
  assert.ok(!/il faut aller chercher les perfs/.test(app));
  assert.ok((app.match(/coNoLeak\(d(, (true|noRec))?\)/g) || []).length >= 3);
});
test("Ton prochain pas passe d'abord par tes matchs programmés (moteur des chances)", () => {
  const np = app.match(/  function npList\(d\) \{[\s\S]*?\n  \}\n/)[0];
  assert.ok(/k: "path"/.test(np) && /chancesOk\(d\.c\)/.test(np) && /ifW >= 0\.95/.test(np));
  assert.ok(!/T\.normRank/.test(np), "T est masqué dans npList : passer par window.MonteeTenup");
});
test("Ton cap : « Plus qu'une » seulement quand une victoire est déjà cochée, et l'en-tête dit que c'est une échéance", () => {
  assert.ok(/cp\.won\.length \? "Plus qu'une à aller chercher" : "Une à aller chercher"/.test(app));
  assert.ok(/"avant le " \+ esc\(fdate\(cp\.rel\)/.test(app));
});
