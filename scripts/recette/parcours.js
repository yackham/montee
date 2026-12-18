// Parcours de A à Z de Montée (propre à Montée). Étapes possibles : voir moteur.js (aller, touche, saisit, choisit, attend, etat, ferme, retour).
// Un parcours passe dans chacune de ses situations (app.js : plus, gratuit, vide, premier, enfant, horsligne). La formule rapide ne joue que la première.
// Règle : chaque flux codé a son parcours ; un flux ajouté ou changé = son parcours ajouté ou mis à jour dans la même PR.
const a = (x, v, k) => ({ touche: { sel: '[data-a="' + x + '"]' + (v != null ? '[data-v="' + v + '"]' : "") + (k != null ? '[data-k="' + k + '"]' : "") } });
const TOUS = ["plus", "gratuit", "vide", "enfant", "horsligne"], REMPLI = ["plus", "gratuit", "enfant", "horsligne"];

module.exports = [
  // ——— Saisie
  { nom: "Saisir un match gagné à la main, le retrouver dans l'Activité", situations: TOUS, etapes: [
    { aller: "palmares" }, a("menu"), { attend: { feuille: "Menu" } }, a("newMatch"), { attend: { ecran: "#/match/new" } },
    a("dset", "V"), { saisit: ["#m-opp", "Thomas Exemple"] }, { choisit: ["#m-rank", "15/2"] }, a("mStep", "2"),
    a("scorePick", "6-3"), a("scorePick", "6-4"), a("mStep", "3"), a("dset", "tournoi"), a("saveMatch"),
    { attend: { pas: "Indique" } }, { aller: "palmares" }, { attend: { texte: "Exemple" } }] },
  { nom: "Saisir une défaite contre un adversaire déjà joué", situations: ["plus", "gratuit"], etapes: [
    { aller: "match/new" }, a("dset", "D"), a("mOpp", "0"), a("mStep", "2"), a("scorePick", "4-6"), a("scorePick", "3-6"), a("mStep", "3"), a("saveMatch"),
    { attend: { pas: "Indique" } }, { etat: "s => s.matches.some(m => m.result === 'D' && m.score === '4-6 3-6')" }] },
  { nom: "Saisir un entraînement", situations: TOUS, etapes: [
    { aller: "" }, a("menu"), a("newTraining"), { attend: { ecran: "#/entrainement/new" } }] },

  // ——— Joueurs et face-à-face
  { nom: "Je joue contre lui : programmer le match plus tard", situations: ["plus", "gratuit"], etapes: [
    { aller: "joueur/demo1" }, a("jjAsk"), { attend: { feuille: "joues quand" } }, a("jjLater"), { attend: { feuille: "Match contre" } },
    a("natPick"), a("jjSave"), { attend: { feuille: null } }, { etat: "s => (s.plans || []).some(p => p.id === 'demo1')" }] },
  { nom: "Je joue contre lui : maintenant, le mode match s'ouvre", situations: ["plus", "gratuit"], etapes: [
    { aller: "joueur/demo1" }, a("jjAsk"), { attend: { feuille: "joues quand" } }, a("jjNow"), { attend: { pas: "Tu le joues quand" } }] },

  // ——— Épreuves
  { nom: "Tournoi : saisir le résultat du 3e tour", situations: ["plus", "gratuit", "horsligne"], etapes: [
    { aller: "tournoi/tt1" }, { touche: "Changer l'adversaire, le jour ou l'heure" }, { attend: { feuille: "3e tour" } }, { ferme: true }, { attend: { feuille: null } }] },
  { nom: "Poule : saisir le score d'un match", situations: ["plus", "gratuit"], etapes: [
    { aller: "tournoi/tpool" }, a("trSc"), { attend: { feuille: "Ton résultat" } }, a("dset", "V"), a("scorePick", "6-2"), a("scorePick", "6-1"), a("trScSave"),
    { attend: { feuille: null } }] },

  // ——— Match en direct
  { nom: "Match en direct : lancer le match", situations: ["plus", "gratuit"], etapes: [
    { aller: "direct" }, { saisit: ["input[placeholder^='Contre qui']", "Thomas Exemple"] }, a("mdSet", "f:0"), a("mdStart"), { attend: { pas: "Choisis qui sert" } }] },
  // ——— Agenda et dispos
  { nom: "Agenda : poser une indispo", situations: ["plus", "gratuit"], etapes: [
    { aller: "saison" }, a("agTab", "dispos"), a("offOpen"), { attend: { feuille: "indispo" } }, a("agKind", "off"),
    { saisit: [".sheet input[type=date] >> nth=0", "J+10"] }, { saisit: [".sheet input[type=date] >> nth=1", "J+12"] }, a("agNext"), { attend: { pas: "Voir ce que ça change" } }] },
  { nom: "Agenda : ouvrir un match de poule depuis Tes dates", situations: REMPLI, etapes: [
    { aller: "saison" }, { touche: { sel: '[data-a="pmOpen"]' } }, { attend: { feuille: "." } }] },

  // ——— Objectif, Et si, profil, réglages
  { nom: "Objectif : choisir un classement et une date", situations: ["plus", "gratuit", "vide"], etapes: [
    { aller: "objectif" }, { touche: { sel: '[data-a="goalRank"]', rang: 1 } }, { touche: { sel: '[data-a="goalBy"]' } }, a("goalSave"), { attend: { pas: "Valider mon objectif" } }, { etat: "s => !!(s.goal || s.objectif || s.target)" }] },
  { nom: "Et si… : changer de niveau de projection", situations: ["plus", "gratuit"], etapes: [
    { aller: "simu" }, a("mmTab", "etsi"), a("mmTab", "quand"), a("mmTab", "pistes"), { touche: { sel: '[data-a="projLevel"]', rang: 2 } }] },
  { nom: "Profil : changer son prénom et l'enregistrer", situations: ["plus", "gratuit", "vide"], etapes: [
    { aller: "profil" }, { saisit: ["#pf-name", "Hugo"] }, a("saveProfil"), { etat: "s => s.profile.name === 'Hugo'" }] },
  { nom: "Réglages : passer au thème Lin, l'accueil suit", situations: ["plus", "gratuit"], etapes: [
    { aller: "reglages/apparence" }, a("setTheme", "lin"), { etat: "s => s.prefs.theme === 'lin'" }, { aller: "" }, { attend: { pas: "Balle dehors" } }] },
  { nom: "Réglages : un thème Montée+ sans Montée+ propose Montée+", situations: ["gratuit"], etapes: [
    { aller: "reglages/apparence" }, a("setTheme", "dur"), { attend: { pas: "Balle dehors" } }] },

  // ——— Montée+
  { nom: "Montée+ : choisir l'offre à la saison et lancer l'achat", situations: ["gratuit"], etapes: [
    { aller: "soutenir" }, a("supPick", "plus_saison"), a("supBuy"), { pause: 600 }] },
  { nom: "Ace sans Montée+ : découvrir Montée+", situations: ["gratuit"], etapes: [
    { aller: "coach" }, a("goSoutenirComp"), { attend: { ecran: "soutenir" } }] },

  // ——— Matchs déjà joués
  { nom: "Fiche d'un match : écrire son retour", situations: REMPLI, etapes: [
    { aller: "match/mwp1txgfaa4g8" }, { touche: "Ton retour sur ce match" }, { attend: { pas: "Balle dehors" } }] },
  { nom: "Fiche d'un match : partager sa perf", situations: ["plus", "gratuit"], etapes: [
    { aller: "match/mwp1txgfaa4g8" }, a("shareWin"), { attend: { pas: "Balle dehors" } }] },

  // ——— Équipes
  { nom: "Équipe : ouvrir la compo, les dispos et l'invitation", situations: ["plus", "gratuit"], etapes: [
    { aller: "equipe/301" }, { touche: { sel: '[data-a="sheet"][data-k="kpWho"]' } }, { attend: { feuille: "." } }, { ferme: true },
    { touche: { sel: '[data-a="sheet"][data-k="kpDz"]' } }, { attend: { feuille: "." } }, { ferme: true },
    { touche: { sel: '[data-a="sheet"][data-k="kpInv"]' } }, { attend: { feuille: "." } }, { ferme: true }, { attend: { feuille: null } }] },
  { nom: "Équipe : rencontre à venir, retour à l'équipe", situations: ["plus"], etapes: [
    { aller: "rencontre/301/30101" }, { touche: { sel: '[data-a="back"]' } }, { attend: { pas: "Balle dehors" } }] },

  // ——— Séance
  { nom: "Séance du jour : commencer puis arrêter", situations: ["plus", "gratuit"], etapes: [
    { aller: "seance" }, a("sjGo", "phone"), { attend: { pas: "Balle dehors" } }] },

  // ——— Premier lancement
  { nom: "Premier lancement : voir un exemple", situations: ["premier"], etapes: [
    { aller: "" }, { attend: { ecran: "bienvenue" } }, a("demo"), { attend: { pas: "Voir un exemple" } }] },
  { nom: "Premier lancement : sans compte Ten'Up jusqu'à l'accueil", situations: ["premier"], etapes: [
    { aller: "" }, a("skipImport"), { attend: { pas: "Pas de compte Ten'Up" } }] },

  // ——— Navigation
  { nom: "Barre d'onglets : chaque onglet s'ouvre et revient", situations: TOUS, etapes: [
    { aller: "" }, { touche: { sel: '.tabbar a[href="#/palmares"]' } }, { attend: { ecran: "palmares" } }, { touche: { sel: '.tabbar a[href="#/courbes"]' } }, { attend: { ecran: "courbes" } },
    { touche: { sel: '.tabbar a[href="#/faf"]' } }, { attend: { ecran: "faf" } }, { touche: { sel: '.tabbar a[href="#/"]' } }, { attend: { ecran: "^#/$" } }] },
  { nom: "Menu + : chaque entrée s'ouvre", situations: ["plus", "gratuit", "enfant"], etapes: [
    { aller: "" }, a("menu"), { attend: { feuille: "Menu" } }, a("goSimu"), { attend: { ecran: "simu" } }, a("menu"), a("goReglages"), { attend: { ecran: "reglages" } },
    a("menu"), a("goApropos"), { attend: { ecran: "apropos" } }, a("menu"), a("goCarte"), { attend: { ecran: "carte" } }] },
];
// ——— Boucles (ajoutées à la liste plus haut)
const jeuGagne = [{ touche: { sel: '[data-a="mdPick"][data-v$=":1"]:not(.on)' }, si: true, pause: 250 }, { touche: { sel: '[data-a="mdPick"][data-v$=":1"]:not(.on)' }, si: true, pause: 250 },
  { touche: { sel: '[data-a="mdOk"]' }, si: true }, { touche: { sel: '[data-a="mdFl"][data-v="b"]' }, si: true }, { touche: { sel: '[data-a="mdResume"]' }, si: true }];
