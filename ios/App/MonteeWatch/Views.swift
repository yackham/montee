import SwiftUI
import WatchKit

/// 4.89.1 (Yann, 3/12) : Figtree, la police de l'iPhone, pour les titres et les chiffres (14 pt et plus) ;
/// les petits textes gardent la police de la montre (SF Compact, plus étroite et plus lisible en petit).
/// Taille fixe comme .system(size:) avant : la mise en page ne bouge pas.
/// Si la police manque, SwiftUI retombe tout seul sur la police système.
extension Font {
    static let figMin: CGFloat = 14
    static func fig(size: CGFloat, weight: Font.Weight = .regular) -> Font {
        if size < figMin { return .system(size: size, weight: weight) }
        let n: String
        if weight == .black { n = "Figtree-Black" }
        else if weight == .heavy { n = "Figtree-ExtraBold" }
        else if weight == .bold { n = "Figtree-Bold" }
        else if weight == .semibold { n = "Figtree-SemiBold" }
        else if weight == .medium { n = "Figtree-Medium" }
        else { n = "Figtree-Regular" }
        return .custom(n, fixedSize: size)
    }
}

extension Color {
    /// 4.150 : la vraie balle (classement, lueur du fond) garde son jaune
    static let jaune = Color(red: 0.831, green: 0.902, blue: 0.290)
    /// 4.150 (Yann, 10/12 : l'accent du thème partout, montre comprise) : « balle » = l'accent du thème de l'iPhone,
    /// version lisible sur le fond toujours sombre de la montre (texte noir dessus)
    static var balle: Color { WTheme.accent(PhoneLink.shared.ctx.th) }
    static let gazon = Color(red: 0.435, green: 0.761, blue: 0.561)
    static let terre = Color(red: 0.910, green: 0.541, blue: 0.369)
    /// 4.2.6 : bleu « dur » du code couleur (niveau, dates, chances), comme l'iPhone en Nuit
    static let bleuDur = Color(red: 0.553, green: 0.706, blue: 1.0)
    /// 4.86 : verre translucide (la lueur du thème passe à travers), même ton plus clair que le fond qu'avant
    static let card = Color.white.opacity(0.1)
    /// 4.76 : un seul violet (mental, « impossible », conseils) au lieu de trois en dur
    static let violet = Color(red: 0.71, green: 0.61, blue: 1.0)
    static let encre = Color(red: 0.043, green: 0.141, blue: 0.086)
}

/// Classements FFT, du meilleur au moins bon (la couronne fait défiler)
let RANKS = ["-30", "-15", "-4/6", "-2/6", "0", "1/6", "2/6", "3/6", "4/6", "5/6", "15", "15/1", "15/2", "15/3", "15/4", "15/5", "30", "30/1", "30/2", "30/3", "30/4", "30/5", "40", "NC"]

func pct(_ a: Int, _ b: Int) -> String { b == 0 ? "–" : "\(Int((Double(a) * 100 / Double(b)).rounded())) %" }

/// Bouton principal : capsule jaune balle, plus compacte que le style système
struct PrimaryStyle: ButtonStyle {
    var height: CGFloat = 40
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.fig(size: 15, weight: .heavy))
            .foregroundColor(.black)
            .frame(maxWidth: .infinity, minHeight: height)
            .background(Color.balle)
            .clipShape(Capsule())
            .opacity(configuration.isPressed ? 0.7 : 1)
    }
}

/// 4.86 (Yann, 3/12, maquette validée) : fond sombre façon Bevel, lueur dans la couleur du thème de l'iPhone.
/// Toujours sombre, même quand le thème de l'iPhone est clair (Lin, Gazon, Rétro) : le thème ne donne que la lueur.
struct WTheme {
    let top: Color, bottom: Color, g1: Color, a1: Double, g2: Color, a2: Double
    static func hex(_ h: String) -> Color { Color(hexStr: h) ?? .black }
    /// Accent par thème (même famille que --act sur l'iPhone) ; les thèmes clairs prennent une teinte claire, lisible sur fond sombre
    static func accent(_ k: String?) -> Color {
        switch k ?? "nuit" {
        case "lin":      return hex("#86CFA0")
        case "terre":    return hex("#F0804A") // 4.177.0 : orange argile, comme --act de Terre de nuit sur l'iPhone
        case "gazon":    return hex("#C3A6EE")
        case "retro":    return hex("#F0A3AE")
        case "dur":      return hex("#9CCBFF")
        case "indoor":   return hex("#5FD3A8")
        case "moquette": return hex("#E9C46A")
        case "nocturne": return hex("#FFD27A")
        case "vert":     return hex("#C6E553")
        case "crep":     return hex("#FFB45C")
        default:         return hex("#86CFA0") // Nuit
        }
    }
    /// 4.151.0 (Yann, 10/12, planche « logique Vitre » validée) : Victoires, Forme, Niveau accordés à l'accent du thème, mêmes teintes que l'iPhone (--rg-v/f/n)
    static func rings(_ k: String?) -> (v: Color, f: Color, n: Color) {
        switch k ?? "nuit" {
        case "lin": return (hex("#8BCE9B"), hex("#E6CB34"), hex("#7BC5F4"))
        case "terre": return (hex("#88D09B"), hex("#E5CB34"), hex("#79C6F7"))
        case "gazon": return (hex("#5ECCB9"), hex("#FEBB77"), hex("#98B4FA"))
        case "retro": return (hex("#B1C67D"), hex("#F0A3AE"), hex("#AFB5FB"))
        case "dur": return (hex("#7FDCBD"), hex("#CDD547"), hex("#A3C9FE"))
        case "indoor": return (hex("#77D194"), hex("#E4CC35"), hex("#6CC4FE"))
        case "moquette": return (hex("#A4DB8F"), hex("#E9C46A"), hex("#6DD8FE"))
        case "nocturne": return (hex("#B5EB9D"), hex("#FFD27A"), hex("#9FE5FF"))
        case "vert": return (hex("#94EE94"), hex("#F9D140"), hex("#A2DFFD"))
        case "crep": return (hex("#A1D97C"), hex("#FFB45C"), hex("#C6BBFF"))
        default: return (hex("#8BCE9B"), hex("#E6CB34"), hex("#7BC5F4")) // Nuit
        }
    }
    static func forme(_ k: String?) -> Color { rings(k).f }
    static func of(_ k: String?) -> WTheme {
        switch k ?? "nuit" {
        case "lin":      return WTheme(top: hex("#22201C"), bottom: hex("#0A0908"), g1: hex("#E9DCC4"), a1: 0.20, g2: .jaune, a2: 0.10)
        case "terre":    return WTheme(top: hex("#2B1710"), bottom: hex("#0C0705"), g1: hex("#D6683A"), a1: 0.62, g2: hex("#963E1E"), a2: 0.46)
        case "gazon":    return WTheme(top: hex("#0F2318"), bottom: hex("#040A06"), g1: hex("#2F8F57"), a1: 0.60, g2: hex("#145A34"), a2: 0.50)
        case "dur":      return WTheme(top: hex("#0E1A2C"), bottom: hex("#04070C"), g1: hex("#3D63C9"), a1: 0.60, g2: hex("#187080"), a2: 0.45)
        case "indoor":   return WTheme(top: hex("#0A1736"), bottom: hex("#03060F"), g1: hex("#2B56B0"), a1: 0.60, g2: .jaune, a2: 0.12)
        case "nocturne": return WTheme(top: hex("#0A0E26"), bottom: hex("#020309"), g1: hex("#2A3380"), a1: 0.62, g2: hex("#E9F06A"), a2: 0.12)
        case "retro":    return WTheme(top: hex("#1E1214"), bottom: hex("#090506"), g1: hex("#7B1E2C"), a1: 0.62, g2: hex("#F1E7D2"), a2: 0.12)
        case "vert":     return WTheme(top: hex("#0D2218"), bottom: hex("#030A06"), g1: hex("#1F5C3F"), a1: 0.65, g2: .jaune, a2: 0.14)
        case "crep":     return WTheme(top: hex("#14182E"), bottom: hex("#05060D"), g1: hex("#3A4380"), a1: 0.60, g2: .terre, a2: 0.22)
        case "moquette": return WTheme(top: hex("#2A0E0C"), bottom: hex("#0A0303"), g1: hex("#7A2620"), a1: 0.62, g2: .jaune, a2: 0.12)
        default:         return WTheme(top: hex("#1C1E24"), bottom: hex("#08090B"), g1: .jaune, a1: 0.22, g2: .gazon, a2: 0.16) // Nuit
        }
    }
}

/// Fond de l'app : dégradé du thème + deux lueurs ; noir en mode atténué (poignet baissé, batterie)
struct AppBackground: View {
    @ObservedObject private var link = PhoneLink.shared
    @Environment(\.isLuminanceReduced) private var dim
    var body: some View {
        let t = WTheme.of(link.ctx.th)
        ZStack {
            if dim { Color.black } else {
                LinearGradient(colors: [t.top, t.bottom], startPoint: .top, endPoint: .bottom)
                RadialGradient(colors: [t.g1.opacity(t.a1), .clear], center: UnitPoint(x: 0.1, y: 0), startRadius: 0, endRadius: 190)
                RadialGradient(colors: [t.g2.opacity(t.a2), .clear], center: UnitPoint(x: 1.05, y: 0.6), startRadius: 0, endRadius: 210)
            }
        }.ignoresSafeArea()
    }
}
extension View {
    func appBackground() -> some View { background(AppBackground()) }
}

/// Carte translucide très arrondie
struct Glass<Content: View>: View {
    var tint: Color? = nil
    @ViewBuilder let content: Content
    var body: some View {
        content
            .padding(.horizontal, 12).padding(.vertical, 10)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(tint.map { $0.opacity(0.18) } ?? Color.card) // 4.76 (Yann, 2/12) : plus de contour, la carte un ton plus clair
            .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
    }
}

/// Pastille verticale avec anneau (montée, forme, semaine)
struct RingPill: View {
    let value: Double
    let text: String
    let label: String
    let color: Color
    var num: Int? = nil        // 3.71 : pourcentage à faire défiler (nil = texte fixe, ex. « 15/1 »)
    var delay: Double = 0
    // 3.71 : une seule fois par lancement, pas à chaque retour sur l'accueil (batterie)
    static var played = Set<String>()
    @Environment(\.accessibilityReduceMotion) private var reduce
    @Environment(\.isLuminanceReduced) private var dim
    @State private var k: Double = 1
    var body: some View {
        VStack(spacing: 4) {
            ZStack {
                Circle().stroke(color.opacity(0.22), lineWidth: 5.5)
                Circle().trim(from: 0, to: CGFloat(max(0.02, min(1, value * k))))
                    .stroke(color, style: StrokeStyle(lineWidth: 5.5, lineCap: .round)).rotationEffect(.degrees(-90))
                Group {
                    if let n = num { CountText(v: Double(n) * k) } else { Text(text).opacity(k < 0.5 ? 0.4 : 1) }
                }
                .font(.fig(size: 14, weight: .heavy)).minimumScaleFactor(0.6).lineLimit(1).padding(.horizontal, 6)
            }.frame(width: 54, height: 54)
            // 4.76 (Yann, 2/12) : anneaux sobres comme sur l'iPhone : pas de pilule colorée ni de contour, libellé d'une seule couleur
            Text(label).font(.fig(size: 11, weight: .bold)).foregroundColor(Color(white: 0.8)).lineLimit(1).minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity)
        .onAppear {
            guard !reduce, !dim, !RingPill.played.contains(label) else { return }
            RingPill.played.insert(label)
            k = 0
            withAnimation(.spring(response: 0.7, dampingFraction: 0.72).delay(delay)) { k = 1 }
        }
    }
}

/// 3.71 : un pourcentage qui défile jusqu'à sa valeur (suit l'animation de l'anneau)
struct CountText: View, Animatable {
    var v: Double
    var animatableData: Double { get { v } set { v = newValue } }
    var body: some View { Text("\(Int(max(0, v).rounded()))%").monospacedDigit() }
}

/// 4.86 (Yann, 3/12, maquettes validées) : grand anneau façon Bevel (chrono, pourcentage, cardio), contenu au centre
struct BigRing<C: View>: View {
    let value: Double
    var color: Color = .gazon
    var size: CGFloat = 96
    var line: CGFloat = 8
    @ViewBuilder let content: C
    var body: some View {
        ZStack {
            Circle().stroke(color.opacity(0.22), lineWidth: line)
            Circle().trim(from: 0, to: CGFloat(max(0.01, min(1, value))))
                .stroke(color, style: StrokeStyle(lineWidth: line, lineCap: .round)).rotationEffect(.degrees(-90))
            content
        }
        .frame(width: size, height: size).frame(maxWidth: .infinity)
    }
}

/// 4.86 : une ligne « grand chiffre, libellé gris dessous » (comme l'iPhone et Bevel)
struct ValueRow: View {
    let v: String
    var unit: String? = nil
    let label: String
    /// Un classement au bout du libellé, avec la balle jaune devant
    var rank: String? = nil
    var color: Color = .white
    var size: CGFloat = 23
    var lines: Int = 1
    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            HStack(alignment: .firstTextBaseline, spacing: 3) {
                Text(v).font(.fig(size: size, weight: .bold)).monospacedDigit().foregroundColor(color).lineLimit(lines).minimumScaleFactor(0.6)
                if let u = unit { Text(u).font(.fig(size: 13, weight: .bold)).foregroundColor(color).fixedSize() }
            }
            if !label.isEmpty || rank != nil {
                HStack(spacing: 4) {
                    if !label.isEmpty { Text(nb(label)).fixedSize(horizontal: false, vertical: true) }
                    if let r = rank, !r.isEmpty { RankTag(r: r, size: 12) }
                }.font(.fig(size: 12, weight: .medium)).foregroundColor(Color(white: 0.68))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 8)
    }
}

/// 4.86 (Yann, 3/12) : une espace insécable entre un chiffre et son unité, et entre « ven. » et l'heure :
/// jamais un « h » ou un « pts » seul en bas d'une ligne
/// Yann (3/12) : l'heure s'écrit comme l'heure de la montre, « 18:00 » ou « 18:30 », jamais « 18 h »
func nb(_ s: String) -> String {
    var s = s.replacingOccurrences(of: #"\b(\d{1,2}) ?h ?(\d{2})\b"#, with: "$1:$2", options: .regularExpression)
    s = s.replacingOccurrences(of: #"\b(\d{1,2}) ?h(?![\p{L}\d])"#, with: "$1:00", options: .regularExpression)
    let a = s.replacingOccurrences(of: #"(\d) (h|min|pts?|%|V|D|kcal|bpm|sets?|jeux|matchs?|jours?|échelons)(?![\p{L}])"#, with: "$1\u{00A0}$2", options: .regularExpression)
    return a.replacingOccurrences(of: #"(\p{L}\.) (\d)"#, with: "$1\u{00A0}$2", options: .regularExpression)
}

/// 4.86 : un encart de lignes à plat (chaque ligne après la 1re trace son trait fin : sep)
struct RowBox<C: View>: View {
    @ViewBuilder let content: C
    var body: some View {
        VStack(spacing: 0) { content }
            .padding(.horizontal, 12).padding(.vertical, 2)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: 22, style: .continuous).fill(Color.card))
    }
}
/// Trait fin entre deux lignes d'un encart
struct RowLine: View { var body: some View { Rectangle().fill(Color.white.opacity(0.09)).frame(height: 1) } }

/// 4.86 : titre de section comme sur l'iPhone : la balle jaune, puis le titre
struct SecTitle: View {
    let t: String
    var body: some View {
        HStack(spacing: 6) {
            Circle().fill(Color.balle).frame(width: 8, height: 8)
            Text(t).font(.fig(size: 14, weight: .bold))
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct Wide: ButtonStyle {
    var bg: Color = .card
    var fg: Color = .white
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.fig(size: 15, weight: .heavy))
            .foregroundColor(fg)
            .lineLimit(1).minimumScaleFactor(0.75)
            .frame(maxWidth: .infinity, minHeight: 42)
            .background(bg)
            .clipShape(Capsule())
            .opacity(configuration.isPressed ? 0.7 : 1)
    }
}

/// Une option d'un écran de confirmation
struct ConfirmOption {
    let t: String
    var s: String? = nil       // 4.77 : une précision sous le titre (« victoire · ab. »)
    var bg: Color = .balle
    var fg: Color = .black
    let action: () -> Void
}

/// Écran de confirmation plein écran, boutons en couleur (remplace les menus système)
struct ConfirmScreen: View {
    let title: String
    var note: String? = nil
    let options: [ConfirmOption]
    var cancel = "Annuler"
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                Text(title).font(.fig(size: 17, weight: .heavy)).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
                if let n = note { Text(n).font(.fig(size: 12, weight: .semibold)).foregroundColor(.secondary).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true) }
                ForEach(0..<options.count, id: \.self) { i in
                    let o = options[i]
                    Button { dismiss(); DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { o.action() } } label: {
                        VStack(spacing: 0) {
                            Text(o.t)
                            if let sub = o.s { Text(sub).font(.fig(size: 11, weight: .bold)).opacity(0.75) }
                        }
                    }
                    .buttonStyle(Wide(bg: o.bg, fg: o.fg))
                }
                Button(cancel) { dismiss() }.buttonStyle(Wide())
            }.padding(.top, 4)
        }
    }
}

let terreInk = Color(red: 0.16, green: 0.07, blue: 0.02)

struct Chip: View {
    let t: String
    let on: Bool
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            Text(t).font(.fig(size: 13, weight: .bold))
                .foregroundColor(on ? .black : .white)
                .padding(.vertical, 7).frame(maxWidth: .infinity)
                .background(on ? Color.balle : Color.card)
                .clipShape(Capsule())
        }.buttonStyle(.plain)
    }
}

struct BigButton: View {
    let t: String
    let bg: Color
    let fg: Color
    var height: CGFloat = 58
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            Text(t).font(.fig(size: 18, weight: .heavy)).foregroundColor(fg)
                .frame(maxWidth: .infinity, minHeight: height)
                .background(bg)
                .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        }.buttonStyle(.plain)
    }
}

struct Quote: View {
    let t: String
    var ace: Bool = false
    var body: some View {
        // 4.76 : plus de liseré jaune (règle du studio) : encart neutre, la tête d'Ace si l'écran n'en a pas d'autre
        HStack(alignment: .top, spacing: 7) {
            if ace { AceBall(mood: "parle", size: 22, live: false) }
            Text(t).font(.fig(size: 12.5, weight: .semibold)).fixedSize(horizontal: false, vertical: true)
        }
        .padding(.horizontal, 10).padding(.vertical, 8)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Color.card))
    }
}

// MARK: - Racine

struct RootView: View {
    @ObservedObject var vm = MatchVM.shared
    @ObservedObject var tvm = TrainVM.shared
    var body: some View {
        if vm.live != nil {
            MatchView()
        } else if vm.warmup != nil {
            WarmupView()
        } else if tvm.live != nil {
            TrainView()
        } else {
            NavigationStack { HomeView() }
                .onOpenURL { u in
                    if u.host == "start" { Draft.shared.openSetup = true }
                    if u.host == "ace" { PhoneLink.shared.openAce = true } // 4.7 : complications d'Ace
                    if u.host == "train" { if PhoneLink.shared.todayPlan != nil { PhoneLink.shared.openPlay = true } else { startTraining() } } // 3.61.2 : la complication passe aussi par le choix
                }
        }
    }
}

func startTraining() {
    guard MatchVM.shared.live == nil, MatchVM.shared.warmup == nil, TrainVM.shared.live == nil else { return }
    Workout.shared.authorize { TrainVM.shared.begin() }
}

/// Grand bouton de l'accueil : icône à gauche, texte centré (3.34 : centrage symétrique, même axe pour tous)
struct HomeButton: View {
    let icon: String
    let t: String
    let s: String
    let main: Bool
    var body: some View {
        // 3.36 : icône + textes forment un seul bloc, centré dans le bouton (avant : texte centré seul,
        // l'icône collée à gauche décalait visuellement « Entraînement »)
        HStack(spacing: 8) {
            Image(systemName: icon).font(.fig(size: 17, weight: .heavy)).foregroundColor(main ? .black : .balle) // 4.177.0 : accent du thème
            VStack(alignment: .leading, spacing: 0) {
                Text(t).font(.fig(size: 17, weight: .heavy)).lineLimit(1).minimumScaleFactor(0.8)
                Text(s).font(.fig(size: 11, weight: .bold)).opacity(0.7).lineLimit(1).minimumScaleFactor(0.8)
            }
        }
        .frame(maxWidth: .infinity)
        .foregroundColor(main ? .black : .white)
        .padding(.horizontal, 10).padding(.vertical, 11)
        .background(main ? Color.balle : Color.gazon.opacity(0.18))
        .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
    }
}

// MARK: - 1. Accueil

struct HomeView: View {
    @ObservedObject var link = PhoneLink.shared
    @ObservedObject var draft = Draft.shared
    @ObservedObject var vm = MatchVM.shared
    @State private var play = false
    @State private var forme = false
    var c: WCtx { link.ctx }
    var formV: Int { (c.form ?? []).filter { $0 == "V" }.count }
    var body: some View {
        ScrollView {
            VStack(spacing: 11) {
                // 4.150.1 (Yann, 10/12, photo) : la barre du haut est cachée ; sans cet espace, la 1re rangée (classement et +) passait sous l'heure ; 4.151 : 12 → 18 pt, le + touchait encore l'heure sur 41 mm
                // 4.151.1 (Yann, 10/12, photo) : l'espace seulement quand la rangée classement + est en tête ; une carte (jour de match, après-match…) remonte sous l'heure comme avant
                // 4.158.0 (Yann, 15/12, photo) : plus de bande vide sous l'heure : le + monte dans le coin haut gauche, à la hauteur de l'heure
                // (emplacement standard du bouton principal depuis watchOS 10), et le classement ouvre l'écran juste dessous, carte ou pas.
                // 3.30 : classement visé. 4.158.0 (Yann, 15/12, maquette façon Bevel validée) : toujours en titre juste sous l'heure, les cartes du jour passent dessous
                HStack(spacing: 5) {
                    if !c.rank.isEmpty { Circle().fill(Color.jaune).frame(width: 10, height: 10) }
                    Text(c.rank.isEmpty ? "montée" : (c.next.isEmpty ? c.rank : "\(c.rank) → \(c.next)"))
                        .font(.fig(size: 19, weight: .heavy)).lineLimit(1).minimumScaleFactor(0.6)
                }
                .frame(maxWidth: .infinity, alignment: .leading).padding(.leading, 4)
                // 3.81 (maquette validée) : le jour d'un match, sa carte passe en haut ; sinon l'après-match (3 jours)
                // 4.77 : un match reporté attend en tête de l'accueil
                if vm.parked != nil { ParkedCard() }
                // 4.83 (lot 2, maquette validée) : le match suivi sur l'iPhone se reprend ici (toucher l'activité en direct ouvre cet accueil)
                if let md = c.md, vm.parked == nil, UserDefaults.standard.double(forKey: "montee.mdTaken") != md.k { PhoneMatchCard(md: md) }
                if let dy = c.day { DayCard(day: dy) }
                else if let lm = c.lastM { AfterCard(m: lm) }
                if !c.rank.isEmpty {
                    // Les mêmes 3 anneaux que l'accueil de l'iPhone (4.76 : nus, dans une seule carte neutre)
                    // 4.86 (Yann, 3/12, maquette validée) : Ace sous les anneaux, dans la même carte, comme l'explication sur l'iPhone
                    VStack(spacing: 0) {
                    HStack(spacing: 2) {
                        if let r = c.rings {
                            // 3.32 : comme sur l'iPhone : Victoires et Niveau = une page, Forme = une fiche par le bas
                            NavigationLink { VictoiresDetail() } label: { RingPill(value: Double(r.win) / 100, text: "\(r.win)%", label: "Victoires", color: WTheme.rings(c.th).v, num: r.win) }.buttonStyle(.plain)
                            Button { forme = true } label: { RingPill(value: Double(r.form) / 100, text: "\(r.form)%", label: "Forme", color: WTheme.forme(c.th), num: r.form, delay: 0.09) }.buttonStyle(.plain)
                            NavigationLink { if r.hasLvl == false { VictoiresDetail() } else { NiveauDetail() } } label: { RingPill(value: Double(r.lvlPct) / 100, text: r.hasLvl == false ? r.lvl : (r.cur ?? r.lvl), label: r.lvlLabel, color: WTheme.rings(c.th).n, delay: 0.18) }.buttonStyle(.plain)
                        } else {
                            NavigationLink { MonteeDetail() } label: { RingPill(value: Double(c.pct ?? 0) / 100, text: "\(c.pct ?? 0)%", label: "Montée", color: .balle, num: c.pct ?? 0) }.buttonStyle(.plain)
                            NavigationLink { FormeDetail() } label: {
                                RingPill(value: (c.form ?? []).isEmpty ? 0 : Double(formV) / Double((c.form ?? []).count), text: (c.form ?? []).isEmpty ? "–" : "\(formV)/\((c.form ?? []).count)", label: "Forme", color: .gazon)
                            }.buttonStyle(.plain)
                        }
                    }
                    .padding(.vertical, 4).frame(maxWidth: .infinity)
                    // 3.81 : Ace dit la phrase du moment, comme sur l'iPhone (sinon la phrase courte d'avant)
                    if let a = c.ace, !a.t.isEmpty {
                        Rectangle().fill(Color.white.opacity(0.1)).frame(height: 1).padding(.vertical, 8)
                        NavigationLink { AceDetail() } label: { AceLine(a: a, bare: true) }.buttonStyle(.plain)
                    } else if !c.short.isEmpty {
                        Rectangle().fill(Color.white.opacity(0.1)).frame(height: 1).padding(.vertical, 8)
                        Text(c.short).font(.fig(size: 13, weight: .semibold)).foregroundColor(Color(white: 0.85)).multilineTextAlignment(.center)
                    }
                    }
                    .padding(.horizontal, 10).padding(.vertical, 10).frame(maxWidth: .infinity)
                    .background(RoundedRectangle(cornerRadius: 22, style: .continuous).fill(Color.card))
                }
                // 3.81 : « Ce qui arrive » en billets complets (avec leur en-tête)
                if !(c.cal ?? []).isEmpty { CalTickets() }
                MetricCards()
                // 4.93 (Yann, maquette validée le 4/12) : Ta saison, sous le calendrier
                SeasonBox()
                // 3.49 : tes chances de monter (Montée+)
                if let ch = c.chances {
                    NavigationLink { ChancesDetail(ch: ch) } label: { HomeLine(icon: "chart.pie.fill", t: ch.down == true ? "Te maintenir" : "Tes chances", s: "\(ch.p) % d'être \(ch.t)" + (ch.deltaTxt.isEmpty ? "" : " · " + ch.deltaTxt)) }.buttonStyle(.plain)
                }
                if let fol = c.fol, !fol.isEmpty {
                    NavigationLink { CopainsView() } label: { HomeLine(icon: "person.2.fill", t: "Tes copains", s: fol[0].n + " · " + fol[0].s) }.buttonStyle(.plain)
                }
                // 4.76 (audit montre) : la fiche « Ton service » était envoyée par l'iPhone mais jamais affichée
                // 4.93 : elle entre dans l'encart « Ta saison » quand il existe
                if c.tsn == nil, let sv = c.serve, sv.n > 0, let f = sv.first {
                    NavigationLink { ServiceDetail() } label: { HomeLine(icon: "tennisball.fill", t: "Ton service", s: "\(f) % de 1res balles · \(sv.n) match" + (sv.n > 1 ? "s" : "")) }.buttonStyle(.plain)
                }
                if c.rank.isEmpty {
                    Text("Ouvre Montée sur ton iPhone pour retrouver ton classement et tes adversaires.")
                        .font(.fig(size: 11)).foregroundColor(.secondary).multilineTextAlignment(.center)
                }
            }
        }
        // 4.158.0 : barre du haut visible mais sans titre : + à gauche, heure au centre, calendrier à droite
        .toolbar {
            ToolbarItem(placement: .topBarLeading) {
                // 4.164.1 (Yann, 15/12) : rond plein de la taille du calendrier. borderedProminent étirait le bouton en pilule
                // haute dans la barre d'outils watchOS : on dessine nous-mêmes le rond, sans style système.
                Button { play = true } label: {
                    Image(systemName: "plus").font(.fig(size: 18, weight: .heavy)).foregroundColor(.black)
                        .frame(width: 38, height: 38).background(Circle().fill(Color.balle)).contentShape(Circle())
                }
                .buttonStyle(.plain).accessibilityLabel("Lancer un match ou un entraînement")
            }
            // 4.158.0 (Yann, 15/12, façon Bevel) : un bouton dans chaque coin, watchOS centre alors l'heure ; à droite, « Ce qui arrive »
            ToolbarItem(placement: .topBarTrailing) {
                NavigationLink { AVenirView() } label: {
                    Image(systemName: "calendar").font(.fig(size: 17, weight: .semibold))
                }
                .accessibilityLabel("Ce qui arrive")
            }
        }
        .containerBackground(for: .navigation) { AppBackground() }
        .navigationDestination(isPresented: $draft.openSetup) {
            if link.canPlay { SetupView() } else { PlusView() }
        }
        .navigationDestination(isPresented: $link.openAce) { AceDetail() }
        .sheet(isPresented: $forme) { FormeSheet() }
        .sheet(isPresented: $play) {
            PlaySheet { kind in
                play = false
                if kind == "match" { DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { draft.openSetup = true } }
                else if kind == "seance" { DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { PhoneLink.startSeance(json: PhoneLink.shared.ctx.seance) } }
                else { DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { startTraining() } }
            }
        }
        .task { await link.checkStore() }
        .onAppear { if link.openPlay { link.openPlay = false; play = true } }
        .onChange(of: link.openPlay) { _, v in if v { link.openPlay = false; play = true } }
    }
}

