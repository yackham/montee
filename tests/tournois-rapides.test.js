// 4.80.0 (Yann : « accélérer le chargement sans tout péter ») : la recherche de tournois lit ses pages ensemble,
// les fiches de la liste se lisent par paquets dans UNE lecture Ten'Up, 3 à la fois, en gardant l'ordre de Ten'Up
const test = require("node:test"), assert = require("node:assert");
const T = require("../web/tenup.js");
const AF = Object.getPrototypeOf(async function () {}).constructor;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function setup(handler) {
  global.location = { origin: "https://tenup.fft.fr", hostname: "tenup.fft.fr", pathname: "/" };
  global.document = { title: "", querySelectorAll: () => [] };
  const st = { urls: [], live: 0, max: 0 };
  global.fetch = async (u) => { st.urls.push(u); st.live++; st.max = Math.max(st.max, st.live); try { return await handler(u); } finally { st.live--; } };
  return st;
}
const run = async (k, a) => T.decode(String(await new AF(T.queryScript(k, a))()));
const res = (o, ok = true) => ({ ok, status: ok ? 200 : 404, json: async () => o, text: async () => (typeof o === "string" ? o : JSON.stringify(o)) });

test("recherche de tournois : pages lues ensemble, ordre de Ten'Up gardé", async () => {
  const st = setup(async (u) => {
    const n = +u.match(/page=(\d+)/)[1]; await wait(n === 2 ? 30 : 5); // la page 2 arrive après la 3 : l'ordre doit rester 1, 2, 3
    const cards = []; for (let i = 0; i < (n < 3 ? 24 : 2); i++) cards.push({ idHomologation: "T" + (n * 100 + i), libelleTournoi: "Tournoi " + n + "-" + i, dateDebut: "2026-12-12" });
    return res('0:x\n1:' + JSON.stringify({ nbResultats: 50, cards }));
  });
  const r = await run("tournois", { from: "2026-12-03", to: "2027-01-28", ville: "Exemple", lat: 47.6, lng: 6.8, km: 40 });
  assert.strictEqual(r.list.length, 50);
  assert.strictEqual(r.list[0].id, "100"); assert.strictEqual(r.list[24].id, "200"); assert.strictEqual(r.list[48].id, "300");
  assert.strictEqual(st.urls.length, 3); assert.ok(st.max >= 2, "pages 2 et 3 en même temps");
});

test("fiches de la liste : une lecture pour plusieurs, 3 à la fois au plus, une fiche en erreur n'arrête pas les autres", async () => {
  const st = setup(async (u) => {
    await wait(10); const id = (u.match(/tournois\/(\d+)/) || [])[1];
    if (id === "13") return res({}, false);
    if (/epreuves$/.test(u)) return res([]);
    return res({ libelleCategorie: "Open", dateCloture: "2026-12-10", epreuveList: [{ id: "e" + id, nomEpreuve: "Simple Messieurs", typeEpreuve: "SM" }] });
  });
  const r = await run("fiches", { list: ["11", "12", "13", "14", "15", "16"], light: 1 });
  assert.deepStrictEqual(r.list.map((x) => x.id).sort(), ["11", "12", "14", "15", "16"]);
  assert.ok(r.list.every((x) => x.f.eps && x.f.eps.length === 1));
  assert.ok(st.max <= 9, "3 fiches à la fois (fiche + épreuves + ta situation chacune, 4.85.3) : " + st.max);
  assert.ok(st.urls.every((u) => !/installations/.test(u)), "lecture légère");
});

test("une fiche seule : tournoi et épreuves demandés ensemble", async () => {
  const st = setup(async (u) => { await wait(10); return /epreuves$/.test(u) ? res([]) : res({ epreuveList: [] }); });
  const r = await run("fiche", { t: "77", light: 1 });
  assert.ok(r && !r.error); assert.strictEqual(st.max, 3); // 4.85.3 : + la page Ten'Up connectée (ta situation sur chaque épreuve)
});
