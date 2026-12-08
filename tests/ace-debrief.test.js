// Montée 4.109.0 : « Le débrief d'Ace » (fiche d'un match à la montre). Une seule histoire : ce qui a coûté, la chose à travailler
// et l'objectif viennent du même choix (wpBad), et les jeux coûtés par tes doubles fautes du même calcul (MonteePlay.read → key.cost.df).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
test("une seule raison choisie pour le débrief, Mon bilan et l'objectif", () => {
  assert.match(app, /function wpBad\(W\) \{ return \(W\.why && W\.why\.R\[0\] && W\.why\.R\[0\]\.bad\) \? W\.why\.R\[0\]/);
  assert.match(app, /var bad = wpBad\(W\), good = /);
  assert.match(app, /function wpBilanGoal\(m\) \{[^\n]*var bad = wpBad\(W\);/);
  assert.match(app, /var bad = \(!won && why && why\.R\[0\]\) \|\| rows\.filter/);
});
test("les doubles fautes : un seul calcul des jeux coûtés", () => {
  // 4.114 : dfImpact lit W.P.key (MonteePlay.read) pour les jeux coûtés ET les jeux donnés (voir un-seul-calcul-metriques)
  assert.match(app, /var K = W && W\.P && W\.P\.key/);
  assert.match(app, /cost = K && K\.cost \? K\.cost\.df : 0/);
});
test("Mon bilan ne répète plus le titre dans sa phrase", () => {
  const f = new Function("cap1", "bad", 'var rest = String(bad.ace || "").indexOf(bad.l) === 0 ? String(bad.ace).slice(bad.l.length).replace(/^[\\s,.:]+/, "") : bad.ace; return { t: bad.l + ".", d: rest ? cap1(rest) : "" };');
  const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  assert.deepStrictEqual(f(cap1, { l: "2 doubles fautes sur des points clés", ace: "2 doubles fautes sur des points clés, dans 2 jeux de service perdus." }), { t: "2 doubles fautes sur des points clés.", d: "Dans 2 jeux de service perdus." });
  assert.deepStrictEqual(f(cap1, { l: "Échanges longs", ace: "Dans l'échange, tu es au-dessus." }), { t: "Échanges longs.", d: "Dans l'échange, tu es au-dessus." });
  assert.ok(app.includes('var rest = String(bad.ace || "").indexOf(bad.l) === 0 ? String(bad.ace).slice(bad.l.length).replace(/^[\\s,.:]+/, "") : bad.ace;'));
});
test("le débrief remplace Mon bilan sur la carte point par point, sans rien perdre", () => {
  assert.match(app, /s \+= \(W\.why \? "" : wpBilanHtml\(m\)\) \+ wpMoreRow\(m\);/);
  assert.match(app, /\["d", "kwpc", "\.screen > \.card\.kwpc-c", "Points clés"\]/);
  assert.match(app, /var det = group\("d", "Pour creuser"\)/);
});
