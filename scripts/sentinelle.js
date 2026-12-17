#!/usr/bin/env node
// Sentinelle des synchros : les adresses Ten'Up (et OpenFFT plus tard) dont dépendent Montée et Vitre
// répondent-elles encore, et la forme de leurs réponses a-t-elle changé ? Voir scripts/sentinelle/LISEZMOI.md.
//
//   npm run sentinelle                         adresses publiques, sans connexion (≈ 15 appels, 3 s d'écart)
//   npm run sentinelle -- --rapport f.md       écrit aussi le rapport dans f.md
//   npm run sentinelle -- --console            affiche le bout de code à coller dans la console de tenup.fft.fr (connecté)
//   npm run sentinelle -- --lire resultat.json rapport à partir du résultat copié depuis la console
//   npm run sentinelle -- --figer              enregistre la forme actuelle comme référence (formes.json)
//   npm run sentinelle -- --inventaire         vérifie seulement que toutes les adresses du code sont surveillées (sans réseau)
// Code de sortie : 0 tout va bien, 1 changement ou panne, 2 Ten'Up refuse (403 / 429 / file d'attente).
const fs = require("fs"), path = require("path");
const Sentinelle = require("./sentinelle/moteur.js"), S = Sentinelle();
const CAT = require("./sentinelle/catalogue.js"), { rapport, code } = require("./sentinelle/rapport.js");
const DIR = path.join(__dirname, "sentinelle"), FORMES = path.join(DIR, "formes.json");
const arg = n => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1] || ""; };
const a = n => process.argv.includes(n);
const PAUSE = Math.max(2000, +(arg("--pause") || 3000)); // jamais moins de 2 s entre deux appels

function reperes() {
  const r = JSON.parse(fs.readFileSync(path.join(DIR, "reperes.json"), "utf8")), d = new Date();
  r.saison = r.saison || (d.getMonth() >= 8 ? d.getFullYear() + 1 : d.getFullYear()); // millésime FFT : la saison 2027 commence en septembre 2026
  r.jour = d.toISOString().slice(0, 10);
  delete r.note; return r;
}
const formes = () => (fs.existsSync(FORMES) ? JSON.parse(fs.readFileSync(FORMES, "utf8")).formes || {} : {});

