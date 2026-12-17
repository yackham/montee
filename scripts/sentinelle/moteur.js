// Sentinelle des adresses Ten'Up (et OpenFFT plus tard) : le moteur, sans aucune dépendance.
// Le même code tourne dans Node (adresses publiques, sans connexion) et dans la page tenup.fft.fr
// (adresses connectées, collé dans la console) : c'est pourquoi tout tient dans une seule fonction
// que sentinelle.js recopie telle quelle dans le bout de code pour la console.
//
// Règles tenues ici, pas ailleurs :
// - AUCUNE écriture : seules les adresses en GET sont appelées ; une adresse marquée « ecriture » n'est jamais appelée.
// - Peu d'appels et espacés ; arrêt immédiat au premier 403 / 429 (on ne force jamais).
// - Aucune donnée n'est gardée : d'une réponse on ne retient que la FORME (noms des champs), jamais les valeurs.
function Sentinelle() {
  "use strict";
  var PROF = 4, ECH = 5; // profondeur lue, éléments d'une liste examinés

  // Forme d'une réponse : la liste triée des chemins de champs (« a », « a.b », « l[].c »), sans aucune valeur.
  function forme(v) {
    var out = {};
    (function walk(o, pre, d) {
      if (d > PROF || o === null || typeof o !== "object") return;
      if (Array.isArray(o)) { o.slice(0, ECH).forEach(function (x) { walk(x, pre + "[]", d + 1); }); return; }
      Object.keys(o).forEach(function (k) {
        var n = /^\d+$/.test(k) || /^[0-9a-f-]{16,}$/i.test(k) ? "#" : k; // clés qui sont des identifiants : pas des champs
        var p = pre ? pre + "." + n : n; out[p] = 1; walk(o[k], p, d + 1);
      });
    })(v, "", 0);
    return Object.keys(out).sort();
  }
  function genre(v) { return Array.isArray(v) ? "liste" : v === null ? "vide" : typeof v === "object" ? "objet" : typeof v; }

  // Écart entre la forme relevée et la forme de référence. « lus » = champs que le code de l'app lit vraiment.
  function comparer(f, ref, lus) {
    var a = {}; f.forEach(function (k) { a[k] = 1; });
    var r = {}; (ref || []).forEach(function (k) { r[k] = 1; });
    return {
      manquantsLus: (lus || []).filter(function (k) { return !a[k]; }),
      manquants: (ref || []).filter(function (k) { return !a[k] && (lus || []).indexOf(k) < 0; }),
      nouveaux: ref ? f.filter(function (k) { return !r[k]; }) : []
    };
  }

  // Verdict d'un appel. rep = { status, type, texte, lieu } (lieu = adresse de redirection éventuelle).
  function classer(e, rep, ref) {
    var s = rep.status, att = e.attendu || [200], html = /html/i.test(rep.type || "") || /^\s*</.test(rep.texte || "");
    var file = /queue-it|queue\.|cf-chl|captcha|Access Denied|Request unsuccessful/i.test((rep.lieu || "") + " " + (rep.texte || "").slice(0, 4000));
    var v = { id: e.id, status: s };
    if (!s) return Object.assign(v, { etat: "panne", note: rep.erreur || "pas de réponse" });
    if (s === 429) return Object.assign(v, { etat: "bloquee", note: "trop d'appels (429)", stop: true });
    if (s === 403) return Object.assign(v, { etat: "bloquee", note: "refusée (403)", stop: true });
    if (file && e.type !== "page") return Object.assign(v, { etat: "bloquee", note: "file d'attente ou anti-robot devant l'adresse" });
    if (s === 404 || s === 410) return Object.assign(v, { etat: "disparue", note: "adresse introuvable (" + s + ")" });
    if (s >= 500) return Object.assign(v, { etat: "panne", note: "erreur du serveur (" + s + ")" });
    if (att.indexOf(s) < 0) return Object.assign(v, { etat: "changee", note: "réponse " + s + " au lieu de " + att.join(" ou ") });
    if (s === 401) return Object.assign(v, { etat: "vivante", note: "répond et demande la connexion" });
    if (e.type === "page") return Object.assign(v, { etat: html || /self\.__next_f|^\d+:/.test(rep.texte || "") ? "ok" : "changee", note: "page" });
    var j; try { j = JSON.parse(rep.texte); } catch (x) { return Object.assign(v, { etat: "changee", note: html ? "une page web au lieu de données" : "réponse illisible" }); }
    if (e.genre && genre(j) !== e.genre) return Object.assign(v, { etat: "changee", note: "un(e) " + genre(j) + " au lieu d'un(e) " + e.genre });
    var f = forme(j), c = comparer(f, ref, e.lus);
    v.forme = f; v.ecart = c; v.json = j; // json : gardé en mémoire le temps du passage (pour les adresses suivantes), jamais écrit
    if (c.manquantsLus.length) return Object.assign(v, { etat: "changee", note: c.manquantsLus.length + " champ(s) lu(s) par l'app absent(s)" });
    if (!f.length && e.lus && e.lus.length) return Object.assign(v, { etat: "changee", note: "réponse vide" });
    return Object.assign(v, { etat: c.manquants.length ? "a-regarder" : "ok", note: c.manquants.length ? c.manquants.length + " champ(s) disparu(s), non lus par l'app" : "" });
  }

  // Valeur prise dans une réponse précédente : « fiche:idLieu », « palmares:**.idHomologation » (premier trouvé).
  function prendre(o, chemin) {
    if (chemin.indexOf("**.") === 0) {
      var k = chemin.slice(3), t = null;
      (function walk(x, d) { if (t != null || !x || typeof x !== "object" || d > 8) return; if (!Array.isArray(x) && x[k] != null && typeof x[k] !== "object") { t = x[k]; return; } Object.keys(x).forEach(function (y) { walk(x[y], d + 1); }); })(o, 0);
      return t;
    }
    return chemin.split(".").reduce(function (x, k) { return x == null ? x : Array.isArray(x) ? (x[0] || {})[k] : x[k]; }, o);
  }
  function valeur(e, k, ctx) {
    var srcs = ((e.params || {})[k] || "repere:" + k).split("|"), val = null;
    srcs.forEach(function (src) {
      if (val != null && val !== "") return;
      var i = src.indexOf(":"), de = src.slice(0, i), ch = src.slice(i + 1);
      val = de === "repere" ? ctx.reperes[ch] : ctx.json[de] != null ? prendre(ctx.json[de], ch) : null;
    });
    // Sans connexion, une adresse connectée répond 401 avant de regarder l'identifiant : « 0 » suffit (jamais l'identifiant de quelqu'un)
    if ((val == null || val === "") && ctx.factice) val = "0";
    return val == null || val === "" ? null : val;
  }
  function adresse(e, ctx) {
    var manque = null;
    var u = e.chemin.replace(/\{(\w+)\}/g, function (m, k) {
      var val = valeur(e, k, ctx);
      if (val == null) { manque = manque || k; return m; }
      return encodeURIComponent(val);
    });
    if (manque) return { manque: manque };
    var c = e.corps;
    if (c && typeof c === "object") c = JSON.parse(JSON.stringify(c).replace(/\{(\w+)\}/g, function (m, k) { var v = valeur(e, k, ctx); return v == null ? "" : String(v).replace(/["\\]/g, ""); }));
    return { url: u, corps: c };
  }

  // Passage complet. http(e, url) → Promise<{status, type, texte, lieu, erreur}> ; attendre(ms) → Promise.
  // mode « public » (Node) ou « connecte » (dans la page Ten'Up). Les écritures ne sont jamais passées à http.
  function sonder(cat, o) {
    var ctx = { reperes: o.reperes || {}, json: {} }, res = [], appels = 0, arret = null;
    var liste = cat.filter(function (e) { return e.source === (o.source || "tenup"); });
    return liste.reduce(function (p, e) {
      return p.then(function () {
        var base = { id: e.id, notion: e.notion, apps: e.apps, acces: e.acces, methode: e.methode || "GET" };
        if (e.ecriture || (e.methode && e.methode !== "GET" && e.corps === undefined)) return res.push(Object.assign(base, { etat: "non-testee", note: "écriture : jamais appelée (on vérifie sa lecture)" }));
        if (e.source === "openfft" && !o.base) return res.push(Object.assign(base, { etat: "non-testee", note: "API OpenFFT pas encore ouverte" }));
        if (o.mode === "public" && e.type === "page") return res.push(Object.assign(base, { etat: "non-testee", note: "page du site : vérifiée seulement dans le navigateur connecté" }));
        if (o.mode === "public" && e.acces === "connecte" && !e.sansConnexion) return res.push(Object.assign(base, { etat: "non-testee", note: "demande la connexion : vérifiée dans le navigateur" }));
        if (arret) return res.push(Object.assign(base, { etat: "non-testee", note: "passage arrêté après un refus (" + arret + ")" }));
        if (appels >= (o.max || 40)) return res.push(Object.assign(base, { etat: "non-testee", note: "plafond d'appels atteint" }));
        var sans = o.mode === "public" && e.acces === "connecte";
        ctx.factice = sans; var a = adresse(e, ctx); ctx.factice = false;
        if (a.manque) return res.push(Object.assign(base, { etat: "non-testee", note: "repère manquant : " + a.manque }));
        var att = Object.assign({}, e); if (sans) { att.attendu = [401]; a.corps = e.corps === undefined ? undefined : {}; }
        return (appels ? o.attendre(o.pause || 3000) : Promise.resolve()).then(function () { appels++; return o.http(e, a.url, a.corps); }).then(function (rep) {
          var v = classer(att, rep, (o.formes || {})[e.id]);
          if (v.json !== undefined) { ctx.json[e.id] = v.json; delete v.json; }
          if (v.stop) arret = v.status;
          res.push(Object.assign(base, v));
        });
      });
    }, Promise.resolve()).then(function () { return { quand: new Date().toISOString(), mode: o.mode, source: o.source || "tenup", appels: appels, resultats: res }; });
  }

  return { forme: forme, comparer: comparer, classer: classer, prendre: prendre, adresse: adresse, sonder: sonder, genre: genre };
}
if (typeof module !== "undefined") module.exports = Sentinelle;
