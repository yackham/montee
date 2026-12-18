// Socle commun Montée et Vitre : le moteur du robot de recette (Yann, 18/12/2026 : « qu'on arrive à dérouler un flux de A à Z
// sans problème, qu'on ne soit pas bloqué, peu importe la situation »).
// Trois étages, une seule mécanique pour les deux apps ; ce qui est propre à chaque app est dans scripts/recette/app.js
// (ouverture de la page, situations de données, écrans, sélecteurs) et scripts/recette/parcours.js (les flux écrits).
//   1. explorer() : sur chaque écran, touche chaque bouton (niveau 1), puis chaque bouton de la feuille qui s'ouvre (niveau 2),
//      et note où il mène (écran, feuille, lien externe, fonction du téléphone, message, changement sur place… ou rien).
//   2. jouer() : déroule chaque parcours écrit, étape par étape, avec ce qui doit apparaître ; s'arrête et le dit s'il est bloqué.
//   3. à chaque arrivée sur un écran ou une feuille, les règles du studio (scripts/recette/regles.js) sont vérifiées.
// La carte de référence (scripts/recette/carte.json) garde la destination de chaque bouton : un bouton qui ne mène plus
// au même endroit est signalé. Tout ce qui est trouvé va dans un rapport (scripts/recette/rapport.js).
const fs = require("fs"), path = require("path");
const { regles } = require("./regles.js");

// ——— Dans la page ———
// Liste des éléments qu'on peut toucher, avec une clé stable (action, valeur, cible, lien, texte) et leur rang parmi les clés égales
function inventaire([A, cfg]) {
  const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none" && !e.closest("[hidden]") && +s.opacity > 0.05; };
  const feuille = [...document.querySelectorAll(cfg.feuille)].filter(vis).pop();
  const els = [...document.querySelectorAll("[" + A + "],a[href],button,[role=button],summary")].filter(e => e.tagName !== "INPUT" && vis(e) && !e.disabled);
  const vu = {}, out = [];
  for (const e of els) {
    if (feuille && !feuille.contains(e) && !(cfg.pardessus && e.closest(cfg.pardessus))) continue; // feuille ouverte : seul ce qui est dedans se touche
    const k = [e.getAttribute(A) || "", e.dataset.v || "", e.dataset.k || "", e.getAttribute("href") || "", (e.innerText || e.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 40)].join("|");
    vu[k] = vu[k] || 0;
    out.push({ k, n: vu[k]++, a: e.getAttribute(A) || "", href: e.getAttribute("href") || "", txt: (e.innerText || e.getAttribute("aria-label") || e.title || "").replace(/\s+/g, " ").trim().slice(0, 50),
      zone: feuille && feuille.contains(e) ? "feuille" : cfg.barre && e.closest(cfg.barre) ? "barre" : "ecran",
      choisi: e.classList.contains("on") || e.getAttribute("aria-pressed") === "true" || e.getAttribute("aria-selected") === "true" || e.getAttribute("aria-current") === "page" });
  }
  return out;
}
// État visible : où on est, quelle feuille est ouverte, empreinte du contenu, appels au téléphone, liens ouverts, message
function releve(cfg) {
  const h = s => { let x = 0; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return x; };
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== "hidden"; };
  const f = [...document.querySelectorAll(cfg.feuille)].filter(vis).pop();
  const te = f && f.querySelector(cfg.titreFeuilleComplet || cfg.titreFeuille), tf = f ? (te ? (te.innerText || "").split("\n")[0].trim().slice(0, 50) : f.getAttribute("aria-label") || "") : null;
  const t = document.querySelector(cfg.toast);
  return { ecran: (new Function("return " + cfg.ici))(), feuille: f ? tf || "(sans titre)" : null, page: h(document.body.innerHTML.replace(/\s(style|aria-(label|hidden|live|describedby))="[^"]*"/g, "") + [...document.querySelectorAll("input, textarea, select")].map(e => e.value + e.checked).join("|")), // un choix marqué (aria-pressed, valeur d'un champ) compte comme un effet
    natif: (window.__natif || []).slice(), ext: (window.__ext || []).slice(-1)[0] || "", nExt: (window.__ext || []).length,
    toast: t && vis(t) ? (t.innerText || "").replace(/\s+/g, " ").trim().slice(0, 40) : "", erreur: cfg.erreur ? new RegExp(cfg.erreur).test(document.body.innerText) : false };
}
const inventaireSrc = inventaire.toString();