/// 3.30 : le + de l'accueil : Match ou Entraînement
struct PlaySheet: View {
    @ObservedObject var link = PhoneLink.shared
    let pick: (String) -> Void
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 8) {
                    Button { pick("match") } label: { HomeButton(icon: "play.fill", t: "Match", s: "on compte les points", main: true).frame(maxWidth: .infinity) }.buttonStyle(.plain)
                    // 3.61 : un jour de séance, Entraînement demande « Séance du jour » ou « Libre »
                    if let plan = link.todayPlan {
                        NavigationLink { TrainChoiceView(plan: plan, pick: pick) } label: { HomeButton(icon: "heart.fill", t: "Entraînement", s: "séance du jour ou libre", main: false).frame(maxWidth: .infinity) }.buttonStyle(.plain)
                        Text("Ta séance du jour est prête.").font(.fig(size: 11, weight: .semibold)).foregroundColor(.balle).multilineTextAlignment(.center)
                    } else {
                        Button { pick("train") } label: { HomeButton(icon: "heart.fill", t: "Entraînement", s: "sans score · gratuit", main: false).frame(maxWidth: .infinity) }.buttonStyle(.plain)
                    }
                    if !link.hasPlus && !link.freeUsed {
                        Text("1 match au poignet offert chaque mois.").font(.fig(size: 11, weight: .semibold)).foregroundColor(.balle).multilineTextAlignment(.center)
                    }
                }.padding(.horizontal, 2)
            }
            .navigationTitle("Jouer")
            .containerBackground(for: .navigation) { AppBackground() }
        }
    }
}

/// 3.32 : Victoires (page) : % sur 12 mois, V/D, selon l'adversaire
struct VictoiresDetail: View {
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        let r = link.ctx.rings
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                // 4.86 (Yann, 3/12, maquette validée) : grand anneau, V · D dessous (pas dans l'anneau), une ligne par groupe
                DetailTitle(t: "Victoires · 12 mois", color: .gazon)
                BigRing(value: Double(r?.win ?? 0) / 100, color: .gazon, size: 92, line: 9) {
                    Text("\(r?.win ?? 0) %").font(.fig(size: 26, weight: .bold)).monospacedDigit()
                }
                if let v = r?.v, let d = r?.d {
                    Text("\(v) V · \(d) D").font(.fig(size: 13, weight: .bold)).foregroundColor(Color(white: 0.8)).frame(maxWidth: .infinity)
                }
                if let gs = r?.groups, !gs.isEmpty {
                    RowBox {
                        ForEach(Array(gs.enumerated()), id: \.offset) { i, g in
                            let p = g.n > 0 ? Double(g.v) / Double(g.n) : 0
                            if i > 0 { RowLine() }
                            ValueRow(v: "\(g.v)", unit: "sur \(g.n)", label: g.k, color: p >= 0.5 ? .gazon : .terre)
                        }
                    }
                }
            }
        }.containerBackground(for: .navigation) { AppBackground() }
    }
}

/// 3.32 : Niveau joué (page)
struct NiveauDetail: View {
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        let r = link.ctx.rings, blue = Color.bleuDur
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                DetailTitle(t: "Niveau joué", color: blue)
                Text(r?.lvl ?? "–").font(.fig(size: 34, weight: .heavy))
                if let cur = r?.cur { Text("ton classement : " + cur).font(.fig(size: 13, weight: .bold)).foregroundColor(.secondary) }
                if let say = r?.say { Glass(tint: blue) { Text(say).font(.fig(size: 13, weight: .heavy)).fixedSize(horizontal: false, vertical: true) } }
                if let n = r?.lvlN { Text("D'après tes \(n) matchs sur 12 mois.").font(.fig(size: 11, weight: .semibold)).foregroundColor(.secondary) }
            }
        }.containerBackground(for: .navigation) { AppBackground() }
    }
}

/// 3.32 : Forme (fiche par le bas) : 6 derniers, la phrase, les séries
struct FormeSheet: View {
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        let c = link.ctx, f = c.form ?? [], r = c.rings
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                Text("Ta forme").font(.fig(size: 17, weight: .heavy))
                HStack(spacing: 3) {
                    // 3.36 : 6 derniers matchs (comme sur l'iPhone) : pastilles un peu plus petites pour tenir sur 40 mm
                    ForEach(Array(f.enumerated()), id: \.offset) { _, x in
                        Text(x).font(.fig(size: 11.5, weight: .heavy)).foregroundColor(x == "V" ? .encre : terreInk)
                            .frame(width: 22, height: 22).background(x == "V" ? Color.gazon : Color.terre).clipShape(Circle())
                    }
                }
                if let s = r?.formSay { Text(s).font(.fig(size: 13, weight: .heavy)).fixedSize(horizontal: false, vertical: true) }
                HStack(spacing: 6) {
                    if let n = r?.streakN, let k = r?.streakR { StatTile(k: "série en cours", v: "\(n) \(k)") }
                    if let b = r?.best { StatTile(k: "meilleure série", v: "\(b) V") }
                }
            }.padding(.horizontal, 2)
        }
    }
}

/// Couleur d'une stat en % : orange sous le seuil bas, vert au-dessus du seuil haut, bleu entre les deux
func gaugeColor(_ pct: Int, low: Int = 40, high: Int = 60) -> Color {
    pct < low ? .terre : pct >= high ? .gazon : Color.bleuDur
}

/// Mental : 1er set gagné → match, 3e set, tie-breaks… (12 mois)
struct MentalDetail: View {
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 9) {
                DetailTitle(t: "Mental · 12 mois", color: .gazon)
                ForEach(link.ctx.mental ?? [], id: \.self) { m in
                    let p = m.n > 0 ? Int((Double(m.v) * 100 / Double(m.n)).rounded()) : 0
                    VStack(alignment: .leading, spacing: 3) {
                        HStack {
                            Text(m.k).font(.fig(size: 12.5, weight: .bold)).lineLimit(1).minimumScaleFactor(0.8)
                            Spacer(minLength: 4)
                            Text("\(m.v)/\(m.n)").font(.fig(size: 13, weight: .heavy)).foregroundColor(gaugeColor(p))
                        }
                        BallBar(value: Double(p) / 100, color: gaugeColor(p))
                    }
                }
                Text("D'après les scores de tes matchs.").font(.fig(size: 11, weight: .semibold)).foregroundColor(.secondary)
            }
        }.containerBackground(for: .navigation) { AppBackground() }
    }
}

// MARK: - Détails ouverts depuis l'accueil

/// En-tête d'un détail : petit titre en couleur
struct DetailTitle: View {
    let t: String
    let color: Color
    var body: some View { Text(t.uppercased()).font(.fig(size: 12, weight: .heavy)).foregroundColor(color).frame(maxWidth: .infinity, alignment: .leading) }
}

/// Barre terminée par une balle de tennis (même dessin que l'iPhone)
struct BallBar: View {
    let value: Double
    var color: Color = .balle
    var body: some View {
        GeometryReader { g in
            let f = CGFloat(max(0, min(1, value))), x = (g.size.width - 18) * f
            ZStack(alignment: .leading) {
                Capsule().fill(Color.white.opacity(0.14)).frame(height: 8)
                Capsule().fill(color).frame(width: x + 9, height: 8)
                ZStack {
                    Circle().fill(color)
                    Path { p in
                        p.move(to: CGPoint(x: 3, y: 4.5)); p.addCurve(to: CGPoint(x: 3, y: 13.5), control1: CGPoint(x: 6.5, y: 7), control2: CGPoint(x: 6.5, y: 11))
                        p.move(to: CGPoint(x: 15, y: 4.5)); p.addCurve(to: CGPoint(x: 15, y: 13.5), control1: CGPoint(x: 11.5, y: 7), control2: CGPoint(x: 11.5, y: 11))
                    }.stroke(Color.black.opacity(0.55), style: StrokeStyle(lineWidth: 1.3, lineCap: .round))
                }.frame(width: 18, height: 18).offset(x: x)
            }.frame(height: 18)
        }.frame(height: 18)
    }
}

/// 4.86 (maquette validée, Yann 3/12) : la même carte que « Ton classement » sur l'iPhone : tes points sur la barre, ce qui manque, tes chances
struct MonteeDetail: View {
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        let c = link.ctx
        ScrollView {
            VStack(alignment: .leading, spacing: 9) {
                VStack(alignment: .leading, spacing: 2) {
                    Eyebrow(t: "Ta montée")
                    if let r = c.relLabel {
                        Text(nb("sortie du " + r + ((c.rel ?? 0) > 0 ? " · J-\(c.rel ?? 0)" : "")))
                            .font(.fig(size: 12, weight: .semibold)).foregroundColor(Color(white: 0.68)).lineLimit(1).minimumScaleFactor(0.8)
                    }
                }
                RowBox {
                    VStack(alignment: .leading, spacing: 4) {
                        if let t = c.tot, let n = c.norme {
                            // Yann (3/12) : « 272 / 360 » faisait bancal : tes points en grand, la cible dessous
                            ValueRow(v: "\(t)", unit: "pts", label: "tes points · il en faut \(n)" + (c.next.isEmpty ? "" : " pour"), rank: c.next.isEmpty ? nil : c.next, size: 28)
                        } else {
                            ValueRow(v: "\(c.pct ?? 0)", unit: "%", label: c.next.isEmpty ? "de tes points" : "de tes points pour", rank: c.next.isEmpty ? nil : c.next, size: 24)
                        }
                        BallBar(value: Double(c.pct ?? 0) / 100).padding(.bottom, 9)
                    }
                    if let g = c.gap {
                        RowLine()
                        if g > 0 { ValueRow(v: "\(g)", unit: "pts", label: "il te manque", color: .balle) }
                        else { ValueRow(v: c.short.isEmpty ? "Tu as les points" : c.short, label: "", color: .gazon, size: 17) }
                    }
                    if let ch = c.chances {
                        RowLine()
                        NavigationLink { ChancesDetail(ch: ch) } label: {
                            HStack(spacing: 4) {
                                ValueRow(v: OddsBall(p: ch.p).label, unit: "%", label: ch.down == true ? "tes chances de te maintenir" : "tes chances d'être", rank: ch.down == true ? nil : ch.t, color: Color.bleuDur)
                                Chevron()
                            }.contentShape(Rectangle())
                        }.buttonStyle(.plain)
                    }
                }
                if let s = c.sub ?? (c.short.isEmpty ? nil : c.short), !s.isEmpty {
                    Text(nb(s)).font(.fig(size: 12.5, weight: .semibold)).foregroundColor(Color(white: 0.78)).fixedSize(horizontal: false, vertical: true).padding(.horizontal, 4)
                }
            }
        }.containerBackground(for: .navigation) { AppBackground() }
    }
}

/// 4.86 : le petit chevron des lignes qui s'ouvrent
struct Chevron: View {
    var body: some View { Image(systemName: "chevron.right").font(.fig(size: 11, weight: .bold)).foregroundColor(Color(white: 0.5)) }
}

/// 4.86 (maquette validée) : le bilan en grand, tes pastilles douces, puis le score de chaque match en premier
/// Un match en lignes à plat : le score d'abord (une case par set), puis « V · nom », puis « classement · date »
/// (Ta forme, et 4.93 : Ta saison)
struct RecentRow: View {
    let m: WRecent
    var star = false
    var body: some View {
        let col: Color = m.r == "V" ? .gazon : .terre
        VStack(alignment: .leading, spacing: 2) {
            if m.score.isEmpty { Text(m.r == "V" ? "Victoire" : "Défaite").font(.fig(size: 17, weight: .bold)) }
            else { SetChips(score: m.score).padding(.bottom, 3) }
            HStack(spacing: 4) {
                Text(m.r).font(.fig(size: 10.5, weight: .heavy)).foregroundColor(col)
                    .padding(.horizontal, 5).padding(.vertical, 1).background(Capsule().fill(col.opacity(0.2)))
                Text(m.opp).lineLimit(1)
                if star { Text("★ la plus belle").foregroundColor(.balle).lineLimit(1).layoutPriority(1) }
            }.font(.fig(size: 12, weight: .semibold)).foregroundColor(Color(white: 0.7))
            // Yann (3/12) : « V · nom », puis dessous « classement · date »
            if !m.rank.isEmpty || !(m.d ?? "").isEmpty {
                HStack(spacing: 4) {
                    if !m.rank.isEmpty { RankTag(r: m.rank, size: 11) }
                    if let d = m.d, !d.isEmpty { Text((m.rank.isEmpty ? "" : "· ") + d).lineLimit(1) }
                }.font(.fig(size: 11, weight: .medium)).foregroundColor(Color(white: 0.56))
            }
        }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 12)
    }
}

struct FormeDetail: View {
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        let c = link.ctx, f = c.form ?? [], nV = f.filter { $0 == "V" }.count, rec = c.recent ?? []
        ScrollView {
            VStack(alignment: .leading, spacing: 9) {
                VStack(alignment: .leading, spacing: 2) {
                    Eyebrow(t: "Ta forme", color: .gazon)
                    Text(f.isEmpty ? "pas encore de match" : "tes \(f.count) derniers matchs").font(.fig(size: 12, weight: .semibold)).foregroundColor(Color(white: 0.68))
                }
                if !f.isEmpty {
                    RowBox {
                        ValueRow(v: "\(nV) V sur \(f.count)", label: (c.streak ?? "").lowercased(), size: 28)
                        RowLine()
                        HStack(spacing: 4) {
                            ForEach(Array(f.enumerated()), id: \.offset) { _, r in
                                let col: Color = r == "V" ? .gazon : .terre
                                Text(r).font(.fig(size: 12, weight: .heavy)).foregroundColor(col)
                                    .frame(width: 24, height: 24).background(Circle().fill(col.opacity(0.2)))
                            }
                        }.padding(.vertical, 9)
                    }
                }
                if !rec.isEmpty {
                    RowBox {
                        ForEach(Array(rec.enumerated()), id: \.offset) { i, m in
                            if i > 0 { RowLine() }
                            RecentRow(m: m)
                        }
                    }
                }
            }
        }.containerBackground(for: .navigation) { AppBackground() }
    }
}

/// 4.93 (Yann, maquette validée le 4/12) : « Ta saison » en bas de l'accueil : ce que tu as fait de bien sur 12 mois.
/// Le bilan V · D n'y est pas (il est déjà sous l'anneau Victoires) ; ton service compté à la montre y entre.
struct SeasonBox: View {
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        let c = link.ctx
        if let s = c.tsn {
            let sv = c.serve, first = (sv?.n ?? 0) > 0 ? sv?.first : nil
            let showBs = (s.bs ?? 0) >= 2
            VStack(alignment: .leading, spacing: 6) {
                HStack(alignment: .firstTextBaseline) {
                    SecTitle(t: "Ta saison")
                    Text("12 mois").font(.fig(size: 11.5, weight: .semibold)).foregroundColor(Color(white: 0.56)).fixedSize()
                }.padding(.horizontal, 4)
                RowBox {
                    if s.perfs > 0 {
                        NavigationLink { SeasonDetail() } label: {
                            HStack(spacing: 4) {
                                ValueRow(v: "\(s.perfs)", unit: s.perfs > 1 ? "perfs" : "perf", label: "contre mieux classé que toi", color: .balle)
                                Chevron()
                            }.contentShape(Rectangle())
                        }.buttonStyle(.plain)
                    }
                    if let b = s.best {
                        if s.perfs > 0 { RowLine() }
                        NavigationLink { SeasonDetail() } label: {
                            HStack(spacing: 4) {
                                VStack(alignment: .leading, spacing: 1) {
                                    RankTag(r: b.rank, size: 22).foregroundColor(.white)
                                    Text(nb("ta plus belle victoire · " + b.opp)).font(.fig(size: 12, weight: .medium)).foregroundColor(Color(white: 0.68))
                                        .fixedSize(horizontal: false, vertical: true)
                                }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 8)
                                Chevron()
                            }.contentShape(Rectangle())
                        }.buttonStyle(.plain)
                    }
                    if showBs {
                        RowLine()
                        ValueRow(v: "\(s.bs ?? 0)", unit: "de suite", label: "ta meilleure série de victoires", color: .gazon)
                    }
                    if let f = first, let n = sv?.n {
                        RowLine()
                        NavigationLink { ServiceDetail() } label: {
                            HStack(spacing: 4) {
                                ValueRow(v: "\(f)", unit: "%", label: "de 1res balles · \(n) match" + (n > 1 ? "s" : "") + " à la montre")
                                Chevron()
                            }.contentShape(Rectangle())
                        }.buttonStyle(.plain)
                    }
                }
            }
        }
    }
}

/// 4.93 : la page « Ta saison » : le nombre de perfs en grand, Ace une fois, puis chaque perf (score d'abord).
/// Sans perf : ta plus belle victoire prend la place, et Ace dit la prochaine marche.
struct SeasonDetail: View {
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        let s = link.ctx.tsn
        ScrollView {
            VStack(alignment: .leading, spacing: 9) {
                VStack(alignment: .leading, spacing: 2) {
                    Eyebrow(t: "Ta saison")
                    Text(nb("12 mois" + ((s?.since).map { " · " + $0 } ?? ""))).font(.fig(size: 12, weight: .semibold)).foregroundColor(Color(white: 0.68)).lineLimit(1).minimumScaleFactor(0.8)
                }
                if let s = s {
                    if s.perfs > 0 {
                        ValueRow(v: "\(s.perfs)", unit: s.perfs > 1 ? "perfs" : "perf", label: "tes victoires contre mieux classé que toi", color: .balle, size: 30).padding(.horizontal, 2)
                    } else {
                        ValueRow(v: "0", unit: "perf", label: "pas encore de victoire contre mieux classé", size: 30).padding(.horizontal, 2)
                    }
                    if let a = s.ace, !a.isEmpty { AceBubble(mood: s.perfs > 0 ? "joie" : "parle", t: a, size: 30) }
                    let list = s.list ?? []
                    if s.perfs > 0 && !list.isEmpty {
                        SecTitle(t: "Tes perfs")
                        RowBox {
                            ForEach(Array(list.enumerated()), id: \.offset) { i, m in
                                if i > 0 { RowLine() }
                                RecentRow(m: m, star: i == 0 && list.count > 1)
                            }
                        }
                    } else if let b = s.best {
                        SecTitle(t: "Ta plus belle victoire")
                        RowBox { RecentRow(m: b) }
                    }
                    if let n = s.bs, n >= 2 {
                        SecTitle(t: "Ta meilleure série")
                        RowBox {
                            ValueRow(v: "\(n)", unit: "victoires", label: "d'affilée" + ((s.bsEnd).map { " · jusqu'au " + $0 } ?? ""), color: .gazon)
                        }
                    }
                }
            }
        }.containerBackground(for: .navigation) { AppBackground() }
    }
}

struct ServiceDetail: View {
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        let sv = link.ctx.serve
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                DetailTitle(t: "Ton service", color: Color.bleuDur)
                if let sv = sv {
                    Text(sv.first.map { "\($0) %" } ?? "–").font(.fig(size: 30, weight: .heavy))
                    Text("de 1res balles · \(sv.n) match" + (sv.n > 1 ? "s" : "") + " à la montre").font(.fig(size: 12, weight: .bold)).foregroundColor(.secondary)
                    LazyVGrid(columns: [GridItem(.flexible(), spacing: 6), GridItem(.flexible(), spacing: 6)], spacing: 6) {
                        if let b = sv.bpWon { StatTile(k: "Balles de break", v: "\(b) % gagnées", color: .balle) }
                        if let b = sv.bpSaved { StatTile(k: "À sauver", v: "\(b) % sauvées", color: .gazon) }
                        if let h = sv.held { StatTile(k: "Jeux tenus", v: "\(h) %") }
                        if let d = sv.df { StatTile(k: "Doubles fautes", v: String(format: "%.1f", d).replacingOccurrences(of: ".", with: ",")) }
                    }
                    if let t = sv.trend, t != 0 {
                        Text((t > 0 ? "↗ +" : "↘ ") + "\(t) pts de 1res balles sur tes 3 derniers").font(.fig(size: 11, weight: .bold)).foregroundColor(t > 0 ? .gazon : .terre)
                    }
                } else {
                    Text("Compte un match à la montre : ton service s'affichera ici.").font(.fig(size: 13, weight: .semibold)).foregroundColor(.secondary)
                }
            }
        }.containerBackground(for: .navigation) { AppBackground() }
    }
}

/// 4.86 (Yann, 3/12 : « le score est un peu dur à lire ») : un set par case, les sets gagnés en clair, les perdus en gris
struct SetChips: View {
    let score: String
    var body: some View {
        let sets = score.split(separator: " ").map(String.init)
        HStack(spacing: 7) {
            ForEach(Array(sets.enumerated()), id: \.offset) { _, x in
                let p = x.split(separator: "-").compactMap { s in Int(s.prefix { c in c.isNumber }) }
                let won = p.count == 2 && p[0] > p[1]
                Text(x.replacingOccurrences(of: "-", with: "–")).font(.fig(size: 15, weight: won ? .bold : .semibold)).monospacedDigit()
                    .foregroundColor(won ? .white : Color(white: 0.62)).lineLimit(1).minimumScaleFactor(0.7)
                    .padding(.horizontal, 7).padding(.vertical, 4)
                    .background(RoundedRectangle(cornerRadius: 8, style: .continuous).fill(Color.white.opacity(won ? 0.14 : 0.05)))
            }
        }
    }
}

