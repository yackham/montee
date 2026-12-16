/* Montée — le match point par point, compté à la montre (4.28.0).
   Un seul calcul pour la fiche du match, la bulle et la conversation d'Ace, la carte « Au service ».
   Entrées : ev (une lettre par touche : m = ton point, l = son point, f = faute de service, a = ace du serveur),
   srv0 (0 = tu sers en premier), fmt (un des formats FFT de FMT : "full", "stb", "f3"…"f7"), evT (secondes depuis le début, une par touche, facultatif).
   Rien ne sort du téléphone. Module pur : testé dans tests/point-par-point.test.js. */
(function (root) {
  "use strict";

  // 4.166.0 (Yann, 16/12 : « couvrir tous les cas, flux simples ») : les 7 formats FFT (Règlements sportifs 2026, art. 9-1).
  // n = jeux pour gagner un set (2 d'écart), t = jeu décisif à t-t, pd = point décisif à 40-40, sup = 3e set en super jeu décisif à 10.
  // Mêmes valeurs sur la montre (Engine.swift, MFMTS) : à garder identiques. « 3 » (ancien G.fmt) et « ? » = format 1.
  var FMT = {
    f4: { no: 4, n: 6, t: 6, pd: 1, sup: 1, l: "2 sets à 6 jeux · point décisif", s: "Super jeu décisif au 3e" },
    stb: { no: 2, n: 6, t: 6, pd: 0, sup: 1, l: "2 sets à 6 jeux · avantages", s: "Super jeu décisif au 3e" },
    full: { no: 1, n: 6, t: 6, pd: 0, sup: 0, l: "3 sets à 6 jeux", s: "Avantages" },
    f3: { no: 3, n: 4, t: 4, pd: 1, sup: 1, l: "2 sets à 4 jeux · point décisif", s: "Jeu décisif à 4-4, super jeu décisif au 3e" },
    f6: { no: 6, n: 4, t: 3, pd: 1, sup: 1, l: "2 sets à 4 jeux · point décisif", s: "Jeu décisif à 3-3, super jeu décisif au 3e" },
    f5: { no: 5, n: 3, t: 2, pd: 1, sup: 1, l: "2 sets à 3 jeux · point décisif", s: "Jeu décisif à 2-2, super jeu décisif au 3e" },
    f7: { no: 7, n: 5, t: 4, pd: 1, sup: 1, l: "2 sets à 5 jeux · point décisif", s: "Jeu décisif à 4-4, super jeu décisif au 3e" }
  };
  var FMT_ORDER = ["full", "stb", "f3", "f4", "f5", "f6", "f7"]; // dans l'ordre de la FFT, le format classique en premier (Yann, 16/12 9 h 46)
  function fmtId(id) { id = String(id || ""); return FMT[id] ? id : "full"; }
  function fmtOf(id) { return FMT[fmtId(id)]; }
  // Le set est-il fini à a-b ? (jeu décisif compris : t+1 à t)
  function setDone(a, b, F) { return (Math.max(a, b) >= F.n && Math.abs(a - b) >= 2) || (a + b === 2 * F.t + 1 && Math.max(a, b) === F.t + 1); }

  // Le match rejoué point par point (doubles fautes, balles de break, jeu gagné par qui)
  // 4.83 (lot 2) : bG = les jeux déjà saisis au téléphone avant que la montre reprenne le match (format G) ; les points repartent de ce score.
  function replay(ev, srv0, fmt, bG) {
    var B = bG ? baseOf(bG) : null, F = fmtOf(fmt);
    var M = { sets: B ? B.sets : [], games: B ? B.games : [0, 0], pts: [0, 0], inTB: false, sup: false, tbFirst: 0, gi: B ? B.gi : 0, second: false, win: null }, out = [], gameStart = 0;
    var srvFor = function (gi) { return gi % 2 === 0 ? srv0 : 1 - srv0; };
    var cur = function () { if (M.inTB) { var n = M.pts[0] + M.pts[1], k = n === 0 ? 0 : Math.floor((n + 1) / 2); return k % 2 === 0 ? M.tbFirst : 1 - M.tbFirst; } return srvFor(M.gi); };
    var won = function () { return [M.sets.filter(function (x) { return x.a > x.b; }).length, M.sets.filter(function (x) { return x.b > x.a; }).length]; };
    var gameEnd = function (w) { for (var j = gameStart; j < out.length; j++) out[j].gw = w; gameStart = out.length; };
    var point = function (w) {
      if (M.inTB) {
        M.pts[w]++; var t = M.sup ? 10 : 7, a = M.pts[0], b = M.pts[1];
        if (Math.max(a, b) >= t && Math.abs(a - b) >= 2) { M.sets.push(M.sup ? { a: a, b: b } : { a: a > b ? F.t + 1 : F.t, b: a > b ? F.t : F.t + 1 }); M.inTB = false; M.sup = false; M.gi++; M.games = [0, 0]; M.pts = [0, 0]; gameEnd(a > b ? 0 : 1); }
      } else {
        M.pts[w]++;
        if (M.pts[w] >= 4 && (M.pts[w] - M.pts[1 - w] >= 2 || F.pd)) { // point décisif : à 40-40, le point suivant fait le jeu
          M.games[w]++; M.gi++; M.pts = [0, 0]; gameEnd(w); var g = M.games;
          if (setDone(g[0], g[1], F)) { M.sets.push({ a: g[0], b: g[1] }); M.games = [0, 0]; }
          else if (g[0] === F.t && g[1] === F.t) { M.inTB = true; M.sup = false; M.tbFirst = srvFor(M.gi); }
        }
      }
      var wn = won(); if (wn[0] === 2 || wn[1] === 2) { M.win = wn[0] === 2 ? 0 : 1; return; }
      if (!M.inTB && wn[0] === 1 && wn[1] === 1 && F.sup && M.games[0] + M.games[1] === 0 && M.sets.length === 2) { M.inTB = true; M.sup = true; M.tbFirst = srvFor(M.gi); }
    };
    String(ev || "").split("").forEach(function (e, i) {
      if (M.win != null) return;
      var sv = cur(), bp = !M.inTB && M.pts[1 - sv] >= 3 && (M.pts[1 - sv] > M.pts[sv] || (F.pd && M.pts[sv] === 3)), set = M.sets.length, g = [M.games[0], M.games[1]], sc = [M.pts[0], M.pts[1]], tb = M.inTB;
      if (e === "f") { if (!M.second) { M.second = true; return; } M.second = false; out.push({ df: true, s: sv, w: 1 - sv, bp: bp, set: set, tb: tb, sup: tb && M.sup, i: i, g: g, sc: sc, sec: true }); point(1 - sv); return; }
      var w = e === "a" ? sv : e === "m" ? 0 : 1, sec = M.second; M.second = false;
      out.push({ s: sv, w: w, bp: bp, set: set, tb: tb, sup: tb && M.sup, i: i, g: g, sc: sc, sec: sec, ace: e === "a" }); point(w);
    });
    return { pts: out, sets: M.sets.length + (M.games[0] + M.games[1] ? 1 : 0), win: M.win };
  }

  var pc = function (a, n) { return n ? Math.round(a * 100 / n) : null; };
  var tally = function (L) { var w = 0; L.forEach(function (p) { if (p.w === 0) w++; }); return { n: L.length, won: w, pct: pc(w, L.length) }; };

  // La longueur des échanges, estimée : entre deux touches il y a le temps habituel (ramasser, servir) plus l'échange.
  // On retire le temps habituel du match (le 10e centile, à part après une 1re faute) et on range les points en trois paquets égaux.
  // Pas comptés : 1er point de chaque jeu (changement de côté), aces, doubles fautes, pauses (> 75 s) et points saisis d'un coup (< 3 s).
  function rallies(P, ev, T) {
    if (!T || T.length !== ev.length) return null;
    var it = [];
    P.forEach(function (p) {
      var i = p.i; if (p.df || p.ace || i === 0 || p.sc[0] + p.sc[1] === 0 || p.tb && p.sc[0] + p.sc[1] === 0) return;
      if (T[i] == null || T[i - 1] == null || T[i] < 0 || T[i - 1] < 0) return;
      var dt = T[i] - T[i - 1]; if (dt > 75 || dt < 3) return;
      it.push({ p: p, dt: dt, c: ev.charAt(i - 1) === "f" ? 2 : 1 });
    });
    if (it.length < 30) return null;
    var base = {};
    [1, 2].forEach(function (c) { var v = it.filter(function (x) { return x.c === c; }).map(function (x) { return x.dt; }).sort(function (a, b) { return a - b; }); base[c] = v.length ? v[Math.floor(v.length * 0.1)] : 0; });
    it.forEach(function (x) { x.est = Math.max(0, x.dt - base[x.c]); });
    it.sort(function (a, b) { return a.est - b.est || a.p.i - b.p.i; });
    var k = Math.floor(it.length / 3), S = it.slice(0, k), Mi = it.slice(k, it.length - k), L = it.slice(it.length - k);
    var pts = function (A) { return A.map(function (x) { return x.p; }); }, on = function (A, s) { return tally(pts(A).filter(function (p) { return p.s === s; })); };
    return { n: it.length, short: tally(pts(S)), mid: tally(pts(Mi)), long: tally(pts(L)), shortSrv: on(S, 0), shortRet: on(S, 1), longSrv: on(L, 0), longRet: on(L, 1), cutShort: S.length ? S[S.length - 1].est : 0, cutLong: L.length ? L[0].est : 0 };
  }

  // Tout ce qu'on lit d'un match compté à la montre : des faits, pas de phrases (les phrases sont dans l'app)
  function read(ev, srv0, fmt, evT, how, bG) {
    if (!ev || srv0 == null) return null;
    var R = replay(ev, srv0, fmt || "full", bG), P = R.pts; if (P.length < 20) return null;
    // les jeux, dans l'ordre (tie-break = un jeu)
    var games = [], key = null;
    P.forEach(function (p) { var k = p.set + ":" + p.g[0] + "-" + p.g[1] + (p.tb ? "t" : ""); if (k !== key) { key = k; games.push({ set: p.set, s: p.s, tb: p.tb, pts: [] }); } games[games.length - 1].pts.push(p); });
    games.forEach(function (g) { g.w = g.pts[g.pts.length - 1].gw; });
    games = games.filter(function (g) { return g.w != null; }); // un jeu pas fini (match arrêté) ne compte pas
    var sets = []; games.forEach(function (g) { var x = sets[g.set] = sets[g.set] || { me: 0, him: 0, games: [] }; if (g.tb) { x.tb = true; } if (g.w === 0) x.me++; else x.him++; x.games.push({ me: g.s === 0, w: g.w === 0, tb: !!g.tb }); });
    var mine = games.filter(function (g) { return g.s === 0 && !g.tb; }), his = games.filter(function (g) { return g.s === 1 && !g.tb; });
    var srvP = P.filter(function (p) { return p.s === 0; }), retP = P.filter(function (p) { return p.s === 1; });
    // le 1er point de tes jeux de service
    var f1w = mine.filter(function (g) { return g.pts[0].w === 0; }), f1l = mine.filter(function (g) { return g.pts[0].w === 1; });
    var held = function (L) { return L.filter(function (g) { return g.w === 0; }).length; };
    // points chauds : balle de break, 30-30 ou plus (égalité, avantage) ; hors tie-break
    var hot = function (p) { return !p.tb && (p.bp || (p.sc[0] >= 2 && p.sc[1] >= 2)); };
    // par set : tes points au service et au retour
    var bySet = sets.map(function (x, i) { return { srv: tally(srvP.filter(function (p) { return p.set === i; })), ret: tally(retP.filter(function (p) { return p.set === i; })) }; });
    // la plus longue série de points perdus (et où elle a commencé)
    var run = { n: 0 }, r = 0, st = null;
    P.forEach(function (p) { if (p.w === 1) { if (!r) st = p; r++; if (r > run.n) run = { n: r, set: st.set, g: st.g }; } else r = 0; });
    var runW = { n: 0 }; r = 0;
    P.forEach(function (p) { if (p.w === 0) { if (!r) st = p; r++; if (r > runW.n) runW = { n: r, set: st.set, g: st.g }; } else r = 0; });
    // 4.30.0 : balles de break (sauvées à ton service, converties au retour)
    var bpS = srvP.filter(function (p) { return p.bp; }), bpR = retP.filter(function (p) { return p.bp; });
    // le rebond : après un jeu perdu, le jeu suivant
    var reb = { n: 0, won: 0 }; for (var gi = 1; gi < games.length; gi++) if (games[gi - 1].w === 1) { reb.n++; if (games[gi].w === 0) reb.won++; }
    // la pression à ton service, selon le score avant le point (hors tie-break ; 15-15 n'est dans aucune case)
    var press = { lead: [0, 0], zero: [0, 0], behind: [0, 0], t30: [0, 0], deuce: [0, 0], bp: [0, 0] };
    srvP.forEach(function (p) { if (p.tb) return; var k = pressKey(p); if (!k) return; press[k][1]++; if (p.w === 0) press[k][0]++; });
    // la courbe : l'écart de points, point après point (avec l'heure si la montre l'a notée)
    var T = evT && evT.length === String(ev).length ? evT : null, dif = 0;
    var curve = P.map(function (p) { dif += p.w === 0 ? 1 : -1; return [T && T[p.i] != null && T[p.i] >= 0 ? T[p.i] : null, dif, p.set, p.i]; });
    // 4.44.0 (Yann, 29/11) : les points clés (30-30, égalités, balles de break, tie-break) contre les points ordinaires,
    // et tes fautes de service dessus (1re manquée, double faute). « Jeux coûtés » : tes jeux de service perdus où un point clé
    // s'est perdu sur une double faute (compté d'abord), sinon sur une 1re manquée. Un jeu n'est compté qu'une fois.
    var isKey = function (p) { return p.tb || hot(p); }, K = P.filter(isKey), O = P.filter(function (p) { return !isKey(p); });
    var firstOf = function (A) { var L = A.filter(function (p) { return p.s === 0; }); return { n: L.length, inn: L.filter(function (p) { return !p.sec; }).length }; };
    var kS = K.filter(function (p) { return p.s === 0; }), kIn = kS.filter(function (p) { return !p.sec; }), kSec = kS.filter(function (p) { return p.sec; });
    var cost = { df: 0, first: 0 }, gift = { df: 0 };
    games.forEach(function (g) {
      if (g.tb) return;
      // 4.109 : la même règle dans l'autre sens : ses jeux de service perdus où un point clé est parti sur sa double faute (« jeux donnés »)
      if (g.s === 1 && g.w === 0) { if (g.pts.some(function (p) { return isKey(p) && p.w === 0 && p.df; })) gift.df++; return; }
      if (g.s !== 0 || g.w !== 1) return;
      var lk = g.pts.filter(function (p) { return isKey(p) && p.w === 1; });
      if (lk.some(function (p) { return p.df; })) cost.df++; else if (lk.some(function (p) { return p.sec; })) cost.first++;
    });
    // les jeux perdus pendant ta plus longue série de points perdus
    var rG = 0; if (run.n) { var i0 = P.indexOf(P.filter(function (p) { return p.set === run.set && p.g[0] === run.g[0] && p.g[1] === run.g[1]; })[0]), k0 = -1;
      for (var q = 0; q < P.length; q++) { var c = 0; while (q + c < P.length && P[q + c].w === 1) c++; if (c === run.n && q >= i0) { k0 = q; break; } }
      if (k0 >= 0) for (var z = k0; z < k0 + run.n; z++) { var nx = P[z + 1]; if (P[z].gw === 1 && (!nx || nx.g[0] !== P[z].g[0] || nx.g[1] !== P[z].g[1] || nx.set !== P[z].set || nx.tb !== P[z].tb)) rG++; } }
    run.games = rG;
    // 4.89.0 (Yann, 3/12, débrief de victoire) : après ta plus longue série de points perdus, les 6 points suivants
    if (k0 >= 0) { var aft = P.slice(k0 + run.n, k0 + run.n + 6); run.aft = { n: aft.length, won: aft.filter(function (p) { return p.w === 0; }).length }; }
    var key = {
      all: tally(K), ord: tally(O),
      first: { key: firstOf(K), ord: firstOf(O) }, kIn: tally(kIn), kSec: tally(kSec),
      df: { key: K.filter(function (p) { return p.df && p.s === 0; }).length, all: P.filter(function (p) { return p.df && p.s === 0; }).length },
      cost: cost, gift: gift,
      // 4.68.0 (Yann, 1/12, « Comment ? » sur la montre) : « 12w » = le point 12 (indice dans ev) sur un coup gagnant de celui qui le gagne,
      // « 12f » = sur une faute directe de celui qui le perd ; non noté = faute provoquée. null si rien n'a jamais été noté.
      how: (function () { if (!how || !how.length) return null; var H = {}; how.forEach(function (x) { var m = /^(\d+)([wf])$/.exec(String(x)); if (m) H[+m[1]] = m[2]; });
        var c = function (L, w, k) { return L.filter(function (p) { return p.w === w && H[p.i] === k; }).length; };
        return { mw: c(P, 0, "w"), hf: c(P, 0, "f"), hw: c(P, 1, "w"), mf: c(P, 1, "f"), won: P.filter(function (p) { return p.w === 0; }).length, lost: P.filter(function (p) { return p.w === 1; }).length,
          kmf: c(K, 1, "f"), kLost: K.filter(function (p) { return p.w === 1; }).length }; })(),
      // dans l'ordre, set par set : 1 gagné, 0 perdu, f perdu sur ta faute de service (double faute, ou 1re manquée puis point perdu)
      seq: K.map(function (p) { return { set: p.set, w: p.w === 0, f: p.w === 1 && p.s === 0 && !!p.sec, df: !!p.df }; })
    };
    // 4.64.0 (Yann, 1/12 : « à quel moment j'ai lâché ») : les tie-breaks, point par point, avant et à partir de 3-3 (5-5 au super tie-break)
    var tbs = [];
    P.forEach(function (p) { if (!p.tb) return; var t = tbs[tbs.length - 1]; if (!t || t.set !== p.set) { t = { set: p.set, sup: false, pts: [] }; tbs.push(t); } t.pts.push(p); });
    tbs = tbs.map(function (t) {
      var last = t.pts[t.pts.length - 1], a = 0, b = 0; t.pts.forEach(function (p) { if (p.w === 0) a++; else b++; });
      var sup = !!t.pts[0].sup, cut = sup ? 5 : 3;
      var late = function (p) { return Math.min(p.sc[0], p.sc[1]) >= cut; }, L = t.pts.filter(late), E0 = t.pts.filter(function (p) { return !late(p); });
      var first = function (A) { var S = A.filter(function (p) { return p.s === 0; }); return { n: S.length, inn: S.filter(function (p) { return !p.sec; }).length, df: S.filter(function (p) { return p.df; }).length }; };
      // la série qui a fini le tie-break (points perdus d'affilée jusqu'au bout, s'il est perdu ; gagnés, s'il est gagné)
      var endRun = 0; for (var j = t.pts.length - 1; j >= 0 && t.pts[j].w === last.w; j--) endRun++;
      var rs = t.pts[t.pts.length - endRun];
      return { set: t.set, sup: sup, me: a, him: b, won: last.w === 0, cut: cut, pts: t.pts.map(function (p) { return { w: p.w === 0, me: p.s === 0, sc: p.sc, df: !!p.df, sec: !!p.sec, ace: !!p.ace }; }),
        late: tally(L), early: tally(E0), lateFirst: first(L), earlyFirst: first(E0), endRun: { n: endRun, w: last.w === 0, sc: rs ? rs.sc : [0, 0] } };
    });
    // le jeu de confirmation : ton service juste après avoir breaké (même set), et le sien juste après t'avoir breaké
    var conf = { n: 0, held: 0, first: { n: 0, inn: 0 } }, reac = { n: 0, won: 0 };
    games.forEach(function (g, k) { var nx = games[k + 1]; if (!nx || nx.set !== g.set || nx.tb || g.tb) return;
      if (g.s === 1 && g.w === 0 && nx.s === 0) { conf.n++; if (nx.w === 0) conf.held++; nx.pts.forEach(function (p) { if (p.s === 0) { conf.first.n++; if (!p.sec) conf.first.inn++; } }); }
      if (g.s === 0 && g.w === 1 && nx.s === 1) { reac.n++; if (nx.w === 0) reac.won++; } });
    // tes points selon le score du set : devant d'au moins 2 jeux, à égalité (ou 1 jeu d'écart), mené d'au moins 2 jeux (hors tie-break)
    var stt = { ahead: [], level: [], behind: [] }; P.forEach(function (p) { if (p.tb) return; var d = p.g[0] - p.g[1]; (d >= 2 ? stt.ahead : d <= -2 ? stt.behind : stt.level).push(p); });
    var state = { ahead: tally(stt.ahead), level: tally(stt.level), behind: tally(stt.behind) };
    return {
      key: key, tbs: tbs, conf: conf, reac: reac, state: state,
      n: P.length, win: R.win, all: tally(P), srv: tally(srvP), ret: tally(retP),
      bp: { saved: tally(bpS), conv: tally(bpR) }, reb: reb, press: press, curve: curve, turn: turnOf(games, sets, R.win),
      held: { n: mine.length, won: held(mine) }, brk: { n: his.length, won: held(his) },
      first: { won: { n: f1w.length, held: held(f1w) }, lost: { n: f1l.length, held: held(f1l) } },
      hot: { srv: tally(srvP.filter(hot)), ret: tally(retP.filter(hot)) },
      sets: sets.map(function (x, i) { return { me: x.me, him: x.him, tb: !!x.tb, games: x.games, srv: bySet[i].srv, ret: bySet[i].ret }; }),
      run: run, runW: runW, rally: rallies(P, String(ev), evT)
    };
  }

  // Le score d'un point de ton service, rangé du plus calme au plus chaud
  function pressKey(p) {
    var a = p.sc[0], b = p.sc[1];
    if (p.bp) return "bp";
    if (a >= 3 && b >= 3) return "deuce";
    if (a === 2 && b === 2) return "t30";
    if (a === 0 && b === 0) return "zero";
    if (a > b) return "lead";
    if (b > a) return "behind";
    return null;
  }
  // Le tournant : dans le set qui a décidé du match, le break après lequel le vainqueur du set n'a plus été rejoint.
  // On note aussi si c'était le 1er jeu juste après un set (gagné ou perdu par toi).
  function turnOf(games, sets, win) {
    if (win == null || !sets.length) return null;
    var si = sets.length - 1; // le dernier set joué décide du match
    var G = games.filter(function (g) { return g.set === si && !g.tb; }); if (G.length < 3) return null;
    var sw = sets[si].me > sets[si].him ? 0 : 1, a = 0, b = 0, cand = null;
    G.forEach(function (g, i) {
      var level = sw === 0 ? a <= b : b <= a; // avant ce jeu, le futur vainqueur du set n'avait pas d'avance
      if (g.w === 0) a++; else b++;
      if (level && g.w === sw && g.s !== sw) cand = { set: si, i: i, g: sw === 0 ? [a - 1, b] : [a, b - 1], me: g.s === 0, w: sw, pt: g.pts[0].i };
      else if (level) cand = null;
    });
    if (!cand) return null;
    var prev = si > 0 ? (sets[si - 1].me > sets[si - 1].him ? "won" : "lost") : null;
    cand.first = cand.i === 0; cand.after = cand.first ? prev : null;
    return cand;
  }

  // 4.32.0 (Yann, 28/11) : le match saisi sur le téléphone au changement de côté, jeu par jeu.
  // G = { f: qui sert le 1er jeu (0 toi, 1 lui), fmt: un format de FMT (« 3 » = ancien nom du format 1), s: [{ g: "1011…" (1 = jeu gagné), tb: [toi, lui] }] }
  // Le tie-break d'un set compte comme un jeu du set (son score dans tb) ; le super tie-break est un set sans jeux (g "", tb).
  // Le service alterne à chaque jeu, tie-break compris. Un seul calcul pour l'écran en direct, Ace, la fiche et le bilan.
  function games(G) {
    if (!G || !G.s) return null;
    var srv = G.f ? 1 : 0, L = [], sets = [], cur = 0, F = fmtOf(G.fmt);
    G.s.forEach(function (st, si) {
      var a = 0, b = 0, g = String(st.g || "");
      for (var i = 0; i < g.length; i++) {
        var w = g.charAt(i) === "1", tb = a === F.t && b === F.t;
        L.push({ set: si, i: i, srv: tb ? -1 : srv, w: w, a: a, b: b, tb: tb });
        if (w) a++; else b++; srv = 1 - srv;
      }
      if (!g.length && st.tb) { srv = 1 - srv; }
      var me = g.length ? a : st.tb ? (st.tb[0] > st.tb[1] ? 1 : 0) : 0, him = g.length ? b : st.tb ? (st.tb[1] > st.tb[0] ? 1 : 0) : 0;
      sets.push({ me: me, him: him, tb: st.tb || null, stb: !g.length && !!st.tb });
    });
    var mine = L.filter(function (x) { return x.srv === 0; }), his = L.filter(function (x) { return x.srv === 1; });
    var tal = function (A, f) { var w = 0; A.forEach(function (x) { if (f(x)) w++; }); return [w, A.length]; };
    var held = tal(mine, function (x) { return x.w; }), brk = tal(his, function (x) { return x.w; });
    // le jeu d'après un break : ton service juste après l'avoir breaké (même set), et son service juste après qu'il t'a breaké
    var aft = [0, 0], aftH = [0, 0];
    L.forEach(function (x, k) { var n = L[k + 1]; if (!n || n.set !== x.set || n.tb) return;
      if (x.srv === 1 && x.w && n.srv === 0) { aft[1]++; if (n.w) aft[0]++; }
      if (x.srv === 0 && !x.w && n.srv === 1) { aftH[1]++; if (n.w) aftH[0]++; } });
    var firstG = [0, 0]; sets.forEach(function (st, si) { var f = L.filter(function (x) { return x.set === si; })[0]; if (f) { firstG[1]++; if (f.w) firstG[0]++; } });
    var run = function (w) { var best = { n: 0 }, c = 0, st = null; L.forEach(function (x) { if (x.w === w) { if (!c) st = x; c++; if (c > best.n) best = { n: c, set: st.set, a: st.a, b: st.b }; } else c = 0; }); return best; };
    var tbs = sets.filter(function (x) { return x.tb; }), tb = [tbs.filter(function (x) { return x.tb[0] > x.tb[1]; }).length, tbs.length];
    var won = sets.filter(function (x) { return x.me > x.him; }).length, lost = sets.filter(function (x) { return x.him > x.me; }).length;
    var curve = [0]; L.forEach(function (x) { curve.push(curve[curve.length - 1] + (x.w ? 1 : -1)); });
    // le tournant : dans le dernier set joué en jeux, la dernière égalité avant que le vainqueur du set ne s'échappe
    var turn = null;
    for (var si = sets.length - 1; si >= 0 && !turn; si--) {
      if (sets[si].stb) continue; var gs = L.filter(function (x) { return x.set === si; }), t = null;
      gs.forEach(function (x, k) { if (x.a === x.b && k > 0 && k < gs.length - 1) t = { set: si, k: L.indexOf(x), a: x.a, b: x.b }; });
      turn = t || (gs.length ? { set: si, k: L.indexOf(gs[0]), a: 0, b: 0 } : null);
    }
    var score = sets.map(function (x) { return x.stb ? x.tb[0] + "-" + x.tb[1] : x.me + "-" + x.him; }).join(" ");
    return { games: L, sets: sets, held: held, brk: brk, aft: aft, aftH: aftH, firstG: firstG, runW: run(true), runL: run(false), tb: tb, won: won, lost: lost, curve: curve, turn: turn, score: score, n: L.length };
  }
  // Où en est le match : qui sert le prochain jeu, le score du set en cours, et si le set ou le match est fini
  function gameState(G) {
    var A = games(G) || { games: [], sets: [] }, F = fmtOf(G.fmt);
    var st = G.s[G.s.length - 1] || { g: "" }, a = 0, b = 0, g = String(st.g || "");
    for (var i = 0; i < g.length; i++) { if (g.charAt(i) === "1") a++; else b++; }
    var setOver = st.tb && !g.length ? true : setDone(a, b, F);
    var sw = 0, sl = 0; A.sets.forEach(function (x, k) { if (k < G.s.length - 1 || setOver) { if (x.me > x.him) sw++; else if (x.him > x.me) sl++; } });
    var over = sw === 2 || sl === 2, next = (G.f ? 1 : 0); A.games.forEach(function () { next = 1 - next; });
    G.s.forEach(function (x) { if (!String(x.g || "").length && x.tb) next = 1 - next; });
    var stbNext = !over && setOver && !!F.sup && sw === 1 && sl === 1;
    return { a: setOver ? 0 : a, b: setOver ? 0 : b, set: setOver ? G.s.length : G.s.length - 1, setOver: setOver, sw: sw, sl: sl, over: over, next: next, tbNow: !setOver && a === F.t && b === F.t, pd: !!F.pd, stbNext: stbNext, A: A };
  }

  // 4.76 (Yann, 2/12) : le match compté à la montre, point par point, remis en jeux (G) : il s'ouvre dans la même fin de match
  // que le match en direct du téléphone. Le jeu pas fini (match arrêté) n'est pas compté.
  // Le score de départ d'un match repris par la montre : sets finis, jeux du set en cours, jeux joués (un tie-break compte pour un)
  function baseOf(bG) {
    var A = games(bG), st = gameState(bG), sets = [];
    A.sets.forEach(function (x, k) { if (k < bG.s.length - 1 || st.setOver) sets.push(x.stb ? { a: x.tb[0], b: x.tb[1] } : { a: x.me, b: x.him }); });
    var gi = A.games.length + A.sets.filter(function (x) { return x.stb; }).length;
    return { sets: sets, games: st.setOver ? [0, 0] : [st.a, st.b], gi: gi, n: A.games.length };
  }
  function toGames(ev, srv0, fmt, bG) {
    var R = replay(ev, srv0, fmt, bG), G = bG ? JSON.parse(JSON.stringify(bG)) : { f: srv0 ? 1 : 0, fmt: fmtId(fmt), s: [] }, cur = null;
    var flush = function () {
      if (!cur || cur.w == null) return;
      var st = G.s[cur.set] || (G.s[cur.set] = { g: "" });
      if (cur.sup) { st.g = ""; st.tb = [cur.a, cur.b]; return; }
      st.g += cur.w === 0 ? "1" : "0";
      if (cur.tb) st.tb = [cur.a, cur.b];
    };
    R.pts.forEach(function (p) {
      var key = p.set + "|" + (p.g[0] + p.g[1]) + "|" + (p.tb ? 1 : 0);
      if (!cur || cur.key !== key) { flush(); cur = { key: key, set: p.set, tb: p.tb, sup: p.sup, a: 0, b: 0, w: null }; }
      if (p.w === 0) cur.a++; else cur.b++;
      if (p.gw != null) cur.w = p.gw;
    });
    flush();
    for (var i = 0; i < G.s.length; i++) if (!G.s[i]) G.s[i] = { g: "" };
    return G;
  }


  // ===== 4.79.0 (Yann, maquette validée le 2/12) : ton ressenti au changement de côté, enfin utile =====
  // Les mêmes règles sur la montre (Engine.swift feelCue, recopiées mot pour mot) et sur le téléphone.
  // k : "t" dur, "f" à plat, "b" bien. o : { prev (ta touche au changement d'avant), me (tu sers ce jeu), a, b (jeux du set),
  // tight (score serré), behind (tu es mené), won, n, u ("points" ou "jeux" : ce que tu as gagné récemment), bpm, mins, il }.
  // Renvoie la carte d'Ace : { k, ey (le titre), t, s, m (sa tête), cl ("i", "g", "r") }.
  function unitOf(n, u) { return u === "jeux" ? (n > 1 ? "jeux" : "jeu") : (n > 1 ? "points" : "point"); }
  function feelCue(k, o) {
    o = o || {}; var il = o.il || "il", u = unitOf(o.won, o.u || "points"), hole = o.n >= 4 && o.won * 10 <= o.n * 4;
    if (k === "t") {
      if (o.prev === "t") return { k: k, ey: "Dur, encore", t: "On remet à zéro : ce jeu est un nouveau match.", s: "Un seul mot dans la tête : jambes. Tu bouges avant chaque " + (o.me ? "1re balle" : "retour") + ".", m: "concentree", cl: "i" };
      if (o.tight) return { k: k, ey: "Tu dis dur", t: "C'est la pression, normal à " + o.a + "-" + o.b + ".", s: "Souffle long, une seule cible, ta routine complète sur chaque point.", m: "concentree", cl: "i" };
      if (hole) return { k: k, ey: "Tu dis dur", t: o.won + " " + u + " sur " + o.n + " : un trou.", s: "Pas ton niveau. Ce jeu : " + (o.me ? "1re au corps, une balle de plus." : "retour au centre, profond."), m: "concentree", cl: "i" };
      return { k: k, ey: "Tu dis dur", t: "Ça accroche : c'est un match.", s: o.me ? "Tu sers : ta routine, 1re au corps." : "En retour : de la marge, au centre.", m: "concentree", cl: "i" };
    }
    if (k === "f") {
      var hm = o.mins >= 60 ? Math.floor(o.mins / 60) + " h " + String(o.mins % 60).padStart(2, "0") : (o.mins || 0) + " min";
      if (o.bpm >= 165 || o.mins >= 90) return { k: k, ey: "Tu dis à plat", t: (o.bpm >= 165 ? "Cardio à " + o.bpm + ", " : "") + hm + " de match.", s: "Bois 3 gorgées maintenant. 1re à 80 %, échanges courts.", m: "repos", cl: "r" };
      return { k: k, ey: "Tu dis à plat", t: "L'énergie, ça se fabrique.", s: "Petits sauts entre les points, regarde tes cordes, une intention par point.", m: "repos", cl: "r" };
    }
    if (o.behind) return { k: k, ey: "Tu dis bien", t: "Tu joues bien : c'est " + il + " qui prend ses points.", s: "Garde ton plan, ça va tourner.", m: "joie", cl: "g" };
    return { k: k, ey: "Tu dis bien", t: o.n >= 4 && o.won * 2 > o.n ? o.won + " " + u + " sur " + o.n + ", tu es dedans." : "Tu es dedans.", s: "Le piège, c'est relâcher. Même cible qu'à 30-30, même à 30-0.", m: "joie", cl: "g" };
  }
  // Au changement d'après : ce qui a suivi ta touche (le reste de la carte, c'est la consigne du moment)
  function feelFollow(k, won, n, u) {
    if (!n) return null; var ok = won * 2 >= n, w = { t: "dur", f: "à plat", b: "bien" }[k];
    var t = won + " " + unitOf(won, u || "points") + " sur " + n + (k === "t" ? (ok ? ". Ta routine marche." : ". On garde la routine.") : k === "f" ? (ok ? ". Ça tient." : ". Bois encore, raccourcis les points.") : (ok ? ". Tu restes dedans." : ". On resserre : même routine."));
    return { k: k, ey: "Depuis ton « " + w + " »", t: t, ok: ok };
  }
  // Une touche « k|set|a-b » (le score du set au changement ; à la fin d'un set, le score du set fini)
  function feelRead(x) { var p = String(x).split("|"), sc = String(p[2] || "0-0").split("-"); return { k: p[0], set: (+p[1] || 1) - 1, a: +sc[0] || 0, b: +sc[1] || 0, sc: p[2] || "" }; }
  function setEnd(a, b, F) { return setDone(a, b, F || FMT.full); }
  // Après le match : chaque touche, ce que tu as gagné juste avant et juste après. Montre : les points des 2 jeux d'avant et d'après ;
  // téléphone (jeux seulement) : les 4 jeux d'avant et d'après. tot = tout le match, pour comparer.
  function feelAfter(fl, m) {
    if (!fl || !fl.length) return null;
    var units = [], u;
    if (m.wev && m.wev.length) { u = "points"; replay(m.wev, m.wsrv || 0, m.wfmt || "full", m.wbase).pts.forEach(function (p) { if (!p.sup) units.push({ set: p.set, g: p.g[0] + p.g[1], w: p.w === 0 }); }); }
    else if (m.gl) { u = "jeux"; var A = games(m.gl); if (!A) return null; A.games.forEach(function (g) { if (!g.tb) units.push({ set: g.set, g: g.a + g.b, w: !!g.w }); }); }
    else return null;
    var span = u === "points" ? 2 : 4, cnt = function (f) { var x = units.filter(f); return { won: x.filter(function (y) { return y.w; }).length, n: x.length }; };
    var Fm = fmtOf(m.wev && m.wev.length ? m.wfmt : m.gl && m.gl.fmt);
    var rows = fl.map(function (x) {
      var r = feelRead(x), end = setEnd(r.a, r.b, Fm), si = end ? r.set + 1 : r.set, g0 = end ? 0 : r.a + r.b;
      var aft = cnt(function (y) { return y.set === si && y.g >= g0 && y.g < g0 + span; });
      var bef = end ? cnt(function (y) { return y.set === r.set && y.g >= r.a + r.b - span; }) : cnt(function (y) { return y.set === r.set && y.g >= g0 - span && y.g < g0; });
      return { k: r.k, set: r.set, sc: r.sc, aft: aft, bef: bef };
    }).filter(function (r) { return r.aft.n; });
    return rows.length ? { u: u, span: span, rows: rows, tot: cnt(function () { return true; }) } : null;
  }

  // 4.83 (Yann, 2/12) : ton service jeu par jeu, pour voir s'il baisse en plein match (écran du téléphone qui suit la montre, et Ace).
  // Jeux de service finis, hors tie-break. « Avant » = tous les jeux d'avant les 2 derniers. Même règle dans Engine.swift (serveDrop) : à garder identiques.
  function srvTrend(ev, srv0, fmt, bG) {
    if (!ev || srv0 == null) return null;
    var R = replay(ev, srv0, fmt || "full", bG), G = [], cur = null;
    R.pts.forEach(function (p) {
      if (p.s !== 0 || p.tb) { cur = null; return; }
      var key = p.set + "|" + (p.g[0] + p.g[1]);
      if (!cur || cur.key !== key) { cur = { key: key, set: p.set, no: p.g[0] + p.g[1] + 1, pts: 0, fi: 0, won: 0, df: 0, w: null }; G.push(cur); }
      cur.pts++; if (!p.sec) cur.fi++; if (p.w === 0) cur.won++; if (p.df) cur.df++;
      if (p.gw != null) cur.w = p.gw;
    });
    G = G.filter(function (g) { return g.w != null; });
    var sum = function (A) { var o = { pts: 0, fi: 0, won: 0, df: 0, n: A.length }; A.forEach(function (g) { o.pts += g.pts; o.fi += g.fi; o.won += g.won; o.df += g.df; }); return o; };
    var last = G.length >= 4 ? sum(G.slice(-2)) : null, before = G.length >= 4 ? sum(G.slice(0, -2)) : null, drop = null;
    if (last && before.pts >= 8 && last.pts >= 6) {
      var p1 = function (o) { return Math.round(o.fi * 100 / o.pts); }, pw = function (o) { return Math.round(o.won * 100 / o.pts); };
      if (p1(before) - p1(last) >= 20) drop = "first"; else if (pw(before) - pw(last) >= 25) drop = "won";
    }
    var dfAt = null; G.forEach(function (g) { if (g.df && dfAt == null) dfAt = g; });
    return { games: G, all: sum(G), last: last, before: before, drop: drop, dfFirst: dfAt ? { set: dfAt.set, no: dfAt.no } : null };
  }

  // 4.103.0 (Yann, 5/12) : le geste → de la montre compte un SERVICE GAGNANT (pas d'échange) ; le rond « Ace ? » qui suit dit
  // si la balle n'a pas été touchée : « 12a » dans how. « q » = la question a été posée dans ce match : sans lui, on ne sait pas
  // (anciens matchs) et on rend null. { me, him } = aces de chacun, parmi ses services gagnants.
  function acesOf(ev, srv0, fmt, how, bG) {
    if (!ev || srv0 == null || !how || how.indexOf("q") < 0) return null;
    var H = {}; how.forEach(function (x) { var m = /^(\d+)a$/.exec(String(x)); if (m) H[+m[1]] = 1; });
    var o = { me: 0, him: 0 };
    replay(ev, srv0, fmt || "full", bG).pts.forEach(function (p) { if (p.ace && H[p.i]) o[p.s === 0 ? "me" : "him"]++; });
    return o;
  }
  var api = { FMT: FMT, FMT_ORDER: FMT_ORDER, fmtId: fmtId, fmtOf: fmtOf, setDone: setDone, replay: replay, read: read, acesOf: acesOf, pressKey: pressKey, games: games, gameState: gameState, toGames: toGames, baseOf: baseOf, feelCue: feelCue, feelFollow: feelFollow, feelRead: feelRead, feelAfter: feelAfter, srvTrend: srvTrend };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MonteePlay = api;
})(this);
