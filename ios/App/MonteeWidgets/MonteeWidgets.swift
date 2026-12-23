import WidgetKit
import SwiftUI
import UIKit
import ActivityKit
import AppIntents

// Montée — widgets iPhone.
// L'app dessine chaque widget d'écran d'accueil en image (mêmes visuels que sur Android, mêmes
// thèmes) et la dépose dans le dossier partagé du groupe d'apps. Le widget l'affiche telle quelle.
// Les widgets d'écran verrouillé sont dessinés ici, en natif, à partir de data.json.
// Aucune donnée ne sort du téléphone.

let kGroup = "group.fr.montennis.app"

enum Shared {
    static var dir: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: kGroup)?.appendingPathComponent("widgets", isDirectory: true)
    }
    static func data() -> [String: Any] {
        guard let u = dir?.appendingPathComponent("data.json"), let raw = try? Data(contentsOf: u),
              let obj = try? JSONSerialization.jsonObject(with: raw) as? [String: Any] else { return [:] }
        return obj
    }
    static func image(_ kind: String) -> UIImage? {
        guard let u = dir?.appendingPathComponent(kind + ".png") else { return nil }
        return UIImage(contentsOfFile: u.path)
    }
    static func familyKey(_ f: WidgetFamily) -> String {
        switch f {
        case .systemSmall: return "small"
        case .systemMedium: return "medium"
        case .systemLarge: return "large"
        default: return "other"
        }
    }
    /// Taille réelle du widget sur cet iPhone, pour que l'app dessine l'image au pixel près.
    static func saveSize(_ context: TimelineProviderContext) {
        let k = familyKey(context.family)
        guard k != "other", let d = UserDefaults(suiteName: kGroup) else { return }
        let s = context.displaySize
        if s.width > 10 && s.height > 10 { d.set([Double(s.width), Double(s.height)], forKey: "montee.size." + k) }
    }
}

/// Écran ouvert quand on touche le widget (mêmes adresses que sur Android).
func targetURL(_ kind: String, _ d: [String: Any]) -> URL? {
    var s = "montee://open/projection"
    switch kind {
    case "cordage":
        if let r = d["racket"] as? [String: Any], let id = r["id"] as? String { s = "montee://open/raquette/" + id } else { s = "montee://open/raquette/new" }
    case "semaine": s = "montee://open/materiel"
    case "defend": s = "montee://open/courbes?to=defend"
    case "tableau": s = "montee://open/"
    case "objectif": s = "montee://open/objectif"
    case "suivis", "suivis2", "suivis3": s = "montee://open/faf?tab=suivis"
    case "faf", "faf2", "faf1": s = "montee://open/faf?tab=adv"
    // 3.81 : Ace, Ce qui arrive, ton équipe, tes chances, forme, sac
    case "ace", "ace2": s = "montee://open/ace"
    case "avenir", "avenir2": s = "montee://open/"
    case "chances": s = "montee://open/projection"
    case "forme2": s = "montee://open/palmares"
    case "sac2": s = "montee://open/materiel"
    case "cordage2":
        if let r = d["racket"] as? [String: Any], let id = r["id"] as? String { s = "montee://open/raquette/" + id } else { s = "montee://open/raquette/new" }
    case "equipe": s = "montee://open/"
    case "adversaire", "adversaire2":
        if let o = d["scout"] as? [String: Any], let id = o["id"] as? String, !id.isEmpty { s = "montee://open/joueur/" + id } else { s = "montee://open/faf?focus=1" }
    default: break
    }
    return URL(string: s)
}

// MARK: - Écran d'accueil : images dessinées par l'app

struct ImgEntry: TimelineEntry {
    let date: Date
    let kind: String
    let image: UIImage?
    let data: [String: Any]
    /// 3.81 : pile intelligente : l'app dit quand ce widget compte (jour de match, sortie proche, raquette à recorder)
    var relevance: TimelineEntryRelevance? {
        guard let r = data["rel"] as? [String: Any], let v = r[kind] as? Double, v > 0 else { return nil }
        return TimelineEntryRelevance(score: Float(v))
    }
}

struct ImgProvider: TimelineProvider {
    let kinds: [WidgetFamily: String]

    func kind(_ f: WidgetFamily) -> String { kinds[f] ?? kinds.values.first ?? "classement" }

    /// Aperçu de la galerie des widgets : un exemple dessiné à l'avance (assets « preview-… »)
    func preview(_ k: String) -> UIImage? { UIImage(named: "preview-" + k) }

    func placeholder(in context: Context) -> ImgEntry {
        let k = kind(context.family)
        return ImgEntry(date: Date(), kind: k, image: preview(k), data: [:])
    }
    func getSnapshot(in context: Context, completion: @escaping (ImgEntry) -> Void) {
        let k = kind(context.family)
        let img = context.isPreview ? (Shared.image(k) ?? preview(k)) : Shared.image(k)
        completion(ImgEntry(date: Date(), kind: k, image: img, data: Shared.data()))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<ImgEntry>) -> Void) {
        Shared.saveSize(context)
        let k = kind(context.family)
        let img = Shared.image(k)
        let e = ImgEntry(date: Date(), kind: k, image: img, data: Shared.data())
        // L'app redessine à chaque ouverture ; widget tout juste posé (pas encore d'image) : on relit vite
        completion(Timeline(entries: [e], policy: .after(Date().addingTimeInterval(img == nil ? 300 : 4 * 3600))))
    }
}

