# python3 grp.py <dossier> [txt|line|seg…] : regroupe les éléments sous le seuil (socle commun, exclusions dans app.json)
import json,os,sys
from collections import defaultdict
APP=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'app.json')))
R=json.load(open(sys.argv[1]+'/res.json')); kind=sys.argv[2] if len(sys.argv)>2 else 'txt'
EX=tuple(APP['exclus_groupes'])
bad=[x for x in R if x['k']==kind and x['r']<x['need'] and not any(e in x['path'] for e in EX)]
g=defaultdict(list)
for x in bad:
    key=' > '.join(x['path'].split(' > ')[-2:])
    g[key].append(x)
for k,v in sorted(g.items(),key=lambda kv:-len(kv[1])):
    ths=sorted(set(x['t'] for x in v)); mn=min(v,key=lambda x:x['r'])
    print(f"{len(v):3d} {k[:95]}\n     thèmes={','.join(ths)} min={mn['r']} ({mn['t']}/{mn['page']}) fg={mn['fg']} bg={mn['bg']} «{mn['txt'][:40]}»")
