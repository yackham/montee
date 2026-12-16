import Foundation

// Montée · Apple Watch — le score, point par point.
// Un match = une liste d'événements (point pour moi, point pour lui, faute au service).
// Tout l'état (score, serveur, 2e balle, stats de service) se recalcule en rejouant la liste :
// annuler, c'est simplement retirer le dernier événement.

enum Ev: String, Codable { case me = "m", him = "l", fault = "f", ace = "a" }

struct SetScore: Codable, Equatable {
    var a: Int          // mes jeux (ou mes points de super tie-break)
    var b: Int
    var tb: Int? = nil  // points du perdant au tie-break, ex. 7-6(4)
    var sup: Bool = false
}

/// Stats d'un joueur quand il sert
struct ServeStats: Codable, Equatable {
    var pts = 0       // points joués à son service
    var firstIn = 0   // 1res balles passées
    var firstWon = 0  // points gagnés derrière la 1re
    var secPts = 0    // points joués sur 2e balle
    var secWon = 0    // points gagnés derrière la 2e
    var df = 0        // doubles fautes
    var games = 0     // jeux de service joués
    var held = 0      // jeux de service gagnés
    var bpFaced = 0   // balles de break à sauver (sur son service)
    var bpSaved = 0   // … sauvées
    var aces1: Int? = nil  // 3.35 : aces / services gagnants sur 1re balle (mode avancé)
    var aces2: Int? = nil  // … sur 2e balle
}

/// Le prochain point compte plus que les autres
struct Importance: Equatable {
    var level: Int     // 1 balle de break, 2 balle de set, 3 balle de match
    var mine: Bool     // c'est toi qui peux conclure
    var label: String {
        switch level {
        case 3: return mine ? "Balle de match" : "Balle de match à sauver"
        case 2: return mine ? "Balle de set" : "Balle de set à sauver"
        default: return mine ? "Balle de break" : "Balle de break à sauver"
        }
    }
}

/// 4.166.0 (Yann, 16/12) : les 7 formats FFT (Règlements sportifs 2026, art. 9-1). Mêmes valeurs que FMT dans web/play.js : à garder identiques.
/// n = jeux pour gagner un set (2 d'écart), t = jeu décisif à t-t, pd = point décisif à 40-40, sup = 3e set en super jeu décisif à 10.
struct MFmt: Equatable { let id: String; let no: Int; let n: Int; let t: Int; let pd: Bool; let sup: Bool; let l: String; let s: String }
let MFMTS: [MFmt] = [
    MFmt(id: "f4", no: 4, n: 6, t: 6, pd: true, sup: true, l: "2 sets à 6 jeux · point décisif", s: "Super jeu décisif au 3e"),
    MFmt(id: "stb", no: 2, n: 6, t: 6, pd: false, sup: true, l: "2 sets à 6 jeux · avantages", s: "Super jeu décisif au 3e"),
    MFmt(id: "full", no: 1, n: 6, t: 6, pd: false, sup: false, l: "3 sets à 6 jeux", s: "Avantages"),
    MFmt(id: "f3", no: 3, n: 4, t: 4, pd: true, sup: true, l: "2 sets à 4 jeux · point décisif", s: "Jeu décisif à 4-4, super jeu décisif au 3e"),
    MFmt(id: "f6", no: 6, n: 4, t: 3, pd: true, sup: true, l: "2 sets à 4 jeux · point décisif", s: "Jeu décisif à 3-3, super jeu décisif au 3e"),
    MFmt(id: "f5", no: 5, n: 3, t: 2, pd: true, sup: true, l: "2 sets à 3 jeux · point décisif", s: "Jeu décisif à 2-2, super jeu décisif au 3e"),
    MFmt(id: "f7", no: 7, n: 5, t: 4, pd: true, sup: true, l: "2 sets à 5 jeux · point décisif", s: "Jeu décisif à 4-4, super jeu décisif au 3e"),
]
/// « ? » (3e set pas encore choisi), « 3 » (ancien nom côté téléphone) ou inconnu = format 1
func mfmt(_ id: String?) -> MFmt { MFMTS.first { $0.id == id } ?? MFMTS[2] }
/// Le set est-il fini à a-b ? (jeu décisif compris : t+1 à t)
func setDone(_ a: Int, _ b: Int, _ F: MFmt) -> Bool { (max(a, b) >= F.n && abs(a - b) >= 2) || (a + b == 2 * F.t + 1 && max(a, b) == F.t + 1) }
/// Les formats où l'on peut encore choisir le 3e set en cours de match (sets à 6 jeux avec avantages)
func thirdSwitchable(_ id: String) -> Bool { id == "full" || id == "stb" || id == "?" }

struct MatchState {
    var sets: [SetScore] = []
    var games = [0, 0]
    var pts = [0, 0]
    var inTB = false
    var superTB = false
    var tbFirst = 0
    var gi = 0              // jeux joués depuis le début (un tie-break compte pour un)
    var second = false      // 2e balle en cours
    var winner: Int? = nil  // 0 = moi, 1 = lui
    var change = false      // changement de côté après le dernier événement
    var rest = 0            // secondes de repos
    var setBreak = false
    var stats = [ServeStats(), ServeStats()]
    var last = ""           // dernière action, pour le bouton Annuler
    var server = 0
    /// 4.79 : chaque point joué, dans l'ordre : qui l'a gagné (0 = toi) et le jeu où il s'est joué (gi), pour ton ressenti
    var plog: [Int] = []
    var pgi: [Int] = []
    /// 4.166 : le format du match (jeux par set, jeu décisif, point décisif)
    var F: MFmt = mfmt("full")

    /// 4.68 (Yann, 1/12) : 3-3 au tie-break, 5-5 au super tie-break : le moment où les tie-breaks basculent (même seuil que l'analyse de l'iPhone)
    var tbReset: Bool { inTB && winner == nil && pts[0] == pts[1] && pts[0] == (superTB ? 5 : 3) }

