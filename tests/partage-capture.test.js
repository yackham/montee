// 4.200.0 (Yann, 22/12) : partager proprement après une capture d'écran (iPhone) et nouvelle feuille de partage
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const lire = (...p) => fs.readFileSync(path.join(__dirname, "..", ...p), "utf8");
const src = lire("web", "app.js"), swift = lire("ios", "App", "App", "AppDelegate.swift"), plist = lire("ios", "App", "App", "Info.plist");
const fn = (n) => { const i = src.indexOf("function " + n + "("); assert.ok(i > 0, n); return src.slice(i, src.indexOf("\n  function ", i + 10)); };
test("chaque appel natif de la feuille existe côté iPhone", () => {
  for (const m of ["saveImage", "copyImage", "storyOk", "storyImage", "shareImage"]) {
    assert.ok(src.includes("Tenup." + m) || fn("shvSend").includes(m), "appelé : " + m);
    assert.ok(swift.includes('CAPPluginMethod(name: "' + m + '"'), "déclaré : " + m);
    assert.match(swift, new RegExp("@objc func " + m + "\\("));
  }
});
test("la capture est signalée par iOS et écoutée sur iPhone seulement", () => {
  assert.match(swift, /userDidTakeScreenshotNotification/);
  assert.match(swift, /notifyListeners\("screenshot"/);
  assert.match(src, /IOS && [^\n]*addListener\("screenshot", function \(\) \{ shotAsk\(\); \}\)/);
});
test("Ace se tait si on l'a coupé ou s'il n'y a rien à partager", () => {
  const f = fn("shotAsk");
  assert.match(f, /shotOff/); assert.match(f, /shotSubjects\(\)/); assert.match(f, /!L\.length/);
});
test("un seul calcul pour les 3 anneaux, à l'écran comme sur l'image", () => {
  assert.equal(src.split("function ringVals(").length, 2);
  assert.match(fn("courbesRings"), /ringVals\(/); assert.match(fn("ringsShareV"), /ringVals\(/);
});
test("story Instagram : l'identifiant public, jamais une clé d'accès", () => {
  assert.match(plist, /LSApplicationQueriesSchemes[\s\S]*instagram-stories/);
  for (const t of [src, swift, plist]) assert.ok(!/IG_TOKEN|EAA[A-Za-z0-9]{20}/.test(t));
});
