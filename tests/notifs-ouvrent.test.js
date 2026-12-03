// 4.88.7 (Yann, 3/12 : la notif « Nouvelle séance de tennis » ouvrait Montée sur la dernière page vue, pas la séance à annoter)
// Chaque notification porte une url montee://open/… et TOUTES passent par openLink (app.js) : notifs programmées par l'app,
// notifs de la vérification en arrière-plan (iOS, Android), widgets ; app ouverte, en arrière-plan ou fermée.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const app = read("web/app.js");

// ---------- le chemin commun, exécuté avec des écrans factices ----------
const block = app.match(/  var LINK_LAST = [\s\S]*?\n  function annTry\(last\) \{[\s\S]*?\n  \}\n/)[0];
function make(o) {
  o = o || {};
  const env = {
    went: [], rendered: 0, asked: null, scout: null, hash: o.route || "palmares",
    UI: {}, S: Object.assign({ follow: {}, scout: {} }, o.S || {}),
  };
  const fns = {
    route: () => env.hash,
    go: (p) => { env.went.push(p); env.hash = p; },
    render: () => { env.rendered++; },
    qaList: () => o.qa ? o.qa() : [],
    tourOf: (id) => (o.tours || {})[id] || null,
    planOf: (id) => (o.plans || {})[id] || null,
    openScout: (h) => { env.scout = h; env.went.push("joueur/" + h.id); },
    PLUS_LOCK: () => !!o.free,
    departToday: () => o.depart || null,
    trialInfo: () => o.trial || null,
    aceAsk: (q) => { env.asked = q; },
    aceNow: () => ({ v: "moment" }),
    coMatchFind: (k) => k === "vs:ok",
    setTimeout: (f) => f(),
    Date,
  };
  const names = Object.keys(fns);
  const f = new Function("env", ...names, "var UI = env.UI, S = env.S;\n" + block + "\nreturn { openLink: openLink, annTry: annTry };");
  const api = f(env, ...names.map((k) => fns[k]));
  return Object.assign(env, api);
}
const open = (url, o) => { const e = make(o); e.openLink(url); return e; };

