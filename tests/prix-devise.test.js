// 4.219.8 (24/12/2026, refus de Google sur Vitre : « ₱965.00 par an, soit 80,42 € par mois ») : un prix d'abonnement vient du store, dans sa devise, ou ne s'affiche pas.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const fn = (n) => { const i = src.indexOf("  function " + n + "("); assert.ok(i >= 0, n); return src.slice(i, src.indexOf("\n", src.indexOf("}", i)) + 1); };
const block = (n) => { const i = src.indexOf("  function " + n + "("); let d = 0; for (let k = src.indexOf("{", i); k < src.length; k++) { if (src[k] === "{") d++; else if (src[k] === "}" && !--d) return src.slice(i, k + 1); } };
const perMonth = new Function(block("supPerMonth") + ";return supPerMonth")();

test("le prix au mois : en euros, écrit comme le store ; jamais dans une autre devise", () => {
  assert.strictEqual(perMonth("14,99 €"), "1,25 €"); assert.strictEqual(perMonth("14,99\u00a0€"), "1,25\u00a0€"); assert.strictEqual(perMonth("€14.99"), "€1.25");
  ["₱965.00", "₱1,965.00", "CHF 15.00", "$14.99", "14,99 $ CA", "٩٦٥٫٠٠ د.إ", "TND 49.999", "", null].forEach((x) => assert.strictEqual(perMonth(x), "", String(x)));
});
test("dans l'app, pas de tarif en euros tant que le store n'a pas répondu", () => {
  const f = (STORE, UI) => new Function("STORE", "UI", fn("supPrice") + ";return supPrice({ id: 'a', price: '14,99 €' })")(STORE, UI);
  assert.strictEqual(f(true, {}), ""); assert.strictEqual(f(true, { supPrices: {} }), ""); assert.strictEqual(f(true, { supPrices: { a: "₱965.00" } }), "₱965.00"); assert.strictEqual(f(false, {}), "14,99 €");
});
test("aucun montant d'abonnement en euros écrit en dur sur les écrans", () => {
  assert.strictEqual((src.match(/14,99 €/g) || []).length - (src.match(/« 14,99 € »/g) || []).length, 1, "seulement CONFIG.PRODUCTS (aperçu web)");
  assert.ok(!/· 0 € si/.test(src));
});
