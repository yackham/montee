// 4.187.0 (Davy, 20/12/2026 : « En face » vide à la 1re journée) : l'édition d'avant du championnat, l'équipe de même nom, ses feuilles.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../web/tenup.js"), "utf8");
const i = src.indexOf('    if (KIND === "eqAvant") {'), body = src.slice(i, src.indexOf('    if (KIND === "equipes") {', i));
const run = (routes, A) => { const asked = [], location = { origin: "" };
  const fetch = u => { const k = u.replace("/api/back/public/v1/championnats-equipes", ""); asked.push(k); return Promise.resolve(k in routes ? { ok: true, json: () => Promise.resolve(routes[k]) } : { ok: false, status: run.ko && run.ko.test(k) ? 503 : 404 }); };
  return new Function("KIND", "A", "fetch", "location", "ok", "err", body)("eqAvant", A, fetch, location, x => x, e => ({ error: String(e) })).then(r => ({ r, asked })); };
const eq = (id, nom) => ({ id, nom }), po = (d, q, E, R) => ({ championnat: { divisions: [{ id: 1, nom: "Division 1" }, { id: 2, nom: "Division 2" }] }, division: { id: d }, phase: { id: 9, poules: [{ id: q }, { id: q + 1 }] }, poule: { id: q, equipes: E, rencontres: R || [] } });
const A = { c: "50", nom: "Hiver seniors 2027", e: 7, en: "US Plaine 1", y: 2027, div: "Division 2" };
const nod = o => Object.assign(o, { division: null, phase: null });
const base = { "/50/equipes/7": { codeClub: "51900001" }, "?millesime=2026&typeRecherche=R&codeLigue=51": [{ id: 40, nom: "HIVER SENIORS 2026" }], "/40": po(1, 10, [eq(1, "AS Vallon 1")]) };
test("trouve l'équipe dans une autre division et rend ses feuilles, sans arbitre", async () => {
  const { r, asked } = await run(Object.assign({}, base, { "/40/divisions/2": po(2, 20, [eq(2, "RC Bords 2")]),
    "/40/divisions/2/phases/9/poules/21": nod(po(2, 21, [eq(3, "U.S. PLAINE 1")], [{ id: 5, idEquipe1: 3, idEquipe2: 4, idEquipeGagnante: 3, dateReelle: "2026-01-10" }, { id: 6, idEquipe1: 3, idEquipe2: 4 }])),
    "/40/divisions/2/phases/9/poules/21/rencontres/5": { jugeArbitre: { nom: "x" }, matchs: [{ arbitre: { nom: "y" } }] } }), A);
  assert.strictEqual(r.t, 3); assert.strictEqual(r.y, 2026); assert.strictEqual(r.R.length, 1); assert.ok(!r.R[0].data.jugeArbitre && !r.R[0].data.matchs[0].arbitre);
  assert.ok(asked.indexOf("/40/divisions/1") < 0, "sa division de cette saison d'abord");
});
test("pas d'édition d'avant, ou équipe absente : rien", async () => {
  assert.deepStrictEqual((await run({ "/50/equipes/7": { codeClub: "51900001" } }, A)).r, { none: 1 });
  assert.deepStrictEqual((await run(base, A)).r, { none: 1 });
});
test("Ten'Up en panne pendant la recherche : une erreur, jamais « rien trouvé »", async () => {
  for (const ko of [/millesime/, /divisions/]) { run.ko = ko; const { r } = await run(ko.test("?millesime") ? { "/50/equipes/7": { codeClub: "51900001" } } : base, A).finally(() => { run.ko = null; }); assert.ok(r.error && !r.none, String(ko)); }
});
test("une seule division en panne n'empêche pas de trouver l'équipe ailleurs", async () => {
  run.ko = /divisions\/2$/; const X = Object.assign({}, base, { "/40/divisions/1": po(1, 10, [eq(3, "US PLAINE 1")], [{ id: 5, idEquipe1: 3, idEquipe2: 4, idEquipeGagnante: 3 }]), "/40/divisions/1/phases/9/poules/10/rencontres/5": { matchs: [] } });
  const { r } = await run(X, A).finally(() => { run.ko = null; }); assert.strictEqual(r.t, 3);
});
