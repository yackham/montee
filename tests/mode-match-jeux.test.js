// Montée 4.70.0 : le mode match (fiche d'un adversaire) garde ses jeux au format du match en direct (mmGl → play.js games).
// Match d'exemple (6-1 6-7(5), super tie-break 4-10), aucune donnée réelle.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const P = require("../web/play.js"), src = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const grab = (n) => { const i = src.indexOf("  function " + n + "("); let d = 0; for (let k = src.indexOf("{", i); ; k++) { if (src[k] === "{") d++; else if (src[k] === "}" && !--d) return src.slice(i, k + 1); } };
const M = new Function(grab("mmOther") + grab("mmReplay") + grab("mmGl") + grab("mmTbOk") + grab("mmTbSeq") + "return { mmReplay: mmReplay, mmGl: mmGl, mmTbOk: mmTbOk, mmTbSeq: mmTbSeq };")();
const evOf = (s) => s.split("").map((c) => (c === "1" ? "m" : "h"));
test("mode match : jeux, tie-break et super tie-break repris pour la fiche", () => {
  const L = { srv0: "me", fmt: "stb", ev: evOf("1101111" + "101010101010" + "1010101010000" + "10101010000000") };
  const G = M.mmGl(L, M.mmReplay(L)), A = P.games(G);
  assert.deepStrictEqual(G, { f: 0, fmt: "stb", s: [{ g: "1101111" }, { g: "1010101010100", tb: [5, 7] }, { g: "", tb: [4, 10] }] });
  assert.strictEqual(A.score, "6-1 6-7 4-10");
});
test("mode match : il sert en premier, tie-break gagné 10-8", () => {
  const L = { srv0: "him", fmt: "full", ev: evOf("0110101011" + "101010101010" + "101010101010101011") };
  const G = M.mmGl(L, M.mmReplay(L));
  assert.strictEqual(G.f, 1); assert.deepStrictEqual(G.s[1], { g: "1010101010101", tb: [10, 8] });
});
test("mode match : moins de 4 jeux, rien n'est gardé", () => {
  const L = { srv0: "me", fmt: "full", ev: evOf("101") };
  assert.strictEqual(M.mmGl(L, M.mmReplay(L)), null);
});
test("tie-break donné à la fin : scores valides et suite de points qui finit au dernier point", () => {
  assert.ok(M.mmTbOk(7, 5, false) && M.mmTbOk(10, 8, false) && M.mmTbOk(4, 10, true) && M.mmTbOk(12, 10, true));
  assert.ok(!M.mmTbOk(7, 6, false) && !M.mmTbOk(11, 7, false) && !M.mmTbOk(9, 7, true) && !M.mmTbOk(13, 10, true));
  [[7, 0, false], [5, 7, false], [10, 8, false], [4, 10, true], [12, 10, true], [10, 0, true]].forEach(([a, b, sup]) => {
    // 6-1, 6-6 puis le tie-break du 2e set, ou 6-1 6-7(5) puis le super tie-break
    const base = sup ? evOf("1101111" + "101010101010" + "101010101000") : evOf("1101111" + "101010101010");
    const L = { srv0: "me", fmt: sup ? "stb" : "full", ev: base.concat(M.mmTbSeq(a, b)) }, R = M.mmReplay(L), last = R.sets[R.sets.length - 1];
    assert.ok(!R.tb, a + "-" + b + " : le tie-break est fini");
    if (last.sup) assert.deepStrictEqual(last.g, [a, b]); else assert.strictEqual(last.tbl, Math.min(a, b));
  });
});
