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
  const pick = (Y, O, N) => new Function("kpCalls", "arFace", "kpOpp", "E", "T", "kpNmT", "kpMe", "kpFmt", fn("eqTop") + fn("kpPick") + "; return kpPick;")(() => p => N[p.n] || 0, () => ({ A: O.map(k => ({ r: k, nR: 1 })), B: [] }), () => ({}), Object.assign({}, require("../web/engine.js"), { idx: x => x }), { normRank: x => x }, p => p.n, () => false, () => ({ ns: 3, nd: 1 }))({}, {}, Y, 3, p => p.k);
  const Y = [10, 9, 8, 7, 6].map(k => ({ n: "j" + k, k })), nm = x => x.L.map(p => p.n).join();
  assert.equal(nm(pick(Y, [10, 9, 8], {})), "j10,j9,j8", "face à du solide, les meilleurs");
  const w = nm(pick(Y, [8, 7, 6], {})); assert.ok(!/j10/.test(w) && /j9|j8/.test(w), "face à plus faible, l'avantage sans le n° 1 : " + w);
  assert.ok(!/j10/.test(nm(pick(Y, [9, 8, 7], { j10: 5, j9: 1, j8: 1, j7: 1 }))), "le n° 1 déjà appelé 5 fois souffle");
  assert.equal(pick(Y.slice(0, 2), [9, 8, 7], {}).L.length, 2, "jamais complétée avec un joueur pas dispo");
});

