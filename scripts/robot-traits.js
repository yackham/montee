// Double trait (Yann, 23/12/2026 : « pourquoi j'ai deux séparateurs ») : deux traits horizontaux, de deux éléments différents, à moins de 16 px l'un de
// l'autre sans rien entre les deux. Un trait = une bordure du haut ou du bas seule (une bordure sur les côtés dessine une case, pas un séparateur).
async function doublesTraits(page, racine = "#app") {
  return page.evaluate(sel => {
    const T = [], alpha = c => { const m = /rgba?\(([^)]+)\)|\/\s*([\d.]+)\s*\)/.exec(c); if (c === "transparent") return 0; const v = m && m[1] ? m[1].split(/[ ,/]+/) : null; return v ? (v[3] == null ? 1 : +v[3]) : m && m[2] ? +m[2] : 1; };
    const nom = e => "." + String(e.className && e.className.baseVal != null ? e.className.baseVal : e.className || e.tagName).split(" ").slice(0, 2).join(".");
    document.querySelectorAll(sel + " *").forEach(e => {
      if (e.ownerSVGElement) return; const s = getComputedStyle(e), r = e.getBoundingClientRect(); if (r.width < 120 || !r.height || s.visibility === "hidden" || +s.opacity < .1 || parseFloat(s.borderLeftWidth) || parseFloat(s.borderRightWidth)) return;
      [["Top", r.top], ["Bottom", r.bottom]].forEach(([c, y]) => { if (parseFloat(s["border" + c + "Width"]) && s["border" + c + "Style"] !== "none" && alpha(s["border" + c + "Color"]) > .03) T.push({ e, y, l: r.left, r: r.right }); });
    });
    T.sort((a, b) => a.y - b.y); const f = [];
    T.forEach((a, i) => { for (let j = i + 1; j < T.length && T[j].y - a.y < 16; j++) { const b = T[j]; if (b.e === a.e || Math.min(a.r, b.r) - Math.max(a.l, b.l) < 100) continue; f.push("double trait entre " + nom(a.e) + " et " + nom(b.e) + " (" + Math.round(b.y - a.y) + " px)"); } });
    return [...new Set(f)].slice(0, 4);
  }, racine);
}
module.exports = { doublesTraits };
