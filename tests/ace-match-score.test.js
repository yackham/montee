// Montée 4.107.0 (Yann, 6/12) : en match, Ace suit le score avec les 44 phrases validées, ne redit jamais un conseil, et la montre dit les mêmes mots.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const swift = fs.readFileSync(path.join(__dirname, "../ios/App/MonteeWatch/Engine.swift"), "utf8");
const grab = (re) => { const m = app.match(re); assert.ok(m, "introuvable : " + re); return m[0]; };
const src = grab(/function mdSaid\(L, x\) \{[^\n]+\n/) + grab(/var MD_SIT = \{[\s\S]*?\n  \};/) + grab(/function mdPick\(L, k\) \{[^\n]+\n/) + grab(/function mdSit\(st, L\) \{[\s\S]*?\n  \}\n/);
const X = new Function(src + "; return { MD_SIT, mdPick, mdSit };")();
// un set en cours : liste de jeux { set, srv (0 = toi), w (gagné par toi) }
const mk = (seq, o = {}) => { const games = seq.map(([srv, w]) => ({ set: 0, srv, w })); const a = games.filter((g) => g.w).length; return Object.assign({ a, b: games.length - a, set: 0, sw: 0, sl: 0, next: games.length % 2, A: { games } }, o); };

test("44 phrases, 15 situations, sans doublon", () => {
  const all = Object.values(X.MD_SIT).flat();
  assert.strictEqual(Object.keys(X.MD_SIT).length, 15);
  assert.strictEqual(all.length, 44);
  assert.strictEqual(new Set(all).size, all.length);
});
test("la montre a les mêmes phrases que le téléphone", () => {
  for (const [k, P] of Object.entries(X.MD_SIT)) for (const p of P) assert.ok(swift.includes(JSON.stringify(p)), k + " : " + p);
});
test("le score choisit la situation", () => {
  assert.strictEqual(X.mdSit(mk([[0, 0], [1, 0]]), {}).tag, "Mené d'entrée");
  assert.strictEqual(X.mdSit(mk([[0, 1], [1, 1]]), {}).tag, "Bon départ");
  const s55 = mk([[0, 1], [1, 0], [0, 1], [1, 0], [0, 1], [1, 0], [0, 1], [1, 0], [0, 1], [1, 0]]);
  assert.strictEqual(X.mdSit(s55, {}).tag, "Ça se serre");
  const deb = mk([[0, 1], [1, 1], [0, 0]]); // break puis débreak
  assert.strictEqual(X.mdSit(deb, {}).tag, "Débreak");
  const up = mk([[0, 1], [1, 1], [0, 1], [1, 0]], { sw: 1 }); // un set et un break
  assert.strictEqual(X.mdSit(up, {}).tag, "Un set et un break");
});
test("jamais deux fois le même conseil dans un match", () => {
  const L = { said: [] }, st = mk([[0, 0], [1, 0]]), vus = [];
  for (let i = 0; i < 3; i++) { const c = X.mdSit(st, L); if (!c) break; assert.ok(!vus.includes(c.s)); vus.push(c.s); L.said.push(c.s); }
  assert.strictEqual(vus.length, 3);
  assert.strictEqual(X.mdSit(st, L), null); // plus rien de neuf : Ace passe à autre chose
});
