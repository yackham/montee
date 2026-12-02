// Montée 4.83.0 : le match compté sur la montre, suivi en direct sur le téléphone (option B, Yann 2/12).
// Ton service jeu par jeu (play.js srvTrend), la même règle que la carte « Ton service baisse » de la montre (Engine.swift serveDrop).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const P = require("../web/play.js");

// Tu sers en premier. 1er et 3e jeux : 4 premières balles, tenus blanc. 5e et 7e : fautes, doubles fautes, perdus.
const EV = "mmmm" + "llll" + "mmmm" + "llll" + "fmfllfflfl" + "llll" + "fflfmflfl";

test("ton service jeu par jeu : 1res balles, points gagnés, doubles fautes", () => {
  const T = P.srvTrend(EV, 0, "full");
  assert.deepStrictEqual(T.games.map(g => [g.no, g.fi, g.pts, g.won, g.df, g.w]), [[1, 4, 4, 4, 0, 0], [3, 4, 4, 4, 0, 0], [5, 2, 5, 1, 1, 1], [7, 2, 5, 1, 1, 1]]);
  assert.deepStrictEqual([T.last.fi, T.last.pts, T.last.won], [4, 10, 2]);
  assert.deepStrictEqual([T.before.fi, T.before.pts], [8, 8]);
  assert.strictEqual(T.drop, "first"); // 40 % contre 100 % avant
  assert.strictEqual(T.all.df, 2);
});

test("pas de verdict trop tôt : moins de 4 jeux de service, ou trop peu de points", () => {
  assert.strictEqual(P.srvTrend("mmmm" + "llll" + "mmmm", 0, "full").last, null);
  assert.strictEqual(P.srvTrend("", 0, "full"), null);
  assert.strictEqual(P.srvTrend(null, 0, "full"), null);
});

test("un jeu pas fini et le tie-break ne comptent pas", () => {
  const T = P.srvTrend("mmmm" + "ll", 0, "full");
  assert.strictEqual(T.games.length, 1);
});

test("service stable : aucune baisse annoncée", () => {
  const ev = ("mmmm" + "llll").repeat(4);
  assert.strictEqual(P.srvTrend(ev, 0, "full").drop, null);
});

test("la montre garde la même règle (Engine.swift serveDrop) et l'envoie à chaque point", () => {
  const sw = fs.readFileSync(path.join(__dirname, "../ios/App/MonteeWatch/Engine.swift"), "utf8");
  const vm = fs.readFileSync(path.join(__dirname, "../ios/App/MonteeWatch/MatchVM.swift"), "utf8");
  const js = fs.readFileSync(path.join(__dirname, "../web/play.js"), "utf8");
  assert.match(sw, /games\.count >= 4/); assert.match(js, /G\.length >= 4/);
  assert.match(sw, /bp >= 8, lp >= 6/); assert.match(js, /before\.pts >= 8 && last\.pts >= 6/);
  assert.match(sw, /pct\(bf, bp\) - pct\(lf, lp\) >= 20/); assert.match(js, /p1\(before\) - p1\(last\) >= 20/);
  assert.match(sw, /pct\(bw, bp\) - pct\(lw, lp\) >= 25/); assert.match(js, /pw\(before\) - pw\(last\) >= 25/);
  assert.match(vm, /pushLive\(\)/);
});

test("le téléphone n'a qu'un calcul : le score par toGames, le service par srvTrend", () => {
  const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
  const wl = app.slice(app.indexOf("function wlHtml"), app.indexOf("// 4.62 : le score sur l'écran verrouillé"));
  assert.match(wl, /MonteePlay\.srvTrend/);
  assert.match(app, /function wlGames[^\n]*MonteePlay\.toGames/);
});

// Lot 2 : un match lancé au téléphone (jeux), repris par la montre (points) : les points repartent du score du téléphone, rien n'est inventé.
test("reprise par la montre : le score de départ vient des jeux du téléphone", () => {
  const bG = { f: 0, fmt: "3", s: [{ g: "1011010" }] }; // 4-3, il sert le 8e jeu
  assert.deepStrictEqual(P.baseOf(bG), { sets: [], games: [4, 3], gi: 7, n: 7 });
  const G = P.toGames("mmmm" + "llll", 0, "full", bG); // break au 8e jeu, puis il breake au 9e
  assert.deepStrictEqual(G.s, [{ g: "101101010" }]);
  assert.strictEqual(P.gameState(G).a, 5);
  const P2 = P.replay("mmmm", 0, "full", bG).pts;
  assert.deepStrictEqual([P2[0].s, P2[0].g, P2.length], [1, [4, 3], 4]); // il sert, à 4-3
});

test("reprise après un set fini : le 2e set commence à la montre", () => {
  const bG = { f: 1, fmt: "stb", s: [{ g: "1101001011" }] }; // 6-4 pour toi, il servait en premier
  const B = P.baseOf(bG);
  assert.deepStrictEqual([B.sets, B.games, B.gi], [[{ a: 6, b: 4 }], [0, 0], 10]);
  assert.deepStrictEqual(P.toGames("mmmm", 1, "stb", bG).s, [{ g: "1101001011" }, { g: "1" }]);
  // le service jeu par jeu ne compte que les points de la montre
  assert.strictEqual(P.srvTrend("mmmm", 1, "stb", bG).games.length, 0); // le 11e jeu : c'est lui qui sert
});

test("la montre lit les jeux du téléphone de la même façon (Engine.swift baseState)", () => {
  const sw = fs.readFileSync(path.join(__dirname, "../ios/App/MonteeWatch/Engine.swift"), "utf8");
  assert.match(sw, /func baseState\(_ b: GBase\)/);
  assert.match(sw, /if stb \{ gi \+= 1 \}/); // un super tie-break compte pour un jeu, comme dans play.js
  assert.match(sw, /func replay\(srv0: Int, fmt: String, ev: \[Ev\], base: GBase\? = nil\)/);
});

test("4.84 : la montre se tait, le téléphone reprend la main (wlBack) sans être écrasé ensuite", () => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "../web/app.js"), "utf8");
  assert.match(src, /function wlMute\(W\) \{ return !!\(W && !W\.over && Date\.now\(\) - \(W\.rcv \|\| 0\) > 8 \* 60e3\); \}/);
  assert.match(src, /S\.mdLive\.wback = 1;/);
  assert.match(src, /!S\.mdLive\.wback && w\.gfrom === S\.mdLive\.at/);
  assert.match(src, /wlBack: function \(\) \{ wlBack\(\); \}/);
});
