// 4.189.5 : la carte éphémère « Ton année » (22 décembre au 5 janvier) dit les jours qui restent
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const line = src.split("\n").find(l => l.startsWith("  function recLeft("));

test("jours restants jusqu'au 5 janvier, d'une année à l'autre", () => {
  const left = d => new Function("dGap", "plural", "REC_TO", line + ";return recLeft(2026)")(
    iso => Math.round((Date.parse(iso) - Date.parse(d)) / 864e5), (n, a, b) => n + " " + (n > 1 ? b : a), "01-05");
  assert.strictEqual(left("2026-12-22"), "Encore 14 jours");
  assert.strictEqual(left("2026-12-31"), "Encore 5 jours");
  assert.strictEqual(left("2027-01-04"), "Encore 1 jour");
  assert.strictEqual(left("2027-01-05"), "Dernier jour");
});
