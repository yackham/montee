// 4.143.0 (Yann, 9/12) : la mise à jour Ten'Up en étapes (Le club, Mes équipes, Accueil), pas de toast si la feuille est ouverte
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "web", "app.js"), "utf8"), css = fs.readFileSync(path.join(__dirname, "..", "web", "styles.css"), "utf8");
test("trois parcours d'étapes", () => { assert.match(src, /var TUS_SC = \{ club: \["ins", "club", "fdm", "lm"\], eq: \["team", "fdm", "ins"\], home: \["me", "ins", "opp"\] \};/); });
test("pas de toast quand la feuille est ouverte", () => { const f = src.slice(src.indexOf("function tusDone("), src.indexOf("function tusDone(") + 200); assert.match(f, /if \(tusOpen\(\)\) return;/); });
test("le toast rouvre la feuille et Relancer ne relit que l'étape ratée", () => { assert.match(src, /"tusShow", "Voir"/); assert.match(src, /data-a="tusRetry"/); assert.match(src, /tusStart\(UI\.tus\.sc, true\)|tusStart\([^)]*, true\)/); });
test("chaque étape suit la lecture qui existe déjà", () => { ["insRefresh(true)", "teamsRefresh(true)", "clubRefresh(true)", "nativeRefresh(false, true)", "oppWarm()"].forEach(function (k) { assert.ok(src.slice(src.indexOf("var TUS_ST"), src.indexOf("var TUS_SC")).includes(k), k); }); });
test("couleurs par état, sans contour", () => { const c = css.slice(css.indexOf("4.143.0 : feuille")); assert.match(c, /\.ok \.tus-ic/); assert.match(c, /\.ko \.tus-ic/); assert.match(c, /\.run \.tus-ic svg/); assert.ok(!/border:/.test(c.slice(0, c.indexOf("@media (prefers-reduced-motion: reduce) { .run")))); });
test("4.146.3 : la même feuille partout (Actualiser = tout, pastilles, tirer vers le bas)", () => {
  assert.match(src, /insSync: function \(\) \{ if \(route\(\) === "tournoi"\) return tusGo\("ep"/);
  assert.match(src, /function tusKeys\(sc\) \{/);
  ["tusGo(\"home\"", "tusGo(\"pool:\" + t.id", "tusGo(\"jo:\" + v", "tusGo(\"fol\"", "tusGo(\"eq\""].forEach(k => assert.ok(src.includes(k), k));
  assert.match(src, /hide\(\); A\.goFind\(\); \/\/ 4\.164/); // 4.164 (Yann, 15/12) : tirer vers le bas ouvre la recherche
});
test("4.146.3 : pas de relecture d'une étape lue il y a peu, pas de 2e mise à jour à moins de 30 min sauf erreur", () => {
  assert.match(src, /var TUS_FRESH = \{ me: /);
  assert.match(src, /if \(!only && tusFresh\(x\.k\)\)/);
  assert.match(src, /var TUS_GAP = 30 \* 60e3;/);
  assert.match(src, /function tusCalm\(sc\) \{ var Y = \(UI\.tusLast \|\| \{\}\)\[sc\]; return !!\(Y && Y\.end && Date\.now\(\) - Y\.end < TUS_GAP && !Y\.steps\.some/);
  assert.match(src, /class="tus-ft">/);
});
test("4.146.4 : « Ton mois avec Montée+ » = points + bonus championnat (winWeight, comme la fiche du match)", () => {
  assert.match(src, /function winWeight\(c, id, cm, chB\)/);
  assert.match(src, /var wW = winWeight\(c, bw\.id\); if \(wW\) cm\[bw\.id\] = wW;/);
});
test("4.146.4 : la bulle d'Ace « on le prépare ? » ouvre la préparation du match avec Ace (vs:), et dit « demain »", () => {
  assert.match(src, /v: plQ \|\| "poule:" \+ t\.id/);
  assert.match(src, /var dayW = function \(d\) \{ return d === t0 \? "aujourd'hui" : dGap\(d\) === 1 \? "demain"/);
});
