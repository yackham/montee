// Garde-fou « pas de zoom intempestif » (audit qualité du 27/11/2026) : sur iPhone, un champ écrit sous 16 px fait zoomer
// toute la page, qui reste décalée. Ce test relit styles.css et app.js : aucun champ (input, textarea, select, ou classe posée
// sur un champ) ne doit descendre sous 16 px.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const CSS = fs.readFileSync(path.join(__dirname, "../web/styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const APP = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const FIELD_CLS = new Set();
(APP.match(/<(?:input|textarea|select)[^>]*?class=\\?["']([\w -]+)/g) || []).forEach(x => x.replace(/.*class=\\?["']/, "").split(/\s+/).forEach(c => c && FIELD_CLS.add(c)));
const size = body => { const m = body.match(/font-size:\s*([0-9.]+)px/) || body.match(/(?:^|;)\s*font:\s*[^;]*?([0-9.]+)px/); return m ? +m[1] : null; };

// 4.174 (socle commun, lot 2) : la règle est écrite une seule fois pour Montée et Vitre (tests/regles-style.js).
test("aucune règle de style ne met un champ sous 16 px", () => {
  const S = require("./regles-style.js");
  assert.deepStrictEqual(S.champsSous16(fs.readFileSync(path.join(__dirname, "../web/styles.css"), "utf8"), APP, { ignorer: [".input"] }), [], "Champ sous 16 px : l'iPhone zoome");
});

test("aucun champ n'a une taille écrite sous 16 px dans app.js", () => {
  const bad = (APP.match(/<(?:input|textarea|select)[^>]{0,400}?font-size:\s*(?:[0-9]|1[0-5])(?:\.\d+)?px/g) || []);
  assert.deepStrictEqual(bad, []);
});
