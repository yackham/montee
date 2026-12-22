// Montée 4.75.0 (Yann, 2/12) : en poule, « si je gagne tous mes matchs + bonus et que ça me fait monter, on ne le montre pas ».
// Avant, la carte additionnait les gains match par match (quota et bonus ignorés). trAllWin fait UN calcul (E.project avec toutes
// les victoires d'un coup) et son détail (E.releaseDiff) s'additionne exactement au gain. Vraies fonctions de app.js, noms génériques.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const E = require("../web/engine.js");
const SRC = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const grab = (name) => { const i = SRC.indexOf("  function " + name + "("); assert.ok(i > 0, name); const j = SRC.indexOf("\n  function ", i + 5); return SRC.slice(i, j) + "\n"; };
const TODAY = new Date(2026, 11, 2);
function load(ms, rank, kind) {
  const cur = E.idx(rank), opts = { today: new Date(TODAY) };
  const ctx = () => ({ cur: cur, sex: "H", opts: opts, proj: E.project(ms, cur, "H", opts) });
  const T = { normRank: (r) => String(r || "").trim() };
  return new Function("E", "T", "ctx", "today", "allMatches", "rkOn", "trNm", "var lab = E.label;" + grab("stakeOf") + grab("trAllWin") + "return trAllWin;")(
    E, T, ctx, () => new Date(TODAY), () => ms, (x) => x.rank, (n) => n);
}
const sumGain = (ms, rank, kind, ranks) => ranks.reduce((a, r) => a + E.simulateWin(ms, E.idx(rank), "H", E.idx(r), { today: new Date(TODAY), kind: kind }).gain, 0);
// un 15/2 avec 8 victoires de l'année (quota plein) : de nouvelles victoires en font sortir d'autres du quota
function joueur() {
  const ms = [];
  ["15/3", "15/3", "15/4", "15/3", "15/2", "15/3", "15/4", "15/2"].forEach((r, i) => ms.push({ id: "m" + i, date: E.iso(new Date(2026, 1 + i, 10)), result: "V", oppRank: r, kind: "tournoi", score: "6-4 6-4" }));
  ms.push({ id: "d1", date: E.iso(new Date(2026, 4, 3)), result: "D", oppRank: "15/1", kind: "tournoi", score: "4-6 4-6" });
  return ms;
}
const poule = (ranks) => ({ kind: "champ", fmt: "poule", pool: ranks.map((r, i) => ({ id: "p" + i, name: "Joueur " + i, rank: r, day: "2026-12-1" + i })).concat([{ id: "px", name: "Joueur X", rank: "15/2", res: "V" }]) });