    var setsWon: [Int] { [sets.filter { $0.a > $0.b }.count, sets.filter { $0.b > $0.a }.count] }
    /// 4.86 : les jeux du set en cours, dans l'ordre : 0 = gagné par toi, 1 = par lui, nil = inconnu (jeux saisis au téléphone avant la reprise)
    var setGames: [Int?] {
        let n = games[0] + games[1], start = gi - n
        return (0..<max(0, n)).map { k in
            let g = start + k
            guard let i = pgi.lastIndex(of: g), i < plog.count else { return nil }
            return plog[i]
        }
    }

    /// Balle de break : le relanceur mène dans un jeu normal (30-40, 15-40, 0-40, avantage)
    var isBreakPoint: Bool {
        guard !inTB, winner == nil else { return false }
        let r = 1 - server
        return pts[r] >= 3 && (pts[r] > pts[server] || (F.pd && pts[server] == 3))
    }

    /// Ce point ferait gagner le set à w ?
    func setPoint(_ w: Int) -> Bool {
        if inTB {
            let t = superTB ? 10 : 7, a = pts[w] + 1, b = pts[1 - w]
            return a >= t && a - b >= 2
        }
        guard pts[w] >= 3 && (pts[w] > pts[1 - w] || (F.pd && pts[1 - w] == 3)) else { return false }
        var g = games; g[w] += 1
        return setDone(g[0], g[1], F)
    }

    /// Le prochain point important (match > set > break), vu de ton côté
    var importance: Importance? {
        guard winner == nil else { return nil }
        for w in [0, 1] where setPoint(w) {
            let match = superTB || setsWon[w] == 1
            return Importance(level: match ? 3 : 2, mine: w == 0)
        }
        if isBreakPoint { return Importance(level: 1, mine: server == 1) }
        return nil
    }

    /// 4.166 : 40-40 en point décisif : le point suivant fait le jeu (le relanceur choisit son côté)
    var decidingPoint: Bool { F.pd && !inTB && winner == nil && pts[0] == 3 && pts[1] == 3 }

    /// Points du jeu en cours, à afficher (0, 15, 30, 40, AV)
    func pointText(_ who: Int) -> String {
        if inTB { return "\(pts[who])" }
        let me = pts[who], ot = pts[1 - who]
        if me >= 3 && ot >= 3 {
            if me == ot { return "40" }
            return me > ot ? "AV" : "40"
        }
        return ["0", "15", "30", "40"][min(me, 3)]
    }

    /// Score pour Montée, ex. « 6-4 3-6 10-7 » ou « 7-6(4) 6-3 »
    var scoreText: String {
        sets.map { s in
            if s.sup { return "\(s.a)-\(s.b)" }
            return "\(s.a)-\(s.b)" + (s.tb != nil ? "(\(s.tb!))" : "")
        }.joined(separator: " ")
    }
}

func serverFor(_ gi: Int, _ srv0: Int) -> Int { gi % 2 == 0 ? srv0 : 1 - srv0 }

/// 4.83 (lot 2) : les jeux saisis sur l'iPhone avant que la montre reprenne le match (même format que l'app : un caractère par jeu,
/// « 1 » gagné, « 0 » perdu ; tb = score du tie-break ; set sans jeux + tb = super tie-break). Même lecture que MonteePlay.baseOf (play.js).
struct GSet: Codable, Equatable { var g: String; var tb: [Int]? = nil }
struct GBase: Codable, Equatable { var f: Int; var fmt: String; var s: [GSet] }
func baseState(_ b: GBase) -> (sets: [SetScore], games: [Int], gi: Int) {
    var sets: [SetScore] = [], cur = [0, 0], gi = 0
    let F = mfmt(b.fmt)
    for (i, st) in b.s.enumerated() {
        var a = 0, c = 0
        for ch in st.g { if ch == "1" { a += 1 } else { c += 1 } }
        gi += st.g.count
        let stb = st.g.isEmpty && st.tb != nil
        if stb { gi += 1 }
        let over = stb || setDone(a, c, F)
        if over {
            if stb, let t = st.tb, t.count == 2 { sets.append(SetScore(a: t[0], b: t[1], tb: nil, sup: true)) }
            else if a + c == 2 * F.t + 1, let t = st.tb, t.count == 2 { sets.append(SetScore(a: a, b: c, tb: min(t[0], t[1]), sup: false)) }
            else { sets.append(SetScore(a: a, b: c)) }
        } else if i == b.s.count - 1 { cur = [a, c] }
    }
    return (sets, cur, gi)
}

