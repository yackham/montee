import Foundation
import WatchKit
import WidgetKit

/// Préparation du match (retenue d'une fois sur l'autre)
final class Draft: ObservableObject {
    static let shared = Draft()
    @Published var hom: Bool { didSet { UserDefaults.standard.set(hom, forKey: "montee.hom") } }
    @Published var fmt: String { didSet { UserDefaults.standard.set(fmt, forKey: "montee.fmt") } }
    /// 3.34 : façon de compter : false = simple (Moi / Lui), true = avancé (gestes, fautes, aces)
    @Published var adv: Bool { didSet { UserDefaults.standard.set(adv, forKey: "montee.adv") } }
    /// 4.68 : « Comment ? » après chaque point (coup gagnant, faute directe) ; s'éteint dans ••• pendant le match
    @Published var howOn: Bool { didSet { UserDefaults.standard.set(howOn, forKey: "montee.how") } }
    /// 4.148 (Yann, 10/12, maquette validée) : Ace surgit 3 s aux moments clés des points (30-30, balles de break, de set, de match…).
    /// Activé, il remplace les rappels discrets du score (« Respire », « Reset · 15 s ») ; coupé, la montre fait comme avant
    @Published var aceOn: Bool { didSet { UserDefaults.standard.set(aceOn, forKey: "montee.acePts") } }
    /// L'iPhone a changé le réglage : il s'applique (un changement fait sur la montre tient jusqu'au prochain changement sur l'iPhone)
    func syncAce(_ v: Bool) {
        let u = UserDefaults.standard
        if (u.object(forKey: "montee.acePtsPh") as? Bool) != v { u.set(v, forKey: "montee.acePtsPh"); aceOn = v }
    }
    /// Ouvert depuis la complication « Lancer un match »
    @Published var openSetup = false
    init() {
        let u = UserDefaults.standard
        hom = (u.object(forKey: "montee.hom") as? Bool) ?? true
        fmt = u.string(forKey: "montee.fmt") ?? "full"
        adv = u.bool(forKey: "montee.adv")
        howOn = (u.object(forKey: "montee.how") as? Bool) ?? true
        aceOn = (u.object(forKey: "montee.acePts") as? Bool) ?? true
    }
}

/// Match en cours, sauvegardé à chaque point (rien ne se perd si l'app est relancée)
struct Live: Codable {
    var oid: String
    var name: String
    var rank: String
    var hom: Bool
    var fmt: String
    var srv0: Int
    var ev: [Ev] = []
    /// 3.53 : l'heure de chaque événement (secondes depuis t0), pour poser le score sur la courbe cardio
    var evT: [Int]? = nil
    var t0 = Date()
    var t1: Date? = nil
    var forced: Int? = nil     // résultat choisi si le match s'arrête avant la fin (0 = victoire, 1 = défaite)
    var ab: Bool? = nil        // 4.77 : arrêté par un abandon (le score part avec « ab. »)
    var sent = false
    var changeAt: Date? = nil
    var changeSeen = -1
    var free = false           // ce match utilise le match offert du mois
    // 3.35 : pause (le chrono s'arrête aussi)
    var pausedAt: Date? = nil
    var pausedTotal: Double? = nil
    // 3.42 : coaching au changement de côté (Montée+ ou match offert)
    var plan: [WStep]? = nil
    var cueGi: Int? = nil
    var cueId: String? = nil
    var cueN: [String: Int]? = nil
    var cueCache: Cue? = nil
    /// 4.68 (Yann, 1/12) : ton ressenti au changement de côté (« t » tendu, « b » bien, « f » fatigué) : « k|set|jeux », envoyé à l'iPhone pour Ace
    var feel: [String]? = nil
    /// 4.79 : le jeu (gi) de chaque touche de ressenti, par « |set|jeux », pour savoir ce qui l'a suivie
    var feelG: [String: Int]? = nil
    /// 4.68 (Yann, 1/12, maquette 2 validée) : comment le point s'est joué, « indice dans ev » + « w » (coup gagnant du gagnant du point)
    /// ou « f » (faute directe de celui qui le perd). Rien touché en 3 s = faute provoquée, rien n'est noté.
    /// 4.103 : « 12a » = le service gagnant du point 12 était un ace ; « q » = la question « Ace ? » a été posée dans ce match.
    var how: [String]? = nil
    var howAsk: Int? = nil      // le point dont on demande « Comment ? » (écran plein, 3 s)
    var howDone: String? = nil  // le choix qui vient d'être fait (« Noté », une demi-seconde)
    /// 4.76 (Yann, 2/12) : « F » contre une joueuse : « ELLE », « elle sert »… partout pendant le match
    var sx: String? = nil
    /// 4.83 (lot 2) : match lancé sur l'iPhone puis repris ici : les jeux saisis sur l'iPhone (les points repartent de ce score), et l'identifiant du suivi de l'iPhone
    var base: GBase? = nil
    var from: Double? = nil
    /// 4.148 : la dernière apparition d'Ace pendant les points : après combien de points joués, laquelle, et le set de « Bats-toi »
    var popN: Int? = nil
    var popK: String? = nil
    var popSet: Int? = nil
    var popGi: Int? = nil
    /// « set|nombre » : combien de fois Ace est apparu dans ce set
    var popCnt: String? = nil
}