// ——— Côté robot ———
const norm = s => String(s || "").replace(/\/[a-z0-9_-]*\d[a-z0-9_-]{6,}/gi, "/:id").replace(/\d/g, "#");
function effet(s0, s1, ok, dlg, pop, fond) {
  const nat = (s1.natif || []).slice((s0.natif || []).length).filter(x => !(fond && fond.has(x)) && !(IGN && IGN.test(x)));
  if (!ok) return "introuvable";
  if (s1.nExt > s0.nExt || pop) return "externe:" + (s1.ext || pop || "").replace(/^(https?:\/\/[^/]+).*/, "$1").slice(0, 60);
  if (s1.ecran !== s0.ecran) return "ecran:" + norm(s1.ecran);
  if (s1.feuille && s1.feuille !== s0.feuille) return "feuille:" + norm(s1.feuille);
  if (nat.length) return "natif:" + nat[nat.length - 1];
  if (s0.feuille && !s1.feuille) return "ferme";
  if (dlg) return "dialogue";
  if (s1.toast && s1.toast !== s0.toast) return "message:" + norm(s1.toast).slice(0, 28);
  if (s1.page !== s0.page) return "change";
  return "rien";
}
let IGN = null; // appels de fond propres à l'app (app.natifIgnore)
const FORT = /^(ecran|feuille|externe|natif|ferme)/; // destinations comparées à la carte (les autres bougent avec les données)

class Session {
  constructor(app, sit, opts) { IGN = app.natifIgnore || null; this.app = app; this.sit = sit; this.o = opts; this.cfg = app.cfg; this.A = app.action; }
  async ouvrir() {
    const r = await this.app.ouvrir(this.sit, this.o.theme, this.o.largeur);
    Object.assign(this, r); const p = this.p; this.errs = []; this.dlg = null; this.pop = null;
    p.on("pageerror", e => { if (!(this.app.bruit || []).some(x => x.test(e.message))) this.errs.push(e.message.slice(0, 160)); });
    p.on("dialog", d => { this.dlg = d.message().slice(0, 80); d.dismiss().catch(() => {}); });
    this.ctx.on("page", pg => { this.pop = pg.url(); pg.close().catch(() => {}); });
    p.on("request", r => { if (/^(mailto|tel|sms):/.test(r.url())) this.pop = r.url().split("?")[0]; }); // location.href = "mailto:…" (le mail d'avis) : une sortie, pas un bouton mort
    return this;
  }
  // Les appels au téléphone faits sans toucher (au chargement : widgets, synchro) ne comptent pas comme l'effet d'un bouton
  async frais(ecran) { await this.app.aller(this.p, ecran, true); this.errs.length = 0; this.dlg = null; this.pop = null;
    this.fond = this.fond || new Set(); (await this.p.evaluate(() => window.__natif || []).catch(() => [])).forEach(x => this.fond.add(x)); }
  async releve() { try { return await this.p.evaluate(releve, this.cfg); } catch (e) { return { ecran: "?", page: 0 }; } }
  async liste() { return this.p.evaluate(inventaire, [this.A, this.cfg]); }
  async touche(it) {
    return this.p.evaluate(([src, A, cfg, it]) => {
      const L = (new Function("return " + src))()([A, cfg]); let i = L.findIndex(x => x.k === it.k && x.n === it.n); if (i < 0) i = L.findIndex(x => x.k === it.k); if (i < 0) return false;
      // retrouve l'élément au même rang
      const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none" && !e.closest("[hidden]") && +s.opacity > 0.05; };
      const feuille = [...document.querySelectorAll(cfg.feuille)].filter(vis).pop();
      const els = [...document.querySelectorAll("[" + A + "],a[href],button,[role=button],summary")].filter(e => e.tagName !== "INPUT" && vis(e) && !e.disabled && (!feuille || feuille.contains(e) || (cfg.pardessus && e.closest(cfg.pardessus))));
      const e = els[i]; if (!e) return false;
      window.open = u => { (window.__ext = window.__ext || []).push(String(u)); return null; };
      const h = e.getAttribute("href") || ""; if (/^(https?:|mailto:|tel:|sms:)/.test(h)) { (window.__ext = window.__ext || []).push(h); return true; }
      e.scrollIntoView({ block: "center" });
      // un vrai toucher : appui puis lever, puis clic, comme sur le téléphone
      const r = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 };
      try { e.dispatchEvent(new PointerEvent("pointerdown", o)); e.dispatchEvent(new PointerEvent("pointerup", o)); e.click(); } catch (x) { return false; }
      return true;
    }, [inventaireSrc, this.A, this.cfg, it]);
  }
  async attendre(ms) { await this.p.waitForTimeout(ms || this.o.pause || 450); }
}

