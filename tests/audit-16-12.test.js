// 4.165.2 : corrections de l'audit du 16/12 (avant la bêta)
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const APP = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const CSS = fs.readFileSync(path.join(__dirname, "../web/styles.css"), "utf8");
test("la notification du quiz dépend de son propre réglage, allumé par défaut, pas du rendez-vous d'Ace", () => {
  assert.match(APP, /var NP_DEF = \{[^}]*\bqz: 1 \}/);
  assert.match(APP, /if \(S\.notif && np\("qz"\) && !SK && QZs\.lv && \(\(S\.rdv \|\| \{\}\)\.ign \|\| 0\) < 3\)/);
  assert.match(APP, /row\("qz", "Le quiz du jour", /);
  assert.doesNotMatch(APP, /if \(on && QZs\.lv/);
});
test("la carte du quiz garde le niveau de la question posée", () => {
  assert.match(APP, /QZ_LV\[x\.l \|\| Q\.lv\]/);
});
test("Ton année : « au » + la date du jour tant que l'année n'est pas finie", () => {
  assert.doesNotMatch(APP, /"(en simple, du|Du) 1er janvier au 31 décembre/);
  assert.match(APP, /span: "Du 1er janvier au " \+ au \+ " " \+ y/);
});
test("Ton année sur petit écran : graphique jamais écrasé, la page défile sous 600 px", () => {
  assert.match(CSS, /\.rc-g \{ flex: 1 1 0; min-height: 80px;/); // 4.216.1 : 120 px poussait la dernière ligne hors de la carte sur iPhone
  assert.match(CSS, /@media \(max-height: 600px\) \{ \.screen\.rc \{ overflow-y: auto; \}/);
});
test("recherche : le récap et le quiz sont des écrans ; l'aide Ten'Up seulement pour un nom", () => {
  assert.match(APP, /"#\/recap", "annee recap bilan "/);
  assert.match(APP, /\["Quiz du jour", [^\]]*"quiz question"\]/);
  assert.match(APP, /if \(!two && !\(nameLike && \(P\.length \|\| \(!E1\.length && !R1\.length\)\)\)\) return s \|\| /);
});
test("thème Terre de nuit ; achat à vie sans « Gérer mon abonnement »", () => {
  assert.match(APP, /\["terre", "Terre de nuit", /);
  assert.match(APP, /if \(STORE && !vie\) s \+= '<button class="linkbtn" data-a="plusManage"/);
});
test("tirer pour chercher façon Spotlight : jamais depuis le bord haut, 60 % ou glissé rapide, remonter annule, plus de filet du rebond", () => {
  assert.match(APP, /e\.touches\[0\]\.clientY < 30\) \{ y0 = null; return; \}/);
  assert.match(APP, /var FULL = 160, COMMIT = 0\.6, VFAST = 0\.4/);
  assert.match(APP, /if \(!back && \(k >= COMMIT \|\| \(v > VFAST && dy > 30\)\)\)/);
  assert.doesNotMatch(APP, /if \(sy < -50 && Date\.now\(\) < gUntil/);
});
