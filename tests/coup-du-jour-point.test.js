// 4.191.0 (Yann, 22/12/2026) : le coup du jour se joue. Chaque réponse a sa suite (points.js), juste au sens du tennis ; et le jeu contre Ace (COUPS.game)
const test = require("node:test"), assert = require("node:assert");
require("../web/coups.js"); require("../web/points.js");
const C = globalThis.COUPS, P = globalThis.POINTS, L = C.LIST.filter((s) => s.sc || (s.cv && s.cv.t === "srv"));
const inX = (x) => x >= 0 && x <= 1, all = (f) => L.forEach((s) => s.ch.forEach((_, i) => { f(s, i, P.play(s, i, false), s.id + " " + "ABC"[i]); f(s, i, P.play(s, i, true), s.id + " " + "ABC"[i] + " (gaucher)"); }));

test("chaque situation avec un court se joue, pour ses 3 réponses, avec une explication", () => {
  assert.strictEqual(L.length, 28);
  L.forEach((s) => { assert.ok(P.has(s.id), s.id); assert.strictEqual(P.P[s.id].c.length, 3, s.id); P.P[s.id].c.forEach((c) => assert.ok(c.p.length > 30 && c.p.length < 135 && !/—/.test(c.p), s.id + " : " + c.p)); });
  Object.keys(P.P).forEach((id) => assert.ok(C.BY[id], "situation inconnue " + id));
});

test("la bonne réponse gagne le point, une mauvaise le perd : par le dernier coup ou par la faute de l'autre", () => {
  all((s, i, T, n) => {
    const last = T.hits[T.hits.length - 1], im = T.im, net = Math.abs(im[1] - 0.5) < 0.02, dans = inX(im[0]) && im[1] >= 0 && im[1] <= 1, faute = net || !dans;
    if (!faute) assert.ok(last.w === "m" ? im[1] < 0.5 : im[1] > 0.5, n + " : la balle finit chez celui qui l'a frappée");
    assert.strictEqual((last.w === "m") !== faute, i === s.ok, n + " : l'issue ne correspond pas à la réponse");
    assert.ok(T.end - T.tq < 7, n + " : trop long"); assert.ok(T.dur > T.end, n);
  });
});

test("les services tombent dans le bon carré, et la zone A/B/C est celle où tombe la balle", () => {
  L.filter((s) => s.cv).forEach((s) => {
    const zs = P.P[s.id].c.map((c) => c.z); assert.deepStrictEqual(zs.slice().sort(), ["corps", "ext", "t"], s.id);
    P.P[s.id].c.forEach((c) => { const b = c.s[0][1]; if (b === "net") return; assert.ok(b[1] > 0.27 && b[1] < 0.5, s.id + " : hors du carré"); const eg = s.cv.side === "eg", k = eg ? b[0] : 1 - b[0]; assert.ok(k >= 0 && k <= 0.5, s.id + " : mauvais côté"); assert.strictEqual(k < 0.17 ? "ext" : k < 0.34 ? "corps" : "t", c.z, s.id); });
  });
  all((s, i, T, n) => { if (s.th !== "ret" && s.id !== "l2") return; const c = P.P[s.id].c[i]; if (!c.re) return; const k = (c.G && /gaucher/.test(n) ? c.G.s : c.s)[0]; assert.ok(k[1][1] > 0.5 && k[1][1] < 0.73, n); assert.ok(s.sc.me[0] > 0.5 ? k[1][0] >= 0.5 : k[1][0] <= 0.5, n + " : pas dans ton carré"); });
});

test("rien ne saute : balle et joueurs avancent sans téléportation, chacun reste de son côté du filet", () => {
  all((s, i, T, n) => {
    let pb = null, ph = null, pm = null;
    for (let t = 0; t < T.dur; t += 0.02) {
      const b = P.ball(T, t), h = P.at(T.h, t), m = P.at(T.m, t); assert.ok(h[1] < 0.5 && m[1] > 0.5, n + " traverse le filet à " + t);
      if (b && pb) assert.ok(Math.hypot(b[0] - pb[0], b[1] - pb[1]) < 0.09, n + " : la balle saute à " + t.toFixed(2)); if (b) assert.ok(b[2] > -0.5, n);
      if (ph) assert.ok(Math.hypot(h[0] - ph[0], (h[1] - ph[1])) < 0.12 && Math.hypot(m[0] - pm[0], m[1] - pm[1]) < 0.12, n + " : un joueur saute à " + t.toFixed(2)); pb = b; ph = h; pm = m;
    }
  });
});

