# Montée : règles de travail

App tennis pour compétiteurs (Capacitor iOS + Android, montre Apple en Swift). Le code web est dans `web/` (`app.js`, `styles.css`, `tenup.js`, `engine.js`, `summary.js`). Yann pilote produit et design ; il ne lit pas le code.

## Modèle et effort
- Haiku : recherches ponctuelles, inventaires, vérifications simples (sous-agent seulement si ça coûte moins que de le faire soi-même).
- Sonnet (par défaut pour le développement) : bugs courants, anomalies visuelles, fonctionnalités, refactoring localisé, tests, accessibilité, corrections depuis captures.
- Opus : architecture, bugs profonds ou persistants, audits UX/UI transversaux, flux complexes, réflexion produit globale. Jamais juste parce que la demande est longue.
- Planification puis implémentation : mode `opusplan` quand l'outil le permet. Effort faible ou moyen par défaut, élevé si la complexité le justifie.
- Sous-agent : le modèle le moins cher qui fait le travail. Ne jamais prétendre avoir changé de modèle ; si Yann doit le faire, lui donner le réglage. Pas de changements de modèle à répétition.

## Méthode
- Avant d'agir : objectif, périmètre, critère de réussite ; vérifier l'existant et les conventions ; choisir l'approche la plus simple ; séparer faits vérifiés, hypothèses et recommandations.
- Petite correction : directement. Changement transversal : diagnostic + plan court d'abord.
- Économie : lire seulement les fichiers et fonctions concernés (`app.js` fait plus de 2 Mo : grep puis `sed -n`, jamais en entier), pas de relecture de fichier inchangé, sorties de commandes courtes, pas de sous-agents multiples sans gain clair, pas de tests déjà concluants relancés sans raison. Proposer une nouvelle session pour un chantier indépendant. Ne jamais économiser sur les tests essentiels, la sécurité ou la fiabilité.
- Développeur senior : cause réelle avant symptôme, réutiliser composants et conventions, modifications ciblées, pas de nouvelle dépendance sans raison, états chargement / erreur / vide, tests adaptés, rien de validé sans vérification. Après un échec, analyser avant de réessayer.
- Données de production et configurations sensibles (stores, Codemagic, clés) : jamais sans accord.

## Autonomie
- Seul : décisions techniques courantes, corrections localisées, améliorations cohérentes avec les règles.
- Avec l'accord de Yann : architecture, refonte de parcours, logique métier importante, tout ce qui peut altérer les données. Toute nouveauté d'interface passe par une maquette sur le vrai écran avant d'être codée.

