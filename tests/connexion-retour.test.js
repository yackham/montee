// 4.163.0 (Yann, 15/12/2026) : la fenêtre de connexion Ten'Up ne fait plus qu'une petite vérification toutes les 2 s,
// la lecture se fait ensuite dans l'app avec ses étapes (connecté, matchs, saisons, inscriptions et équipes).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const R = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const APP = R("web/app.js"), T = require("../web/tenup.js"), IOS = R("ios/App/App/AppDelegate.swift"), AND = R("android/app/src/main/java/fr/montennis/app/TenupActivity.java");

test("connexion : vérification légère, la même requête que Vitre, 8 s au plus", () => {
  const c = T.connectCheck();
  assert.match(c, /\/api\/back\/v1\/profil\/notifications/);
  assert.match(c, /8000/);
  assert.match(c, /MONTEE-OK/);
  assert.doesNotMatch(c, /palmares/); // plus de lecture complète dans la fenêtre
  new Function("return (async function(){" + c + "})")(); // le corps se compile
});

test("connexion : l'app passe la vérification et lit ensuite dans l'app, avec plus de temps", () => {
  assert.match(APP, /Tenup\.connect\(\{ script: T\.connectCheck\(\), dark: themeDark\(\) \}\)/);
  assert.match(APP, /indexOf\("MONTEE-OK"\) === 0\) return tenupFirstRead\(\)/);
  assert.match(APP, /Tenup\.refresh\(\{ script: nativeScript\(\), timeout: first \? 90 : 45 \}\)/);
  assert.match(APP, /UI\.frJust && Date\.now\(\) - UI\.frJust < 120e3/); // jamais de connexion rouverte en boucle
});

test("connexion : vérifiée toutes les 2 s sur iPhone et Android", () => {
  assert.match(IOS, /withTimeInterval: 2, repeats: true/);
  assert.match(IOS, /C'est bon, tu es connecté/);
  assert.match(AND, /main\.postDelayed\(this, 2000\)/);
  assert.match(AND, /C'est bon, tu es connecté/);
  assert.match(AND, /runGuardMs = 9000/);
});

test("lecture : le script signale le palmarès lu (étape 2) seulement en mode natif", () => {
  const s = T.nativeScript("", "", null, []);
  assert.match(s, /__stp\(2\)/);
  assert.match(s, /if \(MODE !== "native"\) return/);
});

test("carte de 1re lecture : 4 étapes, sans contour", () => {
  for (const t of ["Connecté à ton compte", "Tes matchs des 12 derniers mois", "Tes saisons passées", "Tes inscriptions et tes équipes"]) assert.ok(APP.includes('"' + t + '"'), t);
  const css = R("web/styles.css").split("\n").filter((l) => /\.vxs/.test(l)).join("\n");
  assert.doesNotMatch(css, /border(?!-radius)|inset 0 0 0/);
});
