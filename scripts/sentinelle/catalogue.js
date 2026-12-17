// Sentinelle : la liste des adresses dont dépendent les synchros de Montée et de Vitre.
// Une ligne par adresse. Champs :
//   id        nom court (sert aussi de clé dans formes.json)
//   notion    la synchro qu'elle sert, en clair (regroupe Ten'Up et OpenFFT dans le rapport)
//   apps      qui s'en sert
//   source    "tenup" ou "openfft"
//   acces     "public" (sans connexion) ou "connecte" (session Ten'Up du joueur)
//   type      "api" (données JSON, par défaut) ou "page" (page du site lue par l'app)
//   methode   GET par défaut ; une lecture en POST (recherche, calcul) porte « corps »
//   ecriture  true = l'app ÉCRIT avec cette adresse : la sentinelle ne l'appelle JAMAIS
//   chemin    {x} = repère (reperes.json) ou valeur prise dans une réponse précédente (params)
//   params    { x: "repere:nom" | "<id>:champ.sous" | "<id>:**.champ" } ; « | » = solution de repli
//   genre     "objet" ou "liste" attendu
//   lus       champs que le code de l'app lit vraiment : s'il en manque un, la synchro casse
//   sansConnexion  adresse connectée qu'on peut quand même toucher sans session (réponse 401 attendue)
// Aucune donnée de tiers ici : seulement des chemins et des noms de champs.
const T = "tenup", O = "openfft", M = ["montee"], V = ["vitre"], MV = ["montee", "vitre"];
const ID = { id: "profil:**.idCrm|profil:**.id" };

