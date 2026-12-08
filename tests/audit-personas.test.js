// Montée 4.135.0 (audit par personas du 8/12/2026, Yann : « la prochaine bêta doit contenir tout ce que l'audit a détecté »).
// Garde-fous sur la source : chaque correction reste branchée.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const SRC = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const body = (name) => { const i = SRC.indexOf("  function " + name + "("); assert.ok(i > 0, name); const j = SRC.indexOf("\n  function ", i + 5); return SRC.slice(i, j); };
test("B2 : montée acquise, jamais « Vigilance au maintien » ni « attention au maintien » sans menace", () => {
  assert.match(SRC, /function aheadOn\(cur\)/);
  assert.match(body("pointDuJour"), /!aheadOn\(cur\)\) head = "Vigilance au maintien"/);
  assert.match(body("ringSay"), /aheadOn\(cur\)/);
  assert.match(body("ringSay"), /thr \? " : attention au maintien\." : "\."/);
});
test("B4 : la fiche du match et le bilan d'Ace visent la même cible que l'accueil (stakeOf)", () => {
  assert.match(SRC, /function stakeOf\(c\)/);
  assert.ok((SRC.match(/stakeOf\(/g) || []).length >= 4);
});
test("B3 : pendant un passage à vide, la carte rebond prend la tête, sans doublon plus bas", () => {
  assert.match(body("ahHome"), /rebondHtml\(c\)/);
  assert.match(SRC, /X\.rebond = String\(top0 \|\| ""\)\.indexOf\("rb-card"\) >= 0 \? "" : rebondHtml\(c\)/);
});
test("G1 : Ace dans l'en-tête compte pour l'écran", () => {
  assert.match(body("aceOnce"), /var seen = !!sc\.querySelector\("\.ace-hd \.cbl-b"\)/);
});
test("G5 : Activité et Tes victoires s'arrêtent à 10 lignes avec « Tout voir »", () => {
  assert.match(SRC, /moreOn\("palL"\)/); assert.match(SRC, /moreOn\("viL"\)/);
});
test("G9 : la fenêtre du bilan dit son vrai nom après une montée acquise", () => {
  assert.match(body("winLab"), /Pour la sortie du/);
});
test("G4 : le formulaire des conditions s'ouvre pour un seul match", () => {
  assert.match(SRC, /condOpen: function \(el\) \{ UI\.condOpen = \(el && el\.getAttribute\("data-v"\)\) \|\| true;/);
  assert.match(SRC, /myPropsLine\(\) : ""/);
});
