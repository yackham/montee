// Montée 4.216 (22/12/2026, Yann : « repasser sur tous les flux avec différents profils de joueurs ») : un écran ne contredit plus l'autre.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const E = require("../web/engine.js");
const SRC = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const body = (name) => { const i = SRC.indexOf("  function " + name + "("); assert.ok(i > 0, name); const j = SRC.indexOf("\n  function ", i + 5); return SRC.slice(i, j); };
const line = (name) => { const i = SRC.indexOf("  function " + name + "("); assert.ok(i > 0, name); return SRC.slice(i, SRC.indexOf("\n", i)); };

test("joueur menacé de descente : ses matchs sont comptés dans le bilan qui le garde à son classement", () => {
  const f = new Function("lab", body("stakeOf") + "\n" + line("stakeB") + "\n" + line("stakeDiff") + "\nreturn { stakeB: stakeB, stakeDiff: stakeDiff };")((i) => E.label(i));
  const here = { total: 60, norme: 100 }, next = { total: 40, norme: 150, label: "30/1" };
  const bas = { cur: 5, proj: { status: "descente", here, next } }, ok = { cur: 5, proj: { status: "maintien", here, next } };
  assert.strictEqual(f.stakeB(bas), here); assert.strictEqual(f.stakeB(ok), next);
  const wi = { here: { total: 90 }, next: { total: 50 } };
  assert.strictEqual(f.stakeDiff({ here, next }, wi, bas), 30); assert.strictEqual(f.stakeDiff({ here, next }, wi, ok), 10);
  assert.ok(!/countedMap\((c\.proj|p|withM)\.next\)/.test(SRC), "plus de points lus dans le bilan du dessus sans passer par l'enjeu");
});
test("fins serrées : un seul verdict, et un bilan de 50 % n'est ni une force ni une faiblesse", () => {
  const finsV = new Function(line("finsV") + "\nreturn finsV;")();
  assert.deepStrictEqual([[5, 10], [6, 10], [4, 10], [7, 13], [0, 0]].map((x) => finsV(x[0], x[1])), [0, 1, -1, 0, 0]);
  assert.ok(!/closeV \* 2/.test(SRC));
  assert.ok(!/lab: "Les fins de set"/.test(SRC), "les tie-breaks portent leur nom");
});
test("chances : jamais de % provisoire pendant la première lecture des niveaux", () => {
  assert.match(line("trRoundP"), /if \(trRoundW\(r\)\) return null;/);
  assert.match(line("trRoundW"), /owWait\(\)/);
});
test("la phrase d'une piste s'écrit avec une seule liaison « et »", () => {
  const f = new Function("lab", body("pisteLabel") + "\nreturn pisteLabel;")((i) => E.label(i));
  const L = (r) => E.idx(r);
  assert.strictEqual(f({ levels: [L("15/3"), L("15/4"), L("15/4"), L("30/2")] }), "1 victoire contre un 15/3, 2 contre des 15/4 et 1 contre un 30/2");
  assert.strictEqual(f({ levels: [L("15/3"), L("15/4")] }), "1 victoire contre un 15/3 et 1 contre un 15/4");
  assert.strictEqual(f({ levels: [L("15/3")] }), "1 victoire contre un 15/3");
});
test("Ma montée compte les victoires réelles, et Courbes finit sur la même sortie", () => {
  assert.ok(!/plural\(hb\.n, "victoire comptée"/.test(SRC));
  assert.match(body("bilanHist"), /E\.windowMatches\(allMatches\(\), c\.proj\.release, today\(\)\)/);
});
test("une joueuse lit « classée », et « il manque » reste « il manque »", () => {
  const her = new Function(body("herVoice") + "\nreturn herVoice;")();
  assert.strictEqual(her('<b title="un joueur">Tu es classé 15/4, un joueur solide.</b>'), '<b title="un joueur">Tu es classée 15/4, une joueuse solide.</b>');
  assert.strictEqual(her("<b>Un joueur complet, mieux classé que toi. Bats 2 joueurs.</b>"), "<b>Une joueuse complète, mieux classée que toi. Bats 2 joueuses.</b>");
  assert.strictEqual(her("<b>Un bon serveur</b>"), "<b>Une bonne serveuse</b>");
  const fem = new Function(body("feminize").split("\n  V.")[0] + "\nreturn feminize;")();
  assert.strictEqual(fem("<b>Il te manque 20 pts. Il part favori, s'il y a tie-break.</b>").replace("favori", "f"), "<b>Il te manque 20 pts. Elle part f, s'il y a tie-break.</b>");
});
