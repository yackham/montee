// Socle commun Montée et Vitre : le rapport du robot de recette (Yann, 18/12/2026 : « que ça dresse la liste des corrections à faire,
// avec toujours le petit avant-après »). Écrit dans le dossier du passage :
//   rapport.html : la liste des corrections, chacune avec sa capture (élément en cause entouré) et le chemin pour y arriver ;
//                  avec --avant <dossier d'un passage précédent>, chaque problème corrigé montre sa capture avant et après ;
//   corrections.md : la même liste en texte court (à lire sans ouvrir les images) ;
//   resultats.json : tout ce qui a été relevé (sert de « avant » au passage suivant).
const fs = require("fs"), path = require("path");
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const NOMS = { "bouton-mort": "Bouton qui ne fait rien", "destination": "Bouton qui ne mène plus au même endroit", "parcours-bloque": "Parcours bloqué", "erreur-js": "Erreur dans le code",
  "ecran-erreur": "Écran d'erreur", "defilement-cote": "La page défile de côté", "deborde": "Élément qui sort de l'écran", "contour": "Contour (interdit)", "lisere": "Liseré coloré (interdit)",
  "feuille-croix": "Feuille : croix mal placée", "feuille-titre": "Feuille : titre décalé", "feuille-marge": "Feuille : bloc collé au bord", "feuille-bandeau": "Feuille : bandeau sous le titre",
  "bouton-largeur": "Bouton principal pas en pleine largeur", "zone-petite": "Zone à toucher trop petite", "texte-petit": "Texte trop petit", "bouton-sans-nom": "Bouton sans nom (VoiceOver)", robot: "Note du robot" };
const ORDRE = Object.keys(NOMS);

function grouper(constats) {
  const G = new Map();
  for (const c of constats) {
    const k = [c.regle, c.lieu, String(c.quoi).replace(/\d+/g, "#"), c.ou || "", c.texte || ""].join("|");
    if (!G.has(k)) G.set(k, Object.assign({}, c, { cle: k, ou_sit: new Set(), nb: 0 }));
    const g = G.get(k); g.nb++; g.ou_sit.add(c.sit + " · " + c.theme + " · " + c.largeur + " px"); if (!g.img && c.img) g.img = c.img;
  }
  return [...G.values()].map(g => Object.assign(g, { ou_sit: [...g.ou_sit] })).sort((a, b) => ORDRE.indexOf(a.regle) - ORDRE.indexOf(b.regle));
}

