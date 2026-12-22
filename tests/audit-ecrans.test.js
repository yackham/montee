// 4.208.0 (Yann, 22/12/2026) : les quatre écrans oubliés de la refonte passent en lignes (séance, adversaire, débrief, Cette semaine).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const fn = n => (app.match(new RegExp("  function " + n + "\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}\\n")) || [""])[0];
const view = n => (app.match(new RegExp("  V\\." + n + " = function \\([^)]*\\) \\{[\\s\\S]*?\\n  \\};\\n")) || [""])[0];
test("séance : une ligne par exercice, la fiche complète s'ouvre au toucher", () => {
  assert.ok(/sjRowsHtml\(P, c\)/.test(view("seance")) && !/sjCardHtml/.test(view("seance")));
  assert.ok(/data-k="sjEx"/.test(fn("sjRowsHtml")) && /sjCardHtml\(b, i, P\)/.test(fn("sjExDet")));
  assert.ok(/data-k="sjDef"/.test(fn("sjRowsHtml")), "les défis se règlent toujours");
});
test("adversaire : préparer, son jeu, ta note et sa fiche restent accessibles", () => {
  const v = view("adversaire");
  ['data-a="ace" data-v="vs:', "#/jeu/", 'data-a="onOpen"', 'data-a="fafKnown"', 'data-a="avShare"', "lastTimeCard(last0)"].forEach(x => assert.ok(v.includes(x), x));
  assert.ok(/coStake\(o0\)/.test(v) && /oppWait\(o0\.tid\)/.test(v), "mêmes chances que partout, jamais de chiffre provisoire");
});
test("débrief : le chantier passe dans l'objectif, jamais perdu ni affiché deux fois", () => {
  assert.ok(/W\.chIn = !!chx/.test(fn("wpWhyHtml")) && /lk \|\| W\.chIn \? "" : chHtml/.test(fn("wpHtml")));
  assert.ok(/m\.result === "D" && !dbfOn \? nextOccHtml/.test(app), "la prochaine occasion n'est dite qu'une fois");
});
test("prochaine occasion : une seule lecture, qui connaît l'adversaire du tour", () => {
  const src = fn("nextOcc") + fn("nextOccHtml");
  const f = new Function("plans", "toursAll", "o", "with (o) {" + src + "; return nextOcc(); }");
  const o = { dGap: () => 2, tourOver: () => false, tourNext: t => t.rounds[0], trRoundP: () => 49, trNm: x => x, trRk: r => r.opp.rank, dayLab: () => "jeu. 24", tourOf: () => null, esc: String };
  const r = f(() => [], () => [{ id: "t1", name: "Open", rounds: [{ day: "2026-12-24", opp: { name: "M. Caron", rank: "15/1" } }] }], o);
  assert.deepEqual([r.who, r.rank, r.p, r.day], ["M. Caron", "15/1", 49, "jeu. 24"]);
});
test("Cette semaine : semaine vide et semaine jouée, une seule écriture des heures", () => {
  const f = fn("tempsHtml"); assert.ok(/bvNum\(0, "h cette semaine"\)/.test(f) && /tjCharge\(\)/.test(f) && !/fmtHours/.test(f + fn("tempsMini")));
});
test("vu par les autres : ta fiche avec le palmarès commun, chaque constat ouvre ses matchs", () => {
  assert.ok(/palHtml\(/.test(view("moi")) && /msDetHtml\(/.test(fn("DET_MOI")) && /msDetHtml\(/.test(fn("DET_DFD")));
  assert.ok(/goalRow\(\) \+ moiRow\(\)/.test(app), "entrée depuis Mon profil");
});
test("agenda des équipes : l'alerte seulement si des joueurs manquent, même ligne partout", () => {
  assert.ok(/kpMiss\(/.test(fn("evManque")) && /evRowHtml\(/.test(view("agEquipes")) && /agEqRowHtml\(\)/.test(app));
});
test("puce choisie : une seule règle, le vert doux", () => {
  const css = fs.readFileSync(path.join(__dirname, "../web/styles.css"), "utf8");
  assert.equal((css.match(/Vert doux/g) || []).length, 1);
});
