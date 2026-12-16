// Socle commun Montée et Vitre : la mesure d'un écran par les robots (audit du 16/12/2026), écrite une seule fois.
// mesurer(page, { racine }) relève dans la page ouverte par Playwright :
//   hauteur (en hauteurs d'écran), défilement de côté, éléments qui débordent, zones à toucher sous 44 px,
//   textes sous 11 px, boutons sans nom (VoiceOver). Les éléments de graphique (SVG) sont ignorés.
// Les seuils viennent des règles du studio : zone à toucher 44 px (Apple), plancher de texte 11 px.
const SEUILS = { zone: 44, texte: 11 };

async function mesurer(page, opts = {}) {
  return page.evaluate(([racine, S]) => {
    const root = document.querySelector(racine) || document.body;
    const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && +s.opacity > 0.1; };
    const nom = e => (e.innerText || e.textContent || "").trim() || e.getAttribute("aria-label") || e.title || "";
    const lib = e => String(e.className && e.className.baseVal != null ? e.className.baseVal : e.className || e.tagName).slice(0, 30);
    const btns = [...root.querySelectorAll("button, a, [data-a], [data-act], [role=button]")].filter(vis).filter(e => !e.closest("svg"));
    const petites = btns.filter(e => { const r = e.getBoundingClientRect(); return r.width < S.zone || r.height < S.zone; })
      .map(e => { const r = e.getBoundingClientRect(); return lib(e) + " " + Math.round(r.width) + "×" + Math.round(r.height); });
    const textes = {}; const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
    while ((n = tw.nextNode())) { const t = n.textContent.trim(), e = n.parentElement; if (!t || !e || e.closest("svg") || !vis(e)) continue;
      const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < S.texte) textes[fs + " px " + lib(e)] = t.slice(0, 25); }
    const deborde = [...root.querySelectorAll("*")].filter(e => { if (e.ownerSVGElement || !vis(e)) return false; const r = e.getBoundingClientRect(); if (r.right <= innerWidth + 1 && r.left >= -1) return false;
      for (let q = e.parentElement; q && q !== document.body; q = q.parentElement) if (/(auto|scroll|hidden)/.test(getComputedStyle(q).overflowX)) return false; return true; }).slice(0, 4).map(lib);
    return { hauteur: +(document.documentElement.scrollHeight / innerHeight).toFixed(1), deCote: document.documentElement.scrollWidth > innerWidth + 1, deborde,
      boutons: btns.length, petitesZones: petites, petitsTextes: Object.entries(textes).map(([k, v]) => k + " « " + v + " »"), sansNom: btns.filter(e => !nom(e)).map(lib) };
  }, [opts.racine || "#app", Object.assign({}, SEUILS, opts.seuils)]);
}

// Une ligne courte par écran, pour la sortie des robots.
const ligne = (nomEcran, m) => [nomEcran, m.hauteur + " h", m.boutons + " boutons", "zones<44 : " + m.petitesZones.length, "textes<11 : " + m.petitsTextes.length, "sans nom : " + m.sansNom.length, m.deCote ? "DÉFILE DE CÔTÉ" : "", m.deborde.join(", ")].filter(Boolean).join(" · ");

module.exports = { mesurer, ligne, SEUILS };
