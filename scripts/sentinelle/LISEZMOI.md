# Sentinelle des synchros

Vérifie que les adresses Ten'Up dont dépendent Montée et Vitre répondent encore (pas de blocage 403 / 429 / file d'attente) et que la forme de leurs réponses n'a pas changé. Prête pour OpenFFT (mode hybride) le jour où l'API ouvre.

## Lancer

- `npm run sentinelle` : les adresses publiques, sans connexion (environ 23 appels, un toutes les 3 s, un peu plus d'une minute). Les adresses connectées sont touchées sans session : elles doivent répondre 401 (« connexion demandée »), ce qui prouve qu'elles existent et ne sont pas bloquées.
- `npm run sentinelle -- --rapport chemin.md` : écrit aussi le rapport dans un fichier.
- `npm run sentinelle -- --console` : affiche un bout de code à coller dans la console de tenup.fft.fr, connecté. Il lit les adresses connectées (palmarès, dispos, inscriptions…) avec la session du joueur, en lecture seule, et copie le résultat. Puis `npm run sentinelle -- --lire resultat.json`.
- `npm run sentinelle -- --figer` : enregistre la forme actuelle comme référence (`formes.json`), après un changement voulu.
- `npm run sentinelle -- --inventaire` : sans réseau, vérifie que chaque adresse écrite dans `web/tenup.js` (et `../vitre/web/tenup.js` s'il est là) est surveillée. `npm test` fait la même vérification pour Montée.

Code de sortie : 0 tout va bien, 1 une adresse a changé ou est en panne, 2 Ten'Up refuse.

## Règles

- Lecture seule : une adresse marquée `ecriture` (favoris, dispos, créneaux) n'est jamais appelée, ni dans Node ni dans la console. On surveille la lecture correspondante.
- Peu d'appels, espacés d'au moins 2 s, jamais en parallèle ; arrêt net au premier 403 ou 429.
- Aucune donnée gardée : d'une réponse, seuls les noms des champs sont retenus. Les repères (`reperes.json`) sont un tournoi public et une ville, jamais un joueur.

## Fichiers

- `catalogue.js` : une ligne par adresse (synchro servie, apps, accès, champs que l'app lit vraiment). Nouvelle adresse dans `tenup.js` = nouvelle ligne ici (le test le rappelle).
- `moteur.js` : le moteur, le même dans Node et dans la console.
- `rapport.js` : le rapport en Markdown (par synchro, Ten'Up et OpenFFT côte à côte, puis adresse par adresse).
- `formes.json` : la forme de référence de chaque réponse.

## OpenFFT

Les lignes `source: "openfft"` sont des places réservées. Le jour où l'API ouvre : mettre les vrais chemins, puis lancer avec `OPENFFT_URL=https://… OPENFFT_CLE=… npm run sentinelle` (la clé reste dans l'environnement, jamais dans un fichier). Le rapport dit alors, pour chaque synchro, si elle tient par Ten'Up, par OpenFFT ou par les deux.
