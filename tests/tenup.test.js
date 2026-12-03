// Montée : liaison Ten'Up (tenup.js) : fonctions de lecture
const test = require("node:test"), assert = require("node:assert");
const T = require("../web/tenup.js");
test("classements normalisés", () => {
  assert.strictEqual(T.normRank("15/1"), "15/1");
  assert.strictEqual(T.normRank("nc"), "NC");
  assert.strictEqual(T.normRank("30 / 2"), "30/2");
});
test("équipes du club : département d'un championnat (3.74.1, rapport de Davy)", () => {
  assert.deepStrictEqual(T.champDeps("+35 ANS MESSIEURS - 70/90"), ["70", "90"]);
  assert.deepStrictEqual(T.champDeps("CHPT/EQUIPES HIVER SENIORS MESSIEURS - 58"), ["58"]);
  assert.deepStrictEqual(T.champDeps("EQUIPES JEUNES - 11/14 ANS - FILLES - 58"), ["58"]);
  assert.deepStrictEqual(T.champDeps("CD57-Equipes Hiver DAMES 2026"), ["57"]);
  assert.strictEqual(T.champDeps("CHAMPIONNAT SENIORS BFC MESSIEURS"), null);
  assert.strictEqual(T.champDeps("Championnats de France Interclubs Seniors Dames 2026"), null);
  assert.strictEqual(T.champDeps("Challenge National par équipes 9 ans Filles - Limoges"), null);
});
test("le script injecté dans Ten'Up contient tout ce qu'il appelle", async () => {
  global.location = { origin: "https://exemple.invalid", hostname: "tenup.fft.fr", pathname: "/" };
  global.document = { title: "", querySelectorAll: () => [] };
  global.fetch = async () => ({ ok: false, status: 404, json: async () => ({}), text: async () => "" });
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  for (const [k, a] of [["equipes", { all: 1, full: 1, club: "51900071", nomClub: "TC EXEMPLE", pid: "1", cids: [], known: {} }], ["equipes", { club: "51900071", nomClub: "TC EXEMPLE", pid: "1", known: {} }]]) {
    const out = String(await new AF(T.queryScript(k, a))());
    assert.ok(!/is not defined|ReferenceError/.test(out), out.slice(0, 200));
  }
});
test("tennis entreprise = championnat par équipes, pas une inscription (4.5.1, retour testeur)", () => {
  assert.strictEqual(T.kindOf("CH. REGIONAL TE MESSIEURS | Championnat"), "equipes");
  assert.strictEqual(T.kindOf("Tennis entreprise Division 2"), "equipes");
  assert.strictEqual(T.kindOf("Open TE de Lyon"), "tournoi");
  assert.strictEqual(T.kindOf("TOURNOI CNGT DE GRANDVILLARS"), "tournoi");
  assert.strictEqual(T.kindOf("Championnat individuel TE"), "champ");
});
test("4.6.0 : juge-arbitre et lieu d'une inscription (champs lus par motif)", () => {
  const x = { id: "FFT_1", installation: { nom: "Complexe des Sports", adresse: { adresse1: "12 allée des Sports", codePostal: "25000", ville: "Villeneuve" }, latitude: 47.2, longitude: 6.0 },
    jugeArbitre: { prenom: "Julien", nom: "MOREAU", telephone: "06 00 00 00 00", email: "ja@exemple.fr" } };
  const r = T.tuInfos(x);
  assert.deepStrictEqual(r.ja, { name: "Julien MOREAU", tel: "0600000000", mail: "ja@exemple.fr" });
  assert.strictEqual(r.addr, "12 allée des Sports, 25000 Villeneuve");
  assert.strictEqual(r.lat, 47.2);
  assert.deepStrictEqual(T.tuInfos({ id: 1 }), {});
});
test("4.6.0 : un tournoi de la recherche Ten'Up en forme Montée", () => {
  const t = T.tsMap({ id: 1001, libelle: "Open de Noël", dateDebut: "2026-12-12T00:00:00", dateFin: "2026-12-23", nomClub: "TC Beaulieu", dateLimiteInscription: "2026-12-08",
    installation: { ville: "Beaulieu" }, epreuves: [{ idEpreuve: 11, libelle: "Simple Messieurs", classementMin: { libelle: "30/1" }, classementMax: { libelle: "15/1" }, tarif: 22, nbInscrits: 18 },
      { idEpreuve: 12, libelle: "Double Mixte", tarif: 15 }] });
  assert.strictEqual(t.id, "1001"); assert.strictEqual(t.from, "2026-12-12"); assert.strictEqual(t.limit, "2026-12-08"); assert.strictEqual(t.city, "Beaulieu");
  assert.deepStrictEqual([t.eps[0].sex, t.eps[0].min, t.eps[0].max, t.eps[0].fee, t.eps[0].n, t.eps[0].dbl], ["H", "30/1", "15/1", 22, 18, false]);
  assert.strictEqual(t.eps[1].dbl, true);
  assert.strictEqual(T.tsMap({ libelle: "sans id" }), null);
});
test("4.6.0 : inscrits d'une épreuve (classements, liste d'attente, pas de noms)", () => {
  const m = T.inscritsMap({ tableau: [{ joueur: { idCrm: 5, nom: "X", classement: { libelle: "15/2" } } }, { classement: "30" }], listeAttente: [{ classement: "30/1" }] });
  assert.deepStrictEqual(m.list.map((x) => x.r), ["15/2", "30"]); assert.strictEqual(m.wait, 1);
  assert.ok(!JSON.stringify(m).includes('"X"'));
});
test("4.6.0 : les nouvelles lectures (tournois, inscrits) tournent dans le script injecté", async () => {
  global.location = { origin: "https://exemple.invalid", hostname: "tenup.fft.fr", pathname: "/" };
  global.document = { title: "", querySelectorAll: () => [] };
  global.fetch = async () => ({ ok: false, status: 404, json: async () => ({}), text: async () => "" });
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  for (const [k, a] of [["tournois", { from: "2026-12-01", to: "2027-01-31", lat: 47, lng: 6, km: 40, cp: "25000" }], ["fiche", { t: "FFT_1001" }], ["inscrits", { t: "1", e: "2" }], ["inscriptions", {}]]) {
    const out = String(await new AF(T.queryScript(k, a))());
    assert.ok(!/is not defined|ReferenceError/.test(out), k + " : " + out.slice(0, 200));
  }
});
test("4.11 : fiche (surface, épreuves) et favoris tournent dans le script injecté", async () => {
  global.location = { origin: "https://exemple.invalid", hostname: "tenup.fft.fr", pathname: "/" };
  global.document = { title: "", querySelectorAll: () => [] };
  const J = (u) => /\/epreuves$/.test(u) ? [{ eprId: 9, classementMin: "30", classementMax: "15/1", type: "MULTICHANCE" }]
    : /profil\/favoris$/.test(u) ? { tournoisFavoris: [{ id: 1001, idFavori: 77, libelle: "T" }] }
    : { codeSurfaces: ["TB"], courtList: [{ couvert: true }], prixEspece: 50, type: "T", paiementEnLigneObligatoire: true, epreuveList: [{ id: 9, typeEpreuve: "SM", nomEpreuve: "Simple" }] };
  global.fetch = async (u) => ({ ok: true, status: 200, json: async () => J(String(u)), text: async () => JSON.stringify(J(String(u))) });
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  for (const [k, a] of [["fiche", { t: "FFT_1001" }], ["favs", {}], ["favSet", { t: "1001" }], ["favDel", { fid: "77" }]]) {
    const out = String(await new AF(T.queryScript(k, a))());
    assert.ok(!/is not defined|ReferenceError|"error"/.test(out), k + " : " + out.slice(0, 300));
    if (k === "fiche") assert.ok(/Terre battue/.test(out) && /tmc/.test(out) && /"min":"30"/.test(out), out.slice(0, 400));
    if (k !== "fiche") assert.ok(/"fid":"77"/.test(out), out.slice(0, 300));
  }
});
test("tournois 4.6.0 : formats Ten'Up relevés le 25/11/2026", () => {
  assert.strictEqual(T.dispoLimFrom("Vous aviez jusqu&#x27;au 04/11/2026 pour modifier vos disponibilités"), "2026-11-04");
  assert.strictEqual(T.dispoLimFrom("Vous avez jusqu’au 1/12/2026 pour modifier vos disponibilités"), "2026-12-01");
  assert.strictEqual(T.dispoLimFrom("<p>Rien</p>"), "");
  const c = T.cardMap({ idHomologation: "MOJA_321545", libelleTournoi: "Open d'hiver", dateDebut: "2026-12-05", dateFin: "2026-12-20", club: { libelle: "TC Exemple" }, ville: "VILLE", distance: 12400, inscriptionEnLigne: true, naturesEpreuves: [] });
  assert.strictEqual(c.id, "321545"); assert.strictEqual(c.fav, false); assert.strictEqual(c.payOnline, false); assert.strictEqual(T.ficheMap({ paiementEnLigneObligatoire: true }).payReq, true); assert.strictEqual(c.km, 12); assert.strictEqual(c.eps, null);
  assert.strictEqual(T.cardsFrom('x{"nbResultats":1,"cards":[{"idHomologation":"A_1","libelleTournoi":"T"}]}y').cards.length, 1);
  const f = T.ficheMap({ mailJa: " ja@exemple.fr ", telephoneJa: "06 00 00 00 00", dateCloture: "2026-12-01T00:00", inscriptionEnLigne: true, epreuveList: [{ id: 7, typeEpreuve: "SM", nomEpreuve: "Simple messieurs" }, { id: 8, typeEpreuve: "DD", nomEpreuve: "Double dames" }] });
  assert.strictEqual(f.ja.tel, "0600000000"); assert.strictEqual(f.ja.mail, "ja@exemple.fr"); assert.strictEqual(f.closing, "2026-12-01");
  assert.strictEqual(f.eps[0].sex, "H"); assert.strictEqual(f.eps[1].sex, "F"); assert.strictEqual(f.eps[1].dbl, true);
  const g = T.ficheMap({ codeSurfaces: ["TB", "RES", "XX"], courtList: [{ couvert: true }, { couvert: false }], prixEspece: 100, prixLots: 0, libelleCategorie: "TMC Messieurs", type: "T", epreuveList: [{ id: 9, typeEpreuve: "SM", nomEpreuve: "Simple messieurs" }] });
  assert.deepStrictEqual(g.surf, ["Terre battue", "Résine"]); assert.strictEqual(g.cov, "mix"); assert.strictEqual(g.cash, 100); assert.strictEqual(g.lots, undefined); assert.strictEqual(g.tmc, true); assert.strictEqual(g.kind, "tournoi"); assert.strictEqual(T.ficheMap({ type: "C" }).kind, "indiv");
  T.epMerge(g, [{ eprId: 9, classementMin: "15/4 ", classementMax: "15/1 ", type: "MULTICHANCE", prixEspece: 100, prixLots: 50, mailConvocation: "x@exemple.fr" }]);
  assert.strictEqual(g.eps[0].min, "15/4"); assert.strictEqual(g.eps[0].max, "15/1"); assert.strictEqual(g.eps[0].fmt, "tmc"); assert.strictEqual(g.lots, 50);
  assert.ok(!JSON.stringify(g).includes("x@exemple.fr"));
  const fv = T.favsMap({ tournoisFavoris: [{ id: 328001, idFavori: 1234567, libelle: "Open d'hiver", dateDebut: "2027-01-09T00:00:00", dateFin: "2027-01-24", nomClub: "TC Exemple", inscriptionEnLigne: true, paiementEnLigne: false }] });
  assert.deepStrictEqual([fv[0].id, fv[0].fid, fv[0].from, fv[0].online], ["328001", "1234567", "2027-01-09", true]);
  const l = T.lieuMap({ nomClub: "TC Exemple", adresse1: "1 rue du Court", codePostal: "75001", ville: "PARIS", lat: 48.86, lng: 2.34 });
  assert.ok(/1 rue du Court/.test(l.addr)); assert.strictEqual(l.lat, 48.86);
  const i = T.tuInfos({ jugeArbitre: { idCrm: 1, nom: "MARTIN", prenom: "Julien" }, installation: { adresse1: null, codePostal: "75001", nom: "Salle", ville: "PARIS" } });
  assert.strictEqual(i.ja.name, "Julien MARTIN"); assert.strictEqual(i.place, "Salle");
});
test("indispos 4.6.0 : lecture jour par jour (relevé du 25/11/2026)", () => {
  const d = T.dispoDays({ disponibilites: [{ date: "2027-02-13", horaires: [{ heureDebut: "2027-02-13T18:30:00", heureFin: "2027-02-13T22:00:00", particuliere: true }] }] });
  assert.deepStrictEqual(d, [{ date: "2027-02-13", slots: [{ from: "18:30", to: "22:00", ex: true }] }]);
  assert.ok(/dispoDays/.test(T.queryScript("dispos", { t: "MOJA_1" })));
});
test("indispos 4.6.0 : créneaux habituels, numérotation des jours, contenu envoyé", () => {
  const gen = T.genMap({ personnes: [{ idCrm: 1, disponibilites: { generales: [{ jours: [1, 2, 3, 4, 5], heureDebut: "18:30:00", heureFin: "22:00:00" }, { jours: [6, 7], heureDebut: "09:00", heureFin: "20:00" }] } }] });
  assert.strictEqual(gen[1].hd, "09:00:00");
  // semaine du lundi 8 février 2027 : du lundi au vendredi 18 h 30 – 22 h, le week-end 9 h – 20 h, samedi 13 : exception
  const days = ["2027-02-08", "2027-02-09", "2027-02-10", "2027-02-11", "2027-02-12"].map(d => ({ date: d, slots: [{ from: "18:30", to: "22:00", ex: false }] }))
    .concat([{ date: "2027-02-13", slots: [{ from: "14:00", to: "18:00", ex: true }] }, { date: "2027-02-14", slots: [{ from: "09:00", to: "20:00", ex: false }] }]);
  assert.strictEqual(T.dzMapping(gen, days), "iso");
  assert.strictEqual(T.dzMapping(gen, days.map(d => d.date === "2027-02-08" ? { date: d.date, slots: [{ from: "07:00", to: "08:00", ex: false }] } : d)), null); // rien ne colle : on n'écrit pas
  let n = 0; const b = T.dzBody(gen, { "2027-02-13": [{ from: "14:00", to: "18:00" }], "2027-02-10": [] }, "iso", () => "id" + (n++));
  assert.deepStrictEqual(b.generales[0], { jours: [1, 2, 3, 4, 5], heureDebut: "18:30:00", heureFin: "22:00:00" });
  assert.deepStrictEqual(b.particulieres, [
    { disponible: false, dateDebut: "2027-02-10T18:30:00", dateFin: "2027-02-10T22:00:00", generaleId: "id0" },
    { disponible: false, dateDebut: "2027-02-13T09:00:00", dateFin: "2027-02-13T20:00:00", generaleId: "id1" },
    { disponible: true, dateDebut: "2027-02-13T14:00:00", dateFin: "2027-02-13T18:00:00" }]); // 4.11.6 : format de la page Ten'Up (habituel retiré, puis le voulu sans generaleId)
  assert.ok(/dzMapping/.test(T.queryScript("dispos", { t: "MOJA_1", from: "2027-02-08", to: "2027-02-14" })));
  assert.ok(/PUT/.test(T.queryScript("dispoSave", { t: "MOJA_1", body: {} })));
});