/// 4.76 : l'adversaire est une joueuse
func isHer(_ sx: String?) -> Bool { (sx ?? "").uppercased().hasPrefix("F") }
/// 4.76 : le mot qui va avec l'adversaire (« lui » ou « elle », « le » ou « la »…)
func hw(_ her: Bool, _ m: String, _ f: String) -> String { her ? f : m }

/// Échauffement avant le match : la séance Santé tourne déjà, le serveur se choisit à la fin
struct WarmUp: Codable {
    var opp: WOpp
    var hom: Bool
    var fmt: String
    var t0 = Date()
    /// 3.55 : échauffement guidé lancé depuis l'iPhone (4 étapes, une vibration à chaque changement)
    var guided: Bool? = nil
}

/// 3.55 : les 4 étapes de l'échauffement guidé (mêmes durées que l'iPhone), en secondes
let WARM_STEPS: [(t: String, s: String, d: Int)] = [
    // 4.151.3 (Yann, 10/12) : seul, avant l'échauffement avec l'adversaire (mêmes étapes que l'iPhone, WARM)
    ("Cardio", "Footing léger, pas chassés, genoux.", 120),
    ("Mobilité", "Épaules, hanches, chevilles, buste.", 120),
    ("Shadow", "Sans balle, petits pas. Puis 3 sprints.", 180),
    ("Ta phrase", "Puis 3 respirations lentes.", 60)
]
/// Étape en cours (WARM_STEPS.count = terminé) et secondes restantes dans l'étape
func warmStep(_ elapsed: Int) -> (k: Int, left: Int) {
    var acc = 0
    for (i, x) in WARM_STEPS.enumerated() {
        if elapsed < acc + x.d { return (i, acc + x.d - elapsed) }
        acc += x.d
    }
    return (WARM_STEPS.count, 0)
}

/// Ce que l'iPhone reçoit à la fin du match
struct OutStats: Codable { var me: ServeStats; var him: ServeStats }
struct OutHR: Codable { var avg: Double; var max: Double }
struct OutMatch: Codable {
    var oid: String?
    var name: String
    var rank: String
    var hom: Bool
    var fmt: String
    var result: String
    var score: String
    var minutes: Int
    var date: String
    var serve: OutStats
    var hr: OutHR?
    var kcal: Double?
    var ev: String
    /// 3.53 : secondes depuis le début, une par caractère de `ev` ; début du match (ms) ; FC max utilisée pour les zones
    var evT: [Int]? = nil
    var t0: Double? = nil
    var maxHR: Double? = nil
    /// 3.47 : qui a servi en premier (0 = toi) : l'iPhone rejoue le match point par point (doubles fautes, balles de break)
    var srv0: Int? = nil
    /// 4.68 : ton ressenti aux changements de côté (voir Live.feel)
    var feel: [String]? = nil
    /// 4.68 : comment les points se sont joués (voir Live.how)
    var how: [String]? = nil
    /// 4.83 (lot 2) : repris de l'iPhone : les jeux d'avant la reprise, et le suivi de l'iPhone qu'il remplace
    var gbase: GBase? = nil
    var gfrom: Double? = nil
}

final class MatchVM: ObservableObject {
    /// 4.76 : le match en cours se joue contre une joueuse
    var her: Bool { isHer(live?.sx) }
    static let shared = MatchVM()
    @Published var live: Live?
    @Published var warmup: WarmUp?
    /// 4.77 (Yann, maquette validée le 2/12) : un match reporté (pluie, nuit) attend sur l'accueil, rien n'est enregistré
    @Published var parked: Live?
    /// 4.148 : Ace qui surgit pendant les points (3 s)
    @Published var pop: AcePop? = nil
    private let pkey = "montee.parked"
    private let key = "montee.live"
    private let wkey = "montee.warmup"

