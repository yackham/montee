// Robot de recette, partie propre à Montée : comment ouvrir l'app, les situations de données, les écrans, les sélecteurs.
// Le moteur (moteur.js, regles.js, rapport.js, recette.js) est le socle commun avec Vitre.
const fs = require("fs"), path = require("path");
const URL0 = "http://montee.test/", CLE = "montee.v1";

// Fonctions du téléphone simulées, et chaque appel noté (window.__natif) : un bouton qui appelle le téléphone n'est pas un bouton mort
const CAP = `(function(){window.__natif=[];const SANTE=SANTEFLAG;const mk=(n)=>new Proxy({}, {get:(t,k)=>{ if(k==='then') return undefined; if(k==='storeOwned') return ()=>Promise.resolve({ids:PLUSIDS}); if(k==='addListener') return ()=>Promise.resolve({remove(){}});
 return (...a)=>{ window.__natif.push(n+'.'+String(k));
 if(SANTE && k==='healthStatus') return Promise.resolve({granted:true,supported:true,available:true});
 if(SANTE && k==='healthRead'){ const j=(n,h)=>{const d=new Date(Date.now()-n*864e5);d.setHours(h,0,0,0);return d.getTime();}; // séances de la montre d'exemple (situation « sante »)
   return Promise.resolve({sessions:JSON.stringify([{id:'h1',start:j(1,18),end:j(1,18)+90*6e4,typeName:'TENNIS',tennis:true,device:'Apple Watch',kcal:640},{id:'h2',start:j(2,8),end:j(2,8)+40*6e4,typeName:'RUNNING',tennis:false,device:'Apple Watch'},{id:'h3',start:j(4,19),end:j(4,19)+60*6e4,typeName:'TENNIS',tennis:true,device:'Apple Watch'}])}); }
 if(k==='pickWhen'){ const d=new Date(Date.now()+3*864e5).toISOString().slice(0,10); return Promise.resolve({ok:true,date:d,time:'18:00'}); } // le joueur choisit dans 3 jours, 18 h
 return Promise.resolve({}); }; }});
window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',registerPlugin:(n)=>mk(n),Plugins:new Proxy({},{get:(t,n)=>mk(n)})};})();`;

function etatDemo(sit) {
  if (sit === "premier") return null;
  const v = require("../contrastes/lib.js").notesV(); // la page « Quoi de neuf » est déjà vue
  if (sit === "vide") return { v: 1, profile: { name: "Julien", sex: "H", rank: "30/2", licence: "" }, matches: [], rackets: [], trainings: [], tenup: { lastImport: null }, onboarded: true, aceSeen: 1, arrSeen: 1, revDone: 1, seenNotes: v, prefs: {} };
  delete require.cache[require.resolve("../contrastes/st2.js")];
  const st = require("../contrastes/st2.js")("toi"); st.aceSeen = 1; st.arrSeen = 1; st.revDone = 1; st.seenNotes = v;
  (st.matches || []).forEach(m => { if (m.tr) { m.tour = m.tr; delete m.tr; } }); // le jeu d'essai date d'avant le renommage
  st.tenup = Object.assign({}, st.tenup, { linked: true }); // relié à Ten'Up comme un vrai joueur (lectures simulées, rien ne sort)
  if (sit === "poule") { st.plans = []; st.tours.find(t => t.id === "tpool").pool.push({ id: "pd1", tid: "demo1", name: "Julien Moreau", rank: "15/2" }); }
  if (sit === "enfant") { st.kids = [{ id: "k1", prenom: "Léo", rank: "30/2", sexe: "H" }]; st.kidOn = "k1"; }
  return st;
}

