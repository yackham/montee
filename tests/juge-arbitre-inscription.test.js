// 4.212.0 : un tournoi où tu es inscrit garde le juge-arbitre, l'adresse et tes dispos lus sur Ten'Up.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const APP = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const grab = (n) => { const a = APP.indexOf("  function " + n + "("), b = APP.indexOf("\n  }\n", a); assert.ok(a > 0, n); return APP.slice(a, b + 4); };
const { insFicheSet, insKeep } = new Function(grab("insFicheSet") + grab("insKeep") + "return { insFicheSet, insKeep };")();
const FICHE = { surf: ["Terre battue"], cov: "in", ja: { name: "Luc Moreau", tel: "0600000001", mail: "ja@exemple.fr" }, addr: "1 rue de l'Exemple", place: "TC Exemple", lat: 47.6, lng: 6.8, hours: "Semaine à partir de 18 h et week-end" };

test("la fiche Ten'Up d'un tournoi où tu es inscrit est gardée en entier", () => {
  const m = {}; insFicheSet(m, FICHE);
  assert.deepStrictEqual(m.ja, FICHE.ja);
  for (const k of ["surf", "cov", "addr", "place", "lat", "lng", "hours"]) assert.deepStrictEqual(m[k], FICHE[k], k);
  const seul = {}; insFicheSet(seul, { addr: "2 rue de l'Exemple" }); assert.strictEqual(seul.addr, "2 rue de l'Exemple"); assert.strictEqual(seul.ja, undefined);
});

test("une nouvelle lecture des inscriptions ne perd ni la fiche ni les dispos", () => {
  const om = { dz: { days: [] }, dzOff: { "2027-01-09": 1 } }; insFicheSet(om, FICHE);
  const nm = insKeep(om, { dispoLim: "2027-01-05", ja: { name: "Luc MOREAU", tel: "", mail: "" } });
  assert.deepStrictEqual(nm.ja, { name: "Luc MOREAU", tel: "0600000001", mail: "ja@exemple.fr" });
  for (const k of ["fiAt", "fiV", "surf", "cov", "hours", "dz", "dzOff"]) assert.deepStrictEqual(nm[k], om[k], k);
  assert.strictEqual(nm.dispoLim, "2027-01-05");
});