// Mémoire des arrivées : chaque lieu (écran ou feuille) n'est contrôlé et photographié qu'une fois par situation et thème
class Journal {
  constructor(dir, app, opts) { this.dir = dir; this.app = app; this.o = opts; this.lieux = {}; this.constats = []; this.boutons = []; this.parcours = []; this.actions = new Set(); fs.mkdirSync(path.join(dir, "img"), { recursive: true }); }
  id(s) { let x = 0; for (let i = 0; i < s.length; i++) x = (x * 33 + s.charCodeAt(i)) >>> 0; return x.toString(36); }
  async arrivee(S, s, via) {
    const lieu = s.feuille ? "feuille:" + norm(s.feuille) : "ecran:" + norm(s.ecran), cle = S.sit + "/" + S.o.theme + "/" + S.o.largeur + "/" + lieu;
    if (this.lieux[cle]) return this.lieux[cle];
    const img = "img/" + this.id(cle) + ".jpg"; this.lieux[cle] = { lieu, sit: S.sit, theme: S.o.theme, largeur: S.o.largeur, img, via };
    const c = await regles(S.p, this.app.cfg).catch(e => [{ regle: "robot", gravite: "a-revoir", quoi: "règles non vérifiées : " + e.message.slice(0, 80) }]);
    // capture : les éléments en cause entourés
    await S.p.evaluate(bx => { bx.forEach(b => { if (!b) return; const d = document.createElement("div"); d.className = "__rr"; d.style.cssText = "position:fixed;z-index:2147483647;pointer-events:none;border:2px solid #ff2d55;border-radius:6px;left:" + (b[0] - 3) + "px;top:" + (b[1] - 3) + "px;width:" + (b[2] + 2) + "px;height:" + (b[3] + 2) + "px"; document.body.appendChild(d); }); }, c.filter(x => x.gravite === "bloquant").map(x => x.box)).catch(() => {});
    await S.p.screenshot({ path: path.join(this.dir, img), type: "jpeg", quality: 62 }).catch(() => {});
    await S.p.evaluate(() => document.querySelectorAll(".__rr").forEach(d => d.remove())).catch(() => {});
    c.forEach(x => this.constats.push(Object.assign({ id: this.id([x.regle, S.sit, S.o.theme, S.o.largeur, lieu, x.ou, x.texte].join("|")), sit: S.sit, theme: S.o.theme, largeur: S.o.largeur, lieu, img, via }, x)));
    return this.lieux[cle];
  }
  probleme(S, regle, quoi, lieu, img, via, extra) {
    this.constats.push(Object.assign({ id: this.id([regle, S.sit, S.o.theme, S.o.largeur, lieu, quoi.replace(/\d/g, "")].join("|")), regle, gravite: "bloquant", quoi, sit: S.sit, theme: S.o.theme, largeur: S.o.largeur, lieu, img, via }, extra || {}));
  }
}

