// Socle commun Montée et Vitre : chaque fichier partagé est identique dans les deux dépôts (empreintes de socle/socle.json).
const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), path = require("path");
const S = require("../scripts/socle.js");
const ROOT = path.join(__dirname, "..");

test("socle : aucun fichier partagé retouché d'un seul côté", () => {
  assert.deepStrictEqual(S.verifier(ROOT), []);
});

test("socle : même liste et mêmes empreintes que l'autre dépôt quand il est à côté", (t) => {
  const autre = ["../montee", "../vitre"].map((d) => path.join(ROOT, d)).find((d) => path.resolve(d) !== path.resolve(ROOT) && fs.existsSync(path.join(d, "socle/socle.json")));
  if (!autre) return t.skip("autre dépôt absent (normal sur Codemagic et GitHub)");
  assert.strictEqual(fs.readFileSync(path.join(autre, "socle/socle.json"), "utf8"), fs.readFileSync(path.join(ROOT, "socle/socle.json"), "utf8"));
});
