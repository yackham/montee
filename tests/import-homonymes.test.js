// Montée 4.177.1 : import du mail de poule, adversaire avec beaucoup d'homonymes sur Ten'Up.
// Retour de Yann (17/12) : le bon joueur (même classement, même club que le mail) n'était pas proposé.
// On teste la vraie fonction de app.js (impRankHits), extraite du fichier. Noms et clubs d'exemple, génériques.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const T = require("../web/tenup.js"), E = require("../web/engine.js");
const SRC = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const grab = (name) => { const i = SRC.indexOf("  function " + name + "("); assert.ok(i > 0, name); const j = SRC.indexOf("\n  function ", i + 5); return SRC.slice(i, j) + "\n"; };
const line = (start) => { const i = SRC.indexOf(start); assert.ok(i > 0, start); return SRC.slice(i, SRC.indexOf("\n", i)) + "\n"; };
const F = new Function("T", "E", line("  var CLUB_STOP =") + grab("clubToks") + grab("impRankHits") + "return impRankHits;")(T, E);

const H = (id, rank, club, ville, age) => ({ id: String(id), prenom: "Julien", nom: "MOREAU", rank, club, ville, age });
// 9 homonymes, le bon en 9e position (Ten'Up ne range pas par pertinence)
const HITS = [H(1, "NC", "", "VILLE-A", 35), H(2, "", "", "", 40), H(3, "", "", "", 26), H(4, "15/3", "TC Lambda", "", 38), H(5, "NC", "", "", 47),
  H(6, "NC", "", "", 40), H(7, "", "", "", 44), H(8, "30", "AS Omega", "", 29), H(9, "15/5", "Tennis Club d'Exempleville", "EXEMPLEVILLE", 36)];

test("le classement et le club du mail désignent le bon homonyme, même au-delà du 6e", () => {
  const R = F({ rank: "15/5", club: "Tennis Club D'Exempleville" }, HITS, {});
  assert.strictEqual(R.pick.id, "9"); assert.ok(R.mail);
  assert.strictEqual(R.hits[0].id, "9"); assert.strictEqual(R.hits.length, 9);
});

test("le club seul suffit quand le classement du mail manque", () => {
  assert.strictEqual(F({ rank: "", club: "TC Exempleville" }, HITS, {}).pick.id, "9");
});

test("deux homonymes au même classement sans club pour départager : on laisse choisir", () => {
  const two = HITS.concat([H(10, "15/5", "", "", 50)]);
  const R = F({ rank: "15/5", club: "" }, two, {});
  assert.strictEqual(R.pick, null);
  assert.deepStrictEqual(R.hits.slice(0, 2).map((h) => h.id).sort(), ["10", "9"]);
});

test("sans info dans le mail, les clubs de la poule départagent comme avant", () => {
  const R = F({}, HITS, { lambda: 2 });
  assert.strictEqual(R.pick.id, "4"); assert.ok(!R.mail);
});

test("classement de l'inscription dépassé d'un cran : le club passe devant", () => {
  // le mail dit 15/5 ; le joueur du club est monté 15/4, un homonyme d'un autre club est resté 15/5
  const hits = [H(1, "15/5", "AS Omega", "", 30), H(2, "15/4", "Tennis Club d'Exempleville", "", 36), H(3, "NC", "", "", 40)];
  const R = F({ rank: "15/5", club: "TC Exempleville" }, hits, {});
  assert.strictEqual(R.pick.id, "2"); assert.strictEqual(R.hits.length, 3);
});

test("sans club dans le mail, un cran d'écart reste un candidat", () => {
  const hits = [H(1, "NC", "", "", 30), H(2, "15/3", "", "", 36), H(3, "30", "", "", 40)];
  const R = F({ rank: "15/4", club: "" }, hits, {});
  assert.strictEqual(R.pick.id, "2"); assert.strictEqual(R.hits[0].id, "2");
});
