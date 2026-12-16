# Vérifie les contrastes mesurés par ana.py : sort en erreur si un texte passe sous WCAG AA,
# si un trait posé ne se voit pas sur sa surface (au moins 1,15:1) ou si l'onglet choisi d'un rail ne se détache pas.
# Socle commun Montée et Vitre (même fichier dans les deux dépôts) : les exclusions propres à l'app sont dans app.json.
# Usage : python3 verif.py <dossier>  (après runall.sh <dossier> et ana.py <dossier>)
import json,os,sys
from collections import Counter
APP=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'app.json')))
EX=tuple(APP['exclus'])
R=json.load(open(sys.argv[1]+'/res.json'))
bad=[x for x in R if x['k']=='txt' and x['r']<x['need'] and not any(e in x['path'] for e in EX)]
# Traits (bordures, séparateurs) : un trait posé doit se voir sur sa surface (au moins 1,15:1)
bad+=[x for x in R if x['k']=='line' and x['txt'] in ('t','b','l') and x['r']<1.15 and not any(e in x['path'] for e in EX)]
# Vitre 0.25.0 (Yann, 9/12) : l'onglet choisi d'un rail se détache du rail (fond au moins 1,6:1), dans chaque thème
bad+=[x for x in R if x['k'] in ('seg','tabs') and x['r']<x['need']]
for x in sorted(bad,key=lambda x:x['r']): print(f"{x['t']:9} {x['page']:14} {x['r']:5} (min {x['need']})  {x['path'][-60:]}  «{x['txt'][:30]}»")
print(len(bad),'texte(s) ou trait(s) sous le seuil', dict(Counter(x['t'] for x in bad)))
sys.exit(1 if bad else 0)
