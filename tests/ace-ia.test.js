// 4.167.0 (piste 6) : Ace comprend ce que tu écris, avec l'IA d'Apple sur l'iPhone. L'IA lit et rédige ; les chiffres viennent du moteur.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const AI = require("../web/ace-ia.js");
const W = path.join(__dirname, "../web"), app = fs.readFileSync(path.join(W, "app.js"), "utf8");
const swift = fs.readFileSync(path.join(__dirname, "../ios/App/App/AppDelegate.swift"), "utf8");

test("un chiffre inventé par l'IA bloque la réponse (on garde celle d'avant)", () => {
  const faits = ["Échanges courts : 35 % gagnés. Échanges longs : 63 % gagnés.", "Tie-breaks sur 12 mois : 2 gagnés sur 5."];
  assert.ok(AI.verifie("Sur les échanges courts tu fais 35 %, sur les longs 63 %. Au 3e set, garde l'échange.", faits).ok);
  const v = AI.verifie("Tu perds 72 % des échanges courts depuis le début de la saison, c'est trop.", faits);
  assert.equal(v.ok, false); assert.deepEqual(v.bad, ["72"]);
  assert.equal(AI.verifie("Court.", faits).ok, false, "trop court");
});

test("les chiffres lus : %, scores, classements, ordinaux ignorés", () => {
  assert.deepEqual(AI.nums("3-6 6-7, un 15/1, 35 %, le 1er set et le 3e set"), ["3", "6", "6", "7", "15", "1", "35"]);
});

test("la réponse en 3 parties, et sans format on garde le texte", () => {
  const p = AI.parts("CONSTAT: Abréger te coûte.\nACTION: Revers croisé long.\nTETE: Deux expirations.");
  assert.deepEqual(p, { constat: "Abréger te coûte.", action: "Revers croisé long.", tete: "Deux expirations." });
  assert.equal(AI.parts("Une réponse libre\nsur deux lignes.").constat, "Une réponse libre sur deux lignes.");
});

test("la base de coach suit la phrase : revers, fatigue, et toujours une règle pour la tête", () => {
  const ids = AI.regles("Au 3e set j'étais cuit, il me faisait courir côté revers", { cote: "revers", emotion: "fatigué" }).map(r => r.id);
  assert.ok(ids.includes("revers") && ids.includes("cuit"), ids.join());
  assert.ok(AI.regles("je menais 5-3 et je me suis crispé", {}).some(r => r.id === "mene"));
  const t = AI.regles("bonjour Ace", {}); assert.ok(t.some(r => r.e), "une règle pour la tête");
  assert.ok(AI.REGLES.every(r => !/double/i.test(r.id)), "jeu en simple");
});

test("le prompt ne contient que les faits donnés et le format", () => {
  const P = AI.redigerPrompt("Pourquoi je perds le dimanche ?", ["Le dimanche, sur 12 mois : 1 victoires sur 1 matchs."], AI.regles("dimanche", {}));
  assert.ok(P.includes("les seuls chiffres autorisés") && P.includes("CONSTAT:") && P.includes("Le dimanche"));
});

test("branché dans l'app : question libre et récit d'après-match, Montée+ et iPhone seulement", () => {
  assert.ok(/if \(\/\^ask:\/\.test\(q\)\) return iaAns\(c, q\);/.test(app), "coAnswer passe par iaAns");
  assert.ok(app.includes('"</p></div>" + iaReciHtml(m, W);'), "récit dans le débrief");
  assert.ok(/function iaOn\(\) \{ return !!\(IA\.ok && AI && Tenup && Tenup\.iaAsk && Tenup\.iaRead && isSup\(\)\); \}/.test(app), "Montée+ et IA présente");
  assert.ok(/AI\.verifie\(o\.text/.test(app), "chiffres vérifiés avant affichage");
  assert.ok(fs.readFileSync(path.join(W, "index.html"), "utf8").includes('src="ace-ia.js"'));
});

test("iPhone : IA locale seulement (jamais les serveurs d'Apple)", () => {
  for (const m of ["iaInfo", "iaRead", "iaAsk"]) assert.ok(swift.includes(`CAPPluginMethod(name: "${m}"`), m);
  assert.ok(swift.includes("SystemLanguageModel.default") && swift.includes("@Generable"));
  assert.ok(!/PrivateCloudCompute/.test(swift.replace(/\/\/.*$/gm, "")), "pas de Private Cloud Compute");
});
