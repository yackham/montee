// Robot d'audit de Montée (audit du 16/12/2026) : ouvre chaque écran avec le jeu d'essai et le mesure avec la mesure
// commune du socle (scripts/robot-ecran.js, la même que dans Vitre). Ne fait échouer que sur une erreur JavaScript
// ou un défilement de côté ; zones et textes sont relevés pour suivi.
// Usage : npm run robot [-- <thème> <largeur> <dossier de captures>]
const L = require("./contrastes/lib.js"), R = require("./robot-ecran.js"), fs = require("fs");
const th = process.argv[2] || "nuit", W = +(process.argv[3] || 390), OUT = process.argv[4];
const st = require("./contrastes/st2.js")("toi"); st.aceSeen = 1; st.revDone = 1; st.seenNotes = require("./contrastes/lib.js").notesV(); st.prefs.theme = th;
const ROUTES = ["", "palmares", "courbes", "projection", "tournois", "trouver", "moi", "moi/fiche", "agenda-equipes", "coach", "saison", "faf", "seance", "materiel", "badges", "reglages", "reglages/apparence", "notifs", "profil", "donnees", "tenup", "simu", "carte", "soutenir", "dispos", "objectif", "recap", "service", "victoires", "gagner", "niveau", "competiteur", "chercher", "direct", "double", "match/mgl1", "tournoi/tt1", "tournoi/tpool", "equipe/301", "semaine", "bienvenue", "arrivee"];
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
    if (OUT) await p.screenshot({ path: OUT + "/" + nom.replace(/\//g, "_") + ".png", fullPage: true });
  }
  await b.close();
  console.log(bad.length ? bad.join("\n") : "OK : " + ROUTES.length + " écrans, aucune erreur ni défilement de côté (" + th + ", " + W + " px).");
  process.exit(bad.length ? 1 : 0);
})();
