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
