// 4.195.0 (Yann, 22/12/2026) : « l'ampoule est mal fichue ». Quand Ace réfléchit, il met ses lunettes : un seul dessin, dans balle.js.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const lis = (f) => fs.readFileSync(path.join(__dirname, "../web", f), "utf8");

test("Ace réfléchit, puis met ses lunettes ; plus d'ampoule nulle part", () => {
  const w = {}; new Function("window", lis("balle.js"))(w);
  assert.ok(!w.Balle.M.reflexion(0.3).lun, "pas encore de lunettes pendant qu'il réfléchit");
  assert.strictEqual(w.Balle.M.reflexion(1).lun, 1);
  ["balle.js", "app.js", "styles.css"].forEach((f) => assert.ok(!/\bbulb\b/.test(lis(f)), f + " parle encore de l'ampoule"));
});

test("les lunettes ne sont dessinées qu'une fois", () => {
  assert.strictEqual(lis("balle.js").split('class="ac-lun"').length - 1, 1);
  assert.ok(!/cxb-gl/.test(lis("app.js") + lis("styles.css")), "l'ancien dessin du brief est revenu");
});
