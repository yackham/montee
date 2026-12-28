// 4.219.12 (Yann, 28/12/2026, maquette validée) : le joueur met son prix du recordage ; 22 € reste le prix de départ.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const fn = n => (app.match(new RegExp("  function " + n + "\\([^\\n]*\\) \\{(?:[^\\n]*\\}\\n|[\\s\\S]*?\\n  \\}\\n)")) || [""])[0];
const act = n => (app.match(new RegExp("    " + n + ": (function \\(el\\) \\{[\\s\\S]*?\\n    \\}),")) || [])[1];
const mk = S => new Function("S", `var UI = {}, OB_RS_EUR = 22, save = () => {}, render = () => {}, stringType = r => r.stringType;
  ${["rsEur", "rsMine", "rsPay", "rsPxRow", "rsNote"].map(fn).join("\n")}
  var rsPx = ${act("rsPx")}, tap = (k, v) => rsPx({ dataset: { k: k, v: v } });
  return { UI, rsEur, rsMine, rsPay, rsPxRow, rsNote, tap };`)(S);
test("sans réglage : 22 €, annoncé comme un prix moyen", () => {
  const X = mk({ prefs: {} });
  assert.equal(X.rsPay({ seg: { px: null } }), 22);
  assert.match(X.rsPxRow("eu"), /Prix moyen.*Mets le tien.*22&nbsp;€/);
});
test("son prix vaut pour tous les recordages, sauf celui noté à un autre prix", () => {
  const S = { prefs: {} }, X = mk(S);
  for (let i = 0; i < 6; i++) X.tap("eu", "1");
  assert.equal(S.prefs.rsEur, 28);
  assert.equal(X.rsPay({ seg: { px: null } }), 28); assert.equal(X.rsPay({ seg: { px: 30 } }), 30);
  assert.match(X.rsPxRow("eu"), /Ton prix.*Cordage et pose/);
});
test("Recordée part du prix du joueur sans le changer ; le prix reste entre 0 et 99 €", () => {
  const S = { prefs: { rsEur: 98 } }, X = mk(S); X.UI.rsFlow = {};
  X.tap("rf", "1"); X.tap("rf", "1"); assert.equal(X.UI.rsFlow.px, 99); assert.equal(S.prefs.rsEur, 98);
  S.prefs.rsEur = 0; X.tap("eu", "-1"); assert.equal(X.rsEur(), 0); assert.ok(X.rsMine());
});
test("corriger le cordage garde le prix noté", () => {
  const r = { string: "Nylon", restrings: ["2026-12-28"], rsInfo: { "2026-12-28": { string: "Poly", px: 30 } } };
  mk({ prefs: {} }).rsNote(r, true);
  assert.equal(r.rsInfo["2026-12-28"].string, "Nylon"); assert.equal(r.rsInfo["2026-12-28"].px, 30);
});