/// 4.86 (maquette validée, Yann 3/12) : comme la fiche Face-à-face de l'iPhone : « La revanche » ou « Le match »,
/// le face-à-face et tes chances en grand dans un encart, Ace une fois, puis le plan
struct OppDetail: View {
    @ObservedObject var link = PhoneLink.shared
    let nx: WNext
    var body: some View {
        let revanche = (nx.fd ?? 0) > (nx.fv ?? 0) && !nx.when.isEmpty
        let hard = nx.mode == "impossible" || nx.mode == "abyssal"
        ScrollView {
            VStack(alignment: .leading, spacing: 9) {
                VStack(alignment: .leading, spacing: 2) {
                    Eyebrow(t: nx.when.isEmpty ? "Consulté récemment" : nb((revanche ? "La revanche · " : "Le match · ") + nx.when), color: revanche ? .balle : (nx.when.isEmpty ? .secondary : .bleuDur))
                    Text(nx.name).font(.fig(size: 20, weight: .heavy)).lineLimit(2).minimumScaleFactor(0.8)
                    if !nx.rank.isEmpty { RankTag(r: nx.rank, size: 12).foregroundColor(Color(white: 0.7)) }
                }
                if hard {
                    // 3.34 : écart énorme : pas de conseil tactique, le même ton que l'iPhone
                    let imp = nx.mode == "impossible", col: Color = imp ? Color.violet : Color(red: 0.95, green: 0.82, blue: 0.29)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(imp ? "MISSION IMPOSSIBLE" : "L'ÉCART ABYSSAL").font(.fig(size: 10, weight: .heavy)).kerning(0.8).foregroundColor(col)
                        Text(imp ? "< 5 %" : nb("\(nx.gap ?? 5) échelons")).font(.fig(size: 26, weight: .heavy)) // 4.16 : jamais « 0 % »
                        Text(imp ? "Sur un malentendu, ça peut marcher." : "Le seul qui peut te battre aujourd'hui, c'est toi.")
                            .font(.fig(size: 12, weight: .bold)).fixedSize(horizontal: false, vertical: true)
                    }
                    .padding(10).frame(maxWidth: .infinity, alignment: .leading)
                    .background(col.opacity(0.16)).clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                    Glass {
                        Text(imp ? "Objectif : lui prendre un jeu.\nEt une photo à la fin." : "Objectif : gagner sans perdre un set.\nPas d'amortie « pour voir ».")
                            .font(.fig(size: 12, weight: .bold)).fixedSize(horizontal: false, vertical: true)
                    }
                } else {
                    let hasF = nx.fv != nil && nx.fd != nil
                    if hasF || nx.p != nil || !nx.h2h.isEmpty {
                        RowBox {
                            if let v = nx.fv, let d = nx.fd {
                                let col: Color = v > d ? .gazon : v < d ? .terre : .white
                                VStack(alignment: .leading, spacing: 3) {
                                    HStack(alignment: .firstTextBaseline, spacing: 0) {
                                        Text("\(v)").foregroundColor(col)
                                        Text(" – ").foregroundColor(Color(white: 0.6))
                                        Text("\(d)").foregroundColor(col)
                                    }.font(.fig(size: 26, weight: .bold)).monospacedDigit()
                                    FafSquares(seq: nx.fseq ?? "", size: 8)
                                    Text(nb("vos face-à-face" + ((nx.last ?? "").isEmpty ? "" : " · dernier " + (nx.last ?? ""))))
                                        .font(.fig(size: 12, weight: .medium)).foregroundColor(Color(white: 0.68)).fixedSize(horizontal: false, vertical: true)
                                }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 8)
                            } else if !nx.h2h.isEmpty {
                                ValueRow(v: nx.h2h, label: "vos face-à-face")
                            }
                            if let p = nx.p {
                                if hasF || !nx.h2h.isEmpty { RowLine() }
                                ValueRow(v: OddsBall(p: p).label, unit: "%", label: "tes chances de gagner", color: OddsBall.color(nx.pc))
                            }
                        }
                    }
                    // Ace une seule fois : sa phrase sur ce match
                    if !nx.tip.isEmpty { AceBubble(mood: (nx.p ?? 50) >= 40 ? "joie" : "repos", t: nx.tip + (nx.tipS.isEmpty ? "" : " " + nx.tipS), size: 30) }
                    OppCoach(nx: nx, showTip: false)
                }
                NavigationLink {
                    if link.canPlay { ServerView(opp: WOpp(id: (nx.id ?? "").isEmpty ? "new" : nx.id!, name: nx.name, rank: nx.rank, p: nx.p, tip: nx.tip, sx: nx.sx, plan: nx.plan, forts: nx.forts, faibles: nx.faibles)) } else { PlusView() }
                } label: { Label("Lancer le match", systemImage: "play.fill") }
                .buttonStyle(Wide(bg: .balle, fg: .black))
            }
        }.containerBackground(for: .navigation) { AppBackground() }
    }
}

/// 3.42 : le plan de jeu et son jeu, sur la fiche de l'adversaire (Montée+ ou match offert du mois)
/// 3.49 : le face-à-face sur la fiche de l'adversaire : bilan en grand (vert devant, terre derrière), un carré par match
struct FafBlock: View {
    let v: Int; let d: Int; let seq: String; let last: String?
    var col: Color { v > d ? .gazon : v < d ? .terre : .white }
    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            HStack(alignment: .firstTextBaseline, spacing: 0) {
                Text("\(v)").foregroundColor(col)
                Text(" – ").foregroundColor(.secondary).font(.fig(size: 30, weight: .medium))
                Text("\(d)").foregroundColor(col)
            }.font(.fig(size: 40, weight: .heavy))
            FafSquares(seq: seq, size: 10)
            if let l = last, !l.isEmpty { Text("Dernier : " + l).font(.fig(size: 12, weight: .semibold)).foregroundColor(.secondary) }
        }
    }
}
struct FafSquares: View {
    let seq: String; let size: CGFloat
    var body: some View {
        HStack(spacing: 3) {
            ForEach(Array(seq.suffix(10).enumerated()), id: \.offset) { _, r in
                RoundedRectangle(cornerRadius: size / 3.5, style: .continuous).fill(r == "V" ? Color.gazon : Color.terre.opacity(0.6)).frame(width: size, height: size)
            }
        }
    }
}

/// 3.49 : tes chances de monter (même calcul que l'iPhone)
struct ChancesDetail: View {
    let ch: WChances
    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                DetailTitle(t: ch.down == true ? "Te maintenir" : "Tes chances de monter", color: .balle)
                ZStack {
                    Circle().stroke(Color.card, lineWidth: 10)
                    Circle().trim(from: 0, to: max(0.02, Double(ch.p) / 100)).stroke(Color.balle, style: StrokeStyle(lineWidth: 10, lineCap: .round)).rotationEffect(.degrees(-90))
                    Text("\(ch.p)%").font(.fig(size: 28, weight: .heavy))
                }.frame(width: 96, height: 96)
                Text(ch.t + " le " + ch.rel).font(.fig(size: 13, weight: .bold)).foregroundColor(.secondary)
                if !ch.deltaTxt.isEmpty { Text(ch.deltaTxt + " cette semaine").font(.fig(size: 13, weight: .heavy)).foregroundColor((ch.delta ?? 0) > 0 ? .gazon : .terre) }
            }.frame(maxWidth: .infinity)
        }.containerBackground(for: .navigation) { AppBackground() }
    }
}

struct OppCoach: View {
    @ObservedObject var link = PhoneLink.shared
    let nx: WNext
    /// 4.86 : la fiche du match montre déjà la phrase d'Ace (Ace une seule fois par écran)
    var showTip = true
    var body: some View {
        let steps = Array((nx.plan ?? []).filter { ($0.th ?? "") != "obj" && ($0.th ?? "") != "planb" }.prefix(3))
        let obj = (nx.plan ?? []).filter { ($0.th ?? "") == "obj" }
        VStack(alignment: .leading, spacing: 9) {
            if nx.fv == nil, let last = nx.last, !last.isEmpty {
                Text(nb("La dernière fois : " + last)).font(.fig(size: 11.5, weight: .bold)).foregroundColor(.secondary)
            }
            if nx.plan?.isEmpty == false, !steps.isEmpty || !link.canPlay {
                SecTitle(t: nx.rv == true ? "Ta revanche" : "Ton plan")
                if link.canPlay {
                    RowBox {
                        ForEach(Array(steps.enumerated()), id: \.offset) { i, st in
                            if i > 0 { RowLine() }
                            HStack(alignment: .top, spacing: 8) {
                                Text("\(i + 1)").font(.fig(size: 12, weight: .heavy)).foregroundColor(.black)
                                    .frame(width: 20, height: 20).background(st.k == "pro" ? Color.terre : Color.balle).clipShape(Circle())
                                VStack(alignment: .leading, spacing: 1) {
                                    Text(st.t).font(.fig(size: 14, weight: .heavy)).fixedSize(horizontal: false, vertical: true)
                                    if let s = st.s, !s.isEmpty { Text(s).font(.fig(size: 11)).foregroundColor(.secondary).lineLimit(2) }
                                }
                            }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 8)
                        }
                    }
                } else {
                    Glass {
                        VStack(alignment: .leading, spacing: 3) {
                            Text("Le plan au poignet, c'est Montée+").font(.fig(size: 13, weight: .heavy)).fixedSize(horizontal: false, vertical: true)
                            Text("Ton match offert du mois est utilisé. Le plan reste sur ton iPhone, gratuit.").font(.fig(size: 11)).foregroundColor(.secondary).fixedSize(horizontal: false, vertical: true)
                        }
                    }
                }
            } else if showTip, !nx.tip.isEmpty { Quote(t: nx.tip + (nx.tipS.isEmpty ? "" : " " + nx.tipS)) }
            // 3.56 : tes objectifs de jeu, avec la couleur de leur catégorie
            if !obj.isEmpty {
                SecTitle(t: "Ton match du jour")
                RowBox {
                    ForEach(Array(obj.enumerated()), id: \.offset) { i, st in
                        if i > 0 { RowLine() }
                        HStack(alignment: .firstTextBaseline, spacing: 6) {
                            Circle().fill(goalColor(st.k)).frame(width: 8, height: 8)
                            Text(st.t).font(.fig(size: 14, weight: .heavy)).fixedSize(horizontal: false, vertical: true)
                        }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 8)
                    }
                }
            }
            if link.canPlay, (nx.forts?.isEmpty == false || nx.faibles?.isEmpty == false) {
                SecTitle(t: "Son jeu")
                RowBox {
                    if let f = nx.forts, !f.isEmpty { ValueRow(v: f.joined(separator: ", ").capitalizedFirst, label: f.count > 1 ? "ses points forts" : "son point fort", color: .gazon, size: 16, lines: 2) }
                    if nx.forts?.isEmpty == false, nx.faibles?.isEmpty == false { RowLine() }
                    if let w = nx.faibles, !w.isEmpty { ValueRow(v: w.joined(separator: ", ").capitalizedFirst, label: w.count > 1 ? "ses points faibles" : "son point faible", color: .terre, size: 16, lines: 2) }
                }
            }
        }
    }
}

extension String {
    /// « coup droit » → « Coup droit »
    var capitalizedFirst: String { prefix(1).uppercased() + dropFirst() }
}

/// 4.86 (maquette validée, Yann 3/12) : le chiffre du mois en grand, le graphique dans son encart, puis une victoire qui sort par ligne
struct DefendDetail: View {
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        let c = link.ctx, ms = c.defMonths ?? [], now = c.defNow ?? 0
        let mx = Double(ms.map { max($0.total, $0.norme) }.max() ?? 1)
        let lost: [(m: String, w: WLost)] = ms.flatMap { m in m.lost.map { (m: m.m, w: $0) } }
        ScrollView {
            VStack(alignment: .leading, spacing: 9) {
                VStack(alignment: .leading, spacing: 2) {
                    Eyebrow(t: "Points à défendre", color: .terre)
                    if let l = c.defLabel, !l.isEmpty {
                        HStack(spacing: 4) { Text("pour rester"); RankTag(r: l, size: 12) }
                            .font(.fig(size: 12, weight: .semibold)).foregroundColor(Color(white: 0.68))
                    }
                }
                RowBox {
                    ValueRow(v: now > 0 ? "−\(now)" : "0", unit: "pts", label: (now > 0 ? "sortent en " : "rien ne sort en ") + (c.thisMonth ?? "ce moment"), color: now > 0 ? .terre : .gazon, size: 30)
                    if !ms.isEmpty {
                        RowLine()
                        VStack(alignment: .leading, spacing: 4) {
                            HStack(alignment: .bottom, spacing: 4) {
                                ForEach(Array(ms.enumerated()), id: \.offset) { i, m in
                                    VStack(spacing: 2) {
                                        RoundedRectangle(cornerRadius: 5).fill(m.total < m.norme ? Color.terre : Color.gazon).opacity(m.lost.isEmpty && i != 0 ? 0.4 : 1)
                                            .frame(height: max(6, 64 * Double(m.total) / mx))
                                        Text(m.m.replacingOccurrences(of: ".", with: "")).font(.fig(size: 10.5, weight: .bold)).foregroundColor(.secondary).lineLimit(1).minimumScaleFactor(0.7)
                                    }
                                }
                            }.frame(height: 80)
                            Text("tes points, les 6 prochains mois").font(.fig(size: 11.5, weight: .medium)).foregroundColor(Color(white: 0.6))
                        }.padding(.vertical, 9)
                    }
                }
                if lost.isEmpty {
                    Text("Aucune victoire ne sort d'ici 6 mois.").font(.fig(size: 12, weight: .semibold)).foregroundColor(.secondary).padding(.horizontal, 4)
                } else {
                    SecTitle(t: "Ce qui sort")
                    RowBox {
                        ForEach(Array(lost.enumerated()), id: \.offset) { i, x in
                            if i > 0 { RowLine() }
                            HStack(alignment: .firstTextBaseline, spacing: 8) {
                                Text("−\(x.w.pts)").font(.fig(size: 19, weight: .bold)).monospacedDigit().foregroundColor(.terre).frame(minWidth: 38, alignment: .leading)
                                HStack(spacing: 4) {
                                    Text(x.m + " · " + x.w.opp).lineLimit(1).minimumScaleFactor(0.8)
                                    if !x.w.rank.isEmpty { RankTag(r: x.w.rank, size: 11) }
                                }.font(.fig(size: 12, weight: .semibold)).foregroundColor(Color(white: 0.75))
                                Spacer(minLength: 0)
                            }.padding(.vertical, 8)
                        }
                    }
                }
            }
        }.containerBackground(for: .navigation) { AppBackground() }
    }
}

struct PlusView: View {
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                Text("Montée+").font(.fig(size: 20, weight: .heavy)).foregroundColor(.balle)
                Text("Le score au poignet, Faute et Double faute, ton cardio et tes stats de service.")
                    .font(.fig(size: 13, weight: .semibold)).fixedSize(horizontal: false, vertical: true)
                Text("Ton match offert du mois est utilisé. Le prochain arrive le 1er du mois, ou abonne-toi dans Montée sur ton iPhone : menu › Montée+.")
                    .font(.fig(size: 12)).foregroundColor(.secondary).fixedSize(horizontal: false, vertical: true)
                Button("Déjà abonné ? Vérifier") { Task { await link.checkStore() } }
                    .font(.fig(size: 13, weight: .bold))
            }
        }.navigationTitle("Montée+")
    }
}

// MARK: - Cartes de métriques (sous le bouton, on les fait défiler à la couronne)

struct Card<Content: View>: View {
    let title: String
    var color: Color = .balle
    @ViewBuilder let content: Content
    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(title).font(.fig(size: 13, weight: .heavy)).foregroundColor(.secondary).padding(.leading, 4)
            Glass {
                VStack(alignment: .leading, spacing: 6) { content }
            }
        }
        .padding(.top, 4)
    }
}

struct KV: View {
    let k: String
    let v: String
    var color: Color = .white
    var body: some View {
        HStack { Text(k).foregroundColor(.secondary); Spacer(minLength: 4); Text(v).fontWeight(.heavy).foregroundColor(color) }
            .font(.fig(size: 12.5, weight: .semibold))
    }
}

/// 4.86 (maquette validée, Yann 3/12) : les sections de l'accueil comme sur l'iPhone : un titre avec la balle,
/// puis un encart de lignes « grand chiffre, libellé dessous »
struct MetricCards: View {
    @ObservedObject var link = PhoneLink.shared
    var c: WCtx { link.ctx }
    var body: some View {
        VStack(alignment: .leading, spacing: 11) {
            // 3.30 : Mental : 3 lignes, le détail en barres
            if let ms = c.mental, !ms.isEmpty {
                let rows = Array(ms.filter { $0.k != "Après avoir perdu le 1er" && $0.k != "Sets gagnés" }.prefix(3))
                VStack(alignment: .leading, spacing: 6) {
                    SecTitle(t: "Mental").padding(.horizontal, 4)
                    NavigationLink { MentalDetail() } label: {
                        RowBox {
                            ForEach(Array(rows.enumerated()), id: \.offset) { i, m in
                                if i > 0 { RowLine() }
                                let p = m.n > 0 ? Int((Double(m.v) * 100 / Double(m.n)).rounded()) : 0
                                HStack(alignment: .firstTextBaseline) {
                                    Text(m.k).font(.fig(size: 12.5, weight: .semibold)).foregroundColor(Color(white: 0.8)).lineLimit(1).minimumScaleFactor(0.75)
                                    Spacer(minLength: 4)
                                    Text("\(m.v)/\(m.n)").font(.fig(size: 17, weight: .bold)).monospacedDigit().foregroundColor(gaugeColor(p))
                                }.padding(.vertical, 8)
                            }
                        }.contentShape(Rectangle())
                    }.buttonStyle(.plain)
                }
            }
            // 4.76 (Yann, 2/12) : ton prochain adversaire se voit en clair, gratuit ou non (le plan au poignet reste Montée+ dans sa fiche)
            if let nx = c.nextOpp {
                VStack(alignment: .leading, spacing: 6) {
                    SecTitle(t: nx.when.isEmpty ? "Consulté récemment" : "Ton prochain match").padding(.horizontal, 4)
                    NavigationLink { OppDetail(nx: nx) } label: {
                        RowBox {
                            HStack(spacing: 6) {
                                VStack(alignment: .leading, spacing: 1) {
                                    if !nx.when.isEmpty { Eyebrow(t: nb(nx.when), color: .bleuDur) }
                                    Text(nx.name).font(.fig(size: 16, weight: .heavy)).lineLimit(1).minimumScaleFactor(0.8)
                                    if !nx.rank.isEmpty { RankTag(r: nx.rank, size: 11.5).foregroundColor(Color(white: 0.7)).lineLimit(1) }
                                }
                                Spacer(minLength: 2)
                                if let p = nx.p { OddsBall(p: p, hex: nx.pc, size: 30) } // 4.16 : la balle des chances
                                Chevron()
                            }.padding(.vertical, 9).contentShape(Rectangle())
                        }
                    }.buttonStyle(.plain)
                }
            } else if !link.hasPlus, c.form != nil {
                Card(title: "Montée+", color: .balle) {
                    Text("Ton plan de jeu au poignet et le match à la montre sans limite.")
                        .font(.fig(size: 12, weight: .semibold)).fixedSize(horizontal: false, vertical: true)
                }
            }
            // À défendre : rien ce mois-ci, ou combien ; le détail montre les 6 prochains mois
            if c.defMonths != nil {
                let now = c.defNow ?? 0
                VStack(alignment: .leading, spacing: 6) {
                    SecTitle(t: "Points à défendre").padding(.horizontal, 4)
                    NavigationLink { DefendDetail() } label: {
                        RowBox {
                            HStack(spacing: 4) {
                                ValueRow(v: now > 0 ? "−\(now)" : "Rien", unit: now > 0 ? "pts" : nil,
                                         label: "ce mois-ci" + ((c.defend ?? 0) > 0 ? " · ensuite −\(c.defend ?? 0) pts" + (c.defendWhen.map { " en " + $0 } ?? "") : ""),
                                         color: now > 0 ? .terre : .gazon)
                                Chevron()
                            }.contentShape(Rectangle())
                        }
                    }.buttonStyle(.plain)
                }
            }
            // Calendrier (gratuit)
            if let r = c.rel {
                VStack(alignment: .leading, spacing: 6) {
                    SecTitle(t: "Calendrier").padding(.horizontal, 4)
                    RowBox {
                        ValueRow(v: "\(max(0, r))", unit: r == 1 ? "jour" : "jours", label: c.relLabel.map { "avant le classement du " + $0 } ?? "avant le classement", size: 28)
                        if let g = c.gap {
                            RowLine()
                            ValueRow(v: g > 0 ? "\(g)" : "Rien", unit: g > 0 ? "pts" : nil, label: "il te manque", color: .balle)
                        }
                    }
                }
            }
        }
    }
}

// MARK: - 2. Type et format

struct SetupView: View {
    @ObservedObject var d = Draft.shared
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        ScrollView {
            // 3.36 : la façon de compter d'abord ; le format du 3e set se choisit en route, à 1 set partout
            VStack(alignment: .leading, spacing: 7) {
                SectionLabel(t: "COMMENT TU COMPTES ?")
                ModeOption(icon: "hand.tap.fill", t: "Simple", s: "Deux boutons, juste le score", on: !d.adv) { d.adv = false }
                ModeOption(icon: "arrow.up.arrow.down", t: "Avancé", s: "Gestes · fautes, services gagnants, aces", on: d.adv) { d.adv = true }
                SectionLabel(t: "LE MATCH").padding(.top, 4)
                Segmented(a: "Homologué", b: "Libre", first: d.hom) { d.hom = $0 }
                Text(d.hom ? "Compte pour ton classement" : "Sans effet sur ton classement")
                    .font(.fig(size: 11, weight: .semibold)).foregroundColor(.secondary).padding(.horizontal, 6)
                NavigationLink {
                    OppListView()
                } label: {
                    Text("Continuer").font(.fig(size: 16, weight: .heavy)).foregroundColor(.black).frame(maxWidth: .infinity)
                }
                .buttonStyle(PrimaryStyle(height: 48)).padding(.top, 6)
            }
        }.navigationTitle("Nouveau match")
        .onAppear {
            // 3.40 : un match programmé connaît déjà homologué / libre
            if let p = link.ctx.opps.first(where: { ($0.tag ?? "").hasPrefix("Prévu") }), let h = p.hom { d.hom = h }
        }
    }
}

// MARK: - 3. Contre qui ?

struct OppListView: View {
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        List {
            ForEach(link.ctx.opps) { o in
                NavigationLink {
                    ServerView(opp: o)
                } label: {
                    VStack(alignment: .leading, spacing: 2) {
                        if let t = o.tag {
                            Text(t.uppercased()).font(.fig(size: 10, weight: .heavy))
                                .foregroundColor(t.hasPrefix("Prévu") ? .balle : .secondary)
                        }
                        HStack {
                            Text(o.name).font(.fig(size: 15, weight: .bold)).lineLimit(1)
                            Spacer(minLength: 4)
                            RankTag(r: o.rank, size: 12).foregroundColor(.secondary)
                        }
                    }
                }
                .listRowBackground(RoundedRectangle(cornerRadius: 12).fill((o.tag ?? "").hasPrefix("Prévu") ? Color.balle.opacity(0.2) : Color.card))
            }
            NavigationLink {
                RankView()
            } label: {
                Label("Nouvel adversaire", systemImage: "plus").font(.fig(size: 15, weight: .bold)).foregroundColor(.balle)
            }
        }
        .navigationTitle("Contre qui ?")
    }
}

// MARK: - 4. Nouvel adversaire : classement puis nom

struct RankView: View {
    @ObservedObject var d = Draft.shared
    @ObservedObject var link = PhoneLink.shared
    @State private var rank = ""
    var ranks: [String] { d.hom ? RANKS : RANKS + ["Je ne sais pas"] }
    var body: some View {
        VStack(spacing: 6) {
            Picker("Son classement", selection: $rank) {
                ForEach(ranks, id: \.self) { r in Text(r).tag(r) }
            }
            .pickerStyle(.wheel)
            .frame(height: 104)
            NavigationLink {
                NameView(rank: rank == "Je ne sais pas" ? "" : rank)
            } label: {
                Text("OK").font(.fig(size: 15, weight: .heavy)).foregroundColor(.black).frame(maxWidth: .infinity)
            }
            .buttonStyle(PrimaryStyle())
        }
        .navigationTitle("Son classement")
        .onAppear { if rank.isEmpty { rank = ranks.contains(link.ctx.rank) ? link.ctx.rank : "15/4" } }
    }
}

struct NameView: View {
    let rank: String
    @State private var name = ""
    /// 4.76 (Yann, 2/12) : joueur ou joueuse (par défaut, comme toi : les simples se jouent entre joueurs du même sexe)
    @State private var her = isHer(PhoneLink.shared.ctx.mySx)
    var sx: String? { her ? "F" : nil }
    var fallback: String { rank.isEmpty ? "Adversaire" : "Adversaire " + rank }
    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                Segmented(a: "Un joueur", b: "Une joueuse", first: !her) { her = !$0 }
                TextField("Son nom (facultatif)", text: $name)
                HStack(spacing: 6) {
                    NavigationLink {
                        ServerView(opp: WOpp(id: "new", name: fallback, rank: rank, sx: sx))
                    } label: {
                        Text("Passer").font(.fig(size: 14, weight: .bold)).frame(maxWidth: .infinity)
                    }
                    NavigationLink {
                        ServerView(opp: WOpp(id: "new", name: name.trimmingCharacters(in: .whitespaces).isEmpty ? fallback : name, rank: rank, sx: sx))
                    } label: {
                        Text("OK").font(.fig(size: 14, weight: .heavy)).foregroundColor(.black).frame(maxWidth: .infinity)
                    }
                    .buttonStyle(PrimaryStyle())
                }
            }
        }.navigationTitle("Son nom")
    }
}

