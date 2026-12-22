// 4.202.0 (Yann, 22/12/2026, « Tout coder ensemble ») : une ligne d'info commune (bvRow) et un seul plan de match (écran, Ace, montre).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8"), css = fs.readFileSync(path.join(__dirname, "../web/styles.css"), "utf8");
const corps = (nom) => { const i = app.indexOf("\n  function " + nom + "("); assert.ok(i > 0, nom + " introuvable"); return app.slice(i, app.indexOf("\n  }\n", i)); };
test("un seul plan : l'écran reprend service, échange et plan B du brief d'Ace", () => {
  const c = corps("tacPlan");
  assert.match(c, /var Br = cxBrief\(/);
  for (const i of [0, 1, 2]) assert.ok(c.includes("part(Br.tiles[" + i + "])"), "tuile " + i + " du brief non reprise");
  assert.ok(!app.includes("function tacPlanCard("), "l'ancienne carte du plan est revenue");
});
test("la ligne : un bouton seulement s'il ouvre quelque chose, le visuel ou le chevron à droite", () => {
  const bvRow = new Function("esc", "svg", corps("bvRow") + "\n  }\nreturn bvRow;")((t) => String(t).replace(/</g, "&lt;"), () => "<svg></svg>");
  const fixe = bvRow({ lab: "Forme", big: "<b>4</b>" }), vue = bvRow({ lab: "Forme", big: "<b>4</b>", at: 'data-a="sheet"', vis: "<i></i>" }), nue = bvRow({ lab: "<x>", big: "", at: 'data-a="sheet"' });
  assert.match(fixe, /^<div class="[^"]*bvl-fix/); assert.ok(!fixe.includes("chev"));
  assert.match(vue, /^<button [^>]*data-a="sheet"/); assert.match(vue, /<span class="bvl-v" aria-hidden="true"><i><\/i><\/span><\/button>$/);
  assert.match(nue, /class="chev"/); assert.ok(nue.includes("&lt;x>"), "libellé non échappé");
});
test("les lignes ont un seul style, posé avant le bloc commun « sans contour »", () => {
  assert.strictEqual(css.split("la ligne d'info commune (bvRow)").length, 2);
  assert.ok(css.indexOf("la ligne d'info commune (bvRow)") < css.indexOf("/* 4.20.1 (Yann, 24/11 puis 26/11"));
});

