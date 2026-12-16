// 4.172 (audit 16/12, C8) : styles.css allégé à la copie (commentaires et blancs retirés seulement : aucune règle,
// aucun sélecteur ni valeur changés ; texte entre guillemets intact). Sans dépendance. Vérifié par tests/audit-fable-4172.
function minCss(css) {
  let out = "", i = 0, n = css.length, sp = false;
  while (i < n) {
    const c = css[i];
    if (c === "/" && css[i + 1] === "*") { const j = css.indexOf("*/", i + 2); i = j < 0 ? n : j + 2; sp = true; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1; while (j < n && css[j] !== c) { if (css[j] === "\\") j++; j++; }
      if (sp && out && !/[{};]$/.test(out)) out += " "; sp = false;
      out += css.slice(i, j + 1); i = j + 1; continue;
    }
    if (/\s/.test(c)) { sp = true; i++; continue; }
    if (sp && out && !/[{};]$/.test(out) && !/[{};]/.test(c)) out += " ";
    sp = false; out += c; i++;
  }
  return out;
}
module.exports = { minCss };
