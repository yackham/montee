// La consigne « 1er jeu » du brief d'Ace part bien vers la montre (avalée par un commentaire de 4.147.0 à 4.211.0).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
test("cxPlanWatch envoie la consigne du 1er jeu, avant les autres", () => {
  const i = src.indexOf("function cxPlanWatch("), j = src.indexOf("\n  }\n", i) + 4, S = {};
  const f = new Function("S", "E", "today", "htmlTxt", "lc1", "save", "watchSync", "schedulePlanNotif", "setTimeout", src.slice(i, j) + "; return cxPlanWatch;")(
    S, { iso: () => "2026-12-22" }, () => 0, x => String(x), x => x.charAt(0).toLowerCase() + x.slice(1), () => {}, () => {}, () => {}, () => {});
  const e3 = { brief: true, one: "Joue long", w1: { t: "Sers au corps." }, w2: { t: "Varie" }, pb: { t: "Monte", s: "au filet" }, look: { note: "" } };
  f("k", { t: "Son revers", d: "fragile" }, { t: "Respire", d: "entre les points" }, { e3 });
  assert.deepEqual(S.acePlan.k.p.map(x => x.id), ["a-jeu1", "a-lui", "a-tete", "a-planb"]);
  assert.equal(S.acePlan.k.p[0].t, "Sers au corps");
});
