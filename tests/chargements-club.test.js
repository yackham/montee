// 4.138 (Yann, 9/12/2026) : « à jour · 1 nouveau match » OU « à jour 8 h 47 » (jamais les deux) ; sur Le club, une seule ligne de lecture Ten'Up ;
// la balle des titres « Dernier week-end » / « Ils montent » ne rebondit qu'une fois (en boucle, on croyait à un chargement).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "web", "app.js"), "utf8"), css = fs.readFileSync(path.join(__dirname, "..", "web", "styles.css"), "utf8");
test("en-tête : le nombre de nouveaux matchs remplace l'heure", () => {
  assert.match(app, /nN \? "à jour · " \+ plural\(nN, "nouveau match", "nouveaux matchs"\) : \(old \? "lu " : "à jour "\) \+ syWhen\(at\)/);
  assert.equal((app.match(/S\.tenup\.lastNew = \{ at: /g) || []).length, 2);
});
test("Le club : plus de ligne de lecture par section, la barre du haut dit tout", () => {
  assert.ok(!/Mise à jour des équipes du club…/.test(app));
  assert.match(app, /insBarHtml\(true\) \+ tabs \+ clubTabHtml\(\)/);
  assert.match(app, /function lmPaint\(\) \{\n    clubBarPaint\(\);/);
});
test("la balle des titres du club ne tourne pas en boucle", () => {
  assert.ok(!/\.lc-wb circle \{ animation: [^}]*infinite/.test(css));
});
