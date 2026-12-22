// Montée 4.216.2 (Yann, 22/12 : « 85 pts » à défendre alors qu'il en manque 14) : un seul chiffre, ce qui manquera pour garder ton classement.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const SRC = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const body = (name) => { const i = SRC.indexOf("  function " + name + "("); assert.ok(i > 0, name); return SRC.slice(i, SRC.indexOf("\n  }", i) + 4); };
const miss = new Function(body("defendMiss") + "\nreturn defendMiss;")();
const R = [new Date(2027, 0, 5), new Date(2027, 1, 2), new Date(2027, 2, 2), new Date(2027, 3, 6), new Date(2027, 4, 4)];
const serie = (now, tot, norme) => [{ rel: new Date(2026, 11, 22), now: true, total: now, norme }].concat(tot.map((t, i) => ({ rel: R[i], total: t, norme })));

test("cas de Yann : protégé jusqu'en février, il manque 14 pts en mars (pas 85, la baisse jusqu'en mai)", () => {
  const z = miss({ opts: { protectUntil: R[2] } }, serie(356, [316, 316, 311, 276, 271], 325));
  assert.strictEqual(z.miss, 14); assert.strictEqual(z.x.rel, R[2]); assert.strictEqual(z.drop, 85);
});
test("sans protection, c'est la 1re sortie sous la norme qui compte", () => {
  const z = miss({ opts: {} }, serie(356, [316, 316, 311, 276, 271], 325));
  assert.strictEqual(z.miss, 9); assert.strictEqual(z.x.rel, R[0]);
});
test("bilan qui baisse sans passer sous la norme : rien ne manque, la baisse reste affichée", () => {
  const z = miss({ opts: {} }, serie(400, [380, 380, 360, 340, 330], 325));
  assert.strictEqual(z.x, null); assert.strictEqual(z.miss, 0); assert.strictEqual(z.drop, 70);
});
test("la ligne de Courbes et le détail lisent le même chiffre, sans fausse date de passage sous la norme", () => {
  assert.match(SRC, /P = defendPts\(c\), Z = defendMiss\(c, P\)/);
  assert.match(body("defendHtml"), /Z = defendMiss\(c, pts\)/);
  assert.ok(!/repasses sous la norme en/.test(SRC));
});
test("la notification annonce le même chiffre que l'accueil", () => {
  assert.match(SRC, /id: 1004, title: plural\(z\.norme - z\.total, "pt"\)/);
});