func replay(srv0: Int, fmt: String, ev: [Ev], base: GBase? = nil) -> MatchState {
    var M = MatchState()
    let F = mfmt(fmt)
    M.F = F
    M.server = srv0
    if let b = base { let B = baseState(b); M.sets = B.sets; M.games = B.games; M.gi = B.gi }

    func currentServer() -> Int {
        if M.inTB {
            let n = M.pts[0] + M.pts[1]
            let k = n == 0 ? 0 : (n + 1) / 2
            return k % 2 == 0 ? M.tbFirst : 1 - M.tbFirst
        }
        return serverFor(M.gi, srv0)
    }

    func point(_ w: Int, server s: Int) {
        if M.inTB {
            M.pts[w] += 1
            let target = M.superTB ? 10 : 7
            let a = M.pts[0], b = M.pts[1]
            if max(a, b) >= target && abs(a - b) >= 2 {
                if M.superTB {
                    M.sets.append(SetScore(a: a, b: b, tb: nil, sup: true))
                } else {
                    M.sets.append(SetScore(a: a > b ? F.t + 1 : F.t, b: a > b ? F.t : F.t + 1, tb: min(a, b), sup: false))
                }
                M.inTB = false; M.superTB = false
                M.gi += 1; M.games = [0, 0]; M.pts = [0, 0]
                M.change = true; M.setBreak = true; M.rest = 120
            } else if (a + b) % 6 == 0 {
                M.change = true; M.rest = 0
            }
        } else {
            M.pts[w] += 1
            if M.pts[w] >= 4 && (M.pts[w] - M.pts[1 - w] >= 2 || F.pd) { // point décisif : à 40-40, le point suivant fait le jeu
                M.stats[s].games += 1
                if w == s { M.stats[s].held += 1 }
                M.games[w] += 1; M.gi += 1; M.pts = [0, 0]
                let g = M.games, tot = g[0] + g[1]
                if setDone(g[0], g[1], F) {
                    M.sets.append(SetScore(a: g[0], b: g[1]))
                    M.games = [0, 0]
                    // 4.7 : pause de fin de set à chaque set (120 s, règle ITF), même sans changement de côté : c'est là qu'Ace parle du set
                    M.change = true; M.setBreak = true; M.rest = 120
                } else if g[0] == F.t && g[1] == F.t {
                    M.inTB = true; M.superTB = false; M.tbFirst = serverFor(M.gi, srv0)
                    M.change = true; M.rest = 25   // 4.73 (Yann, 2/12) : à 6-6, Ace dit comment aborder le tie-break (25 s, reprise toute seule)
                } else if tot % 2 == 1 {
                    M.change = true; M.rest = tot == 1 ? 0 : 90
                }
            }
        }
        let won = M.setsWon
        if won[0] == 2 || won[1] == 2 { M.winner = won[0] == 2 ? 0 : 1; M.change = false; return }
        if !M.inTB && won[0] == 1 && won[1] == 1 && F.sup && M.games == [0, 0] && M.sets.count == 2 {
            M.inTB = true; M.superTB = true; M.tbFirst = serverFor(M.gi, srv0)
        }
    }

    for e in ev {
        if M.winner != nil { break }
        M.change = false; M.rest = 0; M.setBreak = false
        let s = currentServer()
        M.server = s
        switch e {
        case .fault:
            if !M.second {
                M.second = true
                M.last = "Faute"
            } else {
                // Double faute : point au relanceur
                if M.isBreakPoint { M.stats[s].bpFaced += 1 }
                M.stats[s].pts += 1; M.stats[s].secPts += 1; M.stats[s].df += 1
                M.second = false
                M.last = "Double faute"
                M.plog.append(1 - s); M.pgi.append(M.gi)
                point(1 - s, server: s)
            }
        case .me, .him:
            let w = e == .me ? 0 : 1
            if M.isBreakPoint { M.stats[s].bpFaced += 1; if w == s { M.stats[s].bpSaved += 1 } }
            M.stats[s].pts += 1
            if M.second {
                M.stats[s].secPts += 1
                if w == s { M.stats[s].secWon += 1 }
            } else {
                M.stats[s].firstIn += 1
                if w == s { M.stats[s].firstWon += 1 }
            }
            M.second = false
            M.last = w == 0 ? "Point Moi" : "Point Lui"
            M.plog.append(w); M.pgi.append(M.gi)
            point(w, server: s)
        case .ace:
            // Service gagnant (ace ou non : voir Live.how « Na ») : point au serveur, compté sur 1re ou 2e balle
            if M.isBreakPoint { M.stats[s].bpFaced += 1; M.stats[s].bpSaved += 1 }
            M.stats[s].pts += 1
            if M.second {
                M.stats[s].secPts += 1; M.stats[s].secWon += 1
                M.stats[s].aces2 = (M.stats[s].aces2 ?? 0) + 1
            } else {
                M.stats[s].firstIn += 1; M.stats[s].firstWon += 1
                M.stats[s].aces1 = (M.stats[s].aces1 ?? 0) + 1
            }
            M.second = false
            M.last = "Service gagnant"
            M.plog.append(s); M.pgi.append(M.gi)
            point(s, server: s)
        }
    }
    M.server = currentServer()
    return M
}

/// Une phrase au changement de côté, tirée des chiffres du match (rien de générique)
func changeLine(_ M: MatchState) -> String? {
    let me = M.stats[0], him = M.stats[1]
    func pct(_ a: Int, _ b: Int) -> Int { b == 0 ? 0 : Int((Double(a) * 100 / Double(b)).rounded()) }
    if him.df >= 2 && him.df > me.df {
        return "Sa 2e balle craque : \(him.df) doubles fautes. Avance d'un pas en retour."
    }
    if me.df >= 2 && me.df > him.df {
        return "\(me.df) doubles fautes pour toi : sur la 2e, vise le centre du carré."
    }
    if me.pts >= 8 && pct(me.firstIn, me.pts) < 55 {
        return "Ta 1re balle passe à \(pct(me.firstIn, me.pts)) % : assure-la, quitte à ralentir."
    }
    if him.games >= 2 && him.held < him.games {
        return "Tu l'as breaké \(him.games - him.held) fois sur \(him.games) jeux de service."
    }
    if me.games >= 2 && me.held == me.games {
        return "Tu as tenu tous tes jeux de service (\(me.held) sur \(me.games))."
    }
    return nil
}


// MARK: - 3.42 : coaching au changement de côté

/// Une carte du changement de côté : une consigne du plan (« MAINTENANT ») ou un chiffre du match (« CE QUE DIT TA MONTRE »)
struct Cue: Codable, Equatable { let id: String; let fromWatch: Bool; let t: String; let s: String; let prio: Int }

/// Qui a gagné les derniers jeux : > 0 = toi (nombre de jeux d'affilée), < 0 = lui
func gameStreak(srv0: Int, fmt: String, ev: [Ev], base: GBase? = nil) -> Int {
    var winners: [Int] = [], prevTotal = 0
    if base != nil { let M0 = replay(srv0: srv0, fmt: fmt, ev: [], base: base); prevTotal = M0.sets.reduce(0) { $0 + $1.a + $1.b } + M0.games[0] + M0.games[1] } // 4.83 : les jeux du téléphone ne comptent pas comme un jeu qui vient de finir
    var k = 0
    while k < ev.count {
        k += 1
        let M = replay(srv0: srv0, fmt: fmt, ev: Array(ev.prefix(k)), base: base)
        let total = M.sets.reduce(0) { $0 + $1.a + $1.b } + M.games[0] + M.games[1]
        if total > prevTotal {
            // le jeu qui vient de finir : celui dont le compteur a monté
            let prev = replay(srv0: srv0, fmt: fmt, ev: Array(ev.prefix(k - 1)), base: base)
            let a0 = prev.sets.reduce(0) { $0 + $1.a } + prev.games[0], a1 = M.sets.reduce(0) { $0 + $1.a } + M.games[0]
            winners.append(a1 > a0 ? 0 : 1)
            prevTotal = total
        }
    }
    guard let last = winners.last else { return 0 }
    var n = 0
    for w in winners.reversed() { if w == last { n += 1 } else { break } }
    return last == 0 ? n : -n
}

