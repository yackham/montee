// 4.142.0 (Yann, 9/12 : check-up v1 « trop basique », un 30/2 en mono à 24 kg dont la balle sort se voyait conseiller 1 kg de plus)
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "web", "app.js"), "utf8");
const mod = src.slice(src.indexOf("4.142 : check-up v2"), src.indexOf("var CC_MYTH"));
test("un mono ne se tend plus jamais au-delà de sa plage (20 à 22 kg)", () => {
  assert.match(src, /var MONO_T = \[20, 22\];/);
  assert.doesNotMatch(mod, /nt = t \+ 1/); // la v1 ajoutait 1 kg sur les balles longues, mono compris
  assert.match(mod, /if \(!mono && t && !coude\) \{ if \(a\.balle === 0\) m = t - 1; else if \(a\.balle === 1\) m = t \+ 1; \}/); // +1 kg : multi seulement
});
test("balle longue sur un mono mort : le recorder, pas le tendre", () => { assert.match(mod, /Ton mono est mort, pas trop peu tendu/); });
test("pas de mono sous 300 g ni pour un jeune", () => { assert.match(mod, /leger = a\.poids != null && a\.poids < 2, light = jeune \|\| leger/); assert.match(mod, /if \(mono && light\) fam = /); });
test("full mono très lifté : travers 1,5 kg plus bas, à plat même tension", () => { assert.match(mod, /a\.jeu === 2 && m\) x = m - 1\.5/); });
test("proposé une seule fois, mono au-delà de 20 h", () => { assert.match(mod, /var CC_ASK = 20 \* 60;/); assert.match(mod, /!r\.cc && !r\.ccNo && st\.type === "mono"/); assert.match(src, /ccNo: function \(el\) \{ var r = racket\(el\.dataset\.id\); if \(!r\) return; r\.ccNo = /); });
test("les références de Yann par famille", () => { ["Tecnifibre Razor Soft", "Yonex Poly Tour Pro", "Luxilon Element", "Toroline A5", "Solinco Confidential", "Solinco Hyper-G", "Tecnifibre X-One Biphase", "Tecnifibre TGV"].forEach((x) => assert.ok(mod.includes('"' + x + '"'), x)); });
test("Écrire à Yann joint ce que Montée sait, par mail (aucun serveur)", () => { assert.match(src, /ccMail: function[\s\S]{0,400}mailto:" \+ CONFIG\.CONTACT_EMAIL/); assert.match(src, /ccFacts\(r\)\.map/); });
test("Ace répond sur le cordage avant les points qui sortent", () => { const i = src.indexOf("CORD_ASK.test(P.n)"), j = src.indexOf("if (!P.stats) { // un sujet qui répond déjà"); assert.ok(i > 0 && i < j); });
test("les anciennes réponses (faute) restent lisibles", () => { assert.match(mod, /if \(a\.balle == null && a\.faute != null\) a\.balle = a\.faute === 2 \? 3 : a\.faute;/); });
