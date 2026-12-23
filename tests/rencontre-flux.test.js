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
// La compo d'Ace (Yann, 23/12) : les dispos, puis le niveau d'en face, puis le temps de jeu, sur toute la série et simples et doubles ensemble
const EN = require("../web/engine.js");
const tally = (R, L) => { const N = {}; R.forEach(r => r.Y.forEach(p => { N[p.id] = N[p.id] || { s: 0, d: 0, n: 0 }; N[p.id].n++; })); L.forEach(o => { if (!o) return; o.s.forEach(i => N[i].s++); o.d.forEach(q => q.forEach(i => N[i].d++)); }); return N; };
const serie = (days, K, O) => days.map(d => ({ Y: d.split("").map(id => ({ id, k: K[id] })), O: O ? [{ L: O, w: 1 }] : null }));
test("compo d'Ace : la série est partagée, simples et doubles ensemble", () => {
  // 7 joueurs, 5 rencontres, 3 à 5 dispos : le n° 1 de la liste faisait 4 simples et 4 doubles
  const K = { A: 13, B: 11, C: 12, D: 12, E: 10, F: 11, G: 11 }, days = ["AEF", "BCDE", "BCE", "BCDF", "CDEG"];
  for (const O of [null, [15, 14, 13], [13, 12, 11], [10, 9, 8]]) {
    const R = serie(days, K, O), L = EN.teamPlan(R, 3, 1), N = tally(R, L);
    L.forEach((o, i) => { const ok = days[i].split(""); assert.equal(o.s.length, 3); assert.equal(o.d.length, 1); assert.equal(new Set(o.s).size, 3); assert.notEqual(o.d[0][0], o.d[0][1]); o.s.concat(o.d[0]).forEach(p => assert.ok(ok.includes(p), "seulement ceux qui ont dit oui")); });
    Object.keys(N).forEach(p => { const part = R.reduce((x, r) => x + (r.Y.some(y => y.id === p) ? 3 / r.Y.length : 0), 0); assert.ok(Math.abs(N[p].s - part) < 1, p + " : " + N[p].s + " convocations, sa part " + part.toFixed(2)); assert.ok(N[p].s + N[p].d <= 5 && N[p].d < 3, "personne ne joue tout"); });
    assert.deepEqual([N.G.s, N.G.d], [1, 1], "une seule dispo : simple et double, avant celui qui en a déjà 5");
    assert.ok(Math.abs(N.C.s + N.C.d - N.D.s - N.D.d) <= 2, "même classement : la place dans la liste ne décide plus");
    L.forEach(o => assert.ok(o.d[0].every(p => o.s.includes(p)), "personne ne se déplace juste pour un double (Yann, 23/12)"));
  }
});
test("compo d'Ace : matchs joués et compo du capitaine comptent, sans jamais être changés", () => {
  const K = { a: 10, b: 10, c: 10, d: 10 }, fix = { Y: [], fix: { s: ["a", "b", "c"], d: [["a", "b"]] } };
  fix.Y = serie(["abcd"], K)[0].Y;
  const L = EN.teamPlan([fix, ...serie(["abcd"], K, [10, 10, 10])], 3, 1);
  assert.equal(L[0], null); assert.ok(L[1].s.includes("d") && L[1].d[0].includes("d"), "celui qui n'avait pas joué joue");
  assert.deepEqual(EN.teamPlan(serie(["ab"], K), 3, 1)[0].s.length, 2, "jamais complétée avec un joueur pas dispo");
  assert.equal(EN.teamPlan(serie([""], K), 3, 1)[0], null);
});
test("compo d'Ace : autant de joueurs que de simples, les doubles pris parmi eux (Yann, 23/12)", () => {
  const K = { a: 14, b: 13, c: 12, d: 11, e: 10, f: 9 }, n = (ns, nd, Y) => { const o = EN.teamPlan(serie([Y], K, Array(ns).fill(12)), ns, nd)[0]; assert.equal(o.d.length, Math.min(nd, Y.length >> 1)); return new Set(o.s.concat(...o.d)).size; };
  assert.equal(n(3, 1, "abcdef"), 3); assert.equal(n(4, 2, "abcdef"), 4); assert.equal(n(4, 1, "abcde"), 4);
  assert.equal(n(2, 2, "abcdef"), 4, "plus de places en double qu'en simple : le minimum, pas un de plus"); assert.equal(n(3, 1, "ab"), 2);
});
test("compo changée à la main : le remplaçant prend aussi le double, un 4e joueur pour le double reste possible", () => {
  const P = id => ({ id }), run = (f, i, v) => { const K = {}; new Function("K", "P", `var tmFind = () => ({ id: 1, renc: [{ id: 2 }] }), kpLocked = () => false, save = () => {}, kpGet = () => K, kpPropose = () => ({ slots: ["a", "b", "c"].map(x => ({ p: P(x) })), D: [[P("a"), P("c")]] }); ${fn(f)}; ${f}("1|2", ${i}, "${v}");`)(K, P); return K.cp[2]; };
  assert.deepEqual(run("kpSetSlot", 2, "d"), { s: ["a", "b", "d"], d: [["a", "d"]], dm: 0 }); assert.deepEqual(run("kpSetSlot", 1, "d"), { s: ["a", "d", "c"], d: [["a", "c"]], dm: 0 });
  assert.deepEqual(run("kpSetDbl", 0, "a|e"), { s: ["a", "b", "c"], d: [["a", "e"]], dm: 1 });
});
test("compo changée à la main : le double d'Ace reste parmi les joueurs de simple et suit les réponses (Yann, 23/12)", () => {
  const { keep, from, ok } = new Function(fn("kpDblKeep") + fn("kpDblFrom") + fn("kpDblOk") + "; return { keep: kpDblKeep, from: kpDblFrom, ok: kpDblOk };")(), s = ["a", "b", "c"], av = { a: 1, b: 1, c: 1, e: 1, f: 0 };
  assert.equal(keep({ s, d: [["x", "f"]] }, av), false, "ancien enregistrement : un sans réponse et un pas dispo, hors des simples"); assert.equal(keep({ s, d: [["a", "e"]] }, av), false, "ancien enregistrement, hors des simples");
  assert.equal(keep({ s, d: [["a", "b"]] }, av), true); assert.equal(keep({ s, d: [["a", "b"]] }, { a: 1, b: 0 }), false);
  assert.equal(keep({ s, d: [["a", "b"]], dm: 0 }, av), false, "double d'Ace : refait"); assert.equal(keep({ s, d: [["x", "e"]], dm: 1 }, av), true, "choix du capitaine : gardé");
  assert.equal(keep({ s, d: [["a", "b"]], dm: 2 }, av), true, "convocation partie"); assert.equal(keep({ s, d: [["a", "b"]], dm: 2 }, { a: 1 }), false);
  assert.deepEqual(from(s, { a: 1, b: 1 }, 1), ["a", "b"], "ceux qui ont dit oui d'abord"); assert.deepEqual(from(s, { a: 1, b: 0 }, 1), ["a", "c"], "jamais un « non » s'il y a mieux"); assert.deepEqual(from(s, { a: 1, b: 0, c: 0 }, 1), s);
  assert.deepEqual(ok({ s, d: [["x", "a"]] }), []); assert.deepEqual(ok({ s, d: [["x", "a"]], dm: 1 }), [["x", "a"]]);
  const K = { a: 10, b: 10, c: 10, d: 10 }, R = serie(["ab"], K); R[0].all = ["a", "b", "d"]; const o = EN.teamPlan(R, 3, 1)[0]; assert.deepEqual(o.d[0].slice().sort(), ["a", "b"]);
});
test("compo d'Ace : partager ne sacrifie pas la rencontre", () => {
  let seed = 11; const ri = (a, b) => { seed = seed * 16807 % 2147483647; return a + seed % (b - a + 1); };
  let sum = 0, n = 0;
  for (let t = 0; t < 120; t++) {
    const ns = ri(3, 4), nd = ri(1, 2), c = ri(4, 14), k = () => c + ri(-2, 2), J = Array.from({ length: 8 }, (_, i) => ({ id: "j" + i, k: k() })), O = Array.from({ length: ns }, k).sort((a, b) => b - a);
    const R = Array.from({ length: 4 }, () => ({ Y: J.filter(() => ri(0, 3) > 0), O: [{ L: O, w: 1 }] })), L = EN.teamPlan(R, ns, nd);
    R.forEach((r, i) => { if (!L[i] || r.Y.length < Math.max(ns, nd * 2)) return; const kk = id => J.find(p => p.id === id).k, top = r.Y.map(p => p.k).sort((a, b) => b - a), D = []; for (let z = 0; z < nd; z++) D.push((top[2 * z] + top[2 * z + 1]) / 2);
      const best = Math.min(.7, EN.tieWin(top.slice(0, ns), O, ns, nd, D)), got = Math.min(.7, EN.tieWin(L[i].s.map(kk), O, ns, nd, L[i].d.map(q => (kk(q[0]) + kk(q[1])) / 2).sort((a, b) => b - a))); sum += best - got; n++; assert.ok(L[i].s.map(kk).every((x, z, a) => !z || a[z - 1] >= x), "ordre du classement"); });
  }
  assert.ok(sum / n < .12, "perte moyenne : " + (sum / n).toFixed(3));
});
test("compo d'Ace : tous les écrans lisent la même série, une convocation envoyée ne bouge plus", () => {
  assert.match(fn("kpPropose"), /kpPick\(/); assert.match(fn("kpPick"), /kpPlan\(c, r\)/); assert.match(fn("kpPlan"), /E\.teamPlan\(/);
  let K, av; const sent = () => new Function("kpOf", "kpAv", "kpFmt", fn("kpSent") + "; return kpSent;")(() => K, () => av, () => ({ ns: 3 }))({}, { id: 9 });
  K = { snt: { 9: { s: ["a", "b", "c"], d: [["a", "d"]] } } }; av = { a: 1, b: 1, c: 1, d: 1 }; assert.ok(sent()); av.d = 0; assert.equal(sent(), null, "un convoqué dit non : Ace refait la compo");
});

test("en face : un fort joueur de l'an passé jamais revu pèse de moins en moins (Yann, 23/12)", () => {
  const F = nA => ({ nA, nB: 5, A: nA ? ["30", "30/1", "30/1", "30/2"].map((r, i) => ({ r, rc: { a: 1 } })) : [], B: ["15/1", ...(nA ? [] : ["30", "30/1", "30/1"])].map(r => ({ r, rc: {} })) });
  const top = new Function("E", "T", fn("eqFade") + fn("eqTop") + "; return eqTop;")(EN, { normRank: x => x }), v = new Function("E", "T", fn("eqFade") + fn("eqFoe") + fn("eqTop") + fn("eqPaper") + "; return eqPaper;")(EN, { normRank: x => x });
  const me = ["15/5", "30", "30/1"].map(EN.idx), od = [0, 1, 2, 3, 4].map(n => EN.teamOdds([{ L: me, w: 1 }], top(F(n), 3), 3, 1));
  od.forEach((x, i) => assert.ok(!i || x > od[i - 1], od.map(y => y.toFixed(2)).join())); assert.equal(top(F(0), 3).length, 1, "avant la 1re rencontre : la saison passée telle quelle");
  assert.ok(top(F(4), 3).some(x => x.L[0] === EN.idx("15/1")), "il reste possible");
  const note = { ko: 0, eqm: 1, eq: 2, eqa: 2, hab: 3, top: 4 }, my = me.map(k => ({ k, p: 1 })); assert.ok(note[v(my, F(4), { ns: 3, nd: 1 })] > note[v(my, F(0), { ns: 3, nd: 1 })], "verdict et compo : le même calcul");
  const gone = new Function("E", "T", "esc", fn("eqGone") + "; return eqGone;")(EN, { normRank: x => x }, x => x); assert.equal(gone(F(0)), ""); assert.match(gone(F(4)), /Leur 15\/1 .* en 4 rencontres/);
});
test("rencontre jouée avec une autre compo que prévu : la feuille de match fait foi, la suite est rééquilibrée", () => {
  const ids = ["a", "b", "c", "d", "e"], P = ids.map(id => ({ id, n: id })), D = (s, d) => s.map(x => ({ dbl: false, a: [{ id: x, n: x }] })).concat([{ dbl: true, a: d.map(x => ({ id: x, n: x })) }]);
  const plan = (sheet, done) => new Function("E", "sheet", "P", "done", `var KP_PLAN = {}, c = { id: 1, me: { mine: 1 } }, R = [1, 2, 3].map(i => ({ id: i, d: "2027-01-0" + i, a: 1, b: 9 })), all = { a: 1, b: 1, c: 1, d: 1, e: 1 };
    var kpFmt = () => ({ ns: 3, nd: 1 }), kpPl = () => P, kpOf = () => ({ cp: { 1: { s: ["a", "b", "c"], d: [["a", "b"]] } } }), kpUp = () => done ? R.slice(1) : R, kpRost = () => ({ P: {} }), kpNk = x => x, tmDone = r => done && r.id === 1, kpLock = tmDone, kpRenc = () => R, kpF = id => id === 1 ? sheet : null, kpAv = () => all, kpAt = () => 10, kpRest = () => null, kpSent = () => null, eqTop = () => [], arFace = () => ({}), kpOpp = () => ({});
    ${["kpDblKeep", "kpDblFrom", "kpDblOk", "kpPrevu", "kpPlan"].map(fn).join("")}; var o = R.slice(1).map(r => kpPlan(c, r).x), N = { a: 0, b: 0, c: 0, d: 0, e: 0 }; o.forEach(x => x.s.concat(x.d[0]).forEach(i => N[i] = (N[i] || 0) + 1)); return N;`)(EN, sheet, P, done);
  const prev = plan(null, false), other = plan(D(["c", "d", "e"], ["d", "e"]), true), wait = plan(null, true);
  assert.deepEqual(wait, prev, "feuille pas encore lue : la compo prévue compte en attendant");
  assert.ok(prev.d + prev.e > prev.a + prev.b, "a et b prévus : d et e jouent plus ensuite"); assert.ok(other.a + other.b > other.d + other.e, "d et e ont joué à leur place : a et b reviennent " + JSON.stringify(other));
});

test("rencontre jouée : la compo, les dispos et la convocation ne se modifient plus", () => {
  const lock = new Function("tmDone", "tmLive", "E", "today", fn("kpLock") + "; return kpLock;")(r => r.st === "T", r => r.d === "2027-01-10" && r.st !== "T", { iso: x => x }, () => "2027-01-10");
  assert.equal(lock({ d: "2027-01-17" }), false); assert.equal(lock({ d: "2027-01-10" }), false, "le jour J, avant le premier score, on peut encore changer");
  assert.equal(lock({ d: "2027-01-10", c1: 1 }), true); assert.equal(lock({ d: "2027-01-03" }), true, "passée, feuille pas encore sur Ten'Up"); assert.equal(lock({ d: "2027-01-10", st: "T" }), true);
  ["kpSetSlot", "kpSetDbl"].forEach(f => assert.match(fn(f), /kpLocked\(r\)\) return/)); ["kpCompoSheet", "kpConvSheet"].forEach(f => assert.match(fn(f), /kpLock\(r\)\) return null/));
  ["kpAvSet", "kpReset", "kpSwap"].forEach(a => assert.match(app.split("    " + a + ": function")[1].slice(0, 420), /kpLocked\(/));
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
  const E = require("../web/engine.js"), v = new Function("E", "T", fn("eqFade") + fn("eqFoe") + fn("eqTop") + fn("eqPaper") + "; return eqPaper;")(E, { normRank: x => x }), f = { ns: 3, nd: 1 };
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
test("un nom déjà mis en forme n'est jamais échappé une 2e fois (Yann, 23/12 : « <span class= » à l'écran)", () => {
  // kpNmH, kpNmT et nmHtml rendent du HTML : dans esc(), un toast ou une étiquette, le code s'affiche. On lit l'argument entier de chaque esc() et toast()
  const bad = []; for (const m of app.matchAll(/\b(esc|toast)\(/g)) { let d = 1, j = m.index + m[0].length; while (d && j < app.length && j - m.index < 1500) { if (app[j] === "(") d++; else if (app[j] === ")") d--; j++; } const a = app.slice(m.index, j); if (/\b(kpNmH|kpNmT)\b|\bnmHtml\(/.test(a)) bad.push(app.slice(0, m.index).split("\n").length + " : " + a.slice(0, 90)); }
  assert.deepEqual(bad, []);
});
test("double : les paires des joueurs de simple d'abord, puis un joueur dispo en plus, jamais un « pas dispo » (Yann, 23/12)", () => {
  const P = ["a", "b", "c", "d", "e", "f"].map(id => ({ id })), [a, b, c, d, e] = P, f = new Function(fn("kpPairs") + "; return kpPairs;")(), T = G => G.map(g => g.t + " : " + g.L.map(q => q[0].id + q[1].id).join());
  const av = { a: 1, b: 1, c: 1, d: 1, e: 0 };
  assert.deepEqual(T(f(P, [a, b, c], av, [a, b])), ["Tes joueurs de simple : ab,ac,bc", "Avec un joueur en plus : ad,bd,cd"]);
  assert.deepEqual(T(f(P, [a, b, c], av, [a, e]))[0], "Ton choix : ae", "la paire choisie reste visible, même avec un « pas dispo »");
  assert.deepEqual(T(f(P, [a, b, e], av, [a, b])), ["Tes joueurs de simple : ab", "Avec un joueur en plus : ac,ad,bc,bd", "Avec deux joueurs en plus : cd"]);
});
