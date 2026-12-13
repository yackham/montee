// 4.99.0 (Yann, 4/12/2026) : le coup du jour (coups.js) et « Pas encore sur Ten'Up » (app.js)
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
require("../web/coups.js");
const C = globalThis.COUPS;

test("scénarios : complets, 8 thèmes, ids uniques, au moins 8 par thème", () => {
  const ids = new Set();
  C.LIST.forEach((s) => {
    assert.ok(!ids.has(s.id), "id en double " + s.id); ids.add(s.id);
    assert.ok(C.TH.some((t) => t[0] === s.th), "thème " + s.id);
    assert.strictEqual(s.ch.length, 3, "3 choix " + s.id); assert.ok(s.ok >= 0 && s.ok < 3, "bonne réponse " + s.id);
    assert.ok(s.q && s.rule && Array.isArray(s.ctx) && Array.isArray(s.tg), "texte " + s.id);
    if (s.cv && s.cv.t === "srv") assert.ok(["eg", "av"].includes(s.cv.side) && ["ext", "corps", "t"].includes(s.cv.ok), "court " + s.id);
    assert.ok(!s.cv || s.cv.t === "srv", "ancien terrain fixe " + s.id); // 4.153.0 : les points sont des scènes animées (sc)
    if (s.sc) { assert.ok(s.sc.me && s.sc.hi && s.sc.k && s.sc.k.length, "scène " + s.id); assert.strictEqual((s.sc.mc || []).length, s.ch.length, "un mini-terrain par choix " + s.id);
      s.sc.k.forEach(function (k) { assert.ok(/^[mh]$/.test(k[0]) && k[1].length === 2, "coup " + s.id); }); }
  });
  C.TH.forEach((t) => assert.ok(C.LIST.filter((s) => s.th === t[0]).length >= 8, t[1]));
});

test("gaucher : extérieur côté égalité, T côté avantage (sur son revers)", () => {
  const eg = C.BY.s1, av = C.BY.s2;
  assert.strictEqual(eg.cv.side, "eg"); assert.strictEqual(eg.cv.ok, "ext"); assert.match(eg.ch[eg.ok], /ext/i);
  assert.strictEqual(av.cv.side, "av"); assert.strictEqual(av.cv.ok, "t"); assert.match(av.ch[av.ok], /\bT\b/);
});

test("le coup du jour : le même toute la journée, tiré de l'adversaire, jamais revu dans les 45 jours", () => {
  const a = C.pick("2026-12-04", [], ["G"]), b = C.pick("2026-12-04", [], ["G"]);
  assert.strictEqual(a.id, b.id); assert.ok(a.tg.includes("G"), "un coup de gaucher en priorité");
  const log = [{ d: "2026-12-01", id: a.id, ok: true }];
  assert.notStrictEqual(C.pick("2026-12-04", log, ["G"]).id, a.id);
  assert.strictEqual(C.pick("2027-02-20", log, ["G"]).tg.includes("G"), true);
  const all = C.LIST.map((s) => ({ d: "2026-12-03", id: s.id, ok: true }));
  assert.ok(C.pick("2026-12-04", all, []), "tout vu : on recommence");
});

test("pas deux jours de suite le même thème, à déclencheurs égaux", () => {
  const log = []; let d = new Date("2026-12-01T12:00:00Z");
  for (let i = 0; i < 20; i++) { const iso = d.toISOString().slice(0, 10), s = C.pick(iso, log, []); if (log.length) assert.notStrictEqual(C.BY[log[log.length - 1].id].th, s.th, iso); log.push({ d: iso, id: s.id, ok: true }); d = new Date(d.getTime() + 864e5); }
});

test("carnet du mois : un coup juste compte une fois, thème maîtrisé à 4", () => {
  const srv = C.LIST.filter((s) => s.th === "srv").slice(0, 5);
  const log = srv.map((s, i) => ({ d: "2026-12-0" + (i + 1), id: s.id, ok: i !== 4 })).concat([{ d: "2026-12-09", id: srv[0].id, ok: true }, { d: "2026-11-30", id: C.BY.r1.id, ok: true }]);
  const M = C.month(log, "2026-12");
  assert.strictEqual(M.n, 4); assert.strictEqual(M.by.srv, 4); assert.strictEqual(M.done, 1); assert.ok(!M.by.ret, "novembre ne compte pas");
});