// ——— Étage 1 : tous les boutons de tous les écrans ———
async function explorer(app, sit, opts, J, carte, log) {
  const S = await new Session(app, sit, opts).ouvrir(), faitBarre = new Set(), faitFeuille = new Set(), faitDev = new Set();
  const ecrans = (opts.liste || (app.ecransDe ? app.ecransDe(sit) : app.ecrans)).filter(e => !opts.ecrans || opts.ecrans.some(f => (e || "accueil").includes(f)));
  const n0 = Date.now(); let n = 0;
  const essai = async (ecran, chemin, it, niveau) => {
    await S.frais(ecran);
    for (const c of chemin) { await S.touche(c); await S.attendre(); }
    const s0 = await S.releve(); const ok = await S.touche(it); await S.attendre(); const s1 = await S.releve();
    const e = effet(s0, s1, ok, S.dlg, S.pop, S.fond); n++;
    if (it.a) J.actions.add(it.a);
    const ref = [sit, ecran, ...chemin.map(c => c.k + "#" + c.n), it.zone, it.k + "#" + it.n].join(" › ");
    const rec = { sit, ecran, chemin: chemin.map(c => c.txt || c.a), txt: it.txt, a: it.a, zone: it.zone, effet: e, niveau, it: niveau === 1 ? { k: it.k, n: it.n, txt: it.txt } : undefined };
    J.boutons.push(rec);
    const lieuDepart = s0.feuille ? "feuille:" + norm(s0.feuille) : "ecran:" + norm(s0.ecran);
    const via = (chemin.map(c => "« " + (c.txt || c.a) + " »").concat("« " + (it.txt || it.a) + " »")).join(" puis ") + " depuis " + (ecran ? "#/" + ecran : "l'accueil");
    if (S.errs.length) J.probleme(S, "erreur-js", "erreur JavaScript : " + S.errs[0], lieuDepart, null, via);
    if (s1.erreur && !s0.erreur) J.probleme(S, "ecran-erreur", "le bouton mène à l'écran d'erreur", lieuDepart, null, via);
    if (e === "rien" && !it.choisi) J.probleme(S, "bouton-mort", "le bouton ne fait rien", lieuDepart, null, via, { texte: it.txt });
    if (e === "introuvable") J.probleme(S, "robot", "bouton plus retrouvé au 2e passage (liste qui bouge)", lieuDepart, null, via, { gravite: "a-revoir", texte: it.txt });
    if (carte.lire && FORT.test(e)) { const avant = carte.lire[ref]; if (avant && FORT.test(avant) && avant !== e) J.probleme(S, "destination", "mène à « " + e + " » au lieu de « " + avant + " »", lieuDepart, null, via, { texte: it.txt }); }
    if (FORT.test(e)) carte.ecrire[ref] = e;
    let arr = null; if (/^(ecran|feuille)/.test(e)) { arr = await J.arrivee(S, s1, via); rec.img = arr.img; }
    // capture du problème sur l'écran de départ (refait au besoin)
    const dern = J.constats[J.constats.length - 1];
    if (dern && dern.via === via && !dern.img) { await S.frais(ecran); for (const c of chemin) { await S.touche(c); await S.attendre(); }
      dern.img = "img/" + J.id(dern.id + "p") + ".jpg"; await S.p.screenshot({ path: path.join(J.dir, dern.img), type: "jpeg", quality: 62 }).catch(() => {}); }
    // « dévoile » (lot 2) : un toucher qui change la page sur place (onglet, mode, case) et fait apparaître des actions encore jamais
    // touchées : on les essaie une fois chacune, chemin compris, jusqu'à 5 touchers de profondeur
    if (e === "change" && !opts.niveau1 && niveau < 5) {
      const neuves = (await S.liste()).filter(x => x.a && x.zone !== "barre" && !J.actions.has(x.a) && !faitDev.has(x.a) && !(app.passer && app.passer(x)));
      for (const x of neuves.slice(0, opts.max2 || 30)) { if (faitDev.has(x.a) || J.actions.has(x.a)) continue; faitDev.add(x.a); await essai(ecran, chemin.concat([it]), x, niveau + 1); }
    }
    return { e, s1 };
  };
  for (const ecran of ecrans) {
    await S.frais(ecran); const s = await S.releve(); await J.arrivee(S, s, "ouverture de #/" + ecran);
    if (S.errs.length) J.probleme(S, "erreur-js", "erreur JavaScript à l'ouverture : " + S.errs[0], "ecran:" + norm(s.ecran), null, "#/" + ecran);
    const items = await S.liste();
    for (const it of items) {
      if (it.zone === "barre") { if (it.choisi || faitBarre.has(it.k)) continue; faitBarre.add(it.k); }
      if (app.passer && app.passer(it)) continue;
      const { e } = await essai(ecran, [], it, 1);
      if (e.startsWith("feuille:") && !opts.niveau1 && !faitFeuille.has(e)) {
        faitFeuille.add(e);
        await S.frais(ecran); await S.touche(it); await S.attendre();
        const sub = (await S.liste()).filter(x => x.zone === "feuille").slice(0, opts.max2 || 30);
        for (const j of sub) { if (app.passer && app.passer(j)) continue; const r2 = await essai(ecran, [it], j, 2);
          // niveau 3 : une feuille ouverte depuis une feuille (une seule fois par feuille)
          if (r2.e.startsWith("feuille:") && !faitFeuille.has(r2.e)) { faitFeuille.add(r2.e);
            await S.frais(ecran); await S.touche(it); await S.attendre(); await S.touche(j); await S.attendre();
            const sub3 = (await S.liste()).filter(x => x.zone === "feuille").slice(0, opts.max2 || 30);
            for (const q of sub3) { if (app.passer && app.passer(q)) continue; await essai(ecran, [it, j], q, 3); } } }
      }
    }
    log && log(sit + " " + (ecran || "accueil") + " : " + items.length + " boutons (" + n + " touchers, " + Math.round((Date.now() - n0) / 1000) + " s)");
  }
  await S.b.close();
  return n;
}

