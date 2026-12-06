// Montée 4.107.1 (testeur, 6/12 : « Dont 3 contre des joueurs montés depuis », « 1 seul sur les 4 est monté ») :
// « monté depuis » = classement OFFICIEL d'aujourd'hui plus haut (oppRose), jamais le niveau estimé.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const grab = (re) => { const m = app.match(re); assert.ok(m, "introuvable : " + re); return m[0]; };

test("une défaite ne compte « monté depuis » que si oppRose le dit", () => {
  const line = grab(/if \(oe > o\) \{ var rs = oppRose\(m\);[^\n]+/);
  assert.match(line, /if \(rs\) byRank\[o\]\.rzD\+\+; else byRank\[o\]\.upD/);
  assert.doesNotMatch(app, /risenN\+\+; if \(m\.result === "D"\) byRank\[o\]\.rzD\+\+/);
});

test("la carte dit 1 monté et 3 plus forts, pas 4 montés", () => {
  const src = grab(/function ceilingInfo\(rows, cur\) \{[\s\S]*?\n  \}\n/);
  const labs = ["NC", "40", "30/5", "30/4", "30/3", "30/2", "30/1", "30", "15/5", "15/4"];
  const f = new Function("lab", "expWin", "vsVerdict", "riseNote", src + "; return ceilingInfo;")(
    (i) => labs[i], () => 0.6, () => "par", () => "");
  // toi 15/4 (9) ; 2 défaites contre des 15/5 (8), 2 contre des 30 (7) : 1 adversaire monté, 3 estimés plus forts
  const rows = [
    { o: 9, v: 3, d: 1, e: 2.4 },
    { o: 8, v: 3, d: 2, e: 3, rzD: 1, upD: 1 },
    { o: 7, v: 4, d: 2, e: 3.6, upD: 2 },
  ];
  const out = JSON.stringify(f(rows, 9));
  assert.match(out, /4 contre-perfs sur 12 mois/);
  assert.match(out, /Dont 1 contre un joueur monté depuis et 3 contre des joueurs plus forts que leur classement\./);
  assert.doesNotMatch(out, /montés depuis/);
});