test("séance de tennis (Santé, montre) : la séance à annoter, plus la dernière page vue", () => {
  const e = open("montee://open/sante/nouvelle");
  assert.deepStrictEqual(e.went, ["sante/nouvelle"]);
  assert.ok(e.UI.hcFromNotif > 0);
  // la liste n'est qu'un passage : une seule nouvelle séance → l'entraînement prérempli
  assert.match(app, /if \(pn\.length === 1\) \{ UI\.hcPrefill = pn\[0\];[^\n]*hcSkipList\("new"\)/);
  assert.match(app, /\(t\.src === "sante" \|\| t\.src === "montre"\)[^\n]*t\.feel == null/);
});
test("nouveau match de Ten'Up « Raconte-le en 20 s ? » : l'annotation de CE match, une fois importé", () => {
  let qa = [{ id: "ancien" }];
  const e = make({ qa: () => qa });
  e.openLink("montee://open/annoter");
  // le setTimeout factice tente tout de suite en « dernier recours » : avant l'import on prendrait l'ancien → on refait proprement
  const e2 = make({ qa: () => qa });
  e2.UI.annWant = { at: Date.now(), was: ["ancien"] };
  assert.strictEqual(e2.annTry(false), false); // pas encore importé : on attend
  qa = [{ id: "nouveau" }, { id: "ancien" }];
  assert.strictEqual(e2.annTry(false), true);
  assert.strictEqual(e2.UI.qaOne, "nouveau");
  assert.strictEqual(e2.UI.qaSheet, true);
  assert.deepStrictEqual(e.went, [""]);
  // l'import du palmarès lu en arrière-plan relance la tentative
  assert.match(app, /handleNativeResult\(r\.data, true\); annTry\(true\); \}/);
});
test("joueur suivi : sa fiche (lue si besoin) ; prochain adversaire inconnu : sa fiche quand même", () => {
  const h = { id: "42", nom: "MOREAU", prenom: "Julien" };
  const e = open("montee://open/joueur/42", { S: { follow: { 42: { hit: h } } } });
  assert.strictEqual(e.scout, h);
  const e2 = open("montee://open/joueur/77");
  assert.deepStrictEqual(e2.went, ["joueur/77"]);
});
test("poule, tableau, inscription, date limite : la page du tournoi", () => {
  assert.deepStrictEqual(open("montee://open/tournoi/t9", { tours: { t9: {} } }).went, ["tournoi/t9"]);
  assert.deepStrictEqual(open("montee://open/tournoi/disparu").went, ["tournoi"]);
});
test("rappel d'ouverture des inscriptions : Mes épreuves puis la fiche du tournoi, même en changeant d'écran", () => {
  const e = open("montee://open/tournoi?tz=123");
  assert.deepStrictEqual(e.went, ["tournoi"]);
  assert.deepStrictEqual(e.UI.sheetNx, { k: "tz", v: "123" });
  assert.match(app, /UI\.sheet = UI\.sheetNx \? UI\.sheetNx :/); // la feuille survit au changement d'écran
  const e2 = open("montee://open/tournoi?tz=123", { route: "tournoi" });
  assert.deepStrictEqual(e2.UI.sheet, { k: "tz", v: "123" });
});
test("« Pars dans 30 min » : l'itinéraire, ouvert après le changement d'écran", () => {
  const e = open("montee://open/depart", { depart: { D: { q: "Club", lat: 1, lng: 2 } } });
  assert.deepStrictEqual(e.went, [""]);
  assert.strictEqual(e.UI.sheetNx.k, "itin");
});
test("fin de l'essai Montée+ : la feuille de fin d'essai sur l'accueil, sinon Soutenir", () => {
  assert.strictEqual(open("montee://open/plus", { trial: {} }).UI.sheetNx.k, "trialEnd");
  assert.deepStrictEqual(open("montee://open/plus").went, ["soutenir"]);
  // 4.89.0 : 3 jours après l'arrivée, « Ton chemin » : l'aperçu Montée+ de ton cap
  const ap = open("montee://open/apercu/cap");
  assert.deepStrictEqual(ap.went, [""]);
  assert.deepStrictEqual(ap.UI.sheetNx, { k: "plusPrev", v: "cap" });
});
test("jour du match / veille : ce match dans Ace", () => {
  const e = open("montee://open/ace/vs%3Aok", { route: "" });
  assert.strictEqual(e.asked, "vs:ok");
  assert.strictEqual(open("montee://open/ace/vs%3Aperdu").asked, "next");
  assert.strictEqual(open("montee://open/ace").asked, "moment"); // widget Ace
});
test("lendemain d'un match prévu : sa saisie, adversaire rempli ; en tableau : le tournoi", () => {
  const e = open("montee://open/resultat/55", { plans: { 55: { id: "55", name: "Thomas M.", rank: "15/4" } } });
  assert.deepStrictEqual(e.went, ["match/new"]);
  assert.deepStrictEqual(e.UI.mmPrefill, { opp: "Thomas M.", rank: "15/4", oid: "55" });
  assert.deepStrictEqual(open("montee://open/resultat/56", { plans: { 56: { id: "56", tour: "t1" } }, tours: { t1: { id: "t1" } } }).went, ["tournoi/t1"]);
  assert.deepStrictEqual(open("montee://open/resultat/57").went, [""]);
});
test("consigne d'Ace, défaite sans perte de points, rappels du coach : Ace (Montée+) ou ta courbe (gratuit)", () => {
  assert.deepStrictEqual(open("montee://open/coach").went, ["coach"]);
  assert.deepStrictEqual(open("montee://open/coach", { free: true }).went, ["courbes"]);
});
test("écrans simples : accueil, lundi, séance, montées, trouver, équipe, victoires, profil, suivis, points à défendre, Ten'Up", () => {
  const cases = { "": "", accueil: "", lundi: "", seance: "seance", montees: "montees", trouver: "trouver", "equipe/c7": "equipe/c7",
    victoires: "victoires", competiteur: "competiteur", "faf?tab=suivis": "faf", "courbes?to=defend": "courbes", tenup: "tenup" };
  for (const k in cases) assert.deepStrictEqual(open("montee://open/" + k).went, [cases[k]], k);
  assert.strictEqual(open("montee://open/faf?tab=suivis").UI.fafTab, "suivis");
  assert.strictEqual(open("montee://open/courbes?to=defend").UI.cbTo, "defend");
});
test("même toucher reçu deux fois (iOS, app fermée) : ouvert une seule fois", () => {
  const e = make();
  e.openLink("montee://open/seance"); e.openLink("montee://open/seance");
  assert.deepStrictEqual(e.went, ["seance"]);
});

// ---------- chaque notification a une url, et cette url mène à un écran qui existe ----------
const routes = new Set([...app.matchAll(/case "([a-z]+)": html = /g)].map((m) => m[1]).concat([""]));
const handled = new Set([...block.matchAll(/case "([a-z]*)":/g)].map((m) => m[1]));
const known = (u) => { const p = u.replace(/^montee:\/\/open\/?/, "").split(/[?/]/)[0]; return handled.has(p) || routes.has(p); };

