// Montée 4.28.0 : le match point par point compté à la montre (play.js), un seul calcul pour la fiche et Ace.
// Match d'exemple simulé (4-6 6-4 1-6), noms génériques : aucune donnée réelle.
const test = require("node:test"), assert = require("node:assert");
const P = require("../web/play.js");
const F = require("./point-par-point.fixture.json");

test("le replay retrouve le score, les jeux tenus et les breaks", () => {
  const r = P.read(F.ev, 0, "full", F.evT);
  assert.deepStrictEqual(r.sets.map((s) => s.me + "-" + s.him), ["4-6", "6-4", "1-6"]);
  assert.deepStrictEqual(r.held, { n: 14, won: 5 });
  assert.deepStrictEqual(r.brk, { n: 13, won: 6 });
  assert.strictEqual(r.srv.n + r.ret.n, r.n);
});

test("le 1er point de tes jeux de service : jeux tenus selon qu'il est gagné ou perdu", () => {
  const r = P.read(F.ev, 0, "full", F.evT);
  assert.strictEqual(r.first.won.n + r.first.lost.n, r.held.n);
  assert.strictEqual(r.first.won.held + r.first.lost.held, r.held.won);
});

test("une double faute est un point pour l'autre", () => {
  const R = P.replay("ff" + "mmmm", 0, "full");
  assert.strictEqual(R.pts[0].df, true); assert.strictEqual(R.pts[0].w, 1);
});

test("la longueur des échanges : seulement avec l'heure de chaque touche, trois paquets égaux", () => {
  const r = P.read(F.ev, 0, "full", F.evT);
  assert.ok(r.rally && r.rally.n >= 30);
  assert.strictEqual(r.rally.short.n, r.rally.long.n);
  assert.ok(r.rally.long.pct > r.rally.short.pct);
  assert.strictEqual(P.read(F.ev, 0, "full", null).rally, null);
  assert.strictEqual(P.read(F.ev, 0, "full", F.evT.slice(1)).rally, null, "horodatage incomplet : pas d'estimation");
});

test("une pause ou des points saisis d'un coup ne comptent pas comme des échanges", () => {
  const T = F.evT.slice(); for (let i = 40; i < T.length; i++) T[i] += 600; // une pause de 10 min
  const a = P.read(F.ev, 0, "full", F.evT).rally, b = P.read(F.ev, 0, "full", T).rally;
  assert.ok(b.n === a.n || b.n === a.n - 1, "au plus le point de la pause est écarté");
  const T2 = F.evT.slice(); for (let i = 0; i < T2.length; i++) T2[i] = i; // tout saisi d'un coup, 1 s d'écart
  assert.strictEqual(P.read(F.ev, 0, "full", T2).rally, null);
});

test("trop peu de points : pas de lecture", () => {
  assert.strictEqual(P.read("mmmmllll", 0, "full", null), null);
});

// 4.30.0 : Ace qui tape juste
test("balles de break : sauvées à ton service, converties au retour, cohérentes avec les jeux", () => {
  const r = P.read(F.ev, 0, "full", F.evT);
  assert.ok(r.bp.saved.n >= r.held.n - r.held.won); // chaque jeu perdu au service a eu au moins une balle de break
  assert.ok(r.bp.conv.won >= r.brk.won); // chaque break est une balle de break convertie
  assert.strictEqual(r.bp.saved.n - r.bp.saved.won >= r.held.n - r.held.won, true);
});

test("la pression : chaque point de ton service (hors tie-break, hors 15-15) est dans une seule colonne", () => {
  const r = P.read(F.ev, 0, "full", F.evT), R = P.replay(F.ev, 0, "full").pts.filter((p) => p.s === 0 && !p.tb);
  const tot = Object.values(r.press).reduce((a, x) => a + x[1], 0), f15 = R.filter((p) => !p.bp && p.sc[0] === 1 && p.sc[1] === 1).length;
  assert.strictEqual(tot + f15, R.length);
  assert.strictEqual(P.pressKey({ sc: [2, 3], bp: true }), "bp");
  assert.strictEqual(P.pressKey({ sc: [3, 3], bp: false }), "deuce");
  assert.strictEqual(P.pressKey({ sc: [0, 0], bp: false }), "zero");
});

test("le tournant : au début du 3e set, juste après un set gagné, sur ton service", () => {
  const r = P.read(F.ev, 0, "full", F.evT);
  assert.ok(r.turn);
  assert.strictEqual(r.turn.set, 2); assert.strictEqual(r.turn.first, true); assert.strictEqual(r.turn.after, "won"); assert.strictEqual(r.turn.me, true); assert.strictEqual(r.turn.w, 1);
});

