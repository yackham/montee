// Robot des feuilles (Yann, 18/12/2026 : « fais-moi ces robots ») : ouvre chaque feuille qu'on peut ouvrir depuis les écrans du jeu d'essai,
// plus la feuille « Je joue contre lui », et vérifie les règles des feuilles du studio :
//   1. la croix (fermer) est en haut à droite, sur la ligne du titre, jamais collée au titre au milieu ;
//   2. le titre part de la marge de gauche (pas centré dans un bloc) ;
//   3. rien ne touche les bords : chaque bloc de la feuille garde une marge d'au moins 8 px de chaque côté ;
//   4. pas de bandeau sous le titre : la couleur du fond juste au-dessus et juste au-dessous du bas du titre est la même ;
//   5. aucun bloc tassé : un bloc qui coupe son contenu (overflow caché) parce que la feuille l a écrasé au lieu de défiler (la feuille doit défiler, pas l'écraser).
//   6. une feuille à puces garde sa hauteur quand on passe d'une puce à l'autre (Yann, 22/12 : « ça fait ascenseur »).
//   8. ni double trait, ni trait sous le dernier élément, ni cadre vide (scripts/robot-traits.js, Yann, 23/12).
//   7. le sous-titre est collé au titre (9 px au plus).
// Usage : npm run feuilles [-- <thème> <largeur> <dossier de captures>]. Échoue (code 1) sur la moindre faute ou erreur JavaScript.
const { doublesTraits } = require("./robot-traits.js");
const L = require("./contrastes/lib.js"), fs = require("fs");
const th = process.argv[2] || "nuit", W = +(process.argv[3] || 390), OUT = process.argv[4];
const st = require("./contrastes/st2.js")("toi"); st.aceSeen = 1; st.revDone = 1; st.seenNotes = require("./contrastes/lib.js").notesV(); st.prefs.theme = th;
st.rackets[0].cc = { at: new Date().toISOString().slice(0, 10), a: { tamis: 1, poids: 2, mt: 0, jeu: 0, balle: 1, bras: 1, envie: 1 } }; // un check-up fait
const ROUTES = ["", "palmares", "courbes", "projection", "tournois", "trouver", "moi", "agenda-equipes", "coach", "saison", "faf", "seance", "materiel", "cordcheck/r1", "badges", "reglages", "notifs", "profil", "donnees", "simu", "dispos", "objectif", "recap", "victoires", "gagner", "niveau", "competiteur", "double", "match/mgl1", "tournoi/tt1", "tournoi/tpool", "equipe/301", "rencontre/301/30101", "rencontre/301/30100", "semaine"];
// Feuilles ouvertes par une action à elles (pas par data-a="sheet")
const SPECIALES = [{ nom: "plan de jeu (puces)", route: "joueur/demo1", k: "tp", v: "ps-b" }, { nom: "kpCompo", route: "rencontre/301/30102", k: "kpCompo", v: "301|30102" }, { nom: "jj:ask", route: "faf", a: "jjAsk" }, { nom: "jj:plan", route: "faf", a: "jjAsk", puis: "jjLater" }, { nom: "jj:formats", route: "faf", a: "jjAsk", puis: "jjLater", fmt: "jj" }];

