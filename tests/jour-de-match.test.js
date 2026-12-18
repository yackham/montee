// Montée 4.167.0 : le jour de match sur l'écran verrouillé (Live Activity posée par l'app, sans serveur).
// Vérifie que l'app et les widgets parlent de la même structure, et que l'app pose / retire la carte au bon endroit.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const R = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const APP = R("ios/App/App/AppDelegate.swift"), WID = R("ios/App/MonteeWidgets/MonteeWidgets.swift"), JS = R("web/app.js");
const block = (src) => { const m = /struct MonteeDayAttributes: ActivityAttributes \{([\s\S]*?)\n\}/.exec(src); return m ? m[1].replace(/\s+/g, " ").trim() : null; };

test("MonteeDayAttributes identique dans l'app et dans les widgets", () => {
  assert.ok(block(APP), "absente de AppDelegate.swift");
  assert.strictEqual(block(APP), block(WID));
});
test("le plugin expose daySet / dayEnd, et le widget est dans le groupe", () => {
  assert.match(APP, /CAPPluginMethod\(name: "daySet"/);
  assert.match(APP, /CAPPluginMethod\(name: "dayEnd"/);
  assert.match(WID, /DayMatchWidget\(\)/);
  assert.ok(fs.existsSync(path.join(__dirname, "../ios/App/MonteeWidgets/Assets.xcassets/ace-head.imageset/ace-head@3x.png")));
});
test("« C'est l'heure » à l'heure du match, le score prend la place", () => {
  assert.match(APP, /staleDate: match/);
  assert.match(WID, /ctx\.isStale/);
  assert.match(APP, /DayMatch\.end\(\) \/\/ 4\.167/); // départ du score natif (montre)
  assert.match(JS, /if \(DAY_K !== ""\) \{ DAY_K = ""; try \{ var rd = Tenup\.dayEnd/); // départ du score sur l'iPhone
});
test("l'app pose la carte avec les widgets, à moins de 8 h", () => {
  assert.match(JS, /try \{ daySync\(\); \} catch \(e\) \{\} \/\/ 4\.167/);
  assert.match(JS, /D\.at - Date\.now\(\) > 8 \* 3600e3/);
});

test("4.182.3 : match fini ou supprimé, plus d'activité en direct qui traîne", () => {
  const fs = require("fs"), path = require("path");
  const APP = fs.readFileSync(path.join(__dirname, "../ios/App/App/AppDelegate.swift"), "utf8");
  const J = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
  const L = APP.slice(APP.indexOf("enum LiveMatch {"), APP.indexOf("static func fromWatch"));
  assert.match(L, /if st\.over \{[\s\S]*?a\.end\(content, dismissalPolicy: \.after\([\s\S]*?return\s*\}/); // score final : 15 min puis retirée, jamais reposée
  assert.match(J, /var LIVE_K = null;/); assert.match(J, /var DAY_K = null;/); // app relancée : la carte d'avant est retirée
  assert.match(J, /if \(D && \(\(L && L\.G\) \|\| wlOn\(\)\)\) \{ if \(S\.dayDone !== D\.k\)/); // match joué en direct : le jour de match ne revient plus
  assert.match(J, /if \(D && S\.dayDone === D\.k\) D = null;/);
});