// MARK: - 5. Qui sert ?

/// Choix du serveur : un tap sélectionne, « Lancer le match » valide (plus de départ par erreur)
struct ServeChoice: View {
    @Binding var srv: Int?
    var her = false
    var body: some View {
        HStack(spacing: 8) {
            pick(0, "Moi")
            pick(1, her ? "Elle" : "Lui")
        }
    }
    func pick(_ v: Int, _ t: String) -> some View {
        Button { srv = v; WKInterfaceDevice.current().play(.click) } label: {
            VStack(spacing: 2) {
                Text(t).font(.fig(size: 18, weight: .heavy))
                Text(srv == v ? "sert" : " ").font(.fig(size: 10.5, weight: .bold)).opacity(0.75)
            }
            // Pas choisi : les deux pareils (gris). Choisi : Moi en vert, Lui en orange (sa couleur dans les stats)
            .foregroundColor(srv == v ? (v == 0 ? .encre : terreInk) : .white)
            .frame(maxWidth: .infinity, minHeight: 56)
            .background(srv == v ? (v == 0 ? Color.gazon : Color.terre) : Color.card)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }.buttonStyle(.plain)
    }
}

/// 4.76 : le format envoyé par l'iPhone, nil s'il n'est pas connu. 4.166 : les 7 formats FFT (MFMTS)
func knownFmt(_ f: String?) -> String? { MFMTS.contains { $0.id == f } ? f : nil }

/// 4.76 (Yann, 2/12) : le format se choisit avant le match, comme sur le téléphone (celui du match prévu, sinon le dernier choisi).
/// 4.166 (Yann, 16/12) : tous les formats FFT, une ligne qui ouvre la liste (le plus joué en tête), même liste que sur l'iPhone.
struct FmtChoice: View {
    @Binding var fmt: String
    var fromPlan = false
    @State private var open = false
    var body: some View {
        let F = mfmt(fmt)
        VStack(alignment: .leading, spacing: 3) {
            SectionLabel(t: fromPlan ? "FORMAT · TON MATCH PRÉVU" : "FORMAT DU MATCH")
            Button { open = true } label: {
                HStack(spacing: 6) {
                    VStack(alignment: .leading, spacing: 1) {
                        Text(F.l).font(.fig(size: 14, weight: .heavy)).lineLimit(2).fixedSize(horizontal: false, vertical: true)
                        Text(F.s).font(.fig(size: 11, weight: .bold)).foregroundColor(.secondary).lineLimit(2).fixedSize(horizontal: false, vertical: true)
                    }
                    Spacer(minLength: 2)
                    Image(systemName: "chevron.right").font(.fig(size: 11, weight: .heavy)).foregroundColor(.secondary)
                }
                .padding(.horizontal, 12).padding(.vertical, 7).frame(minHeight: 44)
                .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color.card))
            }.buttonStyle(.plain)
            .accessibilityLabel("Format du match : \(F.l), \(F.s). Changer")
        }
        .sheet(isPresented: $open) { FmtList(fmt: $fmt) }
    }
}

/// La liste des formats FFT : un toucher choisit et referme
struct FmtList: View {
    @Binding var fmt: String
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        ScrollView {
            VStack(spacing: 6) {
                Text("Format du match").font(.fig(size: 17, weight: .heavy)).frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 4)
                ForEach(MFMTS, id: \.id) { F in
                    ModeOption(icon: "\(F.no).circle.fill", t: F.l, s: F.s, on: mfmt(fmt).id == F.id) {
                        fmt = F.id; Draft.shared.fmt = F.id; dismiss()
                    }
                }
            }
        }
    }
}

struct ServerView: View {
    let opp: WOpp
    @ObservedObject var d = Draft.shared
    @State private var srv: Int? = nil
    @State private var fmt = mfmt(Draft.shared.fmt).id
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                // 4.7 (maquette validée) : Ace résume ce que l'iPhone sait déjà de l'adversaire
                PreMatchAce(opp: opp)
                FmtChoice(fmt: $fmt, fromPlan: knownFmt(opp.fmt) != nil)
                // 4.76 (audit montre, maquette validée) : même ordre que le téléphone : Ace, format, routine, qui sert, lancer
                RoutineSteps()
                // 4.148 (maquette validée) : le réglage se change aussi ici, avant le match
                SettingRow(k: "Ace aux moments clés", v: d.aceOn ? "Oui" : "Non") { d.aceOn.toggle() }
                Text("Qui sert ?").font(.fig(size: 11.5, weight: .heavy)).foregroundColor(.secondary)
                ServeChoice(srv: $srv, her: isHer(opp.sx))
                // 4.76 (audit montre) : tant que personne ne sert, le bouton dit quoi faire au lieu d'être grisé (2,7:1)
                if srv == nil {
                    Text("Choisis qui sert").font(.fig(size: 15, weight: .heavy)).foregroundColor(.secondary)
                        .frame(maxWidth: .infinity, minHeight: 44).background(Capsule().fill(Color.card))
                        .accessibilityLabel("Choisis d'abord qui sert")
                } else {
                    Button { if let s = srv { start(s) } } label: {
                        Text("Lancer le match").font(.fig(size: 15, weight: .heavy)).foregroundColor(.black).frame(maxWidth: .infinity)
                    }
                    .buttonStyle(PrimaryStyle())
                }
                Button { warm() } label: {
                    Label("Échauffement d'abord", systemImage: "figure.tennis").font(.fig(size: 14, weight: .heavy))
                        .foregroundColor(.white).frame(maxWidth: .infinity, minHeight: 40)
                        .background(Color.card).clipShape(Capsule())
                }.buttonStyle(.plain)
            }
        }
        .navigationTitle("C'est parti")
        .onAppear {
            if let h = opp.hom { d.hom = h }
            if let f = knownFmt(opp.fmt) { fmt = f }
        }
    }
    func start(_ s: Int) {
        let o = opp, h = d.hom, f = fmt
        Workout.shared.authorize { MatchVM.shared.begin(opp: o, hom: h, fmt: f, srv0: s) }
    }
    func warm() {
        let o = opp, h = d.hom, f = fmt
        Workout.shared.authorize { MatchVM.shared.beginWarmup(opp: o, hom: h, fmt: f) }
    }
}

/// 4.7 : ce que rapporte une victoire contre cet adversaire (calculé par l'iPhone), s'il s'agit bien du prochain match
func winPtsFor(_ name: String?) -> Int? {
    guard let w = PhoneLink.shared.ctx.winPts, let n = name else { return nil }
    let a = w.n.lowercased().trimmingCharacters(in: .whitespaces), b = n.lowercased().trimmingCharacters(in: .whitespaces)
    return !a.isEmpty && a == b ? w.g : nil
}

/// 4.7 : avant le match, Ace en 3 lignes : chances et face-à-face, la 1re consigne du plan, ce qu'une victoire rapporte
struct PreMatchAce: View {
    let opp: WOpp
    var body: some View {
        // 4.76 (audit montre, maquette validée) : la phrase du téléphone ; le plan et « Si tu gagnes » restent dans la fiche de l'adversaire
        let first = opp.name.split(separator: " ").first.map(String.init) ?? opp.name
        HStack(alignment: .top, spacing: 7) {
            AceBall(mood: "concentree", size: 40, replay: true)
            VStack(alignment: .leading, spacing: 2) {
                Text("Toi contre \(first). On y va ensemble.").font(.fig(size: 14, weight: .heavy)).fixedSize(horizontal: false, vertical: true)
                HStack(spacing: 4) {
                    if !opp.rank.isEmpty { RankTag(r: opp.rank, size: 11.5).foregroundColor(.secondary) }
                    if let v = opp.fv, let d = opp.fd, v + d > 0 { Text("· bilan \(v)-\(d)").font(.fig(size: 11.5, weight: .semibold)).foregroundColor(.secondary).lineLimit(1) }
                }
            }
            Spacer(minLength: 0)
            if let p = opp.p { OddsBall(p: p, hex: opp.pc, size: 30) }
        }
    }
}

/// 4.76 (audit montre, maquette validée) : ta routine entre les points, les mêmes 3 étapes que sur le téléphone
struct RoutineSteps: View {
    // 4.77 (Yann : « pas joli ») : comme la maquette validée, 3 petites tuiles égales, le numéro au-dessus, le mot dessous, sans carte autour
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("ENTRE LES POINTS").font(.fig(size: 10.5, weight: .heavy)).kerning(0.8).foregroundColor(.secondary).padding(.leading, 4)
            HStack(spacing: 4) {
                ForEach(Array(["Respire", "Tes cordes", "Ta cible"].enumerated()), id: \.offset) { i, t in
                    VStack(spacing: 3) {
                        Text("\(i + 1)").font(.fig(size: 10.5, weight: .heavy)).foregroundColor(.balle)
                            .frame(width: 17, height: 17).background(Circle().fill(Color.balle.opacity(0.2)))
                        Text(t).font(.fig(size: 11, weight: .heavy)).multilineTextAlignment(.center)
                            .lineLimit(2).minimumScaleFactor(0.8).fixedSize(horizontal: false, vertical: true)
                    }
                    .padding(.horizontal, 4).padding(.vertical, 6)
                    .frame(maxWidth: .infinity, minHeight: 50)
                    .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color.card))
                }
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Entre les points : respire, tes cordes, ta cible")
    }
}

/// Pendant l'échauffement : chrono, cardio, puis qui sert et on lance
struct WarmupView: View {
    @ObservedObject var vm = MatchVM.shared
    @ObservedObject var w = Workout.shared
    @State private var srv: Int? = nil
    @State private var askCancel = false
    var body: some View {
        let wu = vm.warmup
        ScrollView {
            VStack(alignment: .leading, spacing: 7) {
                if wu?.guided == true {
                    GuidedWarm(wu: wu, bpm: w.bpm)
                } else {
                Text("Échauffement").font(.fig(size: 13, weight: .heavy)).foregroundColor(.balle)
                TimelineView(.periodic(from: .now, by: 1)) { c in
                    let s = Int(c.date.timeIntervalSince(wu?.t0 ?? c.date))
                    HStack(alignment: .firstTextBaseline) {
                        Text(String(format: "%d:%02d", s / 60, s % 60)).font(.fig(size: 30, weight: .heavy)).monospacedDigit()
                        Spacer()
                        if w.bpm > 0 { Text("♥ \(Int(w.bpm))").font(.fig(size: 14, weight: .bold)).foregroundColor(.red) }
                    }
                }
                }
                if !(wu?.opp.name ?? "").isEmpty {
                    Text("contre " + (wu?.opp.name ?? "")).font(.fig(size: 11.5, weight: .semibold)).foregroundColor(.secondary).lineLimit(1)
                }
                Text("Qui sert ?").font(.fig(size: 13, weight: .heavy)).padding(.top, 2)
                ServeChoice(srv: $srv, her: isHer(wu?.opp.sx))
                // 4.76 (audit montre) : tant que personne ne sert, le bouton dit quoi faire au lieu d'être grisé (2,7:1)
                if srv == nil {
                    Text("Choisis qui sert").font(.fig(size: 15, weight: .heavy)).foregroundColor(.secondary)
                        .frame(maxWidth: .infinity, minHeight: 44).background(Capsule().fill(Color.card))
                        .accessibilityLabel("Choisis d'abord qui sert")
                } else {
                    Button { go() } label: {
                        Text("Lancer le match").font(.fig(size: 15, weight: .heavy)).foregroundColor(.black).frame(maxWidth: .infinity)
                    }
                    .buttonStyle(PrimaryStyle())
                }
                Button("Annuler") { askCancel = true }.buttonStyle(Wide(fg: .secondary))
            }
        }
        .fullScreenCover(isPresented: $askCancel) {
            ConfirmScreen(title: "Annuler l'échauffement ?", note: "Rien ne sera enregistré.",
                          options: [ConfirmOption(t: "Annuler l'échauffement", bg: .terre, fg: terreInk) { vm.cancelWarmup() }], cancel: "Continuer")
        }
    }
    func go() {
        guard let s = srv, let wu = vm.warmup else { return }
        vm.begin(opp: wu.opp, hom: wu.hom, fmt: wu.fmt, srv0: s)
    }
}

/// 4.152.0 (Yann, 10/12, vidéo validée) : Ace qui montre l'exo de l'étape, même dessin que l'iPhone (web/app.js WARM_ACC) :
/// 0 trottine (jambes, traits de vitesse), 1 moulinets des bras, 2 frappe dans le vide avec sa raquette, 3 respire les yeux fermés
struct WarmAce: View {
    let k: Int
    @Environment(\.accessibilityReduceMotion) private var reduce
    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30, paused: reduce)) { tl in
            let t = reduce ? 0.3 : tl.date.timeIntervalSinceReferenceDate
            Canvas { g, sz in WarmAce.paint(g, sz, k, t) }
        }
        .accessibilityHidden(true)
    }

    static func rot(_ o: CGPoint, _ e: CGPoint, _ deg: Double) -> CGPoint {
        let a = deg * Double.pi / 180, dx = Double(e.x - o.x), dy = Double(e.y - o.y)
        return CGPoint(x: Double(o.x) + dx * cos(a) - dy * sin(a), y: Double(o.y) + dx * sin(a) + dy * cos(a))
    }
    static func line(_ c: GraphicsContext, _ a: CGPoint, _ b: CGPoint, _ col: Color, _ w: CGFloat) {
        var p = Path(); p.move(to: a); p.addLine(to: b)
        c.stroke(p, with: .color(col), style: StrokeStyle(lineWidth: w, lineCap: .round))
    }

    static func paint(_ g: GraphicsContext, _ sz: CGSize, _ k: Int, _ t: Double) {
        let s = min(sz.width / 280, sz.height / 260)
        var c = g
        c.translateBy(x: (sz.width - 280 * s) / 2, y: (sz.height - 260 * s) / 2)
        c.scaleBy(x: s, y: s)
        c.translateBy(x: 36, y: 24)   // repère 200 × 220 du dessin d'Ace (viewBox -36 -24 280 260 sur l'iPhone)
        let limb = Color.white, fx = Color.white.opacity(0.45)
        var p = AcePose()
        switch k {
        case 0:   // Cardio : il trottine
            let ph = sin(t * Double.pi / 0.36)
            p.y = -6 * abs(ph)
            for (i, o) in [CGPoint(x: 84, y: 192), CGPoint(x: 116, y: 192)].enumerated() {
                let e = rot(o, CGPoint(x: o.x + (i == 0 ? -8 : 8), y: 214), (i == 0 ? 22 : -22) * ph)
                var cc = c; cc.translateBy(x: 0, y: CGFloat(p.y))
                line(cc, o, e, limb, 10)
                let r = CGRect(x: e.x - 15, y: e.y - 6, width: 30, height: 16)
                cc.fill(Path(ellipseIn: r), with: .color(.white))
                cc.stroke(Path(ellipseIn: r), with: .color(Color(white: 0.2)), lineWidth: 3)
            }
            let sp = (t / 0.5).truncatingRemainder(dividingBy: 1)
            for (x0, y0, x1) in [(-10.0, 96.0, 8.0), (-22.0, 122.0, 6.0), (-10.0, 148.0, 8.0)] {
                let d = 6 - 16 * sp
                var cs = c; cs.opacity = 1 - sp
                line(cs, CGPoint(x: x0 + d, y: y0), CGPoint(x: x1 + d, y: y0), fx, 7)
            }
        case 1:   // Mobilité : moulinets des bras, le buste tourne
            let ph = (1 - cos(t * 2 * Double.pi / 1.1)) / 2
            p.tilt = 7 * sin(t * 2 * Double.pi / 2.2)
            let a1 = rot(CGPoint(x: 24, y: 118), CGPoint(x: -6, y: 96), 30 - 90 * ph)
            let a2 = rot(CGPoint(x: 176, y: 118), CGPoint(x: 206, y: 96), -30 + 90 * ph)
            line(c, CGPoint(x: 24, y: 118), a1, limb, 10)
            line(c, CGPoint(x: 176, y: 118), a2, limb, 10)
            c.fill(Path(ellipseIn: CGRect(x: a1.x - 8, y: a1.y - 8, width: 16, height: 16)), with: .color(limb))
            c.fill(Path(ellipseIn: CGRect(x: a2.x - 8, y: a2.y - 8, width: 16, height: 16)), with: .color(limb))
        case 2:   // Shadow : il frappe dans le vide
            let u = (t / 0.9).truncatingRemainder(dividingBy: 1)
            let sw = u < 0.45 ? AceMoves.eio(u / 0.45) : 1 - AceMoves.eio((u - 0.45) / 0.55)
            let ang = 30 - 125 * sw
            p.fx = -5 * sw; p.tilt = -4 * sw
            let o = CGPoint(x: 170, y: 132), hand = rot(o, CGPoint(x: 206, y: 96), ang)
            line(c, o, hand, limb, 10)
            let head = rot(o, CGPoint(x: 226, y: 52), ang)
            line(c, hand, head, limb, 8)
            var r = c; r.translateBy(x: head.x, y: head.y); r.rotate(by: .degrees(ang - 40))
            let hr = CGRect(x: -22, y: -30, width: 44, height: 60)
            r.fill(Path(ellipseIn: hr), with: .color(Color.white.opacity(0.1)))
            r.stroke(Path(ellipseIn: hr), with: .color(Color(red: 0.18, green: 0.42, blue: 0.87)), lineWidth: 8)
        default:  // Ta phrase : il respire, yeux fermés
            let b = (1 - cos(t * 2 * Double.pi / 4)) / 2
            p.sx = 1 + 0.09 * b; p.sy = 1 + 0.09 * b; p.open = 0.06; p.smile = 10
            let w = (t / 4).truncatingRemainder(dividingBy: 1)
            let op = w < 0.4 ? 0 : w < 0.6 ? (w - 0.4) / 0.2 * 0.6 : 0.6 * (1 - (w - 0.6) / 0.4)
            var br = c; br.opacity = op; br.translateBy(x: CGFloat(-8 + 18 * w), y: 0)
            var l1 = Path(); l1.move(to: CGPoint(x: 150, y: 150)); l1.addQuadCurve(to: CGPoint(x: 176, y: 150), control: CGPoint(x: 163, y: 142)); l1.addQuadCurve(to: CGPoint(x: 200, y: 150), control: CGPoint(x: 188, y: 158))
            br.stroke(l1, with: .color(.white), style: StrokeStyle(lineWidth: 6, lineCap: .round))
        }
        AceDraw.draw(c, CGSize(width: 200, height: 220), p)
    }
}

/// 3.55 : échauffement guidé : l'étape, le temps qui reste, puis ta phrase du plan de jeu
struct GuidedWarm: View {
    let wu: WarmUp?
    let bpm: Double
    var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { c in
            let e = Int(c.date.timeIntervalSince(wu?.t0 ?? c.date))
            let st = warmStep(e)
            VStack(alignment: .leading, spacing: 5) {
                if st.k < WARM_STEPS.count {
                    let x = WARM_STEPS[st.k]
                    Text("Étape \(st.k + 1) sur \(WARM_STEPS.count) · " + x.t).font(.fig(size: 13, weight: .heavy)).foregroundColor(.balle).lineLimit(1)
                    HStack(alignment: .center, spacing: 6) {
                        WarmAce(k: st.k).frame(width: 58, height: 54)   // 4.152.0 (Yann, 10/12) : Ace montre l'exo, comme sur l'iPhone
                        Text(String(format: "%d:%02d", st.left / 60, st.left % 60)).font(.fig(size: 30, weight: .heavy)).monospacedDigit()
                        Spacer()
                        if bpm > 0 { Text("♥ \(Int(bpm))").font(.fig(size: 14, weight: .bold)).foregroundColor(.red) }
                    }
                    if st.k == WARM_STEPS.count - 1 { Quote(t: phrase, ace: true) }
                    Text(x.s).font(.fig(size: 11.5, weight: .semibold)).foregroundColor(.secondary).fixedSize(horizontal: false, vertical: true)
                } else {
                    Text("Prêt. À toi de jouer.").font(.fig(size: 15, weight: .heavy)).foregroundColor(.balle)
                    Quote(t: phrase, ace: true)
                }
            }
        }
    }
    var phrase: String {
        if let t = wu?.opp.plan?.first?.t, !t.isEmpty { return t }
        if let t = wu?.opp.tip, !t.isEmpty { return t }
        return "Premier jeu, première balle avec de la marge, et fais-" + hw(isHer(wu?.opp.sx), "le", "la") + " jouer."
    }
}

// MARK: - Pendant le match (3.34)
// Plus de pages à faire glisser : l'écran de score seul, ↶ en bas à gauche, ••• en bas à droite.
// Deux façons de compter : simple (boutons Moi / Lui) ou avancé (gestes ↓ toi, ↑ lui, ← faute, → service gagnant).

struct MatchView: View {
    @ObservedObject var vm = MatchVM.shared
    var body: some View {
        let M = vm.state
        if M.winner != nil || vm.live?.forced != nil {
            EndView(M: M)
        } else if vm.needsThird {
            ThirdSetView(M: M)
        } else if vm.live?.howAsk != nil || vm.live?.howDone != nil {
            HowView(M: M).id(vm.live?.howAsk ?? -1)   // 4.68 : « Comment ? » d'abord, puis le changement de côté
        } else if let p = vm.pop {
            AcePopView(p: p).id(p.k + "\(vm.live?.popN ?? 0)")   // 4.148 : Ace surgit 3 s aux moments clés
        } else if vm.showChange {
            ChangeView(M: M)
        } else {
            ScoreView(M: M)
        }
    }
}

/// Taille commune des petits ronds du bas (↶, ta photo, •••)
let CORNER: CGFloat = 34

/// Petit bouton rond du bas de l'écran
struct CornerButton: View {
    let icon: String
    var enabled = true
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            Image(systemName: icon).font(.fig(size: 14, weight: .heavy))
                .foregroundColor(enabled ? .white : .secondary)
                .frame(width: CORNER, height: CORNER)
                .background(Circle().fill(Color.white.opacity(0.16)))
        }
        .buttonStyle(.plain)
        .disabled(!enabled)
    }
}

/// Ta photo (envoyée par l'iPhone), sinon ton initiale dans un badge vert : même taille que les boutons
struct MePhoto: View {
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        Group {
            if let b = link.ctx.photo, let d = Data(base64Encoded: b), let img = UIImage(data: d) {
                Image(uiImage: img).resizable().scaledToFill()
            } else {
                Text(link.ctx.initial ?? String(link.ctx.name.prefix(1)).uppercased())
                    .font(.fig(size: 15, weight: .heavy)).foregroundColor(.encre)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Color.gazon)
            }
        }
        .frame(width: CORNER, height: CORNER)
        .clipShape(Circle())
        .accessibilityHidden(true)
    }
}

/// Chevron horizontal (point pour lui en haut, point pour toi en bas)
struct HChevron: Shape {
    let up: Bool
    func path(in r: CGRect) -> Path {
        var p = Path()
        if up {
            p.move(to: CGPoint(x: r.minX, y: r.maxY)); p.addLine(to: CGPoint(x: r.midX, y: r.minY)); p.addLine(to: CGPoint(x: r.maxX, y: r.maxY))
        } else {
            p.move(to: CGPoint(x: r.minX, y: r.minY)); p.addLine(to: CGPoint(x: r.midX, y: r.maxY)); p.addLine(to: CGPoint(x: r.maxX, y: r.minY))
        }
        return p
    }
}
/// Chevron vertical (faute à gauche, ace à droite)
struct VChevron: Shape {
    let left: Bool
    func path(in r: CGRect) -> Path {
        var p = Path()
        if left {
            p.move(to: CGPoint(x: r.maxX, y: r.minY)); p.addLine(to: CGPoint(x: r.minX, y: r.midY)); p.addLine(to: CGPoint(x: r.maxX, y: r.maxY))
        } else {
            p.move(to: CGPoint(x: r.minX, y: r.minY)); p.addLine(to: CGPoint(x: r.maxX, y: r.midY)); p.addLine(to: CGPoint(x: r.minX, y: r.maxY))
        }
        return p
    }
}

/// Indication d'un côté : chevron + libellé vertical
struct SideHint: View {
    let text: String
    let color: Color
    let left: Bool
    var body: some View {
        HStack(spacing: 2) {
            if left { chevron }
            Text(text).font(.fig(size: 10, weight: .heavy)).kerning(0.5).foregroundColor(color)
                .fixedSize().rotationEffect(.degrees(left ? -90 : 90)).frame(width: 12, height: 124)
            if !left { chevron }
        }
        .accessibilityHidden(true)
    }
    var chevron: some View { VChevron(left: left).stroke(color, style: StrokeStyle(lineWidth: 2.2, lineCap: .round, lineJoin: .round)).frame(width: 8, height: 92) }
}

