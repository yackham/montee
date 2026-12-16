// Plancher de texte de 11 px (audit du 16/12/2026, C4 ; règle commune du socle, tests/regles-style.js).
// Les textes restés sous 11 px sont des exceptions connues (graphiques, exposants, pastilles, mois de « Tes victoires » à 320 px).
// NE PAS ALLONGER la liste : un nouveau texte s'écrit à 11 px au moins.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const S = require("./regles-style.js");
test("aucun nouveau texte sous 11 px", () => {
  const connues = new Set(JSON.parse(fs.readFileSync(path.join(__dirname, "plancher-texte.connues.json"), "utf8")));
  const nouveaux = S.textesSous11(fs.readFileSync(path.join(__dirname, "../web/styles.css"), "utf8")).filter(s => !connues.has(s));
  assert.deepStrictEqual(nouveaux, [], "Texte sous 11 px : passe à 11 px (plancher d'Apple)");
});