// Visite sans toucher : chaque écran, puis chaque feuille par le bouton qui l'ouvre (pour les autres thèmes et largeurs)
async function visiter(app, sit, opts, J, chemins, log) {
  const S = await new Session(app, sit, opts).ouvrir();
  for (const ecran of opts.liste || app.ecrans) { await S.frais(ecran); const s = await S.releve(); await J.arrivee(S, s, "ouverture de #/" + ecran);
    if (S.errs.length) J.probleme(S, "erreur-js", "erreur JavaScript à l'ouverture : " + S.errs[0], "ecran:" + norm(s.ecran), null, "#/" + ecran); }
  for (const c of chemins) { await S.frais(c.ecran); await S.touche(c.it); await S.attendre(); const s = await S.releve(); if (s.feuille) await J.arrivee(S, s, "« " + c.it.txt + " » depuis #/" + c.ecran); }
  log && log(sit + " " + opts.theme + " " + opts.largeur + " px : " + (opts.liste || app.ecrans).length + " écrans, " + chemins.length + " feuilles");
  await S.b.close();
}

// « J+3 » dans une saisie = la date dans 3 jours (AAAA-MM-JJ), pour que les parcours restent justes tous les jours
const jour = v => { const m = /^J([+-]\d+)$/.exec(v); return m ? new Date(Date.now() + +m[1] * 864e5).toISOString().slice(0, 10) : v; };