// 4.219.1 (Yann, 23/12) : la convocation donne les joueurs qu'on peut rencontrer, ceux de la saison dernière compris
test("convocation : les joueurs possibles d'en face, avec leur saison", () => {
  const q = (n, r, nR) => ({ n, r, nR });
  const msg = F => new Function("F", `
    var T = { normRank: x => x }, E = { idx: x => x.length }, UI = {}, MOIS = [];
    var cap1 = x => x, nameCase = x => x, plural = (n, w) => n + " " + w + (n > 1 ? "s" : ""), lab = x => x, kpRk = x => x, kpNmMsg = p => p.n, tmNm = x => x, kpTeamNm = () => "TC Exemple 1", kpDay = () => "dim. 3 janv.", kpHm = x => x, tmOrd = x => x, tmAddr = () => "", tmInfoOf = () => null, tmRegOf = () => null, kpJ = () => 1, kpAv = () => ({});
    var kpCv = () => ({ rdv: "8 h 45", deb: "9 h" }), kpPropose = () => ({ o: { id: 2, nm: "US Plaine 1", t: {}, home: true }, at: () => 1, slots: [{ p: { n: "Hugo" } }], D: [], P: [], oR: { al: [], P: {} } }), arFace = () => F;
    ${fn("kpMsg")}; return kpMsg({ me: { mine: 1 } }, { id: 9, d: "2027-01-03", a: 1, b: 2, dom: 1 });`)(F);
  const old = msg({ A: [], nA: 0, B: [q("Paul Martin", "30", 3), q("Léo Petit", "30/1", 1)], nB: 4 });
  assert.match(old, /\*En face\* : US Plaine 1\.\nJoueurs possibles, vus la saison dernière \(classements de l'époque\) :\n- Paul Martin · 30 · 3 fois\n- Léo Petit · 30\/1 · 1 fois\n\nConfirmez/);
  const two = msg({ A: [q("Paul Martin", "30", 1)], nA: 1, B: [q("Léo Petit", "30/1", 1)], nB: 1 });
  assert.match(two, /Ils ont aligné à leur 1re rencontre :\n- Paul Martin · 30\nPossibles aussi, vus la saison dernière/);
  assert.match(msg({ A: [], nA: 0, B: [], nB: 0 }), /\*En face\* : US Plaine 1\.\n\nConfirmez/, "personne de connu : rien d'inventé");
});
// 4.219.1 (Yann, 23/12 : « une règle de calcul qui soit optimale », « bien pondéré ») : le verdict d'Ace
test("verdict d'Ace : même règle des deux côtés, les meilleurs présents jouent", () => {
  const E = require("../web/engine.js"), v = new Function("E", "T", fn("eqFoe") + fn("eqTop") + fn("eqPaper") + "; return eqPaper;")(E, { normRank: x => x }), f = { ns: 3, nd: 1 };
  const I = (l, p) => l.map(r => ({ k: E.idx(r), p: p == null ? 1 : p })), F = l => ({ A: [], nA: 0, B: l.map((r, k) => ({ r, rc: {} })), nB: 5 });
  const H = ["30", "30/1", "30/1", "30/3", "30/3", "30/4", "30/4", "40"], S = ["30", "30/1", "30/1", "30/2", "30/3", "30/3"], me = ["30", "30/1", "30/1", "30/1", "30/2", "30/4", "40", "NC"];
  assert.equal(v(I(["30/1", "30/1", "40", "40", "40"]), F(H), f), "ko", "trois 40 contre des 30/3 et 30/4 : pas équilibré");
  assert.equal(v(I(["30/1", "30/1", "40", "40", "40"], .7), F(H), f), "ko");
  assert.equal(v(I(me, .7), F(S), f), "eq");
  assert.equal(v(I(["30", "30/1", "30/1"]), F(S), f), "eqa", "mêmes meilleurs classements : jamais un avantage");
  assert.equal(v(I(["15/5", "30/1", "30/1"]), F(S), f), "hab", "un échelon de mieux sur un simple : léger");
  assert.equal(v(I(["15/3", "15/5", "30"], .7), F(["15/3", "15/5", "30"]), f), "eq", "deux équipes identiques");
  assert.equal(v(I(["15/2", "15/4", "15/5"]), F(["15/3", "15/5", "30"]), f), "top");
  assert.equal(v(I(["30/2", "30/3", "30/4"]), F(["15/3", "15/5", "30"]), f), "ko");
  assert.equal(v(I(["30", "30", "30"]), F(["30", "30"]), f), "peu", "deux joueurs connus : Ace ne se prononce pas");
  assert.equal(v(I(["30", "30"]), F(["30", "30", "30"]), f), null);
  const a = [15, 6, 4], b = [6, 6, 5];
  assert.ok(Math.abs(E.tieWin(a, b, 3, 1) + E.tieWin(b, a, 3, 1) - 1) < 1e-9, "vu des deux côtés, le total fait 100 %");
});
test("présence d'un joueur : absent seulement s'il a laissé jouer un moins bien classé", () => {
  const E = require("../web/engine.js"), p = E.teamPres([{ k: 8, rc: { a: 1 } }, { k: 6, rc: { a: 1, b: 1, c: 1 } }, { k: 2, rc: {} }]);
  assert.ok(p[0] < .5 && p[1] > .8, "le n° 1 a manqué 2 rencontres, l'autre jamais");
  assert.ok(Math.abs(p[2] - .7) < 1e-9, "le remplaçant dont on n'a pas eu besoin n'est pas compté absent");
});
test("ton équipe : sans réponse reste sans réponse, jamais déduit des présences passées (Yann, 23/12)", () => {
  const mine = new Function("kpAv", "kpPl", "kpAt", fn("eqMine") + "; return eqMine;")(() => ({ a: 1, b: 0 }), () => ["a", "b", "c", "d"].map((id, i) => ({ id, R: { rc: i === 2 ? { x: 1, y: 1 } : {} } })), () => 5);
  assert.deepEqual(mine({}, { id: 1, d: "2027-01-03" }).map(x => x.p), [1, 0, .7, .7]);
});
test("compo d'Ace : à temps de jeu égal, aucune autre compo n'a un meilleur verdict", () => {
  const E = Object.assign({}, require("../web/engine.js"), { idx: x => x }), T = { normRank: x => x }; let F, f, seed = 7;
  const verd = new Function("E", "T", fn("eqFoe") + fn("eqTop") + fn("eqPaper") + "; return eqPaper;")(E, T);
  const pick = new Function("kpCalls", "arFace", "kpOpp", "E", "T", "kpNmT", "kpMe", "kpFmt", fn("eqTop") + fn("kpPick") + "; return kpPick;")(() => () => 0, () => F, () => ({}), E, T, p => p.n, () => false, () => f);
  const ri = (a, b) => { seed = seed * 16807 % 2147483647; return a + seed % (b - a + 1); }, note = { ko: 0, eqm: 1, eq: 2, eqa: 2, hab: 3, top: 4 };
  for (let t = 0; t < 300; t++) {
    const c = ri(2, 14), k = () => Math.max(-1, c + ri(-4, 4)); f = { ns: ri(3, 4), nd: ri(0, 1) };
    const Y = Array.from({ length: ri(f.ns, 8) }, (_, i) => ({ n: "j" + i, k: k() })).sort((a, b) => b.k - a.k); F = { A: [], nA: 0, B: Array.from({ length: ri(f.ns, 8) }, () => ({ r: k(), rc: {} })), nB: 4 };
    const V = L => note[verd(L.map(p => ({ k: p.k, p: 1 })), F, f)]; let mx = 0;
    (function go(i, L) { if (L.length === f.ns) { mx = Math.max(mx, V(L)); return; } if (i < Y.length) { go(i + 1, L.concat(Y[i])); go(i + 1, L); } })(0, []);
    assert.equal(V(pick({}, {}, Y, f.ns, p => p.k).L), mx, Y.map(p => p.k) + " contre " + F.B.map(q => q.r));
  }
});
