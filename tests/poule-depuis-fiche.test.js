// 4.219.2 (Yann, 23/12/2026) : programmer un match de poule depuis la fiche du joueur programme le match de la poule, sans doublon.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const fn = n => (app.match(new RegExp("  function " + n + "\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}\\n")) || [""])[0];
const mk = (tours, plans) => new Function("tours", "S", `var toursAll = () => tours, tourOver = t => !!t.over, dGap = d => (new Date(d) - new Date("2026-12-23")) / 864e5; ${fn("poolMatchOf")} ${fn("poolAdopt")}; return { of: poolMatchOf, adopt: poolAdopt };`)(tours, { plans });
const P = (id, x, o) => Object.assign({ id, to: "2027-02-28", pool: [Object.assign({ tid: "12", name: "Léo Petit" }, x)] }, o);
test("le match de poule est retrouvé, jamais un match joué, une poule finie ou un choix à deviner", () => {
  assert.equal(mk([P("a")], []).of("12").t.id, "a"); assert.equal(mk([P("a")], []).of("99"), null);
  assert.equal(mk([P("a", { res: "V" })], []).of("12"), null); assert.equal(mk([P("a", {}, { over: 1 })], []).of("12"), null);
  assert.equal(mk([P("a"), P("b")], []).of("12"), null, "dans deux poules : on ne devine pas");
});
test("un match déjà programmé depuis la fiche rejoint la poule, une seule fois", () => {
  const T = [P("a")], L = [{ id: "12", day: "2027-01-05", hom: true }], M = mk(T, L);
  assert.equal(M.adopt(), true); assert.equal(T[0].pool[0].day, "2027-01-05"); assert.equal(L[0].tour, "a"); assert.equal(L.length, 1); assert.equal(M.adopt(), false);
});
test("un match libre, « Un autre match », un match passé ou après la poule n'y touchent pas ; une date de poule n'est jamais remplacée", () => {
  [{ hom: false }, { sep: 1 }, { day: "2026-12-20" }, { day: "2027-03-20" }].forEach(o => { const T = [P("a")]; assert.equal(mk(T, [Object.assign({ id: "12", day: "2027-01-05", hom: true }, o)]).adopt(), false); assert.ok(!T[0].pool[0].day); });
  const T = [P("a", { day: "2027-01-10" })]; assert.equal(mk(T, [{ id: "12", day: "2027-01-05", hom: true }]).adopt(), false); assert.equal(T[0].pool[0].day, "2027-01-10");
});
