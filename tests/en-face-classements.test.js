// 4.219.11 (Yann, 27/12/2026 : « les classements sont pas à jour avec les classements actuels ») : la liste « En face » et les balles
// montrent le classement d'aujourd'hui, pas celui de la feuille de match de la saison dernière.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const fn = n => (app.match(new RegExp("  function " + n + "\\([^\\n]*\\) \\{(?:[^\\n]*\\}\\n|[\\s\\S]*?\\n  \\}\\n)")) || [""])[0];
const mk = S => new Function("S", `var asked = [], UI = {}, NATIVE = true, O = ["30/1", "30", "15/5", "15/4", "15/3"];
  var T = { normRank: x => x }, E = { iso: d => d.toISOString().slice(0, 10), idx: r => O.indexOf(r) < 0 ? null : O.indexOf(r) }, MOIS_L = Array(12).fill("décembre");
  var today = () => new Date("2026-12-27T12:00:00Z"), relOnOrBefore = () => new Date("2026-12-01T12:00:00Z"), lmPer = t => t >= Date.parse("2026-12-01") ? "2026-12-01" : "2026-11-03";
  var kpMe = () => false, offline = () => false, route = () => "r", render = () => {}, save = () => {}, dN = () => "1er", kpNk = n => n, kpNmT = p => p.n, sjGIds = () => ({}), kpPl = () => [], kpPrevLoad = () => {}, kpPrevOf = () => ({ y: 2026 });
  var kpRost = () => ({ P: {}, nR: 0 }), kpPrevRost = () => ({ nR: 5, P: { 1: { id: "1", n: "Hugo", r: "30", rd: "2026-01-10", nR: 5 }, 2: { id: "2", n: "Paul", r: "15/5", rd: "2026-01-10", nR: 1 }, "n:leo": { id: "n:leo", n: "Léo", r: "30/1", rd: "2026-01-10", nR: 1 } } });
  var tenupQuery = (k, a) => { asked.push([k, a.ids]); return Promise.resolve({ at: Date.parse("2026-12-27"), L: a.ids.map(id => ({ id, rk: { 1: "15/3", 2: "15/5" }[id] })) }); };
  ${["kpRk", "kpRkSrc", "kpRkOk", "kpRkNeed", "kpRkLoad", "sjPlRk", "lmStore", "arFace", "arRks", "arRkNote"].map(fn).join("\n")}
  return { arFace, arRkNote, kpRk, asked, UI };`)(S);
test("les fiches sont relues une fois, puis la liste et les balles suivent le classement d'aujourd'hui", async () => {
  const S = { tenup: { linked: true } }, X = mk(S);
  let F = X.arFace({}, { id: 5 });
  assert.deepEqual(X.asked, [["ranks", ["2", "1"]]], "un joueur sans fiche Ten'Up n'est pas demandé");
  assert.match(X.arRkNote(F), /relit leurs classements/);
  await new Promise(r => setTimeout(r));
  F = X.arFace({}, { id: 5 });
  assert.deepEqual(F.B.map(q => q.n + " " + q.r), ["Hugo 15/3", "Paul 15/5", "Léo 30/1"], "Hugo est monté : il passe en tête");
  assert.deepEqual(F.rk, ["15/3", "15/5", "30/1"]);
  assert.equal(X.asked.length, 1, "pas de deuxième lecture avant la prochaine sortie");
  assert.equal(X.arRkNote(F), "Classements du 1er décembre, sauf Léo : celui de sa dernière feuille de match.");
});
test("lecture seule (lu) : rien n'est demandé, et l'ancien classement est dit comme tel", () => {
  const X = mk({ tenup: { linked: true } }), F = X.arFace({}, { id: 5 }, true);
  assert.equal(X.asked.length, 0); assert.equal(X.arRkNote(F), "Classements de leur dernière feuille de match.");
});
test("le plus récent l'emporte : une feuille de décembre passe avant une fiche ouverte en octobre", () => {
  const X = mk({ scout: { 1: { at: "2026-10-10", profil: { classement: "30" } } } });
  assert.equal(X.kpRk({ id: "1", r: "15/5", rd: "2026-12-12T09:00" }), "15/5");
  assert.equal(X.kpRk({ id: "1", r: "30/1", R: { rd: "2026-01-10" } }), "30");
});