struct ScoreView: View {
    let M: MatchState
    @ObservedObject var vm = MatchVM.shared
    @ObservedObject var d = Draft.shared
    @State private var menu = false
    var body: some View {
        VStack(spacing: 0) {
            if d.adv { AdvScore(M: M) } else { SimpleScore(M: M) }
            HStack {
                CornerButton(icon: "arrow.uturn.backward", enabled: !M.last.isEmpty) { vm.undo() }
                    .accessibilityLabel("Annuler le dernier point")
                Spacer()
                if d.adv { MePhoto() }
                Spacer()
                CornerButton(icon: "ellipsis") { menu = true }
                    .accessibilityLabel("Commandes du match")
            }
            .padding(.horizontal, 6)
        }
        .toolbar(.hidden, for: .navigationBar)
        .fullScreenCover(isPresented: $menu) { MatchMenu() }
    }
}

/// En-tête (3.36) : chrono à gauche, ♥ bpm à droite dans la couleur de la zone, « SUPER TB » au milieu
struct ScoreHeader: View {
    let M: MatchState
    @ObservedObject var vm = MatchVM.shared
    @ObservedObject var w = Workout.shared
    var body: some View {
        let b = Int(w.bpm.rounded())
        HStack(spacing: 4) {
            TimelineView(.periodic(from: .now, by: 1)) { c in
                Text(vm.elapsed(c.date)).font(.fig(size: 13, weight: .heavy)).monospacedDigit()
            }
            .frame(width: 58, alignment: .leading)
            Spacer(minLength: 0)
            if M.tbReset && !Draft.shared.aceOn {
                // 4.68 (Yann, 1/12) : 3-3 au tie-break, 5-5 au super : 15 s, souffle, cible
                Text("RESET · 15 S").font(.fig(size: 10, weight: .heavy)).kerning(0.4).foregroundColor(.balle)
                    .padding(.horizontal, 8).padding(.vertical, 3)
                    .background(Capsule().fill(Color.balle.opacity(0.16)))
                    .fixedSize()
            } else if let imp = M.importance, !imp.mine, !(M.inTB && M.superTB), !Draft.shared.aceOn {
                // 3.56 (maquette 9) : point important à sauver : le rappel tête et corps
                Text("RESPIRE").font(.fig(size: 10, weight: .heavy)).kerning(0.4).foregroundColor(goalColor("tet"))
                    .padding(.horizontal, 8).padding(.vertical, 3)
                    .background(Capsule().fill(goalColor("tet").opacity(0.16)))
                    .fixedSize()
            }
            if M.inTB && M.superTB && !(M.tbReset && !Draft.shared.aceOn) {
                Text("SUPER TB").font(.fig(size: 10, weight: .heavy)).kerning(0.4).foregroundColor(.balle)
                    .padding(.horizontal, 8).padding(.vertical, 3)
                    .background(Capsule().fill(Color.balle.opacity(0.16)))
                    .fixedSize()
            }
            if M.decidingPoint {
                // Point décisif à 40-40 (formats FFT 3 à 7) : le prochain point fait le jeu
                Text("POINT DÉCISIF").font(.fig(size: 10, weight: .heavy)).kerning(0.4).foregroundColor(.balle)
                    .padding(.horizontal, 8).padding(.vertical, 3)
                    .background(Capsule().fill(Color.balle.opacity(0.16)))
                    .fixedSize()
            }
            Spacer(minLength: 0)
            Text(b > 0 ? "♥ \(b)" : "♥ --").font(.fig(size: 13, weight: .heavy)).monospacedDigit()
                .foregroundColor(b > 0 ? ZONE_COLORS[zoneOf(b, userThr(w.maxHR))] : .secondary)
                .frame(width: 58, alignment: .trailing)
        }
        .padding(.horizontal, 14)
    }
}

/// Une ligne du score : nom, sets, jeux, points (le point de pastille = qui sert)
struct ScoreLine: View {
    let M: MatchState
    let who: Int
    // 3.71 : le point glisse quand il change ; jeu gagné = le chiffre gonfle et la ligne s'éclaire (avec la vibration existante)
    @Environment(\.accessibilityReduceMotion) private var reduce
    @Environment(\.isLuminanceReduced) private var dim
    @State private var pop: CGFloat = 0
    var body: some View {
        let col: Color = who == 0 ? .gazon : .terre
        HStack(spacing: 7) {
            Text(who == 0 ? "TOI" : hw(MatchVM.shared.her, "LUI", "ELLE")).font(.fig(size: 10.5, weight: .heavy)).foregroundColor(col)
                .lineLimit(1).frame(width: MatchVM.shared.her ? 31 : 24, alignment: .trailing)
            ForEach(Array(M.sets.enumerated()), id: \.offset) { _, s in
                Text("\(who == 0 ? s.a : s.b)").font(.fig(size: 15, weight: .heavy)).foregroundColor(.secondary)
            }
            if !M.inTB || !M.superTB { Text("\(M.games[who])").font(.fig(size: 15, weight: .heavy)).scaleEffect(1 + 0.45 * pop) }
            Text(M.pointText(who)).font(.fig(size: 30, weight: .heavy)).monospacedDigit()
                .contentTransition(.numericText())
                .animation(reduce || dim ? nil : .snappy(duration: 0.22), value: M.pointText(who))
                .frame(minWidth: 44)
            Circle().fill(Color.jaune).frame(width: 7, height: 7).opacity(M.server == who ? 1 : 0)
        }
        .background(RoundedRectangle(cornerRadius: 12).fill(col.opacity(0.28 * pop)).padding(.horizontal, -6))
        .onChange(of: M.games[who]) { old, new in
            guard new > old, !reduce, !dim else { return }
            pop = 1
            withAnimation(.easeOut(duration: 0.4)) { pop = 0 }
        }
    }
}

/// Mode avancé : on glisse vers celui qui gagne le point ; faute à gauche, service gagnant à droite
struct AdvScore: View {
    let M: MatchState
    @ObservedObject var vm = MatchVM.shared
    var body: some View {
        VStack(spacing: 2) {
            ScoreHeader(M: M)
            HChevron(up: true).stroke(Color.terre, style: StrokeStyle(lineWidth: 2.2, lineCap: .round, lineJoin: .round)).frame(width: 110, height: 9).padding(.top, 2)
            Text("POINT POUR " + hw(vm.her, "LUI", "ELLE")).font(.fig(size: 11, weight: .heavy)).kerning(0.5).foregroundColor(.terre)
            Spacer(minLength: 4)
            ScoreLine(M: M, who: 1)
            ScoreLine(M: M, who: 0)
            Spacer(minLength: 4)
            Text("POINT POUR TOI").font(.fig(size: 11, weight: .heavy)).kerning(0.5).foregroundColor(.gazon).padding(.top, 2)
            HChevron(up: false).stroke(Color.gazon, style: StrokeStyle(lineWidth: 2.2, lineCap: .round, lineJoin: .round)).frame(width: 110, height: 9)
                .padding(.bottom, 6) // 3.35 : de l'air avant la rangée ↶ / photo / •••
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        // 4.103 (Yann, 5/12) : → = service gagnant (pas d'échange) ; l'ace se précise ensuite dans le rond
        .overlay(alignment: .leading) { SideHint(text: M.second ? "DOUBLE FAUTE" : "FAUTE", color: .terre, left: true) }
        // 4.152.2 (Yann, 10/12) : avec l'accent du thème, le service gagnant et le serveur étaient verts comme « point pour toi » : ils reprennent le jaune de la balle
        .overlay(alignment: .trailing) { SideHint(text: "SERVICE GAGNANT", color: .jaune, left: false) }
        .background(
            RadialGradient(colors: [Color.terre.opacity(M.second ? 0.24 : 0), .clear], center: .leading, startRadius: 0, endRadius: 120)
        )
        .contentShape(Rectangle())
        .gesture(
            DragGesture(minimumDistance: 18).onEnded { g in
                let dx = g.translation.width, dy = g.translation.height
                if abs(dy) >= abs(dx) {
                    vm.tap(dy > 0 ? .me : .him)              // ↓ toi (en bas), ↑ lui (en haut)
                } else if dx < 0 {
                    vm.tap(.fault)                            // ← faute (2e faute = double faute)
                } else {
                    vm.tap(.ace)                              // → service gagnant : point au serveur (« Ace ? » ensuite)
                }
            }
        )
        .accessibilityElement(children: .combine)
        .accessibilityAction(named: "Point pour toi") { vm.tap(.me) }
        .accessibilityAction(named: Text("Point pour " + hw(vm.her, "lui", "elle"))) { vm.tap(.him) }
        .accessibilityAction(named: "Faute") { vm.tap(.fault) }
        .accessibilityAction(named: "Service gagnant") { vm.tap(.ace) }
    }
}

/// Mode simple : le score et deux gros boutons Moi / Lui
struct SimpleScore: View {
    let M: MatchState
    @ObservedObject var vm = MatchVM.shared
    var body: some View {
        // 4.86 (Yann, 3/12, maquette validée) : deux grandes zones à toucher avec le point, les jeux du set dans une case, la frise du set dessous
        VStack(spacing: 6) {
            ScoreHeader(M: M)
            zone(0)
            zone(1)
            SetStrip(M: M)
        }
    }
    func zone(_ who: Int) -> some View {
        Button { vm.tap(who == 0 ? .me : .him) } label: {
            HStack(spacing: 7) {
                VStack(alignment: .leading, spacing: 1) {
                    Text(who == 0 ? "Toi" : hw(vm.her, "Lui", "Elle")).font(.fig(size: 14, weight: .bold)).lineLimit(1)
                    if M.server == who { Text("● sert").font(.fig(size: 10.5, weight: .bold)).foregroundColor(.jaune) }
                }
                Spacer(minLength: 2)
                Text(M.pointText(who)).font(.fig(size: 34, weight: .bold)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.6)
                ForEach(Array(M.sets.enumerated()), id: \.offset) { _, s in
                    Text("\(who == 0 ? s.a : s.b)").font(.fig(size: 13, weight: .semibold)).foregroundColor(Color(white: 0.65)).monospacedDigit()
                }
                if !M.inTB || !M.superTB {
                    Text("\(M.games[who])").font(.fig(size: 17, weight: .bold)).monospacedDigit()
                        .frame(width: 30, height: 36).background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(Color.black.opacity(0.28)))
                }
            }
            .foregroundColor(.white)
            .padding(.leading, 13).padding(.trailing, 8)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(RoundedRectangle(cornerRadius: 22, style: .continuous).fill(who == 0 ? Color.gazon.opacity(0.26) : Color.terre.opacity(0.24)))
            .contentShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(who == 0 ? "Point pour moi" : "Point pour " + hw(vm.her, "lui", "elle"))
    }
}

/// 4.86 : la frise des jeux du set en cours, comme l'écran « Ton match en direct » de l'iPhone
struct SetStrip: View {
    let M: MatchState
    var body: some View {
        let g = M.setGames
        HStack(spacing: 3) {
            Text(setLabel).font(.fig(size: 10, weight: .bold)).foregroundColor(Color(white: 0.65)).padding(.trailing, 3)
            ForEach(Array(g.enumerated()), id: \.offset) { _, w in
                RoundedRectangle(cornerRadius: 3.5, style: .continuous)
                    .fill(w == 0 ? Color.gazon.opacity(0.75) : w == 1 ? Color.terre.opacity(0.65) : Color.white.opacity(0.22))
                    .frame(width: 11, height: 11)
            }
            if M.winner == nil { RoundedRectangle(cornerRadius: 3.5, style: .continuous).fill(Color.white.opacity(0.12)).frame(width: 11, height: 11) }
        }
        .frame(height: 13)
        .accessibilityHidden(true)
    }
    var setLabel: String { M.sets.isEmpty ? "1er set" : "\(M.sets.count + 1)e set" }
}

/// Le bouton ••• : les commandes du match, dans le style de l'entraînement
struct MatchMenu: View {
    @ObservedObject var vm = MatchVM.shared
    @ObservedObject var w = Workout.shared
    @ObservedObject var d = Draft.shared
    @Environment(\.dismiss) private var dismiss
    @State private var askEnd = false
    @State private var askStop = false
    @State private var askCancel = false
    @State private var askServer = false
    @State private var showStats = false
    @State private var showMode = false
    @State private var showThird = false
    var body: some View {
        let M = vm.state
        ScrollView {
            // 3.36 : chaque tuile dit ce qu'elle fait ; le score en rappel ; les réglages en lignes en dessous
            VStack(spacing: 8) {
                Text(setsLine(M) + " · " + M.pointText(0) + "-" + M.pointText(1))
                    .font(.fig(size: 11.5, weight: .heavy)).foregroundColor(.secondary).monospacedDigit()
                HStack(spacing: 8) {
                    // 4.77 (Yann, maquette validée le 2/12) : « Abandon » annulait tout ; l'abandon passe par Terminer
                    MenuTile(icon: "trash", t: "Annuler", s: "efface tout", bg: Color.terre.opacity(0.22), fg: .terre) { askCancel = true }
                    MenuTile(icon: vm.paused ? "play.fill" : "pause.fill", t: vm.paused ? "Reprendre" : "Pause") { vm.togglePause() }
                }
                HStack(spacing: 8) {
                    MenuTile(icon: "arrow.left.arrow.right", t: "Serveur", s: M.server == 0 ? "c'est toi" : hw(vm.her, "c'est lui", "c'est elle")) { askServer = true }
                    MenuTile(icon: "chart.bar.fill", t: "Stats") { showStats = true }
                }
                Button { askEnd = true } label: {
                    Label("Terminer", systemImage: "stop.fill").font(.fig(size: 16, weight: .heavy)).foregroundColor(.balle)
                        .frame(maxWidth: .infinity, minHeight: 46).background(Color.balle.opacity(0.2))
                        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
                }.buttonStyle(.plain)
                SectionLabel(t: "RÉGLAGES").frame(maxWidth: .infinity, alignment: .leading).padding(.top, 6)
                SettingRow(k: "Comptage", v: d.adv ? "Avancé" : "Simple") { showMode = true }
                // 4.68 : « Comment ? » après chaque point (coup gagnant, faute directe), un toucher pour l'éteindre ou le rallumer
                SettingRow(k: "Comment le point", v: d.howOn ? "Oui" : "Non") { d.howOn.toggle() }
                // 4.148 (Yann, 10/12) : Ace aux moments clés ; coupé, les rappels discrets reviennent
                SettingRow(k: "Ace aux moments clés", v: d.aceOn ? "Oui" : "Non") { d.aceOn.toggle() }
                if vm.thirdReached, thirdSwitchable(vm.live?.fmt ?? "") { // 4.166 : en point décisif, le 3e set est toujours un super jeu décisif
                    SettingRow(k: "3e set", v: vm.live?.fmt == "stb" ? "Super TB" : "Classique") { showThird = true }
                }
            }
            .padding(.top, 0) // 3.42.1 : les boutons remontent juste sous la croix
        }
        .fullScreenCover(isPresented: $askEnd) {
            // 4.77 : qui abandonne (score + « ab. »), ou un arrêt (pluie, nuit) qui garde Gagné / Perdu
            ConfirmScreen(title: "Le match s'arrête", note: setsLine(M) + " · que s'est-il passé ?",
                          options: [ConfirmOption(t: hw(vm.her, "Il abandonne", "Elle abandonne"), s: "victoire · ab.", bg: .gazon, fg: .encre) { vm.stop(result: 0, ab: true) },
                                    ConfirmOption(t: "J'abandonne", s: "défaite · ab.", bg: .terre, fg: terreInk) { vm.stop(result: 1, ab: true) },
                                    ConfirmOption(t: "Match reporté", s: "pluie, nuit… tu le reprendras", bg: Color.card, fg: .white) { askStop = true }])
        }
        .fullScreenCover(isPresented: $askStop) {
            // 4.77 (Yann : « le match est juste reporté, faudrait pouvoir le relancer plus tard ») : ni gagné ni perdu
            ConfirmScreen(title: "Match reporté", note: setsLine(M) + " · " + M.pointText(0) + "-" + M.pointText(1) + ".\nIl t'attendra sur l'accueil. Rien n'est enregistré.",
                          options: [ConfirmOption(t: "Reporter le match", bg: .balle, fg: .black) { vm.park(); dismiss() }], cancel: "Continuer le match")
        }
        .fullScreenCover(isPresented: $askCancel) {
            ConfirmScreen(title: "Annuler ce match ?", note: "Rien ne sera enregistré.",
                          options: [ConfirmOption(t: "Annuler le match", bg: .terre, fg: terreInk) { vm.cancel() }], cancel: "Continuer")
        }
        .fullScreenCover(isPresented: $askServer) {
            // Confirmation : changer de serveur en plein match peut tout décaler
            let next = 1 - M.server
            ConfirmScreen(title: "Changer de serveur ?",
                          note: "Le score reste " + scoreNow(M) + ".\nC'est " + (next == 0 ? "toi" : hw(vm.her, "lui", "elle")) + " qui servira ce jeu.",
                          options: [ConfirmOption(t: next == 0 ? "Oui, je sers" : hw(vm.her, "Oui, il sert", "Oui, elle sert"), bg: .balle, fg: .black) { vm.switchServer() }])
        }
        .fullScreenCover(isPresented: $showStats) { StatsView(M: M) }
        .fullScreenCover(isPresented: $showMode) { ModeView() }
        .fullScreenCover(isPresented: $showThird) { ThirdSetView(M: M, editing: true) }
    }
    func setsLine(_ M: MatchState) -> String {
        let s = M.scoreText
        let g = "\(M.games[0])-\(M.games[1])"
        return s.isEmpty ? g : s + " · " + g
    }
    func scoreNow(_ M: MatchState) -> String {
        "\(M.games[0])-\(M.games[1]), " + M.pointText(0) + "-" + M.pointText(1)
    }
}

/// « Façon de compter » : simple ou avancé, en plein match, sans toucher au score
struct ModeView: View {
    @ObservedObject var d = Draft.shared
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                Text("Façon de compter").font(.fig(size: 15, weight: .heavy))
                ModeOption(icon: "hand.tap.fill", t: "Simple", s: "Deux boutons, juste le score", on: !d.adv) { d.adv = false; dismiss() }
                ModeOption(icon: "arrow.up.arrow.down", t: "Avancé", s: "Gestes · fautes, services gagnants", on: d.adv) { d.adv = true; dismiss() }
                Text("Le score ne bouge pas. Les stats de service ne comptent qu'en avancé.")
                    .font(.fig(size: 11, weight: .semibold)).foregroundColor(.secondary).multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}

/// Une option de « Façon de compter » (aussi au lancement du match)
struct ModeOption: View {
    var icon: String? = nil
    let t: String
    let s: String
    let on: Bool
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            HStack(spacing: 9) {
                if let i = icon {
                    Image(systemName: i).font(.fig(size: 17, weight: .heavy)).foregroundColor(on ? .balle : .secondary).frame(width: 24)
                }
                VStack(alignment: .leading, spacing: 1) {
                    Text(t).font(.fig(size: 15, weight: .heavy))
                    Text(s).font(.fig(size: 11, weight: .bold)).foregroundColor(.secondary).fixedSize(horizontal: false, vertical: true)
                }
                Spacer(minLength: 2)
                ZStack {
                    if on {
                        Circle().fill(Color.balle).frame(width: 20, height: 20)
                        Image(systemName: "checkmark").font(.fig(size: 10, weight: .black)).foregroundColor(.black)
                    } else {
                        Circle().fill(Color.white.opacity(0.12)).frame(width: 18, height: 18)
                    }
                }
            }
            .padding(.horizontal, 11).padding(.vertical, 10)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(on ? Color.balle.opacity(0.18) : Color.card)
            .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        }.buttonStyle(.plain)
    }
}

/// Petit titre de section, en capitales
struct SectionLabel: View {
    let t: String
    var body: some View {
        Text(t).font(.fig(size: 10.5, weight: .heavy)).kerning(0.8).foregroundColor(.secondary).padding(.horizontal, 4)
    }
}

/// Deux choix côte à côte (Homologué / Libre)
struct Segmented: View {
    let a: String
    let b: String
    let first: Bool
    let pick: (Bool) -> Void
    var body: some View {
        HStack(spacing: 0) {
            seg(a, first) { pick(true) }
            seg(b, !first) { pick(false) }
        }
        .padding(3)
        .background(Capsule().fill(Color.card))
    }
    func seg(_ t: String, _ on: Bool, _ act: @escaping () -> Void) -> some View {
        Button(action: act) {
            Text(t).font(.fig(size: 13, weight: .heavy)).foregroundColor(on ? .black : .secondary) // 4.151 (Yann, 10/12) : le choix à l'accent du thème, plus en blanc
                .frame(maxWidth: .infinity, minHeight: 32)
                .background(Capsule().fill(on ? Color.balle : .clear))
        }.buttonStyle(.plain)
    }
}

/// Une tuile du menu du match : icône + mot (+ petit état)
struct MenuTile: View {
    let icon: String
    let t: String
    var s: String? = nil
    var bg: Color = Color.white.opacity(0.10)
    var fg: Color = .white
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            VStack(spacing: 2) {
                Image(systemName: icon).font(.fig(size: 18, weight: .heavy))
                Text(t).font(.fig(size: 12.5, weight: .heavy)).lineLimit(1).minimumScaleFactor(0.8)
                if let s = s { Text(s).font(.fig(size: 11, weight: .bold)).opacity(0.6).lineLimit(1).minimumScaleFactor(0.7) }
            }
            .padding(.horizontal, 8).padding(.vertical, 8) // 4.77 (Yann) : le texte ne touche jamais les bords de la tuile
            .foregroundColor(fg)
            .frame(maxWidth: .infinity, minHeight: 60)
            .background(bg)
            .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        }.buttonStyle(.plain)
        .accessibilityLabel(t)
    }
}

/// Une ligne de réglage : libellé à gauche, valeur › à droite
struct SettingRow: View {
    let k: String
    let v: String
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            HStack {
                Text(k).font(.fig(size: 12.5, weight: .heavy)).foregroundColor(.secondary)
                Spacer()
                Text(v).font(.fig(size: 13, weight: .heavy))
                Image(systemName: "chevron.right").font(.fig(size: 11, weight: .heavy)).foregroundColor(.secondary)
            }
            .padding(.horizontal, 14).frame(minHeight: 44)
            .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color.card))
        }.buttonStyle(.plain)
    }
}

/// 3.36 : à 1 set partout, le format du 3e (set classique par défaut). Aussi depuis le menu pour corriger.
struct ThirdSetView: View {
    let M: MatchState
    var editing = false
    @ObservedObject var vm = MatchVM.shared
    @Environment(\.dismiss) private var dismiss
    @State private var stb = false
    var body: some View {
        ScrollView {
            VStack(spacing: 7) {
                VStack(spacing: 1) {
                    Text(M.sets.prefix(2).map { "\($0.a)-\($0.b)" }.joined(separator: " · "))
                        .font(.fig(size: 10.5, weight: .heavy)).kerning(0.6).foregroundColor(.secondary)
                    Text("1 set partout").font(.fig(size: 19, weight: .heavy))
                    Text("Le 3e se joue comment ?").font(.fig(size: 12, weight: .bold)).foregroundColor(.secondary)
                }
                ModeOption(icon: "rectangle.split.2x1", t: "Set classique", s: "Jeux, jusqu'à 6", on: !stb) { stb = false }
                ModeOption(icon: "bolt", t: "Super tie-break", s: "En 10 points", on: stb) { stb = true }
                Button {
                    vm.setThird(stb ? "stb" : "full")
                    if editing { dismiss() }
                } label: {
                    Text("Valider").font(.fig(size: 16, weight: .heavy)).foregroundColor(.black).frame(maxWidth: .infinity)
                }
                .buttonStyle(PrimaryStyle(height: 48))
                if editing {
                    Text("Les points déjà joués dans le 3e sont recomptés dans le nouveau format.")
                        .font(.fig(size: 10.5, weight: .semibold)).foregroundColor(.secondary).multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                } else if !M.last.isEmpty {
                    Button { vm.undo() } label: {
                        Label("Annuler le dernier point", systemImage: "arrow.uturn.backward")
                            .font(.fig(size: 11.5, weight: .bold)).foregroundColor(.secondary)
                    }.buttonStyle(.plain)
                }
            }
        }
        .toolbar(editing ? .automatic : .hidden, for: .navigationBar)
        .onAppear { stb = vm.live?.fmt == "stb" }
    }
}

/// Toi à gauche, lui à droite (3.36) : chiffres collés aux bords, libellé au centre,
/// le meilleur en blanc, l'autre en gris, et une barre verte / orange qui penche vers celui qui fait mieux
struct DuelRows: View {
    let M: MatchState
    var body: some View {
        let a = M.stats[0], b = M.stats[1]
        VStack(spacing: 7) {
            HStack {
                Text("● TOI").foregroundColor(.gazon)
                Spacer()
                Text(hw(MatchVM.shared.her, "LUI", "ELLE") + " ●").foregroundColor(.terre)
            }
            .font(.fig(size: 10, weight: .heavy)).kerning(0.6)
            row(pct(a.firstIn, a.pts), "1res balles", pct(b.firstIn, b.pts), rate(a.firstIn, a.pts), rate(b.firstIn, b.pts), true)
            row("\(a.df)", "doubles fautes", "\(b.df)", Double(a.df), Double(b.df), false)
            row(a.games > 0 ? "\(a.held)/\(a.games)" : "–", "jeux de service", b.games > 0 ? "\(b.held)/\(b.games)" : "–",
                rate(a.held, a.games), rate(b.held, b.games), true)
            if a.bpFaced + b.bpFaced > 0 {
                // Balles de break converties : les tiennes sur son service, les siennes sur le tien
                row(b.bpFaced > 0 ? "\(b.bpFaced - b.bpSaved)/\(b.bpFaced)" : "–", "balles de break",
                    a.bpFaced > 0 ? "\(a.bpFaced - a.bpSaved)/\(a.bpFaced)" : "–",
                    Double(b.bpFaced - b.bpSaved), Double(a.bpFaced - a.bpSaved), true)
            }
        }
    }
    func rate(_ x: Int, _ n: Int) -> Double? { n > 0 ? Double(x) / Double(n) : nil }
    func row(_ l: String, _ k: String, _ r: String, _ lv: Double?, _ rv: Double?, _ higher: Bool) -> some View {
        // Part de vert : 0,5 si égalité ou rien à comparer
        var share = 0.5
        if let x = lv, let y = rv, x + y > 0 { share = higher ? x / (x + y) : y / (x + y) }
        let better: Int? = (lv == nil || rv == nil || lv == rv) ? nil : ((higher ? lv! > rv! : lv! < rv!) ? 0 : 1)
        return VStack(spacing: 3) {
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(l).font(.fig(size: 17, weight: .heavy)).monospacedDigit()
                    .foregroundColor(better == 1 ? .secondary : .white)
                    .frame(width: 50, alignment: .leading)
                Text(k).font(.fig(size: 10.5, weight: .bold)).foregroundColor(.secondary)
                    .lineLimit(1).minimumScaleFactor(0.75).frame(maxWidth: .infinity)
                Text(r).font(.fig(size: 17, weight: .heavy)).monospacedDigit()
                    .foregroundColor(better == 0 ? .secondary : .white)
                    .frame(width: 50, alignment: .trailing)
            }
            GeometryReader { g in
                HStack(spacing: 2) {
                    Capsule().fill(Color.gazon).frame(width: max(0, (g.size.width - 2) * share))
                    Capsule().fill(Color.terre)
                }
            }.frame(height: 4)
        }
    }
}