/// 4.83 (Yann, 2/12) : ton service baisse-t-il ? Mêmes règles que MonteePlay.srvTrend (web/play.js) : à garder identiques.
/// Tes jeux de service finis (hors tie-break) ; les 2 derniers contre tous ceux d'avant (au moins 4 jeux, 8 points avant, 6 points dans les 2 derniers).
/// « first » : la 1re balle perd 20 points de % ou plus ; sinon « won » : les points gagnés à ton service perdent 25 points de % ou plus.
struct ServeDrop { let kind: String; let lastPct: Int; let beforePct: Int; let lastWon: Int; let lastPts: Int }
func serveDrop(srv0: Int, fmt: String, ev: [Ev], base: GBase? = nil) -> ServeDrop? {
    guard !ev.isEmpty else { return nil }
    var games: [(fi: Int, pts: Int, won: Int)] = []
    var snap = ServeStats(), gi = base == nil ? 0 : replay(srv0: srv0, fmt: fmt, ev: [], base: base).gi
    for k in 1...ev.count {
        let M = replay(srv0: srv0, fmt: fmt, ev: Array(ev.prefix(k)), base: base)
        if M.gi != gi {
            let s = M.stats[0]
            if s.games > snap.games {
                games.append((s.firstIn - snap.firstIn, s.pts - snap.pts, (s.firstWon + s.secWon) - (snap.firstWon + snap.secWon)))
            }
            snap = s; gi = M.gi
        }
        if M.winner != nil { break }
    }
    guard games.count >= 4 else { return nil }
    let last = games.suffix(2), before = games.dropLast(2)
    let lp = last.reduce(0) { $0 + $1.pts }, lf = last.reduce(0) { $0 + $1.fi }, lw = last.reduce(0) { $0 + $1.won }
    let bp = before.reduce(0) { $0 + $1.pts }, bf = before.reduce(0) { $0 + $1.fi }, bw = before.reduce(0) { $0 + $1.won }
    guard bp >= 8, lp >= 6 else { return nil }
    func pct(_ a: Int, _ b: Int) -> Int { Int((Double(a) * 100 / Double(b)).rounded()) }
    if pct(bf, bp) - pct(lf, lp) >= 20 { return ServeDrop(kind: "first", lastPct: pct(lf, lp), beforePct: pct(bf, bp), lastWon: lw, lastPts: lp) }
    if pct(bw, bp) - pct(lw, lp) >= 25 { return ServeDrop(kind: "won", lastPct: pct(lw, lp), beforePct: pct(bw, bp), lastWon: lw, lastPts: lp) }
    return nil
}

/// Les cartes possibles à ce moment du match, la plus utile d'abord.
/// 3.42.2 : les chiffres du match passent avant les consignes génériques ; une consigne du plan
/// ne remonte que si le moment s'y prête (5-5, début de match, set décisif…).
/// 4.87.0 : les points perdus d'affilée juste avant (plog = qui a gagné chaque point, dans l'ordre)
func lostRun(_ M: MatchState) -> Int { var n = 0; for w in M.plog.reversed() { if w == 1 { n += 1 } else { break } }; return n }