test("toutes les notifications programmées par l'app portent une url d'écran connue", () => {
  const lines = app.split("\n").filter((l) => /\bid: \d{4,}[^\n]*title:/.test(l) && /schedule|LN\.schedule|notifications:/.test(l + app.slice(0, 0)));
  assert.ok(lines.length >= 25, "inventaire : " + lines.length);
  const rel = /var RU = \{ 1001: "accueil", 1002: "accueil", 1003: "trouver", 1004: "courbes\?to=defend" \}/.test(app);
  assert.ok(rel, "rappels de la sortie : url par notification");
  for (const l of lines) {
    const id = +(/\bid: (\d{4,})/.exec(l)[1]);
    if (id >= 1001 && id <= 1004) continue; // url posée juste avant l'envoi (RU)
    assert.match(l, /extra: (\{ url: |url\b|url\()/, "notification " + id + " sans url : " + l.slice(0, 120));
  }
  const urls = [...app.matchAll(/"(montee:\/\/open\/[^"<]*)"/g)].map((m) => m[1]);
  for (const u of urls) assert.ok(known(u), "écran inconnu : " + u);
});

test("vérification en arrière-plan (summary.js) : chaque notification a son écran", () => {
  const sum = read("web/summary.js");
  const urls = [...sum.matchAll(/"(montee:\/\/open\/[^"]*)"/g)].map((m) => m[1]);
  assert.ok(urls.length >= 7);
  for (const u of urls) assert.ok(known(u), "écran inconnu : " + u);
  // toutes les notes portent une url
  const pushes = [...sum.matchAll(/(?:out\.push|return \[?)\(?\{ (?:url: [^,]+, )?title: [^\n]*/g)].map((m) => m[0]).filter((l) => /body:/.test(l));
  for (const l of pushes) assert.match(l, /url: /, "note sans url : " + l.slice(0, 100));
  // et la note principale (nouveau match) passe par l'url, en vrai
  const ctx = { console }; ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
  for (const f of ["engine.js", "tenup.js", "summary.js"]) vm.runInContext(read("web/" + f), ctx, { filename: f });
  ctx.MonteeTenup.rows = (p) => p.raw;
  const row = (d, res) => ({ ok: true, date: d, result: res, oppRank: "15/4", score: "6-4 6-3", opp: "MOREAU Julien" });
  const st = JSON.stringify({ np: { quiet: false }, keys: ["2026-11-01|15/4|V"], rank: "15/2" });
  const o = JSON.parse(ctx.monteeSummary("MONTEE1" + JSON.stringify({ raw: [row("2026-11-01", "V"), row("2026-12-02", "V")], profil: { classement: "15/2" } }), st, "2026-12-03"));
  assert.ok(o.title, "une notification");
  assert.strictEqual(o.url, "montee://open/annoter");
});

test("natif : iOS et Android passent l'url, et iOS la garde quand Montée était fermée", () => {
  const sw = read("ios/App/App/AppDelegate.swift"), jw = read("android/app/src/main/java/fr/montennis/app/MonteeWorker.java");
  const js = read("android/app/src/main/java/fr/montennis/app/MonteeSummary.java"), hw = read("android/app/src/main/java/fr/montennis/app/MonteeHealthWorker.java");
  assert.match(sw, /Ouvre Montée pour l'ajouter à tes entraînements, avec ta raquette\.",\s*url: "montee:\/\/open\/sante\/nouvelle"\)/);
  assert.match(sw, /out\.append\(\(title: title, body: body, url: obj\["url"\] as\? String \?\? ""\)\)/);
  assert.match(sw, /connectionOptions\.notificationResponse[\s\S]{0,200}cap_extra[\s\S]{0,120}MonteeStore\.action = u/);
  assert.match(sw, /reconnecte-toi pour suivre tes nouveaux matchs\.", url: "montee:\/\/open\/tenup"\)/);
  assert.match(js, /out\.add\(o\.optString\("url", ""\)\)/);
  assert.match(js, /out\.add\(m\.optString\("url", ""\)\)/);
  assert.match(jw, /i \+= 3\) \{ MonteeNotify\.show\(ctx, MonteeNotify\.CHANNEL, note\[i\], note\[i \+ 1\], note\[i \+ 2\]/);
  assert.match(jw, /"montee:\/\/open\/tenup"\)/);
  assert.match(hw, /"montee:\/\/open\/sante\/nouvelle"\)/);
  // les deux portes d'entrée de la page mènent au même chemin
  assert.match(app, /LN\.addListener\("localNotificationActionPerformed", function \(ev\) \{\s*var u = [^\n]*\n\s*if \(u\) openLink\(u\);/);
  assert.match(app, /if \(m\[1\] === "open"\) \{ openLink\(url\); return; \}/);
});