async function mesurer(p) {
  return p.evaluate(() => {
    const s = document.querySelector(".sheet"); if (!s) return { absente: true };
    const R = s.getBoundingClientRect(), fautes = [];
    const h = s.querySelector(":scope > .sh-head");
    const x = h && h.querySelector('[data-a$="Close"], [data-a="sheetClose"], .iconbtn[aria-label="Fermer"]');
    if (h && !s.classList.contains("sh-lock")) {
      const H = h.getBoundingClientRect();
      if (!x) fautes.push("pas de croix dans le titre");
      else { const X = x.getBoundingClientRect();
        if (R.right - X.right > 30) fautes.push("croix pas en haut à droite (" + Math.round(R.right - X.right) + " px du bord)");
        if (X.top < H.top - 2 || X.bottom > H.bottom + 2) fautes.push("croix hors de la ligne du titre"); }
      const t = h.querySelector("b, .sh-tt");
      // 7. le sous-titre est collé au titre : 9 px au plus entre les deux textes (Yann, 23/12 : « je me répète »)
      const sub = h.nextElementSibling, rg = document.createRange(), box = e => { rg.selectNodeContents(e); return rg.getBoundingClientRect(); };
      if (t && sub && sub.matches(".small, .tq-sub, .tq-rs-who") && sub.offsetParent) { const g = Math.round(box(sub).top - box(t).bottom); if (g > 9) fautes.push("sous-titre décollé du titre (" + g + " px)"); }
      if (t && t.getBoundingClientRect().left - R.left > 40) fautes.push("titre décalé (" + Math.round(t.getBoundingClientRect().left - R.left) + " px de la gauche)");
    }
    const blocs = [...s.children].concat(...[...s.querySelectorAll(":scope > .sh-body")].map(b => [...b.children]))
      .filter(e => !e.matches(".sh-head, .sh-body, .sh-dock, .sh-grab, style, script") && e.offsetParent !== null);
    blocs.forEach(e => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return;
      // 5. aucun bloc tassé (18/12, « Match contre » : la liste des formats coupée et la feuille qui ne défile plus)
      const cs = getComputedStyle(e); if (/hidden|clip/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 2) fautes.push("bloc tassé, contenu coupé : ." + String(e.className).split(" ").slice(0, 2).join(".") + " (" + e.clientHeight + " px sur " + e.scrollHeight + ")");
      if (r.left - R.left < 8 || R.right - r.right < 8) fautes.push("bloc collé au bord : ." + String(e.className).split(" ").slice(0, 2).join(".") + " (" + Math.round(r.left - R.left) + " / " + Math.round(R.right - r.right) + " px)"); });
    return { fautes: [...new Set(fautes)].slice(0, 5), y: h ? Math.round(h.getBoundingClientRect().bottom) : null, x: Math.round(R.left + 3), titre: h ? (h.innerText || "").split("\n")[0].slice(0, 40) : "" };
  });
}
// Bandeau sous le titre : pixel à 3 px du bord gauche, 3 px au-dessus et 3 px au-dessous du bas du titre
async function bandeau(p, m) {
  if (m.y == null) return null;
  const buf = await p.screenshot({ clip: { x: m.x, y: m.y - 3, width: 1, height: 7 } });
  const px = await p.evaluate(async b64 => { const i = new Image(); i.src = "data:image/png;base64," + b64; await i.decode(); const c = document.createElement("canvas"); c.width = 1; c.height = 7; const g = c.getContext("2d"); g.drawImage(i, 0, 0); return [...g.getImageData(0, 0, 1, 7).data]; }, buf.toString("base64"));
  const d = Math.max(...[0, 1, 2].map(k => Math.abs(px[k] - px[24 + k])));
  return d > 3 ? "bandeau sous le titre (écart de teinte " + d + ")" : null;
}

async function ascenseur(p) {
  return p.evaluate(async () => {
    const puces = () => [...document.querySelectorAll(".sheet .sh-body > .td-chips > .td-chip")], haut = () => document.querySelector(".sheet").offsetHeight;
    const n = puces().length; if (n < 2) return null;
    const h = [haut()];
    for (let i = 0; i < n; i++) { const x = puces()[i]; if (!x) return "une puce disparaît en route"; x.click(); await new Promise(r => setTimeout(r, 120)); h.push(haut()); }
    return Math.max(...h) - Math.min(...h) > 2 ? "la hauteur saute d'une puce à l'autre (" + h.join(", ") + " px)" : null;
  });
}

(async () => {
  const { b, p } = await L.open({ state: st }); await p.setViewportSize({ width: W, height: W < 380 ? 568 : 844 });
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const vues = new Map();
  for (const r of ROUTES) {
    await L.go(p, "#/" + r, 700);
    const ks = await p.evaluate(() => [...document.querySelectorAll('[data-a="sheet"][data-k]')].map(e => [e.dataset.k, e.dataset.v || ""]));
    ks.forEach(([k, v]) => { if (!vues.has(k)) vues.set(k, { route: r, v }); });
  }
  const cas = [...vues].map(([k, o]) => ({ nom: k, route: o.route, k, v: o.v })).concat(SPECIALES);
  const bad = []; let n = 0;
  for (const c of cas) {
    p.errs.length = 0; await L.go(p, "#/" + c.route, 600);
    await p.evaluate(c => { const el = document.createElement("button"); if (c.k) { el.dataset.a = "sheet"; el.dataset.k = c.k; el.dataset.v = c.v; } else el.dataset.a = c.a;
      el.style.display = "none"; document.querySelector("#app").appendChild(el); el.click(); }, c);
    await p.waitForTimeout(500);
    if (c.puis) { await p.evaluate(a => { const x = document.querySelector('[data-a="' + a + '"]'); if (x) x.click(); }, c.puis); await p.waitForTimeout(500); }
    if (c.fmt) { await p.evaluate(v => { const x = document.querySelector('[data-a="fmtOpen"][data-v="' + v + '"]'); if (x) x.click(); }, c.fmt); await p.waitForTimeout(500); }
    const m = await mesurer(p); if (m.absente) continue; n++;
    const f = m.fautes.slice(); const asc = await ascenseur(p); if (asc) f.push(asc); const bd = await bandeau(p, m); if (bd) f.push(bd); f.push(...await doublesTraits(p, ".sheet"));
    const errs = p.errs.filter(e => !/sessionStorage' property/.test(e)); if (errs.length) f.push("erreur JS : " + errs[0].slice(0, 80));
    if (f.length) bad.push(c.nom + " « " + m.titre + " » : " + f.join(" ; "));
    if (OUT) await p.screenshot({ path: OUT + "/" + c.nom.replace(/\W+/g, "_") + ".png" });
  }
  await b.close();
  console.log(bad.length ? bad.join("\n") : "OK : " + n + " feuilles, croix, titre, marges et fond conformes (" + th + ", " + W + " px).");
  process.exit(bad.length ? 1 : 0);
})();