/// 4.107.0 (Yann, 6/12 : « souvent les mêmes conseils, pas adapté au score ») : les conseils par situation de score,
/// validés un par un (44 Oui), recopiés mot pour mot de web/app.js (MD_SIT). Un id par phrase : pickCue ne redit jamais une carte déjà vue.
let MD_SIT: [String: [String]] = [
    "debut-mene": ["Il est chaud, toi pas encore. Allonge l'échange : 3 balles au centre avant de chercher l'angle.", "Le début de set ne dit rien. Ce qui compte : tenir ton prochain service. 1re balle au corps, une cible.", "Respire entre les points, 2 grandes expirations. Tu as démarré trop vite, pas trop mal."],
    "debut-mene2": ["Recule d'un pas sur sa 1re balle : tu remets en jeu, c'est tout ce qu'on demande.", "Sur sa 2e balle, avance d'un pas et vise le centre, long. Il doit sentir que tu es là."],
    "debut-mene3": ["C'est le moment où l'autre se réveille. Garde ton plan, il va forcer : laisse-le faire les fautes.", "Ton prochain service vaut le double : il confirme le break. 1re balle d'abord, pas d'ace à chercher.", "Ne te mets pas à gérer. Joue le prochain point comme à 0-0."],
    "serre": ["À ce score, le premier qui donne des points perd. 1re balle à 80 %, et remets tout dans le court.", "Sur son service : un seul objectif, retourner long au centre. Le break vient souvent d'une faute de sa part.", "Ta routine entre les points, toujours la même : raquette dans la main gauche, regard sur les cordes, souffle. Le score attendra."],
    "setbreak-up": ["Il n'a plus rien à perdre, il va taper plus fort. Laisse-lui le risque : de la marge, de la longueur.", "Le match n'est pas fini, mais il est à toi. Un jeu de service à la fois : celui-là, puis le suivant.", "Si tu sens que tu te crispes : joue plus haut au-dessus du filet. La balle lente, c'est lui qui doit la finir."],
    "setbreak-down": ["Ce qui se passe ne marche pas : change une seule chose. Plus de balles hautes sur son revers, ou monte sur la 1re balle courte.", "Oublie le score, vise un jeu : son prochain service. Retour long au centre, et tu fais jouer un coup de plus.", "Il va peut-être se relâcher en pensant que c'est fini. Sois là quand ça arrive : chaque balle dans le court."],
    "apres-set-perdu": ["Le 1er jeu donne le ton : tiens-le, et c'est lui qui se demande si tu reviens.", "Repense à tes jeux gagnés : tu les as pris comment ? Refais exactement ça.", "Bouteille d'eau, serviette, 20 secondes. On repart à 0-0."],
    "apres-set-gagne": ["C'est souvent là qu'on lâche 2 jeux sans s'en rendre compte. Les 3 premiers jeux, joue-les à fond.", "C'est lui qui doit changer quelque chose. Toi, même plan, même rythme.", "Le relâchement après un set gagné, tout le monde l'a. Ta parade : ta routine, même au 1er point."],
    "service-lu": ["Il anticipe ton côté. Sur les points importants, sers au corps : c'est le plus dur à attaquer.", "Mieux vaut une 1re à 80 % qui passe qu'une 2e balle attaquée. Ralentis ta 1re.", "Varie l'ordre : au T, au corps, large. Ne sers jamais deux fois de suite au même endroit à 30-30."],
    "debreak": ["Ça arrive à tout le monde, c'est le jeu le plus piégeux. Tu as déjà pris son service une fois : tu sais faire.", "Le score est revenu à égalité, pas lui. Retour long au centre : il est aussi nerveux que toi.", "La prochaine fois que tu breakes : 1re balle au corps et une balle de plus dans l'échange. Pas de coup gagnant."],
    "remonte": ["Ce que tu fais depuis 3 jeux marche : surtout, ne change rien.", "C'est lui qui doute maintenant. Fais-le jouer, il va chercher à finir trop vite.", "Garde la même vitesse entre les points. Ni plus vite parce que ça va bien, ni plus lent."],
    "sert-match": ["Le jeu le plus dur du match, tout le monde le sait. 1re balle à 80 %, cible au corps.", "Pense au premier point, pas au dernier. 15-0, puis on voit.", "Si le bras se crispe : souffle long avant de lancer la balle, et sers un peu plus lent."],
    "il-sert-match": ["C'est lui qui a la pression. Toi, rien à perdre : avance en retour et remets tout dans le court.", "Beaucoup de joueurs ratent leur 1re balle à ce moment-là. Sur sa 2e, avance d'un pas et vise le centre.", "Fais-le jouer chaque point : c'est à lui de le finir, pas à toi de le perdre."],
    "set-decisif": ["Le 3e set, c'est souvent la tête et les jambes. Bois, mange quelque chose, et prends ton temps entre les points.", "Repense au set que tu as gagné : qu'est-ce qui marchait ? C'est le plan pour ce set.", "Les 3 premiers jeux décident beaucoup. Joue-les comme une balle de set."],
    "tient-tout": ["Change quelque chose en retour : un pas en arrière sur sa 1re, un pas dans le court sur sa 2e.", "Vise ses pieds en retour, pas les lignes. Une balle basse et longue le gêne plus qu'un retour gagnant raté.", "Tiens les tiens : à 5-5 ou au tie-break, un seul point de retour suffit."]
]
func sitFem(_ x: String, _ her: Bool) -> String {
    guard her else { return x }
    var y = x
    for (a, b) in [("\\bIl\\b", "Elle"), ("\\bil\\b", "elle"), ("\\blui\\b", "elle"), ("-le\\b", "-la"), ("\\ble gêne\\b", "la gêne")] { y = y.replacingOccurrences(of: a, with: b, options: .regularExpression) }
    return y
}