struct ImgView: View {
    let entry: ImgEntry

    var slotURL: URL? {
        guard entry.kind == "semaine", let w = entry.data["week"] as? [String: Any], let sl = w["slot"] as? [String: Any],
              (sl["ask"] as? Bool) == true, let id = sl["id"] as? String, let dt = sl["date"] as? String else { return nil }
        var c = URLComponents(); c.scheme = "montee"; c.host = "slot"; c.path = "/yes"
        c.queryItems = [URLQueryItem(name: "id", value: id), URLQueryItem(name: "d", value: dt)]
        return c.url
    }

    /// Joueurs suivis (moyen et grand) : chaque ligne ouvre la fiche de ce joueur
    var followLinks: [(URL, Int)] {
        guard entry.kind == "suivis" || entry.kind == "suivis3" else { return [] }
        let key = entry.kind == "suivis3" ? "followsAll" : "follows"
        let list = (entry.data[key] as? [[String: Any]]) ?? []
        return list.enumerated().compactMap { i, f in
            guard let id = f["id"] as? String, !id.isEmpty, let u = URL(string: "montee://open/joueur/" + id) else { return nil }
            return (u, i)
        }
    }

    var body: some View {
        ZStack {
            if let img = entry.image {
                // 4.172.1 (audit C10) : écran d'accueil teinté ou transparent (iOS 18, iOS 26) : le dessin passe en niveaux de gris,
                // lisible sous la teinte choisie, au lieu d'un aplat coloré par le système
                if #available(iOS 18.0, *) {
                    Image(uiImage: img).resizable().widgetAccentedRenderingMode(.desaturated).scaledToFill() // resizable() d'abord : widgetAccentedRenderingMode rend une View (erreur au build 187)
                } else {
                    Image(uiImage: img).resizable().scaledToFill()
                }
            } else {
                VStack(spacing: 6) {
                    Text("Montée").font(.headline)
                    Text("Ouvre Montée une fois pour afficher ce widget.").font(.caption).foregroundColor(.secondary).multilineTextAlignment(.center)
                }.padding(12)
            }
            let links = followLinks
            if !links.isEmpty {
                // Mêmes marges que le dessin : en-tête de 34 pt (44 en grand), lignes de même hauteur
                GeometryReader { g in
                    let top: CGFloat = entry.kind == "suivis3" ? 44 : 34, bottom: CGFloat = entry.kind == "suivis3" ? 10 : 8
                    let h = max(1, (g.size.height - top - bottom) / CGFloat(links.count))
                    ForEach(0..<links.count, id: \.self) { i in
                        Link(destination: links[i].0) { Color.clear.contentShape(Rectangle()) }
                            .frame(width: g.size.width, height: h)
                            .position(x: g.size.width / 2, y: top + h * (CGFloat(i) + 0.5))
                    }
                }
            }
            if let u = slotURL {
                // « T'as joué ? » : zone de toucher en bas à droite, comme sur Android
                GeometryReader { g in
                    Link(destination: u) { Color.clear.contentShape(Rectangle()) }
                        .frame(width: g.size.width * 0.42, height: g.size.height * 0.4)
                        .position(x: g.size.width * 0.79, y: g.size.height * 0.8)
                }
            }
        }
        .widgetURL(targetURL(entry.kind, entry.data))
        .containerBackground(for: .widget) { Color(UIColor.systemBackground) }
    }
}

struct MainWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MonteeMain", provider: ImgProvider(kinds: [.systemSmall: "classement", .systemMedium: "sortie", .systemLarge: "tableau"])) { ImgView(entry: $0) }
            .configurationDisplayName("Montée")
            .description("Ton classement projeté et ce qu'il te manque pour monter.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
            .contentMarginsDisabled()
    }
}

struct CordageWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MonteeCordage", provider: ImgProvider(kinds: [.systemSmall: "cordage", .systemMedium: "cordage2"])) { ImgView(entry: $0) }
            .configurationDisplayName("Raquette")
            .description("Les heures de jeu sur ton cordage.")
            .supportedFamilies([.systemSmall, .systemMedium])
            .contentMarginsDisabled()
    }
}

struct DefendWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MonteeDefend", provider: ImgProvider(kinds: [.systemSmall: "defend"])) { ImgView(entry: $0) }
            .configurationDisplayName("Points à défendre")
            .description("Ce que ton bilan perd dans les prochains mois.")
            .supportedFamilies([.systemSmall])
            .contentMarginsDisabled()
    }
}

struct ObjectifWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MonteeObjectif", provider: ImgProvider(kinds: [.systemSmall: "objectif"])) { ImgView(entry: $0) }
            .configurationDisplayName("Ton objectif")
            .description("Où tu en es de ton objectif de saison.")
            .supportedFamilies([.systemSmall])
            .contentMarginsDisabled()
    }
}