struct ChangeView: View {
    let M: MatchState
    @ObservedObject var vm = MatchVM.shared
    var body: some View {
        content
            // 4.72 (Yann, 2/12) : le temps de pause écoulé, on reprend tout seul (même chose sur le téléphone)
            .task(id: vm.live?.ev.count ?? -1) {
                let n = vm.live?.ev.count ?? -1
                let left = Double(M.rest) - Date().timeIntervalSince(vm.live?.changeAt ?? Date())
                if left > 0 { try? await Task.sleep(nanoseconds: UInt64(left * 1_000_000_000)) }
                if !Task.isCancelled { vm.autoResume(at: n) }
            }
    }
    private var content: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                // 4.86 (Yann, 3/12, maquette validée) : le chrono au centre d'un grand anneau qui se vide, Ace à côté
                HStack(alignment: .center, spacing: 9) {
                    TimelineView(.periodic(from: .now, by: 1)) { c in
                        let left = max(0, M.rest - Int(c.date.timeIntervalSince(vm.live?.changeAt ?? c.date)))
                        BigRing(value: M.rest > 0 ? Double(left) / Double(max(1, M.rest)) : 0, color: left > 10 ? .gazon : .jaune, size: 84, line: 7) {
                            VStack(spacing: 2) {
                                Text(left > 0 ? String(format: "%d:%02d", left / 60, left % 60) : "Go")
                                    .font(.fig(size: 24, weight: .bold)).monospacedDigit().foregroundColor(left > 0 ? .white : .gazon)
                                Text(scoreNow).font(.fig(size: 11, weight: .bold)).foregroundColor(Color(white: 0.72)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.6)
                            }.padding(.horizontal, 8)
                        }.frame(width: 84)
                    }
                    if vm.feelCard(M) == nil, let c = vm.cue(M) {
                        VStack(alignment: .leading, spacing: 2) {
                            AceBall(mood: cueMood(c), size: 26, replay: true)
                            if c.id == "rt-reset" { Text("TA ROUTINE").font(.fig(size: 9.5, weight: .heavy)).kerning(0.5).foregroundColor(.gazon) } else if c.fromWatch { Text("TA MONTRE").font(.fig(size: 9.5, weight: .heavy)).kerning(0.5).foregroundColor(.gazon) }
                            Text(c.t).font(.fig(size: 13.5, weight: .bold)).fixedSize(horizontal: false, vertical: true)
                            if !c.s.isEmpty { Text(c.s).font(.fig(size: 11, weight: .medium)).foregroundColor(Color(white: 0.8)).lineLimit(3) }
                        }.frame(maxWidth: .infinity, alignment: .leading)
                    } else {
                        Text(M.setBreak ? "Fin du set" : M.inTB && M.pts == [0, 0] ? "Tie-break" : "Changement de côté")
                            .font(.fig(size: 14, weight: .bold)).foregroundColor(.balle).fixedSize(horizontal: false, vertical: true)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
                if let f = vm.feelCard(M) {
                    // 4.79.0 (Yann, maquette validée le 2/12) : Ace répond à ton ressenti, ou dit ce qui a suivi ta touche d'avant
                    FeelCueCard(f: f, s: f.s.isEmpty ? (vm.cue(M)?.s ?? "") : f.s)
                }
                if vm.cue(M) == nil, vm.feelCard(M) == nil, (vm.live?.plan ?? []).isEmpty, let t = changeLine(M) { Quote(t: t, ace: true) }
                // 4.68 (Yann, 1/12) : ton ressenti en une touche ; Ace s'en sert dans l'analyse du match sur l'iPhone
                FeelRow(M: M)
                // 4.76 (audit montre) : tout tient sur le 1er écran : chrono, Ace, ressenti, Reprendre ; le plan, le duel et ↶ en dessous
                Button { vm.dismissChange() } label: {
                    Text("Reprendre").font(.fig(size: 16, weight: .heavy)).foregroundColor(.black).frame(maxWidth: .infinity)
                }
                .buttonStyle(PrimaryStyle(height: 46))
                // 3.47 (retour testeur) : les 3 consignes de ton plan, toujours sous les yeux au changement de côté
                if let plan = vm.live?.plan, !plan.isEmpty {
                    VStack(alignment: .leading, spacing: 4) {
                        SecTitle(t: "Ton plan")
                        ForEach(Array(plan.filter { ($0.th ?? "") != "obj" && ($0.th ?? "") != "planb" }.prefix(3).enumerated()), id: \.offset) { i, st in
                            HStack(alignment: .firstTextBaseline, spacing: 6) {
                                Text("\(i + 1)").font(.fig(size: 11, weight: .heavy)).foregroundColor(.black)
                                    .frame(width: 18, height: 18).background(Circle().fill(Color.balle))
                                Text(st.t).font(.fig(size: 13.5, weight: .bold)).fixedSize(horizontal: false, vertical: true)
                            }
                        }
                    }
                    .padding(10).frame(maxWidth: .infinity, alignment: .leading)
                    .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color.card))
                }
                DuelRows(M: M)
                // 3.47 (retour testeur) : un point donné par erreur juste avant le changement de côté se corrige ici
                Button { vm.undo() } label: {
                    Label("Annuler le dernier point", systemImage: "arrow.uturn.backward").font(.fig(size: 13, weight: .bold)).frame(maxWidth: .infinity)
                }
                .buttonStyle(Wide(fg: .secondary))
            }
        }
    }
    /// « 6-4 · 2-1 » : sets terminés puis jeux en cours
    var scoreNow: String {
        var parts = M.sets.map { "\($0.a)-\($0.b)" }
        if M.games[0] + M.games[1] > 0 || parts.isEmpty { parts.append("\(M.games[0])-\(M.games[1])") }
        return parts.joined(separator: " · ")
    }
}

/// 4.68 (Yann, 1/12, maquette 2 validée) : « Comment ? » en plein écran, 3 s après un point joué.
/// 4.101.1 (Yann, 5/12, maquette v2 validée : « le gros rond au centre, c'est très bien ») : une seule touche par point.
/// Ton point : « Coup gagnant » (w) ; son point : « Faute directe » (f, la tienne). Un rond au centre, toujours au même endroit,
/// tout l'écran le valide. Rien touché en 3 s = point normal (faute provoquée), rien n'est noté. Glisser = point suivant.
/// 4.103 (Yann, 5/12, maquette validée) : après un service gagnant (→), même rond « Ace ? » (a) ; rien touché = service gagnant.
struct HowView: View {
    let M: MatchState
    @ObservedObject var vm = MatchVM.shared
    var body: some View {
        let l = vm.live
        let i = l?.howAsk ?? -1
        let ace = l?.howDone.map { $0.hasSuffix("a") } ?? (i >= 0 && i < (l?.ev.count ?? 0) && l?.ev[i] == .ace)
        // ton point (ou ton service gagnant : le dernier point du journal est le tien)
        let mine = l?.howDone.map { $0.hasPrefix("m") } ?? (ace ? M.plog.last == 0 : (i >= 0 && i < (l?.ev.count ?? 0) && l?.ev[i] == .me))
        let col: Color = mine ? .gazon : .terre
        let done = l?.howDone != nil
        let label = ace ? (done ? "Ace" : "Ace ?") : (mine ? "Coup gagnant" : "Faute directe")
        let key = ace ? "a" : (mine ? "w" : "f")
        VStack(spacing: 4) {
            HStack {
                Text(ace ? (mine ? "TON SERVICE" : "SON SERVICE") : (mine ? "POINT POUR TOI" : "POINT POUR " + hw(vm.her, "LUI", "ELLE"))).font(.fig(size: 10, weight: .heavy)).kerning(0.5).foregroundColor(col)
                    .padding(.horizontal, 8).padding(.vertical, 3).background(Capsule().fill(col.opacity(0.16)))
                Spacer()
                Text(ptsText).font(.fig(size: 12.5, weight: .heavy)).foregroundColor(.secondary).monospacedDigit()
            }
            Spacer(minLength: 0)
            ZStack {
                TimelineView(.animation(minimumInterval: 0.1)) { _ in
                    ZStack {
                        Circle().stroke(Color.white.opacity(0.12), lineWidth: 6)
                        Circle().trim(from: 0, to: done ? 1 : left).stroke(ace ? Color.jaune : col, style: StrokeStyle(lineWidth: 6, lineCap: .round)).rotationEffect(.degrees(-90))
                    }
                }
                VStack(spacing: 3) {
                    if done { Image(systemName: "checkmark").font(.fig(size: 18, weight: .heavy)) }
                    else { Circle().fill(ace ? Color.jaune : col).frame(width: 10, height: 10) }
                    Text(label).font(.fig(size: ace ? 22 : 16, weight: .heavy)).multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.8)
                    if !done { Text("touche l'écran").font(.fig(size: 10.5, weight: .semibold)).opacity(0.75) }
                }
                .foregroundColor(done ? .black : .white)
                .frame(width: 106, height: 106)
                .background(Circle().fill(done ? (ace ? Color.jaune : col) : Color.card))
            }
            .frame(width: 124, height: 124)
            Spacer(minLength: 0)
            ZStack {
                Text(done ? "Noté" : (ace ? "Sinon : service gagnant" : "Sinon : point normal")).font(.fig(size: 10.5, weight: .semibold)).foregroundColor(.secondary)
                // 4.68 (Yann) : un point donné par erreur s'annule tout de suite, sans attendre les 3 secondes
                if !done { HStack { CornerButton(icon: "arrow.uturn.backward") { vm.undo() }.accessibilityLabel("Annuler ce point"); Spacer() } }
            }
        }
        .padding(.horizontal, 4)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .contentShape(Rectangle())
        .onTapGesture { if !done { vm.setHow(key) } }   // tout l'écran valide le rond : rien à viser
        .accessibilityElement(children: .contain)
        .accessibilityAction(named: Text(ace ? "Ace" : label)) { if !done { vm.setHow(key) } }
        .gesture(DragGesture(minimumDistance: 18).onEnded { g in
            guard !done else { return }
            let dx = g.translation.width, dy = g.translation.height
            guard abs(dy) >= abs(dx) else { vm.skipHow(); return }
            vm.tap(dy > 0 ? .me : .him)   // le point suivant, comme sur l'écran de score
        })
    }
    @State private var t0 = Date()
    var left: CGFloat { CGFloat(max(0, 1 - Date().timeIntervalSince(t0) / MatchVM.howWindow)) }
    var ptsText: String {
        if M.inTB { return "\(M.pts[0])-\(M.pts[1])" }
        let L = ["0", "15", "30", "40"]
        let a = M.pts[0], b = M.pts[1]
        if a == 0 && b == 0 { return "\(M.games[0])-\(M.games[1])" }
        if a >= 3 && b >= 3 { return a == b ? "Égalité" : (a > b ? "Av. toi" : hw(vm.her, "Av. lui", "Av. elle")) }
        return L[min(a, 3)] + "-" + L[min(b, 3)]
    }
}

// 4.76 (audit montre) : les mots du téléphone (À plat, Dur, Bien), dans le même ordre ; les clés t/b/f ne changent pas
let FEELS: [(String, String, Color)] = [("f", "À plat", Color.terre), ("t", "Dur", goalColor("tet")), ("b", "Bien", Color.gazon)]
/// 4.73 (Yann, 2/12 : « les têtes d'Ace, dans toute l'appli et sur la montre ») : tendu = la goutte, bien = les étoiles, fatigué = écrasé avec des z
struct FeelFace: View {
    let k: String
    var size: CGFloat = 26
    var body: some View {
        ZStack(alignment: .topTrailing) {
            AceBall(mood: k == "t" ? "decue" : k == "b" ? "joie" : "repos", size: size, live: false)
                .scaleEffect(x: k == "f" ? 1.14 : 1, y: k == "f" ? 0.84 : 1, anchor: .bottom)
            if k == "t" { Capsule().fill(Color(red: 0.44, green: 0.72, blue: 0.94)).frame(width: 5, height: 8).offset(x: -1, y: 3) }
            if k == "b" { Text("✦").font(.fig(size: 10, weight: .heavy)).foregroundColor(.balle).offset(x: 4, y: -4) }
            if k == "f" { Text("z z").font(.fig(size: 8, weight: .heavy)).foregroundColor(.secondary).offset(x: 5, y: -2) }
        }
        .accessibilityHidden(true)
    }
}
/// 4.79.0 : la carte d'Ace qui répond à ton ressenti, au même endroit et du même dessin que la consigne du moment
struct FeelCueCard: View {
    let f: FeelCue
    let s: String
    var body: some View {
        let col = FEELS.first { $0.0 == f.k }?.2 ?? .balle
        HStack(alignment: .top, spacing: 7) {
            AceBall(mood: f.m, size: 38, replay: true)
            VStack(alignment: .leading, spacing: 2) {
                Text(f.ey.uppercased()).font(.fig(size: 11, weight: .heavy)).kerning(0.6).foregroundColor(f.ey.hasPrefix("Depuis") ? (f.ok ? .gazon : .balle) : col)
                Text(f.t).font(.fig(size: 16, weight: .heavy)).fixedSize(horizontal: false, vertical: true)
                if !s.isEmpty { Text(s).font(.fig(size: 11.5, weight: .semibold)).foregroundColor(Color(white: 0.8)).fixedSize(horizontal: false, vertical: true) }
            }
        }
        .padding(.vertical, 9).padding(.leading, 6).padding(.trailing, 10).frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Color.card))
    }
}

/// 4.68 : « Comment tu te sens ? » : tendu, bien, fatigué. Une touche, rien d'obligatoire ; 4.73 : la tête d'Ace qui va avec
struct FeelRow: View {
    let M: MatchState
    @ObservedObject var vm = MatchVM.shared
    var body: some View {
        let cur = vm.feelNow(M)
        VStack(alignment: .leading, spacing: 5) {
            Text("TU TE SENS COMMENT ?").font(.fig(size: 10, weight: .heavy)).kerning(0.8).foregroundColor(.secondary)
            HStack(spacing: 5) {
                ForEach(FEELS, id: \.0) { k, t, c in
                    Button { vm.setFeel(k, M) } label: {
                        VStack(spacing: 1) {
                            FeelFace(k: k)
                            Text(t).font(.fig(size: 11, weight: .heavy)).lineLimit(1).minimumScaleFactor(0.8)
                                .foregroundColor(cur == k ? .white : .secondary)
                        }
                        .frame(maxWidth: .infinity, minHeight: 50)
                        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(cur == k ? c.opacity(0.32) : Color.card))
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(t)
                    .accessibilityAddTraits(cur == k ? .isSelected : [])
                }
            }
        }
    }
}

struct StatsView: View {
    let M: MatchState
    @ObservedObject var w = Workout.shared
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                Text("Au service").font(.fig(size: 13, weight: .heavy)).foregroundColor(.balle)
                DuelRows(M: M)
                if w.avg > 0 {
                    Text("Cardio moyen \(Int(w.avg)) · max \(Int(w.maxBpm))").font(.fig(size: 12, weight: .semibold)).foregroundColor(.secondary)
                }
                if w.kcal > 0 { Text("\(Int(w.kcal)) kcal").font(.fig(size: 12, weight: .semibold)).foregroundColor(.secondary) }
            }
        }
    }
}

// MARK: - Fin du match

/// 4.73 (Yann, maquette montre-fin-v5 validée le 2/12) : la fin du match tient sur un écran, sans défiler.
/// Victoire : fond vert doux, petits feux d'artifice, quelques confettis, Ace qui saute. Défaite : lumière chaude, « Tu étais dans le match. ».
/// Le score en cases (une par set, ta ligne en haut, le chiffre qui gagne le set en gras). ↶ annule le dernier point, ✓ enregistre, envoie à l'iPhone et ramène à l'accueil.
struct EndView: View {
    let M: MatchState
    @ObservedObject var vm = MatchVM.shared
    @ObservedObject var w = Workout.shared
    @Environment(\.accessibilityReduceMotion) private var reduce
    var won: Bool { (vm.live?.forced ?? M.winner ?? 0) == 0 }
    static let winks = ["Tout vient à point à qui sait servir.", "Jeu, set et sourire.", "Mission accomplie.", "Veni, vidi, vici.", "Habile."]
    var body: some View {
        ZStack(alignment: .top) {
            backdrop.ignoresSafeArea()
            if won && !reduce { Fireworks().allowsHitTesting(false).accessibilityHidden(true) }
            ScrollView {
            VStack(spacing: 6) {
                ZStack {
                    AceBall(mood: won ? "joie" : "repos", size: 50, replay: true)
                        .shadow(color: won ? Color.balle.opacity(0.35) : .clear, radius: 10)
                }
                .frame(height: 54)
                Text(won ? "Victoire !" : "Tu étais\ndans le match.")
                    .font(.fig(size: won ? 25 : 17, weight: .heavy)).multilineTextAlignment(.center)
                    .foregroundColor(won ? .balle : .white).lineLimit(2).minimumScaleFactor(0.7)
                    .shadow(color: won ? Color.balle.opacity(0.3) : .clear, radius: 8)
                HStack(spacing: 5) { ForEach(Array(boxes.enumerated()), id: \.offset) { _, b in box(b) } }
                if let p = pill {
                    Text(p).font(.fig(size: 12, weight: .heavy)).lineLimit(1).minimumScaleFactor(0.8)
                        .padding(.horizontal, 9).padding(.vertical, 4)
                        .background(Capsule().fill(won ? Color.gazon.opacity(0.28) : Color.terre.opacity(0.3)))
                }
                // 4.84.0 (Yann, 2/12, phrases validées) : le clin d'œil d'Ace sous la victoire, seul, en petit
                if won {
                    Text(Self.winks[Int(Date().timeIntervalSince1970 / 86400) % Self.winks.count])
                        .font(.fig(size: 11, weight: .semibold)).italic().foregroundColor(.white.opacity(0.72))
                        .multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.75)
                }
                // 4.86 (Yann, 3/12, maquette validée) : sous le 1er écran, tes chiffres du match, un par ligne
                RowBox {
                    ValueRow(v: vm.elapsed(), label: "durée")
                    if w.avg > 0 { RowLine(); ValueRow(v: "\(Int(w.avg))", unit: "bpm", label: "cardio moyen · max \(Int(w.maxBpm))") }
                    if w.kcal > 0 { RowLine(); ValueRow(v: "\(Int(w.kcal))", unit: "kcal", label: "calories") }
                    if M.stats[0].pts > 0 { RowLine(); ValueRow(v: pct(M.stats[0].firstIn, M.stats[0].pts), label: "de 1res balles") }
                }
                .padding(.top, 26)
            }
            .padding(.top, 2)
            }
            HStack {
                Button { vm.undo() } label: {
                    Image(systemName: "arrow.uturn.backward").font(.fig(size: 14, weight: .heavy)).foregroundColor(.white)
                        .frame(width: 32, height: 32).background(Circle().fill(Color.white.opacity(0.16)))
                }
                .buttonStyle(.plain).accessibilityLabel(vm.live?.forced != nil ? "Reprendre le match" : "Annuler le dernier point")
                Spacer()
                Button { vm.finish(); vm.close() } label: {
                    Image(systemName: "checkmark").font(.fig(size: 14, weight: .heavy)).foregroundColor(.black)
                        .frame(width: 32, height: 32).background(Circle().fill(Color.balle))
                }
                .buttonStyle(.plain).accessibilityLabel("Enregistrer le match")
            }
            .padding(.horizontal, 2)
        }
    }
    private var backdrop: some View {
        RadialGradient(colors: won ? [Color.gazon.opacity(0.32), Color.black] : [Color.terre.opacity(0.34), Color.black],
                       center: .top, startRadius: 4, endRadius: 190)
    }
    /// Une case par set : ta ligne en haut ; [toi, lui, qui gagne le set (0 toi, 1 lui, -1 en cours)]
    private var boxes: [(Int, Int, Int)] {
        var a = M.sets.map { s -> (Int, Int, Int) in (s.a, s.b, s.a > s.b ? 0 : 1) }
        if vm.live?.forced != nil && (M.games[0] + M.games[1]) > 0 { a.append((M.games[0], M.games[1], -1)) }
        return a
    }
    private func box(_ b: (Int, Int, Int)) -> some View {
        // 4.86 : la case des sets comme sur l'iPhone : ta ligne en haut sur fond plus clair
        VStack(spacing: 0) {
            Text("\(b.0)").font(.fig(size: 19, weight: b.2 == 0 ? .bold : .regular)).foregroundColor(b.2 == 0 ? .white : Color(white: 0.74))
                .frame(maxWidth: .infinity, minHeight: 30).background(Color.white.opacity(0.13))
            Text("\(b.1)").font(.fig(size: 19, weight: b.2 == 1 ? .bold : .regular)).foregroundColor(b.2 == 1 ? .white : Color(white: 0.7))
                .frame(maxWidth: .infinity, minHeight: 30).background(Color.white.opacity(0.06))
        }
        .monospacedDigit().lineLimit(1).minimumScaleFactor(0.7)
        .frame(width: 42)
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        .accessibilityElement(children: .ignore).accessibilityLabel("\(b.0) à \(b.1)")
    }
    /// La pastille : « ★ Perf · +40 pts » (calcul de l'iPhone, si c'est le match prévu) ; « À 2 points près » après un tie-break perdu de peu
    private var pill: String? {
        // 4.76 : match arrêté avant la fin (« Terminer ») : on le dit, ↶ revient au score sans effacer de point
        if vm.live?.forced != nil {
            let g = M.games, n = M.sets.count + 1
            let w = vm.live?.ab == true ? "Abandon" : "Match arrêté" // 4.77
            return g[0] + g[1] > 0 ? "\(w) · \(g[0])-\(g[1]) au \(n == 1 ? "1er" : "\(n)e") set" : w
        }
        if won {
            guard vm.live?.hom != false, let w = PhoneLink.shared.ctx.winPts, winPtsFor(vm.live?.name) != nil else { return nil }
            return (w.p == true ? "★ Perf · " : "") + "+\(w.g) pts"
        }
        guard vm.live?.forced == nil, let t = M.sets.last else { return nil }
        if t.sup == true { return abs(t.a - t.b) <= 2 ? "À 2 points près" : nil }
        if let tb = t.tb, tb >= 5 { return "À 2 points près" }
        return nil
    }
}

/// 4.73 : deux petits feux d'artifice et quelques confettis, en boucle douce
struct Fireworks: View {
    var body: some View {
        TimelineView(.animation(minimumInterval: 1 / 20)) { c in
            Canvas { g, size in
                let t = c.date.timeIntervalSinceReferenceDate
                let spots: [(CGFloat, CGFloat, Double, Color)] = [(0.2, 0.2, 0, .balle), (0.82, 0.27, 0.8, .gazon)]
                for (x, y, d, col) in spots {
                    let u = (t + d).truncatingRemainder(dividingBy: 1.8) / 1.8
                    let r = CGFloat(6 + 20 * u), op = 1 - u
                    for k in 0..<10 {
                        let a = Double(k) / 10 * 2 * Double.pi
                        let p0 = CGPoint(x: size.width * x + CGFloat(cos(a)) * r * 0.55, y: size.height * y + CGFloat(sin(a)) * r * 0.55)
                        let p1 = CGPoint(x: size.width * x + CGFloat(cos(a)) * r, y: size.height * y + CGFloat(sin(a)) * r)
                        var path = Path(); path.move(to: p0); path.addLine(to: p1)
                        g.stroke(path, with: .color(col.opacity(op)), style: StrokeStyle(lineWidth: 1.6, lineCap: .round))
                    }
                }
                for k in 0..<7 {
                    let fx = CGFloat((k * 37) % 100) / 100, sp = 0.18 + Double(k % 3) * 0.06
                    let fy = CGFloat(((t * sp) + Double(k) * 0.17).truncatingRemainder(dividingBy: 1))
                    let rect = CGRect(x: size.width * fx, y: size.height * fy * 0.55, width: 5, height: 2.5)
                    g.fill(Path(roundedRect: rect, cornerRadius: 1), with: .color([Color.balle, .gazon, .white][k % 3].opacity(0.7)))
                }
            }
        }
    }
}


