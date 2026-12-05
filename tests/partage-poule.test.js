// Montée 4.104.0 (Yann, 5/12) : partager sa poule d'indivs, une fois tous ses matchs joués, avec le même classement que l'écran
const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const body = app.slice(app.indexOf("function poolShareV(t)"), app.indexOf("var SHV_CUP"));
test("le partage de poule lit le classement de l'écran (poolStand), pas un calcul à part", () => {
  assert.ok(body.includes("poolStand(t)"));
  assert.ok(!/2 \* x\.v|p: 2 \*/.test(body)); // aucun barème de poule recopié
});
test("bouton seulement quand tous tes matchs de poule sont joués et au moins une victoire", () => {
  assert.ok(body.includes("some(function (x) { return !x.res; })) return null"));
  assert.ok(body.includes("if (!me || !me.v) return null"));
  assert.ok(app.includes('data-a="plShare"') && app.includes("plShare: function (el)"));
});
test("deux styles dans la feuille de partage : le classement et mes matchs", () => {
  assert.ok(body.includes('stys: ["classement", "matchs"]'));
  assert.ok(app.includes('classement: "Le classement", matchs: "Mes matchs"'));
  assert.ok(app.includes('if (sty === "classement") return shvDrawParcours(Object.assign({}, V, { rounds: V.stand }), fmt);'));
});
