// Robot de recette (18/12/2026) : garde-fous statiques, sans navigateur.
// 1. Chaque écran de l'app (chaque « case » du routeur) est dans la liste des écrans que le robot explore.
// 2. Chaque parcours est bien écrit (étapes connues, une première étape « aller »).
// 3. Les fichiers du moteur se chargent.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = require("../scripts/recette/app.js"), parcours = require("../scripts/recette/parcours.js");
require("../scripts/recette/moteur.js"); require("../scripts/recette/rapport.js"); require("../scripts/recette/regles.js");

test("chaque écran du routeur est exploré par le robot de recette", () => {
  const src = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8"), i = src.indexOf("switch (parts[0]) {"), bloc = src.slice(i, src.indexOf("default:", i));
  const routes = [...bloc.matchAll(/case "([a-z0-9-]+)"/g)].map(m => m[1]), vus = new Set(app.ecrans.map(e => e.split("/")[0]));
  const manquent = routes.filter(r => !vus.has(r));
  assert.deepStrictEqual(manquent, [], "Écran(s) à ajouter à la liste « ecrans » de scripts/recette/app.js : " + manquent.join(", "));
});

test("les parcours du robot sont bien écrits", () => {
  const connues = ["aller", "touche", "saisit", "choisit", "attend", "etat", "ferme", "retour", "pause", "delai", "si", "entree"];
  const noms = new Set();
  for (const P of parcours) {
    assert.ok(P.nom && !noms.has(P.nom), "nom de parcours manquant ou en double : " + P.nom); noms.add(P.nom);
    assert.ok(P.etapes[0] && P.etapes[0].aller != null, "« " + P.nom + " » doit commencer par { aller: … }");
    (P.situations || []).forEach(s => assert.ok(app.situations[s], "« " + P.nom + " » : situation inconnue " + s));
    P.etapes.forEach((E, i) => Object.keys(E).forEach(k => assert.ok(connues.includes(k), "« " + P.nom + " », étape " + (i + 1) + " : « " + k + " » inconnu")));
  }
});
