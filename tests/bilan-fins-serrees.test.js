// 4.218.2 : le bilan d'Ace (« Vu par tes adversaires ») et le Mental des Courbes lisent le même calcul et rendent le même verdict.
// Avant : à un tie-break sur deux, le bilan disait « tu laisses filer les fins de set » quand les Courbes disaient « à l'équilibre ».
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const E = require("../web/engine.js");
const SRC = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const body = (name) => { const i = SRC.indexOf("  function " + name + "("); assert.ok(i > 0, name); const j = SRC.indexOf("\n  function ", i + 5); return SRC.slice(i, j); };

const CD = body("coachData");
const from = CD.indexOf("    var s1 = function (m)"), to = CD.indexOf("    var weakS = seen.filter");
assert.ok(from > 0 && to > from, "le rapport de scouting est dans coachData");
const pctSrc = "var pct = function (l) { return l.length ? Math.round(l.filter(function (m) { return m.result === 'V'; }).length / l.length * 100) : null; };";
const make = new Function("E", ["setsOf", "isSuperTb", "isTb", "isTightSet", "scoreTally", "mentalData", "finsV"].map((n) => n === "finsV" ? SRC.split("\n").find((l) => l.startsWith("  function finsV(")) : body(n)).join("\n") +
  "\nreturn { seen: function (ms) { " + pctSrc + CD.slice(from, to) + " return seen; }, mentalData: mentalData, finsV: finsV };")(E);

const G = { result: "V", score: "7-6 6-2" }, P = { result: "D", score: "6-7 2-6" };
const ms = (v, d) => Array(v).fill(G).concat(Array(d).fill(P));
const tb = (l) => make.seen(l).find((x) => x.k === "tb");

test("tie-breaks : même compte et même verdict que les Courbes", () => {
  for (const [v, d] of [[5, 5], [6, 5], [5, 6], [8, 2], [2, 8], [6, 4], [4, 6]]) {
    const x = tb(ms(v, d)), T = make.mentalData(ms(v, d)).tb, f = make.finsV(T.v, T.n);
    assert.deepStrictEqual([x.v, x.n], [T.v, T.n]);
    assert.strictEqual(x.good, f >= 0, v + "/" + d); assert.strictEqual(x.mid, f === 0, v + "/" + d);
  }
  assert.match(tb(ms(5, 5)).s, /équilibre/);
  assert.match(tb(ms(2, 8)).s, /perds plus/);
});

test("3es sets : un sur deux n'est pas un point faible", () => {
  const W = { result: "V", score: "6-4 3-6 6-3" }, L = { result: "D", score: "6-4 3-6 3-6" };
  const x = make.seen(Array(3).fill(W).concat(Array(3).fill(L))).find((y) => y.k === "s3");
  assert.strictEqual(x.good, true); assert.strictEqual(x.mid, true); assert.match(x.s, /équilibre/);
});

test("un tie-break n'est jamais raconté comme « les fins de set »", () => {
  assert.ok(!/laisses filer les fins de set/.test(SRC));
});
