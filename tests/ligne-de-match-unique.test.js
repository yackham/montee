// Montée 4.116 (Yann, 8/12/2026 : « fais A partout ») : un match s'affiche partout avec LA ligne de match d'Activité
// (mItemHtml : pastille V/D, nom, balle + classement, date, tableau de score). Ce test échoue si une ligne de match
// faite main revient (pastille .vd + lien vers un match écrits ailleurs que dans mItemHtml).
// Exceptions voulues : « Ton chemin » d'un tournoi (frise tg-r), la carte « Toujours pas sur Ten'Up » (vf-line, surligne
// les écarts entre deux saisies), les étiquettes du Face-à-face et les matchs d'un coéquipier (rencontres d'équipe).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const SRC = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const body = (name) => { const i = SRC.indexOf("  function " + name + "("); assert.ok(i > 0, name); const j = SRC.indexOf("\n  function ", i + 5); return SRC.slice(i, j); };

test("la liste des feuilles passe par la ligne de match commune", () => {
  assert.ok(/mItemHtml\(/.test(body("mrowHtml")), "mrowHtml appelle mItemHtml");
  assert.ok(!/class="vd/.test(body("mrowHtml")), "mrowHtml n'écrit plus sa propre ligne");
});

test("aucune ligne de match faite main", () => {
  // un lien vers un match suivi, dans la même chaîne, d'une pastille V/D : c'est une ligne de match recopiée
  const re = /<a class="[^"]*" href="#\/(?:match|double)\/' \+ (?:esc\()?m\.id\)? \+ '"[^\n]{0,80}class="vd /g;
  const hits = SRC.match(re) || [];
  assert.deepStrictEqual(hits, [], "ligne de match recopiée : utiliser mItemHtml(m, options)");
  for (const k of ['class="num-r" href="#/match/', 'class="te2-r"', 'class="an-hrow"', 'class="ob-r" href="#/double/']) assert.ok(!SRC.includes(k), k + " remplacé par mItemHtml");
});

// 4.116 (Yann, 8/12) : D3 balle devant le classement, D4 « M. Caron » partout, D5 mini-balle des chances dans les lignes
test("classement, nom et chances : une seule représentation", () => {
  assert.ok(!/toUpperCase/.test(body("trNm")), "trNm ne met plus les noms en capitales");
  assert.ok(/rkTag\(/.test(body("evTitle")), "Ce qui arrive : balle devant le classement");
  for (const f of ["planHomeHtml", "chancesHtml"]) assert.ok(/chBall\(/.test(body(f)) && !/% de chances/.test(body(f)), f + " : mini-balle des chances");
  assert.ok(!/muted[^>]*>· ' \+ esc\([^)]*[Rr]ank/.test(SRC), "plus de classement en gris : rkTag()");
});