function ecrire(dir, J, meta, opts) {
  const tous = grouper(J.constats), bloq = tous.filter(g => g.gravite === "bloquant"), revoir = tous.filter(g => g.gravite !== "bloquant");
  // Avant / après : problèmes d'un passage précédent qui ont disparu
  let corriges = [], nouveaux = new Set();
  if (opts.avant && fs.existsSync(path.join(opts.avant, "resultats.json"))) {
    const A = JSON.parse(fs.readFileSync(path.join(opts.avant, "resultats.json"), "utf8")), ici = new Set(tous.map(g => g.cle)), la = new Set(A.groupes.map(g => g.cle));
    fs.mkdirSync(path.join(dir, "img", "avant"), { recursive: true });
    corriges = A.groupes.filter(g => g.gravite === "bloquant" && !ici.has(g.cle)).map(g => {
      let av = null; if (g.img && fs.existsSync(path.join(opts.avant, g.img))) { av = "img/avant/" + path.basename(g.img); fs.copyFileSync(path.join(opts.avant, g.img), path.join(dir, av)); }
      const l = Object.values(J.lieux).find(x => x.lieu === g.lieu && g.ou_sit.some(s => s.startsWith(x.sit + " · " + x.theme)));
      return Object.assign({}, g, { avant: av, apres: l ? l.img : null });
    });
    bloq.forEach(g => { if (!la.has(g.cle)) nouveaux.add(g.cle); });
  }
  const P = J.parcours, pOk = P.filter(x => x.ok).length;
  const code = new Set(meta.actionsDuCode || []), touchees = [...J.actions].filter(a => code.has(a)), jamais = [...code].filter(a => !J.actions.has(a)).sort();
  const lieux = Object.values(J.lieux), nEcr = new Set(lieux.filter(l => l.lieu.startsWith("ecran")).map(l => l.lieu)).size, nFeu = new Set(lieux.filter(l => l.lieu.startsWith("feuille")).map(l => l.lieu)).size;
  const carte = (g, av) => `<div class="pb${nouveaux.has(g.cle) ? " neuf" : ""}">
   <div class="im">${av ? `<figure><img src="${esc(g.avant || "")}" loading="lazy"><figcaption>Avant</figcaption></figure><figure><img src="${esc(g.apres || "")}" loading="lazy"><figcaption>Après</figcaption></figure>` : g.img ? `<img src="${esc(g.img)}" loading="lazy">` : ""}</div>
   <div class="tx"><b>${esc(NOMS[g.regle] || g.regle)}</b>${nouveaux.has(g.cle) ? ' <span class="tag">nouveau</span>' : ""}<p>${esc(g.quoi)}</p>
   <p class="m">Où : ${esc(g.lieu.replace(/^(ecran|feuille|parcours):/, (m, k) => ({ ecran: "écran ", feuille: "feuille ", parcours: "parcours " })[k]))}${g.texte ? " · « " + esc(g.texte) + " »" : ""}${g.ou ? " · <code>" + esc(g.ou) + "</code>" : ""}</p>
   ${g.via ? `<p class="m">Pour y arriver : ${esc(g.via)}</p>` : ""}<p class="m">Vu dans : ${esc(g.ou_sit.join(", "))}</p></div></div>`;
  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Recette ${esc(meta.app)} ${esc(meta.version)}</title>
<style>body{font:15px/1.45 -apple-system,system-ui,sans-serif;margin:0;background:#11151c;color:#e8ecf2}main{max-width:980px;margin:auto;padding:24px 16px}h1{font-size:24px;margin:0 0 4px}h2{font-size:18px;margin:32px 0 10px}
.k{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0}.k div{background:#1a2029;border-radius:14px;padding:10px 14px;min-width:120px}.k b{display:block;font-size:22px}.k span{color:#9aa6b8;font-size:13px}
.pb{display:flex;gap:16px;background:#1a2029;border-radius:16px;padding:14px;margin:10px 0}.pb.neuf{background:#2a1d24}.im{display:flex;gap:8px;flex:none}.im img{width:180px;border-radius:10px;display:block}figure{margin:0}figcaption{font-size:12px;color:#9aa6b8;text-align:center}
.tx p{margin:4px 0}.m{color:#9aa6b8;font-size:13px}.tag{background:#5a2335;color:#ffb3c6;border-radius:8px;padding:1px 7px;font-size:12px}code{font-size:12px}table{border-collapse:collapse;width:100%}td{padding:6px 8px;border-top:1px solid #ffffff14;font-size:14px}
.ok{color:#5fd39a}.ko{color:#ff7a93}details{background:#1a2029;border-radius:14px;padding:10px 14px;margin:8px 0}summary{cursor:pointer}@media(max-width:640px){.pb{flex-direction:column}.im img{width:140px}}</style></head><body><main>
<h1>Recette ${esc(meta.app)} ${esc(meta.version)}</h1><div class="m">${esc(meta.quand)} · formule ${esc(meta.formule)} · ${esc(meta.duree)} · ${esc(meta.situations.join(", "))}</div>
<div class="k"><div><b>${bloq.length}</b><span>à corriger</span></div><div><b>${pOk}/${P.length}</b><span>parcours de A à Z réussis</span></div><div><b>${J.boutons.length}</b><span>boutons touchés</span></div>
<div><b>${nEcr} + ${nFeu}</b><span>écrans + feuilles vus</span></div><div><b>${code.size ? Math.round(100 * touchees.length / code.size) : 0} %</b><span>des actions du code touchées</span></div>${corriges.length ? `<div><b>${corriges.length}</b><span>corrigés depuis le passage d'avant</span></div>` : ""}</div>
${corriges.length ? "<h2>Corrigé depuis le passage d'avant</h2>" + corriges.map(g => carte(g, true)).join("") : ""}
<h2>À corriger (${bloq.length})</h2>${bloq.length ? bloq.map(g => carte(g)).join("") : '<p class="ok">Rien à corriger.</p>'}
<h2>Parcours de A à Z</h2><table>${P.map(x => `<tr><td class="${x.ok ? "ok" : "ko"}">${x.ok ? "✓" : "✗"}</td><td>${esc(x.nom)}</td><td class="m">${esc(x.sit)}</td><td class="m">${x.ok ? x.etapes + " étapes" : "bloqué à l'étape " + x.etape + " : " + esc(x.pourquoi)}</td></tr>`).join("")}</table>
<h2>À revoir (${revoir.length})</h2><details><summary>Mesures à surveiller (zones à toucher, petits textes, boutons sans nom)</summary>${revoir.map(g => carte(g)).join("")}</details>
<h2>Couverture</h2><details><summary>${jamais.length} actions du code jamais touchées (ni par l'exploration ni par un parcours)</summary><p class="m">${jamais.map(esc).join(" · ")}</p></details>
</main></body></html>`;
  fs.writeFileSync(path.join(dir, "rapport.html"), html);
  const md = [`# Recette ${meta.app} ${meta.version} (${meta.quand}, ${meta.formule}, ${meta.duree})`, "", `${bloq.length} à corriger · parcours ${pOk}/${P.length} · ${J.boutons.length} boutons · ${nEcr} écrans + ${nFeu} feuilles · couverture ${code.size ? Math.round(100 * touchees.length / code.size) : 0} %`, ""]
    .concat(corriges.length ? ["## Corrigé", ...corriges.map(g => `- ${NOMS[g.regle] || g.regle} : ${g.quoi} (${g.lieu})`), ""] : [])
    .concat(["## À corriger", ...bloq.map(g => `- ${nouveaux.has(g.cle) ? "[nouveau] " : ""}${NOMS[g.regle] || g.regle} : ${g.quoi} · ${g.lieu}${g.texte ? " « " + g.texte + " »" : ""}${g.ou ? " " + g.ou : ""}${g.via ? " · via " + g.via : ""} · ${g.ou_sit.join(", ")} · ${g.img || ""}`), ""])
    .concat(["## Parcours bloqués", ...P.filter(x => !x.ok).map(x => `- ${x.nom} (${x.sit}) : étape ${x.etape}, ${x.pourquoi}`), ""])
    .concat(["## À revoir (résumé)", ...Object.entries(revoir.reduce((o, g) => (o[g.regle] = (o[g.regle] || 0) + 1, o), {})).map(([k, n]) => `- ${NOMS[k] || k} : ${n}`), "", `## Jamais touchées (${jamais.length})`, jamais.join(" ")]);
  fs.writeFileSync(path.join(dir, "corrections.md"), md.join("\n") + "\n");
  fs.writeFileSync(path.join(dir, "resultats.json"), JSON.stringify({ meta, groupes: tous, parcours: P, boutons: J.boutons, lieux: J.lieux, jamais }, null, 1));
  return { bloquants: bloq.length, parcoursKo: P.length - pOk, corriges: corriges.length, nouveaux: nouveaux.size };
}
module.exports = { ecrire, grouper };