test("4.9.2 : épreuves jeunes et seniors+ reconnues dans les libellés", () => {
  for (const x of ["Tmc orange", "Open Jeunes", "11/12 ans", "U14 garçons", "Galaxie vert", "Plateau balle verte", "17/18 ans"]) assert.equal(T.youthOnly(x), true, x);
  for (const x of ["TMC Seniors", "Tournoi du Moulin Rouge", "Tournoi de Rougemont", "SM 4e série", "35 ans et +", "Simple Messieurs Seniors"]) assert.equal(T.youthOnly(x), false, x);
  assert.equal(T.seniorsPlus("35 ans et +"), 35); assert.equal(T.seniorsPlus("Senior +45"), 45); assert.equal(T.seniorsPlus("SM 4e série"), 0);
  assert.match(T.ageTxt({ libelleTournoi: "Tmc orange", club: { libelle: "TC Exemple" }, ville: "X" }), /Tmc orange/);
});

test("4.9.2 : nom du juge-arbitre lu sur la page du tournoi", () => {
  assert.equal(T.jaNameFrom('<div><span>Juge-arbitre</span><span><a href="/x">Jean DUPONT</a></span></div>'), "Jean Dupont");
  assert.equal(T.jaNameFrom('<p>Juge-arbitre</p><a href=x><span>Jean-Paul</span> <span>MARTIN-DURAND</span></a>'), "Jean-Paul Martin-Durand");
  assert.equal(T.jaNameFrom('<p>Juge-arbitre</p><a href=x>Voir le site</a>'), "");
  assert.equal(T.jaNameFrom("<p>rien</p>"), "");
});

