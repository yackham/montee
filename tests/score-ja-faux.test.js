// Montée 4.108.0 (Yann, 7/12 : « comment on gère une mauvaise ressaisie de la FFT ? ») :
// saisi le 6 déc. 4-6 6-2 10-4, le juge-arbitre met sur Ten'Up le 28 nov. 4-6 6-3 10-4 : même adversaire, même tournoi.
// Avant : écarté (plus de 7 jours et score différent) → deux matchs sans question. Maintenant : carte « À vérifier ».
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const fn = (name) => { const m = app.match(new RegExp("\\n  function " + name + "\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}\\n")); assert.ok(m, "introuvable : " + name); return m[0]; };
const one = (name) => { const m = app.match(new RegExp("\\n  function " + name + "\\([^\\n]*\\n")); assert.ok(m, name); return m[0]; };
const src = ["nameTokens", "dayDiff", "isAnon", "scoreKey", "isManual"].map(one).join("") + ["sameName", "reconcile", "vfTwin", "verifyTwins"].map(fn).join("");
const mk = (S) => new Function("S", "E", "today", "uid", "nameKey", "save", src + "; return { reconcile, verifyTwins };")(
  S, { parseDate: (d) => new Date(d + "T12:00:00"), iso: (d) => d.toISOString().slice(0, 10) }, () => new Date("2026-12-07T12:00:00"),
  (() => { let i = 0; return () => "u" + ++i; })(), (n) => String(n || "").toLowerCase(), () => {});
const base = { opp: "Julien Moreau", oppRank: "30", result: "V", kind: "tournoi", comp: "Open d'hiver du TC Exemple" };
const row = () => Object.assign({}, base, { date: "2026-11-28", score: "4-6 6-3 10-4", comp: "OPEN HIVER TC EXEMPLE", ok: true });

test("date et score saisis autrement par le JA : on demande au joueur", () => {
  const S = { matches: [Object.assign({ id: "m1", date: "2026-12-06", score: "4-6 6-2 10-4", source: "manual" }, base)] };
  const rows = [row()];
  mk(S).reconcile(rows);
  assert.equal(S.verify.length, 1);
  assert.equal(S.verify[0].id, "m1");
  assert.equal(S.matches[0].score, "4-6 6-2 10-4", "jamais de fusion automatique");
});

test("un amical contre le même joueur ou un autre tournoi reste un autre match", () => {
  for (const x of [{ kind: "amical" }, { comp: "Tournoi de la Galette" }]) {
    const S = { matches: [Object.assign({ id: "m1", date: "2026-12-06", score: "6-0 6-1", source: "manual" }, base, x)] };
    mk(S).reconcile([row()]);
    assert.ok(!(S.verify || []).length, JSON.stringify(x));
  }
});

test("même score au-delà de 7 jours : réuni tout seul, comme avant", () => {
  const S = { matches: [Object.assign({ id: "m1", date: "2026-12-06", score: "4-6 6-3 10-4", source: "manual" }, base)] };
  mk(S).reconcile([row()]);
  assert.equal(S.matches[0].source, "tenup");
  assert.equal(S.matches[0].date, "2026-11-28");
});

test("le score choisi (ta saisie) survit aux synchros", () => {
  const S = { matches: [Object.assign({ id: "t1", source: "tenup", date: "2026-11-28", score: "4-6 6-2 10-4", scoreMine: "4-6 6-2 10-4" }, base, { comp: "OPEN HIVER TC EXEMPLE" })] };
  mk(S).reconcile([row()]);
  assert.equal(S.matches[0].score, "4-6 6-2 10-4");
  assert.equal(S.matches[0].scoreTenup, "4-6 6-3 10-4");
});

test("paire déjà en double : reprise dans « À vérifier », une seule fois", () => {
  const S = { matches: [Object.assign({ id: "m1", date: "2026-12-06", score: "4-6 6-2 10-4", source: "manual" }, base), Object.assign({ id: "t1", source: "tenup", date: "2026-11-28", score: "4-6 6-3 10-4" }, base)] };
  const f = mk(S);
  assert.equal(f.verifyTwins(), 1);
  assert.deepEqual(S.verify, [{ id: "m1", tid: "t1" }]);
  assert.equal(f.verifyTwins(), 0);
  S.verify = []; S.keepManual = { m1: true };
  assert.equal(f.verifyTwins(), 0, "« Non, deux matchs » est retenu");
});

test("même nom mais autre classement : un autre joueur, pas de question", () => {
  const S = { matches: [Object.assign({ id: "m0", date: "2026-12-04", score: "6-3 4-6 10-7", source: "manual" }, base, { opp: "J. Moreau", oppRank: "15/1", comp: "" }), Object.assign({ id: "m1", date: "2026-12-06", score: "4-6 6-2 10-4", source: "manual" }, base), Object.assign({ id: "t1", source: "tenup", date: "2026-11-28", score: "4-6 6-3 10-4" }, base)] };
  mk(S).verifyTwins();
  assert.deepEqual(S.verify, [{ id: "m1", tid: "t1" }]);
});
