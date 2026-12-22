// 4.205.0 (Yann, 22/12) : peser moins sur Ten'Up. Au premier refus, les lectures automatiques s'arrêtent (6 h, puis 24 h ; 1 h s'il est en panne) ;
// « Actualiser » lit toujours. On fait tourner le vrai code (app.js, tenup.js) sur un faux Ten'Up : aucun appel réel.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const APP = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8"), T = require("../web/tenup.js");
const H = 36e5, NOW = Date.now();

// ---- La file et la pause, dans l'app ----
function app(answer) {
  const a = APP.indexOf("  var TQ_Q = ["), b = APP.indexOf("  // Onglet Joueurs : une barre de recherche", a);
  assert.ok(a > 0 && b > a);
  let tap; const S = { tenup: {}, scout: {} }, sent = [];
  const Tenup = { query: (o) => { sent.push(o); return Promise.resolve({ data: answer(sent.length) }); } };
  const api = new Function("document", "S", "SK", "SP", "NATIVE", "Tenup", "T", "SC_V", "save", "tenupFail", "kidCur",
    APP.slice(a, b) + "; return { tenupQuery, tuHold, tuHoldSet, tuHoldClear, tuBlocked, scPastOk, ago: function (ms) { TQ_USER = Date.now() - ms; } };")(
    { addEventListener: (k, f) => { if (k === "click") tap = f; } }, S, null, null, true, Tenup, T, 1, () => {}, () => {}, () => null);
  return Object.assign(api, { S, sent, tap: () => tap() });
}
const REFUS = "MONTEE-ERR refus : 429", OK = "MONTEE1{\"list\":[]}", tick = () => new Promise((r) => setTimeout(r, 5));

test("un refus arrête les lectures automatiques : plus rien ne part vers Ten'Up", async () => {
  const A = app(() => REFUS);
  assert.ok((await A.tenupQuery("player", { id: "1" })).hold);
  assert.ok(A.tuHold());
  for (const id of ["2", "3", "4"]) assert.match((await A.tenupQuery("player", { id })).error, /limite les lectures/);
  assert.equal(A.sent.length, 1);
});

test("pendant la pause, une lecture que tu demandes part toujours, une seule fois par toucher", async () => {
  const A = app(() => REFUS);
  await A.tenupQuery("player", { id: "1" }); const until = A.S.tenup.hold.until;
  await tick(); A.tap();
  await A.tenupQuery("player", { id: "2" }); assert.equal(A.sent.length, 2, "ton toucher lit");
  await A.tenupQuery("player", { id: "3" }); assert.equal(A.sent.length, 2, "refusé : la suite du même toucher s'arrête");
  assert.equal(A.S.tenup.hold.until, until, "ton essai n'allonge pas la pause");
  await tick(); A.tap();
  await A.tenupQuery("player", { id: "4" }); assert.equal(A.sent.length, 3, "un nouveau toucher relit");
});

test("si Ten'Up répond à ta lecture, la pause est levée pour tout", async () => {
  const A = app((n) => n === 1 ? REFUS : OK);
  await A.tenupQuery("player", { id: "1" }); await tick(); A.tap();
  assert.ok(!(await A.tenupQuery("player", { id: "2" })).error);
  assert.equal(A.tuHold(), null);
  A.ago(6e4); await A.tenupQuery("player", { id: "3" }); assert.equal(A.sent.length, 3);
});

test("« Actualiser » lit même pendant la pause, dans la vraie fonction de lecture", async () => {
  const a = APP.indexOf("    var ask = pull || !quiet; if (ask) TQ_USER"); assert.ok(a > 0, "nativeRefresh : le toucher passe avant la pause");
  assert.match(APP.slice(a, a + 500), /else if \(tuHold\(\)\) return Promise\.resolve\(\)/);
  assert.match(APP.slice(a, a + 500), /tuBlocked\(ask\) \? \{ data: "MONTEE-ERR pause" \} : Tenup\.refresh/);
  const A = app(() => OK); A.S.tenup.hold = { at: NOW - 1000, why: "refus", n: 1, until: NOW + 6 * H }; A.ago(0);
  assert.equal(A.tuBlocked(true), false); assert.equal(A.tuBlocked(false), true);
});

test("durées : 6 h, puis 24 h si le refus revient, 1 h si Ten'Up est en panne", () => {
  const A = app(() => OK), h = () => Math.round((A.S.tenup.hold.until - Date.now()) / H);
  A.tuHoldSet("refus"); assert.equal(h(), 6);
  A.S.tenup.hold.until = Date.now() - 1; assert.equal(A.tuHold(), null, "fini : ça repart tout seul");
  A.tuHoldSet("refus"); assert.equal(h(), 24);
  A.tuHoldClear(); A.tuHoldSet("lent"); assert.equal(h(), 1);
  A.tuHoldSet("refus"); assert.equal(h(), 6, "un refus après une panne = premier refus");
});

test("les saisons passées d'un joueur ne sont redemandées qu'une fois par semaine", async () => {
  const A = app(() => OK), run = async (pastAt) => { A.S.scout = { 5: { pv: 1, pastAt } }; await A.tenupQuery("player", { id: "5" }); return /"np":1/.test(A.sent.pop().script); };
  assert.equal(await run(Date.now() - H), true);
  assert.equal(await run(Date.now() - 8 * 24 * H), false);
  assert.equal(await run(0), false);
});