test("4.9.3 : un jour retiré pour le tournoi (vide, sans particuliere) ne bloque pas la numérotation des jours", () => {
  const gen = T.genMap({ personnes: [{ disponibilites: { generales: [{ heureDebut: "14:00:00", heureFin: "22:00:00", jours: [6, 7] }, { heureDebut: "18:30:00", heureFin: "22:00:00", jours: [1, 2, 4, 5] }, { heureDebut: "20:00:00", heureFin: "22:00:00", jours: [3] }] } }] });
  const days = T.dispoDays({ disponibilites: [
    { date: "2027-02-12", horaires: [{ heureDebut: "2027-02-12T18:30:00", heureFin: "2027-02-12T22:00:00", particuliere: false }] },
    { date: "2027-02-13", horaires: [] },
    { date: "2027-02-14", horaires: [{ heureDebut: "2027-02-14T14:00:00", heureFin: "2027-02-14T22:00:00", particuliere: false }] }] });
  assert.equal(T.dzMapping(gen, days), "iso");
  assert.deepEqual(T.dzGenSlots(gen, "2027-02-13", "iso"), [{ from: "14:00", to: "22:00" }]);
  // le samedi retiré est renvoyé tel quel à l'enregistrement : pas dispo de 14 h à 22 h
  const b = T.dzBody(gen, { "2027-02-13": [] }, "iso", () => "u");
  assert.deepEqual(b.particulieres.map((x) => [x.disponible, x.dateDebut, x.dateFin]), [[false, "2027-02-13T14:00:00", "2027-02-13T22:00:00"]]);
});