test("le reste du plan : une icône par sujet, et le gratuit garde la 1re consigne et la tête", () => {
  const li = (n) => { const i = app.indexOf("\n  function " + n + "("); assert.ok(i > 0, n); return app.slice(i, app.indexOf("\n", i + 1)); };
  const i = app.indexOf("  var CX_RI = {"), ri = app.slice(i, app.indexOf("\n  };\n", i) + 6);
  const X = (deep) => new Function("acDeep", "svg", "aceCol", ri + corps("cxRestVis") + "\n}" + li("cxLi") + li("cxFree") + "; return { vis: cxRestVis, li: cxLi, free: cxFree };")(() => deep, (p) => "<svg>" + p + "</svg>", (a, k) => k);
  const d = X(true), it = [d.li("y", "À 9 h", "a", ""), d.li("", "Ton chantier", "b", ""), d.li("", "Dans la tête", "c", "")];
  const L = [["Ton chantier", "La 2e balle sous pression"], ["Ton chantier", "Tes échanges longs"], ["Dans la tête", ""], ["Jeu 2", ""], ["Tu regardes", ""], ["Il ralentit le jeu", ""], ["3 premières balles ratées", ""], ["À 9 h", ""]].map((x) => d.vis(x[0], x[1]));
  assert.strictEqual(new Set(L).size, 8);
  assert.strictEqual(d.free(it).length, 3); assert.deepStrictEqual(X(false).free(it).map((x) => x.t), ["a", "c"]);
});
// 22/12/2026 (Yann, maquettes validées) : carte Sortie allégée, Ma montée, Ton bilan, Points à défendre
test("les conditions de la sortie : une seule lecture, l'accueil ne montre que ce qui manque", () => {
  const mk = (proj, cur) => new Function("E", "I", "lab", "esc", "plural", "effRank", "protWhy", "pistes", "easiest", "pisteLabel", "c", corps("sortieConds") + "\n  }\nreturn sortieConds(c);")(
    { MAX_CALC: 20 }, { check: "ok", cross: "x", warn: "!" }, (i) => "R" + i, String, (n, s) => n + " " + s + "s", () => "R" + cur, () => "après ta montée", () => ({ goal: "keep" }), () => ({ k: 2 }), () => "2 victoires", { cur, proj });
  const etat = (L) => L.map((x) => x.k + (x.ok ? "+" : "-")).join(" ");
  assert.equal(etat(mk({ status: "maintien", next: { winAtLevel: true }, margin: 274 }, 5)), "win+ hold+");
  assert.equal(etat(mk({ status: "maintien", next: { winAtLevel: false }, margin: 10 }, 5)), "win- hold+");
  assert.equal(etat(mk({ status: "maintien", next: { winAtLevel: true }, margin: -3 }, 5)), "win+ hold-");
  assert.equal(etat(mk({ status: "descente", next: { winAtLevel: true }, margin: -90 }, 5)), "keep-");
  assert.equal(etat(mk({ status: "maintien", kept: true, next: { winAtLevel: true }, margin: -9 }, 5)), "win+ hold+");
  assert.equal(etat(mk({ status: "maintien", next: { winAtLevel: false }, margin: 0 }, 0)), "win- hold+");
  assert.equal(mk({ status: "top" }, 20).length, 0);
  assert.match(app, /sortieConds\(c\)\.filter\(function \(x\) \{ return !x\.ok; \}\)/);
  assert.equal(app.split("il en faut une</b>").length, 2, "la condition FFT est écrite à deux endroits");
});
// 22/12/2026 (Yann : « ça fout un peu la pression s'il me reste 1 jour ») : sortie hors d'atteinte = la route vise l'échéance du cap
test("Ma montée : la feuille de route vise la bonne sortie", () => {
  const D = (s) => new Date(s + "T00:00:00"), nx = { norme: 360, total: 259, winAtLevel: false };
  const mk = (proj, ro) => new Function("E", "today", "relOut", "allMatches", "c", corps("routeOf") + "\n  }\nreturn routeOf(c);")(
    { MAX_CALC: 20, project: () => ({ next: { norme: 360, total: 240, winAtLevel: false } }) }, () => D("2027-01-04"), () => ro, () => [], { cur: 5, opts: {}, proj: Object.assign({ release: D("2027-01-05"), next: nx, steps: [], here: { norme: 335, total: 259 } }, proj) });
  const ok = mk({ status: "maintien" }, null); assert.equal(ok.far, false); assert.equal(ok.dJ, 1); assert.equal(+ok.rel, +D("2027-01-05")); assert.equal(ok.miss, 101);
  const far = mk({ status: "maintien" }, { n: 0, cp: { rel: D("2027-04-06") } }); assert.equal(+far.rel, +D("2027-04-06")); assert.equal(far.miss, 120); assert.equal(far.out, 19);
  assert.equal(mk({ status: "maintien" }, { n: 2, cp: null }).rel, null);
  const dn = mk({ status: "descente" }, { n: 0, cp: null }); assert.equal(dn.far, false); assert.equal(dn.miss, 76);
  const up = mk({ status: "montee", projected: 6, steps: [{ calc: 6, norme: 360, total: 380 }] }, null); assert.equal(up.miss, 0); assert.equal(up.win, true); assert.equal(up.to, 6);
});
test("tes chances de monter ont une place : dans Ma montée", () => {
  const i = app.indexOf("V.projection = function"); assert.ok(app.slice(i, i + 4000).includes("sortieEtatHtml(c)")); assert.ok(app.slice(i, i + 4000).includes("routeHtml(c)"));
});

test("« Selon le score » : chaque repère et chaque plan B du brief d'Ace a ses trois gestes", () => {
  const app = require("fs").readFileSync(require("path").join(__dirname, "../web/app.js"), "utf8");
  const bloc = (a, b) => { const i = app.indexOf(a); assert.ok(i >= 0, a); return app.slice(i, app.indexOf(b, i)); };
  const { SCO, SCO_B } = new Function(bloc("  var SCO = {", "  function scoSteps(") + "return { SCO: SCO, SCO_B: SCO_B };")();
  const REP = new Function(bloc("  var REP_CONS = {", "  var REP_THEME_TR") + "return REP_CONS;")();
  Object.keys(REP).concat("c-mental").forEach(k => { assert.ok(SCO[k], "repère sans gestes : " + k); assert.strictEqual(SCO[k][3].length, 3, k); });
  const brief = bloc("  function cxBrief(", "  function cxBriefHtml("), pb = brief.slice(brief.indexOf('p = { lab: "Reste au contact"'), brief.indexOf('T3.push(Object.assign({ k: "Si ça part mal"'));
  const labs = [...new Set([...pb.matchAll(/p = \{ lab: "([^"]+)"/g)].map(m => m[1]))];
  assert.ok(labs.length >= 8, labs.join());
  labs.forEach(l => { assert.ok(SCO_B[l], "plan B sans gestes : " + l); assert.strictEqual(SCO_B[l].length, 3, l); });
});
