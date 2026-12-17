// Sentinelle des synchros (17/12/2026) : le moteur, sans réseau. Lecture seule, arrêt au premier refus,
// aucune valeur de réponse dans le rapport, toutes les adresses du code surveillées.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const S = require("../scripts/sentinelle/moteur.js")();
const CAT = require("../scripts/sentinelle/catalogue.js");
const { rapport, code } = require("../scripts/sentinelle/rapport.js");

const rep = (status, corps, type) => ({ status, type: type || "application/json", texte: typeof corps === "string" ? corps : JSON.stringify(corps) });
const passage = (cat, http, o) => S.sonder(cat, Object.assign({ mode: "public", source: "tenup", reperes: { tournoi: 1 }, http, attendre: () => Promise.resolve() }, o));

test("la forme ne garde que des noms de champs", () => {
  assert.deepStrictEqual(S.forme({ a: 1, b: { c: "x" }, l: [{ d: 1 }, { e: 2 }] }), ["a", "b", "b.c", "l", "l[].d", "l[].e"]);
  assert.deepStrictEqual(S.forme({ "123456": { n: 1 } }), ["#", "#.n"]); // une clé qui est un identifiant n'est pas un champ
});

test("les états : 401 attendu, 403 et 429 arrêtent, 404 disparue, page web au lieu de données", () => {
  const e = { id: "x", lus: ["a"] };
  assert.strictEqual(S.classer(e, rep(200, { a: 1 })).etat, "ok");
  assert.strictEqual(S.classer(e, rep(200, { b: 1 })).etat, "changee");
  assert.strictEqual(S.classer(e, rep(200, { a: 1 }), ["a", "z"]).etat, "a-regarder");
  assert.strictEqual(S.classer({ id: "x", attendu: [401] }, rep(401, {})).etat, "vivante");
  assert.ok(S.classer(e, rep(403, "")).stop);
  assert.ok(S.classer(e, rep(429, "")).stop);
  assert.strictEqual(S.classer(e, rep(404, {})).etat, "disparue");
  assert.strictEqual(S.classer(e, rep(200, "<html>queue-it</html>", "text/html")).etat, "bloquee");
  assert.strictEqual(S.classer(e, rep(200, "<html></html>", "text/html")).etat, "changee");
  assert.strictEqual(S.classer(e, { status: 0, erreur: "réseau" }).etat, "panne");
});

test("aucune écriture n'est jamais appelée, même dans le navigateur connecté", async () => {
  const vues = [];
  const http = (e, url, corps) => { vues.push(e); return Promise.resolve(rep(200, {})); };
  await passage(CAT, http, { mode: "connecte", reperes: { tournoi: 1, tournoiInscrit: 1, ville: "x", jour: "2026-01-01", saison: 2027, favori: 1, creneau: 1 } });
  assert.ok(vues.length > 10);
  vues.forEach(e => { assert.ok(!e.ecriture, e.id); assert.ok((e.methode || "GET") === "GET" || e.corps !== undefined, e.id); });
  CAT.filter(e => e.ecriture).forEach(e => assert.ok(!vues.includes(e), e.id));
});

test("sans connexion : les adresses connectées sont touchées sans identifiant réel et doivent répondre 401", async () => {
  const urls = [];
  const r = await passage(CAT.filter(e => e.id === "palmares"), (e, u) => { urls.push(u); return Promise.resolve(rep(401, {})); });
  assert.deepStrictEqual(urls, ["/api/back/v1/personnes/0/palmares/tennis?millesime&mobile=false"]);
  assert.strictEqual(r.resultats[0].etat, "vivante");
});

test("un refus arrête le passage : plus aucun appel après un 429", async () => {
  let n = 0;
  const cat = [1, 2, 3].map(i => ({ id: "a" + i, notion: "n", source: "tenup", acces: "public", chemin: "/x" + i }));
  const r = await passage(cat, () => { n++; return Promise.resolve(rep(429, "")); });
  assert.strictEqual(n, 1);
  assert.deepStrictEqual(r.resultats.map(x => x.etat), ["bloquee", "non-testee", "non-testee"]);
  assert.strictEqual(code([r]), 2);
});

test("les valeurs suivent d'une adresse à l'autre en mémoire, mais n'entrent jamais dans le rapport", async () => {
  const cat = [{ id: "a", notion: "n", source: "tenup", acces: "public", chemin: "/a" },
    { id: "b", notion: "n", source: "tenup", acces: "public", chemin: "/b/{x}", params: { x: "a:**.idSecret" } }];
  const urls = [];
  const r = await passage(cat, (e, u) => { urls.push(u); return Promise.resolve(rep(200, { joueur: { nom: "Joueur Exemple", idSecret: 987654 } })); });
  assert.deepStrictEqual(urls, ["/a", "/b/987654"]);
  const md = rapport([r]);
  assert.ok(!/Joueur Exemple|987654/.test(md));
  assert.ok(!/Joueur Exemple|987654/.test(JSON.stringify(r)));
});

test("OpenFFT : pas testée tant que l'API n'est pas ouverte, et le rapport met les deux sources côte à côte", async () => {
  const t = await passage(CAT.filter(e => e.id === "tournoi_fiche"), () => Promise.resolve(rep(200, Object.fromEntries(CAT[0].lus.map(k => [k, 1])))));
  const o = await passage(CAT, () => { throw new Error("aucun appel"); }, { source: "openfft" });
  assert.ok(o.resultats.length >= 1 && o.resultats.every(x => x.etat === "non-testee"));
  const md = rapport([t, o]);
  assert.match(md, /\| Fiche d'un tournoi \| Montée \+ Vitre \| ✅ répond comme prévu \| ⚪ pas testée \| oui \|/);
});

test("inventaire : chaque adresse écrite dans web/tenup.js est surveillée ou écartée avec sa raison", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "web", "tenup.js"), "utf8"), chemins = CAT.map(e => e.chemin);
  const absentes = [...new Set([...src.matchAll(/["'`](\/api\/[^"'`\\]*)/g)].map(m => m[1]))]
    .filter(l => !CAT.ignorees[l] && !chemins.some(c => c.startsWith(l) || c.startsWith(l.replace(/\?.*$/, ""))));
  assert.deepStrictEqual(absentes, [], "à ajouter dans scripts/sentinelle/catalogue.js");
});

test("catalogue : identifiants uniques, et aucune donnée de joueur dans les repères", () => {
  const ids = CAT.map(e => e.id);
  assert.strictEqual(new Set(ids).size, ids.length);
  const rp = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "scripts", "sentinelle", "reperes.json"), "utf8"));
  assert.deepStrictEqual(Object.keys(rp).sort(), ["note", "tournoi", "ville"]);
  CAT.filter(e => e.methode && e.methode !== "GET" && e.corps === undefined).forEach(e => assert.ok(e.ecriture, e.id + " : écriture non marquée"));
});
