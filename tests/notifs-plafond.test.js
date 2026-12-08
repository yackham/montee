// 4.99.1 (Yann, 4/12/2026, revue « simplifier avant le build ») : 3 notifications programmées par jour au plus,
// les plus importantes d'abord, et celles de la même minute regroupées en une seule. Toutes passent par nqSet.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const app = fs.readFileSync(path.join(__dirname, "..", "web", "app.js"), "utf8");
const block = app.match(/  \/\/ ——— NQ début[\s\S]*?  \/\/ ——— NQ fin/)[0];
const ctx = {}; vm.createContext(ctx); vm.runInContext(block + "\nthis.nqPlan = nqPlan;", ctx);
const at = (s) => new Date(s);
const n = (id, s, title) => ({ id, title: title || "n" + id, body: "b" + id, schedule: { at: at(s) } });
const plan = (list, now, sent) => { const w = {}; list.forEach((x) => (w[x.id] = x)); return ctx.nqPlan(w, at(now || "2026-12-04T08:00:00"), sent); };

test("vendredi 19 h : équipe + veille du tournoi + inscriptions = une seule notification qui dit les trois", () => {
  const o = plan([n(2500, "2026-12-04T19:00:00", "Inscriptions demain : Open"), n(1800, "2026-12-04T19:00:00", "Demain : TC Exemple 2 contre US Plaine 1"), n(2410, "2026-12-04T19:00:00", "Demain 18 h contre M. Caron")]);
  assert.equal(o.length, 1);
  assert.equal(o[0].id, 1800); // un match d'abord (même rang : le plus petit id)
  assert.match(o[0].body, /Et aussi : Demain 18 h contre M\. Caron · Inscriptions demain : Open\.$/);
});

test("au plus 3 par jour, les plus importantes gardées", () => {
  const o = plan([n(1600, "2026-12-04T09:00:00"), n(1400, "2026-12-04T08:30:00"), n(1001, "2026-12-04T10:00:00"), n(1900, "2026-12-04T18:30:00"), n(2410, "2026-12-04T19:00:00")]);
  assert.deepEqual(o.map((x) => x.id), [1001, 1900, 2410]);
});

test("ce qui est déjà parti aujourd'hui compte", () => {
  const o = plan([n(1900, "2026-12-04T18:30:00"), n(2410, "2026-12-04T19:00:00")], "2026-12-04T12:00:00", { "2026-12-4": 2 });
  assert.deepEqual(o.map((x) => x.id), [2410]);
});

test("un autre jour repart de zéro, le passé est ignoré", () => {
  const o = plan([n(2420, "2026-12-03T09:00:00"), n(1600, "2026-12-05T09:00:00"), n(1600 + 1, "2026-12-05T10:00:00"), n(1400, "2026-12-07T08:30:00")]);
  assert.deepEqual(o.map((x) => x.id), [1600, 1601, 1400]);
});

test("toutes les notifications programmées passent par la file (aucun LN.cancel/LN.schedule direct pour leurs ids)", () => {
  for (const id of [1001, 1100, 1110, 1200, 1400, 1600, 1800, 1900, 2100, 2300, 2400, 2410, 2420, 2430, 2500, 2600, 2603]) {
    const direct = new RegExp("LN\\.(cancel|schedule)\\(\\{ notifications: \\[\\{ id: " + id + " \\}");
    assert.ok(!direct.test(app), "id " + id + " programmé hors de la file");
  }
  assert.ok((app.match(/nqSet\(/g) || []).length >= 16);
});
