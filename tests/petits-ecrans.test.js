// 4.189 (passage de nuit du 21/12/2026) : ce que les robots n'avaient pas vu
const { test } = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const lire = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), APP = lire("web/app.js"), CSS = lire("web/styles.css");
const fn = n => new Function("return " + APP.match(new RegExp("function " + n + "\\(.*?\\) \\{.*?\\}(?= \\/\\/|\\n)"))[0])();

test("les durées et les heures ne se coupent pas en bout de ligne", () => {
  assert.strictEqual(fn("fmtDur")(90), "1\u00a0h\u00a030"); assert.strictEqual(fn("fmtDur")(45), "45\u00a0min");
  assert.strictEqual(fn("fmtHours")(180), "3\u00a0h"); assert.strictEqual(fn("coHour")("18:30"), "18\u00a0h\u00a030"); assert.strictEqual(fn("coHour")("18:00"), "18\u00a0h");
});

test("les robots voient l'accueil : les nouveautés sont déjà lues dans leur jeu d'essai", () => {
  const v = APP.match(/var NOTES = \{\s*v: "([^"]+)"/)[1];
  assert.match(lire("scripts/contrastes/lib.js"), /exports\.notesV/);
  for (const f of ["scripts/robot.js", "scripts/robot-feuilles.js", "scripts/robot-bas.js", "scripts/recette/app.js"]) assert.match(lire(f), /notesV\(\)/, f);
  assert.ok(/^\d+\.\d+/.test(v));
});

test("la colonne des points d'un classement d'équipe reste une colonne", () => {
  assert.match(CSS, /\.tm-cl td\.pt \{ display: table-cell; \}/); // « .pt » existe ailleurs en bloc souple
});