struct SemaineWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MonteeSemaine", provider: ImgProvider(kinds: [.systemMedium: "semaine"])) { ImgView(entry: $0) }
            .configurationDisplayName("Ta semaine")
            .description("Ton temps de jeu de la semaine et ton prochain créneau.")
            .supportedFamilies([.systemMedium])
            .contentMarginsDisabled()
    }
}

struct SuivisWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MonteeSuivis", provider: ImgProvider(kinds: [.systemSmall: "suivis2", .systemMedium: "suivis", .systemLarge: "suivis3"])) { ImgView(entry: $0) }
            .configurationDisplayName("Joueurs suivis")
            .description("Qui a joué, qui monte : les nouvelles de tes joueurs suivis.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
            .contentMarginsDisabled()
    }
}

struct FafWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MonteeFaf", provider: ImgProvider(kinds: [.systemSmall: "faf1", .systemMedium: "faf2", .systemLarge: "faf"])) { ImgView(entry: $0) }
            .configurationDisplayName("Tes face-à-face")
            .description("Ta bête noire, ton client et tes rivaux : votre bilan match par match.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
            .contentMarginsDisabled()
    }
}

struct AdversaireWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MonteeAdversaire", provider: ImgProvider(kinds: [.systemSmall: "adversaire2", .systemMedium: "adversaire"])) { ImgView(entry: $0) }
            .configurationDisplayName("Prochain adversaire")
            .description("Ton match programmé, sinon ta dernière recherche : tes chances et la clé du match.")
            .supportedFamilies([.systemSmall, .systemMedium])
            .contentMarginsDisabled()
    }
}

// MARK: - Écran verrouillé : dessiné ici

struct LockEntry: TimelineEntry {
    let date: Date
    let data: [String: Any]
}

struct LockProvider: TimelineProvider {
    func placeholder(in context: Context) -> LockEntry {
        LockEntry(date: Date(), data: ["rankNow": "15/3", "label": "15/2", "pct": 78, "short": "Il manque 75 pts", "status": "maintien"])
    }
    func getSnapshot(in context: Context, completion: @escaping (LockEntry) -> Void) {
        let d = Shared.data()
        completion(d.isEmpty ? placeholder(in: context) : LockEntry(date: Date(), data: d))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<LockEntry>) -> Void) {
        let e = LockEntry(date: Date(), data: Shared.data())
        // Recalcul chaque nuit pour le compte à rebours jusqu'à la sortie
        let next = Calendar.current.startOfDay(for: Date().addingTimeInterval(86400)).addingTimeInterval(120)
        completion(Timeline(entries: [e], policy: .after(next)))
    }
}

struct LockView: View {
    let entry: LockEntry
    @Environment(\.widgetFamily) var family

    var d: [String: Any] { entry.data }
    var rank: String { (d["rankNow"] as? String) ?? (d["rank"] as? String) ?? "–" }
    var next: String { (d["label"] as? String) ?? "" }
    var status: String { (d["status"] as? String) ?? "none" }
    var pct: Double {
        if let n = d["pct"] as? NSNumber { return max(0, min(1, n.doubleValue / 100)) }
        return 0
    }
    var short: String {
        if status == "montee" { return "Montée dans la poche" }
        if status == "top" { return "Joueur numéroté" }
        return (d["short"] as? String) ?? (d["line"] as? String) ?? "Ouvre Montée"
    }
    var days: Int? {
        guard let iso = d["releaseIso"] as? String else { return nil }
        let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd"; f.locale = Locale(identifier: "en_US_POSIX")
        guard let rel = f.date(from: iso) else { return nil }
        let n = Calendar.current.dateComponents([.day], from: Calendar.current.startOfDay(for: entry.date), to: rel).day ?? 0
        return n >= 0 ? n : nil
    }
    var whenText: String {
        guard let n = days else { return "" }
        return n == 0 ? "Sortie aujourd'hui" : n == 1 ? "Sortie demain" : "Sortie dans \(n) j"
    }

    var body: some View {
        content
            .widgetURL(URL(string: "montee://open/projection"))
            .containerBackground(for: .widget) { Color.clear }
    }

