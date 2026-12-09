// 4.147.1 (retours testeur, 9/12) : « Tes chances baissent » sans raison, et les périodes de la fiche Forme qui montrent la même courbe
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "web", "app.js"), "utf8");
const fn = (name) => { const i = src.indexOf("function " + name + "("); let d = 0, j = src.indexOf("{", i); for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}" && !--d) break; } return src.slice(i, j + 1); };
function load(ms, ver) {
  const body = [fn("paMyKey"), fn("paSeenRef"), fn("paChMoved"), fn("paChWhy")].join("\n") + "\nreturn { paMyKey, paSeenRef, paChMoved, paChWhy };";
  return new Function("ctx", "playedOf", "CONFIG", "fdate", body)(() => ({ proj: { matches: ms } }), (l) => l.filter((m) => m.result === "V" || m.result === "D"), { VERSION: ver }, (d) => d);
}
const M = [{ date: "2026-01-05", result: "V" }, { date: "2026-10-04", result: "D" }, { date: "2026-12-06", result: "V" }];
test("une mise à jour qui affine le calcul n'annonce pas « Tes chances baissent »", () => {
  const A = load(M, "4.147.1"), ref = { p: 72, v: "4.134.0", mk: A.paMyKey() };
  assert.strictEqual(A.paChMoved(ref, 70), false);
  assert.strictEqual(A.paChWhy(ref, 70), null);
  assert.strictEqual(A.paChWhy({ p: 72 }, 70), null, "ancienne référence sans version : pas une nouvelle");
});
test("même version, aucun match de ton côté : rien à annoncer", () => {
  const A = load(M, "4.147.1"); assert.strictEqual(A.paChWhy({ p: 72, v: "4.147.1", mk: A.paMyKey() }, 70), null);
});
test("tu as joué : on le dit", () => {
  const A0 = load(M, "4.147.1"), ref = { p: 72, v: "4.147.1", mk: A0.paMyKey() };
  const A = load(M.concat([{ date: "2026-12-08", result: "D" }]), "4.147.1");
  assert.match(A.paChWhy(ref, 69), /^Toi, tu as joué depuis/);
});
test("un vieux match sort des 12 mois : on le dit, avec sa date", () => {
  const A0 = load(M, "4.147.1"), ref = { p: 72, v: "4.147.1", mk: A0.paMyKey() };
  const A = load(M.slice(1), "4.147.1");
  assert.match(A.paChWhy(ref, 70), /Ton match du 2026-01-05 est sorti de tes 12 mois/);
});
test("la référence garde l'ancienne version quand le % n'est pas calculé", () => {
  const A = load(M, "4.147.1"); assert.deepStrictEqual(A.paSeenRef(null, { p: 60, v: "x", mk: 1 }), { p: 60, v: "x", mk: 1 });
  assert.strictEqual(A.paSeenRef(65, {}).v, "4.147.1");
});
test("la feuille ne montre « Tes chances » qu'avec une raison", () => {
  assert.match(fn("paRowHtml"), /paChMoved\(b, p\) && \(n\.k === "ch"/);
  assert.match(fn("paNews"), /var why = paChWhy\(b, p\);/);
});
test("Forme : toute l'histoire pour « Tout », et pas deux périodes identiques", () => {
  assert.match(fn("formeData"), /rollAll: rollA/);
  const t = fn("tdSheetHtml");
  assert.match(t, /n0 >= 2 && n0 !== prevN/);
  assert.match(t, /var seg = PERS\.length < 2 \? ""/);
});
test("4.148.1 : partage de poule en « 4 V – 0 D », vert et rouge", () => {
  const f = fn("poolShareV"); assert.match(f, /tt = vd \? \[me\.v \+ " V – " \+ me\.d \+ " D"\]/); assert.match(f, /pSeg: vd \? \[\[me\.v \+ " V", "v"\]/);
  assert.match(fn("shvDrawParcours"), /if \(V\.pSeg\)/);
});
test("4.148.1 : saison face à l'an dernier en points, un seul calcul (E.bilanAt au barème du classement actuel)", () => {
  const f = fn("ssPts"); assert.match(f, /E\.bilanAt\(ms, cur, c\.sex, cur, 0\)/); assert.match(f, /seasonMatches\(y\)/);
  assert.match(src, /DET\.ssPts = function/); assert.match(src, /data-k="ssPts"/);
});
