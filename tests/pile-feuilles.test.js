// 4.146.0 (Yann, 9/12 : « on perd le fil d'Ariane de modale en modale ») : fermer une feuille revient à celle d'avant, et le retour rouvre la feuille quittée par un lien
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "web", "app.js"), "utf8");
test("ouvrir une feuille depuis une feuille l'empile", () => { assert.match(src, /var nx = \{ k: el\.dataset\.k, v: el\.dataset\.v \}; shPush\(nx\); UI\.sheet = nx;/); });
test("fermer revient à la feuille d'avant", () => { assert.match(src, /UI\.sheet = UI\.sheet && UI\.sheet\.back \? \{ k: UI\.sheet\.back \} : shPop\(\);/); });
test("le retour rouvre la feuille quittée par un lien", () => { assert.match(src, /if \(dir === "fwd" && prev != null && shLeft\) UI\.shRet\[prev\] = shLeft;/); assert.match(src, /else if \(dir === "back" && UI\.shRet\[r\] && !UI\.sheet\)/); });