test("le revers annoncé est bien un revers (gaucher à droite de l'écran = coup droit, droitier = revers)", () => {
  const side = (id, i) => { const T = P.play(C.BY[id], i, false), h = T.hits.filter((x) => x.w === "h")[0]; return (h.f === 1) === C.BY[id].tg.includes("G") ? "cd" : "rv"; };
  [["s1", 0, "rv"], ["s1", 1, "cd"], ["s1", 2, "cd"], ["s2", 0, "cd"], ["s2", 1, "cd"], ["s2", 2, "rv"], ["s3", 1, "rv"], ["s3", 2, "cd"], ["s4", 0, "cd"], ["s9", 0, "rv"], ["s9", 1, "cd"], ["s9", 2, "rv"], ["r2", 1, "rv"], ["r2", 2, "cd"], ["r8", 0, "cd"], ["r8", 1, "rv"], ["r8", 2, "cd"], ["l3", 0, "cd"], ["l3", 1, "rv"], ["l4", 0, "rv"], ["l4", 1, "rv"], ["l4", 2, "cd"]]
    .forEach((x) => assert.strictEqual(side(x[0], x[1]), x[2], x[0] + " " + "ABC"[x[1]]));
});

test("le jeu contre Ace : 15, 30, 40, égalité, avantage ; un jour sauté ne change rien ; tie-break et avant-match à part", () => {
  const g = (str, ex) => C.game(str.split("").map((c, i) => Object.assign({ d: "2026-12-" + String(i + 1).padStart(2, "0"), id: "s1", ok: c === "1" }, ex)), "2026-12");
  assert.deepStrictEqual(g(""), { me: "0", ace: "0", won: "", gp: "", gm: 0, ga: 0 });
  assert.strictEqual(g("110").me + g("110").ace, "3015");
  assert.strictEqual(g("1110").gp, "me"); assert.strictEqual(g("0001").gp, "ace");
  assert.deepStrictEqual([g("111000").me, g("111000").ace, g("111000").gp], ["40", "40", ""]);
  assert.strictEqual(g("1110001").me, "Av."); assert.strictEqual(g("1110001").gp, "me"); assert.strictEqual(g("11100010").me, "40");
  const w = g("1111"); assert.deepStrictEqual([w.won, w.me, w.gm, w.ga], ["me", "0", 1, 0]); assert.strictEqual(g("11111").won, "", "le jeu suivant a commencé"); assert.strictEqual(g("00001111").gm + "-" + g("00001111").ga, "1-1");
  assert.strictEqual(g("1111", { tb: 1 }).gm, 0); assert.strictEqual(g("1111", { am: 1 }).gm, 0);
  const jours = ["2026-12-01", "2026-12-09", "2026-12-20"].map((d) => ({ d, id: "s1", ok: true })); assert.strictEqual(C.game(jours, "2026-12").me, "40", "les jours sautés ne coûtent rien");
  assert.strictEqual(C.game([1, 2, 3, 4].map((d) => ({ d: "2026-11-0" + d, id: "s1", ok: true })), "2026-12").gm, 0, "les jeux d'un autre mois ne comptent pas dans celui-ci");
});

test("le score, le côté et la suite du point sont possibles (retour d'un testeur : « 30-40, côté égalité »)", () => {
  const N = ["0", "15", "30", "40"], aft = (a, b, w) => { if (w) a++; else b++; if (a > 3 && b < 3) return "jeu"; if (b > 3 && a < 3) return "jeu"; if (a >= 3 && b >= 3) return a === b ? "Égalité" : "av"; return N[a] + "-" + N[b]; };
  C.LIST.forEach((s) => {
    const sc = s.ctx.find((c) => /^(0|15|30|40)-(0|15|30|40)$/.test(c)); const dit = s.ctx.find((c) => /^Côté (égalité|avantage)/.test(c)), q = (s.q.match(/\b(0|15|30|40)-(0|15|30|40)\b/) || [])[0];
    const side = s.cv && s.cv.side ? s.cv.side : null; if (dit && side) assert.strictEqual(/égalité/.test(dit), side === "eg", s.id + " : le terrain n'est pas du côté annoncé");
    if (sc && q) assert.strictEqual(q, sc, s.id + " : la question et la pastille n'ont pas le même score");
    if (!sc) return; const [a, b] = sc.split("-").map((x) => N.indexOf(x)), eg = (a + b) % 2 === 0;
    if (dit) assert.strictEqual(/égalité/.test(dit), eg, s.id + " : " + sc + " ne se joue pas " + dit);
    if (side) assert.strictEqual(side === "eg", eg, s.id + " : " + sc + " dessiné du mauvais côté");
    const pz = P.P[s.id] && P.P[s.id].pz; if (!pz || pz[0] !== sc) return;
    [1, 2].forEach((k) => { const ok = [true, false].some((w) => { const r = aft(a, b, w); return pz[k] === r || r === "jeu" || r === "av"; }); assert.ok(!pz[k] || ok, s.id + " : de " + sc + " à " + pz[k]); });
  });
});
