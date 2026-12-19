// 4.183.1 (Yann, 19/12/2026) : « J'ai récupéré les votes mais j'arrive pas à les intégrer ». Sur iPhone, la lecture de la capture
// « Voir les votes » rend souvent le nom et l'heure du vote sur UNE ligne (« Prénom Nom… aujourd'hui 09:58 ») : la ligne entière était
// écartée comme une heure, donc « Je n'ai pas trouvé de vote ». On retire l'heure et on garde le nom (noms d'exemple génériques).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const fn = n => { const i = src.indexOf("  function " + n + "("); let d = 0; for (let k = src.indexOf("{", i); k < src.length; k++) { if (src[k] === "{") d++; else if (src[k] === "}" && !--d) return src.slice(i, k + 1); } };
const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."], JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const E = { parseDate: s => new Date(s + "T12:00:00") }, dN = d => d.getDate(), tmNm = x => x, tmOf = () => null;
const R = [["2027-01-03", 1, ""], ["2027-01-10", 2, "T.C. Exemple 1"], ["2027-01-31", 4, ""]];
const c = { cal: R.map(r => ({ d: r[0], j: r[1] })), me: { mine: "A" } };
const rs = R.map((r, i) => ({ id: "r" + i, d: r[0], a: "A", b: "B", an: "Mon Club 1", bn: r[2], dom: r[2] ? "B" : "A" }));
const kpPollU = () => rs, kpTeamNm = () => "Mon Club 1";
const stamp = (src.match(/  var KP_VO_STAMP = .*/) || [""])[0];
const api = eval(stamp + ["kpNk", "kpJ", "kpDay", "kpOpp", "kpPollQ", "kpPollOpt", "kpVoParse"].map(fn).join("\n") + ";({kpVoParse})");
const rows = L => L.map((t, i) => ({ t, x: 0.1, y: i / 100 }));
const want = { julienmoreau: ["r2", "r1"], thomasmartin: ["r2"], lucasbernard: ["r2"] };
const check = L => { const S = api.kpVoParse(c, [rows(L)]).seen; assert.deepStrictEqual(Object.keys(S).sort(), Object.keys(want).sort()); Object.keys(want).forEach(k => assert.deepStrictEqual(Object.keys(S[k].o).sort(), want[k].slice().sort())); return S; };
test("nom et heure lus sur des lignes séparées", () => {
  check(["Votes du sondage", "Mon Club 1 : qui est dispo ?", "J4 · dim. 31 janv. · à", "domicile", "3 votes", "Julien Moreau", "aujourd'hui 09:58", "Thomas Martin", "hier 16:04", "Lucas Bernard", "16/12/2026 22:01", "J2 · dim. 10 janv. · chez T.C.", "Exemple 1", "1 vote", "Julien Moreau", "aujourd’hui 09:58"]);
});
test("nom et heure lus sur la même ligne (iPhone) : les votes sont gardés", () => {
  const S = check(["Votes du sondage", "Mon Club 1 : qui est dispo ?", "J4 · dim. 31 janv. · à domicile 3 votes", "Julien Moreau… aujourd'hui 09:58", "Thomas Martin hier 16:04", "Lucas Bernard 16/12/2026 22:01", "J2 · dim. 10 janv. · chez T.C.", "Exemple 1 1 vote", "Julien Moreau... aujourd’hui 09:58"]);
  assert.strictEqual(S.julienmoreau.nm, "Julien Moreau", "les points de suspension de WhatsApp sont retirés du nom");
});
test("un nom coupé par WhatsApp (« MORE… ») retrouve son joueur", () => {
  assert.ok(/y\.indexOf\(x\) === 0/.test(fn("kpVoWho")));
});