test("le gain de « tout gagner » = un seul calcul, pas la somme des gains un par un", () => {
  const ms = joueur(), R = ["15/3", "15/2", "15/1"], A = load(ms, "15/2")(poule(R));
  assert.ok(A);
  assert.strictEqual(A.n, 3);
  const vrai = E.project(ms.concat(R.map((r, i) => ({ id: "_t" + i, date: E.iso(TODAY), result: "V", oppRank: r, kind: "champ" }))), E.idx("15/2"), "H", { today: new Date(TODAY) });
  // 4.216 : ce joueur est menacé de descente, la carte compte dans le bilan qui le garde 15/2 (stakeOf), comme l'accueil
  assert.ok(A.keep); assert.strictEqual(A.after, vrai.here.total);
  const un = (r) => { const x = E.simulateWin(ms, E.idx("15/2"), "H", E.idx(r), { today: new Date(TODAY), kind: "champ" }); return x.after.here.total - x.before.here.total; };
  assert.ok(A.gain < R.reduce((a, r) => a + un(r), 0), "la somme un par un surestime (quota)");
});
test("le détail s'additionne exactement au gain, bonus championnat compris", () => {
  const A = load(joueur(), "15/2")(poule(["15/3", "15/2", "15/1"]));
  assert.strictEqual(A.rows.reduce((a, r) => a + r.pts, 0), A.gain);
  assert.ok(A.rows.some((r) => r.k === "bonus" && r.key === "bonusCh"));
});
test("la montée est annoncée seulement si le calcul la donne", () => {
  const ms = joueur(), cur = E.idx("15/2"), A = load(ms, "15/2")(poule(["15/1", "15/1", "15"]));
  const vrai = E.project(ms.concat(["15/1", "15/1", "15"].map((r, i) => ({ id: "_t" + i, date: E.iso(TODAY), result: "V", oppRank: r, kind: "champ" }))), cur, "H", { today: new Date(TODAY) });
  assert.strictEqual(A.up, vrai.status === "montee");
  if (A.up) assert.strictEqual(A.upTo, vrai.projected);
});
test("un adversaire sans classement lisible : pas de carte (pas de chiffre faux)", () => {
  assert.strictEqual(load(joueur(), "15/2")(poule(["15/3", "?"])), null);
});
test("matchs sans date ou après la sortie : « à la sortie qui suit ton dernier match »", () => {
  const t = poule(["15/3"]); delete t.pool[0].day;
  assert.strictEqual(load(joueur(), "15/2")(t).late, true);
});
// 4.75.1 (Yann : « il manque une victoire et les bonus ») : chaque victoire est listée, même hors quota, et le plafond des bonus est dit
test("toutes les victoires listées (hors quota à 0) et la somme du détail = le gain", () => {
  const A = load(joueur(), "15/2")(poule(["30/2", "15/2", "15/1"]));
  assert.strictEqual(A.wins.length, 3);
  const hq = A.wins.filter((w) => w.hq);
  assert.ok(hq.every((w) => w.pts === 0));
  const others = A.rows.filter((r) => !(r.k === "in" && /^_allw/.test(r.w.m.id))).reduce((a, r) => a + r.pts, 0);
  assert.strictEqual(A.wins.reduce((a, w) => a + w.pts, 0) + others, A.gain);
});
test("bonus championnat : plafond des 3 meilleurs, ceux déjà pris comptés", () => {
  const ms = joueur().concat(["2026-01-10", "2026-02-10", "2026-03-10"].map((d, i) => ({ id: "c" + i, date: d, result: "V", oppRank: "15/3", kind: "champ", comp: "Indivs seniors", score: "6-4 6-4" })));
  const A = load(ms, "15/2")(poule(["15/3", "15/2"]));
  assert.strictEqual(A.ch.max, 3);
  assert.strictEqual(A.ch.had, 3);
  assert.ok(!A.rows.some((r) => r.k === "bonus" && r.key === "bonusCh"), "déjà 3 bonus de même valeur : rien de plus");
});
// 4.100.3 (Yann, recette 4/12) : la frise de la poule disait +20 / +40 / +50, « Si tu gagnes tes 3 matchs » +55. Les deux étaient justes,
// mais chaque case de la frise comptait le bonus championnat, qui ne compte qu'une fois (quota des 3 sur 12 mois). Les cases donnent
// maintenant la victoire seule, sans bonus ; le bonus et le total (le même calcul que la carte, trAllWin) sont dits une fois dessous.
function loadNote(ms, rank) {
  const cur = E.idx(rank), opts = { today: new Date(TODAY) };
  const ctx = () => ({ cur: cur, sex: "H", opts: opts, proj: E.project(ms, cur, "H", opts) });
  const T = { normRank: (r) => String(r || "").trim() };
  return new Function("E", "T", "ctx", "today", "allMatches", "rkOn", "trNm", "var TR_KIND = 'champ', TR_COMP = 'Indivs';" + "var lab = E.label;" + grab("stakeOf") + grab("stakeDiff") + grab("winGain") + grab("trAllWin") + grab("gainVs") + grab("poolBonusNote") + "return { note: poolBonusNote, all: trAllWin, gainVs: gainVs };")(
    E, T, ctx, () => new Date(TODAY), () => ms, (x) => x.rank, (n) => n);
}
test("frise de la poule : la case = la victoire sans bonus ; bonus et total dits une seule fois, comme la carte", () => {
  const ms = joueur().concat(["2026-01-10", "2026-02-10"].map((d, i) => ({ id: "c" + i, date: d, result: "V", oppRank: "15/3", kind: "champ", comp: "Indivs", score: "6-4 6-4" })));
  const F = loadNote(ms, "15/2"), t = poule(["30", "15/4", "15/3"]), A = F.all(t);
  const o = E.idx("15/3"), seule = F.gainVs(o, "tournoi"), avec = F.gainVs(o, "champ");
  assert.ok(avec > seule, "le bonus championnat est bien hors de la case");
  const html = F.note(t), bon = E.BAREME.champ(E.project(ms, E.idx("15/2"), "H", { today: new Date(TODAY) }).next.calc).par;
  assert.ok(html.includes("+" + bon + " de bonus championnat"), html);
  assert.ok(html.includes("prochaine victoire seulement"), html);
  assert.ok(html.includes("+" + A.gain + " pts</b> en tout"), html);
});
// 4.100.3 : une victoire simulée en indivs seniors+ prend le bonus plafonné à 15, comme « Si tu gagnes tes N matchs » (le nom de l'épreuve suit)
test("simulateWin : le bonus des indivs seniors+ est plafonné comme dans le bilan", () => {
  const ms = joueur(), cur = E.idx("15/2"), o = { today: new Date(TODAY), kind: "champ" };
  const plein = E.simulateWin(ms, cur, "H", E.idx("30"), o).gain, sen = E.simulateWin(ms, cur, "H", E.idx("30"), Object.assign({ comp: "Indivs +35 ans" }, o)).gain;
  assert.ok(sen <= 15 && sen < plein, plein + " / " + sen);
});
