// 4.109.0 (Yann, 7/12/2026, maquette validée) : la carte « Ton lundi avec Ace » parle de la même sortie que l'accueil (capGives),
// montre la semaine passée et ne redit pas le cap dans « À travailler ».
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const wk = app.match(/  function weekHtml\(c\) \{[\s\S]*?\n  \}\n/)[0];
test("le cap du lundi passe par capGives, comme l'accueil", () => {
  assert.ok(/capGives\(cp\)/.test(wk));
  assert.ok(!/chaque victoire coche une balle/.test(wk), "l'ancienne phrase « avant la sortie du … · chaque victoire coche une balle » est revenue");
});
test("semaine passée, chantier et Préparer", () => {
  assert.ok(/wkLast\(t\)/.test(wk) && /function wkLast\(t\)/.test(app));
  assert.ok(/wkFocus\(\)/.test(wk) && /chOf\(m\)/.test(app.match(/function wkFocus\(\) \{[\s\S]*?\n  \}/)[0]), "le chantier vient de chOf, comme la fiche du match");
  assert.ok(/Préparer /.test(wk));
});
test("« Va chercher les perfs » n'est pas proposé sous un cap déjà affiché", () => {
  assert.ok(/x\.l\.k === "perf"/.test(wk));
});
