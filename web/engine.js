/* Montée — moteur de calcul du classement FFT (tennis, simple).
   Rejoue le bilan tel que décrit par la FFT : 12 mois glissants, barème selon
   l'écart d'échelons, V-E-2I-5G, nombre de victoires prises en compte, bonus.
   Les valeurs viennent des normes publiées par la FFT (mise à jour janvier 2023).
   À vérifier à chaque changement de règlement : tout est dans BAREME ci-dessous.
   Calcul indicatif : seul le classement officiel fait foi. */
(function (root) {
  "use strict";

  var ECHELONS = ["40", "30/5", "30/4", "30/3", "30/2", "30/1", "30", "15/5", "15/4", "15/3", "15/2", "15/1",
    "15", "5/6", "4/6", "3/6", "2/6", "1/6", "0", "-2/6", "-4/6", "-15", "N°"];
  var TOP = 22;   // numérotés (Top 100, Top 60…) : bilan non simulable
  var MAX_CALC = 21; // -15

  var BAREME = {
    // Points d'une victoire selon (échelon adversaire − échelon de calcul)
    win: function (diff) {
      if (diff >= 2) return 120;
      if (diff === 1) return 90;
      if (diff === 0) return 60;
      if (diff === -1) return 30;
      if (diff === -2) return 20;
      if (diff === -3) return 15;
      return 0;
    },
    // Bonus championnats individuels (France et phases qualificatives) : par victoire selon la série du bilan,
    // 3 meilleures bonifications jusqu'à 0, 5 à partir de -2/6
    champ: function (calc) { return { par: calc <= 5 ? 15 : calc <= 11 ? 20 : 25, max: calc >= 19 ? 5 : 3 }; },
    // Bonus des victoires en double (depuis 2023) : perf / poids égal / contre, et nombre max de doubles bonifiés
    double: function (calc) {
      if (calc <= 5) return { perf: 5, egal: 3, contre: 1, max: 5 };
      if (calc <= 11) return { perf: 5, egal: 3, contre: 1, max: 7 };
      if (calc <= 18) return { perf: 7, egal: 4, contre: 2, max: 7 };
      return { perf: 10, egal: 6, contre: 3, max: 7 };
    },
    // Bilan minimum (norme) pour être classé à l'échelon, index = ECHELONS
    norme: {
      H: [0, 6, 70, 120, 170, 210, 285, 305, 315, 325, 335, 360, 420, 435, 435, 475, 505, 550, 610, 765, 865, 930],
      F: [0, 6, 70, 120, 170, 210, 265, 295, 305, 305, 325, 345, 385, 395, 430, 500, 560, 610, 630, 760, 740, 780]
    },
    // Nombre de victoires de base prises en compte
    base: {
      H: [6, 6, 6, 6, 6, 6, 8, 8, 8, 8, 8, 8, 9, 9, 9, 10, 10, 11, 12, 15, 17, 19],
      F: [6, 6, 6, 6, 6, 6, 8, 8, 8, 8, 8, 8, 9, 9, 9, 10, 11, 12, 14, 15, 16, 17]
    },
    // Bonus « absence de défaite significative » : aucune défaite (WO compris) contre un joueur classé
    // à l'échelon du bilan ou en dessous. Montant et seuil selon l'échelon du bilan.
    bonusSansDefaite: function (idx, nMatchs) {
      if (idx >= 12 && idx <= MAX_CALC) return nMatchs >= 10 ? 100 : 0;
      if (idx >= 6 && idx <= 11) return nMatchs >= 10 ? 50 : 0;
      if (idx === 4 || idx === 5) return nMatchs >= 5 ? 50 : 0;
      return 0;
    },
    woIgnores: 3 // les 3 premières défaites par WO ne comptent pas (vérifié sur Ten'Up : 3 WO, aucune pénalité dans V-E-2I-5G)
  };

  function serie(idx) {
    if (idx <= 5) return 4;
    if (idx <= 11) return 3;
    if (idx <= 18) return 2;   // 2e série positive
    return 1;                  // 2e série négative (et au-delà)
  }
  function serieLabel(idx) {
    if (idx < 0) return "Non classé";
    if (idx <= 5) return "4e série";
    if (idx <= 11) return "3e série";
    if (idx <= MAX_CALC) return "2e série";
    return "1re / 2e série numérotée";
  }

  // Ajustement du nombre de victoires selon V-E-2I-5G
  function ajustement(idx, v) {
    var s = serie(idx);
    if (s === 4) {
      if (v < 0) return 0;
      return v >= 25 ? 6 : v >= 20 ? 5 : v >= 15 ? 4 : v >= 10 ? 3 : v >= 5 ? 2 : 1;
    }
    var pos = v >= 40 ? 6 : v >= 30 ? 5 : v >= 23 ? 4 : v >= 15 ? 3 : v >= 8 ? 2 : 1;
    if (s === 3) return v < 0 ? 0 : pos;
    if (s === 2) {
      if (v >= 0) return pos;
      return v > -21 ? 0 : v > -31 ? -1 : v > -41 ? -2 : -3;
    }
    if (v >= 0) return v >= 45 ? 7 : v >= 35 ? 6 : v >= 30 ? 5 : v >= 25 ? 4 : v >= 20 ? 3 : v >= 10 ? 2 : 1;
    return v > -21 ? 0 : v > -31 ? -1 : v > -41 ? -2 : v > -61 ? -3 : v > -81 ? -4 : -5;
  }

  // "15/2", "15 / 2", "NC", "N°45", "-2/6"… → index (NC = -1)
  function idx(label) {
    if (label == null) return null;
    var s = String(label).trim().toUpperCase().replace(/\s+/g, "").replace("–", "-").replace("—", "-");
    if (s === "" ) return null;
    if (s === "NC" || s === "N.C." || s === "40/1" || s === "40/2") return s === "NC" || s === "N.C." ? -1 : 0;
    if (/^(N°|NO|N|#|TOP)\d*/.test(s) && s !== "N") return TOP;
    var i = ECHELONS.indexOf(s);
    return i >= 0 ? i : null;
  }
  function label(i) { return i < 0 ? "NC" : i >= TOP ? "Numéroté" : ECHELONS[i]; }

  // ---------- Dates ----------
  function d(s) { var p = String(s).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function iso(dt) {
    return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0");
  }
  function firstTuesday(y, m) {
    var dt = new Date(y, m, 1);
    while (dt.getDay() !== 2) dt.setDate(dt.getDate() + 1);
    return dt;
  }
  // Prochaine sortie du classement : premier mardi du mois
  function nextRelease(today) {
    var t = today ? new Date(today.getFullYear(), today.getMonth(), today.getDate()) : new Date();
    t.setHours(0, 0, 0, 0);
    var ft = firstTuesday(t.getFullYear(), t.getMonth());
    if (t < ft) return ft;
    return firstTuesday(t.getFullYear(), t.getMonth() + 1);
  }
  function minus12Months(dt) { return new Date(dt.getFullYear() - 1, dt.getMonth(), dt.getDate()); }
  function plus12Months(dt) { return new Date(dt.getFullYear() + 1, dt.getMonth(), dt.getDate()); }
  // Dernier jour où un match compte encore : la date de fin de prise en compte de Ten'Up (dateFinPEC, en pratique
  // le jour de la dernière sortie qui le compte) quand on l'a, sinon 12 mois jour pour jour après le match.
  // Relevé sur Ten'Up (23/11/2026) : la sortie du 5 janv. 2027 compte les matchs du 5 janv. 2026 au 4 janv. 2027.
  function lastDay(m) {
    if (m && m.finPec && /^\d{4}-\d{2}-\d{2}/.test(m.finPec)) return d(m.finPec.slice(0, 10));
    return m && m.date ? plus12Months(d(m.date)) : null;
  }
  // Sortie du classement à partir de laquelle le match ne compte plus
  function leaveDate(m) { var l = lastDay(m); return l ? nextRelease(l) : null; }
  // Matchs pris en compte pour un calcul à la date `at`, joués au plus tard le `upTo`
  // Les matchs sans date (import Ten'Up : la date n'est pas affichée) sont ceux de la période en cours.
  // 4.172 (audit 16/12, C1) : date, classement et fin de prise en compte de chaque match lus une seule fois.
  // La fiche est refaite dès que le match change (date, classement ou dateFinPEC) : aucun résultat ne change.
  var MI = typeof WeakMap === "function" ? new WeakMap() : null;
  function mInfo(m) {
    var c = MI && MI.get(m);
    if (c && c.d === m.date && c.r === m.oppRank && c.f === m.finPec) return c;
    var f = m.finPec && /^\d{4}-\d{2}-\d{2}/.test(m.finPec) ? d(m.finPec.slice(0, 10)) : null;
    c = { d: m.date, r: m.oppRank, f: m.finPec, t: m.date ? d(m.date).getTime() : null, i: idx(m.oppRank), fym: f ? f.getFullYear() * 12 + f.getMonth() : null };
    if (MI) MI.set(m, c);
    return c;
  }
  function windowMatches(matches, at, upTo, undated) {
    var from = +minus12Months(at);
    var lim = +(upTo || at), atT = +at, ym = at.getFullYear() * 12 + at.getMonth();
    return matches.filter(function (m) {
      var c = mInfo(m);
      if (!m.date) return undated !== false && c.i !== null;
      var md = c.t;
      // la période de calcul s'arrête la veille de la sortie (Ten'Up : « du 5 janv. 2026 au 4 janv. 2027 »)
      if (c.i === null || md > lim || md >= atT) return false;
      // Ten'Up donne la dernière sortie qui compte le match (dateFinPEC) : elle fait foi
      if (c.fym != null) return ym <= c.fym;
      return md >= from; // 12 mois, premier jour compris
    });
  }

  // ---------- Bonus des doubles ----------
  // Poids d'une paire : somme des échelons des deux joueurs au jour du match (plus c'est haut, plus la paire est forte).
  // Victoire en perf (paire adverse plus forte), à poids égal, ou en contre.
  function pairIdx(r) { var i = idx(r); return i == null ? -1 : Math.min(i, TOP); }
  function doublesBonus(dbl, calc, playerIdx) {
    var sc = BAREME.double(calc), list = [];
    dbl.forEach(function (m) {
      if (m.officialPts != null && isFinite(m.officialPts)) {
        // Ten'Up donne les points (5/3/1, 7/4/2 ou 10/6/3) : on en déduit perf / égal / contre
        var op = +m.officialPts, k = op >= 5 ? "perf" : op <= 2 ? "contre" : "egal";
        list.push({ m: m, kind: k, pts: sc[k], official: true }); return;
      }
      var me = playerIdx < 0 ? -1 : playerIdx;
      var mine = me + (m.partnerRank ? pairIdx(m.partnerRank) : me);
      var opp = (m.oppRanks || [m.oppRank]).map(pairIdx);
      if (opp.length < 2) opp.push(opp[0]);
      var theirs = opp[0] + opp[1];
      var kind = theirs > mine ? "perf" : theirs === mine ? "egal" : "contre";
      list.push({ m: m, kind: kind, pts: sc[kind] });
    });
    list.sort(function (a, b) { return b.pts - a.pts || (a.m.date < b.m.date ? 1 : -1); });
    var counted = list.slice(0, sc.max);
    return { total: counted.reduce(function (s, x) { return s + x.pts; }, 0), counted: counted, max: sc.max };
  }

  // Bonus d'une victoire en championnat individuel : selon la série du bilan, 15 pts en seniors+ (relevé Ten'Up :
  // « Individuels seniors 3e série » 20 pts, « Individuels seniors+ » 15 pts, pour un bilan à 15/4)
  function champBonusOf(m, calc) {
    var par = BAREME.champ(calc).par;
    return /s[ée]niors?\s*\+|seniors?\s*plus|\+\s*\d{2}\s*ans/i.test(m.comp || "") ? Math.min(par, 15) : par;
  }
  // Un « WO » tapé comme score (avant la case « Par forfait » de la 4.181) = un vrai forfait : ni score, ni durée, ni points, ni bonus ;
  // la ligne de poule ou de tableau reliée suit. Rend le nombre de matchs corrigés.
  var WO_RE = /^\s*(?:(?:par\s+|victoire\s+par\s+)?(?:w\s*\.?\s*[o0]\s*\.?|forfait|walk\s*-?\s*over))\s*$/i;
  function woFix(S) {
    var ids = {}, n = 0;
    [S.matches, S.histMatches, S.doubles].forEach(function (L) { (L || []).forEach(function (m) {
      if (!m || m.wo || !WO_RE.test(m.score || "")) return;
      m.wo = true; m.score = ""; m.sets = []; m.minutes = null; delete m.hid; ids[m.id] = 1; n++;
    }); });
    (S.tours || []).forEach(function (t) { (t.pool || []).concat(t.rounds || []).forEach(function (r) {
      if (!r || !r.res || r.wo) return; var typed = WO_RE.test(r.score || "");
      if (!typed && !ids[r.twin] && !ids["tr" + r.id]) return;
      r.wo = 1; if (typed) r.score = ""; if (r.res === "V" || r.pts) r.pts = 0; n += typed ? 1 : 0;
    }); });
    return n;
  }
  // Les bonus championnat de chaque victoire d'indivs (simple, hors WO), dans l'ordre chronologique : val = valeur du bonus
  // (15 en seniors+), on = parmi les meilleurs retenus par le bilan (à valeur égale, les plus anciennes d'abord), pts = ce qui compte.
  // Seule source pour le bilan ET les écrans (Tes bonus, tournois) : jamais de calcul en double.
  function champBonuses(matches, calc) {
    var L = matches.filter(function (m) { return m.kind === "champ" && m.result === "V" && !m.wo && !m.dbl; })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; })
      .map(function (m) { return { m: m, val: champBonusOf(m, calc), on: false, pts: 0 }; });
    L.slice().sort(function (a, b) { return b.val - a.val || (a.m.date < b.m.date ? -1 : a.m.date > b.m.date ? 1 : 0); })
      .slice(0, BAREME.champ(calc).max).forEach(function (x) { x.on = true; x.pts = x.val; });
    return L;
  }

  // ---------- Bilan à un échelon ----------
  function bilanAt(matches, calc, sex, playerIdx, extra) {
    sex = sex === "F" ? "F" : "H";
    var wins = [], E = 0, I = 0, G = 0, V = 0, woLoss = 0, sigLoss = false, nSingles = 0, dbl = [];
    var sorted = matches.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    sorted.forEach(function (m) {
      if (m.dbl) { if (m.result === "V" && !m.wo) dbl.push(m); return; }
      if (!m.wo) nSingles++;
      var o = mInfo(m).i;
      if (m.result === "V") {
        if (m.wo) return; // victoire par WO : ne rapporte pas de points
        V += 1;
        var pts = BAREME.win(o - calc);
        wins.push({ m: m, pts: pts, opp: o });
      } else if (m.result === "D") {
        if (o <= calc) sigLoss = true;
        if (m.wo) {
          woLoss++;
          if (woLoss > BAREME.woIgnores) G += 1;
          return;
        }
        var diff = o - calc;
        if (diff === 0) E++;
        else if (diff === -1) I++;
        else if (diff <= -2) G++;
      }
    });
    var ve = V - E - 2 * I - 5 * G;
    var nBase = BAREME.base[sex][Math.min(calc, MAX_CALC)], nAdj = ajustement(calc, ve);
    var n = Math.max(0, nBase + nAdj);
    wins.sort(function (a, b) { return b.pts - a.pts || (a.m.date < b.m.date ? 1 : -1); });
    var counted = wins.slice(0, n), extraWins = wins.slice(n);
    var sum = counted.reduce(function (s, w) { return s + w.pts; }, 0);
    var bonusSD = sigLoss ? 0 : BAREME.bonusSansDefaite(calc, nSingles);
    // les meilleures bonifications seulement (3, ou 5 à partir de -2/6)
    var bonusCh = champBonuses(sorted, calc).reduce(function (a, x) { return a + x.pts; }, 0);
    var db = doublesBonus(dbl, calc, playerIdx);
    if (extra && typeof extra === "object") {
      // écart Ten'Up par échelon : celui de l'échelon, sinon le plus proche
      var ks = Object.keys(extra).map(Number).sort(function (a, b) { return Math.abs(a - calc) - Math.abs(b - calc) || b - a; });
      extra = ks.length ? +extra[ks[0]] || 0 : 0;
    }
    extra = extra || 0;
    var total = sum + bonusSD + bonusCh + db.total + extra;
    var norme = calc <= 0 ? 0 : BAREME.norme[sex][Math.min(calc, MAX_CALC)];
    var winAtLevel = wins.some(function (w) { return w.opp >= calc; });
    return {
      calc: calc, label: label(calc), V: V, E: E, I: I, G: G, ve: ve, n: n, nBase: nBase, nAdj: nAdj,
      counted: counted, extra: extraWins, adjust: extra, sum: sum, bonusSD: bonusSD, bonusCh: bonusCh,
      bonusDbl: db.total, doubles: db.counted, doublesWon: dbl.length,
      total: total, norme: norme, reached: total >= norme, winAtLevel: winAtLevel,
      weakest: counted.length >= n && counted.length ? counted[counted.length - 1].pts : 0,
      slotsFree: Math.max(0, n - counted.length), descente100: serie(calc) <= 2 && ve <= -100
    };
  }

  // ---------- D'une sortie à la suivante ----------
  // Tout ce qui fait bouger le bilan entre deux calculs au même échelon, pour que la liste
  // s'additionne exactement à l'écart des totaux :
  //  out   : victoire comptée qui sort des 12 mois (−)
  //  drop  : victoire encore là mais plus comptée (moins de victoires prises en compte) (−)
  //  in    : victoire qui prend le relais (hors quota jusqu'ici, ou plus de victoires comptées) (+)
  //  bonus : bonus qui part ou qui revient (sans défaite significative, championnat indivs, doubles) (±)
  var BONUS_KEYS = [["bonusSD", "Bonus sans défaite significative"], ["bonusCh", "Bonus championnat (indivs)"], ["bonusDbl", "Bonus doubles"]];
  function releaseDiff(prev, next) {
    var nowC = next.counted.map(function (w) { return w.m; }), nowX = (next.extra || []).map(function (w) { return w.m; });
    var wasC = prev.counted.map(function (w) { return w.m; });
    var rows = [];
    prev.counted.forEach(function (w) {
      if (nowC.indexOf(w.m) >= 0) return;
      rows.push({ k: nowX.indexOf(w.m) >= 0 ? "drop" : "out", w: w, pts: -w.pts });
    });
    next.counted.forEach(function (w) { if (wasC.indexOf(w.m) < 0) rows.push({ k: "in", w: w, pts: w.pts }); });
    BONUS_KEYS.forEach(function (b) {
      var dl = (next[b[0]] || 0) - (prev[b[0]] || 0);
      if (dl) rows.push({ k: "bonus", key: b[0], label: b[1], pts: dl });
    });
    var adj = (next.adjust || 0) - (prev.adjust || 0);
    if (adj) rows.push({ k: "adjust", label: "Ajustement d'après Ten'Up", pts: adj });
    return rows;
  }

  // ---------- Classement projeté ----------
  // current : index du classement actuel ; sex : "H" | "F"
  function project(matches, current, sex, opts) {
    opts = opts || {};
    var today = opts.today || new Date();
    var release = opts.release || nextRelease(today);
    var win = windowMatches(matches, release, today);
    var cur = current < 0 ? 0 : current;
    if (current >= TOP) {
      return { status: "top", release: release, current: current, matches: win.filter(function (m) { return !m.dbl; }) };
    }
    var result = cur, steps = [];
    // Montée : on teste l'échelon au-dessus, puis encore au-dessus…
    for (var k = cur + 1; k <= MAX_CALC; k++) {
      var b = bilanAt(win, k, sex, cur, opts.extra);
      steps.push(b);
      if (b.reached && b.winAtLevel) result = k; else break;
    }
    var next = bilanAt(win, Math.min(cur + 1, MAX_CALC), sex, cur, opts.extra);
    var here = bilanAt(win, cur, sex, cur, opts.extra);
    var status;
    if (result > cur) status = "montee";
    else if (cur === 0 || (here.reached && !here.descente100)) status = "maintien";
    else status = "descente";
    // 3.55.3 (Yann) : règle FFT, la descente est limitée à 1 échelon par période de 12 mois. Déjà descendu
    // il y a moins de 12 mois (sans être remonté depuis) : pas de nouvelle descente à cette sortie.
    var kept = false;
    if (status === "descente" && opts.protectUntil && release < opts.protectUntil) { status = "maintien"; kept = true; }
    if (current < 0 && win.some(function (m) { return !m.dbl && (m.result === "V" || m.result === "D"); })) {
      // Non classé : il suffit d'un match homologué pour entrer à 40 ;
      // on garde le calcul pour la suite.
      if (status === "maintien") status = "entree";
    }
    return {
      status: status, release: release, current: current, projected: status === "descente" ? cur - 1 : result,
      here: here, next: next, steps: steps, matches: win.filter(function (m) { return !m.dbl; }),
      gap: Math.max(0, next.norme - next.total), needWin: !next.winAtLevel,
      margin: here.total - here.norme, kept: kept, protectUntil: opts.protectUntil || null
    };
  }

  // Effet d'une victoire hypothétique contre un adversaire classé `oppIdx`
  // 4.172 (audit 16/12, C1) : la projection « avant » d'une simulation est la même pour tous les adversaires d'un écran
  // (36 simulations sur l'accueil). Gardée tant que les matchs et les réglages sont exactement les mêmes (signature complète).
  var PJ_K = null, PJ_V = null;
  function projSig(matches, current, sex, opts) {
    var s = [current, sex, opts.today ? +opts.today : "", opts.release ? +opts.release : "", opts.protectUntil ? +opts.protectUntil : "", JSON.stringify(opts.extra == null ? null : opts.extra), matches.length];
    for (var i = 0; i < matches.length; i++) { var m = matches[i]; s.push([m.id, m.date, m.oppRank, m.result, m.finPec, m.wo ? 1 : 0, m.dbl ? 1 : 0, m.kind, m.comp, m.officialPts, m.partnerRank, m.oppRanks ? m.oppRanks.join("/") : ""].join("|")); }
    return s.join("\n");
  }
  function projectMemo(matches, current, sex, opts) {
    if (!opts.today) return project(matches, current, sex, opts); // « maintenant » change à chaque appel : pas de mémoire
    var k = projSig(matches, current, sex, opts);
    if (k !== PJ_K) { PJ_V = project(matches, current, sex, opts); PJ_K = k; }
    return PJ_V;
  }
  function simulateWin(matches, current, sex, oppIdx, opts) {
    opts = opts || {};
    var today = opts.today || new Date();
    var fake = { id: "_sim", date: iso(today), result: "V", oppRank: label(oppIdx), kind: opts.kind || "tournoi", comp: opts.comp || "" }; // comp : bonus indivs seniors+ (champBonusOf)
    var before = projectMemo(matches, current, sex, opts);
    var after = project(matches.concat([fake]), current, sex, opts);
    var gain = after.next.total - before.next.total;
    return { before: before, after: after, gain: gain, pts: BAREME.win(oppIdx - Math.min(current + 1, MAX_CALC)) };
  }

  // Victoires qui sortent des 12 mois d'ici la sortie (et rapportaient des points)
  function dropOuts(matches, current, sex, opts) {
    opts = opts || {};
    var today = opts.today || new Date();
    var release = opts.release || nextRelease(today);
    return matches.filter(function (m) {
      if (m.dbl || m.result !== "V" || !m.date) return false;
      var lv = leaveDate(m);
      return lv > today && lv <= release;
    }).map(function (m) {
      return { m: m, leaves: leaveDate(m), pts: BAREME.win(idx(m.oppRank) - Math.min((current < 0 ? 0 : current) + 1, MAX_CALC)) };
    });
  }

  // Historique : bilan à l'échelon `calc` à chaque sortie des 12 derniers mois
  function history(matches, calc, sex, playerIdx, today, extra) {
    today = today || new Date();
    var out = [];
    for (var i = 11; i >= 0; i--) {
      var rel = firstTuesday(today.getFullYear(), today.getMonth() - i);
      var w = windowMatches(matches, rel, rel, false);
      var b = bilanAt(w, calc, sex, playerIdx);
      out.push({ date: rel, total: b.total, norme: b.norme });
    }
    var nr = nextRelease(today);
    var bn = bilanAt(windowMatches(matches, nr, today), calc, sex, playerIdx, extra);
    out.push({ date: nr, total: bn.total, norme: bn.norme, projected: true });
    return out;
  }

  // Score "6-4 3-6 7-6" → sets
  function parseScore(score) {
    var sets = [];
    String(score || "").replace(/(\d{1,2})\s*[-\/]\s*(\d{1,2})(?:\s*\(\s*\d+\s*\))?/g, function (_, a, b) {
      sets.push([+a, +b]); return _;
    });
    return sets;
  }

  // 4.2.3 : LA chance d'un joueur de niveau cur contre un adversaire de niveau o (échelons), partagée par l'app et les notifications
  function expWin(o, cur) { return 1 / (1 + Math.exp(0.75 * (o - (cur < 0 ? 0 : cur)))); }
  // 4.219.1 (Yann, 23/12 : « une règle de calcul qui soit optimale ») : LA chance de gagner une rencontre par équipe. my, op : les classements
  // alignés, le n° 1 contre le n° 1 ; chaque match au calcul commun (expWin), un double au niveau moyen de la paire ; un nul compte pour moitié.
  // myD : les paires vraiment choisies (niveaux moyens), sinon les deux premiers, puis les deux suivants.
  function tieDist(my, op, n) { // la chance d'en gagner 0, 1, 2…, ligne par ligne
    var D = [1]; for (var i = 0; i < n; i++) { var p = expWin(op[i], my[i]), N = D.map(function (x) { return x * (1 - p); }).concat([0]); D.forEach(function (x, k) { N[k + 1] += x * p; }); D = N; } return D;
  }
  function tiePairs(L, nd) { var r = []; for (var i = 0; i + 1 < L.length && r.length < nd; i += 2) r.push((L[i] + L[i + 1]) / 2); return r; }
  function tieSum(A, B) { // simples et doubles réunis ; un nul compte pour moitié
    var n = A.length + B.length - 2, t = 0; for (var i = 0; i < A.length; i++) for (var j = 0; j < B.length; j++) { var k = 2 * (i + j); if (k >= n) t += A[i] * B[j] * (k > n ? 1 : .5); } return t;
  }
  function tieWin(my, op, ns, nd, myD) {
    var a = myD && myD.length ? myD : tiePairs(my, nd), b = tiePairs(op, nd); return tieSum(tieDist(my, op, ns), tieDist(a, b, Math.min(a.length, b.length)));
  }
  // Les équipes qu'un club peut aligner : chaque joueur est là ou pas (p : sa présence, 1 = il a dit oui), et le capitaine aligne les ns
  // meilleurs présents. La même règle des deux côtés, aucune compo supposée. P : [{ k : niveau, p }]. Retour : [{ L : niveaux, w : poids }], total 1.
  function teamDist(P, ns) {
    var Q = P.filter(function (x) { return x.k != null && x.p > 0; }).sort(function (a, b) { return b.k - a.k; }).slice(0, 14), M = {};
    if (!ns || Q.length < ns) return null;
    (function go(i, L, w) {
      if (L.length === ns) { var key = L.join(); (M[key] = M[key] || { L: L, w: 0 }).w += w; return; }
      if (Q.length - i < ns - L.length || w < 1e-5) return;
      go(i + 1, L.concat(Q[i].k), w * Q[i].p); if (Q[i].p < 1) go(i + 1, L, w * (1 - Q[i].p));
    })(0, [], 1);
    var R = Object.keys(M).map(function (k) { return M[k]; }).sort(function (a, b) { return b.w - a.w; }).slice(0, 60), W = R.reduce(function (s, x) { return s + x.w; }, 0);
    R.forEach(function (x) { x.w /= W; }); return W ? R : null;
  }
  // La chance de gagner la rencontre, toutes les équipes possibles des deux côtés jouées et pesées (A, B : deux teamDist)
  function teamOdds(A, B, ns, nd, myD) {
    return A.reduce(function (s, a) { return s + a.w * B.reduce(function (t, b) { return t + b.w * tieWin(a.L, b.L, ns, nd, myD); }, 0); }, 0);
  }
  // 4.219.2 (Yann, 23/12) : les compos de TOUTE la série choisies ensemble, simples et doubles. R : une ligne par rencontre { Y : ceux qui ont dit oui
  // [{ id, k }], O : leurs équipes possibles, teamDist (ou null), fix : { s, d } une rencontre jouée ou une compo du capitaine, duo : (a, b) → victoires
  // ensemble }. Deux buts : gagner (jusqu'à 70 % de chances, « meilleure sur le papier ») et partager. Partager = chacun joue autant de simples et de
  // doubles que sa part quand il est là (3 simples pour 4 présents : 0,75 chacun) ; l'écart coûte au carré.
  // 4.219.4 (Yann, 23/12) : « on fait pas déplacer des gens juste pour un double » : autant de joueurs que de simples, les doubles pris parmi eux
  // (3 pour 3 simples et 1 double, 4 pour 4 simples et 2 doubles). Le capitaine peut toujours ajouter quelqu'un pour le double.
  function teamPlan(R, ns, nd) {
    var need = {}, cnt = {}, add = function (o, id, f, v) { var x = o[id] || (o[id] = { s: 0, d: 0 }); x[f] += v; };
    var pairs = function (Y) { // toutes les façons de faire les doubles, un joueur dans une seule paire
      var out = [], n = Math.min(nd || 0, Math.floor(Y.length / 2));
      (function go(i0, used, L) {
        if (L.length === n) { out.push({ m: used, L: L }); return; }
        for (var a = i0; a < Y.length; a++) if (!(used >> a & 1)) for (var b = a + 1; b < Y.length; b++) if (!(used >> b & 1)) go(a + 1, used | 1 << a | 1 << b, L.concat([[Y[a], Y[b]]]));
      })(0, 0, []);
      return out;
    };
    var lost = function (ks, top) { return ks.reduce(function (x, k) { return x + (top - k) / 60; }, 0); }; // adversaire inconnu : au plus près des mieux classés
    var Q = R.map(function (r) {
      if (r.fix) {
        var ids = {}, fs = {}, fd = {}, st = function (o, i) { ids[i] = 1; o[i] = (o[i] || 0) + 1; }; (r.fix.s || []).forEach(function (i) { st(fs, i); }); (r.fix.d || []).forEach(function (p) { p.forEach(function (i) { st(fd, i); }); });
        r.Y.forEach(function (p) { ids[p.id] = 1; }); var I = Object.keys(ids), S0 = (r.fix.s || []).length, D0 = (r.fix.d || []).length * 2;
        I.forEach(function (i) { add(need, i, "s", S0 / I.length); add(need, i, "d", D0 / I.length); add(cnt, i, "s", fs[i] || 0); add(cnt, i, "d", fd[i] || 0); }); return null;
      }
      var Y = r.Y.slice().sort(function (a, b) { return b.k - a.k; }).slice(0, 9), m = Math.min(ns, Y.length), SL = [], PD = pairs(Y), memo = {}, top = Y.length ? Y[0].k : 0; if (!m) return null;
      // r.all : tous ceux qui ont dit oui, quand Y est réduit aux joueurs choisis par le capitaine (la part de chacun ne change pas)
      Y.forEach(function (p) { add(need, p.id, "s", 0); add(cnt, p.id, "s", 0); }); var A0 = r.all && r.all.length ? r.all : Y.map(function (p) { return p.id; });
      A0.forEach(function (id) { add(need, id, "s", m / A0.length); add(need, id, "d", PD[0].L.length * 2 / A0.length); add(cnt, id, "s", 0); });
      (function go(i, used, L) { if (L.length === m) { SL.push({ m: used, L: L }); return; } if (Y.length - i < m - L.length) return; go(i + 1, used | 1 << i, L.concat(Y[i])); go(i + 1, used, L); })(0, 0, []);
      PD.forEach(function (D) { D.dk = D.L.map(function (q) { return (q[0].k + q[1].k) / 2; }).sort(function (a, b) { return b - a; }); D.key = D.dk.join(); D.b = D.L.reduce(function (x, q) { return x + (r.duo ? Math.min(2, r.duo(q[0].id, q[1].id)) * .01 : 0); }, 0); });
      // même calcul que tieWin, simples et doubles préparés à part (jusqu'à 47 000 compos par rencontre)
      var O = m === ns && r.O, once = function (key, f) { return memo[key] || (memo[key] = f()); }, OP = O && O.map(function (o) { return tiePairs(o.L, nd); });
      PD.forEach(function (D) { D.x = O ? once("d" + D.key, function () { return O.map(function (o, i) { return tieDist(D.dk, OP[i], Math.min(D.dk.length, OP[i].length)); }); }) : lost(D.dk, top); });
      var max = Math.max(m, PD[0].L.length * 2), few = function (a, b) { var n = 0; for (var x = a | b; x; x &= x - 1) n++; return n <= max; }; // les doubles demandent plus de monde que les simples : le minimum qu'il faut
      return { Y: Y, SL: SL, PD: PD, ok: SL.map(function (S1) { return PD.map(function (D) { return few(S1.m, D.m); }); }), C: SL.map(function (S1) {
        var ks = S1.L.map(function (p) { return p.k; }), A = O ? O.map(function (o) { return tieDist(ks, o.L, ns); }) : lost(ks, top);
        var z = once("s" + ks.join(), function () { return {}; });
        return PD.map(function (D) { var c = z[D.key]; if (c == null) { if (O) { c = 0; for (var i = 0; i < O.length; i++) c += O[i].w * tieSum(A[i], D.x[i]); c = -Math.min(.7, c); } else c = A + D.x; z[D.key] = c; } return c - D.b; });
      }) };
    });
    // l'écart d'un joueur à sa part : simples (= ses déplacements, le plus lourd), doubles, et le total. Et un match de plus coûte d'autant plus qu'on en a déjà
    // beaucoup (Yann, 23/12) : celui qui ne vient qu'une fois joue aussi le double, avant celui qui en est à son 6e match
    var pen = function (id, s, d) { var n = need[id], a = cnt[id].s + s - n.s, b = cnt[id].d + d - n.d, t = cnt[id].s + s + cnt[id].d + d; return .06 * a * a + .02 * b * b + .04 * (a + b) * (a + b) + .02 * t * t; };
    var put = function (o, v) { o.S.L.forEach(function (p) { cnt[p.id].s += v; }); o.D.L.forEach(function (q) { cnt[q[0].id].d += v; cnt[q[1].id].d += v; }); };
    var best = function (q) { // la meilleure compo d'une rencontre, les autres étant posées
      var W = q.Y.map(function (p) { return [pen(p.id, 0, 0), pen(p.id, 1, 0), pen(p.id, 0, 1), pen(p.id, 1, 1)]; }), b = null, bc = 1e9, n = W.length;
      for (var i = 0; i < q.SL.length; i++) for (var j = 0, sm = q.SL[i].m; j < q.PD.length; j++) { var x = q.C[i][j], dm = q.PD[j].m; if (!q.ok[i][j]) continue; for (var y = 0; y < n; y++) x += W[y][(sm >> y & 1) + 2 * (dm >> y & 1)]; if (x < bc - 1e-9) { bc = x; b = [i, j]; } }
      return { S: q.SL[b[0]], D: q.PD[b[1]], c: q.C[b[0]][b[1]] };
    };
    // chaque rencontre reprise tour à tour jusqu'à ce que plus rien ne bouge, en partant de la première puis de la dernière : on garde le meilleur
    var ix = Q.map(function (_, i) { return i; }).filter(function (i) { return Q[i]; });
    var res = [ix, ix.slice().reverse()].map(function (I) {
      var sel = Q.map(function () { return null; }), mv = true, n = 0;
      while (mv && n++ < 12) { mv = false; I.forEach(function (i) { var o0 = sel[i]; if (o0) put(o0, -1); var o = best(Q[i]); if (!o0 || o.S !== o0.S || o.D !== o0.D) mv = true; sel[i] = o; put(o, 1); }); }
      var t = I.reduce(function (x, i) { return x + sel[i].c; }, 0) + Object.keys(need).reduce(function (x, i) { return x + pen(i, 0, 0); }, 0);
      I.forEach(function (i) { put(sel[i], -1); }); return { t: t, sel: sel };
    });
    return (res[1].t < res[0].t - 1e-9 ? res[1] : res[0]).sel.map(function (o) { return o ? { s: o.S.L.map(function (p) { return p.id; }), d: o.D.L.map(function (q) { return [q[0].id, q[1].id]; }) } : null; });
  }
  // La présence de chaque joueur, lue sur les feuilles : on ne compte absent que s'il a laissé jouer un moins bien classé (sinon, le capitaine
  // n'avait pas besoin de lui). Départ à 7 présences sur 10, qui pèse comme 2 rencontres. L : [{ k, rc : { rencontre: 1 }, g : ses rencontres possibles }]
  function teamPres(L) {
    var lo = {}; L.forEach(function (q) { if (q.k != null) Object.keys(q.rc || {}).forEach(function (r) { lo[r] = Math.min(lo[r] == null ? 99 : lo[r], q.k); }); });
    return L.map(function (q) { var v = 0, n = 0; Object.keys(lo).forEach(function (r) { if ((q.rc || {})[r]) { v++; n++; } else if (lo[r] < q.k && (!q.g || q.g[r])) n++; }); return (v + 1.4) / (n + 2); });
  }
  // la chance de gagner un set qui donne la chance p de gagner un match en 2 sets gagnants
  function setP(p) { var lo = 0, hi = 1; for (var k = 0; k < 30; k++) { var md = (lo + hi) / 2; if (md * md * (3 - 2 * md) < p) lo = md; else hi = md; } return (lo + hi) / 2; }
  // le verdict d'un groupe de matchs (v victoires, e attendues, n matchs) : Perf, Solidité, Mental, Endurance… dans l'app ET les notifications
  function skillSt(v, e, n, min) { if (n < (min || 4)) return "lock"; var vd = v - e >= 1 ? "above" : e - v >= 0.9 ? "below" : "par"; if (vd === "par" && v >= 1.5 * e && v - e >= 0.6) vd = "above"; return vd === "above" ? "fort" : vd === "below" ? "faible" : "norme"; }

  // 4.109 (Yann, 7/12 : « une même donnée = un seul calcul ») : les sets d'un score, lus pareil par l'app et les notifications
  function setsOf(score) { var out = []; String(score || "").replace(/(\d{1,2})\s*[-\/]\s*(\d{1,2})(\s*\(\s*\d+(?:\s*[-\/]\s*\d+)?\s*\))?/g, function (_, x, y) { out.push([+x, +y]); return _; }); return out; }
  // 4.109 : les groupes de matchs de ton profil de compétiteur (Perf, Solidité, Mental = après un 1er set perdu, Endurance = matchs en 3 sets)
  // et l'attendu d'un joueur de ton classement sur ces mêmes matchs. Un seul calcul pour le profil, « Ce qui fait la différence »
  // et les notifications « ton profil a bougé » (summary.js). expOf(m) = ta chance attendue contre cet adversaire.
  function skillGroups(ms, cur, expOf) {
    var c0 = cur < 0 ? 0 : cur, f1 = function (m) { var x = setsOf(m.score); return x.length ? x[0][0] > x[0][1] : null; };
    var g = function (list, ef) { var es = list.map(function (m) { var p = expOf(m); return ef ? ef(p) : p; }); return { ms: list, es: es, n: list.length, v: list.filter(function (m) { return m.result === "V"; }).length, e: es.reduce(function (s, x) { return s + x; }, 0) }; };
    return {
      perf: g(ms.filter(function (m) { return idx(m.oppRank) > c0; })),
      solid: g(ms.filter(function (m) { return idx(m.oppRank) < c0; })),
      mental: g(ms.filter(function (m) { return f1(m) === false; }), function (p) { var x = setP(p); return x * x; }),
      won1: g(ms.filter(function (m) { return f1(m) === true; }), function (p) { var x = setP(p); return x * (2 - x); }),
      endu: g(ms.filter(function (m) { return setsOf(m.score).length >= 3; }), function (p) { return setP(p); })
    };
  }

  // ---------- 4.167 (Yann, 16/12/2026) : le plan vers un tournoi cible ----------
  // Semaines du lundi au dimanche, de la semaine en cours à celle du tournoi (8 semaines au plus).
  // Les dernières étapes se comptent depuis le jour J : affûter (la semaine du tournoi, ou celle d'avant s'il tombe un lundi ou un mardi),
  // préparer, jouer ; « construire » remplit le reste. La semaine de Noël allège : 1 tennis + 1 renfo.
  var CIBLE_MAX = 8;
  var CIBLE_PH = {
    construire: { l: "Construire", it: ["t1", "t2", "r"] }, fetes: { l: "Les fêtes", it: ["t1", "r"] },
    jouer: { l: "Jouer", it: ["m", "t1", "r"] }, preparer: { l: "Préparer", it: ["t1", "t2", "r"] }, affuter: { l: "Affûter", it: ["t1"] }
  };
  // 4.185 (Yann, 19/12 : « 2 tennis par semaine alors que j'en ai qu'un, voire 2 de temps en temps ») : nT = ton rythme, 1 ou 2 tennis par semaine
  function ciblePlan(todayIso, dayIso, nT) {
    var t = d(todayIso), J = d(dayIso), mon = function (x) { var y = new Date(x.getFullYear(), x.getMonth(), x.getDate()); y.setDate(y.getDate() - ((y.getDay() + 6) % 7)); return y; };
    var m0 = mon(t), mJ = mon(J), dJ = (J.getDay() + 6) % 7, shift = dJ <= 1 ? 1 : 0, wd = Math.round((mJ - m0) / (7 * 864e5)), days = Math.round((J - t) / 864e5);
    if (days < 0) return { weeks: [], days: days, wait: null, over: true };
    var weeks = [], start = null;
    for (var b = wd; b >= 0; b--) {
      var a = new Date(mJ.getFullYear(), mJ.getMonth(), mJ.getDate() - 7 * b), e = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 6), r = b - shift;
      if (e >= J) e = new Date(J.getFullYear(), J.getMonth(), J.getDate() - 1);
      if (b > CIBLE_MAX - 1 + shift) continue; // trop tôt : le plan démarre plus tard
      if (r < 0 || e < a) continue; // la semaine du tournoi quand il tombe un lundi ou un mardi : seulement le jour J
      if (!start) start = iso(a);
      var ph = r === 0 ? "affuter" : r === 1 ? "preparer" : r === 2 ? "jouer" : "construire";
      if (ph === "construire") { var n = new Date(a.getFullYear(), 11, 25); if (n >= a && n <= new Date(a.getFullYear(), a.getMonth(), a.getDate() + 6)) ph = "fetes"; }
      weeks.push({ from: iso(a), to: iso(e), ph: ph, l: CIBLE_PH[ph].l, it: CIBLE_PH[ph].it.filter(function (k) { return !(nT === 1 && k === "t2"); }), now: t >= a && t <= new Date(a.getFullYear(), a.getMonth(), a.getDate() + 6) });
    }
    return { weeks: weeks, days: days, start: start, wait: start && start > iso(t) ? start : null, over: false };
  }

  var api = {
    expWin: expWin, tieWin: tieWin, teamOdds: teamOdds, teamDist: teamDist, teamPres: teamPres, teamPlan: teamPlan, setP: setP, skillSt: skillSt, setsOf: setsOf, skillGroups: skillGroups,
    ECHELONS: ECHELONS, TOP: TOP, MAX_CALC: MAX_CALC, BAREME: BAREME,
    idx: idx, label: label, serie: serie, serieLabel: serieLabel, ajustement: ajustement,
    bilanAt: bilanAt, project: project, simulateWin: simulateWin, dropOuts: dropOuts,
    history: history, nextRelease: nextRelease, windowMatches: windowMatches, doublesBonus: doublesBonus, champBonuses: champBonuses, woFix: woFix,
    parseScore: parseScore, iso: iso, parseDate: d, plus12Months: plus12Months, minus12Months: minus12Months, leaveDate: leaveDate, lastDay: lastDay, releaseDiff: releaseDiff, ciblePlan: ciblePlan, CIBLE_PH: CIBLE_PH
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MonteeEngine = api;
})(this);
