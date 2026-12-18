// Socle commun Montée et Vitre : lance le robot de recette (Yann, 18/12/2026).
// Usage : npm run recette [-- rapide|complete] [--ecrans faf,tournoi] [--avant <dossier>] [--carte] [--dossier <dossier>]
//   rapide   (≈ 5-10 min) : Montée+/Vitre+ en Nuit 390 px, tous les boutons des écrans choisis (--ecrans) ou de tous les écrans au 1er niveau, tous les parcours.
//   complete (≈ 30-45 min) : tous les boutons sur 2 niveaux, chaque situation (gratuit, vide, premier lancement, enfant, hors ligne),
//            le thème clair et 320 px en visite, tous les parcours dans toutes leurs situations.
//   --avant  : dossier d'un passage précédent, pour l'avant / après des corrections.
//   --carte  : enregistre la carte de référence des destinations (scripts/recette/carte.json) après vérification du rapport.
// Sortie : <dossier>/rapport.html, corrections.md, resultats.json. Code 1 s'il reste quelque chose à corriger.
const fs = require("fs"), path = require("path");
const app = require("./app.js"), M = require("./moteur.js"), R = require("./rapport.js"), parcours = require("./parcours.js");
const arg = process.argv.slice(2), opt = k => { const i = arg.indexOf("--" + k); return i < 0 ? null : arg[i + 1] && !arg[i + 1].startsWith("--") ? arg[i + 1] : true; };
const formule = arg.find(a => a === "rapide" || a === "complete" || a === "parcours") || "rapide"; // parcours : seulement les parcours (pour les écrire)
const dir = opt("dossier") || "/tmp/recette-" + app.nom.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "") + "-" + new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
const ecrans = opt("ecrans") ? String(opt("ecrans")).split(",") : null, OUV = +(opt("ouvriers") || 4);
const FCARTE = path.join(__dirname, "carte.json");
const log = s => console.log(new Date().toISOString().slice(11, 19) + " " + s);
(async () => {
  const t0 = Date.now(); fs.mkdirSync(dir, { recursive: true });
  const J = new M.Journal(dir, app, {}), carte = { lire: fs.existsSync(FCARTE) ? JSON.parse(fs.readFileSync(FCARTE, "utf8")) : null, ecrire: {} };
  const base = { theme: app.themes ? app.themes[0] : "nuit", largeur: 390, niveau1: formule === "rapide" && !ecrans, ecrans };
  // Étage 1 : les boutons, en Montée+/Vitre+, réparti entre plusieurs navigateurs
  const tous = (app.ecransDe ? app.ecransDe("plus") : app.ecrans).filter(e => !ecrans || ecrans.some(f => (e || "accueil").includes(f)));
  const lots = Array.from({ length: OUV }, (_, i) => tous.filter((_, j) => j % OUV === i)).filter(l => l.length);
  if (formule !== "parcours") await Promise.all(lots.map(l => M.explorer(app, "plus", Object.assign({}, base, { liste: l }), J, carte, log)));
  const sits = Object.keys(app.situations).filter(s => s !== "plus");
  if (formule === "complete") {
    // Les autres situations : 1er niveau, autant à la fois que de navigateurs
    for (let i = 0; i < sits.length; i += OUV) await Promise.all(sits.slice(i, i + OUV).map(s => M.explorer(app, s, Object.assign({}, base, { niveau1: true }), J, carte, log)));
    // Thème clair et petit écran : visite des écrans et des feuilles
    const vu = new Set(), chemins = J.boutons.filter(b => b.sit === "plus" && b.niveau === 1 && b.effet.startsWith("feuille:") && !vu.has(b.effet) && vu.add(b.effet)).map(b => ({ ecran: b.ecran, it: b.it }));
    const autres = [{ theme: app.themes ? app.themes[1] : "lin", largeur: 390 }, { theme: base.theme, largeur: 320 }];
    await Promise.all(autres.map(o => M.visiter(app, "plus", Object.assign({}, base, o, { liste: tous }), J, chemins, log)));
  }
  // Étage 2 : les parcours
  const nom = opt("nom"), P0 = nom ? parcours.filter(p => p.nom.toLowerCase().includes(String(nom).toLowerCase())) : parcours;
  const P = formule === "complete" ? P0 : formule === "parcours" ? P0 : P0.map(p => Object.assign({}, p, { situations: [(p.situations || ["plus"])[0]] }));
  await M.jouer(app, P, Object.assign({}, base, { ecrans: null }), J, log);
  if (opt("carte")) { fs.writeFileSync(FCARTE, JSON.stringify(Object.assign({}, carte.lire || {}, carte.ecrire), Object.keys(Object.assign({}, carte.lire || {}, carte.ecrire)).sort(), 1) + "\n"); log("carte de référence enregistrée : " + Object.keys(carte.ecrire).length + " boutons"); }
  const min = Math.round((Date.now() - t0) / 60000);
  const r = R.ecrire(dir, J, { app: app.nom, version: app.version(), quand: new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" }), formule, duree: min + " min",
    situations: formule === "complete" ? Object.keys(app.situations) : ["plus"], actionsDuCode: app.actionsDuCode() }, { avant: opt("avant") });
  log(`Rapport : ${dir}/rapport.html · ${r.bloquants} à corriger · ${r.parcoursKo} parcours bloqués${r.corriges ? " · " + r.corriges + " corrigés" : ""} · ${min} min`);
  process.exit(r.bloquants ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
