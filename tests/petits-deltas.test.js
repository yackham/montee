// 4.186.0 (Yann et Davy, 21/12/2026) : la revue des petits deltas, lot « bugs » (noms d'exemple génériques).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const E = require("../web/engine.js");
const src = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const fn = n => { const i = src.indexOf("  function " + n + "("); let d = 0; for (let k = src.indexOf("{", i); k < src.length; k++) { if (src[k] === "{") d++; else if (src[k] === "}" && !--d) return src.slice(i, k + 1); } };

test("WO tapé comme score : vrai forfait, sans points ni bonus, poule comprise", () => {
  const S = { matches: ["WO", "w.o.", "Forfait"].map((s, i) => ({ id: "m" + i, date: "2026-12-1" + i, oppRank: "15/4", result: "V", score: s, wo: false, kind: "champ" })).concat({ id: "m9", date: "2026-12-05", oppRank: "15/4", result: "V", score: "6-4 6-2", kind: "champ" }),
    tours: [{ pool: [{ id: "p1", res: "V", twin: "m0", pts: 80 }, { id: "p2", res: "V", score: "WO", pts: 60 }, { id: "p3", res: "V", score: "6-4 6-2", twin: "m9", pts: 60 }] }] };
  assert.ok(E.woFix(S) >= 3);
  assert.deepStrictEqual(S.matches.map(m => !!m.wo), [true, true, true, false]);
  assert.strictEqual(E.champBonuses(S.matches, E.idx("15/4")).length, 1, "un seul bonus : le match joué");
  assert.deepStrictEqual(S.tours[0].pool.map(r => [!!r.wo, r.pts]), [[true, 0], [true, 0], [false, 60]]);
  assert.strictEqual(E.woFix(S), 0, "une seule fois");
});

test("correspondants : la 2e équipe du club dans le même championnat est lue, un relevé sans correspondant n'efface rien", async () => {
  const cor = { n: "Marc Girard", tel: "0600000000", mail: "" }, now = Date.now(); let asked = [];
  const S = { tenup: { linked: true }, tmInfo: { 50: { at: now, T: { 1: { lieu: {}, cor, at: now } } } } }, UI = {}, NATIVE = true;
  const offline = () => false, route = () => "", render = () => {}, save = () => {};
  let out = { 11: { lieu: {}, cor }, 12: { lieu: {}, cor: null } };
  const tenupQuery = (k, a) => { asked.push(a.ids); return Promise.resolve({ at: Date.now(), T: out }); };
  const A = eval(["tmInfoOf", "tmInfoOld", "tmInfoLoad", "tmCorHid"].map(fn).join("\n") + ";({tmInfoLoad,tmInfoOf,tmCorHid})");
  A.tmInfoLoad({ cid: "50~1", teams: [{ id: 1 }] }); assert.strictEqual(asked.length, 0, "relevé récent : rien à relire");
  const c2 = { cid: "50~11", teams: [{ id: 11 }, { id: 12 }] };
  A.tmInfoLoad(c2); await null; await null; assert.deepStrictEqual(asked, [[11, 12]]);
  assert.strictEqual(S.tmInfo[50].T[11].cor.n, "Marc Girard"); assert.ok(S.tmInfo[50].T[1], "la 1re poule reste");
  A.tmInfoLoad(c2); assert.strictEqual(asked.length, 1, "pas de boucle");
  out = { 11: { lieu: {}, cor: null }, 12: { lieu: {}, cor: null } }; A.tmInfoLoad(c2, true); await null; await null;
  assert.strictEqual(S.tmInfo[50].T[11].cor.n, "Marc Girard", "session expirée : on garde celui qu'on connaît"); assert.strictEqual(A.tmCorHid(c2), false);
});

test("sondage : une date absente ou coupée sur la capture reste « ? »", () => {
  const U = [{ id: "a" }, { id: "b" }, { id: "c" }], UI = { kpVo: { id: "1", n: 1, seen: { p1: { nm: "x", o: { a: true } }, p2: { nm: "y", o: { none: true } }, p3: { nm: "z", o: { b: true } } }, opts: { a: { n: 1, ok: true }, b: { n: 3, ok: false } } } };
  const kpPollU = () => U, kpVoWho = (c, k) => k, R = eval(fn("kpVoRes") + ";kpVoRes")({ id: 1 });
  assert.deepStrictEqual(R.out.p1.v, { a: 1 }); assert.deepStrictEqual(R.out.p2.v, { a: 0, b: 0, c: 0 }); assert.deepStrictEqual(R.out.p3.v, { a: 0, b: 1 });
});

test("mois offert : la réponse du store passe devant, et plus jamais à un ancien abonné", () => {
  { const f = new Function("S", fn("supTrial") + ";return supTrial('plus_saison')"); assert.strictEqual(f({}), true); assert.strictEqual(f({ supEver: 1 }), false); assert.strictEqual(f({ supTri: { plus_saison: false } }), false); assert.strictEqual(f({ supEver: 1, supTri: { plus_saison: true } }), true); }
  assert.ok(!/ml-s\\">· 1 mois offert<\/span>", "Essayer/.test(src));
});

test("la notification du quiz ouvre le quiz", () => {
  assert.ok(/title: "Le quiz du jour".*montee:\/\/open\/quiz/.test(src)); assert.ok(/case "quiz": location\.hash = "#\/\?qz=1"/.test(src));
});
