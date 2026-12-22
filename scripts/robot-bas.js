// Robot du bas d'écran (Yann, 18/12/2026, écran « Ton match » : « si je scroll tout ça le décolle le menu du bas ») :
// sur chaque écran du jeu d'essai, sans puis avec une conversation d'Ace en cours (barre « Continuer avec Ace »), on défile tout en bas et on vérifie :
//   1. un panneau fixé en bas (position fixed ou sticky, bottom: 0) reste collé au bas de l'écran, sans vide dessous ;
//   2. la barre « Continuer avec Ace » ne couvre jamais un bouton d'un panneau fixé en bas.
// Usage : npm run feuilles (avec le robot des feuilles) ou node scripts/robot-bas.js [<thème> <largeur>]. Échoue (code 1) sur la moindre faute.
const L = require("./contrastes/lib.js");
const th = process.argv[2] || "nuit", W = +(process.argv[3] || 390);
const st = require("./contrastes/st2.js")("toi"); st.aceSeen = 1; st.revDone = 1; st.seenNotes = require("./contrastes/lib.js").notesV(); st.prefs.theme = th;
const ROUTES = ["", "palmares", "courbes", "projection", "tournois", "trouver", "moi", "moi/fiche", "agenda-equipes", "coach", "saison", "faf", "seance", "materiel", "badges", "reglages", "notifs", "profil", "donnees", "simu", "dispos", "objectif", "recap", "victoires", "gagner", "niveau", "competiteur", "double", "direct", "match/mgl1", "tournoi/tt1", "tournoi/tpool", "equipe/301", "rencontre/301/30101", "semaine"];

const clic = (p, a, v) => p.evaluate(([a, v]) => { const el = document.createElement("button"); el.dataset.a = a; if (v) el.dataset.v = v; el.style.display = "none"; document.querySelector("#app").appendChild(el); el.click(); }, [a, v]);
async function mesurer(p) {
  return p.evaluate(() => {
    const H = innerHeight, f = [], vis = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.display !== "none" && c.visibility !== "hidden"; };
    const bas = [...document.querySelectorAll("#app *, body > *")].filter(e => { const c = getComputedStyle(e); return /^(fixed|sticky)$/.test(c.position) && c.bottom === "0px" && vis(e) && !e.closest(".sheet, .sheet-bg"); });
    bas.forEach(e => { const r = e.getBoundingClientRect(); if (H - r.bottom > 2) f.push("panneau décollé du bas : ." + String(e.className).split(" ")[0] + " (" + Math.round(H - r.bottom) + " px de vide dessous)"); });
    const ac = document.querySelector(".ace-cont");
    if (ac && vis(ac)) { const A = ac.getBoundingClientRect();
      bas.forEach(e => e.querySelectorAll("button, a, [data-a]").forEach(b => { const r = b.getBoundingClientRect();
        if (vis(b) && r.left < A.right && r.right > A.left && r.top < A.bottom && r.bottom > A.top) f.push("« Continuer avec Ace » couvre « " + (b.innerText || b.getAttribute("aria-label") || "").trim().slice(0, 30) + " »"); })); }
    return [...new Set(f)];
  });
}

(async () => {
  const { b, p } = await L.open({ state: st }); await p.setViewportSize({ width: W, height: W < 380 ? 568 : 844 });
  const bad = [];
  for (const ace of [false, true]) {
    for (const r of ROUTES) {
      p.errs.length = 0; await L.go(p, "#/" + r, 700);
      if (ace) { await clic(p, "aceQ", "Comment je progresse ?"); await p.waitForTimeout(300); await clic(p, "aceHide"); await p.waitForTimeout(300); await clic(p, "aceHide"); await p.waitForTimeout(400); } // deux affichages : la marge réservée à la barre arrive au 2e
      await p.evaluate(() => { scrollTo(0, 1e6); document.querySelectorAll(".screen").forEach(s => { s.scrollTop = 1e6; }); }); await p.waitForTimeout(300);
      const f = await mesurer(p);
      if (f.length) bad.push((r || "accueil") + (ace ? " (avec Ace)" : "") + " : " + f.join(" ; "));
    }
  }
  await b.close();
  console.log(bad.length ? bad.join("\n") : "OK : " + ROUTES.length + " écrans × sans/avec Ace, panneaux du bas collés et jamais couverts (" + th + ", " + W + " px).");
  process.exit(bad.length ? 1 : 0);
})();
