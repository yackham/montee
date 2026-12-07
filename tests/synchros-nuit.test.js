// Montée 4.108.1 (Yann, 7/12 : « deux rapports de plantage, attention aux synchros de nuit ») :
// relance en arrière-plan plus légère, et aucun arrêt du moteur web ne doit arrêter toute l'application (Android).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const R = path.join(__dirname, "..");
const swift = fs.readFileSync(path.join(R, "ios/App/App/AppDelegate.swift"), "utf8");
const poly = swift.split('static let poly = """')[1].split('    """')[0];
const c0 = { console }; c0.window = c0; c0.self = c0; vm.createContext(c0);
for (const f of ["engine.js", "tenup.js"]) vm.runInContext(fs.readFileSync(path.join(R, "web", f), "utf8"), c0);

function run(script) {
  return new Promise((resolve) => {
    const ctx = {}; vm.createContext(ctx); const urls = [];
    ctx.__nfetch = (url, m, h, b, id) => { urls.push(m + " " + url); setImmediate(() => {
      let tx = "{}";
      if (/palmares\/tennis/.test(url)) tx = JSON.stringify({ matchs: [{ date: "2026-11-20", victoireUtilisateur: true, adversaires: [{ prenom: "Thomas", nom: "MARTIN", classementLibelle: "15/2" }], sets: [] }] });
      if (/profil-joueur/.test(url)) tx = JSON.stringify({ prenom: "Julien", nom: "MOREAU", numeroLicence: "1234567A", classementTennis: { dernierClassement: { libelle: "15/1" } } });
      if (/api\/back\/v1\/profil$/.test(url)) tx = JSON.stringify({ photo: "/photos/1.jpg", clubs: [] });
      vm.runInContext("__nres", ctx)(id, 200, tx);
    }); };
    ctx.__ntimer = (id, ms) => setTimeout(() => vm.runInContext("__tfire", ctx)(id), Math.min(ms, 20));
    ctx.__ndone = (t) => resolve({ t, urls });
    ctx.__lsget = () => null; ctx.__lsset = () => {};
    vm.runInContext(poly, ctx);
    vm.runInContext("(async function () {\n" + script + "\n})().then(function (r) { __ndone(String(r)); }, function (e) { __ndone(\"MONTEE-ERR \" + String(e && e.message || e)); });", ctx);
  });
}

test("la relance de nuit ne relit plus 10 saisons ni la photo", async () => {
  const { t, urls } = await run(c0.MonteeTenup.nativeScriptBg("1234567A", "42", null, []));
  assert.match(t, /^MONTEE1/);
  const pal = urls.filter((u) => /palmares\/tennis/.test(u));
  assert.equal(pal.length, 2, "saison en cours + saison passée : " + pal.join(", "));
  assert.ok(!urls.some((u) => /photos/.test(u)), "pas de photo en arrière-plan");
  assert.ok(urls.length <= 8, urls.length + " requêtes");
});

test("la lecture à l'ouverture garde ses 10 saisons", async () => {
  const s = c0.MonteeTenup.nativeScript("1234567A", "42", null);
  const { t, urls } = await run(s);
  assert.match(t, /^MONTEE1/);
  assert.equal(urls.filter((u) => /palmares\/tennis\?millesime=/.test(u)).length, 10);
});

test("Android : chaque WebView prend en charge l'arrêt de son moteur", () => {
  const dir = path.join(R, "android/app/src/main/java/fr/montennis/app");
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".java"))) {
    const src = fs.readFileSync(path.join(dir, f), "utf8");
    const clients = (src.match(/new WebViewClient\(\)/g) || []).length;
    if (!clients) continue;
    assert.equal((src.match(/onRenderProcessGone/g) || []).length >= clients, true, f + " : onRenderProcessGone manquant");
  }
  assert.match(fs.readFileSync(path.join(dir, "MainActivity.java"), "utf8"), /onRenderProcessGone/);
});

test("iPhone : une seule lecture de fond à la fois, sous verrou", () => {
  assert.match(swift, /if !claim\(\) \{ task\.setTaskCompleted/);
  // déclaration + claim() + release() : jamais écrit ailleurs
  assert.equal((swift.match(/\bbusy = /g) || []).length, 3);
});
