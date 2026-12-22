// 4.109.0 puis 4.110.0 (Yann, 7/12/2026) : la carte « Ton lundi avec Ace » devient le plan de la semaine. Elle parle de la même sortie
// que l'accueil (moteur des chances, capGives), montre TOUS les rendez-vous de la semaine et ouvre « Ta semaine avec Ace ».
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const fn = n => (app.match(new RegExp("  function " + n + "\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}\\n")) || [""])[0];
const src = app; const wk = fn("weekHtml"), wd = fn("wkData"), det = (app.match(/  DET\.wkPlan = function \(\) \{[\s\S]*?\n  \};\n/) || [""])[0];
test("la carte et sa feuille partagent les mêmes données (wkData)", () => {
  assert.ok(/wkData\(c\)/.test(wk) && /wkData\(c\)/.test(det));
  assert.ok(det.length > 0, "feuille DET.wkPlan absente");
});
test("tous les matchs de la semaine, pas seulement le premier", () => {
  assert.ok(/W\.up/.test(wd) && /friseItems\(\)/.test(wd), "matchs avec chances + matchs par équipes");
  assert.ok(/wkStrip\(D\)/.test(wk));
});
test("« tu montes » vient du moteur des chances, jamais d'un calcul à part", () => {
  assert.ok(/ifW >= 0\.95/.test(wd) && /lev/.test(wd));
});
test("le cap passe par capGives et le chantier par chOf, comme ailleurs", () => {
  assert.ok(/capGives\(cp\)/.test(det));
  assert.ok(/chOf\(m\)/.test(fn("wkFocus")));
  assert.ok(/mentalData\(played\)/.test(wd), "les constats d'Ace = même calcul que Courbes");
});
test("Préparer le match qui compte et le plan de la semaine", () => {
  assert.ok(/On prépare /.test(wk) && /data-k="wkPlan"/.test(wk));
});
test("la case « Repos » s'ouvre aussi (Yann, 8/12)", () => {
  assert.ok(/data-k="wkRest"'?, "Aucun match", "Repos"|data-k="wkRest"\', "Aucun match", "Repos"/.test(src), "Repos = bouton, dans le plan de la semaine depuis 4.188.0");
  const r = src.slice(src.indexOf("DET.wkRest = function"), src.indexOf("DET.sjAlt = function"));
  assert.ok(/Une semaine de repos/.test(r) && /fmtDur/.test(r) && /dayLab\(/.test(r) && /mItemHtml\(lm\)/.test(r), "titre + composants communs (ligne de match habituelle)");
});
