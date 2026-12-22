// 4.196.0 (Yann, 22/12) : 4 tuiles de sujets après chaque réponse d'Ace, et un nom lisible par poule. Vraies fonctions de app.js, noms génériques.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const fn = (n) => { const i = src.indexOf("\n  function " + n + "("); assert.ok(i > 0, n); return src.slice(i, src.indexOf("\n  }\n", i) + 5); };
const ctx = { UI: { aceVis: {} }, AC_DEEP_N: 3, sup: false, used: 0 };
vm.createContext(ctx);
vm.runInContext("function isSup(){return sup} function acDeepUsed(){return used}" + fn("pouNom") + fn("pouNoms") + fn("aceTilesFor"), ctx);

test("une poule se nomme par sa catégorie, jamais par le nom brut de Ten'Up", () => {
  const N = { "INDIVIDUELS 2027 - SENIORS 3S - 90": "Seniors", "INDIVIDUELS 2026 - SÉNIORS+ - 90": "Seniors+", "Indivs Seniors+ 35 ans 4e série": "+35 ans", "Indivs +45": "+45 ans", "INDIVIDUELS 2027 - 13/14 ANS - 90": "13/14 ans", "INDIVIDUELS": "indivs", "Coupe du club": "Coupe du club" };
  for (const k in N) assert.strictEqual(ctx.pouNom(k), N[k], k);
});
test("deux poules n'ont jamais le même nom", () => {
  const o = ctx.pouNoms([{ id: "a", name: "INDIVIDUELS 2027 - SENIORS 3S - 90" }, { id: "b", name: "INDIVIDUELS 2027 - SENIORS 4S - 90" }, { id: "c", name: "Indivs +35 ans" }, { id: "d", name: "Indivs +35 ans" }]);
  assert.deepStrictEqual({ ...o }, { a: "Seniors 3e série", b: "Seniors 4e série", c: "+35 ans", d: "+35 ans (2)" });
});
const Q = [["feed", "next"], ["feed", "news"], ["now", "up"], ["now", "poule:1"], ["now", "when"], ["match", "win"], ["match", "loss"], ["long", "prog"], ["toi", "profil"], ["toi", "best", "", "", "", "", null, 1], ["go", "dv-eq"]];
const ids = (skip) => ctx.aceTilesFor(Q, skip || (() => false)).l.map((x) => x[1]).join(" ");
test("4 tuiles de familles différentes, sans la question en cours, les jamais ouvertes d'abord", () => {
  ctx.UI.aceVis = {}; assert.strictEqual(ids(), "next up win profil");
  assert.strictEqual(ids((x) => x[1] === "up"), "next poule:1 win profil");
  ctx.UI.aceVis = { next: 1, up: 1 }; assert.strictEqual(ids(), "poule:1 win profil prog");
});
test("gratuit : jamais un sujet Montée+, et seulement des infos une fois les analyses prises", () => {
  ctx.UI.aceVis = {}; ctx.used = 3; const r = ctx.aceTilesFor(Q, () => false);
  assert.ok(r.free); assert.strictEqual(r.l.map((x) => x[1]).join(" "), "next up win poule:1"); ctx.used = 0;
  assert.ok(!ctx.aceTilesFor(Q, () => false).free);
});
test("chaque sujet d'Ace a sa couleur, déclarée dans styles.css", () => {
  const i = src.indexOf("var ACE_COL = {"), css = fs.readFileSync(path.join(__dirname, "../web/styles.css"), "utf8");
  vm.runInContext(src.slice(i, src.indexOf("};", i) + 2), ctx);
  Object.values(ctx.ACE_COL).forEach((c) => assert.ok(css.includes("--ft-" + c + ":"), c));
  const q = src.slice(src.indexOf("function coQs("), src.indexOf("function coD()"));
  [...q.matchAll(/\["(?:now|match|toi|long)", "([a-z]+)"[^\n]*/g)].filter((m) => !/"clock", "so"\]|cpCol\(/.test(m[0])).forEach((m) => assert.ok(ctx.ACE_COL[m[1]], "couleur de " + m[1]));
  [...src.matchAll(/q: "(dv-[a-z]+)"/g)].forEach((m) => assert.ok(ctx.ACE_COL[m[1]], "couleur de " + m[1]));
});
test("une réponse d'Ace en lignes : un détail s'ouvre, une ligne Montée+ montre son titre sans son chiffre ni lien", () => {
  const g = []; const c = { esc: (t) => String(t), bvNum: (n, u) => n + (u || ""), bvBig: (t) => t, bvAt: (p, id) => "@" + p + id, bvGroup: (p, L) => g.push(...L), bvRow: (q) => "[" + [q.lab, q.big, q.at || q.href || "", q.plus ? "plus" : ""].join("|") + "]", bvCard: (t, r) => t + ":" + r };
  vm.createContext(c); vm.runInContext(fn("acSet") + fn("bvCut"), c);
  assert.strictEqual(c.acSet("x", "T", [{ id: "a", lab: "A", num: [3, "pts"], det: "<p>d</p>" }, null, { id: "b", lab: "B", big: "Titre", det: "secret", lk: 1 }]), "T:[A|3pts|@ac-x-a|][B|Titre||plus]");
  assert.strictEqual(g.length, 1, "le détail d'une ligne Montée+ n'est pas dans la page"); assert.ok(!JSON.stringify(g).includes("secret"));
  assert.strictEqual(c.acSet("x", "T", [null]), "");
  assert.strictEqual(c.bvCut("Reste patient. Et avance."), "Reste patient"); assert.ok(c.bvCut("un mot ".repeat(30), 40).length <= 41);
});
