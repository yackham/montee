// Sentinelle : le rapport lisible (Markdown), à partir d'un ou plusieurs passages. Aucune valeur de réponse n'y entre :
// seulement des états, des codes HTTP et des noms de champs.
const ETATS = {
  ok: ["✅", "répond comme prévu"], vivante: ["✅", "répond (connexion demandée)"], "a-regarder": ["🟡", "à regarder"],
  changee: ["🟠", "a changé"], disparue: ["❌", "disparue"], bloquee: ["⛔", "bloquée"], panne: ["❌", "en panne"], "non-testee": ["⚪", "pas testée"],
};
const GRAVE = { bloquee: 4, disparue: 3, panne: 3, changee: 2, "a-regarder": 1, ok: 0, vivante: 0, "non-testee": -1 };
const pire = l => l.reduce((a, r) => (GRAVE[r.etat] > GRAVE[a] ? r.etat : a), "non-testee");
const mot = e => ETATS[e][0] + " " + ETATS[e][1];
const appsTxt = a => (a || []).slice().sort().map(x => (x === "montee" ? "Montée" : "Vitre")).join(" + ");

function code(passages) {
  const tous = passages.flatMap(p => p.resultats);
  if (tous.some(r => r.etat === "bloquee")) return 2;
  if (tous.some(r => ["disparue", "panne", "changee"].includes(r.etat))) return 1;
  return 0;
}

function rapport(passages, opt = {}) {
  const tous = passages.flatMap(p => p.resultats.map(r => Object.assign({ source: p.source, mode: p.mode }, r)));
  const g = pire(tous.filter(r => r.source === "tenup"));
  const L = [];
  L.push("# Sentinelle des synchros Ten'Up" + (opt.titre ? " · " + opt.titre : ""));
  L.push("");
  L.push("Passage du " + new Date(passages[0].quand).toLocaleString("fr-FR", { timeZone: "Europe/Paris" }) + " · " +
    passages.map(p => p.source === "openfft" && !p.appels ? "OpenFFT pas encore ouverte" : (p.source === "tenup" ? "Ten'Up" : "OpenFFT") + " " + (p.mode === "public" ? "sans connexion" : "connecté") + " (" + p.appels + " appels)").join(", ") + ".");
  L.push("");
  const verdict = { ok: "Tout répond comme prévu.", vivante: "Tout répond comme prévu.", "non-testee": "Rien n'a pu être testé.",
    "a-regarder": "Tout répond ; quelques champs non utilisés ont disparu (sans effet sur les synchros).",
    changee: "Au moins une réponse a changé de forme : une synchro risque de casser.", disparue: "Au moins une adresse a disparu : une synchro est cassée.",
    panne: "Au moins une adresse est en panne (peut-être passager).", bloquee: "Ten'Up refuse au moins une adresse : le passage s'est arrêté net." }[g];
  L.push("**Verdict : " + ETATS[g][0] + " " + verdict + "**");
  L.push("");
  // 1. Par synchro (notion), Ten'Up et OpenFFT côte à côte : c'est la lecture « mode hybride »
  L.push("## Par synchro");
  L.push("");
  L.push("| Synchro | Apps | Ten'Up | OpenFFT | La synchro tient ? |");
  L.push("|---|---|---|---|---|");
  const notions = [...new Set(tous.map(r => r.notion))];
  notions.forEach(n => {
    const t = tous.filter(r => r.notion === n && r.source === "tenup"), o = tous.filter(r => r.notion === n && r.source === "openfft");
    const et = pire(t), eo = pire(o), apps = [...new Set(t.concat(o).flatMap(r => r.apps || []))];
    const okT = GRAVE[et] <= 1 && et !== "non-testee", okO = GRAVE[eo] <= 1 && eo !== "non-testee";
    const tient = okT || okO ? "oui" + (okT && okO ? " (deux sources)" : okO ? " (par OpenFFT)" : "") : GRAVE[et] >= 2 || GRAVE[eo] >= 2 ? "**non**" : "pas vérifiée ici";
    L.push("| " + n + " | " + appsTxt(apps) + " | " + mot(et) + " | " + (o.length ? mot(eo) : "—") + " | " + tient + " |");
  });
  L.push("");
  // 2. Le détail, adresse par adresse
  L.push("## Adresse par adresse");
  L.push("");
  L.push("| Adresse | Source | Accès | Méthode | Réponse | État | Note |");
  L.push("|---|---|---|---|---|---|---|");
  tous.forEach(r => L.push("| `" + r.id + "` | " + (r.source === "tenup" ? "Ten'Up" : "OpenFFT") + " | " + (r.acces === "public" ? "publique" : "connectée") + " | " + r.methode + " | " + (r.status || "—") + " | " + mot(r.etat) + " | " + (r.note || "") + " |"));
  L.push("");
  // 3. Les écarts de forme (noms de champs seulement)
  const ec = tous.filter(r => r.ecart && (r.ecart.manquantsLus.length || r.ecart.manquants.length || r.ecart.nouveaux.length));
  L.push("## Changements de forme");
  L.push("");
  if (!ec.length) L.push("Aucun : les réponses ont la même forme que la référence (`formes.json`).");
  ec.forEach(r => {
    L.push("- `" + r.id + "`" + (r.ecart.manquantsLus.length ? " · **champs lus par l'app absents** : " + r.ecart.manquantsLus.map(k => "`" + k + "`").join(", ") : "") +
      (r.ecart.manquants.length ? " · disparus (non lus) : " + r.ecart.manquants.slice(0, 12).map(k => "`" + k + "`").join(", ") + (r.ecart.manquants.length > 12 ? "…" : "") : "") +
      (r.ecart.nouveaux.length ? " · nouveaux : " + r.ecart.nouveaux.slice(0, 12).map(k => "`" + k + "`").join(", ") + (r.ecart.nouveaux.length > 12 ? "…" : "") : ""));
  });
  L.push("");
  if (opt.inventaire) {
    L.push("## Inventaire du code");
    L.push("");
    opt.inventaire.forEach(i => L.push("- " + i.app + " : " + (i.absentes.length ? "**adresses utilisées par le code mais non surveillées** : " + i.absentes.map(a => "`" + a + "`").join(", ") : "toutes les adresses du code sont surveillées") + "."));
    L.push("");
  }
  L.push("_Lecture seule : aucune écriture n'est jamais envoyée ; un appel toutes les " + Math.round((opt.pause || 3000) / 1000) + " s au plus ; arrêt au premier refus. Aucune valeur des réponses n'est gardée, seulement les noms des champs._");
  return L.join("\n") + "\n";
}

module.exports = { rapport, code, ETATS };
