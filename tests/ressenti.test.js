// Montée 4.79.0 : le ressenti au changement de côté (play.js feelCue / feelFollow / feelAfter), le même calcul sur la montre et le téléphone.
const test = require("node:test"), assert = require("node:assert");
const P = require("../web/play.js");

test("dur et mené : le trou en chiffres, puis une consigne selon qui sert", () => {
  const r = P.feelCue("t", { won: 2, n: 10, a: 1, b: 2, me: false });
  assert.strictEqual(r.t, "2 points sur 10 : un trou.");
  assert.match(r.s, /retour au centre/);
  assert.match(P.feelCue("t", { won: 1, n: 4, u: "jeux", me: true }).s, /1re au corps/);
});

test("dur à un score serré : la pression ; dur deux fois de suite : on remet à zéro", () => {
  assert.match(P.feelCue("t", { tight: true, a: 5, b: 5, won: 1, n: 9 }).t, /pression, normal à 5-5/);
  assert.strictEqual(P.feelCue("t", { prev: "t", tight: true }).ey, "Dur, encore");
});

test("à plat : cardio haut ou match long = boire ; sinon l'énergie dans la tête", () => {
  const r = P.feelCue("f", { bpm: 171, mins: 92 });
  assert.strictEqual(r.t, "Cardio à 171, 1 h 32 de match.");
  assert.match(r.s, /Bois/);
  assert.match(P.feelCue("f", { bpm: 140, mins: 40 }).s, /Petits sauts/);
});

test("bien : devant = le piège du relâchement ; mené = c'est lui qui prend ses points", () => {
  assert.strictEqual(P.feelCue("b", { won: 8, n: 9, a: 3, b: 2 }).t, "8 points sur 9, tu es dedans.");
  assert.match(P.feelCue("b", { behind: true, il: "elle" }).t, /c'est elle qui prend/);
});

test("au changement d'après : ce qui a suivi la touche", () => {
  assert.strictEqual(P.feelFollow("t", 8, 9).t, "8 points sur 9. Ta routine marche.");
  assert.strictEqual(P.feelFollow("b", 3, 11).ok, false);
  assert.strictEqual(P.feelFollow("t", 0, 0), null);
});

test("après le match (téléphone, jeux) : les 4 jeux d'avant et d'après chaque touche", () => {
  const m = { gl: { f: 0, fmt: "3", s: [{ g: "1011110010" }, { g: "001" }] } };
  const F = P.feelAfter(["t|1|1-1", "b|1|6-4"], m);
  assert.strictEqual(F.u, "jeux");
  assert.deepStrictEqual(F.rows[0].aft, { won: 4, n: 4 }); // jeux 3 à 6 du 1er set : 1111
  assert.deepStrictEqual(F.rows[0].bef, { won: 1, n: 2 });
  assert.strictEqual(F.rows[1].aft.n, 3); // fin de set : les jeux du set suivant
  assert.deepStrictEqual(F.tot, { won: 7, n: 13 });
});

test("après le match (montre, points) : les points des 2 jeux d'après", () => {
  // 1er jeu : 4 points pour toi ; 2e jeu : 4 points pour lui ; 3e jeu : 4-2 pour toi
  const ev = "mmmm" + "llll" + "mlmlmm";
  const F = P.feelAfter(["t|1|1-1"], { wev: ev, wsrv: 0, wfmt: "full" });
  assert.strictEqual(F.u, "points");
  assert.deepStrictEqual(F.rows[0].aft, { won: 4, n: 6 });
  assert.deepStrictEqual(F.rows[0].bef, { won: 4, n: 8 });
});