test("la courbe : un point par point joué, finit sur l'écart de points du match", () => {
  const r = P.read(F.ev, 0, "full", F.evT);
  assert.strictEqual(r.curve.length, r.n);
  assert.strictEqual(r.curve[r.curve.length - 1][1], 2 * r.all.won - r.n);
  assert.ok(r.curve.every((c) => c[0] != null));
  assert.strictEqual(r.reb.n >= r.reb.won, true);
});

// 4.44.0 : les points clés (30-30, égalités, balles de break, tie-breaks) et les fautes de service dessus
test("points clés + points ordinaires = tous les points, et les jeux coûtés sont des jeux de service perdus", () => {
  const r = P.read(F.ev, 0, "full", F.evT), k = r.key;
  assert.strictEqual(k.all.n + k.ord.n, r.n);
  assert.strictEqual(k.all.won + k.ord.won, r.all.won);
  assert.strictEqual(k.seq.length, k.all.n);
  assert.strictEqual(k.seq.filter((x) => x.w).length, k.all.won);
  assert.ok(k.cost.df + k.cost.first <= r.held.n - r.held.won);
  assert.ok(k.df.key <= k.df.all);
  assert.strictEqual(k.first.key.n, k.kIn.n + k.kSec.n);
  assert.ok(k.seq.every((x) => !x.f || !x.w)); // une faute marquée est toujours un point perdu
});

test("une double faute à 30-30 est un point clé perdu sur ta faute", () => {
  // 3 jeux à zéro pour toi au service puis au retour, puis 30-30 sur ton service et double faute
  const ev = "mmmm" + "llll" + "mmmm" + "llll" + "mmmm" + "llll" + "mmmm" + "llll" + "mmmm" + "llll" + "mmll" + "ff" + "l";
  const r = P.read(ev, 0, "full");
  const df = r.key.seq.filter((x) => x.df);
  assert.strictEqual(df.length, 1);
  assert.ok(df[0].f && !df[0].w);
  assert.strictEqual(r.key.df.key, 1);
});

// 4.64.0 : le tie-break lu point par point (la série qui le finit), le jeu de confirmation, les points selon le score
test("tie-break : série finale, 1re balle avant / après 3-3, jeu de confirmation", function () {
  var G = function (w) { return w ? "mlmmm" : "lmlll"; }, ev = "";
  [1, 0, 1, 0, 1, 0, 1, 0, 0, 0].forEach(function (w) { ev += G(w); });
  for (var i = 0; i < 12; i++) ev += G(i % 2 === 0);
  ev += "mlmlm" + "llll" + "l";
  var P = require("../web/play.js").read(ev, 0, "full");
  assert.deepStrictEqual(P.sets.map(function (x) { return [x.me, x.him]; }), [[4, 6], [6, 7]]);
  assert.strictEqual(P.tbs.length, 1);
  var t = P.tbs[0];
  assert.strictEqual(t.me, 3); assert.strictEqual(t.him, 7); assert.strictEqual(t.won, false); assert.strictEqual(t.sup, false);
  assert.strictEqual(t.endRun.n, 5); assert.deepStrictEqual(t.endRun.sc, [3, 2]);
  assert.strictEqual(t.late.n + t.early.n, 10);
  assert.ok(P.state.level.n > 0 && P.conf.n >= 0);
});

test("4.76 : un match de la montre remis en jeux donne le même score que le replay", () => {
  const G = P.toGames(F.ev, 0, "full"), st = P.gameState(G);
  assert.strictEqual(st.over, true);
  assert.strictEqual(st.A.score, "4-6 6-4 1-6");
});

test("4.76 : tie-break et super tie-break de la montre remis en jeux", () => {
  const g = (w) => (w === 0 ? "mmmm" : "llll");
  // 6-6 en alternant les jeux, tie-break 7-5 pour toi, puis 0-6 et un super tie-break 10-8
  let ev = "";
  for (let i = 0; i < 12; i++) ev += g(i % 2);
  ev += "mlmlmlmlmlmm";
  for (let i = 0; i < 6; i++) ev += g(1);
  ev += "mlmlmlmlmlmlmlmlmm";
  const G = P.toGames(ev, 0, "stb"), st = P.gameState(G);
  assert.strictEqual(st.over, true);
  assert.deepStrictEqual(st.A.sets.map((x) => (x.stb ? "STB " + x.tb.join("-") : x.me + "-" + x.him)), ["7-6", "0-6", "STB 10-8"]);
  assert.deepStrictEqual(G.s[0].tb, [7, 5]);
});
