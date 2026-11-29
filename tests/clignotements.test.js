// Garde-fou « plus de clignotements en naviguant » (Yann, 28/11/2026 : « franchement tous les écrans blink »).
// Un écran déjà affiché ne doit jamais repasser par l'opacité 0, et ce qui reste à l'écran d'une page à l'autre
// (barre d'onglets, barre « Continuer avec Ace », pilule du match en cours) ne rejoue pas son arrivée.
// 1) Lecture du code (toujours) ; 2) vrai navigateur à taille iPhone (seulement si Playwright est installé, sinon ignoré).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const WEB = path.join(__dirname, "../web");
const APP = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
const CSS = fs.readFileSync(path.join(WEB, "styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

test("fin de glissade : l'écran garde « mx-vt » avant que data-vt soit retiré", () => {
  const end = /end = function \(\) \{([^}]*)\}/.exec(APP);
  assert.ok(end, "fin de la transition introuvable");
  assert.ok(/vtStill\(\);\s*delete de\.dataset\.vt/.test(end[1]), "vtStill() doit précéder delete de.dataset.vt : sinon l'écran rejoue son apparition après la glissade");
  assert.ok(/\.screen\.mx-vt\s*\{[^}]*animation:\s*none/.test(CSS), "règle .screen.mx-vt { animation: none } manquante");
});

test("les barres qui restent d'une page à l'autre n'ont pas d'animation d'arrivée permanente", () => {
  ["tabbar", "ace-cont", "mm-pill"].forEach(cls => {
    const re = new RegExp("(^|[}\\s])\\." + cls + "\\s*\\{([^}]*)\\}", "g"); let m;
    while ((m = re.exec(CSS))) assert.ok(!/(^|;|\s)animation\s*:(?!\s*none)/.test(m[2]), "." + cls + " : animation dans la règle de base (elle rejouerait à chaque page). Mettre l'animation sur une classe posée à la seule apparition.");
  });
});

test("retoucher l'onglet déjà ouvert ne rejoue rien", () => {
  assert.ok(/function mxTabIn\(btn\) \{\s*if \([^\n]*UI\.tapOn === btn/.test(APP), "mxTabIn doit ignorer l'onglet déjà ouvert (UI.tapOn)");
});

let pw = null; try { pw = require("playwright"); } catch (e) {}
test("navigateur iPhone : pas de retour à l'opacité 0 après une glissade, barre d'Ace stable", { skip: !pw && "Playwright absent" }, async () => {
  const L = require("../scripts/contrastes/lib.js");
  const st = require("../scripts/contrastes/st2.js")("toi"); st.aceSeen = 1; st.arrSeen = 1; delete st.seenNotes; st.prefs.theme = "nuit";
  const { b, p } = await L.open({ plus: true, state: st });
  try {
    await L.go(p, "", 2000);
    for (const r of ["saison", "tournoi/tt1", "projection"]) {
      const low = await p.evaluate(h => new Promise(res => {
        const t0 = performance.now(); let min = 1; location.hash = "#/" + h;
        const f = () => { const s = document.querySelector("#app > .screen"); if (s && performance.now() - t0 > 380) min = Math.min(min, +getComputedStyle(s).opacity); if (performance.now() - t0 < 750) requestAnimationFrame(f); else res(min); };
        requestAnimationFrame(f);
      }), r);
      assert.ok(low > 0.9, r + " : l'écran repasse à l'opacité " + low + " après la glissade (clignotement)");
      await p.evaluate(() => history.back()); await p.waitForTimeout(700);
    }
    // Barre « Continuer avec Ace » : une question puis on change de page, elle ne remonte pas
    await p.evaluate(() => { const a = document.querySelector(".screen [data-a='ace']"); a && a.click(); }); await p.waitForTimeout(900);
    await p.evaluate(() => { const q = document.querySelector(".ace [data-a='aceQ']"); q && q.click(); }); await p.waitForTimeout(900);
    await p.evaluate(() => { location.hash = "#/palmares"; }); await p.waitForTimeout(900);
    const has = await p.evaluate(() => !!document.querySelector(".ace-cont"));
    if (has) {
      const n = await p.evaluate(() => new Promise(res => { let n = 0; document.addEventListener("animationstart", e => { if (e.target.closest && e.target.closest(".ace-cont")) n++; }, true); location.hash = "#/saison"; setTimeout(() => res(n), 900); }));
      assert.strictEqual(n, 0, "la barre d'Ace rejoue son arrivée en changeant de page");
    }
    assert.deepStrictEqual(p.errs.filter(e => !/sessionStorage|MutationObserver/.test(e)), []);
  } finally { await b.close(); }
});

// 4.42.6 (Yann : « tuile pas cliquable tant que les animations de cette page se jouent », « aussi le cas pour toutes les autres tuiles »)
// iOS retient le clic tant que la page s'anime : tout ce qui se touche part au lever du doigt (un seul gestionnaire, pas de liste d'éléments).
test("toucher pendant les animations : tout ce qui se touche part au lever du doigt", () => {
  assert.ok(/var TAP_SEL = "\[data-a\], a\[href\], button"/.test(APP), "TAP_SEL doit couvrir data-a, liens et boutons (pas seulement les onglets)");
  assert.ok(/dispatchEvent\(new MouseEvent\("click", \{[^}]*clientX: x0/.test(APP), "le clic au lever du doigt garde la position du doigt");
  assert.ok(!APP.includes('.seg button[data-a$="Tab"]') && !/touchstart[^\n]*closest\("\.tabbar a\.tab"\)/.test(APP), "pas de gestionnaire réservé à une sorte d'élément : le commun couvre tout");
});
