// 4.194.0 (Yann, 22/12) : « À portée de main », la mosaïque en bas de l'accueil.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const APP = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const layout = APP.slice(APP.indexOf("  function homeLayout("), APP.indexOf("  // L'accueil : chaque section"));
const home = APP.slice(APP.indexOf("  V.home = function"), APP.indexOf("  V.badges = function"));

test("« Cette semaine » et « À portée de main » se posent vraiment devant « Modifier l'accueil »", () => {
  // de la 4.172 à la 4.190, le repère cherché n'existait plus : « Cette semaine » avait disparu de l'accueil sans erreur
  const m = /else s \+= homeLayout\(B, X\)\.replace\('([^']+)'/.exec(home);
  assert.ok(m, "le point d'insertion a changé");
  assert.ok(layout.includes(m[1]), "le repère « " + m[1] + " » n'existe pas dans homeLayout");
  assert.match(home, /<!--U:apm-->" \+ apmHtml\(c\)/);
});

test("la mosaïque attend la fin du 1er jour et ne va pas sur le profil d'un enfant", () => {
  assert.match(home, /else if \(fr1\) s \+= homeLayout\(B, X\);/);
  assert.strictEqual(home.split("apmHtml(").length - 1, 1);
});

test("les dessins : identifiants de dégradés uniques, même affichés deux fois", () => {
  const g = {}; new Function("window", "self", fs.readFileSync(path.join(__dirname, "../web/illus.js"), "utf8")).call(g, g, g);
  const D = (g.MonteeIll || globalThis.MonteeIll || {}).apm; assert.ok(D);
  const all = ["raquette", "carte", "carnet", "coupe", "pieces"].flatMap(k => [D[k](), D[k]()]).concat(D.marches(["15/2", "15/1", "15"])).join("");
  const ids = [...all.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
  assert.strictEqual(new Set(ids).size, ids.length);
  [...all.matchAll(/url\(#([^)]+)\)/g)].forEach(m => assert.ok(ids.includes(m[1]), "dégradé absent : " + m[1]));
});
