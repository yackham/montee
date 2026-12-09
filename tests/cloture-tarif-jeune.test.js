// 4.137 (audit du 9/12/2026, inscriptions comparées aux autres apps) : rappel la veille de la clôture d'un tournoi favori
// où tu n'es pas inscrit (ids 2520-2529, même rang que les inscriptions), et tarif jeune lu sur la fiche publique Ten'Up.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const T = require("../web/tenup.js");
const app = fs.readFileSync(path.join(__dirname, "..", "web", "app.js"), "utf8");
const block = app.match(/  \/\/ ——— NQ début[\s\S]*?  \/\/ ——— NQ fin/)[0];
const ctx = {}; vm.createContext(ctx); vm.runInContext(block + "\nthis.nqPlan = nqPlan;", ctx);

test("tarif jeune gardé à côté du tarif adulte", () => {
  const f = T.epMerge({ eps: [{ id: "7" }] }, [{ eprId: 7, tarifAdulte: 22, tarifJeune: 15 }]);
  assert.equal(f.eps[0].fee, 22); assert.equal(f.eps[0].feeJ, 15);
  const g = T.epMerge({ eps: [{ id: "7" }] }, [{ eprId: 7, tarifAdulte: 22 }]);
  assert.equal(g.eps[0].feeJ, undefined);
});

test("la clôture passe avant un mot d'Ace, comme l'ouverture", () => {
  const n = (id, s) => ({ id, title: "n" + id, body: "b", schedule: { at: new Date(s) } });
  const w = {}; [n(2520, "2026-12-04T19:00:00"), n(2600, "2026-12-04T09:00:00"), n(2601, "2026-12-04T10:00:00"), n(1600, "2026-12-04T11:00:00")].forEach((x) => (w[x.id] = x));
  const o = ctx.nqPlan(w, new Date("2026-12-04T08:00:00"), {});
  assert.ok(o.some((x) => x.id === 2520));
});

test("rappel de clôture : seulement si pas inscrit, ids annulés avec ceux de l'ouverture, fiche et réglage le disent", () => {
  assert.match(app, /O\[k\]\.c > td && !O\[k\]\.i/);
  assert.match(app, /for \(var i = 2500; i < 2530; i\+\+\) cancel\.push/);
  assert.match(app, /id: 2520 \+ i, title: "Clôture demain : "/);
  assert.match(app, /La veille de la clôture, le /);
  assert.match(app, /Ouverture et clôture des inscriptions/);
});

test("clôture par série gardée (relevé public du 9/12)", () => {
  const f = T.epMerge({ eps: [{ id: "7" }] }, [{ eprId: 7, dateClotureInscriptionParSerie: { dateClotureS1: null, dateClotureS2: null, dateClotureS3: "2027-02-01T00:00:00", dateClotureS4: "2027-02-08T00:00:00" } }]);
  assert.deepEqual(f.eps[0].closeS, { 3: "2027-02-01", 4: "2027-02-08" });
  const g = T.epMerge({ eps: [{ id: "7" }] }, [{ eprId: 7, dateClotureInscriptionParSerie: { dateClotureS1: null } }]);
  assert.equal(g.eps[0].closeS, undefined);
  assert.match(app, /function tzClose\(e\)/);
  assert.match(app, /c: tzClose\(ep\) \|\| ""/);
});
