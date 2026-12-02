// 4.80.1 : au premier plan, les lectures seules de l'app passent d'abord par la lecture directe (iPhone : NativeTenup, moteur JavaScript nu).
// Chaque lecture de la liste TQ_DIRECT doit tourner sans page Ten'Up : rien d'appelé qui n'existe pas dans NativeTenup.poly.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const R = path.join(__dirname, "..");
const T = require("../web/tenup.js");
const swift = fs.readFileSync(path.join(R, "ios/App/App/AppDelegate.swift"), "utf8");
const poly = swift.split('static let poly = """')[1].split('    """')[0];
const app = fs.readFileSync(path.join(R, "web/app.js"), "utf8");
const kinds = app.match(/var TQ_DIRECT = \/\^\(([^)]+)\)\$\//)[1].split("|");
const ARGS = { tournois: { from: "2026-12-03", to: "2027-01-28", ville: "Exemple", lat: 47.6, lng: 6.8, km: 40 }, fiche: { t: "123", light: 1 }, fiches: { list: ["1", "2"], light: 1 },
  favs: {}, search: { nom: "MOREAU", prenom: "Julien" }, searchMany: { list: [{ nom: "MOREAU", prenom: "Julien" }] }, player: { id: "1", lic: "1234567A" }, ranks: { list: [] }, inscrits: { t: "1", e: "2" } };
function run(script) {
  return new Promise((resolve) => {
    const ctx = {}; vm.createContext(ctx);
    ctx.__nfetch = (url, m, h, b, id) => setImmediate(() => vm.runInContext("__nres", ctx)(id, 404, ""));
    ctx.__ntimer = (id, ms) => setTimeout(() => vm.runInContext("__tfire", ctx)(id), Math.min(ms, 5));
    ctx.__ndone = (t) => resolve(t); ctx.__lsget = () => null; ctx.__lsset = () => {};
    vm.runInContext(poly, ctx);
    vm.runInContext("(async function () {\n" + script + "\n})().then(function (r) { __ndone(String(r)); }, function (e) { __ndone(\"MONTEE-ERR \" + String(e && e.message || e)); });", ctx);
  });
}
test("lectures directes : aucune ne dépend de la page Ten'Up", async () => {
  assert.ok(kinds.length >= 5 && !kinds.some((k) => /Save|Set|Del/.test(k)), "jamais une écriture : " + kinds);
  for (const k of kinds) {
    const out = await run(T.queryScript(k, ARGS[k] || {}));
    assert.ok(!/is not defined|ReferenceError|TypeError: .* is not a function|ouvre tenup/.test(out), k + " : " + out.slice(0, 200));
  }
});
