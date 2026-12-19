// 4.184.0 : lecture du règlement d'un championnat par équipes (PDF reçu par mail). Texte d'exemple générique, tel que pdf.js le rend (lignes).
const test = require("node:test"), assert = require("node:assert");
const PDF = require("../web/pdfimport.js");
const L = [
  "COMITE DEPARTEMENTAL EXEMPLE", "INTERCLUBS D’HIVER : REGLEMENTS 2027",
  "La date limite pour l’inscription des équipes est le 04 décembre 2026.",
  "Les rencontres se dérouleront aux dates suivantes :", "➢ Dimanche 3 janvier 2027 à 9h00", "➢ Dimanche 10 janvier 2027 à 9h00", "➢ Dimanche 07 février 2027 à 9h00",
  "Les rencontres pourront être avancées ou reculées, sous réserve de l’accord des 2 capitaines. Le report ne peut dépasser la date du 14 février", "2027.",
  "➢ Toutes les rencontres se dérouleront avec le classement 2027 au jour de la rencontre (et non pas celui de", "décembre). Les équipes seront composées de 3 joueurs minimum",
  "➢ Lors de chaque rencontre, tout joueur d’une équipe doit avoir un classement inférieur ou égal à celui du moins", "bien classé de l’équipe supérieure",
  "Format des rencontres", "➢ Les rencontres comprennent 3 simples et 1 double. Les joueurs de simple peuvent participer au double.",
  "➢ Tous les matches rapportent 1 point", "➢ Les rencontres se déroulent dans l’ordre suivant : Simple 3, Simple 2, Simple 1, Double",
  "Format des parties", "➢ Simple & Double : Format 2 - 2 sets à 6 jeux, 3e set super jeu décisif à 10 pts"
];

test("règlement : format, ordre, parties, points, composition, dates", () => {
  const r = PDF.regParse(L);
  assert.strictEqual(r.ns, 3); assert.strictEqual(r.nd, 1); assert.strictEqual(r.sd, 1);
  assert.deepStrictEqual(r.ordre, ["Simple 3", "Simple 2", "Simple 1", "Double"]);
  assert.deepStrictEqual(r.parties, { f: 2, sets: 2, jeux: 6, sjd: 10 });
  assert.strictEqual(r.ptsMatch, 1); assert.strictEqual(r.cjour, 1); assert.strictEqual(r.min, 3); assert.strictEqual(r.sup, 1);
  assert.deepStrictEqual(r.dates.map(d => d.d + " " + d.h), ["2027-01-03 09:00", "2027-01-10 09:00", "2027-02-07 09:00"]); // la date limite d'inscription n'est pas une rencontre
  assert.strictEqual(r.report, "2027-02-14"); assert.strictEqual(r.cap2, 1);
  assert.ok(PDF.regOk(r));
});

test("un PDF sans format ni dates n'est pas pris pour un règlement", () => {
  const r = PDF.regParse(["Facture", "Total 30 euros"]);
  assert.ok(!PDF.regOk(r)); assert.strictEqual(r.ns, undefined);
});

test("format écrit en lettres", () => {
  const r = PDF.regParse(["Chaque rencontre comprend quatre simples et deux doubles."]);
  assert.strictEqual(r.ns, 4); assert.strictEqual(r.nd, 2);
});

test("pdf.js coupe les mots et les nombres : les dates sont quand même lues", () => {
  const r = PDF.regParse(["➢\tDimanche 1 0 ja nvier 202 7 à 9h00", "➢\tDimanche 0 7 février 202 7 à 9h00", "Le report ne peut dépasser la date du 1 4 février", "202 7."]);
  assert.deepStrictEqual(r.dates.map(d => d.d), ["2027-01-10", "2027-02-07"]);
  assert.strictEqual(r.report, "2027-02-14");
});
