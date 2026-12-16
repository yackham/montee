// Socle commun (lot 3) : les petits outils d'écran rendent exactement ce que rendaient les anciennes copies.
const test = require("node:test"), assert = require("node:assert");
const O = require("../web/outils.js");
test("heure : « 18 h 30 », « 8 h », jamais « 18:00 »", () => {
  assert.strictEqual(O.heure("18:30"), "18 h 30"); assert.strictEqual(O.heure("08:00"), "8 h"); assert.strictEqual(O.heure("09:05"), "9 h 05");
  assert.strictEqual(O.heure("20:00"), "20 h"); assert.strictEqual(O.heure(""), ""); assert.strictEqual(O.heure(null), "");
});
test("pluriel et échappement", () => {
  assert.strictEqual(O.pluriel(1, "match"), "1 match"); assert.strictEqual(O.pluriel(3, "match"), "3 matchs"); assert.strictEqual(O.pluriel(2, "tournoi", "tournois"), "2 tournois");
  assert.strictEqual(O.esc(`<a href="x">L'As & co</a>`), "&lt;a href=&quot;x&quot;&gt;L&#39;As &amp; co&lt;/a&gt;"); assert.strictEqual(O.esc(null), ""); assert.strictEqual(O.esc(0), "0");
});
test("heureDe : depuis une date", () => {
  assert.strictEqual(O.heureDe(new Date(2026, 11, 16, 18, 0)), "18 h"); assert.strictEqual(O.heureDe(new Date(2026, 11, 16, 8, 5)), "8 h 05");
  assert.strictEqual(O.heureDe(new Date(2026, 11, 16, 0, 30)), "0 h 30");
});