    @ViewBuilder var content: some View {
        switch family {
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                if status == "montee" || next.isEmpty {
                    VStack(spacing: 0) {
                        Image(systemName: status == "montee" ? "arrow.up" : "tennisball")
                            .font(.system(size: 12, weight: .bold))
                        Text(status == "montee" ? ((d["rank"] as? String) ?? rank) : rank)
                            .font(.system(size: 15, weight: .bold)).minimumScaleFactor(0.6).lineLimit(1)
                    }
                } else {
                    Gauge(value: pct) {
                        Text("")
                    } currentValueLabel: {
                        Text(next).font(.system(size: 14, weight: .bold)).minimumScaleFactor(0.6)
                    }
                    .gaugeStyle(.accessoryCircularCapacity)
                }
            }
        case .accessoryInline:
            if next.isEmpty || status == "montee" || status == "top" {
                Text("\(rank) · \(short)")
            } else {
                Text("\(rank) → \(next) · \(short)")
            }
        default:
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 4) {
                    Image(systemName: "arrow.up.right").font(.system(size: 11, weight: .bold))
                    Text(next.isEmpty || status == "top" ? rank : "\(rank) → \(next)").font(.system(size: 15, weight: .bold)).lineLimit(1)
                }
                Text(short).font(.system(size: 13, weight: .medium)).lineLimit(1).minimumScaleFactor(0.8)
                if !next.isEmpty && status != "montee" && status != "top" {
                    ProgressView(value: pct).tint(.primary)
                }
                if !whenText.isEmpty {
                    Text(whenText).font(.system(size: 11)).foregroundStyle(.secondary).lineLimit(1)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

struct LockWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MonteeLock", provider: LockProvider()) { LockView(entry: $0) }
            .configurationDisplayName("Montée")
            .description("Ton classement et ce qu'il te manque, sur l'écran verrouillé.")
            .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

// 3.81 : nouveaux widgets (maquettes validées par Yann le 23/11)
struct AceWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MonteeAce", provider: ImgProvider(kinds: [.systemSmall: "ace", .systemMedium: "ace2"])) { ImgView(entry: $0) }
            .configurationDisplayName("Ace")
            .description("Ce que ton coach a à te dire en ce moment.")
            .supportedFamilies([.systemSmall, .systemMedium])
            .contentMarginsDisabled()
    }
}

struct AvenirWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MonteeAvenir", provider: ImgProvider(kinds: [.systemMedium: "avenir2", .systemLarge: "avenir"])) { ImgView(entry: $0) }
            .configurationDisplayName("Ce qui arrive")
            .description("Tes tournois, tes matchs d'équipe, tes matchs prévus et la sortie du classement.")
            .supportedFamilies([.systemMedium, .systemLarge])
            .contentMarginsDisabled()
    }
}

struct EquipeWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MonteeEquipe", provider: ImgProvider(kinds: [.systemSmall: "equipe"])) { ImgView(entry: $0) }
            .configurationDisplayName("Ton équipe")
            .description("La prochaine rencontre de ton équipe, puis le score.")
            .supportedFamilies([.systemSmall])
            .contentMarginsDisabled()
    }
}

struct ChancesWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MonteeChances", provider: ImgProvider(kinds: [.systemSmall: "chances"])) { ImgView(entry: $0) }
            .configurationDisplayName("Tes chances")
            .description("Tes chances de monter à la prochaine sortie (Montée+).")
            .supportedFamilies([.systemSmall])
            .contentMarginsDisabled()
    }
}

struct FormeWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MonteeForme", provider: ImgProvider(kinds: [.systemSmall: "forme2"])) { ImgView(entry: $0) }
            .configurationDisplayName("Ta forme")
            .description("Tes 6 derniers matchs et ta série.")
            .supportedFamilies([.systemSmall])
            .contentMarginsDisabled()
    }
}

struct SacWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MonteeSac", provider: ImgProvider(kinds: [.systemMedium: "sac2"])) { ImgView(entry: $0) }
            .configurationDisplayName("Ton sac")
            .description("L'usure du cordage de chacune de tes raquettes.")
            .supportedFamilies([.systemMedium])
            .contentMarginsDisabled()
    }
}

/// Un WidgetBundle accepte 10 widgets au plus : les nouveaux sont dans un second groupe
struct MonteeWidgetBundle2: WidgetBundle {
    var body: some Widget {
        AceWidget()
        AvenirWidget()
        EquipeWidget()
        ChancesWidget()
        FormeWidget()
        SacWidget()
        MonteeWidgetBundle3().body
    }
}

/// 4.172 : troisième groupe (le second approchait de la limite de 10)
struct MonteeWidgetBundle3: WidgetBundle {
    var body: some Widget {
        LiveMatchWidget()
        if #available(iOSApplicationExtension 18.0, *) { MonteeControls().body } // 4.167.0 (un bloc : 10 au plus)
        DayMatchWidget()
        QuizWidget()
    }
}

// MARK: - 4.172 (Yann, 16/12/2026, maquette E3 validée) : le quiz du jour, répondu depuis l'écran d'accueil
// L'app écrit dans data.json (clé « qz ») les questions des 7 prochains jours, réponses déjà dans l'ordre affiché
// (p = indice de chaque réponse dans la question, 0 = la bonne). Toucher une réponse enregistre « montee.qz.ans »
// dans le groupe d'apps ; Montée la relit à l'ouverture (qzTake) et la compte comme dans l'app.

struct QuizAnswerIntent: AppIntent {
    static var title: LocalizedStringResource = "Répondre au quiz du jour"
    static var isDiscoverable: Bool = false
    @Parameter(title: "Jour") var day: String
    @Parameter(title: "Réponse") var pick: Int
    init() {}
    init(day: String, pick: Int) { self.day = day; self.pick = pick }
    func perform() async throws -> some IntentResult {
        if let d = UserDefaults(suiteName: kGroup) {
            var list = (d.array(forKey: "montee.qz.ans") as? [[String: Any]]) ?? []
            if !list.contains(where: { ($0["d"] as? String) == day }) { list.append(["d": day, "p": pick]) }
            d.set(list, forKey: "montee.qz.ans")
        }
        WidgetCenter.shared.reloadTimelines(ofKind: "MonteeQuiz")
        return .result()
    }
}

