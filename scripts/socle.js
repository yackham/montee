// Socle commun Montée et Vitre (E7, 16/12/2026).
// Les fichiers listés dans socle/socle.json existent une seule fois dans chaque dépôt, à leur place habituelle
// (aucun changement pour les builds Codemagic). Montée est la source : on modifie le fichier dans Montée,
// puis on le recopie dans Vitre avec cette commande. socle.json (identique dans les deux dépôts) garde
// l'empreinte de chaque fichier : un fichier retouché d'un seul côté fait échouer `npm test`.
//   node scripts/socle.js verifier             → contrôle les empreintes (lancé par npm test)
//   node scripts/socle.js empreintes           → recalcule les empreintes après une modification (dans Montée)
//   node scripts/socle.js copier ../vitre      → recopie le socle de Montée dans Vitre (fichiers + socle.json)
// Un fichier propre à chaque app par un seul nom (paquet Android…) déclare ce nom dans « noms » : il est
// remplacé par {{APP}} avant le calcul de l'empreinte, puis remis au bon nom à la copie.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.join(__dirname, "..");
const MANIF = "socle/socle.json";
const lire = (root) => JSON.parse(fs.readFileSync(path.join(root, MANIF), "utf8"));
const appDe = (root) => fs.existsSync(path.join(root, "web/app.js")) ? "montee" : "vitre";
const chemin = (f, app) => typeof f.chemin === "string" ? f.chemin : f.chemin[app];
const neutre = (txt, f, app) => (f.noms && f.noms[app]) ? txt.split(f.noms[app]).join("{{APP}}") : txt;
const empreinte = (txt) => crypto.createHash("sha256").update(txt).digest("hex").slice(0, 16);

function verifier(root) {
  const m = lire(root), app = appDe(root), err = [];
  for (const f of m.fichiers) {
    const p = path.join(root, chemin(f, app));
    if (!fs.existsSync(p)) { err.push(chemin(f, app) + " : absent"); continue; }
    const e = empreinte(neutre(fs.readFileSync(p, "utf8"), f, app));
    if (e !== f.empreinte) err.push(chemin(f, app) + " : modifié hors du socle (empreinte " + e + ", attendue " + f.empreinte + ")");
  }
  return err;
}
function empreintes(root) {
  const m = lire(root), app = appDe(root);
  for (const f of m.fichiers) f.empreinte = empreinte(neutre(fs.readFileSync(path.join(root, chemin(f, app)), "utf8"), f, app));
  fs.writeFileSync(path.join(root, MANIF), JSON.stringify(m, null, 2) + "\n");
}
function copier(src, dst) {
  const m = lire(src), a = appDe(src), b = appDe(dst);
  for (const f of m.fichiers) {
    let txt = neutre(fs.readFileSync(path.join(src, chemin(f, a)), "utf8"), f, a);
    if (f.noms && f.noms[b]) txt = txt.split("{{APP}}").join(f.noms[b]);
    const p = path.join(dst, chemin(f, b)); fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, txt);
    try { fs.chmodSync(p, fs.statSync(path.join(src, chemin(f, a))).mode); } catch (e) {}
  }
  fs.mkdirSync(path.join(dst, "socle"), { recursive: true });
  fs.copyFileSync(path.join(src, MANIF), path.join(dst, MANIF));
}
module.exports = { verifier, empreintes, copier };

if (require.main === module) {
  const [cmd, autre] = process.argv.slice(2);
  if (cmd === "empreintes") { empreintes(ROOT); console.log("Empreintes du socle recalculées."); }
  else if (cmd === "copier") {
    if (appDe(ROOT) !== "montee") { console.error("Le socle se modifie dans Montée, puis se recopie dans Vitre."); process.exit(1); }
    empreintes(ROOT); copier(ROOT, path.resolve(autre || path.join(ROOT, "../vitre")));
    console.log("Socle recopié dans " + path.resolve(autre || "../vitre"));
  } else {
    const err = verifier(ROOT);
    if (err.length) { console.error(err.join("\n")); process.exit(1); }
    console.log("Socle conforme (" + lire(ROOT).fichiers.length + " fichiers).");
  }
}