module.exports = [
  // ---------- Ten'Up, adresses publiques (vérifiées sans connexion) ----------
  { id: "tournoi_fiche", notion: "Fiche d'un tournoi", apps: MV, source: T, acces: "public", chemin: "/api/back/public/v1/tournois/{tournoi}", genre: "objet",
    lus: ["engagement", "epreuveList", "inscriptionEnLigne", "inscriptionEnLigneObligatoire", "paiementEnLigne", "paiementEnLigneObligatoire", "dateCloture", "dateOuvertureInscriptionEnLigne", "libelleCategorie", "mailJa", "telephoneJa", "idLieu", "codeHoraire", "modeleBalle", "dateDebut", "dateFin", "libelle"] },
  { id: "tournoi_epreuves", notion: "Fiche d'un tournoi", apps: MV, source: T, acces: "public", chemin: "/api/back/public/v1/tournois/{tournoi}/epreuves", genre: "liste",
    lus: ["[].eprId", "[].classementList"] },
  { id: "tournoi_lieu", notion: "Fiche d'un tournoi", apps: M, source: T, acces: "public", chemin: "/api/back/public/v1/installations/{lieu}", params: { lieu: "tournoi_fiche:idLieu" }, genre: "objet",
    lus: ["nomClub", "ville", "codePostal", "lat", "lng"] },
  { id: "villes", notion: "Recherche de tournois", apps: V, source: T, acces: "public", chemin: "/api/back/public/v1/autocompletion/villes?recherche={ville}&onlyArrondissements=false", genre: "liste",
    lus: ["[].ville", "[].libelle", "[].latitude", "[].longitude"] },
  { id: "classement_padel", notion: "Classement national padel", apps: V, source: T, acces: "public", methode: "POST", corps: { pratique: "PADEL", sexe: "H", page: 1 },
    chemin: "/api/back/public/v2/classements/recherche", genre: "objet", lus: ["joueurs", "total", "joueurs[].points", "joueurs[].position", "joueurs[].classement"] },
  { id: "champ_liste", notion: "Championnats par équipes", apps: M, source: T, acces: "public", chemin: "/api/back/public/v1/championnats-equipes?millesime={saison}&typeRecherche=N", genre: "liste",
    lus: ["[].id", "[].nom"] },
  { id: "champ_detail", notion: "Championnats par équipes", apps: M, source: T, acces: "public", chemin: "/api/back/public/v1/championnats-equipes/{champ}", params: { champ: "champ_liste:id" }, genre: "objet",
    lus: ["championnat.id", "division.id", "phase.id", "poule.id", "poule.equipes", "poule.rencontres"] },
  { id: "champ_poule", notion: "Championnats par équipes", apps: M, source: T, acces: "public",
    chemin: "/api/back/public/v1/championnats-equipes/{champ}/divisions/{division}/phases/{phase}/poules/{poule}",
    params: { champ: "champ_liste:id", division: "champ_detail:division.id", phase: "champ_detail:phase.id", poule: "champ_detail:poule.id" }, genre: "objet",
    lus: ["poule.equipes[].classement", "poule.equipes[].nom", "poule.equipes[].points", "poule.rencontres[].id", "poule.rencontres[].scoreEquipe1", "poule.rencontres[].scoreEquipe2", "poule.rencontres[].idEquipeForfait", "poule.rencontres[].statutFdm", "poule.rencontres[].dateReelle"] },
  { id: "champ_equipe", notion: "Championnats par équipes", apps: M, source: T, acces: "public", chemin: "/api/back/public/v1/championnats-equipes/{champ}/equipes/{equipe}",
    params: { champ: "champ_liste:id", equipe: "champ_detail:poule.equipes.id" }, genre: "objet" },
  { id: "champ_rencontre", notion: "Championnats par équipes", apps: M, source: T, acces: "public",
    chemin: "/api/back/public/v1/championnats-equipes/{champ}/divisions/{division}/phases/{phase}/poules/{poule}/rencontres/{rencontre}",
    params: { champ: "champ_liste:id", division: "champ_detail:division.id", phase: "champ_detail:phase.id", poule: "champ_detail:poule.id", rencontre: "champ_detail:poule.rencontres.id" }, genre: "objet" },

  // ---------- Ten'Up, adresses connectées (touchées sans session : 401 attendu ; lues en entier dans le navigateur) ----------
  { id: "profil", notion: "Ton compte Ten'Up", apps: MV, source: T, acces: "connecte", sansConnexion: true, chemin: "/api/back/v1/profil", genre: "objet" },
  { id: "palmares", notion: "Palmarès et classement", apps: M, source: T, acces: "connecte", sansConnexion: true, chemin: "/api/back/v1/personnes/{id}/palmares/tennis?millesime&mobile=false", params: ID },
  { id: "profil_joueur", notion: "Palmarès et classement", apps: M, source: T, acces: "connecte", sansConnexion: true, chemin: "/api/back/v1/personnes/{id}/profil-joueur", params: ID, genre: "objet", lus: ["classementTennis"] },
  { id: "bilan", notion: "Palmarès et classement", apps: M, source: T, acces: "connecte", methode: "POST", corps: "", chemin: "/api/back/v1/personnes/{id}/bilan-classement", params: ID },
  { id: "simulation", notion: "Palmarès et classement", apps: M, source: T, acces: "connecte", methode: "POST", corps: "", chemin: "/api/back/v1/personnes/{id}/simulation-classement", params: ID },
  { id: "bilan_padel", notion: "Palmarès et classement", apps: V, source: T, acces: "connecte", sansConnexion: true, chemin: "/api/back/v1/personnes/{id}/bilan?pratique=PADEL&date={jour}", params: ID },
  { id: "recherche_joueur", notion: "Recherche d'un joueur", apps: M, source: T, acces: "connecte", sansConnexion: true, methode: "POST", corps: { from: 0, size: 1, nom: "{nom}" },
    params: { nom: "profil:**.nom" }, chemin: "/api/back/v2/personnes/recherche", genre: "objet" },
  { id: "inscriptions", notion: "Tes inscriptions", apps: MV, source: T, acces: "connecte", sansConnexion: true, chemin: "/api/back/v2/profil/inscriptions-tournois?passe=false" },
  { id: "inscriptions_page", notion: "Tes inscriptions", apps: M, source: T, acces: "connecte", type: "page", chemin: "/user/mes-inscriptions" },
  { id: "tournoi_page", notion: "Fiche d'un tournoi", apps: M, source: T, acces: "connecte", type: "page", chemin: "/tournoi/{tournoi}" },
  { id: "inscrits", notion: "Fiche d'un tournoi", apps: MV, source: T, acces: "connecte", sansConnexion: true, chemin: "/api/back/v1/tournois/{tournoi}/epreuves/{epreuve}/joueurs-inscrits", params: { epreuve: "tournoi_epreuves:eprId" } },
  { id: "favoris", notion: "Tournois favoris", apps: M, source: T, acces: "connecte", sansConnexion: true, chemin: "/api/back/v1/profil/favoris" },
  { id: "favoris_ajout", notion: "Tournois favoris", apps: M, source: T, acces: "connecte", ecriture: true, methode: "POST", chemin: "/api/back/v1/profil/favoris/{tournoi}" },
  { id: "favoris_retrait", notion: "Tournois favoris", apps: M, source: T, acces: "connecte", ecriture: true, methode: "DELETE", chemin: "/api/back/v1/profil/favoris/{favori}" },
  { id: "dispos_tournoi", notion: "Dispos d'un tournoi", apps: M, source: T, acces: "connecte", sansConnexion: true, chemin: "/api/back/v3/tournois/{tournoiInscrit}/disponibilites?recupererJugeArbitre=false",
    params: { tournoiInscrit: "repere:tournoiInscrit|inscriptions:**.numeroTournoi|inscriptions:**.idTournoi" }, genre: "objet", lus: ["generales", "particulieres", "isModifiable"] },
  { id: "dispos_tournoi_v1", notion: "Dispos d'un tournoi", apps: M, source: T, acces: "connecte", sansConnexion: true, chemin: "/api/back/v1/tournois/{tournoiInscrit}/disponibilites?dateDebut={jour}&dateFin={jour}",
    params: { tournoiInscrit: "repere:tournoiInscrit|inscriptions:**.numeroTournoi|inscriptions:**.idTournoi" } },
  { id: "dispos_tournoi_envoi", notion: "Dispos d'un tournoi", apps: M, source: T, acces: "connecte", ecriture: true, methode: "PUT", chemin: "/api/back/v1/tournois/{tournoiInscrit}/disponibilites" },
  { id: "creneaux", notion: "Créneaux habituels", apps: M, source: T, acces: "connecte", sansConnexion: true, chemin: "/api/back/v2/profil/disponibilites" },
  { id: "creneaux_v1", notion: "Créneaux habituels", apps: M, source: T, acces: "connecte", sansConnexion: true, chemin: "/api/back/v1/profil/disponibilites?idCrms={id}", params: ID },
  { id: "creneaux_ajout", notion: "Créneaux habituels", apps: M, source: T, acces: "connecte", ecriture: true, methode: "POST", chemin: "/api/back/v1/profil/disponibilites" },
  { id: "creneaux_modif", notion: "Créneaux habituels", apps: M, source: T, acces: "connecte", ecriture: true, methode: "PUT", chemin: "/api/back/v1/profil/disponibilites" },
  { id: "creneaux_retrait", notion: "Créneaux habituels", apps: M, source: T, acces: "connecte", ecriture: true, methode: "DELETE", chemin: "/api/back/v1/profil/disponibilites/{creneau}" },
  { id: "notifs", notion: "Ton compte Ten'Up", apps: M, source: T, acces: "connecte", sansConnexion: true, chemin: "/api/back/v1/profil/notifications" },
  { id: "recherche_tournois", notion: "Recherche de tournois", apps: MV, source: T, acces: "connecte", type: "page", chemin: "/recherche/tournois/resultats?searchType=ville&pratique=TENNIS&ville={ville}" },
  { id: "recherche_equipes", notion: "Championnats par équipes", apps: M, source: T, acces: "connecte", type: "page", chemin: "/recherche/equipes" },

  // ---------- OpenFFT (API officielle attendue vers mars 2027) : à compléter le jour où la documentation sort ----------
  // Même notion = même synchro : le rapport dit, pour chacune, si Ten'Up, OpenFFT ou les deux répondent (mode hybride).
  { id: "openfft_tournoi", notion: "Fiche d'un tournoi", apps: MV, source: O, acces: "public", chemin: "/tournois/{tournoi}" },
  { id: "openfft_classement", notion: "Palmarès et classement", apps: MV, source: O, acces: "connecte", chemin: "/joueurs/{id}/classement" },
  { id: "openfft_equipes", notion: "Championnats par équipes", apps: M, source: O, acces: "public", chemin: "/championnats-equipes/{champ}" },
];