struct QuizEntry: TimelineEntry {
    let date: Date
    let day: [String: Any]?
    let lv: Int
    let streak: Int
    let isToday: Bool
}

enum QuizData {
    static func iso(_ d: Date) -> String {
        let f = DateFormatter(); f.calendar = Calendar(identifier: .gregorian); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"
        return f.string(from: d)
    }
    static func pending(_ day: String) -> Int? {
        let list = (UserDefaults(suiteName: kGroup)?.array(forKey: "montee.qz.ans") as? [[String: Any]]) ?? []
        return list.first(where: { ($0["d"] as? String) == day })?["p"] as? Int
    }
    static func entry(at date: Date) -> QuizEntry {
        let qz = (Shared.data()["qz"] as? [String: Any]) ?? [:]
        let days = (qz["days"] as? [[String: Any]]) ?? []
        let key = iso(date)
        let day = days.first(where: { ($0["d"] as? String) == key })
        return QuizEntry(date: date, day: day, lv: (qz["lv"] as? Int) ?? 0, streak: (qz["st"] as? Int) ?? 0, isToday: (days.first?["d"] as? String) == key)
    }
}

struct QuizProvider: TimelineProvider {
    func placeholder(in context: Context) -> QuizEntry {
        QuizEntry(date: Date(), day: ["d": QuizData.iso(Date()), "f": "Règles", "lvl": "Facile", "q": "Ton service touche le filet et tombe dans le carré : ?",
                                      "a": ["Let, à rejouer", "Faute", "Point bon"], "p": [0, 1, 2], "w": "", "done": -1], lv: 1, streak: 0, isToday: true)
    }
    func getSnapshot(in context: Context, completion: @escaping (QuizEntry) -> Void) {
        let e = QuizData.entry(at: Date())
        completion(context.isPreview && e.day == nil ? placeholder(in: context) : e)
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<QuizEntry>) -> Void) {
        // une entrée maintenant, puis une à chaque minuit : la question change seule, même sans ouvrir Montée
        var entries = [QuizData.entry(at: Date())]
        let cal = Calendar.current
        var next = cal.startOfDay(for: Date())
        for _ in 0..<6 { next = cal.date(byAdding: .day, value: 1, to: next) ?? next; entries.append(QuizData.entry(at: next)) }
        completion(Timeline(entries: entries, policy: .after(next)))
    }
}

struct QuizView: View {
    let entry: QuizEntry
    @Environment(\.colorScheme) var scheme
    var acc: Color { scheme == .dark ? Color(red: 0.831, green: 0.902, blue: 0.290) : Color(red: 0.184, green: 0.490, blue: 0.333) }
    var okCol: Color { scheme == .dark ? Color(red: 0.498, green: 0.831, blue: 0.608) : Color(red: 0.184, green: 0.490, blue: 0.333) }
    var chip: Color { Color.primary.opacity(scheme == .dark ? 0.10 : 0.06) }

