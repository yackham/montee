// Montée 4.100.10 (Yann, 4/12) : pendant un match, Ace ne redit pas la même chose à chaque jeu de service : son conseil suit le score
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const grab = (re) => { const m = app.match(re); assert.ok(m, "introuvable : " + re); return m[0]; };
const Outils = require("../web/outils.js"); // 4.174 : plural passe par le socle commun
const X = new Function("Outils", grab(/function mdSaid\(L, x\) \{[^\n]+\n/) + grab(/function plural\(n, s, p\) \{[^\n]+\n/) + grab(/function mdCalm\(st, A, me, L\) \{[\s\S]*?\n  \}\n/) + "; return { mdCalm };")(Outils);
// un set joué jeu par jeu, chacun tient son service ; on change de côté et Ace parle à chaque fois
const games = (seq) => seq.map((w, i) => ({ set: 0, srv: i % 2, w }));
test("au fil d'un set où chacun tient son service, deux conseils de suite ne sont jamais les mêmes", () => {
  const L = {}, seq = [];
  for (let n = 0; n < 12; n++) {
    seq.push(n % 2 === 0); // je tiens mon service, il tient le sien
    const a = seq.filter(Boolean).length, b = seq.length - a, me = seq.length % 2 === 0;
    const c = X.mdCalm({ a, b, set: 0 }, { games: games(seq) }, me, L);
    assert.notStrictEqual(c.s, L.pS, a + "-" + b + " : « " + c.s + " » répété");
    L.pS = c.s;
  }
});
test("le conseil dit le score : mené, devant, égalité", () => {
  const mk = (a, b, me) => X.mdCalm({ a, b, set: 0 }, { games: [] }, me, {});
  assert.match(mk(2, 4, false).t, /break suffit/);
  assert.match(mk(4, 2, false).t, /pression est sur lui/);
  assert.match(mk(1, 3, true).t, /tiens ton jeu/);
  assert.match(mk(4, 4, true).t, /qui compte/);
  assert.notStrictEqual(mk(2, 4, false).s, mk(4, 2, false).s);
});
