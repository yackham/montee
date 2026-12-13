// Rappel « Le matin du match » (4.155.0) : il suit le match décalé (dans Montée ou à la synchro Ten'Up) et disparaît avec lui
const test = require("node:test"), assert = require("node:assert");
const src = require("fs").readFileSync(__dirname + "/../web/app.js", "utf8");
const fn = (name) => { const i = src.indexOf("  function " + name + "("), j = src.indexOf("\n  }\n", i); assert.ok(i > 0, name); return src.slice(i, j + 4); };
function run(aceRem, up, nowIso) {
  const out = { saved: 0, set: null };
  const env = {
    NATIVE: true, LN: {}, S: { notif: true, aceRem },
    E: { parseDate: (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d || "") ? new Date(d + "T00:00:00") : null) },
    today: () => new Date(nowIso.slice(0, 10) + "T00:00:00"),
    nameKey: (n) => String(n || "").toLowerCase().replace(/[^a-z]/g, ""),
    coUpMatches: () => up, coHour: (t) => (t ? +t.split(":")[0] + " h" : ""),
    save: () => out.saved++, nqSet: (ids, list) => { out.set = { ids: ids.map((x) => x.id), list }; },
  };
  const RealDate = Date;
  const body = "var lastAceRemKey = '';" + fn("aceRemMatch") + fn("aceRemSync") + "aceRemSync();";
  const f = new Function(...Object.keys(env), "Date", body);
  class D extends RealDate { constructor(...a) { if (a.length) super(...a); else super(nowIso); } }
  f(...Object.values(env), D);
  return out;
}
test("match décalé au lendemain : rappel déplacé, l'ancien annulé", () => {
  const r = { d: "2026-12-13", time: "09:00", name: "Paul Lambert", rank: "15/2" };
  const o = run([r], [{ d: "2026-12-14", time: "10:30", key: "paullambert", name: "Paul Lambert" }], "2026-12-12T22:00:00");
  assert.deepStrictEqual(o.set.ids, [2100, 2101, 2102, 2103]);
  assert.strictEqual(o.set.list.length, 1);
  assert.strictEqual(o.set.list[0].schedule.at.getDate(), 14);
  assert.strictEqual(o.set.list[0].schedule.at.getHours(), 8);
  assert.strictEqual(r.d, "2026-12-14"); assert.strictEqual(r.time, "10:30"); assert.ok(o.saved);
});
test("heure changée le même jour : rappel 2 h avant la nouvelle heure", () => {
  const r = { d: "2026-12-13", time: "09:00", name: "Paul Lambert" };
  const o = run([r], [{ d: "2026-12-13", time: "14:00", key: "paullambert" }], "2026-12-12T22:00:00");
  assert.strictEqual(o.set.list[0].schedule.at.getHours(), 12);
});
test("match retiré ou joué : plus de rappel (et l'ancien annulé)", () => {
  const o = run([{ d: "2026-12-13", time: "09:00", name: "Paul Lambert" }], [], "2026-12-12T22:00:00");
  assert.deepStrictEqual(o.set.ids, [2100, 2101, 2102, 2103]); assert.strictEqual(o.set.list.length, 0);
});
test("appelé à chaque calcul des rappels de match (rendu, synchro Ten'Up)", () => {
  assert.ok(/try \{ aceRemSync\(\); \} catch \(e\) \{\}/.test(fn("schedulePlanNotif")));
});