module.exports.push(
  { nom: "Match en direct : de la mise en jeu au match enregistré", situations: ["plus", "gratuit", "horsligne"], etapes: [
    { aller: "direct" }, { saisit: ["input[placeholder^='Contre qui']", "Thomas Exemple"] }, a("mdSet", "f:0"), a("mdStart"),
    ...Array(9).fill(jeuGagne).flat(), { attend: { texte: "Enregistrer le match" } }, a("mdFeel", "4"), a("mdSave"),
    { attend: { ecran: "match/new", texte: "Vérifie|Victoire" } }, a("dset", "15/2"), a("mStep", "2"), a("mStep", "3"), a("saveMatch"),
    { etat: "s => s.matches.some(m => m.score === '6-0 6-0' && m.result === 'V')" }]
  });
module.exports.push(
  { nom: "Je joue contre lui : maintenant, le match en direct s'ouvre contre lui", situations: ["plus", "gratuit"], etapes: [
    { aller: "joueur/demo1" }, a("jjAsk"), a("jjNow"), { attend: { ecran: "direct", texte: "Julien" } }] },
  { nom: "Séance du jour : de Commencer à la fin de la séance", situations: ["plus", "gratuit"], etapes: [
    { aller: "seance" }, a("sjGo", "phone"), { attend: { ecran: "seance/live" } },
    ...Array(12).fill({ touche: { sel: '[data-a="sjNext"]' }, si: true }), { touche: { sel: '[data-a="sjDone"]' }, si: true }, { attend: { pas: "Balle dehors" } }] },
  { nom: "Séance du jour : arrêter en cours de route", situations: ["plus"], etapes: [
    { aller: "seance" }, a("sjGo", "phone"), a("sjStopAsk"), { touche: { sel: '[data-a="sjStopYes"]' }, si: true }, { attend: { pas: "Balle dehors" } }] },
  { nom: "Ace : poser une question depuis un match et lire la réponse", situations: ["plus", "gratuit"], etapes: [
    { aller: "match/mwx1" }, { touche: { sel: ".kw-go, .cbl-go" } }, { entree: [".ace-qb input", "Comment je gagne mes tie-breaks ?"] }, { attend: { texte: "tie-break" } }] },
);
module.exports.push(
  { nom: "Tournoi : créer un tournoi et son 1er tour", situations: ["plus", "gratuit", "vide", "horsligne"], etapes: [
    { aller: "tournoi/new" }, a("trNewSet", "tournoi"), a("trCreate"), { attend: { feuille: "1er tour" } }, a("trManual"), a("trRk", "15/2"),
    { touche: { sel: '[data-a="trDay"]', rang: 2 } }, a("trSave"), { attend: { feuille: null } }, { etat: "s => (s.tours || []).some(t => (t.rounds || []).length && t.rounds[0].opp)" }] },
  { nom: "Poule : programmer un match chez soi", situations: ["plus", "gratuit"], etapes: [
    { aller: "tournoi/tpool" }, a("plSched"), { attend: { feuille: "Programmer le match" } }, a("plHost", "me"), a("natPick"), a("plSchedSave"),
    { attend: { feuille: null } }] },
);
