// 4.188.0 : le nouvel accueil (Yann, 21 et 22/12/2026) : lundi avec Ace, « Aujourd'hui » sous les anneaux, série, tie-break du dimanche
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const fn = n => { const i = src.indexOf("  function " + n + "("); assert.ok(i > 0, n); return src.slice(i, src.indexOf("\n  }\n", i) + 4); };

test("« Aujourd'hui » passe avant « Ce qui arrive », sauf le jour d'un match", () => {
  assert.ok(src.includes("(jdm ? secA + secT : secT + secA)"));
});

test("un ordre d'accueil choisi par le joueur est gardé", () => {
  const u = k => "<!--U:" + k + "--><p>" + k + "</p><!--/U-->", page = ["today", "arrive", "classement"].map(u).join("");
  const run = uo => new Function("S", "UI", "EDM_SEC", "prefsOf", fn("homeUnits") + ";return homeUnits")({ prefs: { home: { uo } } }, {}, {}, () => ({ hidden: [] }))(page).match(/<p>\w+/g).map(x => x.slice(3));
  assert.deepStrictEqual(run([]), ["today", "arrive", "classement"]);
  assert.deepStrictEqual(run(["arrive", "classement", "today"]), ["arrive", "classement", "today"]);
});

test("tie-break sur l'accueil : le dimanche seulement, et plus une fois terminé", () => {
  const run = (sun, T) => new Function("window", "S", "COUPS", "tbSun", "tbOf", "tbBestTx", "kidMeAv", "CT_ILL", "esc", fn("tbHomeHtml") + ";return tbHomeHtml()")({ COUPS: 1 }, { matches: [1] }, { tbEnd: (a, b) => a >= 7 && a - b > 1 }, () => sun, () => T, () => "", () => "", "", x => x);
  assert.strictEqual(run(false, null), ""); assert.match(run(true, null), />Jouer</); assert.match(run(true, { me: 3, ace: 2, a: [1, 1, 1, 1, 1] }), />Reprendre</); assert.strictEqual(run(true, { me: 7, ace: 3, a: [1] }), "");
});
