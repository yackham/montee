// 4.183.0 (Yann, 19/12/2026) : après une inscription sur Ten'Up, la page « Félicitations » ferme la fenêtre toute seule,
// comme la connexion (vérification toutes les 2 s et à chaque page), puis Montée relit tes inscriptions.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const R = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const APP = R("web/app.js"), T = require("../web/tenup.js"), IOS = R("ios/App/App/AppDelegate.swift");
const AND = R("android/app/src/main/java/fr/montennis/app/TenupPageActivity.java"), PLUG = R("android/app/src/main/java/fr/montennis/app/TenupPlugin.java");

function run(text) { const document = { body: { innerText: text } }; return new Function("document", "return " + T.insDoneCheck())(document); }

test("inscription : la page Félicitations de Ten'Up est reconnue, pas les autres", () => {
  assert.strictEqual(run("Félicitations !\nVotre inscription est désormais validée.\nVous allez recevoir un e-mail"), "MONTEE-INS");
  assert.strictEqual(run("Félicitations ! Votre inscription en liste d'attente est enregistrée."), "MONTEE-INS");
  assert.strictEqual(run("Open de Valfleur\nS'inscrire\nInscription validée par le juge-arbitre"), "MONTEE-NO"); // pas de Félicitations
  assert.strictEqual(run("Choisis tes disponibilités\nImporter mes disponibilités générales"), "MONTEE-NO");
  assert.strictEqual(new Function("document", "return " + T.insDoneCheck())({ body: null }), "MONTEE-NO");
});

test("inscription : l'app passe la vérification et refait un essai si Ten'Up tarde", () => {
  assert.match(APP, /Tenup\.openPage\(\{ url: url, title: title \|\| "Ten'Up", done: T\.insDoneCheck\(\) \}\)/);
  assert.match(APP, /r && r\.done\) \? 0 : new Promise\(function \(ok\) \{ setTimeout\(ok, 4000\)/);
});

test("inscription : vérifiée toutes les 2 s et à chaque page sur iPhone et Android", () => {
  assert.match(IOS, /doneScript: call\.getString\("done"\)/);
  assert.match(IOS, /didFinish navigation: WKNavigation!\) \{ checkDone\(\) \}/);
  assert.match(IOS, /C'est bon, tu es inscrit/);
  assert.match(PLUG, /TenupPageActivity\.doneScript = call\.getString\("done"\)/);
  assert.match(AND, /main\.postDelayed\(this, 2000\)/);
  assert.match(AND, /C'est bon, tu es inscrit/);
});
