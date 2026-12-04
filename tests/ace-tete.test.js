// Montée 4.100.0 : « Demande à Ace », la tête. Chaque question d'exemple va à son moment, les nouvelles questions de tête ne tombent pas
// dans « stress » (qui prend tout ce qui dit « peur ») ni dans « contre » (qui prend « contre-perf »), et les anciennes ne bougent pas.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const grab = (re) => { const m = app.match(re); assert.ok(m, "introuvable : " + re); return m[0]; };
const src = grab(/function askNorm\(t\) \{[^\n]+\n/) + grab(/var CX_RT = \[[\s\S]*?\n  \];/) + grab(/var CX_EX = \{[\s\S]*?\};/) + grab(/var CXM_G = [\s\S]*?\]\]\];/);
const X = new Function(src + "; return { askNorm, CX_RT, CX_EX, CXM_G };")();
const route = (q) => { const n = X.askNorm(q); const r = X.CX_RT.find((r) => r[1].test(n)); return r ? r[0] : null; };

test("chaque question d'exemple va à son moment", () => {
  for (const k of Object.keys(X.CX_EX)) assert.strictEqual(route(X.CX_EX[k]), k, X.CX_EX[k]);
});
test("la feuille des moments les range tous, une fois chacun", () => {
  const all = X.CXM_G.flatMap((g) => g[1]);
  assert.strictEqual(new Set(all).size, all.length);
  assert.deepStrictEqual(all.slice().sort(), Object.keys(X.CX_EX).sort());
  for (const k of ["concentr", "intent", "perdre", "gagner", "parle", "regard", "triche"]) assert.match(app, new RegExp("\\n    " + k + ": function \\("), k);
});
test("les mots de Yann (4/12) trouvent leur moment", () => {
  const cas = {
    "Je n'arrive pas à rester concentré": "concentr", "Ma tête part pendant le match": "concentr", "J'ai peur de perdre": "perdre", "J'ai peur de la défaite samedi": "perdre",
    "J'ai peur de gagner": "gagner", "J'ai raté 3 balles de match": "gagner", "Je tremble quand je vais gagner": "gagner",
    "J'ai peur de la contre-perf": "fav", "J'ai peur de faire une contre perf": "fav", "Je perds contre un moins bien classé, j'ai honte": "contre",
    "J'ai l'impression de ne pas jouer à mon niveau": "train", "En match je joue moins bien qu'à l'entraînement": "train",
    "Mes intentions de jeu": "intent", "Je recule sur les points importants": "intent", "Je deviens passif sur les points clés": "intent", "Sur les moments importants je joue petit bras": "intent",
    "Mon relâchement quand je mène": "devant", "Je me relâche après le break": "devant", "Je suis frustré": "colere", "Je m'énerve": "colere",
    "Il me chambre tout le match": "triche", "Mon adversaire triche sur les annonces": "triche", "Il me déconcentre exprès": "triche",
    "Je stresse avant mon match": "stress", "J'ai le trac": "stress", "Je m'insulte sur le court": "parle", "Mes parents me regardent et je joue mal": "regard"
  };
  for (const q in cas) assert.strictEqual(route(q), cas[q], q);
});

// 4.100.1 (recette de Yann, 4/12) : « Le match t&#39;a échappé » dans « Tes conseils d'Ace ». Un texte d'Ace déjà en HTML se lit
// en texte brut (htmlTxt) avant d'être échappé une seule fois ; plus aucun « balises ôtées puis ré-échappées » ailleurs.
test("htmlTxt : balises ôtées, entités décodées, une seule fois", () => {
  const f = new Function(grab(/function htmlTxt\(h\) \{[^\n]+\n/) + "; return htmlTxt;")();
  assert.strictEqual(f("<b>Le match t&#39;a échappé de 7 points.</b>"), "Le match t'a échappé de 7 points.");
  assert.strictEqual(f("L&#039;Isle &amp; Cie &quot;A&quot; &lt;3"), "L'Isle & Cie \"A\" <3");
  assert.strictEqual(f("&amp;#39;"), "&#39;"); // pas de double décodage
  assert.strictEqual(f(null), "");
});
test("aucun texte d'Ace dé-balisé à la main puis ré-échappé", () => {
  const bad = app.split("\n").filter((l) => /replace\(\/<\[\^>\]\+>\/g, ""\)/.test(l) && !/function htmlTxt/.test(l));
  assert.deepStrictEqual(bad, []);
  assert.match(app, /var kt = htmlTxt\(key\)/);
});
