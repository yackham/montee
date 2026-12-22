// 4.194.0 (Yann, 22/12/2026) : les flux d'équipe. Une rencontre s'ouvre sur la même page partout, notre équipe d'abord et l'adversaire
// ensuite, et le bouton de convocation dit la bonne action.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const fn = n => (app.match(new RegExp("  function " + n + "\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}\\n")) || [""])[0];
test("Ce qui arrive : la rencontre s'ouvre, l'adversaire n'est plus retiré", () => {
  assert.ok(/#\/rencontre\//.test(fn("friseItems")), "la frise mène à la rencontre");
  assert.ok(!/if \(z\.team\) parts\.shift\(\)/.test(app), "l'adversaire reste en deuxième ligne");
});
// kpGoHtml exécutée pour de vrai, avec des aides réduites au nécessaire
const go = new Function("kpMiss", "kpMissTx", "kpNmS", "esc", fn("kpGoHtml") + "; return kpGoHtml;")(X => X.miss || 0, X => "Il te manque " + X.miss + " joueur", p => p.n, String);
const btns = h => (h.match(/<button[^>]*>[^<]*/g) || []).map(b => ({ off: / disabled/.test(b), main: /btn primary/.test(b), act: (b.match(/data-a="(\w+)"/) || [])[1], k: (b.match(/data-k="(\w+)"/) || [])[1], t: b.replace(/<[^>]*>/, "") }));
test("joueurs manquants : convocation grisée et message", () => {
  const h = go({}, {}, { no: [], miss: 1 }, "501|1", true), b = btns(h);
  assert.deepEqual(b.map(x => [x.t, x.off]), [["Envoyer la convocation", true]]);
  assert.ok(/Il te manque 1 joueur/.test(h));
});
test("un aligné pas dispo : le remplacer d'abord, convoquer quand même dessous", () => {
  const X = { no: [{ id: 1, n: "Paul" }], swap: { o: { id: 1, n: "Paul" }, i: { id: 2, n: "Hugo" } } };
  assert.deepEqual(btns(go({}, {}, X, "501|1", true)).map(x => [x.t, x.main, x.act]), [["Remplacer Paul", true, "kpSwap"], ["Convoquer quand même", false, "sheet"]]);
  assert.equal(btns(go({}, {}, { no: X.no }, "501|1", true))[0].k, "kpCompo", "personne pour le remplacer : la compo s'ouvre");
});
test("compo en règle : un seul bouton, actif", () => {
  assert.deepEqual(btns(go({}, {}, { no: [] }, "501|1", true)).map(x => [x.t, x.off, x.k]), [["Envoyer la convocation", false, "kpConv"]]);
});
test("à domicile, pas d'itinéraire vers son propre club", () => {
  assert.ok(/o\.home \? "" [^:]*:[^:]*:[\s\S]{0,40}Itinéraire : |o\.home \? ""[\s\S]{0,90}Itinéraire : /.test(fn("kpMsg")));
});
test("ton rôle se dit avec les mêmes mots partout", () => {
  assert.ok(!/Je joue et je gère|Je gère seulement/.test(app));
  assert.ok(/Tu y joues et tu la gères"/.test(app));
});
