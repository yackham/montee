# Socle commun Montée et Vitre

Ce qui est identique dans les deux apps n'est écrit qu'une fois : dans Montée.
Vitre en reçoit une copie exacte, et un test refuse toute copie retouchée à la main.

- Chaque fichier partagé reste à sa place habituelle dans chaque dépôt : les builds Codemagic ne changent pas.
- `socle/socle.json` liste les fichiers partagés et leur empreinte. Il est identique dans les deux dépôts.
- `npm test` vérifie les empreintes (et compare avec l'autre dépôt s'il est cloné à côté).

Modifier un fichier du socle :

    # dans Montée
    (modifier le fichier)
    node scripts/socle.js copier ../vitre   # recalcule les empreintes et recopie dans Vitre
    npm test                                 # dans les deux dépôts

Puis une PR dans chaque dépôt. Un fichier qui ne diffère que par un nom (paquet Android) déclare ce nom dans « noms ».

Ce qui reste propre à chaque app : `scripts/contrastes/app.json` (thèmes, exclusions), `cap.js` (écrans capturés), et pour le robot de recette `scripts/recette/app.js` (ouverture, situations, écrans), `parcours.js` (les flux de A à Z), `carte.json` (destinations de référence).
