// Montée 4.109 (Yann, 7/12/2026 : « pour une même donnée affichée ou interprétée, toujours le même calcul ») : chaque métrique
// a UNE fonction, lue par tous les écrans, Ace, les widgets, la montre et les notifications. Ce test échoue si un calcul revient
// en double (copie d'un compte de scores, de la forme, du service, de l'effet d'un match, du profil de compétiteur…).
// Matchs d'exemple génériques, aucune donnée réelle.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const E = require("../web/engine.js");
const P = require("../web/play.js");
const F = require("./point-par-point.fixture.json");
const SRC = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const SUM = fs.readFileSync(path.join(__dirname, "../web/summary.js"), "utf8");
const body = (name) => { const i = SRC.indexOf("  function " + name + "("); assert.ok(i > 0, name); const j = SRC.indexOf("\n  function ", i + 5); return SRC.slice(i, j); };
const count = (txt, re) => (txt.match(re) || []).length;

test("les comptes tirés des scores n'existent que dans scoreTally", () => {
  // 1er set, 3 sets, tie-breaks, super tie-breaks, sets serrés : un seul endroit qui les compte
  const re = /\.(f1l|f1w|three|tb|stb|tight|back|hold)\.n\+\+/g;
  assert.strictEqual(count(SRC, re), count(body("scoreTally"), re), "un compte de scores hors de scoreTally");
  for (const f of ["mentalData", "scoutStats", "sitStats", "ffStats", "recData"]) assert.ok(/scoreTally\(/.test(body(f)), f + " lit scoreTally");
  assert.ok(/mentalData\(/.test(body("watchMental")), "la montre lit la carte Mental des Courbes");
});

test("un set serré, un tie-break : une seule définition", () => {
  assert.ok(/isTightSet/.test(body("tightSets")) && /isTightSet/.test(body("anTight")), "tightSets et anTight lisent isTightSet");
  assert.strictEqual(count(SRC, /Math\.abs\(st\[0\] - st\[1\]\) <= 2/g), 0, "plus de « 2 jeux d'écart = serré »");
  const g = new Function("E", ["setsOf", "isSuperTb", "isTb", "isTightSet", "scoreTally"].map(body).join("\n") + "\nreturn scoreTally;")(E);
  const T = g([
    { result: "V", score: "6-4 6-7 10-8" }, // un tie-break perdu, un super tie-break gagné, un match en 3 sets
    { result: "D", score: "7-6 5-7 4-6" },  // un tie-break gagné, un set serré perdu
    { result: "V", score: "6-0 6-2" },
    { result: "V", score: "6-1 6-1", wo: true } // W.O. : jamais compté
  ]);
  assert.deepStrictEqual([T.n, T.v], [3, 2]);
  assert.deepStrictEqual(T.tb, { v: 1, n: 2 }, "tie-break = set 7-6, sans le super tie-break");
  assert.deepStrictEqual(T.stb, { v: 1, n: 1 });
  assert.deepStrictEqual(T.three, { v: 1, n: 2 });
  assert.deepStrictEqual(T.tight, { v: 1, n: 3 }, "6-7, 7-6, 5-7 ; 6-4 n'est pas serré");
  assert.deepStrictEqual(T.f1l, { v: 0, n: 0 }); assert.strictEqual(T.f1w.n, 3);
  assert.strictEqual(T.bagels, 1); assert.strictEqual(T.bag, 2);
});

test("moments serrés : un super tie-break n'est pas compté deux fois", () => {
  assert.ok(/close: TL\.three\.n \+ TL\.tb\.n/.test(body("mentalData")));
  assert.ok(!/three\.n \+ tb\.n \+ stb\.n/.test(SRC));
});

test("la forme, la série et le bilan : formOf, streakNow, winRate", () => {
  assert.strictEqual(count(SRC, /\.slice\(0, FORM_N\)/g), 1, "les FORM_N derniers matchs ne se prennent que dans formOf");
  assert.ok(/formOf\(/.test(body("ffStats")), "fiche Face-à-face : la même forme que l'anneau (plus de 5 au lieu de 6)");
  for (const f of ["formeData", "ringsData", "widgetData"]) assert.ok(/formOf\(|streakNow\(|winRate\(/.test(body(f)), f);
  assert.ok(/formeData\(/.test(body("insights")), "Ace : « En forme » = la fiche Ta forme (plus de 30 jours d'un côté, 6 matchs de l'autre)");
});

test("le service : les mêmes matchs et la même somme pour Courbes, le profil et « Ta 1re balle »", () => {
  for (const f of ["watchServe", "compSkills", "serveTrendHtml", "tpFirst"]) assert.ok(/serveMatches\(/.test(body(f)), f + " lit serveMatches");
  assert.ok(/serveAgg\(/.test(body("compSkills")), "le profil somme comme Courbes");
  assert.strictEqual(count(SRC, /\+= x\.firstIn \|\| 0/g), 1, "une seule somme des chiffres de service (serveAgg)");
  assert.ok(/tpFirst\(/.test(body("diffFactors")), "« Ce qui fait la différence » : la même 1re balle que « Ta 1re balle »");
});

test("le profil de compétiteur : un seul calcul pour l'app et les notifications", () => {
  assert.ok(/E\.skillGroups\(/.test(body("compSkills")) && /E\.skillGroups\(/.test(body("diffFactors")));
  assert.ok(/E\.skillGroups\(/.test(SUM), "summary.js lit E.skillGroups");
  assert.ok(!/md \* md \* \(3 - 2 \* md\)/.test(SRC) && !/md \* md \* \(3 - 2 \* md\)/.test(SUM), "plus de copie de setP");
  assert.ok(!/x\[0\]\[0\] < x\[0\]\[1\]/.test(SUM), "plus de compte de 1er set perdu dans summary.js");
  const ms = [{ result: "V", oppRank: "15/2", score: "4-6 6-3 6-2" }, { result: "D", oppRank: "15/4", score: "6-3 3-6 2-6" }, { result: "V", oppRank: "15/5", score: "6-1 6-2" }];
  const G = E.skillGroups(ms, E.idx("15/3"), (m) => E.expWin(E.idx(m.oppRank), E.idx("15/3")));
  assert.deepStrictEqual([G.perf.n, G.solid.n, G.mental.n, G.mental.v, G.endu.n, G.won1.n], [1, 2, 1, 1, 2, 2]);
});

test("ce qu'un match fait au bilan : matchSwing, partout", () => {
  assert.strictEqual(count(SRC, /E\.project\(all\.filter\(function \(x\) \{ return x !== m && x\.id !== m\.id; \}\)/g), 1, "un seul « bilan sans ce match »");
  for (const f of ["matchNet", "lossCost", "coachData", "analyse"]) assert.ok(/matchNet\(|matchSwing\(/.test(body(f)), f);
});

test("doubles fautes : jeux coûtés et jeux donnés = MonteePlay.read", () => {
  assert.ok(/K\.cost\.df/.test(body("dfImpact")) && /K\.gift\.df/.test(body("dfImpact")), "dfImpact lit le calcul point par point");
  const r = P.read(F.ev, 0, "full", F.evT);
  assert.ok(r.key.cost.df >= 0 && r.key.gift.df >= 0);
  assert.ok(r.key.cost.df <= r.key.df.key, "un jeu coûté a au moins une double faute sur un point clé");
});

test("tes chances contre un classement : la chance commune, aussi dans les pistes", () => {
  assert.ok(/expWin\(/.test(body("winChance")) && !/PRIOR/.test(SRC));
});
// 4.114.1 (ré-audit du 8/12) : une variable locale « T » masquait le module Ten'Up (T.normRank) : fiche joueur en erreur
test("aucune variable locale ne s'appelle T (T = module Ten'Up)", () => {
  const app = require("fs").readFileSync(require("path").join(__dirname, "../web/app.js"), "utf8");
  assert.ok(!/\bvar T = (scoreTally|mentalData)\(/.test(app));
});
