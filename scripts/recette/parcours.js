// Parcours de A à Z de Montée (propre à Montée). Étapes possibles : voir moteur.js (aller, touche, saisit, choisit, attend, etat, ferme, retour).
// Un parcours passe dans chacune de ses situations (app.js : plus, gratuit, vide, premier, enfant, horsligne). La formule rapide ne joue que la première.
// Règle : chaque flux codé a son parcours ; un flux ajouté ou changé = son parcours ajouté ou mis à jour dans la même PR.
const a = (x, v, k) => ({ touche: { sel: '[data-a="' + x + '"]' + (v != null ? '[data-v="' + v + '"]' : "") + (k != null ? '[data-k="' + k + '"]' : "") } });
// Mail de poule d'exemple (le même que tests/mail-poule.test.js : noms et numéros génériques)
const MAIL = "CHAMPIONNATS INDIVIDUELS SENIORS 3ème Série  2027\nCD 90\n\nSimples Messieurs - Poule 6\n\nPour chaque rencontre dans le fichier joint, le joueur de gauche reçoit celui de droite.\n\nLes coordonnées de vos adversaires sont ci-dessous :\n\nJulien Moreau - 06.12.34.56.78\nThomas Martin - +3.36.11.22.33.44 / thomas.martin@exemple.fr\nLucas Bernard - 06.23.45.67.89\nHugo Petit - 06.34.56.78.90\nPaul Durand - 07.45.67.89.01\n\nATTENTION  : la date limite pour envoyer les résultats est le 18 Janvier 2027\n\nhttps://tally.so/r/EXEMPLE";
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

  { nom: "Je joue contre lui : son match de poule, la poule est à jour, sans doublon", situations: ["poule"], etapes: [
    { aller: "joueur/demo1" }, a("jjAsk"), { attend: { feuille: "joues quand" } }, a("jjPool"), { attend: { ecran: "#/tournoi/tpool", feuille: "Programmer" } },
    a("natPick"), a("plSchedSave"), { attend: { feuille: null } },
    { etat: "s => s.tours.find(t => t.id === 'tpool').pool.some(x => x.tid === 'demo1' && x.day) && s.plans.filter(p => p.id === 'demo1').length === 1" },
    { aller: "joueur/demo1" }, { attend: { texte: "Poule" } }] },
  { nom: "Je joue contre lui : un autre match, la poule ne bouge pas", situations: ["poule"], etapes: [
    { aller: "joueur/demo1" }, a("jjAsk"), a("jjLater"), a("natPick"), a("jjSave"), { attend: { feuille: null } }, { aller: "" },
    { etat: "s => s.plans.some(p => p.id === 'demo1' && !p.tour) && !s.tours.find(t => t.id === 'tpool').pool.some(x => x.tid === 'demo1' && x.day)" }] },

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
  { nom: "Et si… : composer une victoire et une défaite, puis tout effacer", situations: ["plus", "gratuit"], etapes: [
    { aller: "simu" }, a("mmTab", "quand"), a("mmTab", "pistes"), a("mmTab", "etsi"), { touche: { sel: '[data-a="simuLv"]', rang: 2 } }, a("simuAdd", "V"), a("simuAdd", "D"), a("simuDel"), a("simuClear"), { attend: { pas: "Ton récap" } }] },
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
  { nom: "Équipe : ouvrir l'effectif et l'invitation", situations: ["plus", "gratuit"], etapes: [
    { aller: "equipe/301" }, { touche: { sel: '[data-a="sheet"][data-k="kpWho"]' } }, { attend: { feuille: "." } }, { ferme: true },
    { touche: { sel: '[data-a="sheet"][data-k="tp"][data-v$="ef"]' } }, { attend: { feuille: "L'effectif" } }, { touche: { sel: '[data-a="sheet"][data-k="kpInv"]' } }, { attend: { feuille: "." } }, { ferme: true }, { attend: { feuille: "L'effectif" } }, { ferme: true }, { attend: { feuille: null } }] },
  // lot 2 : le capitaine de A à Z (joueurs ajoutés à la main, dispos, sondage, compo, relance, convocation)
  { nom: "Équipe : le capitaine ajoute ses joueurs, fait le sondage, la compo et convoque", situations: ["plus", "gratuit"], etapes: [
    { aller: "equipe/301" }, { touche: { sel: '[data-a="sheet"][data-k="kpWho"]' } }, { attend: { feuille: "Qui joue" } },
    ...["Paul Durand", "Hugo Petit", "Lucas Bernard"].flatMap(n => [{ saisit: [".sheet input[type=text]", n] }, a("kpAdd"), a("kpMan")]),
    { attend: { texte: "4 joueurs" } }, a("kpSave"), { attend: { feuille: "Les dispos" } }, { touche: { sel: '[data-a="kpAv"]', rang: 1 } },
    { touche: { sel: '[data-a="sheet"][data-k="kpPoll"]' } }, { attend: { feuille: "Ton sondage" } }, { touche: { sel: '[data-a="kpPollCp"]', rang: 0 } }, a("kpPollGo"),
    { aller: "equipe/301" }, { attend: { texte: "réponses manquent" } }, { touche: { sel: '[data-a="sheet"][data-k="tp"][data-v$="di"]' } }, { attend: { feuille: "Les dispos" } }, { ferme: true }, { touche: { sel: '[data-a="sheet"][data-k="kpCompo"]' } }, { attend: { feuille: "Rencontre du" } }, a("kpRelance"),
    { touche: { sel: '[data-a="kpAvSet"]', rang: 0 } }, { touche: { sel: '[data-a="kpAvSet"]', rang: 3 } }, { touche: { sel: '[data-a="kpAvSet"]', rang: 6 } }, { touche: { sel: '[data-a="kpAvSet"]', rang: 9 } },
    { choisit: [".sheet select >> nth=0", "1"] }, { choisit: [".sheet select >> nth=1", "m:pauldurand"] },
    { touche: { sel: '.sheet [data-a="sheet"][data-k="kpConv"]' } }, { attend: { feuille: "." } }, { touche: { sel: '[data-a="kpWa"]' }, si: true },
    { etat: "s => JSON.stringify(s).includes('pauldurand')" }] },
  { nom: "Équipe : rencontre à venir, retour à l'équipe", situations: ["plus"], etapes: [
    { aller: "rencontre/301/30101" }, { touche: { sel: '[data-a="back"]' } }, { attend: { pas: "Balle dehors" } }] },

  // ——— Mail de poule (lot 2) : le mail du comité collé, lu, corrigé, la poule créée
  { nom: "Poule : coller le mail du comité, choisir un classement, qui reçoit, créer la poule", situations: ["plus", "gratuit", "horsligne"], etapes: [
    { aller: "tournoi/import" }, { saisit: ["[data-ti=text]", MAIL] }, a("trImpRead"), { attend: { texte: "Créer ma poule" } },
    { touche: { sel: '[data-a="trImpOpen"]', rang: 0 } }, { touche: { sel: '[data-a="trImpRk"]', rang: 7 } },
    { touche: { sel: '[data-a="trImpHost"]', rang: 0 } }, { touche: { sel: '[data-a="trImpHost"]', rang: 3 } },
    a("trImpBack"), { attend: { texte: "Lire le mail" } }, a("trImpRead"), { attend: { texte: "Créer ma poule" } }, a("trImpCreate"),
    { attend: { pas: "#/tournoi/import" } }, { etat: "s => s.tours.some(t => (t.pool || []).length >= 4 && /Poule 6|3ème Série|Individuels/i.test(JSON.stringify(t)))" }] },

  // ——— Santé (lot 2, situation « sante » : Apple Santé autorisée, séances de la montre d'exemple)
  { nom: "Santé : connecter Apple Santé, revoir les séances, ajouter un entraînement de la montre", situations: ["sante"], etapes: [
    { aller: "sante" }, a("hcConnect"), { attend: { ecran: "#/sante/revue" } }, { attend: { texte: "Apple Watch" } }, a("hcOthers"), a("hcIsTennis"), { touche: { sel: '[data-a="hcRk"]', rang: 0 } },
    { touche: { sel: '[data-a="hcTick"]', rang: 0 } }, { touche: { sel: '[data-a="hcTick"]', rang: 0 } }, { touche: { sel: '[data-a="hcAddAll"]' } },
    { etat: "s => (s.trainings || []).some(t => t.src === 'sante')" }, { aller: "sante" }, { attend: { texte: "Santé connectée" } },
    { touche: { sel: '[data-a="hcNotify"]' }, si: true }, { touche: { sel: '[data-a="hcOff"]' }, si: true }] },
  { nom: "Santé : une séance de la montre était un match", situations: ["sante"], etapes: [
    { aller: "sante" }, a("hcConnect"), { attend: { ecran: "#/sante/revue" } }, { attend: { texte: "Apple Watch" } }, { touche: { sel: '[data-a="hcMatch"]', rang: 0 } }, { attend: { ecran: "#/match/new" } },
    a("dset", "V"), a("mOpp", "0"), a("mStep", "2"), a("scorePick", "6-3"), a("scorePick", "6-4"), a("mStep", "3"), a("saveMatch"), { attend: { pas: "#/match/new" } }] },
  { nom: "Santé : ouvrir une séance de la montre en entraînement", situations: ["sante"], etapes: [
    { aller: "sante" }, a("hcConnect"), { attend: { ecran: "#/sante/revue" } }, { attend: { texte: "Apple Watch" } }, { touche: { sel: '[data-a="hcDetail"]', rang: 0 } }, { attend: { ecran: "#/entrainement/new" } }] },

  // ——— Séance de groupe (lot 2 : jamais touchée par le 1er tour du robot)
  { nom: "Séance de groupe : créer le groupe, les présents, un invité, la faire jusqu'au bout", situations: ["plus", "gratuit"], etapes: [
    { aller: "seance" }, a("sheet", "1", "sjSet"), { attend: { feuille: "Ta séance" } }, a("sjSetMode", "grp"), a("sjGOpen"), { attend: { feuille: "Ton groupe" } },
    { saisit: ["#sjg-add", "Thomas"] }, a("sjGAdd"), { saisit: ["#sjg-add", "Léa"] }, a("sjGAdd"), { saisit: ["#sjg-add", "Hugo"] }, a("sjGAdd"),
    { attend: { texte: "Hugo" } }, { touche: { sel: '[data-a="sjGLv"]', rang: 0 } }, { saisit: ['.sheet input[placeholder="15/2"]', "15/3"] }, a("sjGLvOk"),
    a("sheetClose"), { attend: { feuille: "Ta séance" } }, { touche: { sel: '[data-a="sjPres"][data-v="Hugo"]' } },
    a("sjInvAdd"), { saisit: ["#sjg-inv", "Nina"] }, a("sjInvOk"), { attend: { texte: "Nina" } }, a("sjSetOk"), { attend: { feuille: null } },
    { etat: "s => s.sjGrp || (s.sjGrps || []).length || JSON.stringify(s).includes('Thomas')" },
    a("sjRotM", "6"), { touche: { sel: '[data-a="sjGo"]' } }, { attend: { ecran: "#/seance/live" } },
    a("sjPause"), a("sjPause"), a("sjNext"), a("sjCnt", "1"), a("sjCnt", "1"), a("sjCnt", "-1"),
    ...[1, 2, 3, 4, 5, 6].map(() => ({ touche: { sel: '[data-a="sjNext"]' }, si: true })),
    { touche: { sel: '[data-a="sjMtPick"]', rang: 0 }, si: true }, { touche: { sel: '[data-a="sjMtPick"]', rang: 1 }, si: true }, { touche: { sel: '[data-a="sjMtOk"]' }, si: true },
    ...Array.from({ length: 14 }).map(() => ({ touche: { sel: '[data-a="sjNext"]' }, si: true })), { attend: { ecran: "#/seance/fin" } }, a("sjDone"), { attend: { ecran: "#/" } }] },
  { nom: "Séance de groupe : quitter en cours puis reprendre, puis arrêter", situations: ["plus"], etapes: [
    { aller: "seance" }, a("sheet", "1", "sjSet"), a("sjSetMode", "grp"), a("sjSetOk"), { attend: { feuille: null } }, { touche: { sel: '[data-a="sjGo"]' } },
    { attend: { ecran: "#/seance/live" } }, a("sjNext"), a("sjQuit"), { attend: { pas: "#/seance/live" } }, { aller: "seance/live" }, { attend: { ecran: "#/seance/live" } },
    a("sjStopAsk"), { touche: { sel: '[data-a="sjStopNo"]' }, si: true }, a("sjStopAsk"), { touche: { sel: '[data-a="sjStop"]' }, si: true }] },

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
  // 4.219.5 (Yann, 23/12) : la frise de Montée+ cachait « Programmés » et « À programmer »
  { nom: "Poule : les cartes sont là avec la frise de Montée+", situations: ["plus"], etapes: [
    { aller: "tournoi/tpool" }, { attend: { texte: /Quand jouer chacun[\s\S]*Les résultats[\s\S]*Programmés[\s\S]*À programmer/i } }] },
  { nom: "Poule : retirer la date d'un match", situations: ["plus", "gratuit"], etapes: [
    { aller: "tournoi/tpool" }, { touche: { sel: '.pl-m[data-k="prog"] [data-a="plSched"]' } }, { attend: { feuille: "Programmer le match" } }, a("plSchedClear"),
    { attend: { feuille: null, pas: /Programmés/i } }, { etat: "s => s.tours.find(t => t.id === 'tpool').pool.every(x => x.res || !x.day)" }] },
);