// ——— Étage 2 : les parcours écrits de A à Z ———
// Étapes : { aller: "faf" } · { touche: "Je joue contre lui" | { sel } } · { saisit: [sélecteur, valeur] } · { choisit: [sélecteur, valeur] }
//          { attend: { ecran: /re/, feuille: /re/, texte: /re/, pas: /re/ } } · { ferme: true } · { retour: true } · { etat: "s => …" } · { pause: ms }
async function jouer(app, parcours, opts, J, log) {
  let ok = 0, ko = 0;
  const par = {}; parcours.forEach(P => (P.situations || ["plus"]).forEach(s => (par[s] = par[s] || []).push(P)));
  for (const sit of Object.keys(par)) {
    if (opts.situations && !opts.situations.includes(sit)) continue;
    const S = await new Session(app, sit, opts).ouvrir();
    for (const P of par[sit]) {
      if (opts.ecrans && !opts.ecrans.some(f => P.nom.includes(f) || (P.etapes[0].aller || "accueil").includes(f))) continue;
      const res = { nom: P.nom, sit, etapes: P.etapes.length, ok: true }; let i = 0, prev = null;
      try {
        for (; i < P.etapes.length; i++) {
          const E = P.etapes[i]; S.errs.length = 0;
          if (E.aller != null) { if (i === 0) await S.frais(E.aller); else await app.aller(S.p, E.aller, false); } // seul le départ repart des données de la situation
          else if (E.touche != null) {
            const t = await S.p.evaluate(([q, A, cfg]) => {
              const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none" && !e.closest("[hidden]"); };
              const f = [...document.querySelectorAll(cfg.feuille)].filter(vis).pop(), dans = f || document;
              let els = typeof q === "string" ? [...dans.querySelectorAll("[" + A + "],a,button,[role=button],label,summary")].filter(e => vis(e) && (e.innerText || e.getAttribute("aria-label") || "").replace(/\s+/g, " ").includes(q)).sort((a, b) => (a.innerText || "").length - (b.innerText || "").length)
                : [...dans.querySelectorAll(q.sel)].filter(vis);
              const e = els[q.rang || 0]; if (!e) return null; if (e.disabled) return "désactivé";
              window.open = u => { (window.__ext = window.__ext || []).push(String(u)); return null; };
              e.scrollIntoView({ block: "center" }); e.click(); return e.getAttribute(A) || e.tagName;
            }, [E.touche, S.A, S.cfg]);
            if (!t && E.si) continue; // étape facultative : on passe si le bouton n'est pas là (fin d'une boucle)
            if (!t || t === "désactivé") throw new Error((t ? "bouton désactivé : " : "bouton introuvable : ") + "« " + (E.touche.sel || E.touche) + " »");
            if (t) J.actions.add(t);
            await S.attendre(E.pause || 650);
          } else if (E.saisit) { await S.p.fill(E.saisit[0], jour(E.saisit[1]), { timeout: 2000 }); await S.p.dispatchEvent(E.saisit[0], "change").catch(() => {});
            await S.p.evaluate(() => document.activeElement && document.activeElement.blur()); await S.attendre(350); } // le clavier se ferme, comme sur le téléphone
          else if (E.entree) { await S.p.fill(E.entree[0], E.entree[1], { timeout: 2000 }); await S.p.press(E.entree[0], "Enter"); await S.attendre(1200); } // taper puis Entrée (question à Ace, recherche)
          else if (E.choisit) { await S.p.selectOption(E.choisit[0], E.choisit[1], { timeout: 2000 }); await S.p.evaluate(() => document.activeElement && document.activeElement.blur()); await S.attendre(350); }
          else if (E.ferme) { const t = await S.p.evaluate(cfg => { const x = [...document.querySelectorAll(cfg.feuille + " " + cfg.croix)].pop(); if (x) x.click(); return !!x; }, S.cfg); if (!t) throw new Error("pas de croix pour fermer la feuille"); await S.attendre(500); }
          else if (E.retour) { await S.p.goBack().catch(() => {}); await S.attendre(700); }
          else if (E.pause) await S.attendre(E.pause);
          if (E.attend || E.etat) {
            const fin = Date.now() + (E.delai || 3000); let s, manque;
            do { s = await S.releve(); const txt = await S.p.evaluate(cfg => { const f = [...document.querySelectorAll(cfg.feuille)].pop(); return (f || document.body).innerText; }, S.cfg);
              const W = E.attend || {}; manque = null;
              if (W.ecran && !new RegExp(W.ecran).test(s.ecran)) manque = "écran « " + W.ecran + " » (on est sur « " + s.ecran + " »)";
              else if (W.feuille && !new RegExp(W.feuille, "i").test(s.feuille || "")) manque = "feuille « " + W.feuille + " » (" + (s.feuille ? "ouverte : « " + s.feuille + " »" : "aucune feuille ouverte") + ")";
              else if (W.feuille === null && s.feuille) manque = "feuille fermée (encore ouverte : « " + s.feuille + " »)";
              else if (W.texte && !new RegExp(W.texte, "i").test(txt)) manque = "texte « " + W.texte + " »";
              else if (W.pas && new RegExp(W.pas, "i").test(txt)) manque = "absence de « " + W.pas + " »";
              else if (E.etat && !(await S.p.evaluate(([k, f]) => { try { return (new Function("return " + f))()(JSON.parse(localStorage.getItem(k))); } catch (e) { return false; } }, [app.cle, E.etat]))) manque = "donnée enregistrée (" + E.etat + ")";
              if (!manque) break; await S.p.waitForTimeout(250);
            } while (Date.now() < fin);
            if (manque) throw new Error("attendu : " + manque);
          }
          const s = await S.releve();
          if (S.errs.length) throw new Error("erreur JavaScript : " + S.errs[0]);
          if (s.erreur) throw new Error("écran d'erreur de l'app");
          const k = (s.feuille || "") + "|" + s.ecran; if (k !== prev) { prev = k; await J.arrivee(S, s, "parcours « " + P.nom + " », étape " + (i + 1)); }
        }
        ok++;
      } catch (e) {
        ko++; res.ok = false; res.etape = i + 1; res.pourquoi = e.message.slice(0, 200);
        const img = "img/" + J.id("p|" + sit + "|" + P.nom) + ".jpg"; await S.p.screenshot({ path: path.join(J.dir, img), type: "jpeg", quality: 62 }).catch(() => {}); res.img = img;
        J.probleme(S, "parcours-bloque", "parcours « " + P.nom + " » bloqué à l'étape " + (i + 1) + " : " + res.pourquoi, "parcours:" + P.nom, img, "étape " + (i + 1) + " : " + JSON.stringify(P.etapes[i]).slice(0, 120));
      }
      J.parcours.push(res); log && log((res.ok ? "✓ " : "✗ ") + sit + " · " + P.nom + (res.ok ? "" : " → étape " + res.etape + " : " + res.pourquoi));
    }
    await S.b.close();
  }
  return { ok, ko };
}

module.exports = { explorer, visiter, jouer, Journal, effet, norm, inventaire, releve };
