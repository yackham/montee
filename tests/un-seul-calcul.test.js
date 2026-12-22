// Montée 4.52.0 (audit du 30/11, « un seul calcul ») : pour monter, l'accueil, Projection, la fiche du match, Ace et le cap
// disent la même chose : la piste de référence (en tête des pistes) = « N victoires contre des X » du cap (winsFor).
// Avant : sur 40 profils de test, 29 fois l'accueil proposait un autre chemin (et un autre nombre de victoires) que le cap.
// On teste les vraies fonctions de app.js, extraites du fichier, avec le vrai moteur. Noms génériques.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const E = require("../web/engine.js");
const SRC = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const grab = (name) => { const i = SRC.indexOf("  function " + name + "("); assert.ok(i > 0, name); const j = SRC.indexOf("\n  function ", i + 5); return SRC.slice(i, j) + "\n"; };
const TODAY = new Date(2026, 10, 30);
function load(S) {
  const code = "var pistesMemo = { key: '', val: null };\n" + grab("lab") + grab("maxBeaten") + grab("pistes") + grab("refPiste") + grab("pisteLabel") + grab("easiest") +
    grab("winsFor") + grab("winsTop") + grab("winsLine") + "\nreturn { pistes: pistes, winsFor: winsFor, winsLine: winsLine, pisteLabel: pisteLabel, easiest: easiest };";
  // winChance (tes chances par classement) : figée ici, elle ne décide que de l'ordre des autres pistes
  return new Function("E", "S", "today", "allMatches", "winChance", code)(E, S, () => new Date(TODAY), () => S.matches, (c, L) => (L <= E.idx("15/4") ? 0.8 : L <= E.idx("15/2") ? 0.55 : 0.3));
}
function ctxOf(S, rank) {
  const cur = E.idx(rank), opts = { today: new Date(TODAY) };
  return { cur: cur, sex: "H", opts: opts, proj: E.project(S.matches, cur, "H", opts) };
}
// Profils : un 15/2 avec des victoires variées sur l'année (dates avant le 30/11/2026)
function profil(seed) {
  let x = seed; const r = () => (x = (x * 16807) % 2147483647) / 2147483647;
  const ranks = ["15/5", "15/4", "15/3", "15/2", "15/1", "15"], ms = [];
  const n = 8 + Math.floor(r() * 14);
  for (let i = 0; i < n; i++) {
    const d = new Date(2026, 0, 10 + Math.floor(r() * 320)), o = ranks[Math.floor(r() * ranks.length)];
    ms.push({ id: "m" + i, date: E.iso(d), result: r() < 0.62 ? "V" : "D", oppRank: o, kind: "tournoi", score: "6-4 6-4" });
  }
  return { matches: ms, doubles: [] };
}

test("pour monter, la piste en tête est celle du cap, et Ace dit la même phrase", () => {
  let checked = 0;
  for (let s = 1; s <= 40; s++) {
    const S = profil(s * 7919), f = load(S), c = ctxOf(S, "15/2");
    const pl = f.pistes(c);
    if (pl.goal !== "up" || !pl.list.length) continue;
    const tg = Math.min(c.cur + 1, E.MAX_CALC), w = f.winsFor(c, tg), ez = f.easiest(pl);
    const n = w.top != null && w.top <= 4 ? w.top : null;
    if (n == null) continue; // plus de 4 victoires contre la cible : l'accueil ne montre pas de balles
    checked++;
    assert.ok(ez.ref, "profil " + s + " : la piste de tête est la référence");
    assert.strictEqual(ez.k, n, "profil " + s + " : même nombre de victoires que le cap");
    assert.ok(ez.levels.every((L) => L === tg), "profil " + s + " : toutes contre la cible, comme le cap");
    assert.strictEqual(f.winsLine(c), f.pisteLabel(ez), "profil " + s + " : Ace dit la phrase de l'accueil");
    assert.ok(ez.after.total >= ez.after.norme, "profil " + s + " : la piste fait vraiment monter");
  }
  assert.ok(checked >= 5, "assez de profils vérifiés (" + checked + ")");
});

test("les autres pistes restent proposées, sans doublon de la référence", () => {
  for (let s = 1; s <= 40; s++) {
    const S = profil(s * 7919), f = load(S), c = ctxOf(S, "15/2"), pl = f.pistes(c);
    if (pl.goal !== "up" || pl.list.length < 2) continue;
    const keyOf = (x) => x.k + ":" + x.top;
    const keys = pl.list.map(keyOf);
    assert.strictEqual(new Set(keys).size, keys.length, "profil " + s + " : pistes toutes différentes");
    assert.ok(pl.list.length <= 3);
  }
});

test("en risque de descente, pas de piste de montée en tête", () => {
  const S = { matches: [{ id: "a", date: "2026-02-01", result: "D", oppRank: "15/3", kind: "tournoi" }, { id: "b", date: "2026-03-01", result: "V", oppRank: "15/4", kind: "tournoi" }], doubles: [] };
  const f = load(S), c = ctxOf(S, "15/2"), pl = f.pistes(c);
  if (c.proj.status === "descente") { assert.strictEqual(pl.goal, "keep"); assert.ok(!pl.list.some((x) => x.ref)); }
});
// 4.100.9 (Yann, 4/12 : « une seule règle de calcul partout ») : la valeur d'une victoire à venir = la victoire seule, sans bonus
// championnat, sur TOUS les écrans (fiche, frise de la poule, prochains adversaires, Ace, notifs…). Le bonus est dit à part.
// Ce test empêche un calcul parallèle : aucun simulateWin hors de trGain / gainVs / stakeWL et des simulations explicites,
// défaut « tournoi » (plus de TR_KIND hérité de l'écran d'avant), et TR_KIND seulement pour les 3 résultats saisis.
test("victoire à venir : une seule règle (sans bonus), pas de calcul parallèle", () => {
  const def = (n) => { const i = SRC.indexOf("  function " + n + "("); return SRC.slice(i, SRC.indexOf("\n", i)); };
  // 4.216 : trGain et gainVs passent par winGain, le seul calcul du gain (bilan de l'enjeu : rester ou monter)
  assert.ok(/kind: kind \|\| "tournoi"/.test(def("winGain")), "winGain : défaut tournoi");
  assert.ok(/return winGain\(/.test(def("trGain")) && /return winGain\(/.test(def("gainVs")), "trGain et gainVs : un seul calcul");
  assert.ok(!/kind: kind \|\| TR_KIND|kind: TR_KIND/.test(SRC), "plus de TR_KIND implicite dans un calcul de gain");
  const withKind = SRC.match(/(trGain|gainVs)\([^()]*(\([^()]*\))?[^()]*,\s*TR_KIND\)/g) || [];
  assert.strictEqual(withKind.length, 3, "TR_KIND seulement pour les 3 résultats saisis : " + withKind.join(" | "));
  const champ = SRC.match(/(trGain|gainVs|stakeWL)\([^)]*"champ"/g) || [];
  assert.deepStrictEqual(champ, [], "aucun gain à venir avec le bonus : " + champ.join(" | "));
});
