// Socle commun Montée et Vitre (E7, lot 2) : les règles de style du studio, écrites une seule fois.
// Chaque app passe sa feuille de style, son HTML/JS généré et ses exceptions ; les tests de l'app (sans-contour, zoom-ios,
// qualite, plancher-texte…) appellent ces fonctions. Rien ne change à l'écran : ce sont des garde-fous.
//   - champ (input, textarea, select) jamais sous 16 px : sinon l'iPhone zoome toute la page (audit du 27/11/2026) ;
//   - aucun contour sur un bouton, une tuile, une puce ou un choix : fond doux teinté à la place (Yann, 24/11 puis 26/11/2026) ;
//   - texte jamais sous 11 px (plancher d'Apple, audit du 16/12/2026) hors exceptions connues (graphiques, exposants, pastilles) ;
//   - zone à toucher d'au moins 44 px : mesurée à l'écran par scripts/robot-ecran.js (même seuil).
const PLANCHER_TEXTE = 11, CHAMP_MIN = 16;

const sansCommentaires = css => css.replace(/\/\*[\s\S]*?\*\//g, "");
const regles = css => [...sansCommentaires(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ sel: m[1].trim(), body: m[2] }));
const taille = body => { const m = body.match(/font-size:\s*([0-9.]+)px/) || body.match(/(?:^|;)\s*font:\s*[^;]*?([0-9.]+)px/); return m ? +m[1] : null; };
const selecteurs = sel => sel.split(",").map(s => s.trim().replace(/\s+/g, " "));

// Classes posées sur les champs dans le HTML généré.
function classesDeChamps(html) {
  const out = new Set();
  (html.match(/<(?:input|textarea|select)[^>]*?class=\\?["']([\w -]+)/g) || []).forEach(x => x.replace(/.*class=\\?["']/, "").split(/\s+/).forEach(c => c && out.add(c)));
  return out;
}

// Règles de style qui mettent un champ sous 16 px. ignorer : classes à ne pas compter (ex. Montée « .input »).
function champsSous16(css, html, { ignorer = [] } = {}) {
  const fc = classesDeChamps(html), bad = [];
  for (const r of regles(css)) {
    const v = taille(r.body); if (v == null || v >= CHAMP_MIN) continue;
    for (const s of selecteurs(r.sel)) {
      if (/checkbox|radio|range|::placeholder|label/.test(s)) continue;
      const last = s.split(/[\s>+~]+/).pop();
      if (/^(input|textarea|select)\b/.test(last) || (last.match(/\.[\w-]+/g) || []).some(c => fc.has(c.slice(1)) && !ignorer.includes(c))) bad.push(s + " → " + v + " px");
    }
  }
  return bad;
}

// Sélecteurs de bouton (ou assimilé) qui posent un trait ou un anneau.
//   bouton : RegExp des sélecteurs qui comptent comme boutons ; classesBouton : Set de classes en plus (posées sur des <button>) ;
//   trait : RegExp d'une bordure interdite ; anneau : RegExp d'un box-shadow en anneau ; separateur : RegExp retirée avant le test
//   (traits fins de séparation permis) ; permis(body) : vrai si la règle est une exception (ex. bordure transparente).
function contours(css, { bouton, classesBouton = new Set(), trait, anneau, separateur = null, permis = () => false }) {
  const estBouton = s => bouton.test(s) || (s.match(/\.[\w-]+/g) || []).some(c => classesBouton.has(c.slice(1)));
  const out = new Set();
  for (const r of regles(css)) {
    const body = " " + (separateur ? r.body.replace(separateur, "") : r.body);
    if (!(anneau.test(body) || (trait.test(body) && !permis(r.body)))) continue;
    selecteurs(r.sel).filter(estBouton).forEach(s => out.add(s));
  }
  return [...out];
}

// Règles de style qui écrivent un texte sous 11 px (sélecteur → taille).
function textesSous11(css) {
  const out = [];
  for (const r of regles(css)) { const v = taille(r.body); if (v != null && v < PLANCHER_TEXTE) selecteurs(r.sel).forEach(s => out.push(s + " → " + v + " px")); }
  return out;
}

module.exports = { PLANCHER_TEXTE, CHAMP_MIN, regles, taille, classesDeChamps, champsSous16, contours, textesSous11 };