func coachCues(_ M: MatchState, plan: [WStep], streak: Int = 0, her: Bool = false, drop: ServeDrop? = nil, rt: [String]? = nil, run: Int = 0) -> [Cue] {
    let Il = her ? "Elle" : "Il", le = her ? "la" : "le"
    let me = M.stats[0], him = M.stats[1]
    func pct(_ a: Int, _ b: Int) -> Int { b == 0 ? 0 : Int((Double(a) * 100 / Double(b)).rounded()) }
    var out: [Cue] = []
    let a = M.games[0], b = M.games[1], setNo = M.sets.count + 1
    // --- 4.7 : la fin d'un set (Yann : « animer Ace pour le retour au combat après un set perdu »)
    if M.setBreak, let last = M.sets.last, a == 0, b == 0 {
        let lost = last.b > last.a
        if lost {
            let s: String
            if me.games >= 2 && me.held * 10 >= me.games * 6 { s = "Tu as tenu \(me.held) jeux de service sur \(me.games) : ton service tient, garde ton plan." }
            else if him.df >= 2 { s = "Sa 2e balle craque (\(him.df) doubles fautes) : avance d'un pas en retour." }
            else { s = "Nouveau set, tout repart à zéro. Ton 1er jeu de service compte double : 1re au corps, une balle de plus." }
            out.append(Cue(id: "set-lost", fromWatch: true, t: "On repart !", s: s, prio: 20))
        } else {
            out.append(Cue(id: "set-won", fromWatch: true, t: M.setsWon[0] == 1 && M.setsWon[1] == 0 ? "Un set à zéro !" : "Set gagné !",
                           s: me.pts >= 12 && pct(me.firstIn, me.pts) >= 60 ? "\(pct(me.firstIn, me.pts)) % de 1res balles : continue comme ça." : "Même plan, même rythme. \(Il) va réagir.", prio: 20))
        }
    }
    // --- 4.76 (audit montre) : mêmes mots que l'Ace du téléphone (mdCue) pour les mêmes moments
    // --- 4.73 (Yann, 2/12) : avant le tie-break et le super tie-break, la phrase d'Ace (même idée que sur le téléphone)
    if M.inTB && M.pts == [0, 0] {
        if M.superTB { out.append(Cue(id: "stb-go", fromWatch: false, t: "Super tie-break", s: "Tout repart à zéro. Premier à 10, 2 points d'écart : 1res balles sûres, de la marge, fais-\(le) jouer.", prio: 40)) }
        else { out.append(Cue(id: "tb-go", fromWatch: false, t: "Tie-break", s: "Chaque point compte double. 1res balles sûres, de la marge, fais-\(le) jouer.", prio: 40)) }
    }
    // --- 4.68 : le reset du 3-3 au tie-break (le changement de côté tombe pile à 3-3)
    if M.tbReset {
        out.append(Cue(id: "tb-reset", fromWatch: false, t: "Reset du 3-3", s: "15 secondes, ta routine : respire, tes cordes, ta cible. Puis 1re balle au corps.", prio: 30))
    }
    // --- 4.87.0 (Yann, 3/12, maquette validée) : après une série de points perdus, TA routine (ton geste, ton mot), choisie sur l'iPhone
    if let r = rt, r.count >= 2, run >= 3 {
        out.append(Cue(id: "rt-reset", fromWatch: false, t: "\(r[0]). \(r[1]).", s: "\(run) points de suite pour \(her ? "elle" : "lui"). Ton geste, ton mot, puis 1re balle au centre.", prio: 13))
    }
    // --- Le moment du match
    if streak <= -3 {
        out.append(Cue(id: "m-lost", fromWatch: true, t: "Casse son rythme", s: "\(Il) enchaîne \(-streak) jeux. Prends ton temps entre les points, 1re balle au centre, fais-\(le) jouer un coup de plus.", prio: 11))
    } else if streak >= 3 {
        out.append(Cue(id: "m-won", fromWatch: true, t: "Ne change rien", s: "\(streak) jeux d'affilée pour toi. Même plan, même rythme : c'est \(her ? "elle" : "lui") qui doit trouver une solution.", prio: 8))
    }
    if !M.inTB && a == 5 && b <= 4 && M.server == 0 {
        out.append(Cue(id: "m-sfs", fromWatch: false, t: "Tu sers pour le set", s: "1re balle, du poids. Pas de risque inutile : ta routine, une cible simple.", prio: 12))
    }
    if !M.inTB && b == 5 && a <= 4 && M.server == 1 {
        out.append(Cue(id: "m-rfs", fromWatch: false, t: "\(Il) sert pour le set", s: "Rien à perdre. Avance en retour et fais-\(le) jouer.", prio: 12))
    }
    // --- Ton service
    // 4.83 : il baisse sur tes 2 derniers jeux de service (le téléphone qui suit le match affiche la même carte)
    if let d = drop {
        if d.kind == "first" { out.append(Cue(id: "s-drop", fromWatch: true, t: "Ton service baisse", s: "1re balle à \(d.lastPct) % sur tes 2 derniers jeux, \(d.beforePct) % avant. Moins fort, plus haut, au corps.", prio: 10)) }
        else { out.append(Cue(id: "s-drop", fromWatch: true, t: "Ton service baisse", s: "\(d.lastWon) points sur \(d.lastPts) à ton service sur tes 2 derniers jeux, \(d.beforePct) % avant. Une 1re balle de plus, au corps, et fais-\(le) jouer.", prio: 10)) }
    }
    if me.games >= 3 && me.held == me.games && me.pts >= 12 && pct(me.firstWon, max(1, me.firstIn)) >= 70 {
        out.append(Cue(id: "s-strong", fromWatch: true, t: "Ton service fait mal", s: "\(me.held) jeux sur \(me.games), \(pct(me.firstWon, me.firstIn)) % derrière ta 1re. Continue à servir long.", prio: 7))
    }
    if me.pts >= 12 && pct(me.firstIn, me.pts) < 55 {
        out.append(Cue(id: "s-first", fromWatch: true, t: "Plus de 1res balles", s: "Ta 1re passe à \(pct(me.firstIn, me.pts)) %. Ralentis un peu.", prio: 9))
    }
    if me.secPts >= 8 && pct(me.secWon, me.secPts) < 40 {
        out.append(Cue(id: "s-sec", fromWatch: true, t: "Ta 2e balle prend cher", s: "\(me.secWon) points sur \(me.secPts). Plus de 1res.", prio: 9))
    }
    if me.df >= 3 && me.df > him.df {
        out.append(Cue(id: "s-df", fromWatch: true, t: "Sécurise ta 2e", s: "\(me.df) doubles fautes : vise le centre du carré, avec effet.", prio: 9))
    }
    if me.games >= 3 && me.games - me.held >= 2 {
        out.append(Cue(id: "s-broken", fromWatch: true, t: "\(Il) lit ton service", s: "Breaké \(me.games - me.held) fois sur \(me.games). Varie : au corps, dans le T, slice large. Et une 1re balle de plus.", prio: 9))
    }
    // --- Son service, ton retour
    if him.games >= 3 && him.held == him.games && pct(him.firstWon, max(1, him.firstIn)) >= 72 {
        out.append(Cue(id: "r-wall", fromWatch: true, t: "Recule en retour", s: "\(Il) gagne \(pct(him.firstWon, him.firstIn)) % derrière sa 1re. Bloque, remets en jeu long.", prio: 8))
    }
    if him.secPts >= 8 && pct(him.secWon, him.secPts) < 45 {
        out.append(Cue(id: "r-sec", fromWatch: true, t: "Attaque sa 2e balle", s: "\(Il) n'en gagne que \(him.secWon) sur \(him.secPts). Avance d'un pas.", prio: 9))
    }
    if him.df >= 3 && him.df > me.df {
        out.append(Cue(id: "r-df", fromWatch: true, t: "Sa 2e balle craque", s: "\(him.df) doubles fautes. Mets-lui la pression en retour.", prio: 7))
    }
    if him.bpFaced >= 4 && pct(him.bpFaced - him.bpSaved, him.bpFaced) <= 30 {
        out.append(Cue(id: "r-bp", fromWatch: true, t: "Tes balles de break", s: "\(him.bpFaced - him.bpSaved) converties sur \(him.bpFaced). Sur la prochaine, retour long au centre.", prio: 8))
    }
    if him.games >= 3 && him.games - him.held >= 2 {
        out.append(Cue(id: "r-break", fromWatch: true, t: "Ton retour fait mal", s: "Tu l'as breaké \(him.games - him.held) fois. Garde la même position en retour, et remets en jeu long.", prio: 6))
    }
    if me.bpFaced >= 4 && pct(me.bpSaved, me.bpFaced) >= 70 {
        out.append(Cue(id: "m-clutch", fromWatch: true, t: "Solide sous pression", s: "\(me.bpSaved) balles de break sauvées sur \(me.bpFaced). Fais-toi confiance.", prio: 5))
    }
    // --- 4.107.0 : la situation de score du moment, avec les phrases validées (une carte par phrase, jamais deux fois la même)
    func sit(_ k: String, _ t: String, _ p: Int) { for (i, x) in (MD_SIT[k] ?? []).enumerated() { out.append(Cue(id: "sit-\(k)-\(i)", fromWatch: false, t: sitFem(t, her), s: sitFem(x, her), prio: p - i)) } }
    let sw = M.setsWon[0], sl = M.setsWon[1], closes = { (x: Int, y: Int) in setDone(x + 1, y, M.F) }
    if M.setBreak && a == 0 && b == 0 {
        if sw == 1 && sl == 1 { sit("set-decisif", "Un set partout", 21) }
        else if let last = M.sets.last { sit(last.a > last.b ? "apres-set-gagne" : "apres-set-perdu", last.a > last.b ? "Set gagné \(last.a)-\(last.b)" : "On repart", 19) }
    }
    if !M.inTB {
        if sw == 1 && M.server == 0 && closes(a, b) { sit("sert-match", "Tu sers pour le match", 16) }
        if sl == 1 && M.server == 1 && closes(b, a) { sit("il-sert-match", "\(Il) sert pour le match", 16) }
        if a + b == 2 && b == 2 { sit(M.server == 0 ? "debut-mene" : "debut-mene2", "Mené 0-2", 14) }
        if a + b == 2 && a == 2 { sit("debut-mene3", "Bon départ, 2-0", 14) }
        if streak >= 3 && b - (a - streak) >= 2 && a <= b + 1 { sit("remonte", "\(streak) jeux de suite", 14) }
        if a == b && a >= 4 { sit("serre", "\(a)-\(b), ça se serre", 14) }
    }
    if me.games >= 3 && me.games - me.held >= 2 { sit("service-lu", "\(Il) lit ton service", 9) }
    if him.games >= 3 && him.held == him.games { sit("tient-tout", "\(Il) tient tout", 8) }
    // --- Le plan, seulement quand le moment s'y prête (sinon en bas de pile)
    let tight = !M.inTB && a >= 4 && b >= 4, early = setNo == 1 && a + b <= 3
    let decider = setNo >= 3 || (M.setsWon[0] == 1 && M.setsWon[1] == 1)
    // 3.56 : le plan complet arrive (3 mots, moments, plan B, tes objectifs) : les 3 premiers comme avant,
    // le plan B seulement quand tu es mené de 3 jeux dans le set, un objectif par changement (à tour de rôle)
    let main = plan.filter { ($0.th ?? "") != "obj" && ($0.th ?? "") != "planb" }
    for st in plan where (st.th ?? "") == "planb" {
        if !M.inTB && b - a >= 3 { out.append(Cue(id: st.id, fromWatch: true, t: "Plan B", s: st.s ?? "", prio: 13)) }
    }
    for st in plan where (st.th ?? "") == "obj" {
        out.append(Cue(id: st.id, fromWatch: false, t: st.t, s: st.s ?? "", prio: 6))
    }
    for (i, st) in main.enumerated() {
        let th = st.th ?? ""
        var p = max(0, 3 - i)
        if st.id == "c-mental" { p = M.setsWon[1] > M.setsWon[0] ? 10 : 0 } // ton profil : « après un set perdu »
        else if th == "mental" || st.id.contains("clutch") { p = tight ? 10 : 1 }
        else if th == "start" { p = early ? 10 : 0 }
        else if th == "physique" { p = decider ? 10 : 2 }
        else if th == "retour" || th == "service" { p = 2 }
        out.append(Cue(id: st.id, fromWatch: false, t: st.t, s: st.s ?? "", prio: p))
    }
    return out.sorted { $0.prio > $1.prio }
}


