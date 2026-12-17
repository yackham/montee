// 4.168.0 (piste 6) : Ace comprend ce que tu écris, avec l'IA d'Apple sur l'iPhone. L'IA lit et rédige ; les chiffres viennent du moteur.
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

// 4.178.1 (Yann, 17/12) : « Tu peux me dire ce que tu penses de moi » donnait « J'ai compris : ton rêvers »
test("lecture : on ne garde que ce que la phrase dit vraiment", () => {
  const vague = AI.nettoie("Tu peux me dire ce que tu penses de moi", { ok: true, cote: "rêvers", emotion: "confiant", jour: "lundi" });
  assert.strictEqual(vague.cote, ""); assert.strictEqual(vague.jour, ""); assert.strictEqual(vague.emotion, "");
  assert.strictEqual(AI.precis(vague), false, "rien de précis : Ace répond comme avant");
  const L = AI.nettoie("Samedi j'étais crispé en menant 5-3, mon revers est parti", { ok: true, jour: "Samedi", score: "5-3", emotion: "crispé", cote: "rêvers" });
  assert.strictEqual(L.jour, "samedi"); assert.strictEqual(L.score, "5-3"); assert.strictEqual(L.emotion, "crispé"); assert.strictEqual(L.cote, "revers");
  const D = AI.nettoie("Parle moi de mon dernier match", { ok: true, cote: "revers" });
  assert.strictEqual(D.cote, ""); assert.strictEqual(D.dernier, true); assert.ok(AI.precis(D));
  assert.deepStrictEqual(AI.compris(D).map(x => x.l), ["ton dernier match"]);
  assert.strictEqual(AI.parts("CONSTAT: sur 12 mois, 3 victoires.\nACTION: joue.\nTETE: respire.").constat.charAt(0), "S");
});

test("consignes : la règle de coach mot pour mot, jamais réécrite par l'IA", () => {
  const R = AI.regles("mon coup droit part à la faute", {});
  const o = AI.consignes(AI.parts("CONSTAT: 14 victoires sur 29.\nACTION: fais un coup droit qui part à la faute.\nTETE: respire."), R);
  assert.ok(/^Vise 1 mètre/.test(o.action), o.action);
  assert.ok(/^Une expiration longue/.test(o.tete), o.tete);
  assert.strictEqual(o.constat, "14 victoires sur 29.");
});

test("4.179 : un coup sans IA, mot seul = relance, coup + problème = la consigne écrite (Yann, « Droit »)", () => {
  assert.deepEqual(AI.coupLu("Droit"), { id: "cd", l: "ton coup droit", m: "Mon coup droit", pb: null });
  assert.equal(AI.coupLu("mon revers est nul").pb, null, "plainte vague : on demande ce qui coince");
  assert.equal(AI.coupLu("Mon coup droit : part dehors").pb, "dehors");
  assert.equal(AI.coupLu("Mon service : je fais des doubles fautes").pb, "double");
  assert.equal(AI.coupLu("Je perds mon service à 30-30").pb, "pression");
  assert.equal(AI.coupLu("Je rate mes retours").id, "retour");
  assert.equal(AI.coupLu("Il monte au filet"), null, "pas une question sur MON coup");
  assert.equal(AI.coupLu("j'ai le droit de jouer deux tournois ?"), null, "« droit » seul seulement dans une phrase courte");
  assert.equal(AI.coupLu("combien de matchs depuis mon retour"), null);
  // chaque choix de relance retombe sur une consigne, et chaque consigne a ses 3 parties
  AI.COUPS.forEach(c => AI.coupChoix({ id: c.id, m: c.m }).forEach(x => {
    const o = AI.coupLu(x.q); assert.ok(o && o.id === c.id && o.pb, x.q);
    const r = AI.coupRep(o); assert.ok(r && r.c && r.a && r.t, x.q);
  }));
});