test("4.9.3 : un tournoi garde sa copie des créneaux habituels (relevé de Yann : profil passé à 18 h, tournoi resté à 18 h 30)", () => {
  const pg = T.genMap({ personnes: [{ disponibilites: { generales: [{ heureDebut: "14:00:00", heureFin: "22:00:00", jours: [6, 7] }, { heureDebut: "18:00:00", heureFin: "22:00:00", jours: [1, 2, 4, 5] }, { heureDebut: "20:00:00", heureFin: "22:00:00", jours: [3] }] } }] });
  const days = T.dispoDays({ disponibilites: [
    { date: "2027-02-12", horaires: [{ heureDebut: "2027-02-12T18:30:00", heureFin: "2027-02-12T22:00:00", particuliere: false }] },
    { date: "2027-02-13", horaires: [] },
    { date: "2027-02-14", horaires: [{ heureDebut: "2027-02-14T14:00:00", heureFin: "2027-02-14T22:00:00", particuliere: false }] }] });
  const g = T.tourGen(pg, days);
  assert.deepEqual(T.dzGenSlots(g, "2027-02-12", "iso"), [{ from: "18:30", to: "22:00" }]); // vendredi : la copie du tournoi
  assert.deepEqual(T.dzGenSlots(g, "2027-02-13", "iso"), [{ from: "14:00", to: "22:00" }]); // samedi retiré : le profil
  assert.deepEqual(T.dzGenSlots(g, "2027-02-08", "iso"), [{ from: "18:00", to: "22:00" }]); // lundi pas vu : le profil
  assert.ok(/tourGen/.test(T.queryScript("dispos", { t: "MOJA_1", from: "2027-02-12", to: "2027-02-14" })));
});

