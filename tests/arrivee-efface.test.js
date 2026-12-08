// 4.136.0 (Yann, 8/12) : après « Tout effacer » ou sur un appareil neuf, l'arrivée et « Tes premiers pas » viennent même si la montre
// ou Santé ont déjà rempli des minutes ; un état existant rechargé ne reçoit jamais fresh0 (pas de régression pour les joueurs installés).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
test("arrDue accepte un appareil neuf ou effacé (fresh0, 14 jours)", () => {
  assert.match(app, /function arrDue\(\) \{ return !S\.arrSeen && !S\.demo && S\.tenup && S\.tenup\.linked && S\.matches\.length >= 5 && \(freshStart\(\) \|\| \(S\.fresh0 && dGap\(S\.fresh0\) > -14\)\); \}/);
});
test("fresh0 posé seulement à l'installation et par Tout effacer, jamais au chargement ni dans blank()", () => {
  const blank = app.match(/function blank\(\) \{[\s\S]*?\n  \}/)[0]; assert.doesNotMatch(blank, /fresh0/);
  assert.match(app, /return Object\.assign\(blank\(\), s\); \} \} catch \(e\) \{\}\n    var b0 = blank\(\); b0\.fresh0 = /);
  assert.match(app, /S = blank\(\); S\.fresh0 = E\.iso\(today\(\)\);/);
  assert.match(app, /S\.arrSeen = E\.iso\(today\(\)\); delete S\.fresh0;/);
});
