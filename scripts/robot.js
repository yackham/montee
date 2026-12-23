// Robot d'audit de Montée (audit du 16/12/2026) : ouvre chaque écran avec le jeu d'essai et le mesure avec la mesure
// commune du socle (scripts/robot-ecran.js, la même que dans Vitre). Ne fait échouer que sur une erreur JavaScript
// un double trait de séparation (scripts/robot-traits.js) ou un défilement de côté ; zones et textes sont relevés pour suivi.
// Usage : npm run robot [-- <thème> <largeur> <dossier de captures>]
const L = require("./contrastes/lib.js"), R = require("./robot-ecran.js"), { doublesTraits } = require("./robot-traits.js"), fs = require("fs");
const th = process.argv[2] || "nuit", W = +(process.argv[3] || 390), OUT = process.argv[4];
const st = require("./contrastes/st2.js")("toi"); st.aceSeen = 1; st.revDone = 1; st.seenNotes = require("./contrastes/lib.js").notesV(); st.prefs.theme = th;
// un tournoi cible, pour que « Ce qui arrive » ait toutes ses lignes (cible, adversaires, en attente)
const jr = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10); st.tz = st.tz || { cp: "90000", city: "Ville-Exemple", lat: 47.64, lng: 6.86, km: 40, wk: 8 };
st.cible = { id: "8001", name: "Open du TC Exemple", from: jr(49), to: jr(56), club: "TC EXEMPLE", city: "VILLE-EXEMPLE", rg: "NC à 15/1", ep: "Simple Messieurs Senior", at: jr(0) };
st.plans = (st.plans || []).concat([{ id: "9900123", name: "Paul MARTIN", rank: "15/4", day: jr(6), time: "" }]);
// L'alerte « 3 week-ends de suite » de l'Agenda, sous un jour à plusieurs dates (Yann, 23/12 : deux traits avant l'alerte) : les 3 derniers samedis du
// mois prochain, deux matchs le dernier
{ const n = new Date(), f = new Date(n.getFullYear(), n.getMonth() + 2, 0, 12), sam = new Date(f.getTime() - (f.getDay() + 1) % 7 * 864e5), iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  [14, 7, 0, 0].forEach((k, i) => st.plans.push({ id: "990020" + i, name: ["Léo PETIT", "Noé GIRARD", "Théo MOREL", "Max FOURNIER"][i], rank: "15/4", day: iso(new Date(sam.getTime() - k * 864e5)), time: "" })); }
const ROUTES = process.env.ECRANS ? process.env.ECRANS.split(",").map(x => x === "accueil" ? "" : x) : ["", "palmares", "courbes", "projection", "tournois", "trouver", "moi", "moi/fiche", "agenda-equipes", "coach", "saison", "faf", "seance", "materiel", "badges", "reglages", "reglages/apparence", "notifs", "profil", "donnees", "tenup", "simu", "carte", "soutenir", "dispos", "objectif", "recap", "service", "victoires", "gagner", "niveau", "competiteur", "chercher", "direct", "double", "match/mgl1", "tournoi/tt1", "tournoi/tpool", "equipe/301", "semaine", "bienvenue", "arrivee"];
(async () => {
  const { b, p } = await L.open({ state: st }); await p.setViewportSize({ width: W, height: W < 380 ? 568 : 844 });
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const bad = [];
  for (const r of ROUTES) {
    p.errs.length = 0; await L.go(p, "#/" + r, 900);
    const m = await R.mesurer(p, { racine: "#app" }), nom = r || "accueil";
    console.log(R.ligne(nom, m));
    const errs = p.errs.filter(e => !/sessionStorage' property/.test(e)); // bruit de la page vide (about:blank) ouverte avant chaque écran
    if (errs.length) bad.push(nom + " : " + errs.slice(0, 2).join(" | "));
    if (m.deCote) bad.push(nom + " : la page défile de côté");
    (await doublesTraits(p)).forEach(t => bad.push(nom + " : " + t));
    if (OUT) await p.screenshot({ path: OUT + "/" + nom.replace(/\//g, "_") + ".png", fullPage: true });
  }
  await b.close();
  console.log(bad.length ? bad.join("\n") : "OK : " + ROUTES.length + " écrans, aucune erreur, double trait ni défilement de côté (" + th + ", " + W + " px).");
  process.exit(bad.length ? 1 : 0);
})();
