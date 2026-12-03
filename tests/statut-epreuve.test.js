// 4.85.3 : la situation du joueur sur chaque épreuve, lue sur la page Ten'Up connectée (relevé du 3/12 sur un vrai tournoi seniors+)
const test = require("node:test"), assert = require("node:assert/strict"), T = require("../web/tenup.js");
const ep = (id, st, why, open, add) => '{\\"id\\":' + id + ',\\"nature\\":\\"SM\\",\\"etatOuvertureInscription\\":null,\\"libelle\\":\\"Simple Messieurs\\",\\"btnAjouterVisible\\":' + add + ',\\"tarifAdulte\\":20,\\"estInscriptionOuverte\\":' + open + ',\\"etatInscriptionJoueur\\":\\"' + st + '\\",\\"raisonNonEligibilite\\":' + (why ? '\\"' + why + '\\"' : "null") + ',\\"statutWildcard\\":null,\\"double\\":false}';
const page = (eps) => '5:[\\"$\\",{\\"state\\":{\\"queries\\":[{\\"state\\":{\\"data\\":{\\"epreuves\\":[' + eps.join(",") + ']}}}]}}]';

test("epStFrom lit la situation de chaque épreuve (texte RSC échappé)", () => {
  const by = T.epStFrom(page([ep(666155, "INSCRIPTION_VALIDEE", "Vous êtes déjà inscrit à l'épreuve Simple Messieurs 35 ans.", false, false), ep(666157, "NON_ELIGIBLE", "Votre âge sportif (39 ans), ne vous permet pas de participer", false, false)]));
  assert.equal(by["666155"].st, "INSCRIPTION_VALIDEE");
  assert.equal(by["666157"].st, "NON_ELIGIBLE");
  assert.match(by["666157"].why, /âge sportif \(39 ans\)/);
  const f = { eps: [{ id: "666155" }, { id: "666157" }, { id: "1" }] }; T.epStMerge(f, by);
  assert.equal(f.eps[1].st, "NON_ELIGIBLE"); assert.equal(f.eps[2].st, undefined); assert.ok(f.stAt);
});

test("epStFrom : page sans épreuves = rien (on garde la lecture publique)", () => {
  assert.equal(T.epStFrom("<html>queue-it</html>"), null);
});