// MARK: - 4.79.0 (Yann, maquette validée le 2/12) : ton ressenti au changement de côté, enfin utile
// Les règles de web/play.js (feelCue, feelFollow), recopiées mot pour mot : la montre et le téléphone disent la même chose.

/// La carte d'Ace qui répond à ta touche (ou qui dit ce qui l'a suivie) : k « t » dur, « f » à plat, « b » bien
struct FeelCue: Equatable { let k: String; let ey: String; let t: String; let s: String; let m: String; let ok: Bool }

func feelUnit(_ n: Int, _ u: String) -> String { u == "jeux" ? (n > 1 ? "jeux" : "jeu") : (n > 1 ? "points" : "point") }

/// Les points gagnés depuis le jeu `fromGi` (les 2 derniers jeux : M.gi - 2)
func pointsSince(_ M: MatchState, fromGi g: Int) -> (won: Int, n: Int) {
    var w = 0, n = 0
    for (i, x) in M.pgi.enumerated() where x >= g { n += 1; if M.plog[i] == 0 { w += 1 } }
    return (w, n)
}

func feelCue(_ k: String, prev: String?, me: Bool, a: Int, b: Int, tight: Bool, behind: Bool, won: Int, n: Int, u: String = "points", bpm: Int, mins: Int, il: String) -> FeelCue {
    let un = feelUnit(won, u), hole = n >= 4 && won * 10 <= n * 4
    if k == "t" {
        if prev == "t" { return FeelCue(k: k, ey: "Dur, encore", t: "On remet à zéro : ce jeu est un nouveau match.", s: "Un seul mot dans la tête : jambes. Tu bouges avant chaque " + (me ? "1re balle" : "retour") + ".", m: "concentree", ok: false) }
        if tight { return FeelCue(k: k, ey: "Tu dis dur", t: "C'est la pression, normal à \(a)-\(b).", s: "Souffle long, une seule cible, ta routine complète sur chaque point.", m: "concentree", ok: false) }
        if hole { return FeelCue(k: k, ey: "Tu dis dur", t: "\(won) \(un) sur \(n) : un trou.", s: "Pas ton niveau. Ce jeu : " + (me ? "1re au corps, une balle de plus." : "retour au centre, profond."), m: "concentree", ok: false) }
        return FeelCue(k: k, ey: "Tu dis dur", t: "Ça accroche : c'est un match.", s: me ? "Tu sers : ta routine, 1re au corps." : "En retour : de la marge, au centre.", m: "concentree", ok: false)
    }
    if k == "f" {
        let hm = mins >= 60 ? "\(mins / 60) h " + String(format: "%02d", mins % 60) : "\(mins) min"
        if bpm >= 165 || mins >= 90 { return FeelCue(k: k, ey: "Tu dis à plat", t: (bpm >= 165 ? "Cardio à \(bpm), " : "") + hm + " de match.", s: "Bois 3 gorgées maintenant. 1re à 80 %, échanges courts.", m: "repos", ok: false) }
        return FeelCue(k: k, ey: "Tu dis à plat", t: "L'énergie, ça se fabrique.", s: "Petits sauts entre les points, regarde tes cordes, une intention par point.", m: "repos", ok: false)
    }
    if behind { return FeelCue(k: k, ey: "Tu dis bien", t: "Tu joues bien : c'est \(il) qui prend ses points.", s: "Garde ton plan, ça va tourner.", m: "joie", ok: true) }
    return FeelCue(k: k, ey: "Tu dis bien", t: n >= 4 && won * 2 > n ? "\(won) \(un) sur \(n), tu es dedans." : "Tu es dedans.", s: "Le piège, c'est relâcher. Même cible qu'à 30-30, même à 30-0.", m: "joie", ok: true)
}

