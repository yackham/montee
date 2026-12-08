// Montée 4.110 : le carnet tactique qui revient (À revoir), le tie-break du dimanche et les 30 nouvelles situations (coups.js, pur)
const test = require("node:test"), assert = require("node:assert");
global.window = global; require("../web/coups.js"); const C = global.COUPS;
test("chaque situation est complète", () => {
  assert.ok(C.LIST.length >= 104);
  const ids = new Set(); for (const s of C.LIST) { assert.ok(!ids.has(s.id), s.id); ids.add(s.id);
    assert.strictEqual(s.ch.length, 3, s.id); assert.ok(s.ok >= 0 && s.ok < 3, s.id); assert.ok(s.rule && s.q && s.why, s.id); assert.ok(C.TH.some((t) => t[0] === s.th), s.id); }
  for (const t of ["ch:2e", "ch:srvkey", "ch:serie", "ch:long", "ch:ret", "ch:fin"]) assert.ok(C.LIST.filter((s) => s.tg.includes(t)).length >= 3, t);
});
test("À revoir : 2 jours après un raté, 7 jours après une bonne réponse, fini après 2 bonnes", () => {
  const R = C.review([{ d: "2026-12-01", id: "r2", ok: false }, { d: "2026-12-03", id: "r2", ok: true }, { d: "2026-12-04", id: "s1", ok: false },
    { d: "2026-12-05", id: "f1", ok: false }, { d: "2026-12-06", id: "f1", ok: true }, { d: "2026-12-07", id: "f1", ok: true }, { d: "2026-12-07", id: "p1", ok: true }], "2026-12-07");
  assert.deepStrictEqual(R.map((x) => [x.id, x.due]), [["s1", "2026-12-06"], ["r2", "2026-12-10"]]);
});
test("tie-break : 16 coups, ton chantier d'abord, jamais deux fois de suite le même thème, pas de double", () => {
  const ids = C.tb("2026-12-13", [], ["ch:2e"]);
  assert.strictEqual(ids.length, 16); assert.strictEqual(new Set(ids).size, 16);
  assert.ok(C.BY[ids[0]].tg.includes("ch:2e") && C.BY[ids[1]].tg.includes("ch:2e"));
  for (let i = 2; i < ids.length; i++) assert.notStrictEqual(C.BY[ids[i]].th, C.BY[ids[i - 1]].th, ids.join());
  assert.ok(ids.every((i) => C.BY[i].th !== "dbl"));
  assert.deepStrictEqual(C.tb("2026-12-13", [], ["ch:2e"]), ids); // le même toute la journée
});
test("tie-break : 7 points et 2 d'écart", () => {
  assert.ok(C.tbEnd(7, 4, 11)); assert.ok(!C.tbEnd(7, 6, 13)); assert.ok(C.tbEnd(8, 6, 14)); assert.ok(C.tbEnd(4, 7, 11)); assert.ok(!C.tbEnd(6, 6, 12)); assert.ok(C.tbEnd(9, 7, 16));
});
