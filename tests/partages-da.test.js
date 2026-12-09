// 4.139.0 (Yann, 9/12) : les partages « affiche » prennent la DA Instagram (fond court par série, logo, Ace, stores en bas)
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "web", "app.js"), "utf8");
test("le style par défaut des partages passe par shvDrawDA", () => {
  assert.match(src, /return shvDrawDA\(V, fmt\);/);
  assert.ok(!/terrain en perspective, très discret/.test(src), "l'ancien fond sombre plat a disparu");
});
test("une surface par série", () => {
  for (const s of ["gazon", "terre", "indoor", "dur"]) assert.ok(src.includes(s + ": [\"#"), s);
  assert.match(src, /club-\|rencontre-\)\/\.test\(k\)\) return "gazon"/);
});
test("logos des stores en bas de chaque partage", () => {
  const f = src.slice(src.indexOf("function shvDrawDA("), src.indexOf("return cv;", src.indexOf("function shvDrawDA(")));
  assert.match(f, /drawBadges\(g, W - X, fy, 64\)/);
  assert.match(f, /shvAce\(/);
});
test("V / D en pastille à gauche, le score seul à droite", () => {
  assert.match(src, /\/\^\(\[VDN\]\)\\s\+\(\.\+\)\$\/\.exec/);
});
test("le badge montre les matchs retenus par son calcul (série = ids du palier)", () => {
  assert.match(src, /ids: run\.map\(function \(x\) \{ return x\.id; \}\)/);
  assert.match(src, /h\.push\(\{ m: m, t: x\.t, s: x\.s, ids: x\.ids \}\)/);
  assert.match(src, /rows: MS\.map\(shvMRow\)/);
});