    init() {
        if let d = UserDefaults.standard.data(forKey: pkey), let p = try? JSONDecoder().decode(Live.self, from: d) { parked = p }
        if let d = UserDefaults.standard.data(forKey: key), let l = try? JSONDecoder().decode(Live.self, from: d) {
            live = l
            if l.t1 == nil { DispatchQueue.main.async { Workout.shared.start() } }
        } else if let d = UserDefaults.standard.data(forKey: wkey), let w = try? JSONDecoder().decode(WarmUp.self, from: d) {
            warmup = w
            DispatchQueue.main.async { Workout.shared.start(); self.scheduleWarmBuzz() }
        }
    }

    private func saveWarm() {
        if let w = warmup, let d = try? JSONEncoder().encode(w) { UserDefaults.standard.set(d, forKey: wkey) }
        else { UserDefaults.standard.removeObject(forKey: wkey) }
    }

    /// Échauffement : la séance Tennis démarre (cardio, calories), le match n'est pas encore compté
    func beginWarmup(opp: WOpp, hom: Bool, fmt: String, guided: Bool = false) {
        warmup = WarmUp(opp: opp, hom: hom, fmt: fmt, guided: guided ? true : nil)
        saveWarm()
        Workout.shared.start()
        buzz(.start)
        scheduleWarmBuzz()
    }

    /// 3.55 : l'iPhone précise l'adversaire après coup (la montre a pu s'ouvrir avant de recevoir le message)
    func setWarmOpp(_ opp: WOpp) {
        guard var w = warmup else { return }
        w.opp = opp
        if let h = opp.hom { w.hom = h }
        warmup = w
        saveWarm()
    }

    /// 3.55 : une vibration à chaque étape, même poignet baissé (la séance Santé garde l'app active)
    private func scheduleWarmBuzz() {
        guard let w = warmup, w.guided == true else { return }
        let t0 = w.t0
        var acc = 0
        for (i, x) in WARM_STEPS.enumerated() {
            acc += x.d
            let at = t0.addingTimeInterval(TimeInterval(acc)).timeIntervalSinceNow
            guard at > 0 else { continue }
            let last = i == WARM_STEPS.count - 1
            DispatchQueue.main.asyncAfter(deadline: .now() + at) { [weak self] in
                guard let self = self, self.live == nil, let cur = self.warmup, cur.t0 == t0 else { return }
                self.buzz(last ? .success : .directionUp)
                if last { DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { WKInterfaceDevice.current().play(.success) } }
            }
        }
    }

    func cancelWarmup() {
        Workout.shared.end(save: false)
        warmup = nil
        saveWarm()
    }

    var state: MatchState {
        guard let l = live else { return MatchState() }
        return replay(srv0: l.srv0, fmt: l.fmt, ev: l.ev, base: l.base)
    }

    /// 3.36 : le format du 3e set se choisit à 1 set partout (fmt « ? » = pas encore choisi, joué comme un set classique)
    var needsThird: Bool {
        guard let l = live, l.fmt == "?", l.t1 == nil, l.forced == nil else { return false }
        let M = state
        return M.winner == nil && M.sets.count == 2 && M.setsWon == [1, 1]
    }
    /// Le 3e set a commencé (ou va commencer) : on peut en changer le format depuis le menu
    var thirdReached: Bool {
        let M = state
        guard M.sets.count >= 2 else { return false }
        let w0 = M.sets[0].a > M.sets[0].b, w1 = M.sets[1].a > M.sets[1].b
        return w0 != w1
    }
    func setThird(_ f: String) {
        guard var l = live, l.fmt != f else { return }
        l.fmt = f
        live = l
        save()
        buzz(.click)
    }

    var showChange: Bool {
        guard let l = live else { return false }
        let M = state
        return M.change && M.rest > 0 && l.changeSeen != l.ev.count
    }

    var paused: Bool { live?.pausedAt != nil }
    /// Temps de jeu en secondes, pauses retirées
    func playedSeconds(_ now: Date = Date()) -> Double {
        guard let l = live else { return 0 }
        let end = l.t1 ?? l.pausedAt ?? now
        return max(0, end.timeIntervalSince(l.t0) - (l.pausedTotal ?? 0))
    }
    /// Pause / reprise : la séance Santé et le chrono du match
    func togglePause() {
        guard var l = live, l.t1 == nil else { return }
        if let p = l.pausedAt {
            l.pausedTotal = (l.pausedTotal ?? 0) + Date().timeIntervalSince(p)
            l.pausedAt = nil
            Workout.shared.resume()
        } else {
            l.pausedAt = Date()
            Workout.shared.pause()
        }
        live = l
        save()
        buzz(.click)
    }

