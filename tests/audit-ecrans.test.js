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
test("simulateur : aucun classement choisi au départ, les boutons après le choix, un seul calcul", () => {
  const f = fn("etsiTourHtml");
  assert.ok(/lv\.indexOf\(UI\.simuLv\) < 0\) UI\.simuLv = null/.test(f) && /sel == null \? "" : '<div class="simu-btns">'/.test(f));
  assert.ok(/bil\(all\.concat\(fakes, simuFakes/.test(f) && !/simulateWin/.test(view("projection")), "les points annoncés sortent du même bilan que le récap");
});
test("réglette du récap : les deux repères ne se chevauchent jamais", () => {
  const k = new Function("BV_OK", "BV_KO", "BV_MUT", "esc", "dwBall", fn("simuTrack") + "; return simuTrack;")("", "", "", String, () => "");
  [[349, 429, 360], [349, 329, 360], [400, 410, 360], [0, 40, 900], [360, 360, 360]].forEach(a => {
    const x = [...k(...a, "15/1").matchAll(/<text x="([\d.]+)"/g)].map(m => +m[1]);
    assert.ok(x[1] - x[0] >= 10 && x[0] >= 118 && x[1] <= 212, a + " : " + x);
  });
});
test("tes adversaires : client et bête noire en lignes, tous les autres et chaque groupe restent accessibles", () => {
  assert.ok(/data-k="h2hAll"/.test(fn("h2hHtml")) && /h2hList\(\)/.test(fn("h2hHtml")) && /h2hList\(\)\.map/.test(fn("h2hAllSheet")), "une seule liste pour la carte et la feuille");
  assert.ok(/data-a="fafAll"/.test(fn("knownSplitHtml")) && /noteHtml\(nTxt\)/.test(fn("h2hAllSheet")));
  const g = {}; new Function("window", fs.readFileSync(path.join(__dirname, "../web/illus.js"), "utf8").replace(/\}\)\(this\);\s*$/, "})(window);")).call(g, g);
  const box = k => (g.MonteeIll[k].match(/viewBox="[^"]+"/) || [])[0];
  assert.ok(box("bete") && box("bete") === box("client"), "les deux balles ont la même taille");
});

test("Ta saison par équipes : seulement les championnats où tu as joué, le détail au toucher, rien en double", () => {
  const f = fn("teamSeason");
  assert.ok(/if \(g\.n\) X\.CH\.push\(g\)/.test(f) && /tmMine\(c, r\)/.test(f) && !/myTeamsK/.test(f), "une équipe gérée sans y jouer n'entre pas dans la saison");
  assert.ok(/teamSeason\(\)/.test(fn("teamSeasonHtml")) && /teamSeason\(\)/.test(fn("DET_EQS")) && /#\/equipe\/" \+ g\.c\.id/.test(fn("teamSeasonHtml")), "un seul calcul, un championnat ouvre sa page");
  assert.ok(/!z\.mine/.test(fn("agEqLine")) && /teamSeason\(\)\.CH\.length\) return ""/.test(fn("agEqRowHtml")), "l'agenda n'apparaît qu'une fois");
});

test("championnat terminé : « terminé » dit, le calendrier et ses coches gardés, jamais d'effectif à choisir", () => {
  const v = view("equipe");
  assert.ok(/clubDone\(c\) \? "terminé"/.test(v) && /rows \+= ROW\("ca"/.test(v) && /!\(fin && !P\.length\)/.test(v));
});

test("agenda : une seule case de date par jour, l'indispo toujours à part", () => {
  const f = new Function("obDay", fn("evDays") + "; return evDays;")(d => "[" + d + "]");
  const h = f([{ d: "2027-01-02", h: "a" }, { d: "2027-01-03", h: "b" }, { d: "2027-01-03", h: "c" }, { d: "2027-01-03", h: "x", off: true }, { d: "2027-01-05", h: "e" }]);
  assert.equal((h.match(/agd-g/g) || []).length, 1); assert.ok(h.startsWith("a<div") && /\[2027-01-03\].*bc<\/div><\/div>xe$/.test(h));
  assert.ok(/evDays\(ev\)/.test(app) && /evDays\(/.test(view("agEquipes")), "les deux agendas, une seule fonction");
});

test("agenda : une indispo de plusieurs jours dit son début, sa fin et sa durée, une montée son escalier", () => {
  assert.ok(/"Pas dispo du "/.test(fn("agRowHtml")) && /nj \+ " jours/.test(fn("agRowHtml")), "la période et sa durée en clair");
  assert.ok(/up: S\.ahead\.rank/.test(fn("evRelItem")) && /dwUp\(/.test(fn("evRowHtml")) && /dwUp\(/.test(fn("evBigHtml")), "l'escalier dans l'agenda et dans Ce qui arrive");
});

test("en face : une seule lecture pour la page du championnat et la rencontre", () => {
  assert.ok(/arFace\(/.test(fn("arHtml")) && /arFace\(/.test(fn("eqFaceLine")) && /eqFaceLine\(/.test(view("equipe")));
  assert.ok(!/ar-hd/.test(fn("arFaceHtml")) && /arAll/.test(fn("arFaceHtml")), "4 joueurs, les autres au toucher");
  assert.ok(/nmHtml\(q\.n\)/.test(fn("arFaceHtml")) && !/kpShort/.test(fn("arFaceHtml")), "le nom complet (Yann, 22/12)");
  const inf = fn("tmPratHtml"); assert.ok(inf.lastIndexOf("tmRegHtml(c)") > inf.indexOf("Les correspondants de la poule"), "le règlement en dernier");
});
test("notifications : « Combien » en premier, avant le choix une par une", () => {
  const v = view("notifs"); assert.ok(v.indexOf(">Combien<") > v.indexOf("notifSwitch") && v.indexOf(">Combien<") < v.indexOf('grp("Tes matchs"'));
  assert.equal(v.split(">Combien<").length, 2, "une seule fois");
});
test("dispos : une seule lecture pour l'Agenda et la page du championnat, écrite en toutes lettres", () => {
  assert.ok(/kpDisp\(/.test(fn("kpCompoCard")) && /kpDisp\(/.test(app.match(/  function evDispos\(.*\n/)[0]));
  assert.ok(/o\.dis\.tx/.test(fn("evRowHtml")) && !/bvRing/.test(fn("evRowHtml")), "plus de cercle sans légende");
  assert.ok(/if \(!kpMng\(c\)\) return null/.test(app), "seulement pour qui gère l'équipe");
});