test("4.10 : créneaux habituels du profil (lecture, fusion, envoi des 7 jours)", () => {
  const j = { utilisateurs: [{ idCrm: 1, codeClub: null, disponibilites: [
    { jour: 1, horaires: [{ heureDebut: "1970-01-01T18:00:00", heureFin: "1970-01-01T22:00:00", idDisponibilite: 9 }] },
    { jour: 6, horaires: [{ heureDebut: "1970-01-01T14:00:00", heureFin: "1970-01-01T22:00:00", idDisponibilite: 8 }] }] }] };
  const p = T.profMap(j);
  assert.deepEqual(p.week[1], [{ from: "18:00", to: "22:00", id: 9 }]); assert.deepEqual(p.week[3], []);
  // 10 h – 14 h + 14 h – 22 h = 10 h – 22 h ; 14 h – 18 h dans 14 h – 22 h = 14 h – 22 h
  assert.deepEqual(T.slotsMerge([{ from: "14:00", to: "22:00" }, { from: "10:00", to: "14:00" }]).slots.map((x) => [x.from, x.to]), [["10:00", "22:00"]]);
  assert.equal(T.slotsMerge([{ from: "14:00", to: "16:00" }, { from: "20:00", to: "22:00" }]).merged.length, 0);
  const w = Object.assign({}, p.week, { 6: [{ from: "14:00", to: "16:00" }, { from: "20:00", to: "22:00" }] });
  // 4.11.6 : comme la page Ten'Up : le samedi 14 h – 22 h (id 8) devient 14 h – 16 h (même id, PUT) + 20 h – 22 h (nouveau, POST) ; lundi inchangé : rien
  const pl = T.profPlan(p, w, "2026-11-26");
  assert.deepEqual(pl.put.utilisateurs[0].disponibilites, [{ jour: 6, horaires: [{ idDisponibilite: 8, heureDebut: "2026-11-26T14:00:00.000Z", heureFin: "2026-11-26T16:00:00.000Z" }] }]);
  assert.deepEqual(pl.post.utilisateurs[0].disponibilites, [{ jour: 6, horaires: [{ heureDebut: "2026-11-26T20:00:00.000Z", heureFin: "2026-11-26T22:00:00.000Z" }] }]);
  assert.equal(pl.put.utilisateurs[0].idCrm, 1); assert.equal(pl.put.utilisateurs[0].codeClub, null); assert.deepEqual(pl.del, []);
  assert.deepEqual(T.weekGen(w), [{ jours: [1], hd: "18:00:00", hf: "22:00:00" }, { jours: [6], hd: "14:00:00", hf: "16:00:00" }, { jours: [6], hd: "20:00:00", hf: "22:00:00" }]);
  assert.ok(T.weekSame(p.week, p.week)); assert.ok(!T.weekSame(p.week, w));
});