// Adresses écrites en dur dans un tenup.js et qu'aucune ligne du catalogue ne couvre
function inventaire(fichier) {
  const src = fs.readFileSync(fichier, "utf8"), vues = new Set();
  for (const m of src.matchAll(/["'`](\/api\/[^"'`\\]*)/g)) vues.add(m[1]);
  const chemins = CAT.map(e => e.chemin);
  return [...vues].filter(l => !CAT.ignorees[l] && !chemins.some(c => c.startsWith(l) || c.startsWith(l.replace(/\?.*$/, "")))).sort();
}
function inventaires() {
  const out = [{ app: "Montée", absentes: inventaire(path.join(__dirname, "..", "web", "tenup.js")) }];
  const v = path.join(__dirname, "..", "..", "vitre", "web", "tenup.js");
  if (fs.existsSync(v)) out.push({ app: "Vitre", absentes: inventaire(v) });
  return out;
}

// Un appel, en lecture seule. Les adresses marquées « ecriture » n'arrivent jamais jusqu'ici (le moteur les écarte).
function httpNode(base, entete) {
  return async (e, url, corps) => {
    const methode = e.methode || "GET";
    if (e.ecriture || (methode !== "GET" && corps === undefined)) throw new Error("écriture refusée : " + e.id); // garde-fou en double
    try {
      const r = await fetch(base + url, { method: methode, redirect: "manual", signal: AbortSignal.timeout(20000),
        headers: Object.assign({ "Accept": "application/json", "User-Agent": "Mozilla/5.0" }, corps !== undefined ? { "Content-Type": "application/json" } : {}, entete || {}),
        body: corps === undefined ? undefined : typeof corps === "string" ? corps : JSON.stringify(corps) });
      return { status: r.status, type: r.headers.get("content-type") || "", lieu: r.headers.get("location") || "", texte: await r.text() };
    } catch (x) { return { status: 0, erreur: x.name === "TimeoutError" ? "pas de réponse en 20 s" : "réseau : " + (x.cause && x.cause.code || x.message) }; }
  };
}
const attendre = ms => new Promise(r => setTimeout(r, ms));

async function passagePublic() {
  const o = { mode: "public", reperes: reperes(), formes: formes(), attendre, pause: PAUSE, max: 30 };
  const p = [await S.sonder(CAT, Object.assign({ source: "tenup", http: httpNode("https://tenup.fft.fr") }, o))];
  // OpenFFT : seulement quand l'API existe (OPENFFT_URL) ; la clé éventuelle vient de l'environnement, jamais d'un fichier
  const base = process.env.OPENFFT_URL || "";
  p.push(await S.sonder(CAT, Object.assign({ source: "openfft", base, http: httpNode(base.replace(/\/$/, ""), process.env.OPENFFT_CLE ? { Authorization: "Bearer " + process.env.OPENFFT_CLE } : null) }, o)));
  return p;
}

// Bout de code pour la console de tenup.fft.fr (connecté) : même moteur, même catalogue, GET et lectures POST seulement.
function bout() {
  const cat = CAT.filter(e => e.source === "tenup").map(e => Object.assign({}, e));
  return "(async () => {\n" +
    "  // Sentinelle Montée / Vitre : lecture seule, une adresse toutes les 2,5 s, n'écrit rien, ne garde que les noms des champs.\n" +
    "  const S = (" + Sentinelle.toString() + ")();\n" +
    "  const cat = " + JSON.stringify(cat) + ";\n" +
    "  const http = async (e, url, corps) => { if (e.ecriture || ((e.methode || 'GET') !== 'GET' && corps === undefined)) throw new Error('écriture refusée');\n" +
    "    try { const r = await fetch(location.origin + url, { method: e.methode || 'GET', credentials: 'include', headers: Object.assign({ Accept: 'application/json' }, e.type === 'page' ? { RSC: '1' } : {}, corps !== undefined ? { 'Content-Type': 'application/json' } : {}), body: corps === undefined ? undefined : typeof corps === 'string' ? corps : JSON.stringify(corps) });\n" +
    "      return { status: r.status, type: r.headers.get('content-type') || '', lieu: r.redirected ? r.url : '', texte: await r.text() }; } catch (x) { return { status: 0, erreur: String(x.message || x) }; } };\n" +
    "  const r = await S.sonder(cat, { mode: 'connecte', source: 'tenup', reperes: " + JSON.stringify(reperes()) + ", formes: " + JSON.stringify(formes()) + ", http, attendre: ms => new Promise(f => setTimeout(f, ms)), pause: 2500, max: 30 });\n" +
    "  r.resultats.forEach(x => { if (x.ecart) x.ecart = { manquantsLus: x.ecart.manquantsLus, manquants: x.ecart.manquants, nouveaux: x.ecart.nouveaux }; });\n" +
    "  const t = JSON.stringify(r); try { copy(t); console.log('Sentinelle : résultat copié, colle-le dans un fichier puis « npm run sentinelle -- --lire fichier.json ».'); } catch (x) { console.log(t); }\n" +
    "  console.table(r.resultats.map(x => ({ adresse: x.id, reponse: x.status, etat: x.etat, note: x.note })));\n" +
    "})();\n";
}

function figer(passages) {
  const old = fs.existsSync(FORMES) ? JSON.parse(fs.readFileSync(FORMES, "utf8")) : { formes: {} };
  passages.forEach(p => p.resultats.forEach(r => { if (r.forme && r.forme.length) old.formes[r.id] = r.forme; }));
  old.note = "Forme de référence des réponses (noms de champs seulement, aucune valeur). Mise à jour : npm run sentinelle -- --figer.";
  old.maj = new Date().toISOString().slice(0, 10);
  const tri = {}; Object.keys(old.formes).sort().forEach(k => { tri[k] = old.formes[k]; }); old.formes = tri;
  fs.writeFileSync(FORMES, JSON.stringify({ note: old.note, maj: old.maj, formes: old.formes }, null, 1) + "\n");
  console.error("Formes de référence enregistrées : " + Object.keys(old.formes).length + " adresses.");
}

(async () => {
  if (a("--console")) { process.stdout.write(bout()); return; }
  const inv = inventaires();
  if (a("--inventaire")) { inv.forEach(i => console.log(i.app + " : " + (i.absentes.length ? "non surveillées : " + i.absentes.join(", ") : "tout est surveillé"))); process.exit(inv.some(i => i.absentes.length) ? 1 : 0); }
  let passages;
  if (arg("--lire") != null) passages = [JSON.parse(fs.readFileSync(arg("--lire"), "utf8"))];
  else passages = await passagePublic();
  if (a("--figer")) figer(passages);
  const md = rapport(passages, { inventaire: inv, pause: PAUSE, titre: arg("--lire") != null ? "navigateur connecté" : "" });
  if (arg("--rapport")) { fs.mkdirSync(path.dirname(path.resolve(arg("--rapport"))), { recursive: true }); fs.writeFileSync(arg("--rapport"), md); }
  process.stdout.write(md);
  process.exit(a("--figer") ? 0 : code(passages));
})();