// MARK: - 4.33 : annoter le match depuis la montre (maquette validée par Yann le 28/11)
// Les raisons, les surfaces, les raquettes et la surface / le lieu du jour viennent de l'iPhone (watchAnnCtx) : aucune liste recopiée ici.

/// La couleur d'une raison comme sur l'iPhone en thème sombre : sa teinte mêlée de blanc (68 / 32)
func feltColor(_ hex: String?) -> Color {
    var h = (hex ?? "#3FA06A").trimmingCharacters(in: .whitespaces)
    if h.hasPrefix("#") { h.removeFirst() }
    guard h.count == 6, let v = UInt32(h, radix: 16) else { return .gazon }
    let f = { (x: UInt32) -> Double in Double(x & 0xFF) / 255 * 0.68 + 0.32 }
    return Color(red: f(v >> 16), green: f(v >> 8), blue: f(v))
}
/// Le picto de chaque raison (mêmes idées que les dessins de l'iPhone, en symboles de la montre)
func feltIcon(_ k: String) -> String {
    switch k {
    case "bien": return "star"
    case "calme": return "shield"
    case "plan": return "target"
    case "aide": return "gift"
    case "service": return "tennisball"
    case "physique": return "bolt"
    case "revenu": return "arrow.counterclockwise"
    case "absent": return "battery.25"
    case "fort": return "chart.line.uptrend.xyaxis"
    case "tendu": return "waveform.path.ecg"
    case "fautes": return "xmark.circle"
    case "fatigue": return "bolt.slash"
    case "cond": return "wind"
    default: return "circle"
    }
}

/// Une tuile de raison : picto de couleur ; cochée = fond teinté 30 % + coche dans un rond de la couleur (texte inchangé)
struct FeltTile: View {
    let f: WFelt
    let on: Bool
    let tap: () -> Void
    var body: some View {
        let c = feltColor(f.c)
        Button(action: tap) {
            HStack(spacing: 8) {
                ZStack {
                    Circle().fill(on ? c : c.opacity(0.16))
                    Image(systemName: on ? "checkmark" : feltIcon(f.k)).font(.fig(size: 12, weight: .heavy)).foregroundColor(on ? .black : c)
                }.frame(width: 26, height: 26)
                VStack(alignment: .leading, spacing: 1) {
                    Text(f.t).font(.fig(size: 13, weight: .heavy)).foregroundColor(.white).lineLimit(1)
                    if let d = f.d, !d.isEmpty {
                        Text(d).font(.fig(size: 10.5, weight: .semibold)).foregroundColor(on ? .white.opacity(0.75) : .secondary).lineLimit(1).minimumScaleFactor(0.8)
                    }
                }
                Spacer(minLength: 0)
            }
            .padding(.vertical, 7).padding(.leading, 7).padding(.trailing, 9)
            .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            .background(ZStack {
                RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Color.card)
                if on { RoundedRectangle(cornerRadius: 14, style: .continuous).fill(c.opacity(0.30)) }
            })
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}

/// Une ligne d'une liste à choix (surface ou raquette)
struct PickItem: Identifiable { let id: String; let t: String; let c: String? }

// MARK: - 3.46.5 : « À venir » et « Tes copains »

/// Une ligne de l'accueil : icône, titre, aperçu
struct HomeLine: View {
    let icon: String; let t: String; let s: String
    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: icon).font(.fig(size: 14, weight: .bold)).foregroundColor(.balle).frame(width: 28, height: 28).background(Color.balle.opacity(0.18)).clipShape(Circle())
            VStack(alignment: .leading, spacing: 1) {
                Text(t).font(.fig(size: 14, weight: .heavy))
                Text(nb(s)).font(.fig(size: 11, weight: .semibold)).foregroundColor(.secondary).lineLimit(1).minimumScaleFactor(0.8)
            }
            Spacer(minLength: 0)
            Image(systemName: "chevron.right").font(.fig(size: 11, weight: .bold)).foregroundColor(.secondary)
        }
        .padding(.horizontal, 10).padding(.vertical, 8)
        .background(RoundedRectangle(cornerRadius: 14).fill(Color.card))
    }
}

/// Les 3 prochains matchs ou événements ; toucher un match lance le mode match contre cet adversaire
struct AVenirView: View {
    @ObservedObject var link = PhoneLink.shared
    func opp(_ x: WCal) -> WOpp? { guard let id = x.oid, !id.isEmpty else { return nil }; return link.ctx.opps.first { $0.id == id } }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 6) {
                if (link.ctx.cal ?? []).isEmpty {
                    Text("Rien de prévu pour l'instant. Tes matchs et tes tournois s'affichent ici dès qu'ils sont dans Montée.")
                        .font(.fig(size: 12)).foregroundColor(.secondary)
                }
                ForEach(link.ctx.cal ?? [], id: \.self) { x in
                    if let o = opp(x) {
                        NavigationLink { if link.canPlay { ServerView(opp: o) } else { PlusView() } } label: { CalRow(x: x, play: true) }.buttonStyle(.plain)
                    } else {
                        CalRow(x: x, play: false)
                    }
                }
            }
        }.navigationTitle("À venir")
    }
}
struct CalRow: View {
    let x: WCal; let play: Bool
    var body: some View {
        HStack(alignment: .center, spacing: 8) {
            VStack(spacing: 0) {
                Text(x.d).font(.fig(size: 18, weight: .heavy))
                Text(x.w).font(.fig(size: 10.5, weight: .heavy)).foregroundColor(.secondary)
            }.frame(width: 34)
            VStack(alignment: .leading, spacing: 1) {
                Text(x.t).font(.fig(size: 13, weight: .bold)).lineLimit(2)
                if let s = x.s, !s.isEmpty { Text(nb(s)).font(.fig(size: 10.5, weight: .semibold)).foregroundColor(.secondary).lineLimit(1) }
                if let st = x.st { Text(st).font(.fig(size: 11, weight: .heavy)).foregroundColor(.gazon) }
            }
            Spacer(minLength: 0)
            if play { Image(systemName: "play.circle.fill").font(.fig(size: 20)).foregroundColor(.balle) }
        }
        .padding(8).background(RoundedRectangle(cornerRadius: 12).fill(Color.card))
    }
}
/// Les joueurs suivis : classement et ce qui a bougé
struct CopainsView: View {
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 6) {
                ForEach(link.ctx.fol ?? [], id: \.self) { f in
                    HStack(spacing: 8) {
                        Text(String(f.n.split(separator: " ").compactMap { $0.first }.prefix(2))).font(.fig(size: 11, weight: .heavy))
                            .frame(width: 28, height: 28).background(Color.card.opacity(0.9)).clipShape(Circle())
                        VStack(alignment: .leading, spacing: 1) {
                            Text(f.n).font(.fig(size: 13, weight: .bold)).lineLimit(1)
                            Text(f.s).font(.fig(size: 10.5, weight: .semibold)).foregroundColor(.secondary).lineLimit(2)
                        }
                        Spacer(minLength: 0)
                        Text(((f.up ?? 0) > 0 ? "↗ " : (f.up ?? 0) < 0 ? "↘ " : "") + f.r).font(.fig(size: 12, weight: .heavy))
                            .foregroundColor((f.up ?? 0) > 0 ? .gazon : (f.up ?? 0) < 0 ? .terre : .primary)
                    }
                    .padding(8).background(RoundedRectangle(cornerRadius: 12).fill(Color.card))
                }
            }
        }.navigationTitle("Tes copains")
    }
}


/// 3.56 : couleur d'une catégorie d'objectif (les mêmes que le profil du compétiteur sur l'iPhone)
func goalColor(_ k: String?) -> Color {
    switch k ?? "" {
    case "sol": return Color(red: 0.91, green: 0.54, blue: 0.37)   // solidité
    case "cor": return Color(red: 0.30, green: 0.79, blue: 0.75)   // endurance
    case "tet": return Color.violet    // mental
    default: return Color(red: 0.95, green: 0.76, blue: 0.31)      // tactique
    }
}

/// Ace : joue son humeur une fois par lancement (pas en boucle), pose finale directe si « Réduire les animations » ou poignet baissé.
/// 4.7 (Yann : « bien animé ») : ensuite il vit un peu tant que l'écran est allumé (respiration, clignement, regard), tout s'arrête poignet baissé.
/// `replay` : le moment se rejoue à chaque apparition (moments du match, fin de séance), pas une seule fois par lancement.
struct AceBall: View {
    var mood: String = "repos"
    var size: CGFloat = 40
    var replay: Bool = false
    var live: Bool = true
    static var played = Set<String>()
    @Environment(\.accessibilityReduceMotion) private var reduce
    @Environment(\.isLuminanceReduced) private var dim
    @State private var t0: Date? = nil
    var dur: Double { mood == "rebond" || mood == "fier" ? 1.9 : mood == "parle" ? 2.2 : 1.6 }
    var alive: Bool { live && !reduce && !dim }

    func pose(at d: Date) -> AcePose {
        let end = AceMoves.end(mood)
        if let s = t0 {
            let u = min(1, d.timeIntervalSince(s) / dur)
            let full = mood == "repos" || mood == "joie"
            return AceMoves.pose(mood, full ? u : u * end)
        }
        var p = AceMoves.pose(mood == "parle" ? "repos" : mood, mood == "parle" ? 0 : end)
        guard alive else { return p }
        // la petite vie : respiration lente, un clignement toutes les 4 s environ, le regard qui bouge doucement
        let t = d.timeIntervalSinceReferenceDate
        let br = sin(t / 0.65) * 0.014
        p.sy *= 1 + br; p.sx *= 1 - br * 0.6; p.y -= max(0, br) * 60
        let ph = t.truncatingRemainder(dividingBy: 4.3)
        if ph < 0.14 { p.open = min(p.open, max(0.08, abs(1 - ph / 0.07))) }
        let g = sin(t / 2.7) * 3
        p.lx += g; p.fx += g * 0.4
        return p
    }

    func start() {
        guard !reduce, !dim else { return }
        if !replay { guard !AceBall.played.contains(mood) else { return }; AceBall.played.insert(mood) }
        let s = Date(); t0 = s
        DispatchQueue.main.asyncAfter(deadline: .now() + dur + 0.1) { if t0 == s { t0 = nil } }
    }

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / (t0 == nil ? 20 : 30), paused: t0 == nil && !alive)) { tl in
            let p = pose(at: tl.date)
            Canvas { g, sz in AceDraw.draw(g, sz, p) }
        }
        .frame(width: size, height: size * 1.1)
        .accessibilityHidden(true)
        .onAppear { start() }
        .onChange(of: mood) { _, _ in start() }
    }
}

/// 4.7 : la tête d'Ace selon la consigne du changement de côté (set perdu : il s'écrase puis rebondit)
func cueMood(_ c: Cue) -> String {
    switch c.id {
    case "set-lost": return "rebond"
    case "set-won": return "joie"
    case "m-won", "s-strong": return "fier"
    case "m-lost", "m-sfs", "m-rfs": return "concentree"
    default: return c.fromWatch ? "parle" : "concentree"
    }
}

/// La phrase d'Ace sur l'accueil (remplace les lignes grises) ; toucher ouvre sa réponse en cartes
struct AceLine: View {
    let a: WAce
    /// 4.86 : sans carte quand Ace est posé dans la carte des anneaux
    var bare: Bool = false
    var body: some View {
        HStack(alignment: .center, spacing: 8) {
            AceBall(mood: a.m ?? "repos", size: bare ? 30 : 34)
            Text(nb(a.t)).font(.fig(size: 13, weight: bare ? .semibold : .bold)).lineLimit(3).minimumScaleFactor(0.85)
                .frame(maxWidth: .infinity, alignment: .leading)
            Image(systemName: "chevron.right").font(.fig(size: 11, weight: .bold)).foregroundColor(.secondary)
        }
        .padding(.horizontal, bare ? 0 : 10).padding(.vertical, bare ? 0 : 7)
        .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(bare ? Color.clear : Color.card))
    }
}

/// Petit titre de carte en capitales (couleur d'accent)
struct Eyebrow: View {
    let t: String
    var color: Color = .balle
    var body: some View {
        Text(t.uppercased()).font(.fig(size: 10, weight: .heavy)).kerning(0.6).foregroundColor(color).lineLimit(1)
    }
}

/// Classement avec la petite balle jaune devant
struct RankTag: View {
    let r: String
    var size: CGFloat = 12
    var body: some View {
        HStack(spacing: 3) {
            Circle().fill(Color.balle).frame(width: size * 0.55, height: size * 0.55)
            Text(r).font(.fig(size: size, weight: .heavy))
        }
    }
}

/// 4.7 (maquettes validées par Yann le 25/11) : la conversation avec Ace. Ses questions du moment,
/// comme sur l'iPhone, et ses réponses toutes prêtes (calculées par l'iPhone : mêmes chiffres). Pas de micro.
/// 4.86 (maquette validée, 3/12) : Ace parle dans une bulle, les questions en lignes à plat dans un seul encart
struct AceDetail: View {
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        let c = link.ctx
        let qs = c.aceQs ?? []
        ScrollView {
            VStack(alignment: .leading, spacing: 9) {
                AceBubble(mood: c.ace?.m ?? "joie", t: c.ace?.t.isEmpty == false ? c.ace!.t : "Salut !")
                if qs.isEmpty {
                    AceLegacyCards()
                } else {
                    SecTitle(t: "Tu veux savoir quoi ?")
                    RowBox {
                        ForEach(Array(qs.enumerated()), id: \.offset) { i, q in
                            if i > 0 { RowLine() }
                            AceTileLink(q: q, bare: true)
                        }
                    }
                }
                Text("Le détail complet est sur ton iPhone.").font(.fig(size: 10.5, weight: .semibold)).foregroundColor(.secondary).padding(.horizontal, 4)
            }
        }.containerBackground(for: .navigation) { AppBackground() }
    }
}

/// 4.86 : Ace et sa phrase dans une bulle, comme sur l'iPhone
struct AceBubble: View {
    let mood: String
    let t: String
    var size: CGFloat = 40
    var replay = false
    var body: some View {
        HStack(alignment: .top, spacing: 6) {
            AceBall(mood: mood, size: size, replay: replay)
            Text(nb(t)).font(.fig(size: 13, weight: .bold)).fixedSize(horizontal: false, vertical: true)
                .padding(.horizontal, 10).padding(.vertical, 8)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(UnevenRoundedRectangle(topLeadingRadius: 4, bottomLeadingRadius: 16, bottomTrailingRadius: 16, topTrailingRadius: 16, style: .continuous).fill(Color.card))
        }
    }
}

/// Picto et couleur d'une tuile (mêmes repères que les tuiles d'Ace sur l'iPhone)
func aceTileLook(_ q: WAceQ) -> (String, Color) {
    switch q.ic ?? "" {
    case "versus", "li": return ("calendar", Color.bleuDur)
    case "to": return ("trophy.fill", Color.bleuDur)
    case "po": return ("square.grid.3x3", Color.violet) // 4.177.0 : poule en violet, comme l'agenda de l'iPhone
    case "chart": return ("arrow.up", .balle)
    case "so": return ("rectangle.portrait.and.arrow.right", .terre)
    case "check": return ("checkmark", .gazon)
    case "back": return ("arrow.uturn.backward", .terre)
    case "spark": return ("chart.line.uptrend.xyaxis", .gazon)
    case "user": return ("person.fill", Color.violet)
    case "warn": return ("exclamationmark.triangle.fill", .terre)
    case "edit": return ("pencil", .gazon)
    case "book": return ("book.fill", Color.bleuDur)
    case "heart": return ("heart.fill", .balle)
    case "info": return ("eye.fill", Color.violet)
    default: return ("target", Color.violet)
    }
}

func aceTone(_ k: String?) -> Color {
    switch k ?? "" { case "g": return .gazon; case "y": return .balle; case "r": return .terre; default: return .white }
}

/// Une question : picto teinté, titre, chiffre clé (flouté si Montée+ fermé, avec le « + » jaune)
/// 4.86 : bare = ligne à plat dans l'encart (avec son chevron) ; le chiffre clé tient sur une ligne (jamais un « h » seul en bas)
struct AceTile: View {
    let q: WAceQ
    var bare = false
    var body: some View {
        let lk = aceTileLook(q)
        let row = HStack(spacing: 8) {
            Image(systemName: lk.0).font(.fig(size: 12, weight: .heavy)).foregroundColor(lk.1)
                .frame(width: 28, height: 28).background(Circle().fill(lk.1.opacity(0.16)))
            VStack(alignment: .leading, spacing: 1) {
                Text(q.t).font(.fig(size: 13, weight: .heavy)).lineLimit(2)
                if let v = q.v, !v.isEmpty {
                    Text(nb(v)).font(.fig(size: 12, weight: .bold)).foregroundColor(lk.1).lineLimit(1).minimumScaleFactor(0.75)
                        .blur(radius: q.lk == true ? 3.5 : 0)
                }
            }
            Spacer(minLength: 0)
            if q.pl == true { Text("+").font(.fig(size: 12, weight: .black)).foregroundColor(.balle) }
            if bare { Chevron() }
        }
        Group {
            if bare { row.padding(.vertical, 9).contentShape(Rectangle()) }
            else {
                row.padding(.vertical, 7).padding(.leading, 7).padding(.trailing, 9)
                    .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color.card))
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel(q.lk == true ? q.t + ", Montée+" : q.t + (q.v.map { ", " + $0 } ?? ""))
    }
}

struct AceTileLink: View {
    let q: WAceQ
    var bare = false
    var body: some View {
        NavigationLink { if q.lk == true { AcePlusView() } else { AceAnswer(q: q) } } label: { AceTile(q: q, bare: bare) }.buttonStyle(.plain)
    }
}

/// La réponse : ta question dans une bulle jaune, Ace et sa phrase, 2 ou 3 cartes, puis 2 autres questions
/// 4.86 (maquette validée) : les cartes deviennent des lignes « un chiffre ou un mot en grand, le libellé dessous »
struct AceAnswer: View {
    let q: WAceQ
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        let others = Array((link.ctx.aceQs ?? []).filter { $0.id != q.id && $0.lk != true }.prefix(2))
        let a = q.a ?? []
        ScrollView {
            VStack(alignment: .leading, spacing: 9) {
                HStack {
                    Spacer(minLength: 24)
                    Text(q.q).font(.fig(size: 12, weight: .heavy)).foregroundColor(Color(red: 0.08, green: 0.09, blue: 0.06))
                        .padding(.horizontal, 9).padding(.vertical, 6)
                        .background(UnevenRoundedRectangle(topLeadingRadius: 14, bottomLeadingRadius: 14, bottomTrailingRadius: 4, topTrailingRadius: 14, style: .continuous).fill(Color.balle))
                }
                AceBubble(mood: q.m ?? "repos", t: a.first ?? "Ouvre Montée sur ton iPhone : je te prépare la réponse.", replay: true)
                if a.count > 1 { Text(nb(a[1])).font(.fig(size: 12, weight: .semibold)).foregroundColor(Color(white: 0.8)).fixedSize(horizontal: false, vertical: true).padding(.horizontal, 4) }
                ForEach(Array((q.k ?? []).enumerated()), id: \.offset) { _, k in AceCardView(k: k) }
                if !others.isEmpty {
                    SecTitle(t: "Et ensuite ?").padding(.top, 2)
                    RowBox {
                        ForEach(Array(others.enumerated()), id: \.offset) { i, o in
                            if i > 0 { RowLine() }
                            AceTileLink(q: o, bare: true)
                        }
                    }
                }
                Text("Le détail complet est sur ton iPhone.").font(.fig(size: 10.5, weight: .semibold)).foregroundColor(.secondary).padding(.horizontal, 4)
            }
        }.containerBackground(for: .navigation) { AppBackground() }
    }
}

/// Une carte de réponse : en-tête, puis des lignes « grand chiffre, libellé dessous » (classement avec la balle jaune)
struct AceCardView: View {
    let k: WAceCard
    var body: some View {
        let rs = k.r ?? [], hasB = !(k.b ?? "").isEmpty, hasL = !(k.l ?? "").isEmpty
        VStack(alignment: .leading, spacing: 4) {
            if let h = k.h, !h.isEmpty { Eyebrow(t: h).padding(.leading, 6) }
            RowBox {
                if hasB { ValueRow(v: nb(k.b ?? ""), label: k.l ?? "", color: aceTone(k.bc), size: 26) }
                else if hasL {
                    Text(nb(k.l ?? "")).font(.fig(size: 12.5, weight: .semibold)).foregroundColor(Color(white: 0.75)).fixedSize(horizontal: false, vertical: true)
                        .frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 8)
                }
                ForEach(Array(rs.enumerated()), id: \.offset) { i, r in
                    if i > 0 || hasB || hasL { RowLine() }
                    AceValueLine(r: r)
                }
            }
        }
    }
}

/// Une ligne d'une carte de réponse : la valeur en grand (en couleur), le libellé dessous
struct AceValueLine: View {
    let r: WAceRow
    var body: some View {
        let hasV = !(r.v ?? "").isEmpty
        VStack(alignment: .leading, spacing: 1) {
            if hasV { Text(nb(r.v ?? "")).font(.fig(size: 19, weight: .bold)).monospacedDigit().foregroundColor(aceTone(r.c)).lineLimit(1).minimumScaleFactor(0.6) }
            HStack(spacing: 4) {
                Text(nb(r.l ?? "")).font(.fig(size: hasV ? 12 : 13.5, weight: hasV ? .medium : .heavy)).lineLimit(2)
                if let rk = r.rk, !rk.isEmpty { RankTag(r: rk, size: 11) }
            }.foregroundColor(hasV ? Color(white: 0.68) : .white)
            if let s = r.s, !s.isEmpty { Text(nb(s)).font(.fig(size: 11, weight: .medium)).foregroundColor(Color(white: 0.6)).lineLimit(2) }
        }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 7)
    }
}

/// Une réponse Montée+ fermée : le titre se lit, la réponse s'ouvre avec l'abonnement (comme sur l'iPhone)
struct AcePlusView: View {
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                HStack(alignment: .top, spacing: 8) {
                    AceBall(mood: "joie", size: 40)
                    Text("Cette réponse est dans Montée+.").font(.fig(size: 13, weight: .bold)).fixedSize(horizontal: false, vertical: true)
                }
                Text("Abonne-toi dans Montée sur ton iPhone : menu › Montée+. Un mois d'essai offert.")
                    .font(.fig(size: 12)).foregroundColor(.secondary).fixedSize(horizontal: false, vertical: true)
                Button("Déjà abonné ? Vérifier") { Task { await link.checkStore() } }.font(.fig(size: 13, weight: .bold))
            }
        }.containerBackground(for: .navigation) { AppBackground() }
    }
}

/// Avant la 4.7 (iPhone pas encore à jour, pas de questions reçues) : les deux cartes fixes d'avant
struct AceLegacyCards: View {
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        let c = link.ctx
            VStack(alignment: .leading, spacing: 8) {
                if !c.next.isEmpty, let g = c.gap {
                    Glass {
                        VStack(alignment: .leading, spacing: 3) {
                            Eyebrow(t: "Pour " + c.next)
                            Text(g > 0 ? "\(g) pts" : "Tu as les points").font(.fig(size: 22, weight: .heavy))
                            BallBar(value: Double(c.pct ?? 0) / 100)
                            if !c.short.isEmpty { Text(c.short).font(.fig(size: 11.5, weight: .semibold)).foregroundColor(.secondary).fixedSize(horizontal: false, vertical: true) }
                        }
                    }
                }
                if let nx = c.nextOpp, !nx.when.isEmpty {
                    NavigationLink { OppDetail(nx: nx) } label: {
                        Glass {
                            VStack(alignment: .leading, spacing: 3) {
                                Eyebrow(t: "Ton prochain match · " + nx.when)
                                Text(nx.name).font(.fig(size: 15, weight: .heavy)).lineLimit(1)
                                HStack(spacing: 6) {
                                    if !nx.rank.isEmpty { RankTag(r: nx.rank, size: 11.5) }
                                    if let p = nx.p { OddsBall(p: p, hex: nx.pc, size: 20) }
                                }
                            }
                        }
                    }.buttonStyle(.plain)
                } else {
                    Glass {
                        VStack(alignment: .leading, spacing: 3) {
                            Eyebrow(t: "Ton prochain match", color: .secondary)
                            Text("Pas encore prévu").font(.fig(size: 14, weight: .heavy))
                            Text("Ajoute-le sur l'iPhone").font(.fig(size: 11.5, weight: .semibold)).foregroundColor(.secondary)
                        }
                    }
                }
            }
    }
}