    func elapsed(_ now: Date = Date()) -> String {
        guard live != nil else { return "" }
        let s = Int(playedSeconds(now))
        return s >= 3600 ? String(format: "%d:%02d:%02d", s / 3600, (s % 3600) / 60, s % 60) : String(format: "%d:%02d", s / 60, s % 60)
    }

    private func save() {
        if let l = live, let d = try? JSONEncoder().encode(l) { UserDefaults.standard.set(d, forKey: key) }
        else { UserDefaults.standard.removeObject(forKey: key) }
        shareScore()
        pushLive()
    }

    /// 4.83 (Yann, 2/12, option B) : chaque point part tout de suite vers l'iPhone, qui suit le match en direct (écran du coach,
    /// écran verrouillé). Les points tels que la montre les garde ; l'iPhone fait les chiffres avec son propre calcul (play.js).
    private func pushLive() {
        guard let l = live else { PhoneLink.shared.sendLive(nil); return }
        let M = state
        let over = l.t1 != nil || l.forced != nil || l.sent || M.winner != nil
        let fmt = l.fmt == "?" ? "full" : mfmt(l.fmt).id
        var d: [String: Any] = ["k": l.t0.timeIntervalSince1970 * 1000, "name": l.name, "rank": l.rank, "fmt": fmt, "srv0": l.srv0,
                                "ev": l.ev.map { $0.rawValue }.joined(), "pts": [M.pointText(0), M.pointText(1)], "srvMe": M.server == 0,
                                "chg": !over && showChange, "over": over]
        if let s = l.sx { d["sx"] = s }
        if let h = l.how, !h.isEmpty { d["how"] = h }
        if let f = l.feel, !f.isEmpty { d["feel"] = f }
        if l.pausedAt != nil { d["pause"] = true }
        let w = Workout.shared
        if w.avg > 0 { d["hr"] = ["avg": w.avg, "max": w.maxBpm] }
        if !over && showChange, let c = cue(M) { d["cue"] = ["id": c.id, "t": c.t, "s": c.s] }
        if let b = l.base, let bd = try? JSONEncoder().encode(b), let bo = try? JSONSerialization.jsonObject(with: bd) { d["base"] = bo }
        if let f = l.from { d["from"] = f }
        // l'écran verrouillé de l'iPhone (même structure que MonteeMatchAttributes) : sets finis, puis le set en cours
        var me = M.sets.map { $0.a }, him = M.sets.map { $0.b }
        if !over || M.games[0] + M.games[1] > 0 { me.append(M.games[0]); him.append(M.games[1]) }
        let setNo = M.sets.count + 1
        let setName = setNo == 1 ? "1er set" : "\(setNo)e set"
        let ptsNow = M.pointText(0) + "-" + M.pointText(1)
        var setLab = (M.superTB ? "Super tie-break" : setName) + " · " + ptsNow
        if over { setLab = M.winner == 0 ? "Match gagné" : "Match terminé" }
        var tip = "En direct de ta montre"
        if let c = d["cue"] as? [String: String], let t = c["t"] { tip = t }
        let la: [String: Any] = ["opp": l.name, "rank": l.rank, "title": "En direct de ta montre", "me": me, "him": him, "cur": max(0, me.count - 1),
                   "serveMe": M.server == 0, "setLab": setLab, "tip": tip, "over": over]
        d["la"] = la
        PhoneLink.shared.sendLive(d)
    }

    /// Score pour la complication « Score en direct »
    private func shareScore() {
        var dict: [String: Any] = ["on": false, "me": "", "him": "", "sets": "", "srvMe": false]
        if let l = live, l.t1 == nil, l.forced == nil {
            let M = state
            var sets = M.scoreText
            if M.games[0] + M.games[1] > 0 || sets.isEmpty { sets += (sets.isEmpty ? "" : " ") + "\(M.games[0])-\(M.games[1])" }
            dict = ["on": true, "me": M.pointText(0), "him": M.pointText(1), "sets": sets, "srvMe": M.server == 0, "her": isHer(l.sx)]
        }
        if let d = try? JSONSerialization.data(withJSONObject: dict) { sharedDefaults?.set(d, forKey: "montee.liveScore") }
        WidgetCenter.shared.reloadTimelines(ofKind: "MonteeLive")
    }

    private func buzz(_ t: WKHapticType) { WKInterfaceDevice.current().play(t) }

