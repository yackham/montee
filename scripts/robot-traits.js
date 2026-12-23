// Double trait (Yann, 23/12/2026 : « pourquoi j'ai deux séparateurs ») : deux traits horizontaux, de deux éléments différents, à moins de 16 px l'un de
// l'autre sans rien entre les deux. Un trait = une bordure du haut ou du bas seule (une bordure sur les côtés dessine une case, pas un séparateur).
// Trait en trop sous le dernier élément (même jour) : une bordure du bas alors que plus rien ne suit dans la carte ou la feuille.
// Code affiché (Yann, 23/12/2026 : le nom d'un joueur en « <span class=… ») : une balise ou un caractère échappé visible dans le texte.
// Cadre vide : une illustration dont Ace a été retiré (« Ace une seule fois par écran ») et où il ne reste rien.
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
    const vu = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 1 && s.visibility !== "hidden" && +s.opacity > .1 && !/^(absolute|fixed)$/.test(s.position); };
    const carte = e => { const s = getComputedStyle(e); return e.matches(".sheet, .card") || parseFloat(s.borderTopLeftRadius) >= 10 && alpha(s.backgroundColor) > .03; };
    T.filter(t => Math.abs(t.y - t.e.getBoundingClientRect().bottom) < .5 && !t.e.matches("input, textarea, select, .sh-head") && !carte(t.e)).forEach(({ e }) => {
      for (let q = e; q && q.parentElement; q = q.parentElement) {
        for (let n = q.nextSibling; n; n = n.nextSibling) if (n.nodeType === 3 ? n.textContent.trim() : n.nodeType === 1 && vu(n)) return;
        if (carte(q.parentElement)) { f.push("trait sous le dernier élément : " + nom(e) + " dans " + nom(q.parentElement)); return; } }
    });
    document.querySelectorAll(sel + " .cbl-b.ace-off").forEach(e => { const b = e.closest('[class*="-ill"], [class*="-ace"]'), r = b && (b.closest('[class*="-ill"]') || b).getBoundingClientRect(), c = b && (b.closest('[class*="-ill"]') || b); if (c && r.height > 60 && !c.innerText.trim() && !c.querySelector("svg, img, canvas")) f.push("cadre vide : " + nom(c)); });
    const code = /<\/?[a-z][a-z0-9]*(\s[^<>]*)?>|&(amp|lt|gt|quot|nbsp|#\d+);|\[object |\bundefined\b/i;
    document.querySelectorAll(sel + " *").forEach(e => { if (/^(SCRIPT|STYLE|TEXTAREA)$/.test(e.tagName)) return; for (const n of e.childNodes) if (n.nodeType === 3 && code.test(n.textContent)) f.push("code affiché : " + nom(e) + " « " + n.textContent.trim().slice(0, 50) + " »"); const a = e.getAttribute("aria-label"); if (a && code.test(a)) f.push("code dans l'étiquette vocale : " + nom(e) + " « " + a.slice(0, 50) + " »"); });
    return [...new Set(f)].slice(0, 6);
  }, racine);
}
module.exports = { doublesTraits };
