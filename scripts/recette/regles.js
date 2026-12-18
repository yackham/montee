// Socle commun Montée et Vitre : les règles du studio vérifiées par le robot de recette à chaque arrivée (écran ou feuille).
// Une seule source pour ces règles : la checklist iPhone du studio et les décisions de design de Yann (CLAUDE.md des deux apps).
// regles(page, cfg) renvoie une liste de constats { regle, gravite, quoi, ou } ; gravite = "bloquant" (casse le flux ou une règle actée)
// ou "a-revoir" (mesure à surveiller : zone à toucher, petit texte).
// cfg vient de l'adaptateur de l'app (scripts/recette/app.js) : sélecteurs de la feuille, du titre, de la croix, des boutons pleine largeur…
const SEUILS = { zone: 44, texte: 11, marge: 8, pleine: 0.9 };

async function regles(page, cfg) {
  const c = await page.evaluate(([cfg, S]) => {
    const out = [], W = innerWidth;
    const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && +s.opacity > 0.05; };
    const lib = e => { const c = String(e.className && e.className.baseVal != null ? e.className.baseVal : e.className || "").trim().split(/\s+/).slice(0, 2).join("."); return e.tagName.toLowerCase() + (c ? "." + c : ""); };
    const txt = e => (e.innerText || e.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 40);
    const add = (regle, gravite, quoi, e) => out.push({ regle, gravite, quoi, ou: e ? lib(e) : "", texte: e ? txt(e) : "", box: e ? (r => [r.x, r.y, r.width, r.height].map(Math.round))(e.getBoundingClientRect()) : null });
    const feuille = [...document.querySelectorAll(cfg.feuille)].filter(vis).pop() || null;
    const racine = feuille || document.querySelector(cfg.racine) || document.body;
    // 1. Écran d'erreur de l'app (la page n'a pas pu s'afficher)
    if (cfg.erreur && new RegExp(cfg.erreur).test(document.body.innerText)) add("ecran-erreur", "bloquant", "l'écran affiche le message d'erreur de l'app", null);
    // 2. Défilement de côté (checklist 8)
    if (document.documentElement.scrollWidth > W + 1) add("defilement-cote", "bloquant", "la page défile de côté (" + document.documentElement.scrollWidth + " px pour " + W + ")", null);
    const tous = [...racine.querySelectorAll("*")].filter(e => !e.closest("svg") && !e.closest(cfg.ignorer || "#__rien") && vis(e));
    // 3. Débordement : un élément sort de l'écran sans être dans une rangée qui défile
    const defile = e => { for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const o = getComputedStyle(x).overflowX; if (o === "auto" || o === "scroll" || o === "hidden" || o === "clip") return true; } return false; };
    tous.filter(e => { const r = e.getBoundingClientRect(); return (r.right > W + 1 || r.left < -1) && !defile(e); }).slice(0, 3).forEach(e => add("deborde", "bloquant", "sort de l'écran (" + Math.round(e.getBoundingClientRect().right - W) + " px)", e));
    // 4. Contours et liserés (« pas de contour, pas de liseré coloré ») : bordure visible sur une carte, une pastille, un bouton
    const alpha = col => { const m = col.match(/rgba?\(([^)]+)\)/); if (!m) return 0; const p = m[1].split(/[ ,/]+/).filter(Boolean); return p.length > 3 ? +p[3] : 1; };
    const exc = cfg.contourPermis ? e => e.matches(cfg.contourPermis) : () => false;
    tous.forEach(e => {
      if (/^(INPUT|SELECT|TEXTAREA|HR|TABLE|TD|TH|TR|IMG|CANVAS|VIDEO|IFRAME)$/.test(e.tagName) || exc(e)) return;
      const s = getComputedStyle(e), r = e.getBoundingClientRect(); if (r.width < 6 || r.height < 6) return;
      const b = ["Top", "Right", "Bottom", "Left"].map(k => parseFloat(s["border" + k + "Width"]) > 0.4 && s["border" + k + "Style"] !== "none" && alpha(s["border" + k + "Color"]) > 0.3);
      if (b.every(Boolean)) add("contour", "bloquant", "contour visible (" + s.borderTopWidth + " " + s.borderTopColor + ")", e);
      else if (b[3] && !b[1] && parseFloat(s.borderLeftWidth) >= 2) add("lisere", "bloquant", "liseré coloré à gauche (" + s.borderLeftColor + ")", e);
    });
    // 5. Feuille : croix en haut à droite sur la ligne du titre, titre à gauche, marges, pas de bandeau (règles des feuilles du studio)
    let bandeau = null;
    if (feuille) {
      const R = feuille.getBoundingClientRect(), h = feuille.querySelector(cfg.enteteFeuille);
      if (h && !(cfg.feuilleSansTitre && feuille.matches(cfg.feuilleSansTitre))) {
        const H = h.getBoundingClientRect(), x = h.querySelector(cfg.croix);
        if (!x) add("feuille-croix", "bloquant", "pas de croix pour fermer dans le titre", h);
        else { const X = x.getBoundingClientRect();
          if (R.right - X.right > 30) add("feuille-croix", "bloquant", "croix pas en haut à droite (" + Math.round(R.right - X.right) + " px du bord)", x);
          if (X.top < H.top - 2 || X.bottom > H.bottom + 2) add("feuille-croix", "bloquant", "croix hors de la ligne du titre", x); }
        const t = h.querySelector(cfg.titreFeuille);
        // une image ou un visage (Ace, Pala) posé devant le titre est permis
        const devant = t && [...h.querySelectorAll("img, svg, i, .ill, [class*='av'], [class*='face']")].some(x => vis(x) && x.getBoundingClientRect().right <= t.getBoundingClientRect().left + 2 && x.getBoundingClientRect().width > 16);
        if (t && !devant && t.getBoundingClientRect().left - R.left > 40) add("feuille-titre", "bloquant", "titre décalé (" + Math.round(t.getBoundingClientRect().left - R.left) + " px de la gauche)", t);
        bandeau = { y: Math.round(H.bottom), x: Math.round(R.left + 3) };
      }
      // une rangée qui défile de côté va jusqu'au bord (checklist 8) : permise
      [...feuille.querySelectorAll(cfg.blocsFeuille)].filter(vis).filter(e => !/auto|scroll/.test(getComputedStyle(e).overflowX)).forEach(e => { const r = e.getBoundingClientRect();
        if (r.left - R.left < S.marge || R.right - r.right < S.marge) add("feuille-marge", "bloquant", "bloc collé au bord (" + Math.round(r.left - R.left) + " / " + Math.round(R.right - r.right) + " px)", e); });
    }
    // 6. Bouton principal seul sur sa ligne : pleine largeur (retour « Convoquer sur WhatsApp », 18/12)
    if (cfg.pleineLargeur) [...racine.querySelectorAll(cfg.pleineLargeur)].filter(vis).forEach(e => {
      const p = e.parentElement, r = e.getBoundingClientRect(), ps = getComputedStyle(p), pr = p.getBoundingClientRect();
      const voisin = [...p.children].some(o => o !== e && vis(o) && (q => q.top < r.bottom - 4 && q.bottom > r.top + 4)(o.getBoundingClientRect()));
      const dispo = pr.width - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight);
      if (!voisin && r.width < dispo * S.pleine) add("bouton-largeur", "bloquant", "bouton principal pas en pleine largeur (" + Math.round(r.width) + " px sur " + Math.round(dispo) + ")", e);
    });
    // 7. À revoir : zones à toucher sous 44 px et textes sous 11 px (règles d'Apple reprises par le studio)
    const btns = [...racine.querySelectorAll(cfg.touchables)].filter(vis).filter(e => !e.closest("svg"));
    btns.filter(e => { const r = e.getBoundingClientRect(); return r.height < S.zone && r.width < S.zone; }).slice(0, 4).forEach(e => add("zone-petite", "a-revoir", "zone à toucher de " + Math.round(e.getBoundingClientRect().width) + "×" + Math.round(e.getBoundingClientRect().height) + " px", e));
    btns.filter(e => !txt(e)).slice(0, 3).forEach(e => add("bouton-sans-nom", "a-revoir", "bouton sans nom pour VoiceOver", e));
    tous.filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < S.texte).slice(0, 3).forEach(e => add("texte-petit", "a-revoir", "texte de " + getComputedStyle(e).fontSize, e));
    return { out, bandeau };
  }, [cfg, SEUILS]);
  // Bandeau sous le titre : même teinte 3 px au-dessus et 3 px au-dessous du bas du titre
  if (c.bandeau) {
    try {
      const buf = await page.screenshot({ clip: { x: c.bandeau.x, y: c.bandeau.y - 3, width: 1, height: 7 } });
      const px = await page.evaluate(async b64 => { const i = new Image(); i.src = "data:image/png;base64," + b64; await i.decode(); const k = document.createElement("canvas"); k.width = 1; k.height = 7; const g = k.getContext("2d"); g.drawImage(i, 0, 0); return [...g.getImageData(0, 0, 1, 7).data]; }, buf.toString("base64"));
      const d = Math.max(...[0, 1, 2].map(k => Math.abs(px[k] - px[24 + k])));
      if (d > 3) c.out.push({ regle: "feuille-bandeau", gravite: "bloquant", quoi: "bandeau sous le titre (écart de teinte " + d + ")", ou: "", texte: "", box: [c.bandeau.x, c.bandeau.y - 10, 300, 20] });
    } catch (e) {}
  }
  return c.out;
}
module.exports = { regles, SEUILS };