// ---------- Pas encore sur Ten'Up : la règle « vraiment pas publié » ----------
const app = fs.readFileSync(path.join(root, "web/app.js"), "utf8");
const blk = app.match(/  function tzGenre\(name\) \{[\s\S]*?\n  function tzPrev\(\) \{/)[0].replace(/\n  function tzPrev\(\) \{$/, "");
const ctx = { E: { iso: (d) => d.toISOString().slice(0, 10), parseDate: (s) => new Date(s + "T12:00:00Z") }, tzEp: (t) => !/JEUNES|DAMES/i.test(t.name) };
vm.createContext(ctx); vm.runInContext(blk + ";this.tzGenre=tzGenre;this.tzPrevCalc=tzPrevCalc;", ctx);

test("genres de tournoi", () => {
  const g = ctx.tzGenre;
  assert.strictEqual(g("INDIVIDUELS HIVER"), "poule"); assert.strictEqual(g("Tournoi interne du club"), "interne");
  assert.strictEqual(g("Galaxie tennis orange"), "galaxie"); assert.strictEqual(g("Tournoi jeunes 11-12 ans"), "jeunes");
  assert.strictEqual(g("Open seniors +45"), "seniorsplus"); assert.strictEqual(g("Open d'hiver"), "open"); assert.strictEqual(g("TMC NC à 30/1"), "open");
});

test("pas encore publié = aucune édition du même genre dans le même club sur 12 mois ; publié plus tard = compté à part", () => {
  const prev = [
    { id: "1", name: "Open d'hiver", cc: "A", club: "TC A", from: "2025-12-20", km: 5 },
    { id: "2", name: "Open de janvier", cc: "B", club: "TC B", from: "2026-01-10", km: 8 },
    { id: "3", name: "Open de la Galette", cc: "C", club: "TC C", from: "2026-01-20", km: 12 },
    { id: "4", name: "INDIVIDUELS", cc: "D", club: "D", from: "2026-01-05", km: 3 },
    { id: "5", name: "Tournoi jeunes", cc: "E", club: "E", from: "2026-01-05", km: 3 },
    { id: "6", name: "Open seniors +45", cc: "A", club: "TC A", from: "2026-01-02", km: 5 },
    { id: "7", name: "Open loin", cc: "F", club: "TC F", from: "2026-01-02", km: 60 },
  ];
  const fut = [
    { id: "11", name: "Open d'hiver 2026", cc: "A", club: "TC A", from: "2026-12-19", km: 5 }, // déjà dans ta période
    { id: "12", name: "Open de janvier", cc: "B", club: "TC B", from: "2027-03-14", km: 8 }, // publié, mais après ta période
    { id: "13", name: "TMC", cc: "C", club: "TC C", from: "2027-01-05", km: 12, }, // même club, même genre (open) : publié
  ];
  fut[2].name = "Tournoi seniors +45"; // finalement un autre genre : le TC C n'a pas d'open publié
  const R = ctx.tzPrevCalc(prev, fut, 30, "2027-01-29");
  assert.strictEqual(R.soon.map((x) => x.id).join(), "6,3"); // le +45 du TC A et l'open du TC C ; pas le 7 (liste coupée à 12 km)
  assert.strictEqual(R.later.map((x) => x.id).join(), "12");
  assert.strictEqual(R.soon[1].exp, "2027-01-19"); // même jour de la semaine, un an plus tard
});

test("avant-match : 5 situations de thèmes différents, tirées de lui ; inconnu = lire le jeu d'abord, rien de propre à un autre profil", () => {
  const k = C.plan("2026-12-04", [], ["G", "bh1", "srv+"]);
  assert.strictEqual(k.length, 5); assert.strictEqual(new Set(k.map((s) => s.th)).size, 5);
  assert.ok(k[0].tg.includes("G"), "service contre un gaucher en premier");
  const u = C.plan("2026-12-04", [], ["inc"], "l2");
  assert.strictEqual(u[0].th, "lec"); assert.notStrictEqual(u[0].id, "l2", "pas le coup du jour");
  u.forEach((s) => assert.ok(!s.tg.length || s.tg.includes("inc"), "situation hors sujet : " + s.id));
});

// 4.155.1 (Yann, 13/12/2026 : « si je me décale comme sur l'illustration je prends que dalle en coup droit ») :
// au retour côté égalité, se décaler pour tout prendre en coup droit = vers le T (côté revers) pour un droitier, vers le couloir pour un gaucher
test("l2 : « tout prendre en coup droit » se décale du côté du revers", () => {
  const s = C.LIST.find((x) => x.id === "l2"), a = s.sc.mc[0];
  assert.ok(/coup droit/.test(s.ch[0]));
  assert.ok(a.me[0] < 0.55, "droitier : décalé vers le T, pas vers le couloir");
  assert.ok(a.op[1][0] > 1, "droitier : son service extérieur lui échappe");
  assert.ok(a.G && a.G.me[0] > 1 && a.G.op[1][0] <= 0.55, "gaucher : en miroir, son service au T lui échappe");
  assert.ok(s.sc.me[0] > 0.5, "retour côté égalité = ton demi-court droit");
});
test("mini-terrains : la variante gaucher (mc.G) est appliquée dans app.js", () => {
  const app = fs.readFileSync(path.join(root, "web/app.js"), "utf8");
  assert.ok(/if \(c\.G && myGame\(\)\.hand === "G"\) c = Object\.assign\(\{\}, c, c\.G\)/.test(app));
});