    var court: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 9).fill(Color(red: 0.776, green: 0.353, blue: 0.188))
            Path { p in p.addRect(CGRect(x: 7, y: 9, width: 26, height: 22)); p.move(to: CGPoint(x: 20, y: 9)); p.addLine(to: CGPoint(x: 20, y: 31)); p.move(to: CGPoint(x: 7, y: 20)); p.addLine(to: CGPoint(x: 33, y: 20)) }
                .stroke(Color.white.opacity(0.9), lineWidth: 1.3)
            Circle().fill(Color(red: 0.831, green: 0.902, blue: 0.290)).frame(width: 11, height: 11).overlay(Text("?").font(.system(size: 8, weight: .heavy)).foregroundColor(.black)).offset(x: 7, y: -6)
        }.frame(width: 40, height: 40).widgetAccentable().accessibilityHidden(true) // 4.172.1 (C10) : prend la teinte choisie
    }

    var body: some View {
        Group {
            if entry.lv == 0 || entry.day == nil {
                HStack(spacing: 10) {
                    court
                    VStack(alignment: .leading, spacing: 3) {
                        Text("QUIZ DU JOUR").font(.system(size: 11, weight: .heavy)).foregroundColor(acc).widgetAccentable()
                        Text(entry.lv == 0 ? "Choisis ton niveau dans Montée : une question par jour." : "Ouvre Montée pour la question du jour.").font(.system(size: 14.5, weight: .bold))
                    }
                    Spacer(minLength: 0)
                }
            } else {
                content(entry.day!)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .widgetURL(URL(string: "montee://open/quiz"))
        .containerBackground(for: .widget) { Color(UIColor.secondarySystemBackground) }
    }

    @ViewBuilder func content(_ day: [String: Any]) -> some View {
        let d = (day["d"] as? String) ?? ""
        let answers = (day["a"] as? [String]) ?? []
        let idx = (day["p"] as? [Int]) ?? [0, 1, 2]
        let doneApp = (day["done"] as? Int) ?? -1
        let picked: Int? = doneApp >= 0 ? doneApp : QuizData.pending(d)
        let eb = "QUIZ · " + ((day["f"] as? String) ?? "").uppercased() + " · " + ((day["lvl"] as? String) ?? "").uppercased()
        let serie = entry.isToday ? entry.streak + (doneApp >= 0 ? 0 : 1) : 0
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .top, spacing: 10) {
                court
                VStack(alignment: .leading, spacing: 3) {
                    Text(eb + (picked != nil && serie >= 2 ? " · 🔥 \(serie)" : "")).font(.system(size: 11, weight: .heavy)).foregroundColor(acc).widgetAccentable().lineLimit(1)
                    if let p = picked {
                        Text(p == 0 ? (serie >= 2 ? "Bien vu ! \(serie) jours de suite." : "Bien vu !") : "Raté, ce sera pour demain.").font(.system(size: 14.5, weight: .heavy)).lineLimit(2)
                    } else {
                        Text((day["q"] as? String) ?? "").font(.system(size: 14.5, weight: .heavy)).lineLimit(3).minimumScaleFactor(0.85)
                    }
                }
            }
            if picked != nil {
                Text((day["w"] as? String) ?? "").font(.system(size: 12.5, weight: .medium)).foregroundColor(.secondary).lineLimit(3).padding(.top, 8)
            } else {
                Spacer(minLength: 6)
                HStack(spacing: 6) {
                    ForEach(0..<min(answers.count, idx.count), id: \.self) { i in
                        Button(intent: QuizAnswerIntent(day: d, pick: idx[i])) {
                            Text(answers[i]).font(.system(size: 12.5, weight: .bold)).multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.8)
                                .frame(maxWidth: .infinity, minHeight: 32).padding(.vertical, 2).padding(.horizontal, 6).background(Capsule().fill(chip))
                        }.buttonStyle(.plain)
                    }
                }
            }
        }
    }
}

struct QuizWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MonteeQuiz", provider: QuizProvider()) { QuizView(entry: $0) }
            .configurationDisplayName("Quiz du jour")
            .description("La question du jour : tu réponds sans ouvrir Montée.")
            .supportedFamilies([.systemMedium])
    }
}

@main
struct MonteeWidgetBundle: WidgetBundle {
    var body: some Widget {
        MainWidget()
        CordageWidget()
        DefendWidget()
        ObjectifWidget()
        SemaineWidget()
        AdversaireWidget()
        SuivisWidget()
        FafWidget()
        LockWidget()
        MonteeWidgetBundle2().body
    }
}

// MARK: - 4.167.0 : boutons Montée du Centre de contrôle, de l'écran verrouillé et du bouton Action (iOS 18)
// Les deux intentions existent aussi dans l'app (AppDelegate.swift, même nom) : c'est l'app qui les exécute en s'ouvrant.

struct MonteeLaunchMatchIntent: AppIntent {
    static var title: LocalizedStringResource = "Lancer un match"
    static var openAppWhenRun: Bool = true
    func perform() async throws -> some IntentResult { .result() }
}

struct MonteeOpenRankIntent: AppIntent {
    static var title: LocalizedStringResource = "Ouvrir mon classement"
    static var openAppWhenRun: Bool = true
    func perform() async throws -> some IntentResult { .result() }
}

@available(iOSApplicationExtension 18.0, *)
struct MonteeControls: WidgetBundle {
    var body: some Widget {
        MonteeScoreControl()
        MonteeRankControl()
    }
}

@available(iOSApplicationExtension 18.0, *)
struct MonteeScoreControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "fr.montennis.app.control.score") {
            ControlWidgetButton(action: MonteeLaunchMatchIntent()) {
                Label("Score du match", systemImage: "tennisball.fill")
            }
        }
        .displayName("Score du match")
        .description("Montée prête à compter, sur ta montre si elle est là.")
    }
}

@available(iOSApplicationExtension 18.0, *)
struct MonteeRankValue: ControlValueProvider {
    var previewValue: String { "15/2 · 349 / 360 pts" }
    func currentValue() async throws -> String {
        let d = Shared.data()
        let r = (d["rankNow"] as? String) ?? ""
        if let t = d["total"] as? NSNumber, let n = d["norme"] as? NSNumber, n.intValue > 0 { return r + " · \(t.intValue) / \(n.intValue) pts" }
        return r.isEmpty ? "Ouvre Montée" : r
    }
}

@available(iOSApplicationExtension 18.0, *)
struct MonteeRankControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "fr.montennis.app.control.rank", provider: MonteeRankValue()) { v in
            ControlWidgetButton(action: MonteeOpenRankIntent()) {
                Label {
                    Text("Mon classement")
                    Text(v)
                } icon: {
                    Image(systemName: "trophy.fill")
                }
            }
        }
        .displayName("Mon classement")
        .description("Ton classement du jour et tes points.")
    }
}


