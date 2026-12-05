// Montée 4.103.0 (Yann, 5/12) : le geste → de la montre = service gagnant ; le rond « Ace ? » dit lesquels étaient des aces.
const test = require("node:test"), assert = require("node:assert");
const P = require("../web/play.js");
const fs = require("fs"), path = require("path");

// Toi au service : a (service gagnant), a, m, a → jeu ; lui au service : a, l, a, l → jeu
const ev = "aama" + "alal";
test("aces comptés seulement là où la montre a posé la question", () => {
  assert.strictEqual(P.acesOf(ev, 0, "full", ["0a", "1w"]), null); // sans « q » : ancien match, on ne sait pas
  assert.deepStrictEqual(P.acesOf(ev, 0, "full", ["q", "0a", "3a", "4a"]), { me: 2, him: 1 });
  assert.deepStrictEqual(P.acesOf(ev, 0, "full", ["q"]), { me: 0, him: 0 }); // question posée, aucun ace : 0, pas inconnu
});
test("un « a » sur un point qui n'est pas un service gagnant ne compte pas", () => {
  assert.deepStrictEqual(P.acesOf(ev, 0, "full", ["q", "2a"]), { me: 0, him: 0 });
});
test("le « q » et les aces ne changent pas les coups gagnants / fautes directes", () => {
  const long = (ev + "mlmlmlmlmlmlmlml").repeat(2);
  const a = P.read(long, 0, "full", null, ["1w", "6f"]).key.how, b = P.read(long, 0, "full", null, ["q", "0a", "1w", "6f"]).key.how;
  assert.deepStrictEqual(a, b);
});
test("l'iPhone affiche « Services gagnants » et « dont aces » (un seul calcul : wAces → MonteePlay.acesOf)", () => {
  const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
  assert.ok(/function wAces\(m\)[^\n]*MonteePlay\.acesOf/.test(app));
  assert.ok(app.includes('["Services gagnants · 1re / 2e"') && app.includes('["dont aces", AC ? AC.me'));
  assert.ok(!/"Aces · 1re \/ 2e balle"/.test(app));
  const sw = fs.readFileSync(path.join(__dirname, "../ios/App/MonteeWatch/Views.swift"), "utf8");
  assert.ok(sw.includes('SideHint(text: "SERVICE GAGNANT"') && sw.includes('"Ace ?"'));
});
