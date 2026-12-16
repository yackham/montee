import SwiftUI
import WatchKit
import HealthKit
import AppIntents

// Montée sur Apple Watch : le score au poignet, point par point.
@main
struct MonteeWatchApp: App {
    @WKApplicationDelegateAdaptor(WatchAppDelegate.self) var appDelegate
    init() { PhoneLink.shared.start() }
    var body: some Scene {
        WindowGroup { RootView().appBackground() }
    }
}

/// 3.55 : l'iPhone ouvre Montée sur la montre pour l'échauffement guidé (HKHealthStore.startWatchApp)
final class WatchAppDelegate: NSObject, WKApplicationDelegate {
    func handle(_ workoutConfiguration: HKWorkoutConfiguration) {
        // 3.59 : « en salle » = la séance du jour (les étapes arrivent par message juste après)
        if workoutConfiguration.locationType == .indoor {
            DispatchQueue.main.async { PhoneLink.startSeance(json: nil) }
            return
        }
        // 4.167.0 : Siri ou un bouton de l'iPhone (« Lance un match / un entraînement sur Montée ») : « lieu inconnu »,
        // longueur de tour 1 m = entraînement libre, sinon le match (même écran que le + puis Match)
        if workoutConfiguration.locationType == .unknown {
            let lap = workoutConfiguration.lapLength?.doubleValue(for: .meter()) ?? 2
            DispatchQueue.main.async { if lap < 1.5 { startTraining() } else { MonteeWatchGo.match() } }
            return
        }
        // L'adversaire arrive par message juste après : on démarre tout de suite, il se complète ensuite
        DispatchQueue.main.async { PhoneLink.startGuidedWarmup(oid: nil) }
    }
}


// MARK: - 4.167.0 (Yann, 16/12, maquette validée) : Siri au poignet, Centre de contrôle (watchOS 26), bouton Action de l'Ultra (Raccourci)
// Les réponses viennent de l'iPhone (ctx.siri, même calcul que les widgets) ; les lancements prennent les chemins du + de l'accueil.

enum MonteeWatchGo {
    static func match() {
        guard MatchVM.shared.live == nil, MatchVM.shared.warmup == nil, TrainVM.shared.live == nil else { return }
        Draft.shared.openSetup = true
    }
    static func seance() {
        if PhoneLink.shared.todayPlan != nil { PhoneLink.startSeance(json: PhoneLink.shared.ctx.seance) } else { PhoneLink.shared.openPlay = true }
    }
}

struct MonteeWatchRankIntent: AppIntent {
    static var title: LocalizedStringResource = "Mon classement"
    static var description = IntentDescription("Ton classement du jour et ce qu'il te manque pour monter.")
    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
        let c = PhoneLink.shared.ctx
        if let k = c.siri?.rank { return .result(dialog: "\(k.t + ((k.x ?? "").isEmpty ? "" : ". " + (k.x ?? "")))") }
        let t = c.rank.isEmpty ? "Ouvre Montée sur ton iPhone, et je te dirai où tu en es." : (c.next.isEmpty ? c.rank : c.rank + ", " + c.next + " en vue. " + c.short)
        return .result(dialog: "\(t)")
    }
}

struct MonteeWatchNextMatchIntent: AppIntent {
    static var title: LocalizedStringResource = "Mon prochain match"
    static var description = IntentDescription("Ton prochain adversaire, l'heure et tes chances.")
    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
        let m = PhoneLink.shared.ctx.siri?.match
        let t = m.map { $0.t + (($0.x ?? "").isEmpty ? "" : ". " + ($0.x ?? "")) } ?? "Pas de match prévu."
        return .result(dialog: "\(t)")
    }
}

struct MonteeWatchMatchIntent: AppIntent {
    static var title: LocalizedStringResource = "Lancer un match"
    static var description = IntentDescription("Montée prête à compter les points.")
    static var openAppWhenRun: Bool = true
    @MainActor func perform() async throws -> some IntentResult { MonteeWatchGo.match(); return .result() }
}

struct MonteeWatchTrainIntent: AppIntent {
    static var title: LocalizedStringResource = "Lancer un entraînement"
    static var openAppWhenRun: Bool = true
    @MainActor func perform() async throws -> some IntentResult { startTraining(); return .result() }
}

struct MonteeWatchSeanceIntent: AppIntent {
    static var title: LocalizedStringResource = "Lancer la séance du jour"
    static var openAppWhenRun: Bool = true
    @MainActor func perform() async throws -> some IntentResult { MonteeWatchGo.seance(); return .result() }
}

struct MonteeWatchShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: MonteeWatchRankIntent(), phrases: [
            "Quel est mon classement de tennis sur \(.applicationName)",
            "Quel est mon classement sur \(.applicationName)",
            "Mon classement sur \(.applicationName)",
            "Mon classement \(.applicationName)"
        ])
        AppShortcut(intent: MonteeWatchNextMatchIntent(), phrases: [
            "C'est quand mon prochain match sur \(.applicationName)",
            "Quel est mon prochain match sur \(.applicationName)",
            "Mon prochain match sur \(.applicationName)"
        ])
        AppShortcut(intent: MonteeWatchMatchIntent(), phrases: [
            "Lance un match de tennis sur \(.applicationName)",
            "Lance un match sur \(.applicationName)",
            "Lance le score sur \(.applicationName)"
        ])
        AppShortcut(intent: MonteeWatchTrainIntent(), phrases: [
            "Lance un entraînement sur \(.applicationName)",
            "Lance un entraînement de tennis sur \(.applicationName)"
        ])
        AppShortcut(intent: MonteeWatchSeanceIntent(), phrases: [
            "Lance la séance du jour sur \(.applicationName)",
            "Ma séance du jour sur \(.applicationName)"
        ])
    }
}

/// Séance Santé de Montée (Workout.swift est commun aux deux montres) : type « Tennis », âge lu pour la fréquence max.
extension Workout {
    static let reglages = WorkoutReglages(type: .tennis, marque: nil, litAge: true)
}