// MARK: - 4.62 : le match en direct sur l'écran verrouillé et dans l'île
// Même structure que dans AppDelegate.swift (l'app la remplit à chaque saisie) : à garder identiques.
struct MonteeMatchAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var me: [Int]
        var him: [Int]
        var cur: Int
        var serveMe: Bool
        var setLab: String
        var tip: String
        var over: Bool
    }
    var opp: String
    var rank: String
    var title: String
}

private let kLiveBalle = Color(red: 212 / 255, green: 230 / 255, blue: 74 / 255)

private struct LiveScoreRows: View {
    let st: MonteeMatchAttributes.ContentState
    let opp: String
    let rank: String
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            row(name: "Toi", sub: "", games: st.me, other: st.him, serve: st.serveMe && !st.over)
            row(name: opp.isEmpty ? "Adversaire" : opp, sub: rank, games: st.him, other: st.me, serve: !st.serveMe && !st.over)
        }
    }
    private func row(name: String, sub: String, games: [Int], other: [Int], serve: Bool) -> some View {
        HStack(spacing: 8) {
            Circle().fill(kLiveBalle).frame(width: 8, height: 8).opacity(serve ? 1 : 0)
            Text(name).font(.system(size: 17, weight: .heavy)).lineLimit(1)
            if !sub.isEmpty { Text(sub).font(.system(size: 13, weight: .semibold)).opacity(0.6) }
            Spacer(minLength: 6)
            ForEach(Array(games.enumerated()), id: \.offset) { i, g in
                let o = i < other.count ? other[i] : 0
                Text("\(g)")
                    .font(.system(size: 20, weight: .heavy).monospacedDigit())
                    .foregroundColor(i == st.cur && !st.over ? kLiveBalle : .white)
                    .opacity(i == st.cur || g > o ? 1 : 0.55)
                    .frame(width: 22)
            }
        }
    }
}

struct LiveMatchWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: MonteeMatchAttributes.self) { ctx in
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text("Montée · " + ctx.attributes.title).font(.system(size: 13, weight: .bold)).opacity(0.75).lineLimit(1)
                    Spacer()
                    Text(ctx.state.setLab).font(.system(size: 13, weight: .semibold)).opacity(0.75)
                }
                LiveScoreRows(st: ctx.state, opp: ctx.attributes.opp, rank: ctx.attributes.rank)
                if !ctx.state.tip.isEmpty {
                    Divider().overlay(Color.white.opacity(0.12))
                    Text(ctx.state.tip).font(.system(size: 14, weight: .semibold)).lineLimit(2)
                }
            }
            .padding(14)
            .foregroundColor(.white)
            .activityBackgroundTint(Color(red: 22 / 255, green: 24 / 255, blue: 20 / 255).opacity(0.85))
            .activitySystemActionForegroundColor(.white)
            .widgetURL(URL(string: "montee://open/direct")) // 4.75.1 : toucher le score ramène au match
        } dynamicIsland: { ctx in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Text(ctx.state.setLab).font(.system(size: 13, weight: .semibold)).opacity(0.7)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(ctx.state.serveMe ? "tu sers" : "il sert").font(.system(size: 13, weight: .semibold)).opacity(0.7)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 6) {
                        LiveScoreRows(st: ctx.state, opp: ctx.attributes.opp, rank: "")
                        if !ctx.state.tip.isEmpty { Text(ctx.state.tip).font(.system(size: 13, weight: .semibold)).lineLimit(2) }
                    }
                }
            } compactLeading: {
                HStack(spacing: 4) {
                    Circle().fill(kLiveBalle).frame(width: 10, height: 10)
                    Text(liveSets(ctx.state)).font(.system(size: 14, weight: .heavy).monospacedDigit())
                }
            } compactTrailing: {
                Text(liveCur(ctx.state)).font(.system(size: 14, weight: .heavy).monospacedDigit()).foregroundColor(kLiveBalle)
            } minimal: {
                Text(liveCur(ctx.state)).font(.system(size: 12, weight: .heavy).monospacedDigit()).foregroundColor(kLiveBalle)
            }
            .keylineTint(kLiveBalle)
            .widgetURL(URL(string: "montee://open/direct"))
        }
    }
}

/// les sets finis (« 6-3 ») puis le set en cours (« 4-2 »)
private func liveSets(_ st: MonteeMatchAttributes.ContentState) -> String {
    let n = min(st.cur, min(st.me.count, st.him.count))
    if n == 0 { return st.over ? liveCur(st) : "" }
    return (0..<n).map { "\(st.me[$0])-\(st.him[$0])" }.joined(separator: " ")
}
private func liveCur(_ st: MonteeMatchAttributes.ContentState) -> String {
    let i = min(st.cur, max(0, min(st.me.count, st.him.count) - 1))
    guard i < st.me.count, i < st.him.count else { return "0-0" }
    return "\(st.me[i])-\(st.him[i])"
}


