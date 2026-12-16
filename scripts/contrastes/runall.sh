#!/bin/bash
# $1 = dossier de sortie : capture tous les thèmes de l'app (app.json) en parallèle avec cap.js.
# Socle commun Montée et Vitre (même fichier dans les deux dépôts).
cd "$(dirname "$0")"
mkdir -p "$1"
TH=$(node -e "const a=require('./app.json');console.log(a.themes.join(' '))")
P=$(node -e "console.log(require('./app.json').parallele)")
T=$(node -e "console.log(require('./app.json').delai)")
printf "%s\n" $TH | xargs -P "$P" -I{} sh -c "timeout $T node cap.js {} $1/{} > $1.{}.log 2>&1"