test("4.11.6 : créneaux habituels, tous les cas d'envoi (relevé de la page « Mon compte », 26/11)", () => {
  const p = { idCrm: 1, codeClub: null, week: { 1: [{ from: "18:00", to: "22:00", id: 11 }], 2: [], 3: [{ from: "20:00", to: "22:00", id: 13 }], 4: [{ from: "18:00", to: "22:00", id: 14 }], 5: [], 6: [{ from: "10:00", to: "12:00", id: 16 }, { from: "14:00", to: "22:00", id: 17 }], 7: [] } };
  const d = (b) => b ? b.utilisateurs[0].disponibilites.map((x) => x.jour + ":" + x.horaires.map((h) => (h.idDisponibilite || "+") + "@" + h.heureDebut.slice(11, 16) + "-" + h.heureFin.slice(11, 16)).join(",")).join(" ") : "";
  const go = (ch) => { const pl = T.profPlan(p, Object.assign({}, p.week, ch), "2026-11-26"); return [d(pl.put), d(pl.post), pl.del.join(",")]; };
  assert.deepEqual(go({}), ["", "", ""]); // rien changé : rien envoyé
  assert.deepEqual(go({ 4: [{ from: "20:00", to: "22:00" }] }), ["4:14@20:00-22:00", "", ""]); // jeudi à partir de 20 h (le cas de Yann) : modifié, avec son id
  assert.deepEqual(go({ 2: [{ from: "18:00", to: "22:00" }] }), ["", "2:+@18:00-22:00", ""]); // mardi ajouté
  assert.deepEqual(go({ 3: [] }), ["", "", "13"]); // mercredi : pas dispo
  assert.deepEqual(go({ 6: [{ from: "14:00", to: "22:00" }] }), ["", "", "16"]); // samedi matin retiré, l'après-midi gardé tel quel
  assert.deepEqual(go({ 6: [{ from: "09:00", to: "12:00" }, { from: "14:00", to: "22:00" }] }), ["6:16@09:00-12:00", "", ""]);
  assert.deepEqual(go({ 6: [{ from: "09:00", to: "22:00" }] }), ["6:16@09:00-22:00", "", "17"]); // deux créneaux réunis en un
  assert.deepEqual(go({ 1: [{ from: "08:00", to: "10:00" }, { from: "18:00", to: "22:00" }] }), ["", "1:+@08:00-10:00", ""]); // un créneau en plus le lundi
  assert.deepEqual(go({ 1: [{ from: "18:00", to: "20:00" }, { from: "21:00", to: "22:00" }] }), ["1:11@18:00-20:00", "1:+@21:00-22:00", ""]);
  // aucune donnée perso dans ce qui part, à part l'identifiant Ten'Up que la page envoie elle-même
  const pl = T.profPlan(p, Object.assign({}, p.week, { 2: [{ from: "18:00", to: "22:00" }] }), "2026-11-26");
  assert.deepEqual(Object.keys(pl.post.utilisateurs[0]), ["idCrm", "codeClub", "disponibilites"]);
});

test("4.10 : une indispo « juste un moment » retire ce moment des créneaux", () => {
  assert.deepEqual(T.slotsMinus([{ from: "18:00", to: "22:00" }], "18:00", "20:00"), [{ from: "20:00", to: "22:00" }]);
  assert.deepEqual(T.slotsMinus([{ from: "14:00", to: "22:00" }], "16:00", "20:00"), [{ from: "14:00", to: "16:00" }, { from: "20:00", to: "22:00" }]);
  assert.deepEqual(T.slotsMinus([{ from: "18:00", to: "22:00" }], "08:00", "12:00"), [{ from: "18:00", to: "22:00" }]);
});

test("4.11.1 : le nom d'un tournoi dit son sexe et sa fourchette de classement", () => {
  assert.equal(T.nameSex("TMC Femmes TC Kingersheim"), "F");
  assert.equal(T.nameSex("TMC Hommes 15/4 à 15/1"), "H");
  assert.equal(T.nameSex("Open Messieurs & Dames"), "");
  assert.deepEqual(T.nameRange("TMC 30/3-30/1 MANDEURE"), ["30/3", "30/1"]);
  assert.deepEqual(T.nameRange("TMC NC-30/2 TC CERNAY"), ["NC", "30/2"]);
  assert.deepEqual(T.nameRange("TMC Hommes 15/4 à 15/1 ASM Belfort"), ["15/4", "15/1"]);
  assert.equal(T.nameRange("Tournoi 19-20 décembre"), null);
});

test("4.11.1 : epMerge garde âges, sexe et dates d'inscription de l'épreuve", () => {
  const f = { eps: [{ id: "7", name: "Simple Messieurs Senior" }] };
  T.epMerge(f, [{ eprId: 7, ageMinAutorise: 19, ageMaxAutorise: 44, messieurs: true, dames: false, dateHeureClotureInscription: "2027-02-15T23:59:00", dateHeureOuvertureInscription: "2026-11-15T00:00:00", classementMin: "15/4 ", classementMax: "15/1 ", type: "MULTICHANCE" }]);
  const e = f.eps[0];
  assert.equal(e.aMin, 19); assert.equal(e.aMax, 44); assert.equal(e.sex, "H"); assert.equal(e.close, "2027-02-15"); assert.equal(e.open, "2026-11-15"); assert.equal(e.max, "15/1");
});