// MARK: - 4.167 (Yann, maquette validée le 15/12, écarts validés le 16/12) : le jour de match sur l'écran verrouillé
// Posée par l'app le jour du match (moins de 8 h avant), elle vit seule : le compte à rebours et la barre tournent sans l'app.
// À l'heure du match (staleDate), elle passe d'elle-même à « C'est l'heure » ; le score en direct la remplace dès qu'on compte.
// Même structure que dans AppDelegate.swift : à garder identiques.
struct MonteeDayAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var tip: String
    }
    var opp: String
    var rank: String
    var sub: String
    var hour: String
    var warm: String
    var start: Date
    var match: Date
}

private struct DayHead: View {
    let ctx: ActivityViewContext<MonteeDayAttributes>
    var body: some View {
        let a = ctx.attributes, now = ctx.isStale
        HStack(alignment: .center, spacing: 11) {
            Image("ace-head").resizable().scaledToFit().frame(width: 44, height: 44)
            VStack(alignment: .leading, spacing: 1) {
                Text((now ? "C'est l'heure · " : "Jour de match · ") + a.hour)
                    .font(.system(size: 12, weight: .heavy)).textCase(.uppercase).kerning(0.6).foregroundColor(kLiveBalle).lineLimit(1)
                Text(a.opp).font(.system(size: 19, weight: .heavy)).lineLimit(1).minimumScaleFactor(0.8)
                HStack(spacing: 5) {
                    if !a.rank.isEmpty {
                        Circle().fill(kLiveBalle).frame(width: 9, height: 9)
                        Text(a.rank).font(.system(size: 13.5, weight: .semibold))
                    }
                    if !a.sub.isEmpty { Text((a.rank.isEmpty ? "" : "· ") + a.sub).font(.system(size: 13.5, weight: .semibold)).lineLimit(1) }
                }.opacity(0.75)
            }
            Spacer(minLength: 6)
            if !now {
                VStack(alignment: .trailing, spacing: 1) {
                    DayLeft(match: a.match).font(.system(size: 26, weight: .heavy).monospacedDigit()).multilineTextAlignment(.trailing)
                    Text("avant le match").font(.system(size: 12, weight: .semibold)).opacity(0.7)
                }.fixedSize()
            }
        }
    }
}

/// Le temps qui reste, mis à jour par iOS sans l'app (« 2 h 15 min »)
private struct DayLeft: View {
    let match: Date
    var body: some View {
        if #available(iOS 18.0, *) {
            Text(.currentDate, format: .reference(to: match, allowedFields: [.hour, .minute], maxFieldCount: 2))
        } else {
            Text(timerInterval: Date()...max(Date(), match), countsDown: true, showsHours: true)
        }
    }
}

struct DayMatchWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: MonteeDayAttributes.self) { ctx in
            let a = ctx.attributes
            VStack(alignment: .leading, spacing: 0) {
                DayHead(ctx: ctx)
                if !ctx.isStale {
                    ProgressView(timerInterval: a.start...max(a.start.addingTimeInterval(60), a.match), countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
                        .progressViewStyle(.linear).tint(kLiveBalle).padding(.top, 13)
                    HStack {
                        Text("Maintenant")
                        Spacer()
                        if !a.warm.isEmpty { Text("Échauffement " + a.warm); Spacer() }
                        Text("Match " + a.hour)
                    }.font(.system(size: 12, weight: .bold)).opacity(0.8).padding(.top, 6)
                }
                if !ctx.state.tip.isEmpty {
                    Divider().overlay(Color.white.opacity(0.1)).padding(.top, 10)
                    (Text("« " + ctx.state.tip + " »") + Text(" · Ace").foregroundColor(.white.opacity(0.6)))
                        .font(.system(size: 13.5, weight: .bold)).lineLimit(2).padding(.top, 9)
                }
                if ctx.isStale {
                    Text("Lancer le score ›").font(.system(size: 13.5, weight: .heavy)).foregroundColor(kLiveBalle)
                        .padding(.horizontal, 13).padding(.vertical, 8)
                        .background(Capsule().fill(kLiveBalle.opacity(0.16))).padding(.top, 11)
                }
            }
            .padding(15)
            .foregroundColor(.white)
            .activityBackgroundTint(Color(red: 14 / 255, green: 16 / 255, blue: 14 / 255).opacity(0.85))
            .activitySystemActionForegroundColor(.white)
            .widgetURL(URL(string: ctx.isStale ? "montee://open/direct" : "montee://open/accueil"))
        } dynamicIsland: { ctx in
            DynamicIsland {
                DynamicIslandExpandedRegion(.bottom) { DayHead(ctx: ctx) }
            } compactLeading: {
                Image("ace-head").resizable().scaledToFit().frame(width: 22, height: 22)
            } compactTrailing: {
                if ctx.isStale { Text("C'est l'heure").font(.system(size: 14, weight: .heavy)) }
                else { (Text("Match · ") + Text(timerInterval: Date()...max(Date(), ctx.attributes.match), countsDown: true, showsHours: true)).font(.system(size: 14, weight: .heavy).monospacedDigit()).frame(maxWidth: 120) }
            } minimal: {
                Image("ace-head").resizable().scaledToFit().frame(width: 20, height: 20)
            }
            .keylineTint(kLiveBalle)
            .widgetURL(URL(string: ctx.isStale ? "montee://open/direct" : "montee://open/accueil"))
        }
    }
}
