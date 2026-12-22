# Robot de recette (Montée et Vitre)

Demandé par Yann le 18/12/2026 : un robot qui ouvre tous les écrans, touche tous les boutons, déroule chaque flux de A à Z
dans toutes les situations, vérifie les règles de design du studio et dresse la liste des corrections, avec l'avant / après.

## Lancer

    npm run recette                       # formule rapide (≈ 5-10 min) : tous les écrans au 1er niveau, les parcours une fois
    npm run recette -- --ecrans faf,tournoi   # rapide, mais tous les boutons (2 niveaux) des écrans touchés par la session
    npm run recette -- complete           # complète (≈ 30-45 min) : 2 niveaux, 6 situations, thème clair, 320 px, tous les parcours
    npm run recette -- parcours --nom poule   # seulement les parcours dont le nom contient « poule » (pour en écrire un)
    npm run recette -- complete --avant /tmp/recette-…   # avant / après : compare avec un passage précédent

Le rapport est dans le dossier affiché à la fin : `rapport.html` (captures, élément en cause entouré, chemin pour y arriver),
`corrections.md` (la même liste en texte court), `resultats.json` (sert d'« avant » au passage suivant).
Le robot ne consomme aucun token : il tourne seul dans Playwright. Seule la lecture du rapport et les corrections en coûtent.

## Les trois étages

1. **Tous les boutons** (`moteur.js`, `explorer`) : sur chaque écran de `app.js`, chaque bouton est touché, puis chaque bouton
   de la feuille qui s'ouvre. Chaque toucher repart des données de la situation. Un bouton qui ne fait rien, qui plante,
   qui mène à l'écran d'erreur ou qui ne mène plus au même endroit que dans la carte de référence (`carte.json`) est signalé.
2. **Les parcours de A à Z** (`parcours.js`, propre à chaque app) : chaque flux codé, étape par étape, avec ce qui doit apparaître
   et ce qui doit être enregistré. Un parcours bloqué est signalé avec l'étape et la capture.
3. **Les règles du studio** (`regles.js`) à chaque arrivée sur un écran ou une feuille : défilement de côté, débordement,
   contour, liseré, croix et titre des feuilles, marges, bandeau sous le titre, bouton principal en pleine largeur ;
   à revoir : zones à toucher sous 44 px, textes sous 11 px, boutons sans nom.
   Depuis le 21/12 : mot coupé en deux, texte ou bouton qui sort de sa carte, textes l'un sur l'autre, deux points de suite
   (« déc.. »), police du navigateur ; et, à relire seulement, les textes coupés par « … » et les heures écrites « 18:30 ».

## Les situations (`app.js`)

Joueur rempli avec l'abonnement, sans l'abonnement, inscrit sans aucun match, tout premier lancement, sur le profil
de son enfant (Montée), sans réseau. Chaque parcours dit dans lesquelles il passe.

## Règles d'entretien

- Nouvel écran : l'ajouter à `ecrans` dans `app.js` (`npm test` le réclame).
- Nouveau flux ou flux changé : son parcours dans `parcours.js`, dans la même PR.
- Après un passage vérifié, enregistrer la carte des destinations : `npm run recette -- complete --carte`.
- Le moteur (`moteur.js`, `regles.js`, `rapport.js`, `recette.js`, ce fichier) est dans le socle commun :
  le modifier dans Montée, puis `node scripts/socle.js copier ../vitre`.

## Ce que le robot ne voit pas

Le natif : écran verrouillé (Live Activity), son sur iPhone, montre, widgets, notifications. Les appels au téléphone sont
simulés et notés (un bouton qui appelle le téléphone n'est pas un bouton mort). Ces points restent à vérifier sur la bêta.
