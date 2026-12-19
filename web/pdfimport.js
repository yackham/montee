/* Montée — import d'une page Ten'Up enregistrée en PDF (capture « page entière » de Safari,
   ou « Imprimer › Enregistrer en PDF »). Lecture du texte du PDF dans le navigateur avec pdf.js :
   pas d'IA, pas de serveur. Pages reconnues : « Simulation de classement » (la plus complète :
   adversaires, classements, victoires/défaites, points) et « Palmarès ». */
(function (root) {
  "use strict";

  var RANK = "(NC|N°\\s?\\d{1,3}|-?\\d{1,2}\\/\\d|-?15|30|40|0)";
  var MOIS = { janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12 };

  function strip(s) { return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function pad(n) { return ("0" + n).slice(-2); }
  function frDate(s) {
    s = String(s || "").trim();
    var m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) return m[3] + "-" + pad(m[2]) + "-" + pad(m[1]);
    m = strip(s.toLowerCase()).match(/(\d{1,2})(?:er)?\s+([a-z]+)\s+(\d{4})/);
    if (m && MOIS[m[2]]) return m[3] + "-" + pad(MOIS[m[2]]) + "-" + pad(m[1]);
    return "";
  }

  // ---- Extraction du texte, ligne par ligne (pdf.js chargé à la demande) ----
  var loading = null;
  function loadPdfJs() {
    if (root.pdfjsLib) return Promise.resolve(root.pdfjsLib);
    if (loading) return loading;
    loading = new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = "vendor/pdf.min.js";
      s.onload = function () { root.pdfjsLib.GlobalWorkerOptions.workerSrc = "vendor/pdf.worker.min.js"; res(root.pdfjsLib); };
      s.onerror = function () { loading = null; rej(new Error("pdfjs")); };
      document.head.appendChild(s);
    });
    return loading;
  }
  function linesFromFile(file) {
    return loadPdfJs().then(function (lib) { return file.arrayBuffer().then(function (buf) { return lib.getDocument({ data: buf, isEvalSupported: false }).promise; }); })
      .then(function (pdf) {
        var pages = [];
        for (var i = 1; i <= pdf.numPages; i++) pages.push(pdf.getPage(i).then(function (pg) { return pg.getTextContent(); }));
        return Promise.all(pages);
      })
      .then(function (contents) {
        var out = [];
        contents.forEach(function (tc) {
          var items = tc.items.filter(function (it) { return it.str && it.str.trim(); }).map(function (it) {
            return { s: it.str, x: it.transform[4], y: it.transform[5], w: it.width || 0 };
          });
          items.sort(function (a, b) { return b.y - a.y || a.x - b.x; });
          var rows = [];
          items.forEach(function (it) {
            var r = rows.length ? rows[rows.length - 1] : null;
            if (r && Math.abs(r.y - it.y) <= 3) r.items.push(it); else rows.push({ y: it.y, items: [it] });
          });
          rows.forEach(function (r) {
            r.items.sort(function (a, b) { return a.x - b.x; });
            var line = "", prevEnd = null;
            r.items.forEach(function (it) {
              if (prevEnd != null) line += it.x - prevEnd > 8 ? "\t" : (/\s$/.test(line) || /^\s/.test(it.s) ? "" : " ");
              line += it.s; prevEnd = it.x + it.w;
            });
            out.push(line.replace(/[  ]+/g, " ").trim());
          });
        });
        return out.filter(Boolean);
      });
  }

  // 3.46.4 : les éléments bruts (texte + position + rotation), pour les feuilles de poule en paysage
  function itemsFromFile(file) {
    return loadPdfJs().then(function (lib) { return file.arrayBuffer().then(function (buf) { return lib.getDocument({ data: buf, isEvalSupported: false }).promise; }); })
      .then(function (pdf) { var pages = []; for (var i = 1; i <= pdf.numPages; i++) pages.push(pdf.getPage(i).then(function (pg) { return pg.getTextContent(); })); return Promise.all(pages); })
      .then(function (contents) {
        var out = [];
        contents.forEach(function (tc, pi) { tc.items.forEach(function (it) { if (it.str && it.str.trim()) out.push({ p: pi, s: it.str.trim(), x: it.transform[4], y: it.transform[5], a: it.transform[0], b: it.transform[1] }); }); });
        return out;
      });
  }

  // ---- Lecture des pages Ten'Up ----
  function parse(lines) {
    var text = lines.join("\n"), flat = text.replace(/\s+/g, " ");
    var r = { kind: null, profile: {}, month: "", period: null, official: null, rows: [], summary: null };

    // Profil
    for (var i = 0; i < lines.length; i++) {
      var lm = lines[i].match(/^(\d{6,8}\s?[A-Z])\s*\((\d{4})\)/);
      if (lm) { r.profile.licence = lm[1].replace(/\s/g, ""); if (i > 0) r.profile.name = lines[i - 1].replace(/\t.*/, "").trim(); break; }
    }
    for (var k = 0; k < lines.length; k++) {
      if (/^TENNIS\b/.test(lines[k]) && lines[k + 1]) {
        var t = lines[k + 1].split(/\t|\s{2,}/)[0].trim();
        if (new RegExp("^" + RANK + "$").test(t)) r.profile.rank = t.replace(/\s/g, "");
        break;
      }
    }
    var best = flat.match(/Meilleur classement\s*:\s*(\S+)/); if (best) r.profile.best = best[1];
    var mo = flat.match(/classement de (\w+ \d{4})/i); if (mo) r.month = mo[1];
    var per = flat.match(/entre le (.+?) et le (.+?\d{4})/);
    if (per) r.period = { from: frDate(per[1]), to: frDate(per[2]) };

    // Simulation : chiffres officiels
    var pts = flat.match(/(\d+)\s*points? cumulés? au bilan de\s*(\S+?)\.?\s/i);
    var need = flat.match(/(\d+)\s*points? sont nécessaires/i);
    var cnt = flat.match(/Victoires comptabilisées\s*(\d+)\s*(?:\+\s*(\d+))?/i);
    var calc = null;
    for (var c = 0; c < lines.length; c++) {
      if (/Classement actuel/i.test(lines[c]) && /Classement calcul/i.test(lines[c]) && lines[c + 1]) {
        var two = lines[c + 1].split(/\t|\s+/).filter(Boolean);
        calc = { current: two[0], calculated: two[1] || two[0] }; break;
      }
    }
    if (pts || calc) {
      r.official = {
        pts: pts ? +pts[1] : null, at: pts ? pts[2].replace(/\.$/, "") : (calc && calc.calculated),
        needed: need ? +need[1] : null, counted: cnt ? +cnt[1] + (cnt[2] ? +cnt[2] : 0) : null, bonusWins: cnt && cnt[2] ? +cnt[2] : 0,
        current: calc && calc.current, calculated: calc && calc.calculated
      };
    }
    var nb = flat.match(/Victoires\s+(\d+)\s+Défaites\s+(\d+)/i);
    if (nb) r.summary = { V: +nb[1], D: +nb[2] };
    else { nb = flat.match(/(\d+)\s+victoires\s+(\d+)\s+défaites/i); if (nb) r.summary = { V: +nb[1], D: +nb[2] }; }

    // Lignes de matchs
    var reSim = new RegExp("^(.+?)\\s+" + RANK + "\\s+(V|D)\\s+(\\d+|-)\\s*$");
    var rePal = new RegExp("^(.+?)\\s+((?:19|20)\\d{2})\\s+" + RANK + "(?:\\s+(\\d{2}\\/\\d{2}\\/\\d{4}))?(?:\\s+(\\d{2}\\/\\d{2}\\/\\d{4}))?\\s*$");
    // On ne garde que le premier tableau de matchs (la page peut en contenir d'autres plus bas)
    var started = false, ended = false;
    lines.forEach(function (ln) {
      if (ended) return;
      var l = ln.replace(/\t/g, " ").replace(/\s+/g, " ").trim();
      if (/^Adversaire\b/i.test(l)) return;
      var m = l.match(reSim);
      if (m) { started = true; r.rows.push({ opp: m[1].trim(), oppRank: m[2].replace(/\s/g, ""), result: m[3], pts: m[4] === "-" ? null : +m[4] }); return; }
      m = l.match(rePal);
      if (m) { started = true; r.rows.push({ opp: m[1].trim(), birth: +m[2], oppRank: m[3].replace(/\s/g, ""), date: m[4] ? frDate(m[4]) : "" }); return; }
      if (started) ended = true;
    });
    var withResult = r.rows.filter(function (x) { return x.result; }).length;
    r.kind = withResult ? "simulation" : r.rows.length ? "palmares" : null;
    if (r.kind === "simulation") r.rows = r.rows.filter(function (x) { return x.result; });
    return r;
  }

  // ---- 4.46.0 : feuille de poule des comités (export « JasperReports » : Poule N, « NOM Prénom 15/4 » Vs …, classement « NOM Prénom (15/4) »)
  // Un PDF peut contenir TOUTES les poules du championnat (une par page en général) : on rend chaque poule à part, l'app choisit la bonne.
  function capW(w) { return w.toLowerCase().replace(/(^|[\s\-'’])([a-zà-ÿ])/g, function (m, a, b) { return a + b.toUpperCase(); }); }
  function splitName(raw) {
    var t = String(raw).replace(/\s+/g, " ").trim().split(" "), nom = [], i = 0;
    while (i < t.length && /[A-ZÀ-Ý]/.test(t[i]) && !/[a-zà-ÿ]/.test(t[i]) && !(nom.length && /^[A-ZÀ-Ý]\.$/.test(t[i]))) nom.push(t[i++]);
    if (!nom.length || i >= t.length) return null;
    var prenom = t.slice(i).join(" "); if (!/[A-Za-zÀ-ÿ]/.test(prenom)) return null;
    return { nom: capW(nom.join(" ")), prenom: capW(prenom) };
  }
  function nkey(o) { return strip(o.nom).toUpperCase().replace(/[^A-Z]/g, "") + "|" + strip(o.prenom).toUpperCase().charAt(0); }
  function pouleParse(items) {
    var R_STD = new RegExp("^(.+?)\\s*\\(\\s*" + RANK + "\\s*\\)?$"), R_MT = new RegExp("^(.+?)\\s+" + RANK + "$"), R_P = /^poule\s*n?°?\s*(\d{1,3}|[A-Z])$/i;
    var out = { title: "", cat: "", ja: "", kind: "", poules: [] }, pages = {};
    (items || []).forEach(function (it) {
      var sz = Math.sqrt(it.a * it.a + it.b * it.b) || 1, ca = it.a / sz, cb = it.b / sz;
      var o = { s: String(it.s).replace(/\s+/g, " ").trim(), sz: sz, ac: it.x * ca + it.y * cb, dn: it.x * cb - it.y * ca };
      (pages[it.p] = pages[it.p] || []).push(o);
    });
    Object.keys(pages).sort(function (a, b) { return a - b; }).forEach(function (pk) {
      var L = pages[pk], marks = [], std = [], mts = [], vs = [];
      L.forEach(function (o) {
        var m;
        if (!out.title && /^(simples?|doubles?)\s+(messieurs|dames|mixtes?|hommes|femmes)/i.test(o.s)) out.title = o.s;
        if (/^(championnat|individuels?)$/i.test(o.s)) out.kind = "champ";
        if (!out.cat && /^(phase\s*\d+\s*-\s*)?(NC|\d{1,2}(\/\d)?|-?\d+\/\d)\s*(-|à)\s*(NC|-?\d{1,2}(\/\d)?)$/i.test(o.s)) out.cat = o.s;
        if (!out.ja && (m = o.s.match(/^JA\s*:\s*(.+)$/i))) out.ja = m[1];
        if ((m = o.s.match(R_P))) { marks.push({ n: m[1].toUpperCase(), dn: o.dn, ac: o.ac }); return; }
        if (/^vs\.?$/i.test(o.s)) { vs.push(o); return; }
        if ((m = o.s.match(R_STD)) && /\(/.test(o.s)) { var n1 = splitName(m[1]); if (n1) std.push(Object.assign(n1, { rank: m[2].replace(/\s/g, ""), dn: o.dn, ac: o.ac })); return; }
        if ((m = o.s.match(R_MT))) { var n2 = splitName(m[1]); if (n2) mts.push(Object.assign(n2, { rank: m[2].replace(/\s/g, ""), dn: o.dn, ac: o.ac, sz: o.sz })); }
      });
      // le club : la petite ligne juste sous le nom, dans le tableau des matchs
      mts.forEach(function (x) {
        var best = null, bd = 1e9;
        L.forEach(function (o) { if (o.sz >= x.sz * 0.85 || /\d/.test(o.s)) return; var dd = o.dn - x.dn; if (dd < 2 || dd > 22) return; var d = dd + Math.abs(o.ac - x.ac) / 4; if (d < bd) { bd = d; best = o; } });
        if (best) x.club = best.s;
      });
      if (!marks.length) marks.push({ n: "", dn: -1e9, ac: 0 });
      var own = function (o) { var c = null; marks.forEach(function (mk) { if (mk.dn <= o.dn + 4 && (!c || mk.dn > c.dn || (mk.dn === c.dn && Math.abs(mk.ac - o.ac) < Math.abs(c.ac - o.ac)))) c = mk; }); return c || marks[0]; };
      marks.forEach(function (mk) {
        var mine = function (o) { return own(o) === mk; }, roster = std.filter(mine), ms = mts.filter(mine);
        if (!roster.length) ms.forEach(function (x) { if (!roster.some(function (y) { return nkey(y) === nkey(x); })) roster.push(x); });
        if (!roster.length) return;
        var ppl = roster.map(function (x) {
          var cl = ms.filter(function (y) { return nkey(y) === nkey(x) && y.club; })[0];
          return { name: x.prenom + " " + x.nom, nom: x.nom, prenom: x.prenom, rank: x.rank, club: cl ? cl.club : "" };
        });
        var idx = function (y) { for (var i = 0; i < roster.length; i++) if (nkey(roster[i]) === nkey(y)) return i; return -1; };
        var matches = [];
        vs.filter(mine).forEach(function (v) {
          var row = ms.filter(function (y) { return Math.abs(y.dn - v.dn) <= 4; });
          var l = row.filter(function (y) { return y.ac < v.ac; }).sort(function (a, b) { return b.ac - a.ac; })[0], r = row.filter(function (y) { return y.ac > v.ac; }).sort(function (a, b) { return a.ac - b.ac; })[0];
          if (l && r && idx(l) >= 0 && idx(r) >= 0) matches.push([idx(l), idx(r)]);
        });
        out.poules.push({ n: mk.n, ppl: ppl, matches: matches });
      });
    });
    return out;
  }

  // 4.184.0 (Yann, 19/12 : « tu me permets de fournir le pdf du règlement qu'on reçoit par mail ») : règlement d'un championnat
  // par équipes (comité, ligue). On n'en garde que ce qui est écrit noir sur blanc : format de la rencontre, ordre des matchs,
  // format des parties, points, composition, dates. Ce qui n'est pas trouvé reste vide (jamais deviné).
  var NB = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6 };
  function nb(w) { w = strip(String(w || "").toLowerCase()); return /^\d+$/.test(w) ? +w : NB[w] || null; }
  function regParse(lines) {
    var L = (lines || []).map(function (l) { return String(l).replace(/[➢•▪●◦\uf0d8\uf0b7]/g, " ").replace(/\s+/g, " ").trim(); }).filter(Boolean);
    var T = L.join("\n"), F = strip(T.toLowerCase()).replace(/[’']/g, "'"), G = F.replace(/\n/g, " "), r = {};
    var W = "(\\d+|une?|deux|trois|quatre|cinq|six)";
    var m = F.match(new RegExp(W + "\\s+simples?\\s+et\\s+" + W + "\\s+doubles?"));
    if (m) { r.ns = nb(m[1]); r.nd = nb(m[2]); }
    else { m = F.match(new RegExp(W + "\\s+simples?\\b")); if (m && /rencontre/.test(F)) r.ns = nb(m[1]); }
    if (/joueurs? de simples? peuvent (participer au|jouer le) double/.test(F)) r.sd = 1;
    m = F.match(/ordre suivant\s*:?\s*([^\n]+)/);
    if (m && /simple|double/.test(m[1])) r.ordre = m[1].replace(/[.;]\s*$/, "").split(/\s*,\s*/).map(function (x) { var y = x.trim().match(/^(simple|double)\s*(\d*)$/); return y ? (y[1] === "simple" ? "Simple" : "Double") + (y[2] ? " " + y[2] : "") : null; }).filter(Boolean);
    if (r.ordre && !r.ordre.length) delete r.ordre;
    var pi = F.indexOf("format des parties");
    if (pi >= 0) { var seg = F.slice(pi, pi + 400), fm = seg.match(/format\s+(\d)/), st = seg.match(/(\d)\s*sets?\s*a\s*(\d+)\s*jeux/), sj = seg.match(/super\s*jeu\s*decisif\s*a\s*(\d+)/);
      if (st || fm) r.parties = { f: fm ? +fm[1] : null, sets: st ? +st[1] : null, jeux: st ? +st[2] : null, sjd: sj ? +sj[1] : null }; }
    m = F.match(/tous les match(?:e)?s rapportent\s*(\d+)\s*points?/); if (m) r.ptsMatch = +m[1];
    if (/classement[^.]*(du|au) jour de la rencontre/.test(G)) r.cjour = 1;
    m = G.match(/composees? de\s*(\d+)\s*joueurs?\s*minimum/) || F.match(/(\d+)\s*joueurs?\s*(au\s*)?minimum/); if (m) r.min = +m[1];
    if (/moins bien classe de l'equipe superieure/.test(G)) r.sup = 1;
    // pdf.js coupe parfois les mots et les nombres (« 1 0 ja nvier 202 7 ») : les dates se lisent sur le texte sans espaces
    var Z = F.replace(/\s+/g, ""), MO = "(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)";
    var re = new RegExp("(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(\\d{1,2})(?:er)?" + MO + "(\\d{4})(?:a(\\d{1,2})h(\\d{2})?)?", "g"), D = [], x;
    while ((x = re.exec(Z))) { var iso = x[3] + "-" + pad(MOIS[x[2]]) + "-" + pad(x[1]); if (!D.some(function (d) { return d.d === iso; })) D.push({ d: iso, h: x[4] ? pad(x[4]) + ":" + (x[5] || "00") : "" }); }
    if (D.length) r.dates = D.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    m = Z.match(new RegExp("reportnepeutdepasserladatedu(\\d{1,2})(?:er)?" + MO + "(\\d{4})")); if (m) r.report = m[3] + "-" + pad(MOIS[m[2]]) + "-" + pad(m[1]);
    if (/accord des (2|deux) capitaines/.test(G)) r.cap2 = 1;
    return r;
  }
  function regOk(r) { return !!(r && (r.ns || r.ordre || r.parties || (r.dates && r.dates.length))); }

  var api = { linesFromFile: linesFromFile, itemsFromFile: itemsFromFile, parse: parse, frDate: frDate, pouleParse: pouleParse, regParse: regParse, regOk: regOk };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MonteePdf = api;
})(this);