// Adresses présentes dans web/tenup.js qu'on ne surveille pas, avec la raison (le test d'inventaire s'en sert).
module.exports.ignorees = {
  "/api/back/public/v1/": "préfixe commun, les adresses réelles sont listées au-dessus",
  "/api/back/public/": "préfixe commun (v1 / v2 essayées tour à tour)",
  "/api/back/public/v1/clubs/": "relevé de diagnostic des équipes (probeEquipes), pas une synchro",
  "/api/back/public/v1/championnats-equipes/formulaire": "relevé de diagnostic (probeEquipes)",
  "/api/shared/public/v1/championnats-equipes/formulaire": "relevé de diagnostic (probeEquipes)",
  "/api/back/public/v1/championnats-equipes/clubs/": "relevé de diagnostic (probeEquipes)",
  "/api/back/public/v1/championnats/": "relevé de diagnostic (probeEquipes)",
  "/api/public/v1/tournois/": "relevé de diagnostic de poule (probePoule), adresses d'essai",
  "/api/v1/public/tournois/": "relevé de diagnostic de poule (probePoule)",
  "/api/public/v1/epreuves/": "relevé de diagnostic de poule (probePoule)",
  "/api/v2/epreuves/": "relevé de diagnostic de poule (probePoule)",
  "/api/v2/profil/inscriptions-tournois": "relevé de diagnostic des inscriptions (probeIns)",
  "/api/front/v2/profil/inscriptions-tournois": "relevé de diagnostic des inscriptions (probeIns)",
  "/api/back/v2/profil/inscriptions-tournois?passe=true": "même adresse que « inscriptions » (passé)",
};