/// Au changement d'après : ce qui a suivi ta touche (la consigne, c'est celle du moment : s vide)
func feelFollow(_ k: String, won: Int, n: Int, u: String = "points") -> FeelCue? {
    guard n > 0 else { return nil }
    let ok = won * 2 >= n, w = k == "t" ? "dur" : k == "f" ? "à plat" : "bien"
    let end: String
    if k == "t" { end = ok ? ". Ta routine marche." : ". On garde la routine." }
    else if k == "f" { end = ok ? ". Ça tient." : ". Bois encore, raccourcis les points." }
    else { end = ok ? ". Tu restes dedans." : ". On resserre : même routine." }
    return FeelCue(k: k, ey: "Depuis ton « " + w + " »", t: "\(won) " + feelUnit(won, u) + " sur \(n)" + end, s: "", m: ok ? "joie" : "concentree", ok: ok)
}

/// 4.148 (Yann, 10/12, maquette « Les têtes d'Ace » validée) : Ace surgit 3 s, avec une vibration, après l'écran du point
struct AcePop: Equatable { var k: String; var t: String; var s: String }

/// Le moment d'Ace après ce point, ou rien. Jamais pendant un changement de côté (Ace parle déjà sur cet écran),
/// jamais deux fois de suite le même, au moins 3 points entre deux (sauf une balle de set ou de match qui arrive).
func acePopFor(_ M: MatchState, plan: [WStep], her: Bool, rt: [String]?, lastN: Int?, lastK: String?, lastGi: Int? = nil, setCount: Int = 0, fightSet: Int?) -> AcePop? {
    guard M.winner == nil, !(M.change && M.rest > 0) else { return nil }
    let Il = her ? "Elle" : "Il"
    func step(_ id: String) -> WStep? { plan.first { $0.id == id } }
    var c: AcePop? = nil
    if let imp = M.importance {
        if imp.mine && imp.level >= 2 { c = AcePop(k: "finish", t: "Finis-le", s: (imp.level == 3 ? "Balle de match." : "Balle de set.") + " Même cible, geste complet.") }
        else if !imp.mine { c = AcePop(k: "respire", t: "Respire", s: (imp.level == 3 ? "Balle de match à sauver. " : imp.level == 2 ? "Balle de set à sauver. " : "") + "Une balle de plus. \(Il) doit la gagner.") }
        else { c = AcePop(k: "now", t: "Maintenant", s: "Balle de break. Sur sa 2e, avance d'un pas.") }
    } else if M.tbReset {
        c = AcePop(k: "reset", t: "Reset", s: "3 partout. 15 secondes : tes cordes, une cible.")
    } else if lostRun(M) == 3 {
        if let r = rt, r.count >= 2 { c = AcePop(k: "reset", t: "Reset", s: "\(r[0]). « \(r[1]) ».") }
        else { c = AcePop(k: "reset", t: "Reset", s: "15 secondes. Tes cordes. Une cible.") }
    } else if !M.inTB && M.pts == [2, 2] {
        if M.server == 0 {
            let t = step("a-jeu1")?.t.replacingOccurrences(of: ", 2 premiers jeux", with: "")
            c = AcePop(k: "focus", t: "Focus", s: t.map { $0 + ". Ta cible du brief." } ?? "1re balle, une cible. Pas d'ace à chercher.")
        } else {
            c = AcePop(k: "focus", t: "Focus", s: "Retour long, au centre. Fais-\(her ? "la" : "le") jouer.")
        }
    } else if !M.inTB && M.pts == [0, 0] && M.games[1] - M.games[0] >= 3 && fightSet != M.sets.count {
        c = AcePop(k: "fight", t: "Bats-toi", s: step("a-planb")?.s ?? "Change une seule chose : plus haut, plus long.")
    } else if M.pts == [0, 0] && (M.inTB || (M.games[0] == M.games[1] && M.games[0] >= 4)) {
        c = AcePop(k: "one", t: "Un à la fois", s: M.inTB ? "Tie-break. Un point, puis le suivant." : "\(M.games[0])-\(M.games[1]). Rien n'est joué. Un point, puis le suivant.")
    }
    guard let p = c else { return nil }
    // Yann (10/12 : « pas toutes les 17 secondes, sinon ça perd de son intérêt ») : 2 fois par set au plus (une 3e pour une
    // balle de set ou de match), jamais deux fois dans le même jeu, au moins 8 points entre deux. Une balle de set ou de match qui arrive passe plus vite (3 points), jamais deux fois la même.
    let urgent = M.importance.map { $0.level >= 2 } ?? false
    if setCount >= (urgent ? 3 : 2) { return nil }
    if let ln = lastN {
        let gap = M.plog.count - ln
        if urgent { if gap < 3 || p.k == lastK { return nil } }
        else if gap < 8 || lastGi == M.gi { return nil }
    }
    return p
}