test("4.11.2 : relevé caché des dispos, aucune valeur perso ne passe", () => {
  const r = T.dispoRaw({ idCrm: 123456, nom: "MOREAU", email: "a@b.fr", dateNaissance: "1990-01-01", disponibilites: [{ date: "2027-02-13", horaires: [], particuliere: false, statut: "GENERALE" }], h: "14:00:00", tel: "0601020304" });
  assert.deepEqual(r, { idCrm: "#", nom: "…", email: "…", dateNaissance: "…", disponibilites: [{ date: "2027-02-13", horaires: [], particuliere: false, statut: "GENERALE" }], h: "…", tel: "…" });
  assert.ok(/dispoRaw/.test(T.queryScript("dispos", { t: "MOJA_1" })));
});

test("4.11.6 : on écrit exactement comme la page Ten'Up (relevé du 26/11 sur le compte de Yann)", () => {
  const gen = [{ jours: [1, 2, 4, 5], hd: "18:30:00", hf: "22:00:00" }, { jours: [3], hd: "20:00:00", hf: "22:00:00" }, { jours: [6, 7], hd: "14:00:00", hf: "22:00:00" }];
  const p = (b) => b.particulieres.map((x) => [x.disponible, x.dateDebut.slice(11, 16), x.dateFin.slice(11, 16), "generaleId" in x]);
  assert.deepEqual(p(T.dzBody(gen, { "2027-02-10": [{ from: "19:45", to: "22:00" }] }, "iso", () => "u")), [[false, "20:00", "22:00", true], [true, "19:45", "22:00", false]]); // plus tôt
  assert.deepEqual(p(T.dzBody(gen, { "2027-02-10": [{ from: "20:30", to: "22:00" }] }, "iso", () => "u")), [[false, "20:00", "22:00", true], [true, "20:30", "22:00", false]]); // plus tard
  assert.deepEqual(p(T.dzBody(gen, { "2027-02-13": [{ from: "16:00", to: "21:00" }] }, "iso", () => "u")), [[false, "14:00", "22:00", true], [true, "16:00", "21:00", false]]); // le samedi 13 de Yann
  assert.deepEqual(p(T.dzBody(gen, { "2027-02-13": [{ from: "10:00", to: "12:00" }, { from: "15:00", to: "18:00" }] }, "iso", () => "u")), [[false, "14:00", "22:00", true], [true, "10:00", "12:00", false], [true, "15:00", "18:00", false]]); // deux morceaux
  assert.deepEqual(p(T.dzBody(gen, { "2027-02-13": [] }, "iso", () => "u")), [[false, "14:00", "22:00", true]]); // pas dispo
  assert.deepEqual(p(T.dzBody(gen, { "2027-02-13": [{ from: "14:00", to: "22:00" }] }, "iso", () => "u")), []); // comme d'habitude : rien
  assert.deepEqual(p(T.dzBody(gen, { "2027-02-13": [{ from: "14:00", to: "18:00" }, { from: "18:00", to: "22:00" }] }, "iso", () => "u")), []); // morceaux qui se touchent = habituel
  const b = T.dzBody(gen, { "2027-02-13": [] }, "iso", () => "u");
  assert.deepEqual(b.generales.map((g) => g.jours), [[1, 2, 4, 5], [3], [6, 7]]); // les habituels du tournoi repartent tels quels
});