struct CalTicket: View {
    let x: WCal
    let play: Bool
    /// L'en-tête sans la date (4.86 : la date est dans sa colonne, comme sur l'iPhone)
    var head: String { x.e ?? "" }
    /// Le détail sans l'en-tête (déjà en haut du billet)
    var sub: String {
        let s = x.s ?? ""
        guard let e = x.e, !e.isEmpty else { return s }
        if s == e { return "" }
        if s.hasPrefix(e + " · ") { return String(s.dropFirst(e.count + 3)) }
        return s
    }
    var body: some View {
        // 4.86 (maquette validée) : colonne de date à gauche, comme « Ce qui arrive » sur l'iPhone
        HStack(alignment: .center, spacing: 9) {
            VStack(spacing: 0) {
                Text(x.w).font(.fig(size: 9, weight: .heavy)).foregroundColor(x.k == "badge" || x.k == "rel" ? .balle : .bleuDur).lineLimit(1).minimumScaleFactor(0.7)
                Text(x.d).font(.fig(size: 19, weight: .bold)).monospacedDigit()
                if let m = x.m, !m.isEmpty { Text(m).font(.fig(size: 9, weight: .heavy)).foregroundColor(Color(white: 0.6)).lineLimit(1).minimumScaleFactor(0.7) }
            }.frame(width: 32)
            VStack(alignment: .leading, spacing: 1) {
                // 4.2.6 (identité, maquette validée) : badge presque gagné en jaune balle (sans contour),
                // balle devant le classement, points en vert gazon et chances en bleu
                if !head.isEmpty { Eyebrow(t: head, color: x.k == "badge" || x.k == "rel" ? .balle : .bleuDur) }
                CalTitle(t: x.t)
                if !sub.isEmpty { Text(nb(sub)).font(.fig(size: 11, weight: .semibold)).foregroundColor(Color(white: 0.68)).lineLimit(1).minimumScaleFactor(0.8) }
                if let st = x.st, !st.isEmpty { StakeLine(st: st) }
            }
            Spacer(minLength: 0)
            if play { Image(systemName: "play.circle.fill").font(.fig(size: 20)).foregroundColor(.balle) }
        }
        .padding(.vertical, 8).contentShape(Rectangle())
    }
}

/// 4.2.6 : titre d'un billet, avec la petite balle devant un classement final (« Un 15/4 »)
struct CalTitle: View {
    let t: String
    var body: some View {
        let parts = t.split(separator: " ").map(String.init)
        if parts.count >= 2, let last = parts.last, RANKS.contains(last) {
            HStack(spacing: 4) {
                Text(parts.dropLast().joined(separator: " ")).font(.fig(size: 13.5, weight: .heavy)).lineLimit(1)
                RankTag(r: last, size: 13.5)
            }
        } else {
            Text(t).font(.fig(size: 13.5, weight: .heavy)).lineLimit(2)
        }
    }
}

/// 4.2.6 : l'enjeu d'un billet (« +5 pts · 68 % ») : les points en vert gazon, les chances en bleu dur
struct StakeLine: View {
    let st: String
    var body: some View {
        let parts = st.components(separatedBy: " · ")
        HStack(spacing: 3) {
            ForEach(Array(parts.enumerated()), id: \.offset) { i, s in
                if i > 0 { Text("·").foregroundColor(.secondary) }
                Text(s).foregroundColor(s.contains("%") ? .bleuDur : s.contains("pt") ? .gazon : .balle)
            }
        }.font(.fig(size: 11, weight: .heavy)).lineLimit(1)
    }
}

/// « Ce qui arrive » sur l'accueil : les billets glissent un par un à l'ouverture (une fois par lancement)
/// 4.86 (maquette validée) : titre de section façon iPhone (« ● Ce qui arrive · Tout voir »), billets à plat dans un seul encart
struct CalTickets: View {
    @ObservedObject var link = PhoneLink.shared
    static var shown = false
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var on = true
    var items: [WCal] { Array((link.ctx.cal ?? []).prefix(3)) }
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                SecTitle(t: "Ce qui arrive")
                if (link.ctx.cal ?? []).count > 3 {
                    NavigationLink { AVenirView() } label: {
                        Text("Tout voir").font(.fig(size: 12, weight: .heavy)).foregroundColor(.balle).fixedSize()
                    }.buttonStyle(.plain)
                }
            }.padding(.horizontal, 4)
            RowBox {
                ForEach(Array(items.enumerated()), id: \.offset) { i, x in
                    if i > 0 { RowLine() }
                    row(x)
                        .opacity(on ? 1 : 0).offset(x: on ? 0 : 24)
                        .animation(.spring(response: 0.5, dampingFraction: 0.8).delay(0.08 * Double(i) + 0.2), value: on)
                }
            }
        }
        .padding(.top, 4)
        .onAppear {
            guard !reduce, !CalTickets.shown else { return }
            CalTickets.shown = true
            on = false
            DispatchQueue.main.async { on = true }
        }
    }
    @ViewBuilder func row(_ x: WCal) -> some View {
        if let id = x.oid, !id.isEmpty, let o = link.opp(for: id) {
            NavigationLink { if link.canPlay { ServerView(opp: o) } else { PlusView() } } label: { CalTicket(x: x, play: true) }.buttonStyle(.plain)
        } else {
            CalTicket(x: x, play: false)
        }
    }
}

/// Le jour d'un match : la carte du match en haut de l'accueil, adversaire déjà chargé dans « Lancer le match »
struct DayCard: View {
    @ObservedObject var link = PhoneLink.shared
    let day: WDay
    var opp: WOpp? {
        guard let id = day.oid, !id.isEmpty else { return nil }
        return link.opp(for: id)
    }
    var head: String {
        var s = "Jour de match"
        if let t = day.time, !t.isEmpty { s += " · " + t }
        return nb(s)
    }
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .top, spacing: 6) {
                VStack(alignment: .leading, spacing: 2) {
                    Eyebrow(t: head)
                    if let s = day.s, !s.isEmpty { Text(s).font(.fig(size: 10.5, weight: .semibold)).foregroundColor(.secondary).lineLimit(1) }
                    Text(day.t).font(.fig(size: 16, weight: .heavy)).lineLimit(2).minimumScaleFactor(0.8)
                    if let r = day.r, !r.isEmpty { RankTag(r: r, size: 12) }
                }
                Spacer(minLength: 0)
                AceBall(mood: "concentree", size: 34)
            }
            HStack(spacing: 5) {
                if day.k != "team", let p = opp?.p { OddsBall(p: p, hex: opp?.pc, size: 34) } // 4.76 : la balle des chances, comme partout
                else if let st = day.st, !st.isEmpty { StatTile(k: day.k == "team" ? "Enjeu" : "Tes chances", v: st, color: .balle) }
                if let o = opp, let v = o.fv, let d = o.fd { StatTile(k: "Face-à-face", v: "\(v) – \(d)") }
            }
            if let o = opp {
                NavigationLink { if link.canPlay { ServerView(opp: o) } else { PlusView() } } label: { Label("Lancer le match", systemImage: "play.fill") }
                    .buttonStyle(Wide(bg: .balle, fg: .black))
            }
        }
        .padding(10)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(Color.card))
    }
}

/// 4.83 (lot 2, Yann 2/12, maquette validée) : « Reprendre ton match ? » : le match suivi sur l'iPhone, au même score
struct PhoneMatchCard: View {
    let md: WMd
    @ObservedObject var link = PhoneLink.shared
    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Eyebrow(t: "Match en cours sur ton iPhone")
            Text(md.opp.isEmpty ? "Ton match" : md.opp).font(.fig(size: 15, weight: .heavy)).lineLimit(1)
            if !md.rank.isEmpty { RankTag(r: md.rank, size: 11.5).foregroundColor(.secondary) }
            Text(md.score + " · " + (md.srvMe ? "tu sers" : (isHer(md.sx) ? "elle sert" : "il sert"))).font(.fig(size: 13, weight: .heavy)).monospacedDigit()
            if link.canPlay {
                Button {
                    UserDefaults.standard.set(md.k, forKey: "montee.mdTaken")
                    Workout.shared.authorize { MatchVM.shared.takeOver(md) }
                } label: { Text("Je compte ici") }
                    .buttonStyle(Wide(bg: .balle, fg: .black)).padding(.top, 3)
                Text("Les points repartent de ce score. Ton iPhone suit chaque point.").font(.fig(size: 11, weight: .semibold)).foregroundColor(.secondary).fixedSize(horizontal: false, vertical: true)
            } else {
                Text("Ton match offert du mois est utilisé. Abonne-toi dans Montée sur ton iPhone : menu › Montée+.").font(.fig(size: 11, weight: .semibold)).foregroundColor(.secondary).fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(10).frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(Color.card))
    }
}

/// 4.77 (Yann, maquette validée le 2/12) : le match reporté, en tête de l'accueil
struct ParkedCard: View {
    @ObservedObject var vm = MatchVM.shared
    var body: some View {
        if let p = vm.parked, let M = vm.parkedState {
            VStack(alignment: .leading, spacing: 3) {
                Eyebrow(t: "Match en attente · " + parkedWhen(p.pausedAt ?? p.t0))
                Text(p.name.isEmpty ? "Ton match" : p.name).font(.fig(size: 15, weight: .heavy)).lineLimit(1)
                if !p.rank.isEmpty { RankTag(r: p.rank, size: 11.5).foregroundColor(.secondary) }
                Text(parkedScore(M)).font(.fig(size: 13, weight: .heavy)).monospacedDigit()
                NavigationLink { ResumeView() } label: { Label("Reprendre", systemImage: "play.fill") }
                    .buttonStyle(Wide(bg: .balle, fg: .black)).padding(.top, 3)
            }
            .padding(10).frame(maxWidth: .infinity, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(Color.card))
        }
    }
}
func parkedScore(_ M: MatchState) -> String {
    let s = M.scoreText, g = "\(M.games[0])-\(M.games[1])", pt = M.pointText(0) + "-" + M.pointText(1)
    return (s.isEmpty ? "" : s + " · ") + g + (pt == "0-0" ? "" : " · " + pt)
}
func parkedWhen(_ d: Date) -> String {
    let cal = Calendar.current
    if cal.isDateInToday(d) { return "aujourd'hui" }
    if cal.isDateInYesterday(d) { return "depuis hier" }
    let f = DateFormatter(); f.locale = Locale(identifier: "fr_FR"); f.dateFormat = "'depuis le' d MMM"
    return f.string(from: d)
}
/// La reprise : Ace dit où on en est, la routine, puis on relance (même score, même serveur)
struct ResumeView: View {
    @ObservedObject var vm = MatchVM.shared
    @State private var askDrop = false
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        ScrollView {
            if let p = vm.parked, let M = vm.parkedState {
                let her = isHer(p.sx)
                let who = M.server == 0 ? "Tu sers." : (p.name.split(separator: " ").first.map(String.init) ?? hw(her, "Il", "Elle")) + " sert."
                VStack(alignment: .leading, spacing: 8) {
                    HStack(alignment: .top, spacing: 7) {
                        AceBall(mood: "concentree", size: 40, replay: true)
                        VStack(alignment: .leading, spacing: 2) {
                            Text("On reprend à " + "\(M.games[0])-\(M.games[1])" + (M.pointText(0) + "-" + M.pointText(1) == "0-0" ? "." : ", " + M.pointText(0) + "-" + M.pointText(1) + "."))
                                .font(.fig(size: 14, weight: .heavy)).fixedSize(horizontal: false, vertical: true)
                            Text(who + " Ta routine, une cible simple.").font(.fig(size: 11.5, weight: .semibold)).foregroundColor(.secondary).fixedSize(horizontal: false, vertical: true)
                        }
                    }
                    RoutineSteps()
                    Button { Workout.shared.authorize { MatchVM.shared.resumeParked() } } label: {
                        Text("Reprendre le match").font(.fig(size: 15, weight: .heavy)).foregroundColor(.black).frame(maxWidth: .infinity)
                    }
                    .buttonStyle(PrimaryStyle())
                    Button("Effacer ce match") { askDrop = true }.buttonStyle(Wide(fg: .secondary))
                }
            }
        }
        .navigationTitle("Reprendre")
        .containerBackground(for: .navigation) { AppBackground() }
        .fullScreenCover(isPresented: $askDrop) {
            ConfirmScreen(title: "Effacer ce match ?", note: "Il ne sera jamais enregistré.",
                          options: [ConfirmOption(t: "Effacer", bg: .terre, fg: terreInk) { vm.dropParked(); dismiss() }], cancel: "Garder")
        }
    }
}

/// Après le match (3 jours) : Ace joie ou déçu ; après une victoire, les points et la jauge ; après une défaite, pas de chiffre qui fait mal
struct AfterCard: View {
    @ObservedObject var link = PhoneLink.shared
    let m: WLastM
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var k: Double = 1
    var win: Bool { m.r == "V" }
    var head: String {
        let w = win ? "Victoire" : "Défaite"
        guard let d = m.when, !d.isEmpty else { return w }
        return w + " · " + d
    }
    var body: some View {
        let c = link.ctx
        VStack(alignment: .leading, spacing: 5) {
            HStack(alignment: .center, spacing: 8) {
                AceBall(mood: win ? "joie" : "decue", size: 38)
                VStack(alignment: .leading, spacing: 1) {
                    Eyebrow(t: head, color: win ? .gazon : .secondary)
                    if let s = m.score, !s.isEmpty { Text(s).font(.fig(size: 16, weight: .heavy)).lineLimit(1).minimumScaleFactor(0.7) }
                }
            }
            HStack(spacing: 4) {
                Text(win ? "contre" : "face à").font(.fig(size: 11.5, weight: .semibold)).foregroundColor(.secondary)
                Text(m.opp).font(.fig(size: 11.5, weight: .bold)).lineLimit(1)
                if let r = m.rank, !r.isEmpty { RankTag(r: r, size: 11.5) }
            }
            if win {
                if let p = m.pts, p.hasPrefix("+") {
                    Text(p + " pts").font(.fig(size: 20, weight: .heavy)).foregroundColor(.balle)
                }
                if let pc = c.pct, !c.next.isEmpty {
                    BallBar(value: Double(pc) / 100 * k)
                    if let g = c.gap { Text(g > 0 ? "il te manque \(g) pts pour \(c.next)" : "tu as les points pour \(c.next)").font(.fig(size: 10.5, weight: .semibold)).foregroundColor(.secondary) }
                }
            } else {
                Text("Ça arrive. On regarde ensemble ce qui a manqué sur l'iPhone.").font(.fig(size: 11.5, weight: .semibold)).foregroundColor(.secondary).fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(10)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(Color.card))
        .onAppear {
            guard win, !reduce, !AceBall.played.contains("jauge") else { return }
            AceBall.played.insert("jauge")
            k = 0.6
            withAnimation(.easeOut(duration: 1.1).delay(0.5)) { k = 1 }
        }
    }
}


// MARK: - 4.148 (Yann, 10/12, maquettes validées : Focus A « le viseur », Respire A « gonfle et souffle ») : Ace guerrier pendant les points
// Une tête, une lumière et un petit geste par moment, 3 secondes. Toucher l'écran le fait partir tout de suite.

enum AcePopLook {
    static let teal = Color(red: 0.435, green: 0.827, blue: 0.871)
    static let red = Color(red: 1, green: 0.431, blue: 0.333)
    static let redT = Color(red: 1, green: 0.541, blue: 0.439)
    static let white = Color(red: 0.91, green: 0.918, blue: 0.933)
    /// Couleur du titre, de la barre et des rayons
    static func color(_ k: String) -> Color { k == "respire" ? teal : k == "fight" ? redT : k == "reset" ? white : .balle }
    static func glow(_ k: String) -> Color { k == "respire" ? teal.opacity(0.30) : k == "fight" ? red.opacity(0.32) : k == "reset" ? Color.white.opacity(0.14) : Color.balle.opacity(0.28) }

    /// La pose d'Ace à l'instant u (0 → 1 sur les 3 s)
    static func pose(_ k: String, _ u: Double) -> AcePose {
        typealias A = AceMoves
        var p = AcePose(); p.cmd = 1; p.band = 1; p.brow = 1; p.browA = 1
        switch k {
        case "focus":   // yeux qui se plissent, bouche serrée
            let f = A.eo(A.seg(u, 0.1, 0.3)); p.open = 1 - 0.5 * f; p.smile = 22 - 18 * f
        case "respire": // il gonfle, puis souffle longuement, yeux fermés
            let inh = A.eio(A.seg(u, 0.05, 0.35)) * (1 - A.eio(A.seg(u, 0.42, 0.85)))
            p.sx = 1 + 0.1 * inh; p.sy = 1 + 0.06 * inh; p.cheek = 0.9 * inh + 0.2; p.open = 0.08; p.smile = 8 + 8 * (1 - inh)
            p.brow = -0.3; p.browA = 0.5; p.paint = 0.35
        case "now":     // il s'écrase puis bondit vers l'avant, grands yeux
            let sq = A.bump(A.seg(u, 0, 0.18)), lean = A.eo(A.seg(u, 0.15, 0.35))
            p.sy = 1 - 0.12 * sq; p.sx = 1 + 0.08 * sq; p.y = -16 * A.bump(A.seg(u, 0.15, 0.42)); p.tilt = -9 * lean; p.wide = 0.8 * lean; p.smile = 22 + 12 * lean
        case "reset":   // il regarde ses cordes, puis relève la tête
            let dn = A.eio(A.seg(u, 0.05, 0.2)) * (1 - A.eio(A.seg(u, 0.62, 0.8)))
            p.ly = 7 * dn; p.fy = 5 * dn; p.open = 1 - 0.3 * dn; p.smile = 12; p.brow = -0.2; p.browA = 0.6
        case "fight":   // dents serrées, il tremble
            let sh = sin(u * Double.pi * 18) * (u < 0.5 ? 1 : 0.3)
            p.tilt = 3 * sh; p.smile = -8; p.open = 0.6; p.sx = 1.03
        case "one":     // calme, petit hochement
            let nod = u > 0.2 && u < 0.5 ? sin(A.seg(u, 0.2, 0.5) * Double.pi) : 0
            p.fy = 5 * nod; p.smile = 16; p.open = 0.85; p.browA = 0.6
        default:        // finish : sourire de tueur, clin d'œil
            p.smile = 40; p.cheek = 0.6; p.open = 0.6; p.tilt = 5; p.wink = A.bump(A.seg(u, 0.3, 0.62))
        }
        return p
    }

    /// Le décor autour d'Ace (repère -95…95, centre = Ace)
    static func deco(_ g: GraphicsContext, _ sz: CGSize, _ k: String, _ u: Double) {
        typealias A = AceMoves
        var c = g
        let s = min(sz.width, sz.height) / 190
        c.translateBy(x: sz.width / 2, y: sz.height / 2); c.scaleBy(x: s, y: s)
        let col = color(k)
        func rays(_ cl: Color, _ n: Int, _ r0: Double, _ r1: Double, _ op: Double) {
            var p = Path()
            for i in 0..<n {
                let a = Double(i) / Double(n) * Double.pi * 2, a1 = r0 + Double(i % 2) * 6, a2 = r1 + Double(i % 3) * 5
                p.move(to: CGPoint(x: cos(a) * a1, y: sin(a) * a1)); p.addLine(to: CGPoint(x: cos(a) * a2, y: sin(a) * a2))
            }
            c.stroke(p, with: .color(cl.opacity(op)), style: StrokeStyle(lineWidth: 4, lineCap: .round))
        }
        let inn = A.eo(A.seg(u, 0, 0.2))
        switch k {
        case "focus":   // le viseur se resserre sur lui
            let r = 56 + 30 * (1 - A.eo(A.seg(u, 0, 0.28)))
            c.stroke(Path(ellipseIn: CGRect(x: -r, y: -r, width: r * 2, height: r * 2)), with: .color(col.opacity(0.9)), lineWidth: 3)
            c.stroke(Path(ellipseIn: CGRect(x: -70, y: -70, width: 140, height: 140)), with: .color(col.opacity(0.35 * inn)), style: StrokeStyle(lineWidth: 3, dash: [4, 8]))
            var t = Path()
            for (x0, y0, x1, y1) in [(0.0, -82.0, 0.0, -62.0), (0, 62, 0, 82), (-82, 0, -62, 0), (62, 0, 82, 0)] {
                t.move(to: CGPoint(x: x0 * (r / 56), y: y0 * (r / 56))); t.addLine(to: CGPoint(x: x1 * (r / 56), y: y1 * (r / 56)))
            }
            c.stroke(t, with: .color(col.opacity(0.9)), style: StrokeStyle(lineWidth: 3, lineCap: .round))
        case "respire": // le souffle part quand il expire
            let ex = A.seg(u, 0.42, 0.9), op = A.bump(ex)
            var b = Path()
            for (i, y) in [24.0, 34.0, 14.0].enumerated() {
                let dx = 30 + 14 * ex + Double(i) * 2
                b.move(to: CGPoint(x: dx, y: y)); b.addQuadCurve(to: CGPoint(x: dx + 28, y: y + 2), control: CGPoint(x: dx + 14, y: y - 8))
                b.addQuadCurve(to: CGPoint(x: dx + 46, y: y), control: CGPoint(x: dx + 38, y: y + 10))
            }
            c.stroke(b, with: .color(Color.white.opacity(0.85 * op)), style: StrokeStyle(lineWidth: 3.2, lineCap: .round))
        case "now":     // l'élan
            let l = A.eo(A.seg(u, 0.15, 0.35))
            var p = Path()
            for y in [-18.0, 0, 18] { p.move(to: CGPoint(x: -92 + 10 * (1 - l), y: y)); p.addLine(to: CGPoint(x: -58, y: y)) }
            c.stroke(p, with: .color(col.opacity(0.8 * l)), style: StrokeStyle(lineWidth: 4, lineCap: .round))
            rays(col, 10, 66, 84, 0.45 * inn)
        case "reset":   // la flèche fait le tour
            let f = A.eio(A.seg(u, 0.1, 0.6))
            var a = Path(); a.addArc(center: .zero, radius: 64, startAngle: .degrees(-140), endAngle: .degrees(-140 + 320 * f), clockwise: false)
            c.stroke(a, with: .color(col.opacity(0.8)), style: StrokeStyle(lineWidth: 3.5, lineCap: .round))
        case "fight":   // il fume
            rays(col, 14, 66, 88, 0.85 * inn)
            let r = (u * 2).truncatingRemainder(dividingBy: 1)
            for (x, rr) in [(-28.0, 9.0), (28, 9)] {
                c.fill(Path(ellipseIn: CGRect(x: x - rr, y: -60 - 16 * r - rr, width: rr * 2, height: rr * 2)), with: .color(redT.opacity(0.75 * (1 - r))))
            }
            var d = Path(); d.move(to: CGPoint(x: 44, y: -14)); d.addQuadCurve(to: CGPoint(x: 44, y: 4), control: CGPoint(x: 52, y: -2)); d.addQuadCurve(to: CGPoint(x: 44, y: -14), control: CGPoint(x: 36, y: -2))
            c.fill(d, with: .color(Color(red: 0.5, green: 0.816, blue: 1).opacity(A.seg(u, 0.2, 0.3))))
        case "one":     // le « 1 » apparaît
            let b = A.eo(A.seg(u, 0.3, 0.45))
            if b > 0.01 {
                c.fill(Path(ellipseIn: CGRect(x: 52 - 17 * b, y: -48 - 17 * b, width: 34 * b, height: 34 * b)), with: .color(.balle))
                c.draw(Text("1").font(.fig(size: 22 * b, weight: .heavy)).foregroundColor(Color(red: 0.106, green: 0.118, blue: 0.078)), at: CGPoint(x: 52, y: -48))
            }
        default:        // finish : les rayons et l'éclat
            rays(col, 14, 64, 90, 0.85 * inn)
            let e = A.bump(A.seg(u, 0.45, 0.8))
            if e > 0.01 {
                var st = Path()
                let o = CGPoint(x: -24, y: -14), r1 = 9 * e, r2 = 3 * e
                for i in 0..<8 { let a = Double(i) * Double.pi / 4, r = i % 2 == 0 ? r1 : r2; let pt = CGPoint(x: o.x + cos(a) * r, y: o.y + sin(a) * r); if i == 0 { st.move(to: pt) } else { st.addLine(to: pt) } }
                st.closeSubpath(); c.fill(st, with: .color(.white))
            }
        }
    }
}

struct AcePopView: View {
    let p: AcePop
    @ObservedObject var vm = MatchVM.shared
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var t0 = Date()
    var body: some View {
        let col = AcePopLook.color(p.k)
        TimelineView(.animation(minimumInterval: 1.0 / 30, paused: reduce)) { tl in
            let u = reduce ? 0.7 : min(1, tl.date.timeIntervalSince(t0) / 3)
            let bar = min(1, tl.date.timeIntervalSince(t0) / 5)   // 4.152.2 : Ace reste 5 s (l'animation garde ses 3 s)
            let inn = AceMoves.eo(AceMoves.seg(u, 0, 0.12))
            VStack(spacing: 2) {
                ZStack {
                    Canvas { g, sz in AcePopLook.deco(g, sz, p.k, u) }.frame(width: 146, height: 146)
                    Canvas { g, sz in AceDraw.draw(g, sz, AcePopLook.pose(p.k, u)) }.frame(width: 88, height: 97)
                }
                .frame(height: 112)
                .scaleEffect(0.6 + 0.4 * inn)
                Text(p.t.uppercased()).font(.fig(size: 24, weight: .heavy)).foregroundColor(col)
                    .lineLimit(1).minimumScaleFactor(0.6)
                Text(p.s).font(.fig(size: 13, weight: .semibold)).foregroundColor(Color(white: 0.82))
                    .multilineTextAlignment(.center).lineLimit(3).minimumScaleFactor(0.8)
                    .fixedSize(horizontal: false, vertical: true).padding(.horizontal, 6)
                Spacer(minLength: 2)
                GeometryReader { g in
                    ZStack(alignment: .leading) {
                        Capsule().fill(Color.white.opacity(0.14))
                        Capsule().fill(col).frame(width: g.size.width * (1 - bar))
                    }
                }
                .frame(height: 4).padding(.horizontal, 22)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(RadialGradient(colors: [AcePopLook.glow(p.k), .clear], center: UnitPoint(x: 0.5, y: 0.3), startRadius: 0, endRadius: 140).ignoresSafeArea())
        }
        .contentShape(Rectangle())
        .onTapGesture { vm.pop = nil }
        .toolbar(.hidden, for: .navigationBar)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Ace : " + p.t + ". " + p.s)
        .onAppear { t0 = Date() }
    }
}
