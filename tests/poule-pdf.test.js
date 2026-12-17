// Montée 4.46.0 : la poule reçue en PDF joint (feuille « JasperReports » des comités), une ou TOUTES les poules du championnat.
// Règle de Yann (30/11) : on ne garde que la poule du joueur connecté, sinon celle des joueurs cités dans le mail, sinon on lui demande.
// Noms, clubs et numéros d'exemple, génériques. On teste les vraies fonctions (pdfimport.js et app.js).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const E = require("../web/engine.js"), T = require("../web/tenup.js"), PDF = require("../web/pdfimport.js");
const SRC = fs.readFileSync(path.join(__dirname, "../web/app.js"), "utf8");
const grab = (name) => { const i = SRC.indexOf("  function " + name + "("); assert.ok(i > 0, name); const j = SRC.indexOf("\n  function ", i + 5); return SRC.slice(i, j) + "\n"; };
const line = (start) => { const i = SRC.indexOf(start); assert.ok(i > 0, start); return SRC.slice(i, SRC.indexOf("\n", i)) + "\n"; };
function load(me) {
  const code = line("  var MOIS_RX =") + line("  var RK_RX =") + line("  var TEL_RX =") +
    grab("telNorm") + grab("tableParse").replace(/\n  \/\/[^\n]*\n  \/\/[^\n]*\n$/, "\n") + grab("mailParse") + grab("nameTokens") +
    grab("pdfSameP") + grab("nameEdit") + grab("pdfNearP") + grab("pdfMatchP") + grab("pdfMeToks") + grab("pdfPick") + grab("pdfApply") +
    "\nreturn { mailParse, pdfPick, pdfApply };";
  const S = { tenup: { me: {} }, profile: { name: me || "" } };
  return new Function("E", "T", "S", "today", "dN", "MOIS", code)(E, T, S, () => new Date(2026, 10, 30), (d) => d.getDate(), ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]);
}

// une page de poule en paysage, comme les comités l'exportent (texte tourné : a = 0, b = taille)
function page(p, n, ppl, opts) {
  opts = opts || {};
  const it = [], t = (x, y, s, sz) => it.push({ p, s, x, y, a: 0, b: sz || 10 });
  t(18, 40, "Simple Messieurs Senior (3S)"); t(22, 389, "INDIVIDUELS"); t(22, 664, "JA :Arbitre Exemple"); t(32, 40, "Phase 1 - 30 à 15/4", 6);
  t(79, 11, "Poule " + n, 22);
  const pairs = []; for (let i = 0; i < ppl.length; i++) for (let j = i + 1; j < ppl.length; j++) pairs.push([i, j]);
  pairs.forEach(([i, j], k) => {
    const x = 106 + 30 * k, A = ppl[i], B = ppl[j];
    t(x + 1, 207, "Vs", 9);
    t(x, 60, (A.short || A.nom + " " + A.prenom) + " " + A.rank); t(x + 13, 64, A.club, 6);
    t(x, 262, (B.short || B.nom + " " + B.prenom) + " " + B.rank); t(x + 13, 262, B.club, 6);
  });
  ppl.forEach((P, k) => { t(142 + 45 * k, 486, P.nom + " " + P.prenom + " (" + P.rank + (opts.split ? "" : " )")); if (opts.split) t(142 + 45 * k, 594, ")"); t(153 + 45 * k, 464, "1"); });
  return it;
}
const J = (nom, prenom, rank, club, short) => ({ nom, prenom, rank, club, short });
const P1 = [J("MOREAU", "Julien", "15/4", "TC DE LA VALLEE"), J("PETIT", "Thomas", "30", "AS DES ETANGS"), J("BERNARD", "Lucas", "15/5", "TC DE LA VALLEE"), J("DURAND", "Hugo", "15/5", "CLUB DU PLATEAU"), J("MARTIN", "Alex", "30", "AS DES ETANGS")];
const P2 = [J("GARNIER", "Paul", "15/4", "TC DU LAC"), J("FAURE", "Nicolas", "30", "AS DES ETANGS"), J("LE GALL", "Jean-pierre", "30", "TC DU LAC", "LE GALL J."), J("SIMON", "Eric", "15/4", "CLUB DU PLATEAU")];
const P3 = [J("MOREL", "Cedric", "15/5", "TC DU LAC"), J("GIRARD", "Benoit", "30", "TC DE LA VALLEE"), J("FONTAINE", "Simon", "15/4", "CLUB DU PLATEAU")];
const ALL = PDF.pouleParse(page(0, 1, P1).concat(page(1, 2, P2, { split: true }), page(2, 3, P3)));

test("un PDF avec toutes les poules : chaque poule à part, joueurs, classements, clubs et matchs", () => {
  assert.strictEqual(ALL.title, "Simple Messieurs Senior (3S)");
  assert.strictEqual(ALL.cat, "Phase 1 - 30 à 15/4");
  assert.strictEqual(ALL.kind, "champ");
  assert.deepStrictEqual(ALL.poules.map((q) => [q.n, q.ppl.length, q.matches.length]), [["1", 5, 10], ["2", 4, 6], ["3", 3, 3]]);
  assert.deepStrictEqual(ALL.poules[0].ppl[0], { name: "Julien Moreau", nom: "Moreau", prenom: "Julien", rank: "15/4", club: "TC DE LA VALLEE" });
  // nom abrégé dans les matchs (« LE GALL J. »), complet dans le classement, parenthèse sur un autre bloc
  const lg = ALL.poules[1].ppl[2];
  assert.strictEqual(lg.name, "Jean-Pierre Le Gall"); assert.strictEqual(lg.club, "TC DU LAC");
  assert.ok(ALL.poules[1].ppl.every((x) => x.club), "un club par joueur");
  assert.deepStrictEqual(ALL.poules[0].matches[0], [0, 1]); // le joueur de gauche d'abord
});

