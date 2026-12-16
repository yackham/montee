// Montée 4.166.0 : les 7 formats FFT (Règlements sportifs 2026, art. 9-1), sur la montre et l'iPhone, un seul calcul (play.js).
// Matchs d'exemple fabriqués point par point : aucune donnée réelle.
const test = require("node:test"), assert = require("node:assert");
const fs = require("node:fs"), path = require("node:path");
const P = require("../web/play.js");
const game = (w) => (w ? "mmmm" : "oooo"); // un jeu blanc
const games = (s) => s.split("").map((c) => game(c === "1")).join("");

test("7 formats, dans l'ordre de la FFT (1 à 7) ; anciens noms = format 1", () => {
  assert.deepStrictEqual(P.FMT_ORDER, ["full", "stb", "f3", "f4", "f5", "f6", "f7"]);
  assert.strictEqual(P.FMT_ORDER.length, Object.keys(P.FMT).length);
  assert.strictEqual(P.fmtId("3"), "full"); assert.strictEqual(P.fmtId("?"), "full"); assert.strictEqual(P.fmtId(""), "full");
  assert.deepStrictEqual(P.FMT_ORDER.map((k) => P.FMT[k].no), [1, 2, 3, 4, 5, 6, 7]);
});

test("fin de set selon le format (jeu décisif compris)", () => {
  const F = P.FMT;
  assert.ok(P.setDone(7, 6, F.full) && P.setDone(6, 4, F.full) && !P.setDone(6, 5, F.full));
  assert.ok(P.setDone(4, 2, F.f3) && !P.setDone(4, 3, F.f3) && P.setDone(5, 4, F.f3));
  assert.ok(P.setDone(4, 3, F.f6) && !P.setDone(3, 3, F.f6) && P.setDone(4, 2, F.f6));
  assert.ok(P.setDone(3, 2, F.f5) && P.setDone(3, 1, F.f5) && !P.setDone(2, 2, F.f5));
  assert.ok(P.setDone(5, 4, F.f7) && P.setDone(5, 3, F.f7) && !P.setDone(4, 4, F.f7));
});

test("point décisif : à 40-40, le point suivant fait le jeu (et c'est une balle de break)", () => {
  const ev = "mmmooo" + "o"; // 40-40 puis l'adversaire gagne
  const R = P.replay(ev, 0, "f4"), last = R.pts[R.pts.length - 1];
  assert.strictEqual(last.bp, true);
  assert.strictEqual(last.gw, 1, "le jeu est fini en un point");
  const A = P.replay(ev, 0, "stb"), la = A.pts[A.pts.length - 1];
  assert.strictEqual(la.gw, undefined, "avec avantages, le jeu continue");
});

test("format 6 : 2 sets à 4 jeux, jeu décisif à 3-3, super jeu décisif au 3e", () => {
  const tb7 = "m".repeat(7);
  // set 1 : 3-3 puis jeu décisif gagné -> 4-3 ; set 2 perdu 0-4 ; super jeu décisif à 10
  const ev = games("101010") + tb7 + games("0000") + "m".repeat(10);
  const R = P.replay(ev, 0, "f6");
  assert.strictEqual(R.win, 0);
  assert.ok(R.pts.some((p) => p.sup), "le 3e set est un super jeu décisif");
});

test("téléphone, jeu par jeu : jeu décisif et fin de set au format choisi", () => {
  const s = P.gameState({ f: 0, fmt: "f3", s: [{ g: "101010" }] });
  assert.strictEqual(s.setOver, false); assert.strictEqual(s.pd, true);
  const t = P.gameState({ f: 0, fmt: "f3", s: [{ g: "10101010" }] });
  assert.strictEqual(t.tbNow, true, "jeu décisif à 4-4");
  const u = P.gameState({ f: 0, fmt: "f5", s: [{ g: "111" }] });
  assert.strictEqual(u.setOver, true, "3-0 finit un set à 3 jeux");
  const v = P.gameState({ f: 0, fmt: "f4", s: [{ g: "111111" }, { g: "000000" }] });
  assert.strictEqual(v.stbNext, true, "super jeu décisif au 3e set");
  const w = P.gameState({ f: 0, fmt: "full", s: [{ g: "111111" }, { g: "000000" }] });
  assert.strictEqual(w.stbNext, false);
});

test("la montre a les mêmes 7 formats, dans le même ordre (Engine.swift)", () => {
  const sw = fs.readFileSync(path.join(__dirname, "../ios/App/MonteeWatch/Engine.swift"), "utf8");
  const rows = [...sw.matchAll(/MFmt\(id: "(\w+)", no: (\d), n: (\d), t: (\d), pd: (true|false), sup: (true|false), l: "([^"]*)", s: "([^"]*)"\)/g)];
  assert.deepStrictEqual(rows.map((r) => r[1]), P.FMT_ORDER);
  rows.forEach((r) => { const F = P.FMT[r[1]];
    assert.deepStrictEqual([+r[2], +r[3], +r[4], r[5] === "true", r[6] === "true", r[7], r[8]], [F.no, F.n, F.t, !!F.pd, !!F.sup, F.l, F.s], r[1]); });
});
