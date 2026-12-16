// 4.172 : corrections de l'audit du 16/12/2026 (C1 à C11, validées par Yann)
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const APP = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const ENG = fs.readFileSync(path.join(__dirname, "../web/engine.js"), "utf8");
const E = require("../web/engine.js");
const fnSrc = (name) => { const i = APP.indexOf("function " + name + "("); let d = 0, j = APP.indexOf("{", i); for (let k = j; k < APP.length; k++) { if (APP[k] === "{") d++; else if (APP[k] === "}" && !--d) return APP.slice(i, k + 1); } };

test("C1 : la mémoire du moteur ne change aucun résultat, même après modification d'un match", () => {
  const ms = []; for (let i = 0; i < 60; i++) { const dd = new Date(2026, 0, 3 + i * 6); ms.push({ id: "m" + i, date: E.iso(dd), result: i % 3 ? "V" : "D", oppRank: ["15/4", "15/3", "15/2", "15/1", "30/1"][i % 5], kind: "tournoi" }); }
  const opts = { today: new Date(2026, 11, 16) };
  const a = E.project(ms, E.idx("15/2"), "H", opts), s1 = E.simulateWin(ms, E.idx("15/2"), "H", E.idx("15/1"), opts);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(s1.before)), JSON.parse(JSON.stringify(a)));
  ms[50].result = ms[50].result === "V" ? "D" : "V"; ms[51].oppRank = "15"; ms[52].date = "2025-01-01"; // modifiés sur place
  const b = E.project(ms, E.idx("15/2"), "H", opts), s2 = E.simulateWin(ms, E.idx("15/2"), "H", E.idx("15/1"), opts);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(s2.before)), JSON.parse(JSON.stringify(b)));
  assert.notDeepStrictEqual(JSON.parse(JSON.stringify(a.here)), JSON.parse(JSON.stringify(b.here)));
  const w = E.windowMatches(ms, new Date(2027, 0, 5), new Date(2026, 11, 16));
  assert.ok(w.indexOf(ms[52]) < 0, "un match sorti des 12 mois après modification n'est plus compté");
});

test("C2 : copie chaque jour, 7 copies quotidiennes puis une par semaine sur 4 semaines", () => {
  assert.match(APP, /var BK_DAYS = 7, BK_WEEKS = 4;/);
  const BK_RE = /^montee-auto-(\d{4}-\d\d-\d\d)\.json$/;
  const bkKeep = vm.runInNewContext("(" + fnSrc("bkKeep").replace(/^function bkKeep/, "function") + ")", { BK_DAYS: 7, BK_WEEKS: 4, BK_RE, E });
  const L = []; for (let i = 0; i < 60; i++) L.push("montee-auto-" + E.iso(new Date(2026, 11, 16 - i)) + ".json");
  const K = bkKeep(L);
  assert.strictEqual(K.length, 11);
  assert.deepStrictEqual(K.slice(0, 7), L.slice(0, 7));
  assert.ok(K.slice(7).every((n) => L.indexOf(n) >= 7));
  assert.ok(new Set(K.slice(7).map((n) => Math.floor((E.parseDate(n.match(BK_RE)[1]).getTime() / 864e5 + 3) / 7))).size === 4);
  assert.match(APP, /if \(!force && S\.bkAutoAt === td\) return/);
  assert.match(APP, /<b>Copie automatique chaque jour<\/b>/);
});

test("C8 : styles.css allégé sans changer une règle (accolades, guillemets, taille)", () => {
  const fs = require("fs"), path = require("path");
  const { minCss } = require("../scripts/min-css.js");
  const css = fs.readFileSync(path.join(__dirname, "../web/styles.css"), "utf8"), out = minCss(css);
  const nc = css.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.equal(out.split("{").length, nc.split("{").length);
  assert.equal(out.split("}").length, nc.split("}").length);
  assert.ok(out.length < css.length * 0.9);
  assert.equal(minCss('a  {  content: "x  /* y */  z" ; }\n/* c */ b:is( .x ,  .y ) > i { color : red }'), 'a{content: "x  /* y */  z";}b:is( .x , .y ) > i{color : red}');
});