test("on garde la poule du joueur connecté, jamais les autres", () => {
  const F = load("Alex Martin"), P = F.mailParse("Bonjour,\nCi-joint votre poule.");
  const i = F.pdfPick(P, ALL); assert.strictEqual(i, 0);
  const R = F.pdfApply(P, ALL, i);
  assert.deepStrictEqual(R.ppl.map((x) => x.name), P1.map((x) => x.prenom + " " + x.nom[0] + x.nom.slice(1).toLowerCase()));
  assert.ok(R.ppl[4].me, "c'est moi");
  assert.strictEqual(R.pdf.other, 2);
});

test("sinon, la poule des joueurs cités dans le mail (numéros repris)", () => {
  const F = load("Inconnu Personne"), P = F.mailParse("Nicolas Faure - 06 12 34 56 78\nJean-Pierre Le Gall - 07 11 22 33 44");
  const i = F.pdfPick(P, ALL); assert.strictEqual(i, 1);
  const R = F.pdfApply(P, ALL, i);
  assert.strictEqual(R.ppl.length, 4, "aucun joueur de la poule ignoré");
  assert.strictEqual(R.ppl.find((x) => /Faure/.test(x.name)).tel, "0612345678");
  assert.strictEqual(R.ppl.find((x) => /Gall/.test(x.name)).tel, "0711223344");
  assert.strictEqual(R.poule, "2");
});

test("ni mon nom ni ceux du mail : Montée demande laquelle (sauf s'il n'y a qu'une poule)", () => {
  const F = load("Inconnu Personne");
  assert.strictEqual(F.pdfPick(F.mailParse("Bonjour"), ALL), -1);
  const one = PDF.pouleParse(page(0, 1, P1));
  assert.strictEqual(F.pdfPick(F.mailParse("Bonjour"), one), 0);
});

test("PDF des coordonnées (tableau Nom / Prénom / Téléphone / Mail) : numéros repris", () => {
  const F = load("Alex Martin");
  const coord = "Nom\tPrénom\tTéléphone portable\tAdresse mail\nMOREAU\tJulien\t0612345678\tj.moreau@exemple.fr\nPETIT\tThomas\t0623456789\tt.petit@exemple.fr";
  const R = F.pdfApply(F.mailParse(coord), ALL, 0);
  assert.strictEqual(R.ppl[0].tel, "0612345678"); assert.strictEqual(R.ppl[1].tel, "0623456789"); assert.strictEqual(R.ppl[2].tel, "");
});

test("le mail sans joueur : une consigne n'est plus le nom de l'épreuve, « au plus tard le » est la date limite", () => {
  const F = load("Alex Martin");
  const P = F.mailParse("Bonjour à tous,\n\nCi-joint votre poule.\n\nBien sélectionner en bas l’onglet correspondant à votre championnat\n\nRetour des résultats au plus tard le 24 janvier 2027\n\nhttps://docs.google.com/spreadsheets/d/EXEMPLE/edit?usp=sharing");
  assert.strictEqual(P.title, "");
  assert.strictEqual(P.to, "2027-01-24");
  assert.strictEqual(P.resUrl, "https://docs.google.com/spreadsheets/d/EXEMPLE/edit?usp=sharing");
});

test("qui reçoit : d'après l'ordre des matchs, seulement si le mail dit que le joueur de gauche reçoit", () => {
  const F = load("Alex Martin");
  const R = F.pdfApply(F.mailParse("Le joueur de gauche reçoit celui de droite."), ALL, 0);
  assert.ok(R.ppl.slice(0, 4).every((x) => x.host === "him"), "Alex est à droite dans tous ses matchs de l'exemple");
  const R2 = F.pdfApply(F.mailParse("Bonjour"), ALL, 0);
  assert.ok(R2.ppl.every((x) => !x.host));
});

// 4.177.1 (Yann, 17/12) : le comité écrit mal deux noms dans le mail ; le PDF a la bonne orthographe, le numéro doit suivre
test("un nom mal écrit dans le mail garde son numéro (une faute par mot)", () => {
  const F = load("Alex Martin"), P = F.mailParse("Alex Martin 06.10.20.30.40\nJulen Moreau 06.11.22.33.44\nThomas Petitt 06.22.33.44.55\nLucas Bernard 06.33.44.55.66\nHugo Durand 06.44.55.66.77");
  const R = F.pdfApply(P, ALL, F.pdfPick(P, ALL));
  const tel = (n) => R.ppl.filter((x) => x.name === n)[0].tel;
  assert.strictEqual(tel("Julien Moreau"), "0611223344");
  assert.strictEqual(tel("Thomas Petit"), "0622334455");
  assert.strictEqual(tel("Lucas Bernard"), "0633445566");
});

test("deux fautes sur un nom court ou un autre prénom : pas de rapprochement hasardeux", () => {
  const F = load("Alex Martin"), P = F.mailParse("Alex Martin 06.10.20.30.40\nJean Moreau 06.11.22.33.44\nThomas Pitet 06.22.33.44.55");
  const R = F.pdfApply(P, ALL, 0);
  const tel = (n) => R.ppl.filter((x) => x.name === n)[0].tel;
  assert.strictEqual(tel("Julien Moreau"), ""); assert.strictEqual(tel("Thomas Petit"), "");
});
