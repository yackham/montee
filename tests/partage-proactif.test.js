// 4.140.0 (Yann, 9/12) : Ace propose le partage au bon moment, une fois par moment, une proposition par jour au plus
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "web", "app.js"), "utf8");
test("une proposition par jour au plus, jamais deux fois la même", () => {
  const f = src.slice(src.indexOf("function shPropPick()"), src.indexOf("function shPropSoon()"));
  assert.match(f, /return A0\[k\] === td/);
  assert.match(f, /if \(!A0\[k1\]\)/);
  assert.match(f, /!A0\[V\.key\]/);
});
test("jamais par-dessus une feuille ni un autre toast", () => {
  assert.match(src, /if \(UI\.sheet \|\| document\.querySelector\("\.toast"\)\) return;/);
  assert.match(src, /var out = render1\(\); if \(!UI\.sheet\) shPropSoon\(\); return out;/);
});
test("le toast ouvre le partage existant (badge, week-end du club)", () => {
  assert.match(src, /a: "badgeShare"/);
  assert.match(src, /a: "lcShare", k2: "we"/);
  assert.match(src, /shPropGo: function/);
});
