// 4.219.1 (Yann, 23/12/2026) : des championnats terminés restaient dans « Tes équipes » parce que Ten'Up tarde à les clore.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const fn = n => (app.match(new RegExp("  function " + n + "\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}\\n")) || [""])[0];
const line = n => (app.match(new RegExp("  function " + n + "\\([^)]*\\) \\{.*\\}\\n")) || [""])[0];
const done = (c, others) => new Function("S", "E", "today", "tmDone", line("clubClosed") + fn("clubDone") + "; return clubDone;")(
  { teams: { champs: [c].concat(others || []) } }, { iso: d => d.toISOString().slice(0, 10) }, () => new Date("2026-12-23T12:00:00Z"), r => r.st === "T")(c);
const r = (d, a, b, st) => ({ d, a, b, st: st === undefined ? "T" : st });
const c = (renc, o) => Object.assign({ id: "1", cid: "1", cloture: false, me: { mine: 1 }, renc, cal: [] }, o);

test("toutes les rencontres jouées, rien à venir : terminé même si Ten'Up ne l'a pas clos", () => {
  assert.equal(done(c([r("2026-12-06", 1, 2), r("2026-12-13", 3, 1), r("2026-12-20", 2, 3)])), true);
});
test("une rencontre ou une journée à venir : en cours", () => {
  assert.equal(done(c([r("2026-12-13", 1, 2), r("2027-01-03", 1, 3, "")])), false);
  assert.equal(done(c([r("2026-12-13", 1, 2)], { cal: [{ j: 2, d: "2027-01-10" }] })), false);
  assert.equal(done(c([r("2026-12-23", 1, 2, "")])), false, "rencontre du jour");
});
test("une de tes rencontres pas encore jouée ou sans score : en cours, jusqu'à 45 jours", () => {
  assert.equal(done(c([r("2026-12-13", 1, 2, ""), r("2026-12-06", 3, 1)])), false);
  assert.equal(done(c([r("2026-10-04", 1, 2, "")])), true);
});
test("score d'une autre équipe jamais saisi : en cours 10 jours, puis terminé", () => {
  assert.equal(done(c([r("2026-12-20", 1, 2), r("2026-12-20", 3, 4, "")])), false);
  assert.equal(done(c([r("2026-12-06", 1, 2), r("2026-12-06", 3, 4, "")])), true);
});
test("clos par Ten'Up, pour toutes les équipes du championnat ; sans aucune date, en cours", () => {
  assert.equal(done(c([r("2027-01-03", 1, 2, "")], { cloture: true })), true);
  assert.equal(done(c([r("2027-01-03", 1, 2, "")]), [{ id: "9", cid: "1", cloture: true }]), true);
  assert.equal(done(c([])), false);
});
test("une seule règle : aucun écran ne relit la clôture de Ten'Up directement", () => {
  const rest = app.replace(line("clubClosed"), "").replace(fn("clubDone"), "");
  assert.deepEqual(rest.match(/\w+\.cloture\b/g), null);
});
test("l'accueil et l'Agenda : mêmes lignes, même frise, mêmes dispos", () => {
  const f = fn("friseHtml"), s = (app.match(/  V\.saison = function[\s\S]*?\n  \};\n/) || [""])[0];
  assert.ok(/class="card ob-cl evl agd"/.test(f) && /evDays\(h\.map/.test(f) && /evDays\(ev\)/.test(s));
  assert.ok(/dis: z\.dr \? evDispos\(z\.dr\[0\], z\.dr\[1\]\)/.test(fn("evFromFrise")));
});
