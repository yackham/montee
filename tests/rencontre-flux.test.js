// 4.203.0 (Yann, 22/12/2026) : les flux d'équipe. Une rencontre s'ouvre sur la même page partout, notre équipe d'abord et l'adversaire
// ensuite, et le bouton de convocation dit la bonne action.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const fn = n => (app.match(new RegExp("  function " + n + "\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}\\n")) || [""])[0];
test("Ce qui arrive : la rencontre s'ouvre, l'adversaire n'est plus retiré", () => {
  assert.ok(/#\/rencontre\//.test(fn("friseItems")), "la frise mène à la rencontre");
  assert.ok(!/if \(z\.team\) parts\.shift\(\)/.test(app), "l'adversaire reste en deuxième ligne");
});
// kpGoHtml exécutée pour de vrai, avec des aides réduites au nécessaire
const go = new Function("kpMiss", "kpMissTx", "kpNm", "kpNmH", "kpNmT", "esc", "kpAllAsk", fn("kpGoHtml") + "; return kpGoHtml;")(X => X.miss || 0, X => "Il te manque " + X.miss + " joueur", p => p.n, p => p.n, p => p.n, String, X => !!X.ask);
const btns = h => (h.match(/<button[^>]*>(?:<span>)?[^<]*/g) || []).map(b => ({ off: / disabled/.test(b), main: /btn primary/.test(b), act: (b.match(/data-a="(\w+)"/) || [])[1], k: (b.match(/data-k="(\w+)"/) || [])[1], t: b.replace(/<[^>]*>/g, "") }));
test("joueurs manquants : alerte, et on peut convoquer quand même (Yann, 23/12)", () => {
  const h = go({}, {}, { no: [], miss: 1 }, "501|1", true), b = btns(h);
  assert.deepEqual(b.map(x => [x.t, x.off]), [["Convoquer quand même", false]]);
  assert.ok(/Il te manque 1 joueur/.test(h));
});
test("un aligné pas dispo : le remplacer d'abord, convoquer quand même dessous", () => {
  const X = { no: [{ id: 1, n: "Paul" }], swap: { o: { id: 1, n: "Paul" }, i: { id: 2, n: "Hugo" } } };
  assert.deepEqual(btns(go({}, {}, X, "501|1", true)).map(x => [x.t, x.main, x.act]), [["Remplacer Paul", true, "kpSwap"], ["Convoquer quand même", true, "sheet"]]);
  assert.equal(btns(go({}, {}, { no: X.no }, "501|1", true))[0].k, "kpCompo", "personne pour le remplacer : la compo s'ouvre");
});
test("compo en règle : un seul bouton, actif ; compo changée : retour à celle d'Ace", () => {
  assert.deepEqual(btns(go({}, {}, { no: [], ov: true }, "501|1", true)).map(x => [x.t, x.act]), [["Convoquer l'équipe", "sheet"], ["Reprendre la compo d'Ace", "kpReset"]]);
  assert.deepEqual(btns(go({}, {}, { no: [] }, "501|1", true)).map(x => [x.t, x.off, x.k]), [["Convoquer l'équipe", false, "kpConv"]]);
});
test("à domicile, pas d'itinéraire vers son propre club", () => {
  assert.ok(/o\.home \? "" [^:]*:[^:]*:[\s\S]{0,40}Itinéraire : |o\.home \? ""[\s\S]{0,90}Itinéraire : /.test(fn("kpMsg")));
});
test("ton rôle se dit avec les mêmes mots partout", () => {
  assert.ok(!/Je joue et je gère|Je gère seulement/.test(app));
  assert.ok(/Tu y joues et tu la gères"/.test(app));
});
// Les écrans d'équipe façon Bevel (maquettes validées le 22/12)
test("fiche d'équipe : la prochaine rencontre d'abord, puis les lignes communes et leur détail", () => {
  const v = (app.match(/  V\.equipe = function \(id\) \{[\s\S]*?\n  \};\n/) || [""])[0];
  assert.ok(v.indexOf("Prochaine rencontre") > 0 && v.indexOf("Prochaine rencontre") < v.indexOf('lab: "Classement"'));
  ["Classement", "Calendrier", "Ton impact", "Effectif", "Dispos"].forEach(l => assert.ok(v.includes('lab: "' + l + '"'), l));
  assert.ok(/arHero\(c, nx\)/.test(v) && /arHero\(c, r\)/.test(fn("arHtml")), "une seule affiche de rencontre");
  assert.ok(/bvGroup\(pre, G\)/.test(v) && /kpDzSheet\(c\.id\)/.test(v) && /kpEffHtml\(c\)/.test(v));
});
test("champShort retire ce que le titre dit déjà, jamais le reste", () => {
  const g = new Function("champNm", "cap1", app.match(/  function champShort\(c\).*\n/)[0] + "; return champShort;")(c => c.nom, t => t.charAt(0).toUpperCase() + t.slice(1));
  assert.equal(g({ nom: "Hiver seniors messieurs 2027" }), "Hiver 2027");
  assert.equal(g({ nom: "+35 ans dames" }), "+35 ans");
  assert.equal(g({ nom: "Seniors messieurs" }), "Seniors messieurs", "jamais vide");
});
test("tournoi : la balle à droite, le bilan reste dans la carte d'Ace", () => {
  assert.ok(/bvl-ball tq-bb/.test(fn("trPath")) && !/de chances<\/span>/.test(fn("trPath")));
  assert.ok(/tq-bil/.test(app));
});
test("agenda : le filtre ne cache jamais les alertes, les mois vides se regroupent", () => {
  const v = (app.match(/  V\.saison = function \(\) \{[\s\S]*?\n  \};\n/) || [""])[0];
  assert.ok(v.indexOf("saisonAlerts(L, offs)") < v.indexOf("if (aF) L = L.filter"));
  assert.ok(/flush\(\)/.test(v) && /data-a="agF"/.test(v));
});
// Audit du 22/12 (midi) : Ace proposait 4 joueurs et l'écran disait « Il manque 4 joueurs »
test("proposés mais sans réponse : on attend leur réponse, ils ne manquent pas", () => {
  const src = ["kpMiss", "kpWaitN", "kpAllAsk", "kpMissTx"].map(n => (app.match(new RegExp("  function " + n + "\\(.*\n")) || [""])[0]).join("");
  const f = new Function("plural", src + "; return kpMissTx;")((n, s, p) => n + " " + (n > 1 ? p || s + "s" : s));
  const p = { id: 1 }, w = { p, wait: true };
  assert.equal(f({ f: { ns: 4 }, slots: [w, w, w, w] }), "4 joueurs n'ont pas encore répondu");
  assert.equal(f({ f: { ns: 4 }, slots: [{ p }, { p }, { p }, w] }), "1 joueur n'a pas encore répondu");
  assert.equal(f({ f: { ns: 4 }, slots: [{ p }, { p }, w, { none: true }] }), "Il manque 2 joueurs pour 4 simples");
});
test("dispos sans joueur : on choisit d'abord les joueurs", () => assert.ok(/if \(!P\.length\) return \{ title: "Les dispos"[^\n]*data-k="kpWho"[^\n]*Choisir les joueurs/.test(app)));
test("fiche joueur : pas de chances provisoires, et le détail reste en ligne", () => {
  assert.ok(/owWait\(\)/.test(fn("ffOddsCard")));
  assert.ok(/\.ff-bd \.bd \{[^}]*flex-direction: row/.test(fs.readFileSync(path.join(__dirname, "../web/styles.css"), "utf8")), "la classe .bd des badges empile en colonne");
});
// Commentaires de Yann sur l'audit (22/12, 13 h)
test("course du mois : tout en bas de Suivis, après les joueurs suivis", () => {
  const v = app.slice(app.indexOf('if (ft === "suivis") {'), app.indexOf('} else if (ft === "rec")'));
  assert.ok(v.indexOf("leagueHtml()") > v.indexOf("folSugHtml()") && v.split("leagueHtml()").length === 2);
});
test("Ils montent : ni montée ni descente, une phrase et pas de 0, 0 et 0", () => {
  assert.ok(/else if \(!nU && !nD\)/.test(app) && /Personne n'a bougé cette fois/.test(app));
});
test("fiche joueur : le dernier score n'est plus répété dans la carte des chances", () => {
  assert.ok(/entre vous/.test(fn("ffOddsCard")) && !/ff-last[^\n]*lm\.score/.test(fn("ffOddsCard")));
});
// La compo d'Ace (Yann, 23/12) : les dispos, puis le niveau d'en face, puis le temps de jeu
test("compo d'Ace : le niveau d'en face et le temps de jeu départagent les dispos", () => {
  const pick = (Y, O, N) => new Function("kpCalls", "arFace", "kpOpp", "E", "T", "kpNmT", "kpMe", fn("kpPick") + "; return kpPick;")(() => p => N[p.n] || 0, () => ({ A: O.map(k => ({ r: k, nR: 1 })), B: [] }), () => ({}), { idx: x => x }, { normRank: x => x }, p => p.n, () => false)({}, {}, Y, 3, p => p.k);
  const Y = [10, 9, 8, 7, 6].map(k => ({ n: "j" + k, k })), nm = x => x.L.map(p => p.n).join();
  assert.equal(nm(pick(Y, [10, 9, 8], {})), "j10,j9,j8", "face à du solide, les meilleurs");
  assert.equal(nm(pick(Y, [8, 7, 6], {})), "j8,j7,j6", "face à plus faible, on équilibre");
  assert.ok(!/j10/.test(nm(pick(Y, [9, 8, 7], { j10: 5, j9: 1, j8: 1, j7: 1 }))), "le n° 1 déjà appelé 5 fois souffle");
  assert.equal(pick(Y.slice(0, 2), [9, 8, 7], {}).L.length, 2, "jamais complétée avec un joueur pas dispo");
});
