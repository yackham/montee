// 4.154.0 (Yann, 11/12/2026) : check-up v3, la doctrine de tambouil (cordeur, forum Tennis-Classim), relue et validée par lui
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "web", "app.js"), "utf8");
const mod = src.slice(src.indexOf("4.142 : check-up v2"), src.indexOf("var CC_MYTH"));
test("bug du NC à 28 kg : une tension de mono au-dessus de la plage est toujours signalée, raquette légère ou pas", () => {
  assert.doesNotMatch(mod, /mono && !light && t > MONO_T\[1\]/);
  assert.match(mod, /else if \(mono && t > MONO_T\[1\]\) L\.push/);
});
test("une raquette de 300 g n'est plus « légère »", () => { assert.match(mod, /"285 à 299 g", "300 g et plus"/); });
test("le diamètre est demandé, deviné dans le nom, règle de Yann : casse en moins de 6 h = au-dessus, sinon le plus fin", () => {
  assert.match(mod, /\["diam", "Son diamètre"/); assert.match(mod, /function ccDiam\(r, a\)/); assert.match(mod, /b\.min < 360/);
});
test("jeunes : pas de mono intégral jusqu'à 15 ans", () => { assert.match(mod, /age <= 15 \? age : false/); });
test("un hybride se recorde comme un mono (10-12 h)", () => { assert.match(src, /\(type === "mono" \|\| type === "hybride"\) \? \(l\.min >= MONO_MAX/); });
test("plus de « 15 h grand max » nulle part", () => { assert.doesNotMatch(src, /15 h grand max/); });
test("mono intégral : le plus souple et le plus fin (Nando 1,18, Heptatwist 1,10)", () => { assert.match(mod, /le plus souple et le plus fin \(Nando 1,18, Heptatwist 1,10\)/); });
test("cordages à éviter, lus dans le nom", () => { assert.match(mod, /var CC_AVOID = /); ["rip ?control", "sonic ?pro"].forEach((x) => assert.ok(mod.includes(x), x)); });
test("la dédicace à tambouil, dans À propos et en bas du check-up", () => { assert.match(src, /<b>Merci à tambouil<\/b>/); assert.match(src, /cc-ded/); });
// 4.154.1 (tambouil, 11/12) : multi 2 cordages par an, diamètre 1,18-1,20 par défaut, 1,30 rare, cordage d'usine
test("un multi passe « À recorder » au bout de 6 mois, même sans heures", () => {
  assert.match(src, /var MULTI_DAYS = 182;/); assert.match(src, /if \(age >= MULTI_DAYS\) level = level === "broken" \? level : "change"/);
  assert.match(src, /au moins 2 cordages par an, un pour les fortes chaleurs, un pour le froid de l'hiver/);
});
test("diamètre : 1,18 ou 1,20 suffit à la plupart, le 1,30 demande une frappe énorme", () => {
  assert.match(mod, /1,18 ou 1,20 suffit/); assert.match(mod, /frappe énorme/); assert.doesNotMatch(mod, /\(dm === 0 \? "1,25" : "1,30"\)/);
});
test("cordage d'usine : de présentation, mal cordé et détendu", () => { assert.match(src, /cordage de présentation, le plus souvent mal cordé et détendu/); });
// 4.154.2 : « Can't find variable: dl » en TestFlight (la déclaration était passée dans un commentaire)
test("le diamètre déclare bien son libellé (pas dans un commentaire)", () => { assert.match(mod, /\n\s+var dl = \["1,23 ou moins"/); });
test("la carte de tambouil du check-up a Ace et son cœur, gardé malgré « Ace une fois par écran »", () => {
  assert.match(src, /card ded-c cc-ded"><span class="ded-ace">' \+ coBall\("ded:cc"/); assert.match(src, /\.trf-ace, \.ded-ace,/);
});
