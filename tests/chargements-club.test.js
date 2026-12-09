// 4.138 (Yann, 9/12/2026) : en-tête inchangé (« à jour 8 h 47 ») ; sur Le club, une seule ligne de lecture Ten'Up ;
// la balle des titres « Dernier week-end » / « Ils montent » ne rebondit qu'une fois (en boucle, on croyait à un chargement).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "web", "app.js"), "utf8"), css = fs.readFileSync(path.join(__dirname, "..", "web", "styles.css"), "utf8");
test("en-tête : « à jour 8 h 47 » comme avant (Yann, 9/12 : pas de nombre de nouveaux matchs, ça passait à la ligne)", () => {
  assert.match(app, /: \(old \? "lu " : "à jour "\) \+ syWhen\(at\);/);
  assert.ok(!/lastNew/.test(app));
});
test("Le club : plus de ligne de lecture par section, la barre du haut dit tout", () => {
  assert.ok(!/Mise à jour des équipes du club…/.test(app));
  assert.match(app, /insBarHtml\(true\) \+ tabs \+ clubTabHtml\(\)/);
  assert.match(app, /function lmPaint\(\) \{\n    clubBarPaint\(\);/);
});
test("la balle des titres du club ne tourne pas en boucle", () => {
  assert.ok(!/\.lc-wb circle \{ animation: [^}]*infinite/.test(css));
});
test("équipe : une seule balle, dans la pastille du haut ; la barre de la poule reste telle quelle (Yann, 9/12)", () => {
  assert.match(app, /run = !!\(UI\.tmBusy \|\| UI\.kpBusy\);/);
  assert.ok(!/RALLY \+ 'Lecture des feuilles de match…/.test(app));
  assert.ok(/RALLY \+ 'Lecture des fiches Ten\\'Up · '/.test(app));
});