## Design (décisions actées)
- Classement d'un joueur : petite balle jaune devant (`.rk-tag`, `rkTagOf()`) quand le contexte s'y prête. Une même info = une seule représentation.
- Cartes blanches / neutres : pas de gros aplats de couleur (vert, jaune-vert, kaki), pas de liseré coloré sur le côté ; couleur en accent seulement (texte, pastille à fond doux teinté de sa couleur, jamais de contour : décision du 26/11).
- Feuilles de détail qui réutilisent une liste : lignes à plat séparées d'un trait fin, sans carte autour.
- Feuilles de saisie ou d'édition d'un match (match de poule, tour de tournoi, programmer un match) : un seul rendu, carte joueur `trCard()` avec « changer » calé à droite, puis un encart doux `.tq-enc` de lignes `tqRow()` (`tqHostRow`, `tqWhenRow`, `tqTimeRow`). JAMAIS de lien « Voir sa fiche » dans ces feuilles (Yann, 27/11). Match à venir : date à partir d'aujourd'hui (`trDayMin`), heure de 8 h à 22 h (`hSelM`).
- Date et heure (Yann, 2/12) : sélecteur NATIF du téléphone, jamais de sélecteur maison. Date + heure = un seul champ (`natWhen`, plugin `Tenup.pickWhen` : feuille d'Apple avec interrupteur « Heure », calendrier puis heure sur Android), pas de 10 min (`NW_STEP`). Le jour sans l'heure reste possible (« sam. 12 déc. · heure ? › »). Heure seule : `hSel` / `hSelM` (même sélecteur). Date seule : `<input type="date">` (déjà natif).
- Fiche Face-à-face (Yann, 28/11) : en-tête à plat, le nom collé à sa ligne club · âge · jeu, puis 3 repères (Classé / Ancien, année en petit, ou Meilleur ↑ Actuel / Saison), sans réglette. Repères = cases basses, 2 lignes au plus (titre + valeur), une précision va en petit dans la valeur, jamais sur une 3e ligne. Le niveau joué (« il joue plutôt 15/4 ») est dit par Ace dans la carte du match, pas dans l'en-tête. Carte du match : « La revanche » s'il t'a battu au dernier match, sinon « Le match » ; dernier résultat en haut à droite ou « Premier match » ; Ace dedans une seule fois ; « Je joue contre lui » en grand en bas.
- Carte mise en avant (Yann, 22/12) : voile d'accent en haut + ombre colorée (`.acq-bv`, formule choisie `.pbv-scr .spc-t.on`). JAMAIS deux cartes mises en avant sur un même écran, sinon l'effet perd son intérêt.
- Maquette validée = codée en entier, ou l'écart est annoncé clairement à Yann avant de fusionner (28/11).
- À garder : les 3 anneaux de l'accueil, « Ce qui arrive », carte Sortie, « Points à défendre », cartes paliers de l'Activité.
- Tout chiffre affiché a une définition ou un détail touchable. Noms d'exemple génériques (jamais de vrais joueurs ou testeurs). Thèmes sans marques de tournois.
- Moderne, sportif, chaleureux, lisible ; pas de refonte pour moderniser.
- Contraste (règle de Yann, 27/11, allégée le même jour) : `npm run contrastes` (12 thèmes, WCAG AA + traits, doit finir à 0, environ 4 min) seulement aux moments stratégiques : avant un build annoncé à Yann, et pour une PR qui touche aux couleurs, aux thèmes ou ajoute un écran. Pas à chaque petite PR. Nouvel écran : l'ajouter à `scripts/contrastes/cap.js`. Couleurs d'accent des thèmes sombres via les variables (`--n-ok`, `--n-ko`, `--n-info`, `--field`…), jamais en dur ; `--line` reste translucide.
- Avant de créer une classe CSS, vérifier qu'elle n'existe pas déjà dans `styles.css` (collisions déjà vues : `.an-r`, `.tq-ed`, `.jj` qui a cassé la feuille « Tu le joues quand ? » en 4.177). `npm test` le vérifie (`tests/classes-uniques.test.js`) : une classe propre à un écran reprise ailleurs échoue ; `MAJ=1` seulement si c'est bien le même composant.
- Garde-fous des feuilles (18/12) : `npm run feuilles` (≈ 5 min) ouvre chaque feuille en Nuit, Lin et 320 px et vérifie croix en haut à droite, titre à gauche, marges, aucun bandeau sous le titre ; puis, sur chaque écran, sans et avec la barre « Continuer avec Ace », qu'un panneau fixé en bas reste collé au bas au défilement et que la barre d'Ace ne couvre jamais un de ses boutons (`scripts/robot-bas.js`). À lancer avec `npm run robot` pour toute PR qui touche une feuille ou `styles.css`, et avant chaque bêta.

## Socle commun avec Vitre (E7, 16/12/2026)
- Les fichiers listés dans `socle/socle.json` sont identiques dans Montée et Vitre ; Montée est la source. Après une modification : `node scripts/socle.js copier ../vitre`, puis une PR dans chaque dépôt (voir `socle/README.md`). `npm test` refuse une copie retouchée d'un seul côté. Propre à Montée : `scripts/contrastes/app.json`, `Workout.reglages` dans `MonteeWatchApp.swift`. Robot d'audit : `npm run robot`.
- Sentinelle des synchros (17/12) : `npm run sentinelle` vérifie, en lecture seule et sans connexion, que les adresses Ten'Up des synchros répondent et gardent leur forme (voir `scripts/sentinelle/LISEZMOI.md`). Toute nouvelle adresse dans `tenup.js` (Montée ou Vitre) = une ligne dans `scripts/sentinelle/catalogue.js`.

## Métier
- Faits (perfs, plus belle victoire) : classement de l'adversaire au jour du match. Saison = 12 mois glissants. Poule individuelle : victoire 2, défaite 1, pas joué 0.

## Communication
Pour chaque chantier : problème et cause, solution retenue, modifications, vérifications, limites. Court, sans détail technique superflu.