// ---- Les scripts, sur un faux Ten'Up ----
function tenup(status) {
  const urls = [], store = {};
  const body = (u) => /palmares/.test(u) ? { matchs: [{ date: "2026-11-20", victoireUtilisateur: true, adversaires: [{ prenom: "Thomas", nom: "MARTIN", classementLibelle: "15/2" }], sets: [] }] }
    : /profil-joueur/.test(u) ? { prenom: "Julien", nom: "MOREAU", numeroLicence: "1234567A", idCrm: 42, classementTennis: { dernierClassement: { libelle: "15/1" } } } : {};
  const fetch = async (u) => { urls.push(String(u)); const s = status(urls.length, String(u)); return { ok: s < 300, status: s, headers: { get: () => "application/json" }, json: async () => (s < 300 ? body(u) : {}), text: async () => JSON.stringify(s < 300 ? body(u) : {}) }; };
  const c = { fetch, setTimeout, clearTimeout, console, location: { origin: "https://tenup.fft.fr", hostname: "tenup.fft.fr", pathname: "/" }, document: { title: "", documentElement: { innerHTML: "" }, body: { innerText: "", innerHTML: "" }, cookie: "", querySelectorAll: () => [], querySelector: () => null },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } } };
  c.window = c; c.self = c; vm.createContext(c);
  return { urls, store, run: async (s) => { const n = urls.length, r = String(await vm.runInContext("(async function () {\n" + s + "\n})()", c)); return { r, n: urls.length - n }; } };
}
const FOL = Array.from({ length: 14 }, (_, i) => ({ id: String(100 + i), hit: { id: String(100 + i) } }));
const bg = (fol, O) => T.nativeScriptBg("1234567A", "42", null, fol, O);

test("app fermée : au premier refus, le script s'arrête et le passage suivant ne demande rien", async () => {
  const N = tenup(() => 429), a = await N.run(bg(FOL, { own: NOW }));
  assert.equal(a.n, 1, N.urls.join("\n"));
  assert.match(a.r, /refus/);
  assert.ok(Math.abs(+N.store.montee_bg_until - NOW - 6 * H) < 6e4);
  const b = await N.run(bg(FOL, { own: NOW })); assert.equal(b.n, 0); assert.match(b.r, /rien à lire \[next:\d+\]/);
  N.store.montee_bg_until = "1"; await N.run(bg(FOL, { own: NOW }));
  assert.ok(+N.store.montee_bg_until - NOW > 23 * H, "2e refus : 24 h");
});

test("app fermée : une pause décidée dans l'app est respectée", async () => {
  const N = tenup(() => 200);
  assert.equal((await N.run(bg(FOL, { until: NOW + H }))).n, 0);
});

test("lecture à l'ouverture et fiche : le refus arrête tout de suite", async () => {
  for (const s of [T.nativeScript("1234567A", "42", null), T.queryScript("player", { id: "7", nom: "MARTIN", prenom: "Thomas" })]) {
    const N = tenup(() => 429), a = await N.run(s);
    assert.ok(a.n <= 3 && a.n >= 1, a.n + " demandes"); assert.match(a.r, /^MONTEE-ERR refus/);
  }
});

test("pas connecté (401) n'est pas un refus", async () => {
  const a = await tenup(() => 401).run(T.nativeScript("1234567A", "42", null));
  assert.doesNotMatch(a.r, /refus/);
});

test("rythme app fermée : ton palmarès 1 fois par jour, poule 8 h, suivis 12 h", () => {
  const P = (o) => T.bgPlan(Object.assign({ now: NOW }, o));
  let p = P({ own: NOW - 5 * H }); assert.equal(p.own, false); assert.equal(p.next, NOW + 19 * H);
  assert.equal(P({ own: NOW - 24 * H }).own, true);
  p = P({ own: NOW - H, pool: NOW - 8 * H, nPool: 3, fol: NOW - 8 * H, nFol: 2 }); assert.deepEqual([p.own, p.pool, p.fol], [false, true, false]);
  assert.equal(P({ own: NOW - H, fol: NOW - 12 * H, nFol: 2 }).fol, true);
  assert.equal(P({ own: 0, until: NOW + H }).stop, 1);
});

test("un match prévu ou la sortie du classement relit ton palmarès, même lu il y a peu", async () => {
  assert.equal(T.bgPlan({ now: NOW, own: NOW - 3 * H, mo: [NOW - H] }).own, true);
  assert.equal(T.bgPlan({ now: NOW, own: NOW - H / 2, mo: [NOW - H] }).own, false, "déjà relu depuis");
  assert.equal(T.bgPlan({ now: NOW, own: NOW - 3 * H, mo: [NOW + 2 * H] }).next, NOW + 2 * H);
  const N = tenup(() => 200), a = await N.run(bg(FOL.slice(0, 2), { own: NOW - 3 * H, fol: 0, mo: [NOW - H] }));
  assert.match(a.r, /^MONTEE1/); assert.ok(N.urls.some((u) => /personnes\/42\/palmares|profil\/palmares|palmares\/tennis/.test(u)));
  assert.ok(!N.urls.some((u) => /\/1(00|01)\//.test(u)), "ton palmarès d'abord, les suivis au passage suivant");
});