test("4.11.6 : lecture de la page Ten'Up (flux RSC), le juge-arbitre ne passe jamais", () => {
  const o = { generales: [{ jours: [6, 7], heureDebut: "14:00:00", heureFin: "22:00:00" }, { jours: [1, 2, 4, 5], heureDebut: "18:30:00", heureFin: "22:00:00" }, { jours: [3], heureDebut: "20:00:00", heureFin: "22:00:00" }],
    particulieres: [{ disponible: false, dateDebut: "2027-02-13T14:00:00", dateFin: "2027-02-13T22:00:00" }, { disponible: true, dateDebut: "2027-02-13T16:00:00", dateFin: "2027-02-13T21:00:00" }, { disponible: false, dateDebut: "2027-02-20T14:00:00", dateFin: "2027-02-20T22:00:00" }],
    dateModification: "2027-02-03", isModifiable: true, jugeArbitre: { nom: "EXEMPLE", email: "ja@exemple.invalid", tel: "0600000000" } };
  const j = JSON.stringify(o);
  for (const rsc of ['1:["$","div",null,{}]\n2:{"state":{"data":' + j + '}}\n', '3:"' + j.replace(/"/g, '\\"') + '"']) {
    const pg = T.dzPageFrom(rsc);
    assert.ok(pg, "page lue");
    assert.ok(!/exemple\.invalid|0600000000|EXEMPLE/.test(JSON.stringify(pg)), "rien du juge-arbitre");
    assert.equal(pg.lim, "2027-02-03"); assert.equal(pg.mod, true);
    const d = T.dzPageDays(pg, "2027-02-12", "2027-02-21");
    const at = (x) => d.find((y) => y.date === x).slots;
    assert.deepEqual(at("2027-02-12"), [{ from: "18:30", to: "22:00", ex: false }]); // vendredi habituel
    assert.deepEqual(at("2027-02-13"), [{ from: "16:00", to: "21:00", ex: true }]); // samedi 13 changé
    assert.deepEqual(at("2027-02-14"), [{ from: "14:00", to: "22:00", ex: false }]);
    assert.deepEqual(at("2027-02-17"), [{ from: "20:00", to: "22:00", ex: false }]); // mercredi
    assert.deepEqual(at("2027-02-20"), []); // pas dispo, vraiment vide
  }
  assert.equal(T.dzPageFrom("<html>rien</html>"), null);
  const v3 = Object.assign({}, o); delete v3.jugeArbitre; // la réponse JSON v3 (recupererJugeArbitre=false)
  assert.deepEqual(T.dzPageDays(T.dzPageFrom(v3), "2027-02-13", "2027-02-13"), [{ date: "2027-02-13", slots: [{ from: "16:00", to: "21:00", ex: true }] }]);
});

test("4.11.3 : deux morceaux qui se touchent n'en font qu'un à la lecture", () => {
  const d = T.dispoDays({ disponibilites: [{ date: "2027-02-10", horaires: [{ heureDebut: "2027-02-10T20:00:00", heureFin: "2027-02-10T22:00:00", particuliere: false }, { heureDebut: "2027-02-10T19:45:00", heureFin: "2027-02-10T20:00:00", particuliere: true }] }] });
  assert.deepStrictEqual(d, [{ date: "2027-02-10", slots: [{ from: "19:45", to: "22:00", ex: true }] }]);
});
test("4.11.4 : relecture courte du club, la division d'une équipe est lue à part (la page d'une poule ne la donne pas)", async () => {
  global.location = { origin: "https://exemple.invalid", hostname: "tenup.fft.fr", pathname: "/" };
  global.document = { title: "", querySelectorAll: () => [] };
  const poule = { phase: { id: 3, poules: [{ id: 4, nom: "POULE A" }] }, poule: { id: 4, nom: "POULE A", equipes: [{ id: 10, nom: "TC EXEMPLE 1", classement: 1 }, { id: 11, nom: "AS VALLON 1", classement: 2 }], rencontres: [] } };
  global.fetch = async (u) => {
    const ok = (j) => ({ ok: true, status: 200, json: async () => j, text: async () => JSON.stringify(j) });
    if (/\/v1\/championnats-equipes\/900\/divisions\/7\/phases\/3\/poules\/4$/.test(u)) return ok(poule);
    if (/\/v1\/championnats-equipes\/900\/divisions\/7$/.test(u)) return ok({ division: { id: 7, nom: "DIVISION 1" }, phase: poule.phase });
    return { ok: false, status: 404, json: async () => ({}), text: async () => "" };
  };
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  const out = String(await new AF(T.queryScript("equipes", { all: 1, club: "51900071", nomClub: "TC EXEMPLE", pid: "1", cids: [], known: { 900: [{ d: 7, p: 3, q: 4 }] } }))());
  assert.ok(out.indexOf("MONTEE1") === 0, out.slice(0, 200));
  const champs = JSON.parse(out.slice(7)).champs;
  assert.ok(champs.length >= 1);
  champs.forEach((c) => assert.strictEqual(c.div, "DIVISION 1"));
});

test("4.85.3 : « open » de Ten'Up ne met plus une épreuve en liste d'attente (false sur presque toutes, relevé du 3/12)", () => {
  const f = { eps: [{ id: "7", name: "Simple Messieurs 45 ans" }] };
  T.epMerge(f, [{ eprId: 7, open: false, ageMinAutorise: 45, dateHeureOuvertureInscription: "2026-12-01T00:00:00" }]);
  assert.equal(f.eps[0].full, undefined);
  const app = require("fs").readFileSync(require("path").join(__dirname, "../web/app.js"), "utf8");
  assert.ok(!/L'épreuve est pleine/.test(app)); // plus de liste d'attente devinée
  assert.ok(/best\.aMin >= 35 && e\.aMin > best\.aMin/.test(app)); // seniors+ : la tranche d'âge du joueur
});
