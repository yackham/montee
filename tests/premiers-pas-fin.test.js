// 4.141.0 (Yann, 9/12, validé sur Vitre 0.24) : tuile vue en fin de rangée, tout vu = bravo d'Ace puis accueil habituel
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "web", "app.js"), "utf8"), css = fs.readFileSync(path.join(__dirname, "..", "web", "styles.css"), "utf8");
test("une tuile vue passe en fin de rangée", () => { assert.match(src, /L\.sort\(function \(a, b\) \{ return \(V0\[a\.k\] \? 1 : 0\) - \(V0\[b\.k\] \? 1 : 0\); \}\)/); });
test("tout vu : bravo puis plus de rangée", () => {
  assert.match(src, /S\.fpasDone = E\.iso\(today\(\)\); setTimeout\(function \(\) \{ toast\("Bravo, tu as fait le tour/);
  assert.match(src, /function fpasOn\(\) \{ return !!\(S\.arrSeen && !S\.demo && !S\.fpasDone && dGap\(S\.arrSeen\) > -7/);
});
test("tuiles un peu moins hautes", () => { assert.match(css, /\.fpas-t \{[^}]*min-height: 160px/); });