    /// Balle de break : double tape (vers le haut pour toi, vers le bas à sauver) ; set ou match : appuyé
    private func buzzImportant(_ i: Importance) {
        let t: WKHapticType = i.level >= 2 ? .notification : (i.mine ? .directionUp : .directionDown)
        for k in 0..<2 {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.45 + Double(k) * 0.3) { WKInterfaceDevice.current().play(t) }
        }
    }

    /// 4.83 (lot 2, Yann 2/12) : reprendre ici le match suivi sur l'iPhone, au score de l'iPhone (jeux), puis point par point
    func takeOver(_ md: WMd) {
        guard live == nil, warmup == nil else { return }
        let link = PhoneLink.shared
        var l = Live(oid: md.oid ?? "new", name: md.opp, rank: md.rank, hom: true, fmt: mfmt(md.G.fmt).id, srv0: md.G.f == 1 ? 1 : 0)
        l.base = md.G
        l.from = md.k
        l.sx = md.sx
        l.plan = link.ctx.opps.first { $0.id == md.oid }?.plan
        l.free = !link.hasPlus && !link.freeUsed
        live = l
        save()
        link.useFree()
        Workout.shared.start()
        buzz(.start)
    }

    func begin(opp: WOpp, hom: Bool, fmt: String, srv0: Int) {
        let link = PhoneLink.shared
        live = Live(oid: opp.id, name: opp.name, rank: opp.rank, hom: hom, fmt: fmt, srv0: srv0)
        live?.plan = opp.plan
        live?.sx = opp.sx
        live?.free = !link.hasPlus && !link.freeUsed
        warmup = nil
        saveWarm()
        save()
        link.useFree()
        Workout.shared.start()
        buzz(.start)
    }

    func tap(_ e: Ev) {
        guard var l = live, l.t1 == nil, l.forced == nil else { return }
        pop = nil   // 4.148 : un nouveau point efface Ace tout de suite
        // 3.53 : anciens matchs en cours sans horodatage : on aligne avec des -1 (inconnus)
        var tt = l.evT ?? Array(repeating: -1, count: l.ev.count)
        while tt.count < l.ev.count { tt.append(-1) }
        tt.append(Int(Date().timeIntervalSince(l.t0)))
        l.evT = tt
        l.ev.append(e)
        let M = replay(srv0: l.srv0, fmt: l.fmt, ev: l.ev, base: l.base)
        if M.winner != nil { l.t1 = Date() }
        if M.change { l.changeAt = Date(); pickCue(M, &l) }
        // 4.68 : point joué (pas une double faute) : « Comment ? » 3 secondes, sauf si tu l'as éteint
        // 4.103 (Yann, 5/12) : après un service gagnant (→), le même rond demande « Ace ? »
        l.howDone = nil
        if (e == .me || e == .him || e == .ace) && M.winner == nil && Draft.shared.howOn {
            let i = l.ev.count - 1
            l.howAsk = i
            // « q » : la montre a posé la question « Ace ? » dans ce match ; l'iPhone sait alors que 0 ace veut dire 0 (pas « inconnu »)
            if e == .ace, !(l.how ?? []).contains("q") { l.how = (l.how ?? []) + ["q"] }
            DispatchQueue.main.asyncAfter(deadline: .now() + MatchVM.howWindow) { [weak self] in
                guard let self = self, var x = self.live, x.howAsk == i else { return }
                x.howAsk = nil; self.live = x; self.save()
            }
        } else { l.howAsk = nil }
        live = l
        save()
        // 3.47 (retour testeur) : sentir sans regarder : ton point ≠ son point ≠ faute ; changement de côté et fin de set bien marqués
        // 4.73 (Yann, 2/12) : victoire = vibration de fête (trois « succès » en cascade) ; défaite = une seule tape douce
        if M.winner == 0 { buzz(.success); for k in 1...2 { DispatchQueue.main.asyncAfter(deadline: .now() + 0.3 * Double(k)) { WKInterfaceDevice.current().play(.success) } } }
        else if M.winner != nil { buzz(.click) }
        else if M.setBreak { buzz(.notification) }
        else if M.change { buzz(.start) }
        else if e == .fault { buzz(M.second ? .retry : .directionDown) }   // 1re faute : « retry » ; double faute = son point
        else if e == .him { buzz(.directionDown) }
        else { buzz(.success) }                                           // ton point (ou ace)
        // 4.148 (Yann, 10/12) : Ace activé, il prend le dessus : il surgit après l'écran du point, avec sa vibration à lui
        var popOn = false
        if Draft.shared.aceOn, e != .fault || !M.second {
            let sk = "\(M.sets.count)|", cnt = (l.popCnt ?? "").hasPrefix(sk) ? Int((l.popCnt ?? "").dropFirst(sk.count)) ?? 0 : 0
            if let p = acePopFor(M, plan: l.plan ?? [], her: isHer(l.sx), rt: PhoneLink.shared.ctx.rt, lastN: l.popN, lastK: l.popK, lastGi: l.popGi, setCount: cnt, fightSet: l.popSet) {
                popOn = true
                schedulePop(p, n: l.ev.count, after: l.howAsk != nil ? MatchVM.howWindow + 0.4 : 1.2)
            }
        }
        // Point important qui arrive : une vibration à part, juste après celle du point
        if !popOn, e != .fault, M.winner == nil, let imp = M.importance { buzzImportant(imp) }
        // 4.68 (Yann, 1/12) : 3-3 au tie-break (5-5 au super tie-break) : trois tapes longues, le reset de 15 s
        if e != .fault, M.winner == nil, M.tbReset {
            for k in 0..<3 { DispatchQueue.main.asyncAfter(deadline: .now() + 0.9 + Double(k) * 0.4) { WKInterfaceDevice.current().play(.notification) } }
        }
    }

    /// 4.148 : Ace surgit quand l'écran du point est parti (et si aucun point n'a été compté entre-temps), 3 s, puis s'efface
    private func schedulePop(_ p: AcePop, n: Int, after: Double) {
        DispatchQueue.main.asyncAfter(deadline: .now() + after) { [weak self] in
            guard let self = self, var l = self.live, l.ev.count == n, l.howAsk == nil, l.howDone == nil, l.t1 == nil, l.pausedAt == nil else { return }
            let M = self.state, sk = "\(M.sets.count)|"
            let cnt = (l.popCnt ?? "").hasPrefix(sk) ? Int((l.popCnt ?? "").dropFirst(sk.count)) ?? 0 : 0
            l.popN = M.plog.count; l.popK = p.k; l.popGi = M.gi; l.popCnt = sk + "\(cnt + 1)"
            if p.k == "fight" { l.popSet = M.sets.count }
            self.live = l; self.save()
            self.pop = p
            let t: WKHapticType = p.k == "respire" ? .directionDown : p.k == "now" ? .directionUp : p.k == "finish" || p.k == "fight" ? .notification : .start
            self.buzz(t)
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { WKInterfaceDevice.current().play(t) }
            DispatchQueue.main.asyncAfter(deadline: .now() + 5) { [weak self] in if self?.pop == p { self?.pop = nil } }   // 4.152.2 (Yann, 10/12) : 5 s, le temps de lire la consigne
        }
    }

    /// 4.68 (maquette 2) : « Comment ? » : k = « w » coup gagnant, « f » faute directe ; une demi-seconde « Noté », puis le score
    /// 4.103 : k = « a » ace (le service gagnant n'a pas été touché) ; le point va au serveur
    static let howWindow: Double = 3
    func setHow(_ k: String) {
        guard var l = live, let i = l.howAsk, i == l.ev.count - 1 else { return }
        var h = (l.how ?? []).filter { Int($0.dropLast()) != i }
        h.append("\(i)" + k)
        // « m »/« l » : à qui le point (après un service gagnant : au serveur, le dernier point du journal)
        let me = l.ev[i] == .ace ? replay(srv0: l.srv0, fmt: l.fmt, ev: l.ev, base: l.base).plog.last == 0 : l.ev[i] == .me
        l.how = h; l.howAsk = nil; l.howDone = (me ? "m" : "l") + k
        live = l
        save()
        buzz(.retry)   // une vibration à part, différente de celle du point
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [weak self] in
            guard let self = self, var x = self.live, x.howDone != nil else { return }
            x.howDone = nil; self.live = x
        }
    }
    func skipHow() {
        guard var l = live, l.howAsk != nil || l.howDone != nil else { return }
        l.howAsk = nil; l.howDone = nil; live = l; save()
    }

    /// 4.68 : ton ressenti au changement de côté, une touche (la dernière choisie à ce changement compte)
    func setFeel(_ k: String, _ M: MatchState) {
        guard var l = live else { return }
        let tag = feelTag(M)
        var f = (l.feel ?? []).filter { !$0.hasSuffix(tag) }
        f.append(k + tag)
        l.feel = f
        var g = l.feelG ?? [:]; g[tag] = M.gi; l.feelG = g
        live = l
        save()
        buzz(.click)
    }
    /// « |set|jeux » : le set en cours et son score (à la fin d'un set, le set qui vient de finir)
    private func feelTag(_ M: MatchState) -> String {
        if M.setBreak, let last = M.sets.last { return "|" + String(M.sets.count) + "|" + String(last.a) + "-" + String(last.b) }
        return "|" + String(M.sets.count + 1) + "|" + String(M.games[0]) + "-" + String(M.games[1])
    }
    func feelNow(_ M: MatchState) -> String? {
        let tag = feelTag(M)
        return live?.feel?.last(where: { $0.hasSuffix(tag) }).map { String($0.prefix(1)) }
    }

    /// 4.79.0 (Yann, maquette validée le 2/12) : Ace répond à ta touche (même règles que le téléphone, Engine.swift feelCue),
    /// ou, si tu n'as rien touché à ce changement, il te dit ce qui a suivi ta touche du changement d'avant
    func feelCard(_ M: MatchState) -> FeelCue? {
        guard let l = live else { return nil }
        let G = l.feelG ?? [:]
        let prev = (l.feel ?? []).compactMap { e -> (String, Int)? in
            let tg = String(e.dropFirst()); guard let g = G[tg], g < M.gi, M.gi - g <= 3 else { return nil }; return (String(e.prefix(1)), g)
        }.max { $0.1 < $1.1 }
        if let k = feelNow(M) {
            let a = M.games[0], b = M.games[1], me = M.server == 0
            func closes(_ x: Int, _ y: Int) -> Bool { setDone(x + 1, y, M.F) }
            let r = pointsSince(M, fromGi: M.gi - 2), sw = M.setsWon
            let mins = max(0, Int((Date().timeIntervalSince(l.t0) - (l.pausedTotal ?? 0)) / 60))
            return feelCue(k, prev: prev?.0, me: me, a: a, b: b, tight: (a >= M.F.n - 2 && b >= M.F.n - 2) || (me && closes(a, b)) || (!me && closes(b, a)) || M.inTB,
                           behind: b > a || (a == b && sw[1] > sw[0]), won: r.won, n: r.n, bpm: Int(Workout.shared.bpm.rounded()), mins: mins, il: her ? "elle" : "il")
        }
        if let p = prev { let r = pointsSince(M, fromGi: p.1); return feelFollow(p.0, won: r.won, n: r.n) }
        return nil
    }

    func undo() {
        guard var l = live, !l.sent else { return }
        pop = nil
        // 4.76 (Yann, 2/12) : après « Terminer », ↶ annule seulement l'arrêt : on revient au score, aucun point n'est effacé
        if l.forced != nil {
            l.forced = nil; l.ab = nil; l.t1 = nil
            live = l; save(); buzz(.retry)
            return
        }
        guard !l.ev.isEmpty else { return }
        l.ev.removeLast()
        if let h = l.how { l.how = h.filter { (Int($0.dropLast()) ?? 0) < l.ev.count } }
        l.howAsk = nil; l.howDone = nil
        if var tt = l.evT, !tt.isEmpty { tt.removeLast(); l.evT = tt }
        l.t1 = nil
        l.forced = nil; l.ab = nil
        live = l
        save()
        buzz(.retry)
    }

    /// 3.42 : la consigne du changement de côté, choisie au moment du changement (pas pendant l'affichage)
    func pickCue(_ M: MatchState, _ l: inout Live) {
        let st = gameStreak(srv0: l.srv0, fmt: l.fmt, ev: l.ev, base: l.base)
        let cands = coachCues(M, plan: l.plan ?? [], streak: st, her: isHer(l.sx), drop: serveDrop(srv0: l.srv0, fmt: l.fmt, ev: l.ev, base: l.base), rt: PhoneLink.shared.ctx.rt, run: lostRun(M))
        guard !cands.isEmpty else { l.cueId = nil; return }
        var seen = l.cueN ?? [:]
        var best = cands[0], bestS = Int.min
        for c in cands {
            if c.id == l.cueId && cands.count > 1 { continue } // jamais deux fois de suite la même carte
            if (seen[c.id] ?? 0) > 0 && cands.contains(where: { (seen[$0.id] ?? 0) == 0 }) { continue } // 4.107.0 : une carte déjà vue dans le match ne revient pas tant qu'il en reste une neuve
            let s = c.prio - (seen[c.id] ?? 0) * 4 // une carte déjà vue cède vite la place
            if s > bestS { bestS = s; best = c }
        }
        seen[best.id] = (seen[best.id] ?? 0) + 1
        l.cueGi = M.gi; l.cueId = best.id; l.cueN = seen; l.cueCache = best
    }
    func cue(_ M: MatchState) -> Cue? {
        guard let l = live, let id = l.cueId, l.cueGi == M.gi else { return nil }
        if let c = l.cueCache, c.id == id { return c }
        return coachCues(M, plan: l.plan ?? []).first { $0.id == id }
    }

    func dismissChange() {
        guard var l = live else { return }
        l.changeSeen = l.ev.count
        live = l
        save()
    }

    /// 4.72 (Yann, 2/12) : à la fin du temps de pause, le match reprend tout seul (plus besoin de toucher « Reprendre » au premier point)
    func autoResume(at n: Int) {
        guard let l = live, l.ev.count == n, l.changeSeen != n, showChange else { return }
        dismissChange()
        buzz(.start)
    }

    func switchServer() {
        guard var l = live else { return }
        l.srv0 = 1 - l.srv0
        live = l
        save()
        buzz(.click)
    }

    /// Arrêt avant la fin (abandon, pluie…) : on choisit le résultat
    func stop(result: Int, ab: Bool = false) {
        guard var l = live else { return }
        l.forced = result
        l.ab = ab ? true : nil
        l.t1 = l.t1 ?? Date()
        live = l
        save()
    }

    /// Enregistre : séance Tennis dans Santé, match envoyé à l'iPhone
    func finish() {
        guard var l = live, !l.sent else { return }
        let M = state
        let w = Workout.shared
        let res = l.forced ?? M.winner ?? 0
        var score = M.scoreText
        if l.forced != nil && (M.games[0] + M.games[1]) > 0 { score += (score.isEmpty ? "" : " ") + "\(M.games[0])-\(M.games[1])" }
        if l.forced != nil && l.ab == true { score += (score.isEmpty ? "" : " ") + "ab." } // 4.77 : comme sur Ten'Up
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        let oid: String? = (l.oid == "new" || l.oid.hasPrefix("n:")) ? nil : l.oid
        let out = OutMatch(oid: oid, name: l.name, rank: l.rank, hom: l.hom, fmt: l.fmt == "?" ? "full" : mfmt(l.fmt).id,
                           result: res == 0 ? "V" : "D", score: score,
                           minutes: max(1, Int(playedSeconds() / 60)),
                           date: f.string(from: l.t0),
                           serve: OutStats(me: M.stats[0], him: M.stats[1]),
                           hr: w.avg > 0 ? OutHR(avg: w.avg, max: w.maxBpm) : nil,
                           kcal: w.kcal > 0 ? w.kcal : nil,
                           ev: l.ev.map { $0.rawValue }.joined(),
                           evT: (l.evT?.count == l.ev.count) ? l.evT : nil,
                           t0: l.t0.timeIntervalSince1970 * 1000,
                           maxHR: w.maxHR,
                           srv0: l.srv0,
                           feel: l.feel,
                           how: l.how,
                           gbase: l.base,
                           gfrom: l.from)
        if let d = try? JSONEncoder().encode(out), let j = String(data: d, encoding: .utf8) { PhoneLink.shared.send(match: j) }
        w.end(save: true)
        l.sent = true
        live = l
        save()
        buzz(.success)
    }

    private func saveParked() {
        if let p = parked, let d = try? JSONEncoder().encode(p) { UserDefaults.standard.set(d, forKey: pkey) }
        else { UserDefaults.standard.removeObject(forKey: pkey) }
    }
    /// Score d'un match reporté, pour sa carte de l'accueil
    var parkedState: MatchState? {
        guard let p = parked else { return nil }
        return replay(srv0: p.srv0, fmt: p.fmt, ev: p.ev, base: p.base)
    }
    /// 4.77 : reporter le match. Le score est mis de côté, la séance Santé s'arrête (la partie jouée y reste), rien n'est envoyé à l'iPhone
    func park() {
        guard var l = live, l.t1 == nil, !l.sent else { return }
        if l.pausedAt == nil { l.pausedAt = Date() } // le temps d'attente ne compte pas dans la durée du match
        l.changeAt = nil; l.forced = nil; l.ab = nil
        parked = l
        saveParked()
        Workout.shared.end(save: true)
        live = nil
        save()
        buzz(.stop)
    }
    /// Reprendre le match reporté : même score, même serveur, une nouvelle séance Santé
    func resumeParked() {
        guard var l = parked, live == nil, warmup == nil else { return }
        if let p = l.pausedAt { l.pausedTotal = (l.pausedTotal ?? 0) + Date().timeIntervalSince(p); l.pausedAt = nil }
        parked = nil
        saveParked()
        live = l
        save()
        Workout.shared.start()
        buzz(.start)
    }
    /// Le match ne se rejouera pas : on l'efface
    func dropParked() {
        if let p = parked, p.free, p.ev.count < 3 { PhoneLink.shared.refundFree() }
        parked = nil
        saveParked()
    }

    /// Match annulé : rien n'est envoyé, la séance n'est pas gardée
    func cancel() {
        // Annulé avant d'avoir vraiment joué (moins de 3 points) : le match offert du mois est rendu
        if let l = live, l.free, l.ev.count < 3 { PhoneLink.shared.refundFree() }
        Workout.shared.end(save: false)
        live = nil
        save()
    }

    func close() {
        live = nil
        save()
    }
}
