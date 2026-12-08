// Montée 4.123.0 (audit du 8/12/2026, validé par Yann) : B3 une seule chance contre un classement, G5 la pause tient sa promesse,
// G6 Ace comprend plus de questions libres. Garde-fous sur la source.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const SRC = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const body = (name) => { const i = SRC.indexOf("  function " + name + "("); assert.ok(i > 0, name); const j = SRC.indexOf("\n  function ", i + 5); return SRC.slice(i, j); };
test("B3 : les pistes et Ace prennent la chance de la carte du match (oppChance)", () => {
  assert.match(body("winChance"), /oppChance\(lab\(L\)\)/);
});
test("G5 : en pause, plus de rappels de match ni de consigne de jeu", () => {
  assert.doesNotMatch(body("np"), /"avant"[^;]*pauseOn\(\)/); // les rappels d'un match programmé continuent en pause (Yann, 8/12)
  assert.match(body("ahAll"), /pauseOn\(\)\) return \[pauseWord\(\)\]/);
});
test("G6 : une trentaine d'intentions libres, testées avant les sujets", () => {
  const i = SRC.indexOf("var ASK_FREE = ["), j = SRC.indexOf("function askAns(", i);
  assert.ok(i > 0 && j > i);
  assert.ok((SRC.slice(i, j).match(/\n    ,?\[\/ /g) || []).length >= 30);
  assert.ok(body("askAns").indexOf("ASK_FREE") < body("askAns").indexOf("ASK_TOPICS"));
});
test("app.js se lit sans erreur de syntaxe (une apostrophe dans une chaîne a déjà tout bloqué)", () => {
  assert.doesNotThrow(() => new Function(SRC));
});