module.exports = {
  nom: "Montée", url: URL0, cle: CLE, action: "data-a",
  dossierWeb: path.join(__dirname, "../../web"),
  // Les cinq situations de données : chaque parcours dit dans lesquelles il doit passer
  situations: {
    plus: "joueur rempli, Montée+",
    gratuit: "joueur rempli, sans Montée+",
    vide: "joueur inscrit sans aucun match",
    premier: "tout premier lancement",
    enfant: "sur le profil de son enfant",
    horsligne: "joueur rempli, Montée+, sans réseau",
    sante: "joueur rempli, Montée+, Santé autorisée avec des séances de la montre",
    poule: "joueur rempli, Montée+, un match de sa poule à programmer contre un joueur dont il a la fiche",
  },
  // Sélecteurs des règles (scripts/recette/regles.js)
  cfg: {
    racine: "#app", feuille: ".sheet", enteteFeuille: ":scope > .sh-head", titreFeuille: "b, .sh-tt", titreFeuilleComplet: ":scope > .sh-head",
    croix: '[data-a$="Close"], [data-a="sheetClose"], .iconbtn[aria-label="Fermer"]', feuilleSansTitre: ".sh-lock",
    blocsFeuille: ":scope > :not(.sh-head):not(.sheet-inner):not(.sh-body):not(.sh-dock):not(.sh-grab):not(style):not(script), :scope > .sh-body > :not(style):not(script)",
    pleineLargeur: ".sheet .btn:not(.small):not(.btn-pair .btn)", touchables: "button, a, [data-a], [role=button]",
    barre: ".tabbar", toast: ".toast", erreur: "Balle dehors", ici: "location.hash || '#/'", pardessus: ".toast",
    // Contours permis : champs, séparateurs de pastilles de paire, focus clavier, graphiques
    contourPermis: "input, select, textarea, .ring, svg *, .__rr, [contenteditable]",
  },
  version() { return (fs.readFileSync(path.join(this.dossierWeb, "app.js"), "utf8").match(/VERSION: "([^"]+)"/) || [])[1] || "?"; },
  natifIgnore: /\.(haptic|renderWidgets|setWidget\w*|widget\w*|reloadTimelines|saveState|sync\w*Watch\w*|iaInfo|daySet|dayEnd)$/i,
  bruit: [/sessionStorage' property/],
  // Écrans de départ (adresse sans « #/ ») : tous ceux qu'on atteint par une adresse, avec le jeu d'essai
  ecrans: ["", "palmares", "courbes", "projection", "tournois", "trouver", "moi", "coach", "saison", "faf", "seance", "materiel", "badges", "reglages", "reglages/apparence", "reglages/affichage",
    "notifs", "profil", "donnees", "tenup", "simu", "carte", "soutenir", "dispos", "objectif", "recap", "service", "victoires", "gagner", "agenda-equipes", "niveau", "competiteur", "chercher", "direct", "double",
    "semaine", "methode", "apropos", "montees", "sante", "zones", "match/mgl1", "match/mwx1", "match/mwp1txgfaa4g8", "match/mwp1txgfzo8yz", "match/new", "entrainement/new", "joueur/demo1",
    "adversaire/J. Lefèvre", "tournoi/tt1", "tournoi/tpool", "equipe/301", "rencontre/301/30101", "rencontre/301/30100", "raquette/r1", "cordcheck/r1", "cordcheck/r2/q", "partage/mwp1txgfaa4g8", "entrainement/mwp1txgfzdynz",
    "jeu", "creneau", "chantier", "perso", "cible", "reconnu", "bienvenue", "arrivee"],
  ecransDe(sit) {
    if (sit === "premier") return ["", "bienvenue"];
    if (sit === "sante") return ["", "sante", "sante/revue", "entrainement/new"]; // Santé autorisée : les écrans qui lisent les séances de la montre
    if (sit === "poule") return ["", "joueur/demo1", "tournoi/tpool"];
    if (sit === "vide") return ["", "palmares", "courbes", "projection", "tournois", "faf", "coach", "saison", "moi", "seance", "materiel", "badges", "match/new"];
    if (sit === "enfant" || sit === "gratuit" || sit === "horsligne") return ["", "palmares", "courbes", "projection", "tournois", "faf", "coach", "saison", "moi", "reglages", "soutenir", "tournoi/tt1", "match/mgl1"];
    return this.ecrans;
  },
  // Boutons qu'on ne touche pas en exploration : ils quittent l'app ou effacent tout
  passer: it => /^(resetAll|wipe|delAll|kidDel|tenupOut|logout|verTap)$/.test(it.a) || /Effacer toutes|Supprimer mon compte|Se déconnecter/i.test(it.txt),
  // Ouvre une page de l'app : chaque retour à un écran repart des données de la situation (rien de ce qu'un toucher a changé ne reste)
  async ouvrir(sit, theme, largeur) {
    const st = etatDemo(sit); if (st) { st.prefs = st.prefs || {}; st.prefs.theme = theme || "nuit"; }
    const { b, ctx, p } = await require("../contrastes/lib.js").open({ plus: sit !== "gratuit" });
    await ctx.route(/^http:\/\/montee\.test\/vendor\/capacitor\.js/, r => r.fulfill({ contentType: "application/javascript", body: CAP.replace("PLUSIDS", sit !== "gratuit" ? "['plus_vie']" : "[]").replace("SANTEFLAG", sit === "sante" ? "true" : "false") }));
    await ctx.addInitScript(([k, s, off]) => {
      try { if (location.protocol !== "http:") return; if (sessionStorage.getItem("__rz") !== "0") { localStorage.clear(); if (s) localStorage.setItem(k, s); sessionStorage.setItem("__rz", "0"); }
        if (off) Object.defineProperty(navigator, "onLine", { get: () => false }); } catch (e) {}
    }, [CLE, st ? JSON.stringify(st) : null, sit === "horsligne"]);
    await p.setViewportSize({ width: largeur || 390, height: (largeur || 390) < 380 ? 568 : 844 });
    return { b, ctx, p };
  },
  async aller(p, ecran, frais) {
    if (frais) await p.evaluate(() => { try { sessionStorage.setItem("__rz", "1"); } catch (e) {} }).catch(() => {});
    await p.goto("about:blank"); await p.goto(URL0 + "#/" + (ecran || ""), { waitUntil: "domcontentloaded" }); await p.waitForTimeout(700);
  },
  // Toutes les actions écrites dans le code (pour la couverture : ce que ni l'exploration ni les parcours n'ont touché)
  actionsDuCode() {
    const src = fs.readFileSync(path.join(this.dossierWeb, "app.js"), "utf8"), A = new Set();
    for (const m of src.matchAll(/data-a=\\?"([A-Za-z0-9_]+)\\?"/g)) A.add(m[1]);
    return [...A];
  },
};
