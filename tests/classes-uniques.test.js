// Garde-fou « un nom de style = un seul composant » (Yann, 18/12/2026 : « code moi les trucs proprement pour éviter des régressions comme ça »).
// Cause de la régression 4.177 → 4.182.1 : la ligne « Je joue / Pas cette fois » des équipes a pris les classes .jj et .jj-c,
// déjà celles de la feuille « Je joue contre lui » ; ses règles ont cassé la feuille (titre, croix, marges).
// Ce test relève, pour chaque classe définie dans styles.css, les fonctions d'app.js qui la posent dans leur HTML.
// Une classe propre à un ou deux écrans (≤ 2 fonctions) qui apparaît dans une NOUVELLE fonction fait échouer le test :
//   - si c'est une collision (autre composant, même nom) : choisir un nom neuf (grep d'abord dans styles.css) ;
//   - si c'est bien le même composant, réutilisé exprès : relancer avec MAJ=1 (MAJ=1 node --test tests/classes-uniques.test.js)
//     pour l'inscrire dans classes-uniques.connues.json, et le dire dans la PR.
// Les classes déjà posées par 3 fonctions ou plus sont des composants communs (btn, card, row…) : libres.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const APP = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const CSS = fs.readFileSync(path.join(__dirname, "../web/styles.css"), "utf8");
const F = path.join(__dirname, "classes-uniques.connues.json");

function proprietaires(app, css) {
  const definies = new Set((css.replace(/\/\*[\s\S]*?\*\//g, "").match(/\.[a-zA-Z][\w-]*/g) || []).map(s => s.slice(1)));
  const own = {}; let cur = "(haut)";
  app.split("\n").forEach(l => {
    const m = l.match(/^\s{0,4}function\s+([A-Za-z_$][\w$]*)\s*\(/) || l.match(/^\s{2,6}([A-Za-z_$][\w$]*)\s*:\s*function\s*\(/) || l.match(/^\s{2,4}(?:DET\.)?([A-Za-z_$][\w$]*)\s*=\s*function\s*\(/);
    if (m) cur = m[1];
    for (const mm of l.matchAll(/class=\\?["']([^"'\\]*)/g)) mm[1].split(/\s+/).forEach(c => {
      if (!/^[a-zA-Z][\w-]*$/.test(c) || !definies.has(c)) return;
      (own[c] = own[c] || new Set()).add(cur);
    });
  });
  return own;
}

const OWN = proprietaires(APP, CSS);
if (process.env.MAJ) {
  const out = {}; Object.keys(OWN).sort().forEach(k => { out[k] = [...OWN[k]].sort(); });
  fs.writeFileSync(F, JSON.stringify(out, null, 0).replace(/\],"/g, '],\n"') + "\n");
}
const CONNUES = JSON.parse(fs.readFileSync(F, "utf8"));

test("aucune classe propre à un écran n'est reprise par un autre composant", () => {
  const collisions = [];
  for (const c in OWN) {
    const avant = CONNUES[c]; if (!avant || avant.length > 2) continue;
    const nouv = [...OWN[c]].filter(o => !avant.includes(o));
    if (nouv.length) collisions.push("." + c + " (de " + avant.join(", ") + ") reprise dans " + nouv.join(", "));
  }
  assert.deepStrictEqual(collisions, [], "Même nom de style pour un autre composant : prends un nom neuf, ou MAJ=1 si c'est bien le même composant");
});

test("le relevé sait reconnaître la collision de la 4.177 (.jj dans la ligne des équipes)", () => {
  const app = "  function jjHtml() {\n    return '<div class=\"sheet jj\">';\n  }\n  function kpJjHtml() {\n    return '<div class=\"jj\">';\n  }\n";
  const o = proprietaires(app, ".jj { gap: 1px; }");
  assert.deepStrictEqual([...o.jj].sort(), ["jjHtml", "kpJjHtml"]);
});

module.exports = { proprietaires };
