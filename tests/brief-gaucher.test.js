// Brief d'Ace contre un gaucher (4.154.4) : son revers = extérieur du carré d'égalité (en haut à gauche vu de ta place)
const test = require("node:test"), assert = require("node:assert");
const src = require("fs").readFileSync(__dirname + "/../web/app.js", "utf8");
test("service contre un gaucher : côté égalité, extérieur, sur son revers", () => {
  const l = src.split("\n").find((x) => x.includes("if (gau && !meG) s = {"));
  assert.ok(/Côté égalité, slice extérieur sur son revers/.test(l) && /z: "srvWE"/.test(l), l);
  assert.ok(!/Côté avantage, slice extérieur/.test(src), "ancien conseil faux encore présent");
});
test("zone srvWE : carré de service de gauche (égalité), à l'extérieur, servie depuis la droite", () => {
  const m = src.match(/srvWE: (\[\[.*?\]\]),/); assert.ok(m);
  const Z = JSON.parse(m[1].replace(/\]\], \[/, "]],[").replace(/^\[\[/, "[[").replace(/(\]\]),$/, "$1"));
  const [r, a] = [Z[0], Z[1]];
  assert.ok(r[0] >= 30 && r[0] + r[2] <= 45, "cible collée au couloir gauche"); // carré gauche = x 30 à 60
  assert.ok(r[1] >= 44 && r[1] + r[3] <= 75, "cible dans le carré de service");
  assert.ok(a[0] > 60, "serveur côté égalité (à droite en bas)");
});
