import UIKit
import Capacitor
import WebKit
import JavaScriptCore
import BackgroundTasks
import UserNotifications
import HealthKit
import StoreKit
import WidgetKit
import WatchConnectivity
import Vision
import EventKit
import EventKitUI
import Photos
import ActivityKit
import AppIntents
import SwiftUI
#if canImport(FoundationModels)
import FoundationModels
#endif

// Montée — partie native iPhone.
// - TenupPlugin : connexion à Ten'Up dans une vraie page web (WKWebView), puis lecture du
//   palmarès avec la session du joueur, comme le fait le site lui-même.
// - Actualisation silencieuse (à l'ouverture et en arrière-plan) et notifications locales.
// Aucun serveur : les identifiants restent dans la WKWebView, les données sur le téléphone.

let kRefreshTaskId = "fr.montennis.app.refresh"
let kMorningPrefix = "montee-8h-"
/// 4.18.1 : tâche longue (quelques minutes, souvent la nuit en charge) : la relance courte (30 s) ne suffisait jamais à lire Ten'Up.
let kProcessTaskId = "fr.montennis.app.process"

@main
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        BGTaskScheduler.shared.register(forTaskWithIdentifier: kRefreshTaskId, using: nil) { task in
            MonteeBackground.handle(task: task, timeout: 24)
        }
        BGTaskScheduler.shared.register(forTaskWithIdentifier: kProcessTaskId, using: nil) { task in
            MonteeBackground.handle(task: task, timeout: 100)
        }
        // Apple Santé : la surveillance des nouvelles séances doit être lancée dès le démarrage
        MonteeHealth.startObserver()
        // Montée+ : achats validés hors de l'app (renouvellement, code d'offre…)
        MonteeStoreKit.listen()
        // Apple Watch : contexte envoyé à la montre, matchs reçus d'elle
        WatchLink.shared.start()
        return true
    }

    /// 4.27.2 : SDK iOS 27 (Xcode 27.2) : une app sans « scène » ne démarre plus sur iOS 27 (« a quitté » à l'ouverture).
    /// Montée passe au cycle de vie par scène : l'écran, les liens (widgets, Ten'Up) et le passage en arrière-plan
    /// sont désormais gérés par SceneDelegate ci-dessous ; iOS n'appelle plus les méthodes équivalentes de l'AppDelegate.
    func application(_ application: UIApplication, configurationForConnecting connectingSceneSession: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "Default Configuration", sessionRole: connectingSceneSession.role)
        config.delegateClass = SceneDelegate.self
        config.storyboard = UIStoryboard(name: "Main", bundle: nil)
        return config
    }

    /// Lien ouvert (widget, retour de Ten'Up…), appelé par la scène.
    static func open(url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) {
        // Toucher un widget : montee://open/… ou montee://slot/… ; la page l'exécute
        if url.scheme == "montee" {
            MonteeStore.action = url.absoluteString
            NotificationCenter.default.post(name: .monteeWidgetAction, object: nil)
            return
        }
        _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: url, options: options)
    }

    static func open(contexts: Set<UIOpenURLContext>) {
        for ctx in contexts {
            var o: [UIApplication.OpenURLOptionsKey: Any] = [.openInPlace: ctx.options.openInPlace]
            if let src = ctx.options.sourceApplication { o[.sourceApplication] = src }
            if let ann = ctx.options.annotation { o[.annotation] = ann }
            open(url: ctx.url, options: o)
        }
    }

    static func open(activity: NSUserActivity) {
        _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, continue: activity, restorationHandler: { _ in })
    }
}

/// 4.27.2 : la scène unique de Montée. La fenêtre et MainViewController viennent de Main.storyboard (Info.plist).
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        // Montée ouverte par un lien ou un widget alors qu'elle était fermée
        if !connectionOptions.urlContexts.isEmpty { AppDelegate.open(contexts: connectionOptions.urlContexts) }
        // 4.90.2 : Montée fermée, ouverte en touchant une notification. Depuis le passage aux scènes (4.27.2), Capacitor
        // prend la main sur les notifications APRÈS le démarrage : iOS peut ne jamais lui donner ce toucher-là, et Montée
        // s'ouvrait sur la dernière page vue. L'url de la notification suit donc le chemin des widgets (Tenup.takeAction,
        // lu au démarrage de la page) ; si Capacitor la donne aussi, la page ne l'ouvre qu'une fois (openLink).
        if let r = connectionOptions.notificationResponse,
           let x = r.notification.request.content.userInfo["cap_extra"] as? [String: Any],
           let u = x["url"] as? String, u.hasPrefix("montee://") {
            MonteeStore.action = u
        }
        for a in connectionOptions.userActivities { AppDelegate.open(activity: a) }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        AppDelegate.open(contexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        AppDelegate.open(activity: userActivity)
    }

    func sceneDidEnterBackground(_ scene: UIScene) {
        MonteeBackground.schedule()
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        MonteeBackground.dropMorning()
    }
}

// Contrôleur principal : enregistre le plugin Ten'Up auprès de Capacitor,
// et suit le thème de l'app (couleur de fond, icônes de la barre d'état).
class MainViewController: CAPBridgeViewController {
    var barStyle: UIStatusBarStyle = .darkContent

    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(TenupPlugin())
        if let wv = webView { MainViewController.hideAccessoryBar(wv) } // 4.164 (Yann) : plus de barre ↑ ↓ ✓ au-dessus du clavier
        textSizeFollow()
        applyTheme(color: UIColor(red: 0.965, green: 0.949, blue: 0.925, alpha: 1), light: true)
    }

    override var preferredStatusBarStyle: UIStatusBarStyle { barStyle }

    /// 4.172 (audit 16/12, C6) : comme Android (MainActivity.capTextZoom), le texte suit la taille choisie dans
    /// Réglages › Luminosité et affichage › Taille du texte, jusqu'à 120 % au plus (vérifié sans débordement à 320 px).
    /// Taille par défaut ou plus petite : 100 %, rendu identique à avant.
    static func textScale(_ c: UIContentSizeCategory) -> Int {
        switch c {
        case .extraLarge: return 110
        case .extraExtraLarge, .extraExtraExtraLarge: return 120
        default: return c.isAccessibilityCategory ? 120 : 100
        }
    }
    func textSizeJS() -> String {
        let pct = MainViewController.textScale(UIApplication.shared.preferredContentSizeCategory)
        return "document.documentElement.style.setProperty('-webkit-text-size-adjust','\(pct)%');document.documentElement.style.setProperty('--tsa','\(pct)%');"
    }
    func textSizeFollow() {
        guard let wv = webView else { return }
        wv.configuration.userContentController.addUserScript(WKUserScript(source: textSizeJS(), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        wv.evaluateJavaScript(textSizeJS(), completionHandler: nil)
        NotificationCenter.default.addObserver(forName: UIContentSizeCategory.didChangeNotification, object: nil, queue: .main) { [weak self] _ in
            guard let self = self else { return }
            self.webView?.evaluateJavaScript(self.textSizeJS(), completionHandler: nil)
        }
    }

    /// 4.164 (Yann, 15/12, recherche) : la barre « ↑ ↓ ✓ » qu'iOS pose au-dessus du clavier cachait les résultats.
    /// Même méthode que le plugin Keyboard de Capacitor : la vue de contenu de la WebView ne propose plus d'accessoire.
    static func hideAccessoryBar(_ wv: WKWebView) {
        guard let content = wv.scrollView.subviews.first(where: { String(describing: type(of: $0)).hasPrefix("WKContent") }),
              let base: AnyClass = object_getClass(content) else { return }
        let name = "\(NSStringFromClass(base))_SansBarre"
        var cls: AnyClass? = NSClassFromString(name)
        if cls == nil, let made = objc_allocateClassPair(base, name, 0) {
            let none: @convention(block) (AnyObject) -> AnyObject? = { _ in nil }
            class_addMethod(made, #selector(getter: UIResponder.inputAccessoryView), imp_implementationWithBlock(none), "@@:")
            objc_registerClassPair(made)
            cls = made
        }
        if let c = cls { object_setClass(content, c) }
    }

    /// Fond derrière la page (visible quand on tire l'écran) et couleur des icônes de la barre d'état.
    func applyTheme(color: UIColor, light: Bool) {
        barStyle = light ? .darkContent : .lightContent
        view.backgroundColor = color
        webView?.backgroundColor = color
        webView?.isOpaque = false
        webView?.scrollView.backgroundColor = color
        // Ne pas forcer clair/sombre ici : la page (thème « Auto ») lit le mode sombre de l'iPhone
        // à travers la WebView. Forcer .light faisait croire à la page que l'iPhone était en clair
        // et bloquait tout le monde sur le thème Lin.
        setNeedsStatusBarAppearanceUpdate()
    }
}

extension UIColor {
    /// Couleur depuis « #RRGGBB ».
    convenience init?(hex: String) {
        var h = hex.trimmingCharacters(in: .whitespacesAndNewlines)
        if h.hasPrefix("#") { h.removeFirst() }
        guard h.count == 6, let v = UInt32(h, radix: 16) else { return nil }
        self.init(red: CGFloat((v >> 16) & 0xFF) / 255, green: CGFloat((v >> 8) & 0xFF) / 255, blue: CGFloat(v & 0xFF) / 255, alpha: 1)
    }
}

extension Notification.Name {
    static let monteeWidgetAction = Notification.Name("monteeWidgetAction")
}

// MARK: - Widgets : dossier partagé avec l'extension (groupe d'apps)

enum MonteeWidgetsShared {
    static let group = "group.fr.montennis.app"
    static var dir: URL? {
        guard let base = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) else { return nil }
        let u = base.appendingPathComponent("widgets", isDirectory: true)
        try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true)
        return u
    }
    /// Widget posé (kind WidgetKit + taille) → nom du dessin côté app (mêmes noms que sur Android)
    static func artKind(_ kind: String, _ family: WidgetFamily) -> String? {
        switch (kind, family) {
        case ("MonteeMain", .systemSmall): return "classement"
        case ("MonteeMain", .systemMedium): return "sortie"
        case ("MonteeMain", .systemLarge): return "tableau"
        case ("MonteeCordage", .systemMedium): return "cordage2"
        case ("MonteeCordage", _): return "cordage"
        case ("MonteeDefend", _): return "defend"
        case ("MonteeObjectif", _): return "objectif"
        case ("MonteeSemaine", _): return "semaine"
        case ("MonteeAdversaire", .systemSmall): return "adversaire2"
        case ("MonteeAdversaire", _): return "adversaire"
        case ("MonteeSuivis", .systemSmall): return "suivis2"
        case ("MonteeSuivis", .systemLarge): return "suivis3"
        case ("MonteeSuivis", _): return "suivis"
        case ("MonteeFaf", .systemSmall): return "faf1"
        case ("MonteeFaf", .systemMedium): return "faf2"
        case ("MonteeFaf", _): return "faf"
        // 3.81
        case ("MonteeAce", .systemSmall): return "ace"
        case ("MonteeAce", _): return "ace2"
        case ("MonteeAvenir", .systemLarge): return "avenir"
        case ("MonteeAvenir", _): return "avenir2"
        case ("MonteeEquipe", _): return "equipe"
        case ("MonteeChances", _): return "chances"
        case ("MonteeForme", _): return "forme2"
        case ("MonteeSac", _): return "sac2"
        default: return nil
        }
    }
    static func familyKey(_ f: WidgetFamily) -> String {
        switch f {
        case .systemSmall: return "small"
        case .systemMedium: return "medium"
        case .systemLarge: return "large"
        default: return "other"
        }
    }
    /// Taille du widget en points : celle mesurée par l'extension, sinon les tailles standard d'Apple.
    static func size(_ f: WidgetFamily) -> [Double] {
        let k = familyKey(f)
        if let s = UserDefaults(suiteName: group)?.array(forKey: "montee.size." + k) as? [Double], s.count == 2 { return s }
        let w = Double(min(UIScreen.main.bounds.width, UIScreen.main.bounds.height))
        let h = Double(max(UIScreen.main.bounds.width, UIScreen.main.bounds.height))
        let sm: Double, mw: Double, lh: Double
        if w >= 428 { sm = 170; mw = 364; lh = 382 }
        else if w >= 414 { sm = h >= 896 ? 169 : 159; mw = h >= 896 ? 360 : 348; lh = h >= 896 ? 379 : 357 }
        else if w >= 390 { sm = 158; mw = 338; lh = 354 }
        else if w >= 375 { sm = h >= 812 ? 155 : 148; mw = h >= 812 ? 329 : 321; lh = h >= 812 ? 345 : 324 }
        else { sm = 141; mw = 292; lh = 311 }
        switch f {
        case .systemSmall: return [sm, sm]
        case .systemMedium: return [mw, sm]
        default: return [mw, lh]
        }
    }
}

/// Photographie du HTML d'un widget dans une WKWebView cachée (derrière la page), un widget à la fois.
final class WidgetRenderer: NSObject, WKNavigationDelegate {
    struct Item { let kind: String; let html: String; let w: CGFloat; let h: CGFloat }
    static let shared = WidgetRenderer()
    static func num(_ v: Any?) -> Double? {
        if let d = v as? Double { return d }
        if let i = v as? Int { return Double(i) }
        if let n = v as? NSNumber { return n.doubleValue }
        return nil
    }

    private var queue = [Item]()
    private var current: Item?
    private var web: WKWebView?
    private var dir: URL?
    private var waiting = [() -> Void]()
    private var serial = 0
    private var tries = 0

    /// Photo ratée (page pas encore peinte, app passée en arrière-plan) : image vide ou d'une seule couleur.
    /// On ne l'écrit jamais, sinon le widget devient un carré gris jusqu'au prochain rendu.
    static func isBlank(_ img: UIImage) -> Bool {
        guard let cg = img.cgImage else { return true }
        let n = 12
        var px = [UInt8](repeating: 0, count: n * n * 4)
        guard let ctx = CGContext(data: &px, width: n, height: n, bitsPerComponent: 8, bytesPerRow: n * 4,
                                  space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return true }
        ctx.interpolationQuality = .medium
        ctx.draw(cg, in: CGRect(x: 0, y: 0, width: n, height: n))
        var lo = 255, hi = 0, alpha = 0
        for i in stride(from: 0, to: px.count, by: 4) {
            let l = (Int(px[i]) * 3 + Int(px[i + 1]) * 6 + Int(px[i + 2])) / 10
            lo = min(lo, l); hi = max(hi, l); alpha += Int(px[i + 3])
        }
        return alpha / (n * n) < 40 || hi - lo < 12
    }

    func render(_ items: [Item], in host: UIView, dir: URL, completion: @escaping () -> Void) {
        waiting.append(completion)
        self.dir = dir
        // Déjà en cours : on remplace simplement la suite par la nouvelle demande
        queue = items
        if current != nil { return }
        if web == nil {
            let wv = WKWebView(frame: CGRect(x: 0, y: 0, width: 170, height: 170), configuration: WKWebViewConfiguration())
            wv.isOpaque = false
            wv.backgroundColor = .clear
            wv.scrollView.backgroundColor = .clear
            wv.scrollView.isScrollEnabled = false
            // Sans ça, iOS décale la page sous la barre d'état (zone de sécurité) : bande grise en haut du widget
            wv.scrollView.contentInsetAdjustmentBehavior = .never
            wv.scrollView.contentInset = .zero
            wv.insetsLayoutMarginsFromSafeArea = false
            wv.isUserInteractionEnabled = false
            wv.navigationDelegate = self
            host.insertSubview(wv, at: 0) // sous la page : invisible, mais bien dessinée
            web = wv
        }
        next()
    }

    private func next() {
        guard let wv = web, !queue.isEmpty else { finish(); return }
        // App en arrière-plan : la WKWebView ne peint plus, on reprendra à la prochaine ouverture
        if UIApplication.shared.applicationState == .background { queue.removeAll(); finish(); return }
        let it = queue.removeFirst()
        current = it
        tries = 0
        serial += 1
        let my = serial
        // Posée au milieu de l'écran (toujours sous la page) : en haut, la zone de sécurité de la barre d'état
        // décalait parfois le dessin vers le bas (bande grise en haut du widget « Ta semaine »)
        wv.frame = CGRect(x: 0, y: 200, width: it.w, height: it.h)
        wv.scrollView.contentInset = .zero
        wv.scrollView.contentOffset = .zero
        wv.loadHTMLString(it.html, baseURL: nil)
        // Garde-fou : on passe au suivant si la page ne répond pas
        DispatchQueue.main.asyncAfter(deadline: .now() + 6) { [weak self] in
            guard let self = self, self.serial == my, self.current != nil else { return }
            self.current = nil
            self.next()
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        shoot(serial, delay: 0.35)
    }

    /// Attend la police embarquée, puis photographie ; une page encore vide est reprise deux fois
    private func shoot(_ my: Int, delay: Double) {
        DispatchQueue.main.asyncAfter(deadline: .now() + delay) { [weak self] in
            guard let self = self, self.serial == my, let it = self.current, let wv = self.web else { return }
            wv.scrollView.contentOffset = .zero
            let conf = WKSnapshotConfiguration()
            conf.rect = CGRect(x: 0, y: 0, width: it.w, height: it.h)
            conf.snapshotWidth = NSNumber(value: Double(it.w))
            wv.takeSnapshot(with: conf) { img, _ in
                guard self.serial == my else { return }
                let blank = img.map { WidgetRenderer.isBlank($0) } ?? true
                if blank && self.tries < 2 && UIApplication.shared.applicationState != .background {
                    self.tries += 1
                    self.shoot(my, delay: 0.6)
                    return
                }
                if !blank, let img = img, let png = img.pngData(), let d = self.dir {
                    try? png.write(to: d.appendingPathComponent(it.kind + ".png"), options: .atomic)
                    WidgetCenter.shared.reloadAllTimelines()
                }
                self.current = nil
                self.next()
            }
        }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        current = nil
        next()
    }

    private func finish() {
        current = nil
        web?.removeFromSuperview()
        web = nil
        let w = waiting
        waiting = []
        w.forEach { $0() }
    }
}

// MARK: - Mémoire locale partagée entre l'app et l'arrière-plan

enum MonteeStore {
    private static let d = UserDefaults.standard
    static var script: String? {
        get { d.string(forKey: "montee.script") }
        set { d.set(newValue, forKey: "montee.script") }
    }
    static var state: String? {
        get { d.string(forKey: "montee.state") }
        set { d.set(newValue, forKey: "montee.state") }
    }
    /// 4.5.0 : moments utiles pour relire Ten'Up (« ms,ms,… » : ≈ 2 h 30 après un match prévu, matin de la sortie)
    static var moments: String? {
        get { d.string(forKey: "montee.moments") }
        set { d.set(newValue, forKey: "montee.moments") }
    }
    /// 4.205.0 : avant cette heure (ms), rien à relire app fermée (calculée par l'app et par le script de lecture : bgPlan)
    static var due: Double {
        get { d.double(forKey: "montee.due") }
        set { d.set(newValue, forKey: "montee.due") }
    }
    /// 4.205.0 : fin de la pause (ms) quand Ten'Up a refusé une lecture app fermée ; relue par l'app à l'ouverture
    static var stop: Double {
        get { d.double(forKey: "montee.stop") }
        set { d.set(newValue, forKey: "montee.stop") }
    }
    static var pending: String? {
        get { d.string(forKey: "montee.pending") }
        set { d.set(newValue, forKey: "montee.pending") }
    }
    static var action: String? {
        get { d.string(forKey: "montee.action") }
        set { d.set(newValue, forKey: "montee.action") }
    }
    static var expiredNotified: Bool {
        get { d.bool(forKey: "montee.expiredNotified") }
        set { d.set(newValue, forKey: "montee.expiredNotified") }
    }
}

// MARK: - Lecture de Ten'Up dans une WKWebView

/// 4.163.0 : étapes de la lecture Ten'Up (« ton palmarès est lu ») envoyées par le script, relayées à l'app pour la carte de lecture.
final class TenupStepRelay: NSObject, WKScriptMessageHandler {
    static let name = Notification.Name("monteeTenupStep")
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        let n = (message.body as? NSNumber)?.intValue ?? 0
        DispatchQueue.main.async { NotificationCenter.default.post(name: TenupStepRelay.name, object: nil, userInfo: ["n": n]) }
    }
}

final class TenupFetcher: NSObject, WKNavigationDelegate {
    static let home = URL(string: "https://tenup.fft.fr/")!
    static let refuseCookies = """
    (function () {
      if (window.__monteeCmp) return; window.__monteeCmp = 1;
      var re = /^(tout refuser|refuser tout|tout rejeter|refuser|continuer sans accepter|reject all|decline all|deny all)$/i, done = false;
      var css = document.createElement('style');
      css.textContent = '#didomi-host,#onetrust-consent-sdk,#tarteaucitronRoot,#axeptio_overlay,#usercentrics-root,.fc-consent-root,#cmpbox,#cmpbox2,#CybotCookiebotDialog,.qc-cmp2-container{display:none!important}';
      (document.head || document.documentElement).appendChild(css);
      function tryRefuse() {
        if (done) return true;
        var els = document.querySelectorAll('button,a,[role=button],input[type=button],input[type=submit],span');
        for (var i = 0; i < els.length; i++) {
          var t = (els[i].innerText || els[i].value || '').replace(/\\s+/g, ' ').trim();
          if (t && t.length < 40 && re.test(t)) { try { els[i].click(); done = true; return true; } catch (e) {} }
        }
        return false;
      }
      var n = 0, iv = setInterval(function () { if (tryRefuse() || ++n > 60) clearInterval(iv); }, 250);
      try { new MutationObserver(function (m, o) { if (tryRefuse()) o.disconnect(); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
    })();
    """
    let webView: WKWebView
    private var script: String
    private var running = false
    /// 4.205.0 : la page a perdu son moteur (iOS l'a arrêtée) : à recharger
    private(set) var broken = false
    private(set) var finished = false
    /// 4.18.1 : lancer le script dès que la page est arrivée (arrière-plan) ; started = il a démarré au moins une fois.
    var runOnCommit = false
    /// 4.163.0 : fenêtre de connexion : une vérification coupée par un changement de page ne bloque plus les suivantes.
    var resetOnCommit = false
    private(set) var started = false
    /// Appelé avec le texte renvoyé par le script ; renvoyer true pour arrêter.
    var onResult: ((String) -> Bool)?

    init(script: String, frame: CGRect = CGRect(x: 0, y: 0, width: 390, height: 844)) {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()   // cookies Ten'Up conservés entre deux lancements
        // Montée ne fait aucun suivi publicitaire : le bandeau de cookies du site est refusé automatiquement
        // (« Tout refuser »), seuls les cookies nécessaires à la connexion sont gardés.
        config.userContentController.addUserScript(WKUserScript(source: TenupFetcher.refuseCookies, injectionTime: .atDocumentEnd, forMainFrameOnly: false))
        config.userContentController.add(TenupStepRelay(), name: "monteeStep") // le relais ne retient pas la page (pas de cycle)
        webView = WKWebView(frame: frame, configuration: config)
        self.script = script
        super.init()
        webView.navigationDelegate = self
        webView.allowsBackForwardNavigationGestures = true
    }

    func load(_ url: URL = TenupFetcher.home) {
        // 3.47 : toujours redemandée au site (jamais une vieille page de maintenance gardée en cache)
        webView.load(URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 30))
    }

    /// 4.205.0 : la page est toujours là, sur Ten'Up : elle peut servir à la lecture suivante
    var reusable: Bool { !broken && !webView.isLoading && (webView.url?.host?.hasSuffix("tenup.fft.fr") ?? false) }

    /// 4.205.0 : une autre lecture dans la même page, sans la recharger
    func again(_ next: String) {
        script = next
        finished = false
        running = false
        runScript()
    }

    func stop() {
        finished = true
        webView.stopLoading()
        webView.navigationDelegate = nil
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        runScript()
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        if resetOnCommit { running = false }
        guard runOnCommit else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { [weak self] in self?.runScript() }
    }

    /// Exécute le script Montée dans la page, uniquement sur tenup.fft.fr.
    func runScript() {
        guard !running, !finished, let host = webView.url?.host, host.hasSuffix("tenup.fft.fr") else { return }
        running = true
        started = true
        webView.callAsyncJavaScript(script, arguments: [:], in: nil, in: .page) { [weak self] result in
            guard let self = self else { return }
            self.running = false
            if self.finished { return }
            var text = "MONTEE-ERR erreur inconnue"
            switch result {
            case .success(let value):
                if let s = value as? String { text = s }
            case .failure(let error):
                text = "MONTEE-ERR " + error.localizedDescription
                self.broken = true
            }
            if self.onResult?(text) == true { self.finished = true }
        }
    }
}

// Fenêtre de connexion : la vraie page Ten'Up. 4.163.0 (Yann, 15/12) : une petite vérification « session ouverte ? »
// toutes les 2 s et à chaque page ; dès que c'est bon, « C'est bon, tu es connecté », la fenêtre se ferme et Montée lit ta saison
// dans l'app (étapes visibles). Avant : toute la lecture se faisait ici, page Ten'Up affichée, texte figé, 15 à 60 s.
final class TenupConnectViewController: UIViewController {
    let fetcher: TenupFetcher
    var onDone: ((String?) -> Void)?
    private let dark: Bool
    private let status = UILabel()
    private let note = UILabel()
    private let dot = UIView()
    private let check = UIImageView()
    private let bar = UIProgressView(progressViewStyle: .default)
    private var timer: Timer?
    private var closed = false
    private var connected = false

    init(script: String, dark: Bool) {
        fetcher = TenupFetcher(script: script)
        self.dark = dark
        super.init(nibName: nil, bundle: nil)
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) non utilisé") }

    private func rgb(_ r: Int, _ g: Int, _ b: Int) -> UIColor { UIColor(red: CGFloat(r) / 255, green: CGFloat(g) / 255, blue: CGFloat(b) / 255, alpha: 1) }

    override func viewDidLoad() {
        super.viewDidLoad()
        // Couleurs du thème de l'app (Nuit ou Lin), pour ne pas changer de monde en passant par Ten'Up
        overrideUserInterfaceStyle = dark ? .dark : .light
        let bg = dark ? rgb(23, 24, 28) : rgb(246, 242, 236)
        let ink = dark ? rgb(242, 243, 245) : rgb(18, 18, 18)
        let muted = dark ? rgb(157, 161, 171) : rgb(98, 91, 85)
        let ok = dark ? rgb(111, 194, 143) : rgb(31, 92, 63)
        view.backgroundColor = bg

        let head = UIView()
        head.backgroundColor = bg
        let title = UILabel()
        title.text = "Connecte-toi à Ten'Up"
        title.font = .systemFont(ofSize: 17, weight: .bold)
        title.textColor = ink
        status.text = "J'attends ta connexion…"
        status.font = .systemFont(ofSize: 14, weight: .semibold)
        status.textColor = ink
        note.text = "Dès que tu es connecté, je reviens tout seul dans Montée. Ton mot de passe reste sur cette page."
        note.font = .systemFont(ofSize: 13.5)
        note.textColor = muted
        note.numberOfLines = 0
        dot.backgroundColor = dark ? rgb(212, 230, 74) : ok
        dot.layer.cornerRadius = 4.5
        check.image = UIImage(systemName: "checkmark.circle.fill")
        check.tintColor = ok
        check.isHidden = true
        bar.progressTintColor = ok
        bar.trackTintColor = ink.withAlphaComponent(0.1)
        bar.progress = 0
        bar.isHidden = true
        let close = UIButton(type: .system)
        close.setTitle("Annuler", for: .normal)
        close.titleLabel?.font = .systemFont(ofSize: 16, weight: .semibold)
        close.tintColor = dark ? muted : ok
        close.addTarget(self, action: #selector(cancelTapped), for: .touchUpInside)

        let web = fetcher.webView
        for v in [head, web] as [UIView] { v.translatesAutoresizingMaskIntoConstraints = false; view.addSubview(v) }
        for v in [title, close, dot, check, status, note, bar] as [UIView] { v.translatesAutoresizingMaskIntoConstraints = false; head.addSubview(v) }
        NSLayoutConstraint.activate([
            head.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            head.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            head.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            title.topAnchor.constraint(equalTo: head.topAnchor, constant: 14),
            title.leadingAnchor.constraint(equalTo: head.leadingAnchor, constant: 20),
            close.centerYAnchor.constraint(equalTo: title.centerYAnchor),
            close.trailingAnchor.constraint(equalTo: head.trailingAnchor, constant: -16),
            dot.widthAnchor.constraint(equalToConstant: 9), dot.heightAnchor.constraint(equalToConstant: 9),
            dot.leadingAnchor.constraint(equalTo: head.leadingAnchor, constant: 22),
            dot.centerYAnchor.constraint(equalTo: status.centerYAnchor),
            check.widthAnchor.constraint(equalToConstant: 20), check.heightAnchor.constraint(equalToConstant: 20),
            check.leadingAnchor.constraint(equalTo: head.leadingAnchor, constant: 18),
            check.centerYAnchor.constraint(equalTo: status.centerYAnchor),
            status.topAnchor.constraint(equalTo: title.bottomAnchor, constant: 8),
            status.leadingAnchor.constraint(equalTo: head.leadingAnchor, constant: 44),
            status.trailingAnchor.constraint(equalTo: head.trailingAnchor, constant: -20),
            note.topAnchor.constraint(equalTo: status.bottomAnchor, constant: 6),
            note.leadingAnchor.constraint(equalTo: head.leadingAnchor, constant: 20),
            note.trailingAnchor.constraint(equalTo: head.trailingAnchor, constant: -20),
            bar.topAnchor.constraint(equalTo: note.bottomAnchor, constant: 10),
            bar.leadingAnchor.constraint(equalTo: head.leadingAnchor, constant: 20),
            bar.trailingAnchor.constraint(equalTo: head.trailingAnchor, constant: -20),
            bar.bottomAnchor.constraint(equalTo: head.bottomAnchor, constant: -12),
            web.topAnchor.constraint(equalTo: head.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            web.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])

        fetcher.resetOnCommit = true
        fetcher.onResult = { [weak self] text in
            guard let self = self else { return true }
            if text.hasPrefix("MONTEE-OK") { self.didConnect(); return true }
            return false
        }
        fetcher.load()
        // La connexion peut se terminer sans rechargement de page : on revérifie toutes les 2 s (requête légère).
        timer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in self?.fetcher.runScript() }
    }

    /// Session ouverte : on le dit, puis on revient dans Montée (la lecture se fait dans l'app).
    private func didConnect() {
        if connected || closed { return }
        connected = true
        timer?.invalidate()
        timer = nil
        dot.isHidden = true
        check.isHidden = false
        status.text = "C'est bon, tu es connecté"
        note.text = "Je reviens dans Montée…"
        bar.isHidden = false
        fetcher.webView.isUserInteractionEnabled = false
        UIView.animate(withDuration: 0.25) { self.fetcher.webView.alpha = 0.5 }
        bar.setProgress(1, animated: true)
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) { [weak self] in self?.finish("MONTEE-OK") }
    }

    @objc private func cancelTapped() { finish(nil) }

    private func finish(_ text: String?) {
        if closed { return }
        closed = true
        timer?.invalidate()
        timer = nil
        fetcher.stop()
        let callback = onDone
        dismiss(animated: true) { callback?(text) }
    }
}

// Lecture silencieuse (WKWebView invisible), avec délai maximum.
enum TenupSilentRefresh {
    private static var current: TenupFetcher?
    private static var stopCurrent: (() -> Void)?
    /// 4.205.0 (Yann, 22/12 : peser moins sur Ten'Up) : app ouverte, la page cachée sert à toutes les lectures d'une même synchro
    /// (avant : la page d'accueil de Ten'Up rechargée à chaque lecture). Jetée 45 s après la dernière, ou à la moindre erreur.
    private static var warm: TenupFetcher?
    private static var warmEnd: DispatchWorkItem?
    private static func dropNow() {
        warmEnd?.cancel()
        warmEnd = nil
        if let w = warm { w.stop(); w.webView.removeFromSuperview() }
        warm = nil
    }
    /// La session ou le cache Ten'Up vont changer (connexion, page ouverte, réparation, déconnexion) : on repart d'une page neuve
    static func drop() { DispatchQueue.main.async { dropNow() } }
    /// 4.42.7 : iOS a coupé la vérification : la page cachée s'arrête aussi (avant, elle continuait et gênait le passage suivant)
    static func cancel() { DispatchQueue.main.async { stopCurrent?() } }

    /// early (4.18.1, arrière-plan) : le script part dès que la page Ten'Up arrive, sans attendre ses images,
    /// publicités et scripts (le site complet ne finissait jamais de charger dans le temps laissé par iOS).
    static func run(script: String, timeout: TimeInterval = 25, early: Bool = false, completion: @escaping (String) -> Void) {
        DispatchQueue.main.async {
            current?.stop()
            var reused = false
            let fetcher: TenupFetcher
            if !early, let w = warm, w.reusable {
                warmEnd?.cancel()
                warmEnd = nil
                warm = nil
                fetcher = w
                reused = true
            } else {
                dropNow()
                fetcher = TenupFetcher(script: script)
            }
            fetcher.runOnCommit = early
            current = fetcher
            var done = false
            let finish: (String) -> Void = { text in
                if done { return }
                done = true
                fetcher.onResult = nil
                if current === fetcher { current = nil; stopCurrent = nil }
                if !early && text.hasPrefix("MONTEE1") {
                    dropNow()
                    warm = fetcher
                    let end = DispatchWorkItem { dropNow() }
                    warmEnd = end
                    DispatchQueue.main.asyncAfter(deadline: .now() + 45, execute: end)
                } else {
                    fetcher.stop()
                    fetcher.webView.removeFromSuperview()
                }
                completion(text)
            }
            stopCurrent = { finish("MONTEE-ERR annulée") }
            var retried = false
            fetcher.onResult = { text in
                // Lancé tôt, le script peut être coupé par une redirection de la page : on le relance une fois sur la page suivante
                if early && !retried && text.hasPrefix("MONTEE-ERR") && !text.contains("connecte-toi") && !text.contains("maintenance") && !MonteeBackground.stopped(text) && !MonteeBackground.nothing(text) {
                    retried = true
                    return false
                }
                finish(text); return true
            }
            if reused {
                fetcher.again(script)
                DispatchQueue.main.asyncAfter(deadline: .now() + timeout) { finish("MONTEE-ERR délai dépassé [lecture]") }
                return
            }
            // Une WKWebView attachée à une fenêtre exécute son JavaScript de façon plus fiable.
            if let window = UIApplication.shared.connectedScenes
                .compactMap({ ($0 as? UIWindowScene)?.windows.first }).first {
                fetcher.webView.isHidden = true
                window.addSubview(fetcher.webView)
            }
            fetcher.load()
            DispatchQueue.main.asyncAfter(deadline: .now() + timeout) { finish("MONTEE-ERR délai dépassé " + (fetcher.started ? "[lecture]" : "[page]")) }
        }
    }
}

// MARK: - 4.24.1 : lecture directe de Ten'Up (arrière-plan)
// Le même script que la page Ten'Up cachée, exécuté dans un moteur JavaScript léger : les appels réseau passent
// par URLSession avec les cookies de la session Ten'Up de l'utilisateur (ceux de la WKWebView, jamais envoyés ailleurs).
// Quelques secondes au lieu de 30 : la page Ten'Up complète ne finissait jamais de charger dans le temps laissé par iOS.
final class NativeTenup {
    private static var current: NativeTenup?
    static let host = "tenup.fft.fr"
    static let agent = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
    static let poly = """
    var window = this, self = this, globalThis = this;
    var console = { log: function () {}, warn: function () {}, error: function () {}, info: function () {} };
    var __cbs = {}, __n = 0, __tm = {}, __tn = 0;
    function fetch(url, o) {
      o = o || {};
      return new Promise(function (res, rej) {
        var id = ++__n;
        __cbs[id] = function (st, tx) {
          if (st < 0) return rej(new TypeError("Failed to fetch"));
          res({ ok: st >= 200 && st < 300, status: st,
            json: function () { return Promise.resolve().then(function () { return JSON.parse(tx); }); },
            text: function () { return Promise.resolve(tx); },
            blob: function () { return Promise.reject(new Error("blob")); } });
        };
        __nfetch(String(url), String(o.method || "GET"), JSON.stringify(o.headers || {}), o.body == null ? "" : String(o.body), id);
      });
    }
    function __nres(id, st, tx) { var f = __cbs[id]; delete __cbs[id]; if (f) f(st, tx); }
    function setTimeout(f, ms) { var id = ++__tn; __tm[id] = f; __ntimer(id, +ms || 0); return id; }
    function clearTimeout(id) { delete __tm[id]; }
    function __tfire(id) { var f = __tm[id]; delete __tm[id]; if (typeof f === "function") f(); }
    var location = { origin: "https://tenup.fft.fr", hostname: "tenup.fft.fr", host: "tenup.fft.fr", protocol: "https:", href: "https://tenup.fft.fr/", pathname: "/", search: "", hash: "" };
    var __el = function () { return { style: {}, innerHTML: "", innerText: "", textContent: "", children: [], appendChild: function () {}, remove: function () {}, setAttribute: function () {}, addEventListener: function () {}, querySelectorAll: function () { return []; }, querySelector: function () { return null; } }; };
    var document = { title: "", body: __el(), documentElement: __el(), head: __el(), querySelectorAll: function () { return []; }, querySelector: function () { return null; }, getElementById: function () { return null; }, createElement: function () { return __el(); }, execCommand: function () { return false; }, addEventListener: function () {} };
    var performance = { getEntriesByType: function () { return []; }, now: function () { return Date.now(); } };
    var navigator = { userAgent: "", language: "fr-FR" };
    var localStorage = { getItem: function (k) { return __lsget(String(k)); }, setItem: function (k, v) { __lsset(String(k), String(v)); }, removeItem: function (k) { __lsset(String(k), ""); } };
    """

    let ctx: JSContext
    let session: URLSession
    var cookies: [HTTPCookie] = []
    var ended = false
    var completion: ((String) -> Void)?

    init?() {
        guard let c = JSContext() else { return nil }
        ctx = c
        let cfg = URLSessionConfiguration.ephemeral
        cfg.httpShouldSetCookies = false
        cfg.httpCookieAcceptPolicy = .never
        cfg.timeoutIntervalForRequest = 12
        cfg.requestCachePolicy = .reloadIgnoringLocalCacheData
        session = URLSession(configuration: cfg)
    }

    static func matches(_ c: HTTPCookie) -> Bool {
        let d = c.domain.trimmingCharacters(in: CharacterSet(charactersIn: "."))
        return host == d || host.hasSuffix("." + d)
    }

    static func run(script: String, timeout: TimeInterval, completion: @escaping (String) -> Void) {
        DispatchQueue.main.async {
            current?.end("MONTEE-ERR remplacée")
            guard let n = NativeTenup() else { completion("MONTEE-ERR moteur"); return }
            current = n
            n.completion = completion
            WKWebsiteDataStore.default().httpCookieStore.getAllCookies { all in
                // 4.105.1 : iOS a pu couper la vérification (ou le délai passer) pendant qu'on attendait les cookies :
                // la lecture est déjà finie, sa session réseau fermée. Ne rien lancer (avant : plantage de l'app).
                if n.ended { return }
                n.cookies = all.filter { matches($0) }
                if n.cookies.isEmpty { n.end("MONTEE-ERR pas de session"); return }
                n.start(script: script)
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + timeout) { n.end("MONTEE-ERR délai dépassé [direct]") }
        }
    }

    /// 4.42.7 : iOS a coupé la vérification : la lecture en cours s'arrête aussi
    static func cancel() { DispatchQueue.main.async { current?.end("MONTEE-ERR annulée") } }

    func end(_ text: String) {
        if ended { return }
        ended = true
        session.invalidateAndCancel()
        let c = completion
        completion = nil
        if NativeTenup.current === self { NativeTenup.current = nil }
        c?(text)
    }

    private func start(script: String) {
        if ended { return }
        ctx.exceptionHandler = { _, _ in }
        let nfetch: @convention(block) (String, String, String, String, Int) -> Void = { [weak self] url, method, headers, body, id in
            self?.request(url: url, method: method, headers: headers, body: body, id: id)
        }
        let ntimer: @convention(block) (Int, Double) -> Void = { [weak self] id, ms in
            DispatchQueue.main.asyncAfter(deadline: .now() + max(0, ms) / 1000) {
                guard let self = self, !self.ended else { return }
                self.ctx.objectForKeyedSubscript("__tfire")?.call(withArguments: [id])
            }
        }
        let ndone: @convention(block) (String) -> Void = { [weak self] text in
            DispatchQueue.main.async { self?.end(text) }
        }
        let lsget: @convention(block) (String) -> Any = { k in
            if let v = UserDefaults.standard.string(forKey: "montee.ls." + k) { return v }
            return NSNull()
        }
        let lsset: @convention(block) (String, String) -> Void = { k, v in
            UserDefaults.standard.set(v.isEmpty ? nil : v, forKey: "montee.ls." + k)
        }
        ctx.setObject(nfetch, forKeyedSubscript: "__nfetch" as NSString)
        ctx.setObject(ntimer, forKeyedSubscript: "__ntimer" as NSString)
        ctx.setObject(ndone, forKeyedSubscript: "__ndone" as NSString)
        ctx.setObject(lsget, forKeyedSubscript: "__lsget" as NSString)
        ctx.setObject(lsset, forKeyedSubscript: "__lsset" as NSString)
        ctx.evaluateScript(NativeTenup.poly)
        ctx.evaluateScript("(async function () {\n" + script + "\n})().then(function (r) { __ndone(String(r)); }, function (e) { __ndone(\"MONTEE-ERR \" + String(e && e.message || e)); });")
    }

    private func request(url: String, method: String, headers: String, body: String, id: Int) {
        // 4.105.1 : lecture finie = session réseau fermée (invalidateAndCancel) : y créer une requête fait planter l'app
        // (exception Objective-C de CFNetwork, impossible à rattraper en Swift). On n'y touche plus.
        if ended { return }
        guard let u = URL(string: url), let h = u.host, h == NativeTenup.host || h.hasSuffix("." + NativeTenup.host) else {
            reply(id, -1, ""); return
        }
        var r = URLRequest(url: u)
        r.httpMethod = method
        if let d = headers.data(using: .utf8), let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any] {
            for (k, v) in o { r.setValue("\(v)", forHTTPHeaderField: k) }
        }
        if !body.isEmpty { r.httpBody = body.data(using: .utf8) }
        r.setValue(NativeTenup.agent, forHTTPHeaderField: "User-Agent")
        r.setValue("https://tenup.fft.fr/", forHTTPHeaderField: "Referer")
        r.setValue("fr-FR,fr;q=0.9", forHTTPHeaderField: "Accept-Language")
        if let c = HTTPCookie.requestHeaderFields(with: cookies)["Cookie"] { r.setValue(c, forHTTPHeaderField: "Cookie") }
        session.dataTask(with: r) { [weak self] data, resp, _ in
            let http = resp as? HTTPURLResponse
            let text = data.flatMap { String(data: $0, encoding: .utf8) } ?? ""
            DispatchQueue.main.async {
                guard let self = self, !self.ended else { return }
                // Session Ten'Up rafraîchie par le site : on la garde, ici et dans la WKWebView
                if let http = http, let f = http.allHeaderFields as? [String: String] {
                    let fresh = HTTPCookie.cookies(withResponseHeaderFields: f, for: u)
                    for c in fresh {
                        self.cookies.removeAll { $0.name == c.name && $0.domain == c.domain && $0.path == c.path }
                        self.cookies.append(c)
                        WKWebsiteDataStore.default().httpCookieStore.setCookie(c)
                    }
                }
                self.reply(id, http?.statusCode ?? -1, text)
            }
        }.resume()
    }

    private func reply(_ id: Int, _ status: Int, _ text: String) {
        DispatchQueue.main.async {
            guard !self.ended else { return }
            self.ctx.objectForKeyedSubscript("__nres")?.call(withArguments: [id, status, text])
        }
    }
}

// MARK: - Plugin Capacitor appelé depuis l'app web

/// 3.94 : aperçu Quick Look d'un fichier calendrier (.ics), gardé en mémoire le temps de l'aperçu
final class IcsPreview: NSObject, UIDocumentInteractionControllerDelegate {
    static var current: IcsPreview?
    let doc: UIDocumentInteractionController
    weak var vc: UIViewController?
    init(url: URL, vc: UIViewController) {
        doc = UIDocumentInteractionController(url: url)
        self.vc = vc
        super.init()
        doc.delegate = self
    }
    func documentInteractionControllerViewControllerForPreview(_ controller: UIDocumentInteractionController) -> UIViewController {
        return vc ?? UIViewController()
    }
    func documentInteractionControllerDidEndPreview(_ controller: UIDocumentInteractionController) {
        IcsPreview.current = nil
    }
}

/// 4.0 : ajout groupé au calendrier. Le joueur choisit le calendrier (sélecteur iOS), puis toutes les dates y sont ajoutées.
final class CalAdder: NSObject, EKCalendarChooserDelegate {
    static var current: CalAdder?
    let store = EKEventStore()
    let events: [[String: Any]]
    let call: CAPPluginCall
    var nav: UINavigationController?
    init(events: [[String: Any]], call: CAPPluginCall) { self.events = events; self.call = call; super.init() }

    func start(from vc: UIViewController) {
        let go: (Bool) -> Void = { ok in
            DispatchQueue.main.async {
                guard ok else { CalAdder.current = nil; self.call.reject("denied"); return }
                let ch = EKCalendarChooser(selectionStyle: .single, displayStyle: .writableCalendarsOnly, entityType: .event, eventStore: self.store)
                ch.delegate = self
                ch.title = "Dans quel calendrier ?"
                ch.showsDoneButton = true
                ch.showsCancelButton = true
                if let def = self.store.defaultCalendarForNewEvents { ch.selectedCalendars = [def] }
                let nav = UINavigationController(rootViewController: ch)
                self.nav = nav
                vc.present(nav, animated: true)
            }
        }
        if #available(iOS 17.0, *) {
            store.requestFullAccessToEvents { ok, _ in go(ok) }
        } else {
            store.requestAccess(to: .event) { ok, _ in go(ok) }
        }
    }

    func calendarChooserDidCancel(_ calendarChooser: EKCalendarChooser) {
        nav?.dismiss(animated: true)
        CalAdder.current = nil
        call.resolve(["cancelled": true])
    }

    func calendarChooserDidFinish(_ calendarChooser: EKCalendarChooser) {
        guard let cal = calendarChooser.selectedCalendars.first ?? store.defaultCalendarForNewEvents else { return }
        nav?.dismiss(animated: true)
        // 4.185 : remplacer plutôt qu'ajouter (séances du tournoi cible déjà mises par Montée), seulement une fois le calendrier choisi
        var removed = 0
        if let clr = call.getObject("clear") { removed = CalAdder.removeMatching(store: store, clear: clr) }
        var added = 0
        for e in events {
            let ev = EKEvent(eventStore: store)
            ev.calendar = cal
            ev.title = e["title"] as? String ?? "Tennis"
            if let loc = e["loc"] as? String, !loc.isEmpty { ev.location = loc }
            if let notes = e["notes"] as? String, !notes.isEmpty { ev.notes = notes }
            let st = Date(timeIntervalSince1970: ((e["start"] as? NSNumber)?.doubleValue ?? 0) / 1000)
            let en = Date(timeIntervalSince1970: ((e["end"] as? NSNumber)?.doubleValue ?? 0) / 1000)
            ev.isAllDay = (e["allDay"] as? Bool) ?? false
            ev.startDate = st
            ev.endDate = en > st ? en : st.addingTimeInterval(7200)
            if let m = (e["alarmMin"] as? NSNumber)?.doubleValue, m > 0 { ev.addAlarm(EKAlarm(relativeOffset: -m * 60)) }
            do { try store.save(ev, span: .thisEvent, commit: false); added += 1 } catch {}
        }
        do { try store.commit() } catch { added = 0 }
        CalAdder.current = nil
        call.resolve(["added": added, "removed": removed, "calendar": cal.title])
    }

    /// 4.185 : retire les événements de [from, to] (ms) dont les notes correspondent à « match » (expression régulière), dans tous les calendriers.
    /// Seuls les événements mis par Montée portent ces notes : les autres rendez-vous ne bougent pas.
    static func removeMatching(store: EKEventStore, clear: [String: Any]) -> Int {
        let from = Date(timeIntervalSince1970: ((clear["from"] as? NSNumber)?.doubleValue ?? 0) / 1000)
        let to = Date(timeIntervalSince1970: ((clear["to"] as? NSNumber)?.doubleValue ?? 0) / 1000)
        guard let pat = clear["match"] as? String, !pat.isEmpty, to > from,
              let re = try? NSRegularExpression(pattern: pat) else { return 0 }
        var n = 0
        for ev in store.events(matching: store.predicateForEvents(withStart: from, end: to, calendars: nil)) {
            let notes = ev.notes ?? ""
            if notes.isEmpty || ev.startDate < from || ev.startDate > to { continue }
            if re.firstMatch(in: notes, range: NSRange(notes.startIndex..., in: notes)) == nil { continue }
            do { try store.remove(ev, span: .thisEvent, commit: false); n += 1 } catch {}
        }
        if n > 0 { do { try store.commit() } catch { n = 0 } }
        return n
    }
}

@objc(TenupPlugin)
// 4.6.0 : une page Ten'Up ouverte dans Montée (inscription, paiement, indispos), avec la session du joueur.
// Montée ne lit ni ne remplit rien sur cette page. Les liens qui sortent du web (téléphone, mail, appli bancaire) s'ouvrent à part.
final class TenupPageViewController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    private let url: URL
    private let titleText: String
    private var web: WKWebView!
    var onClose: ((Bool) -> Void)?
    /// 4.183.0 (Yann, 19/12) : petite vérification « page Félicitations ? » (insDoneCheck), toutes les 2 s et à chaque page.
    private let doneScript: String?
    private var timer: Timer?
    private var done = false
    private let sub = UILabel()

    init(url: URL, title: String, doneScript: String? = nil) {
        self.url = url
        self.titleText = title
        self.doneScript = doneScript
        super.init(nibName: nil, bundle: nil)
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) non utilisé") }

    override func viewDidLoad() {
        super.viewDidLoad()
        let linen = UIColor(red: 0.965, green: 0.949, blue: 0.925, alpha: 1)
        overrideUserInterfaceStyle = .light
        view.backgroundColor = linen
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()   // la même session Ten'Up que la connexion
        config.userContentController.addUserScript(WKUserScript(source: TenupFetcher.refuseCookies, injectionTime: .atDocumentEnd, forMainFrameOnly: false))
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = true

        let bar = UIView()
        bar.backgroundColor = linen
        let title = UILabel()
        title.text = titleText
        title.font = .systemFont(ofSize: 17, weight: .semibold)
        title.textColor = UIColor(red: 0.07, green: 0.07, blue: 0.07, alpha: 1)
        sub.text = "Sur Ten'Up, avec ta connexion. Montée ne voit pas ton paiement."
        sub.font = .systemFont(ofSize: 13)
        sub.textColor = UIColor(red: 0.38, green: 0.36, blue: 0.33, alpha: 1)
        sub.numberOfLines = 2
        let close = UIButton(type: .system)
        close.setTitle("Fermer", for: .normal)
        close.titleLabel?.font = .systemFont(ofSize: 17)
        close.tintColor = UIColor(red: 0.12, green: 0.36, blue: 0.25, alpha: 1)
        close.addTarget(self, action: #selector(closeTapped), for: .touchUpInside)
        for v in [bar, web!] as [UIView] { v.translatesAutoresizingMaskIntoConstraints = false; view.addSubview(v) }
        for v in [title, sub, close] as [UIView] { v.translatesAutoresizingMaskIntoConstraints = false; bar.addSubview(v) }
        NSLayoutConstraint.activate([
            bar.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            bar.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            bar.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            title.topAnchor.constraint(equalTo: bar.topAnchor, constant: 14),
            title.leadingAnchor.constraint(equalTo: bar.leadingAnchor, constant: 20),
            title.trailingAnchor.constraint(lessThanOrEqualTo: close.leadingAnchor, constant: -8),
            close.centerYAnchor.constraint(equalTo: title.centerYAnchor),
            close.trailingAnchor.constraint(equalTo: bar.trailingAnchor, constant: -16),
            sub.topAnchor.constraint(equalTo: title.bottomAnchor, constant: 4),
            sub.leadingAnchor.constraint(equalTo: bar.leadingAnchor, constant: 20),
            sub.trailingAnchor.constraint(equalTo: bar.trailingAnchor, constant: -20),
            sub.bottomAnchor.constraint(equalTo: bar.bottomAnchor, constant: -12),
            web.topAnchor.constraint(equalTo: bar.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            web.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])
        web.load(URLRequest(url: url))
        if doneScript != nil {
            // La page « Félicitations » peut arriver sans rechargement complet : on revérifie toutes les 2 s.
            timer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in self?.checkDone() }
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { checkDone() }

    private func checkDone() {
        guard let js = doneScript, !done, web != nil else { return }
        web.evaluateJavaScript(js) { [weak self] res, _ in
            if let t = res as? String, t.hasPrefix("MONTEE-INS") { self?.didRegister() }
        }
    }

    /// Inscription validée sur Ten'Up : on le dit, puis on revient dans Montée (qui relit tes inscriptions).
    private func didRegister() {
        if done { return }
        done = true
        timer?.invalidate()
        timer = nil
        sub.text = "C'est bon, tu es inscrit. Je reviens dans Montée…"
        sub.font = .systemFont(ofSize: 13, weight: .semibold)
        sub.textColor = UIColor(red: 0.12, green: 0.36, blue: 0.25, alpha: 1)
        web.isUserInteractionEnabled = false
        UIView.animate(withDuration: 0.25) { self.web.alpha = 0.5 }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { [weak self] in self?.closeTapped() }
    }

    // tel:, mailto:, appli de la banque (3-D Secure)… : hors de la page
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let u = navigationAction.request.url, let sc = u.scheme?.lowercased(), sc != "https", sc != "http", sc != "about", sc != "blob", sc != "data" {
            UIApplication.shared.open(u)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }
    // Lien « nouvelle fenêtre » (paiement…) : dans la même page
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if navigationAction.targetFrame == nil, let u = navigationAction.request.url { webView.load(URLRequest(url: u)) }
        return nil
    }

    @objc private func closeTapped() {
        timer?.invalidate()
        timer = nil
        let cb = onClose
        onClose = nil
        let d = done
        dismiss(animated: true) { cb?(d) }
    }
    override func viewDidDisappear(_ animated: Bool) {
        super.viewDidDisappear(animated)
        timer?.invalidate()
        timer = nil
        if let cb = onClose { onClose = nil; cb(done) }   // fermée d'un glissé vers le bas
    }
}

public class TenupPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TenupPlugin"
    public let jsName = "Tenup"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "connect", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openPage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "refresh", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "query", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setState", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takePending", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "logout", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "resetWeb", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takeAction", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "qzTake", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "watchGo", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setWidgets", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "liveSet", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "liveEnd", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "daySet", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "dayEnd", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "widgetInfo", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setWidgetImages", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "renderWidgets", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveFile", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "addEvents", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "removeEvents", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "shareText", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "shareImage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "shareVideo", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveImage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "copyImage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "storyOk", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "storyImage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setBars", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "haptic", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pickWhen", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readText", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "askReview", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "iaInfo", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "iaRead", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "iaAsk", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "notifSettings", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "healthStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "healthSleep", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "healthRequest", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "healthSettings", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "healthRead", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "healthSync", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "healthHR", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "healthProfile", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "storeProducts", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "storeBuy", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "storeOwned", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "storeManage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "watchSync", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "watchTake", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "watchLive", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "watchStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "watchWarm", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "watchSeance", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "bgStatus", returnType: CAPPluginReturnPromise)
    ]

    override public func load() {
        NotificationCenter.default.addObserver(self, selector: #selector(watchMatchArrived), name: WatchLink.matchArrived, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(watchLiveArrived), name: WatchLink.liveArrived, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(widgetActionArrived), name: .monteeWidgetAction, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(tenupStepArrived(_:)), name: TenupStepRelay.name, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(screenshotTaken), name: UIApplication.userDidTakeScreenshotNotification, object: nil)
    }
    /// 4.194.0 : iOS prévient juste après une capture (sans l'image) ; la page décide si elle propose un partage.
    @objc func screenshotTaken() { notifyListeners("screenshot", data: [:]) }
    @objc func tenupStepArrived(_ n: Notification) { notifyListeners("tenupStep", data: ["n": (n.userInfo?["n"] as? Int) ?? 0]) }
    @objc func widgetActionArrived() { notifyListeners("widgetAction", data: [:]) }
    @objc func watchMatchArrived() { notifyListeners("watchMatch", data: [:]) }
    @objc func watchLiveArrived() { notifyListeners("watchLive", data: [:]) }

    // ---------- Montée+ : achats intégrés (StoreKit 2, vérifiés par Apple, sans serveur) ----------
    @objc func storeProducts(_ call: CAPPluginCall) {
        let ids = call.getArray("ids", String.self) ?? []
        Task {
            var out = [[String: Any]]()
            if let ps = try? await Product.products(for: ids) {
                for p in ps {
                    var o: [String: Any] = ["id": p.id, "price": p.displayPrice]
                    // 4.79.0 : « 1 mois offert » seulement si l'App Store propose vraiment un essai gratuit à ce joueur
                    if let sub = p.subscription {
                        let free = sub.introductoryOffer?.paymentMode == .freeTrial
                        let ok = await sub.isEligibleForIntroOffer
                        o["trial"] = free && ok
                    }
                    out.append(o)
                }
            }
            call.resolve(["products": out])
        }
    }
    @objc func storeBuy(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else { call.reject("produit manquant"); return }
        Task {
            do {
                guard let p = try await Product.products(for: [id]).first else { call.resolve(["state": "error"]); return }
                let r = try await p.purchase()
                switch r {
                case .success(let v):
                    if case .verified(let t) = v {
                        await t.finish()
                        let ids = await MonteeStoreKit.owned()
                        call.resolve(["state": "ok", "ids": ids])
                    } else {
                        call.resolve(["state": "error"])
                    }
                case .userCancelled:
                    call.resolve(["state": "cancel"])
                case .pending:
                    call.resolve(["state": "pending"])
                @unknown default:
                    call.resolve(["state": "error"])
                }
            } catch {
                call.resolve(["state": "error", "message": error.localizedDescription])
            }
        }
    }
    /// Achats et abonnements actifs ; restore = true relance la synchro avec l'App Store (« Restaurer mes achats »).
    @objc func storeOwned(_ call: CAPPluginCall) {
        let restore = call.getBool("restore") ?? false
        Task {
            if restore { try? await AppStore.sync() }
            let ids = await MonteeStoreKit.owned()
            // 3.57 : l'essai en cours (offre d'introduction), pour le rappel J-3 et « Ton mois Montée+ »
            let tr = await MonteeStoreKit.trial()
            call.resolve(["ids": ids, "trial": tr ?? NSNull()])
        }
    }
    /// Gérer / résilier l'abonnement (feuille Apple)
    @objc func storeManage(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let scene = UIApplication.shared.connectedScenes.first(where: { $0.activationState == .foregroundActive }) as? UIWindowScene {
                Task { try? await AppStore.showManageSubscriptions(in: scene); call.resolve() }
            } else if let url = URL(string: "https://apps.apple.com/account/subscriptions") {
                UIApplication.shared.open(url); call.resolve()
            } else { call.resolve() }
        }
    }

    // ---------- Apple Watch ----------
    /// Données affichées par la montre (classement, adversaires, Montée+), en JSON
    @objc func watchSync(_ call: CAPPluginCall) {
        WatchLink.shared.push(call.getString("json") ?? "{}")
        call.resolve()
    }
    /// Matchs comptés à la montre, pas encore repris par l'app (une seule fois)
    @objc func watchTake(_ call: CAPPluginCall) {
        call.resolve(["items": WatchLink.shared.take()])
    }
    /// 4.83 : le match en cours sur la montre, tel qu'elle l'a envoyé au dernier point (rien si aucun match en cours)
    @objc func watchLive(_ call: CAPPluginCall) {
        call.resolve(["json": WatchLink.shared.liveJson ?? "end"])
    }
    // 4.180.1 : on attend que la liaison avec la montre soit prête (au lancement de l'app, isPaired et isWatchAppInstalled
    // valent false tant qu'elle ne l'est pas : la séance du jour partait alors sur l'iPhone, ou la montre ne s'ouvrait pas)
    @objc func watchStatus(_ call: CAPPluginCall) {
        WatchLink.shared.ready {
            let s = WCSession.isSupported() ? WCSession.default : nil
            call.resolve(["supported": s != nil, "paired": s?.isPaired ?? false, "installed": s?.isWatchAppInstalled ?? false])
        }
    }

    /// 3.55 : échauffement guidé. Ouvre Montée sur la montre (séance tennis) puis lui dit quel adversaire.
    @objc func watchWarm(_ call: CAPPluginCall) {
        let oid = call.getString("oid") ?? ""
        WatchLink.shared.ready {
            guard WCSession.isSupported(), WCSession.default.isPaired, WCSession.default.isWatchAppInstalled else {
                call.resolve(["ok": false]); return
            }
            let cfg = HKWorkoutConfiguration()
            cfg.activityType = .tennis
            cfg.locationType = .outdoor
            MonteeHealth.store.startWatchApp(with: cfg) { ok, _ in
                WatchLink.shared.warm(oid)
                call.resolve(["ok": ok])
            }
        }
    }

    /// 4.167.0 (Siri, Centre de contrôle, bouton Action) : ouvre Montée sur la montre, prête à compter (k = match) ou en
    /// entraînement libre (k = train). La montre lit la marque dans WatchAppDelegate.handle : séance « lieu inconnu »,
    /// longueur de tour 1 m = entraînement, 2 m = match (l'échauffement reste « dehors », la séance du jour « en salle »).
    @objc func watchGo(_ call: CAPPluginCall) {
        let k = call.getString("k") ?? "match"
        WatchLink.shared.ready {
            guard WCSession.isSupported(), WCSession.default.isPaired, WCSession.default.isWatchAppInstalled else {
                call.resolve(["ok": false]); return
            }
            let cfg = HKWorkoutConfiguration()
            cfg.activityType = .tennis
            cfg.locationType = .unknown
            cfg.lapLength = HKQuantity(unit: .meter(), doubleValue: k == "train" ? 1 : 2)
            MonteeHealth.store.startWatchApp(with: cfg) { ok, _ in call.resolve(["ok": ok]) }
        }
    }

    /// 3.59 : séance du jour guidée. Ouvre Montée sur la montre (séance tennis « en salle » : c'est le signal
    /// d'une séance, pas d'un échauffement) puis lui envoie les étapes.
    @objc func watchSeance(_ call: CAPPluginCall) {
        let json = call.getString("json") ?? "{}"
        WatchLink.shared.ready {
            guard WCSession.isSupported(), WCSession.default.isPaired, WCSession.default.isWatchAppInstalled else {
                call.resolve(["ok": false]); return
            }
            let cfg = HKWorkoutConfiguration()
            cfg.activityType = .tennis
            cfg.locationType = .indoor
            MonteeHealth.store.startWatchApp(with: cfg) { ok, _ in
                WatchLink.shared.seance(json)
                call.resolve(["ok": ok])
            }
        }
    }

    /// 3.59 : iOS laisse-t-il Montée vérifier en arrière-plan ? Et quand l'a-t-il fait pour la dernière fois ?
    @objc func bgStatus(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let st = UIApplication.shared.backgroundRefreshStatus
            let r = st == .available ? "available" : st == .denied ? "denied" : "restricted"
            UNUserNotificationCenter.current().getNotificationSettings { n in
                let a = n.authorizationStatus == .denied ? "denied" : n.authorizationStatus == .notDetermined ? "unknown" : "granted"
                let last = UserDefaults.standard.double(forKey: "montee.bgLast")
                var out: [String: Any] = ["refresh": r, "notif": a]
                // 4.18.1 : autorisées mais invisibles ? (écran verrouillé décoché, bannières coupées, résumé programmé)
                if n.authorizationStatus == .authorized || n.authorizationStatus == .provisional {
                    out["lock"] = n.lockScreenSetting == .disabled ? "off" : "on"
                    out["banner"] = n.alertSetting == .disabled ? "off" : "on"
                    out["quiet"] = n.authorizationStatus == .provisional ? "on" : "off"
                    if #available(iOS 15.0, *) { out["digest"] = n.scheduledDeliverySetting == .enabled ? "on" : "off" }
                }
                if last > 0 { out["last"] = last }
                let next = UserDefaults.standard.double(forKey: "montee.bgNext")
                if next > 0 { out["next"] = next }
                out["log"] = UserDefaults.standard.stringArray(forKey: "montee.bgLog") ?? []
                call.resolve(out)
            }
        }
    }

    // ---------- Widgets ----------
    /// Action demandée en touchant un widget (une seule fois).
    /// 4.172 : réponses au quiz du jour données dans le widget (bouton du widget, app fermée), relues une seule fois.
    @objc func qzTake(_ call: CAPPluginCall) {
        guard let d = UserDefaults(suiteName: MonteeWidgetsShared.group) else { call.resolve(["list": []]); return }
        let list = (d.array(forKey: "montee.qz.ans") as? [[String: Any]]) ?? []
        d.removeObject(forKey: "montee.qz.ans")
        call.resolve(["list": list])
    }
    @objc func takeAction(_ call: CAPPluginCall) {
        if let a = MonteeStore.action { MonteeStore.action = nil; call.resolve(["action": a]) } else { call.resolve() }
    }
    /// Données seules (sert aux widgets d'écran verrouillé).
    // 4.62 : le match en direct sur l'écran verrouillé et dans l'île (Live Activity), mis à jour à chaque saisie
    @objc func liveSet(_ call: CAPPluginCall) {
        let json = call.getString("json") ?? "{}"
        if #available(iOS 16.2, *) { LiveMatch.set(json) }
        call.resolve()
    }
    @objc func liveEnd(_ call: CAPPluginCall) {
        if #available(iOS 16.2, *) { LiveMatch.end() }
        call.resolve()
    }
    // 4.167 : le jour de match sur l'écran verrouillé (compte à rebours qui tourne seul, « C'est l'heure » à l'heure du match)
    @objc func daySet(_ call: CAPPluginCall) {
        let json = call.getString("json") ?? "{}"
        if #available(iOS 16.2, *) { DayMatch.set(json) }
        call.resolve()
    }
    @objc func dayEnd(_ call: CAPPluginCall) {
        if #available(iOS 16.2, *) { DayMatch.end() }
        call.resolve()
    }
    @objc func setWidgets(_ call: CAPPluginCall) {
        if let dir = MonteeWidgetsShared.dir, let data = call.getString("data") {
            try? data.write(to: dir.appendingPathComponent("data.json"), atomically: true, encoding: .utf8)
            WidgetCenter.shared.reloadAllTimelines()
        }
        call.resolve()
    }
    /// Widgets posés sur l'écran d'accueil et leur taille, pour que la page ne dessine que ceux-là.
    @objc func widgetInfo(_ call: CAPPluginCall) {
        WidgetCenter.shared.getCurrentConfigurations { result in
            var kinds = [String](), sizes = [String: Any]()
            if case .success(let list) = result {
                for w in list {
                    guard let k = MonteeWidgetsShared.artKind(w.kind, w.family), !kinds.contains(k) else { continue }
                    kinds.append(k)
                    sizes[k] = MonteeWidgetsShared.size(w.family)
                }
            }
            DispatchQueue.main.async {
                call.resolve(["kinds": kinds, "sizes": sizes, "density": Double(UIScreen.main.scale)])
            }
        }
    }
    /// iPhone : la page envoie le HTML de chaque widget, l'app le photographie (WKWebView) en PNG.
    /// (Safari interdit de relire un canvas où l'on a dessiné du HTML, d'où ce rendu natif.)
    @objc func renderWidgets(_ call: CAPPluginCall) {
        guard let dir = MonteeWidgetsShared.dir else { call.resolve(); return }
        if let data = call.getString("data") {
            try? data.write(to: dir.appendingPathComponent("data.json"), atomically: true, encoding: .utf8)
        }
        var items = [WidgetRenderer.Item]()
        if let obj = call.getObject("items") {
            for (k, v) in obj {
                guard let o = v as? JSObject, let html = o["html"] as? String else { continue }
                let w = WidgetRenderer.num(o["w"]) ?? 170, h = WidgetRenderer.num(o["h"]) ?? 170
                items.append(WidgetRenderer.Item(kind: k, html: html, w: CGFloat(w), h: CGFloat(h)))
            }
        }
        DispatchQueue.main.async {
            // 4.171.0 : « Mon classement » du Centre de contrôle relit data.json avec les widgets
            if #available(iOS 18.0, *) { ControlCenter.shared.reloadAllControls() }
            guard !items.isEmpty, let host = self.bridge?.viewController?.view else {
                WidgetCenter.shared.reloadAllTimelines(); call.resolve(); return
            }
            WidgetRenderer.shared.render(items, in: host, dir: dir) {
                WidgetCenter.shared.reloadAllTimelines()
                call.resolve()
            }
        }
    }

    /// Images des widgets dessinées par la page (PNG en base64) + données.
    @objc func setWidgetImages(_ call: CAPPluginCall) {
        guard let dir = MonteeWidgetsShared.dir else { call.resolve(); return }
        if let data = call.getString("data") {
            try? data.write(to: dir.appendingPathComponent("data.json"), atomically: true, encoding: .utf8)
        }
        if let images = call.getObject("images") {
            for (k, v) in images {
                guard let b64 = v as? String else { continue }
                let clean = b64.components(separatedBy: ",").last ?? b64
                if let bytes = Data(base64Encoded: clean) {
                    try? bytes.write(to: dir.appendingPathComponent(k + ".png"), options: .atomic)
                }
            }
        }
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    /// Sauvegarde : fichier temporaire puis feuille de partage iOS (Fichiers, AirDrop, Mail…).
    @objc func saveFile(_ call: CAPPluginCall) {
        let name = call.getString("name") ?? "montee.json"
        let content = call.getString("content") ?? ""
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
        do {
            try content.write(to: url, atomically: true, encoding: .utf8)
        } catch {
            call.reject("Impossible d'écrire le fichier")
            return
        }
        DispatchQueue.main.async {
            guard let vc = self.bridge?.viewController else { call.reject("pas d'écran"); return }
            // 3.94 : un fichier calendrier (.ics) s'ouvre en aperçu, avec « Tout ajouter » au calendrier
            if url.pathExtension.lowercased() == "ics" {
                let pv = IcsPreview(url: url, vc: vc)
                IcsPreview.current = pv
                if pv.doc.presentPreview(animated: true) { call.resolve(["saved": true, "preview": true]); return }
                IcsPreview.current = nil
            }
            let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            if let pop = share.popoverPresentationController {
                pop.sourceView = vc.view
                pop.sourceRect = CGRect(x: vc.view.bounds.midX, y: vc.view.bounds.maxY - 80, width: 1, height: 1)
            }
            share.completionWithItemsHandler = { _, done, _, _ in call.resolve(["saved": done, "shared": true]) }
            vc.present(share, animated: true)
        }
    }

    /// 4.0 : plusieurs dates d'un coup dans le calendrier choisi par le joueur.
    @objc func addEvents(_ call: CAPPluginCall) {
        let list = (call.getArray("events") as? [[String: Any]]) ?? []
        if list.isEmpty { call.reject("vide"); return }
        DispatchQueue.main.async {
            guard let vc = self.bridge?.viewController else { call.reject("pas d'écran"); return }
            let a = CalAdder(events: list, call: call)
            CalAdder.current = a
            a.start(from: vc)
        }
    }

    /// 4.185 : retirer les séances du tournoi cible mises par Montée (ne plus viser ce tournoi). Sans accès au calendrier : rien.
    @objc func removeEvents(_ call: CAPPluginCall) {
        let clr: [String: Any] = ["from": call.getDouble("from") ?? 0, "to": call.getDouble("to") ?? 0, "match": call.getString("match") ?? ""]
        let store = EKEventStore()
        let go: (Bool) -> Void = { ok in
            DispatchQueue.main.async { call.resolve(["removed": ok ? CalAdder.removeMatching(store: store, clear: clr) : 0]) }
        }
        if #available(iOS 17.0, *) {
            if EKEventStore.authorizationStatus(for: .event) == .fullAccess { go(true) } else { go(false) }
        } else {
            go(EKEventStore.authorizationStatus(for: .event) == .authorized)
        }
    }

    /// Partager Montée : feuille de partage iOS avec un texte (et son lien).
    @objc func shareText(_ call: CAPPluginCall) {
        let text = call.getString("text") ?? ""
        DispatchQueue.main.async {
            guard let vc = self.bridge?.viewController else { call.reject("pas d'écran"); return }
            let share = UIActivityViewController(activityItems: [text], applicationActivities: nil)
            if let pop = share.popoverPresentationController {
                pop.sourceView = vc.view
                pop.sourceRect = CGRect(x: vc.view.bounds.midX, y: vc.view.bounds.maxY - 80, width: 1, height: 1)
            }
            share.completionWithItemsHandler = { _, done, _, _ in call.resolve(["shared": done]) }
            vc.present(share, animated: true)
        }
    }

    /// Carte du mois : image PNG (base64) partagée via la feuille iOS (Instagram, Messages, Photos…).
    @objc func shareImage(_ call: CAPPluginCall) {
        let b64 = call.getString("base64") ?? ""
        guard let data = Data(base64Encoded: b64), let img = UIImage(data: data) else { call.reject("Image illisible"); return }
        let text = call.getString("text")
        DispatchQueue.main.async {
            guard let vc = self.bridge?.viewController else { call.reject("pas d'écran"); return }
            var items: [Any] = [img]
            if let t = text, !t.isEmpty { items.append(t) }
            let share = UIActivityViewController(activityItems: items, applicationActivities: nil)
            if let pop = share.popoverPresentationController {
                pop.sourceView = vc.view
                pop.sourceRect = CGRect(x: vc.view.bounds.midX, y: vc.view.bounds.maxY - 80, width: 1, height: 1)
            }
            share.completionWithItemsHandler = { _, done, _, _ in call.resolve(["shared": done]) }
            vc.present(share, animated: true)
        }
    }

    // 4.194.0 : les actions de la feuille de partage. Le PNG est gardé tel quel, pour ne pas perdre le fond transparent.
    private func pngOf(_ call: CAPPluginCall) -> Data? {
        guard let d = Data(base64Encoded: call.getString("base64") ?? ""), !d.isEmpty else { call.reject("Image illisible"); return nil }
        return d
    }
    /// Ajoute l'image dans Photos (autorisation « ajout seulement »).
    @objc func saveImage(_ call: CAPPluginCall) {
        guard let data = pngOf(call) else { return }
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { st in
            guard st == .authorized || st == .limited else { call.reject("Accès à Photos refusé", "denied"); return }
            PHPhotoLibrary.shared().performChanges({
                PHAssetCreationRequest.forAsset().addResource(with: .photo, data: data, options: nil)
            }, completionHandler: { ok, err in
                if ok { call.resolve() } else { call.reject(err?.localizedDescription ?? "Enregistrement impossible") }
            })
        }
    }
    @objc func copyImage(_ call: CAPPluginCall) {
        guard let data = pngOf(call) else { return }
        DispatchQueue.main.async { UIPasteboard.general.setData(data, forPasteboardType: "public.png"); call.resolve() }
    }
    /// Story Instagram : identifiant public de l'application Meta « Studio Montee Vitre » (aucune clé d'accès ici).
    private static let storyURL = URL(string: "instagram-stories://share?source_application=2066570640966280")!
    @objc func storyOk(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(["ok": UIApplication.shared.canOpenURL(TenupPlugin.storyURL)]) }
    }
    @objc func storyImage(_ call: CAPPluginCall) {
        guard let data = pngOf(call) else { return }
        let sticker = call.getBool("sticker") ?? false
        DispatchQueue.main.async {
            var item: [String: Any] = [(sticker ? "com.instagram.sharedSticker.stickerImage" : "com.instagram.sharedSticker.backgroundImage"): data]
            if sticker {
                item["com.instagram.sharedSticker.backgroundTopColor"] = "#1F4683"
                item["com.instagram.sharedSticker.backgroundBottomColor"] = "#12305C"
            }
            UIPasteboard.general.setItems([item], options: [.expirationDate: Date().addingTimeInterval(300)])
            UIApplication.shared.open(TenupPlugin.storyURL, options: [:]) { ok in
                if ok { call.resolve() } else { call.reject("Instagram ne s'ouvre pas") }
            }
        }
    }

    /// 4.161.0 : « Ton année » en vidéo (MP4 fait dans la page), partagée comme un fichier (Instagram, Messages, Photos…).
    @objc func shareVideo(_ call: CAPPluginCall) {
        let b64 = call.getString("base64") ?? ""
        guard let data = Data(base64Encoded: b64), !data.isEmpty else { call.reject("Vidéo illisible"); return }
        let name = call.getString("name") ?? "montee-annee.mp4"
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
        do { try data.write(to: url, options: .atomic) } catch { call.reject("Écriture impossible"); return }
        DispatchQueue.main.async {
            guard let vc = self.bridge?.viewController else { call.reject("pas d'écran"); return }
            let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            if let pop = share.popoverPresentationController {
                pop.sourceView = vc.view
                pop.sourceRect = CGRect(x: vc.view.bounds.midX, y: vc.view.bounds.maxY - 80, width: 1, height: 1)
            }
            share.completionWithItemsHandler = { _, done, _, _ in call.resolve(["shared": done]) }
            vc.present(share, animated: true)
        }
    }

    /// Thème : couleur de fond et icônes de la barre d'état.
    @objc func setBars(_ call: CAPPluginCall) {
        let color = UIColor(hex: call.getString("color") ?? "#F6F2EC") ?? .systemBackground
        let light = call.getBool("light") ?? true
        DispatchQueue.main.async {
            (self.bridge?.viewController as? MainViewController)?.applyTheme(color: color, light: light)
            call.resolve()
        }
    }

    /// 4.4.7 : demande de note de l'App Store (fenêtre d'Apple, qui décide seule de l'afficher : 3 fois par an au plus).
    // 4.167.0 (piste 6) : Ace comprend ce que tu écris, avec l'IA d'Apple SUR l'iPhone (Foundation Models, iOS 26+, Apple Intelligence).
    // Rien ne part du téléphone : SystemLanguageModel est le modèle local (jamais Private Cloud Compute). Sans IA : ok = false, Ace reste comme avant.
    @objc func iaInfo(_ call: CAPPluginCall) {
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            let m = SystemLanguageModel.default
            switch m.availability {
            case .available:
                let fr = m.supportedLanguages.contains { $0.languageCode?.identifier == "fr" }
                call.resolve(["ok": fr, "why": fr ? "" : "langue"]); return
            case .unavailable(let r):
                call.resolve(["ok": false, "why": String(describing: r)]); return
            }
        }
        #endif
        call.resolve(["ok": false, "why": "ios"])
    }
    // 1re étape : lire la phrase (fiche fixe AceLecture, génération guidée : pas de texte libre à interpréter)
    @objc func iaRead(_ call: CAPPluginCall) {
        let prompt = call.getString("prompt") ?? ""
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            Task {
                do {
                    let s = LanguageModelSession(instructions: "Tu lis la phrase d'un joueur de tennis et tu remplis la fiche. Laisse vide ce qui n'est pas dit. N'invente rien.")
                    let r = try await s.respond(to: prompt, generating: AceLecture.self, options: GenerationOptions(temperature: 0))
                    let L = r.content
                    call.resolve(["ok": true, "sujet": L.sujet, "adversaire": L.adversaire, "jour": L.jour, "moment": L.moment, "cote": L.cote, "score": L.score, "emotion": L.emotion, "veut": L.veut])
                } catch { call.resolve(["ok": false, "why": String(describing: error)]) }
            }
            return
        }
        #endif
        call.resolve(["ok": false, "why": "ios"])
    }
    // 2e étape : rédiger avec la voix d'Ace, à partir des faits calculés par l'app (Montée vérifie chaque chiffre ensuite)
    @objc func iaAsk(_ call: CAPPluginCall) {
        let ins = call.getString("instructions") ?? "", prompt = call.getString("prompt") ?? ""
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            Task {
                do {
                    let s = LanguageModelSession(instructions: ins)
                    let r = try await s.respond(to: prompt, options: GenerationOptions(temperature: 0.3, maximumResponseTokens: 400))
                    call.resolve(["ok": true, "text": r.content])
                } catch { call.resolve(["ok": false, "why": String(describing: error)]) }
            }
            return
        }
        #endif
        call.resolve(["ok": false, "why": "ios"])
    }

    @objc func askReview(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let scene = UIApplication.shared.connectedScenes.first(where: { $0.activationState == .foregroundActive }) as? UIWindowScene {
                SKStoreReviewController.requestReview(in: scene)
                call.resolve(["shown": true])
            } else {
                call.resolve(["shown": false])
            }
        }
    }

    /// Retour haptique discret (le Taptic Engine de l'iPhone).
    @objc func haptic(_ call: CAPPluginCall) {
        let style = call.getString("style") ?? "light"
        DispatchQueue.main.async {
            switch style {
            case "success", "warning", "error":
                let g = UINotificationFeedbackGenerator()
                g.notificationOccurred(style == "success" ? .success : style == "warning" ? .warning : .error)
            case "selection":
                UISelectionFeedbackGenerator().selectionChanged()
            case "medium":
                UIImpactFeedbackGenerator(style: .medium).impactOccurred()
            default:
                UIImpactFeedbackGenerator(style: .light).impactOccurred()
            }
            call.resolve()
        }
    }

    @objc func openPage(_ call: CAPPluginCall) {
        TenupSilentRefresh.drop() // 4.205.0
        guard let s = call.getString("url"), let u = URL(string: s), u.scheme == "https", let h = u.host, h.hasSuffix("fft.fr") else { call.reject("adresse refusée"); return }
        let title = call.getString("title") ?? "Ten'Up"
        DispatchQueue.main.async {
            let vc = TenupPageViewController(url: u, title: title, doneScript: call.getString("done"))
            vc.modalPresentationStyle = .pageSheet
            vc.onClose = { done in call.resolve(["closed": true, "done": done]) }
            self.bridge?.viewController?.present(vc, animated: true)
        }
    }

    @objc func connect(_ call: CAPPluginCall) {
        TenupSilentRefresh.drop() // 4.205.0
        guard let script = call.getString("script"), !script.isEmpty else { call.reject("script manquant"); return }
        // 4.163.0 : « script » = la petite vérification de connexion ; le script de lecture est mémorisé par refresh, pas ici
        DispatchQueue.main.async {
            let vc = TenupConnectViewController(script: script, dark: call.getBool("dark") ?? false)
            vc.modalPresentationStyle = .pageSheet
            vc.isModalInPresentation = true
            vc.onDone = { text in
                if let t = text {
                    MonteeStore.expiredNotified = false
                    call.resolve(["data": t])
                } else {
                    call.resolve(["cancelled": true])
                }
            }
            self.bridge?.viewController?.present(vc, animated: true)
        }
    }

    @objc func refresh(_ call: CAPPluginCall) {
        // 4.205.0 : le script d'ouverture n'est plus gardé pour l'arrière-plan (setState en donne un, plus léger, qui respecte la pause)
        let script = call.getString("script") ?? MonteeStore.script ?? ""
        if script.isEmpty { call.reject("script manquant"); return }
        // 4.163.0 : la 1re lecture après la connexion (10 saisons) a droit à plus de temps
        TenupSilentRefresh.run(script: script, timeout: call.getDouble("timeout") ?? 25) { text in
            call.resolve(["data": text])
        }
    }

    /// Requête ponctuelle sur Ten'Up (recherche de joueur, fiche d'un joueur) : le script n'est pas mémorisé.
    @objc func query(_ call: CAPPluginCall) {
        let script = call.getString("script") ?? ""
        if script.isEmpty { call.reject("script manquant"); return }
        // 4.80.1 (Yann : « gagner les 5 s d'ouverture ») : une lecture seule (direct) passe d'abord par la lecture directe,
        // déjà utilisée en arrière-plan depuis la 4.24.1 (pas de page Ten'Up à charger) ; si elle n'aboutit pas, la page cachée complète comme avant.
        if call.getBool("direct") ?? false {
            NativeTenup.run(script: script, timeout: 22) { direct in
                // 4.205.0 : Ten'Up refuse ou est en panne : pas de 2e essai par la page cachée
                if direct.hasPrefix("MONTEE1") || MonteeBackground.stopped(direct) { call.resolve(["data": direct]); return }
                TenupSilentRefresh.run(script: script, timeout: 30) { text in
                    call.resolve(["data": text])
                }
            }
            return
        }
        TenupSilentRefresh.run(script: script, timeout: 30) { text in
            call.resolve(["data": text])
        }
    }

    // MARK: Apple Santé (lecture seule des séances d'entraînement)

    @objc func healthStatus(_ call: CAPPluginCall) {
        call.resolve([
            "supported": MonteeHealth.available,
            "granted": MonteeHealth.asked,
            "background": MonteeHealth.asked,
            "bgPossible": true,
            "ios": true,
            "hr": MonteeHealth.hrAsked
        ])
    }

    /// 3.55 : check-in d'avant-match : la nuit dernière (heures de sommeil), si Santé l'autorise
    @objc func healthSleep(_ call: CAPPluginCall) {
        guard MonteeHealth.available else { call.resolve([:]); return }
        MonteeHealth.lastNight { h in if let h = h { call.resolve(["h": h]) } else { call.resolve() } }
    }

    @objc func healthProfile(_ call: CAPPluginCall) {
        MonteeHealth.profile { r in call.resolve(r) }
    }

    @objc func healthHR(_ call: CAPPluginCall) {
        guard let a = call.getDouble("start"), let b = call.getDouble("end"), b > a else { call.resolve(["error": "dates"]); return }
        MonteeHealth.heartRate(start: Date(timeIntervalSince1970: a / 1000), end: Date(timeIntervalSince1970: b / 1000)) { r in call.resolve(r) }
    }

    @objc func healthRequest(_ call: CAPPluginCall) {
        guard MonteeHealth.available else { call.reject("Apple Santé indisponible sur cet appareil"); return }
        MonteeHealth.request { ok in call.resolve(["granted": ok]) }
    }

    /// iOS n'ouvre pas directement la page Santé de l'app : on ouvre les Réglages de Montée.
    /// 4.4.7 : réglages de Montée dans l'iPhone (pour rallumer les notifications refusées).
    @objc func notifSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
            call.resolve()
        }
    }

    @objc func healthSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
            call.resolve()
        }
    }

    @objc func healthRead(_ call: CAPPluginCall) {
        let days = call.getInt("days") ?? 30
        MonteeHealth.read(days: days) { list in
            if let list = list { call.resolve(["sessions": MonteeHealth.json(list)]) }
            else { call.resolve(["error": "lecture impossible"]) }
        }
    }

    @objc func healthSync(_ call: CAPPluginCall) {
        let d = UserDefaults.standard
        d.set(call.getBool("on") ?? false, forKey: "montee.healthOn")
        d.set(call.getBool("notify") ?? true, forKey: "montee.healthNotify")
        if let k = call.getString("known") { d.set(k, forKey: "montee.healthKnown") }
        if let m = call.getString("matchDays") { d.set(m, forKey: "montee.healthMatchDays") }
        if let s = call.getString("since") { d.set(s, forKey: "montee.healthSince") }
        MonteeHealth.startObserver()
        call.resolve()
    }

    @objc func setState(_ call: CAPPluginCall) {
        if let state = call.getString("state") { MonteeStore.state = state }
        if let script = call.getString("script"), !script.isEmpty { MonteeStore.script = script }
        if let moments = call.getString("moments") { MonteeStore.moments = moments }
        if let due = call.getString("due"), let ms = Double(due) { MonteeStore.due = ms }
        MonteeBackground.schedule()
        call.resolve()
    }

    @objc func takePending(_ call: CAPPluginCall) {
        // 4.44.2 : l'état de la vérification en arrière-plan aussi (joueurs suivis déjà notifiés), pour que l'app ne les renvoie pas
        var r: [String: Any] = ["state": MonteeStore.state ?? ""]
        if MonteeStore.stop > 0 { r["stop"] = MonteeStore.stop; MonteeStore.stop = 0 }
        if let pending = MonteeStore.pending {
            MonteeStore.pending = nil
            r["data"] = pending
        }
        call.resolve(r)
    }

    /// 3.47 : Ten'Up resté sur sa page de maintenance ou sa file d'attente : on vide le cache de la page Ten'Up
    /// (pages gardées, service workers, file d'attente Queue-it) sans toucher à la connexion.
    @objc func resetWeb(_ call: CAPPluginCall) {
        TenupSilentRefresh.drop() // 4.205.0
        DispatchQueue.main.async {
            let store = WKWebsiteDataStore.default()
            let cache: Set<String> = [WKWebsiteDataTypeDiskCache, WKWebsiteDataTypeMemoryCache, WKWebsiteDataTypeOfflineWebApplicationCache, WKWebsiteDataTypeServiceWorkerRegistrations, WKWebsiteDataTypeFetchCache]
            let all = WKWebsiteDataStore.allWebsiteDataTypes()
            store.fetchDataRecords(ofTypes: all) { records in
                let tenup = records.filter { $0.displayName.contains("fft.fr") }
                let queue = records.filter { $0.displayName.contains("queue-it") }
                store.removeData(ofTypes: cache, for: tenup) {
                    store.removeData(ofTypes: all, for: queue) {
                        store.httpCookieStore.getAllCookies { cookies in
                            let q = cookies.filter { $0.name.lowercased().hasPrefix("queueit") }
                            let g = DispatchGroup()
                            for c in q { g.enter(); store.httpCookieStore.delete(c) { g.leave() } }
                            g.notify(queue: .main) { call.resolve() }
                        }
                    }
                }
            }
        }
    }

    @objc func logout(_ call: CAPPluginCall) {
        TenupSilentRefresh.drop() // 4.205.0
        MonteeStore.state = nil
        MonteeStore.pending = nil
        MonteeStore.due = 0
        MonteeStore.stop = 0
        for k in ["own", "pool", "fol", "until", "n", "i"] { UserDefaults.standard.removeObject(forKey: "montee.ls.montee_bg_" + k) }
        DispatchQueue.main.async {
            let store = WKWebsiteDataStore.default()
            let types = WKWebsiteDataStore.allWebsiteDataTypes()
            store.fetchDataRecords(ofTypes: types) { records in
                let tenup = records.filter { $0.displayName.contains("fft.fr") || $0.displayName.contains("queue-it") }
                store.removeData(ofTypes: types, for: tenup) { call.resolve() }
            }
        }
    }
}

// MARK: - Arrière-plan : nouveaux matchs et notifications

enum MonteeSummary {
    /// Calcule le résumé avec le même moteur que l'app (engine.js, tenup.js, summary.js).
    /// at8 (4.18.1) : trouvées entre 21 h et 8 h, les notifications sont montrées à 8 h au lieu d'être perdues.
    static func compute(payload: String, state: String) -> (notes: [(title: String, body: String, url: String)], at8: Bool) {
        guard let ctx = JSContext() else { return ([], false) }
        for name in ["engine", "tenup", "summary"] {
            if let url = Bundle.main.url(forResource: name, withExtension: "js", subdirectory: "public"),
               let source = try? String(contentsOf: url, encoding: .utf8) {
                ctx.evaluateScript(source)
            }
        }
        guard let fn = ctx.objectForKeyedSubscript("monteeSummary"), !fn.isUndefined,
              let res = fn.call(withArguments: [payload, state, NSNull(), ["at8": true]]), !res.isUndefined, !res.isNull,
              let json = res.toString(), let data = json.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return ([], false) }
        if let newState = obj["state"] as? String { MonteeStore.state = newState }
        var out: [(title: String, body: String, url: String)] = []
        if let title = obj["title"] as? String, let body = obj["body"] as? String { out.append((title: title, body: body, url: obj["url"] as? String ?? "")) } // 4.90.2 : nouveau match → son annotation
        // 3.43.2 : profil de compétiteur qui bouge, joueurs suivis (au plus 4 notifications par relance)
        if let more = obj["more"] as? [[String: Any]] {
            for m in more {
                if let t = m["title"] as? String, let b = m["body"] as? String { out.append((title: t, body: b, url: m["url"] as? String ?? "")) }
            }
        }
        return (Array(out.prefix(4)), (obj["at8"] as? Bool) ?? false)
    }
}

enum MonteeBackground {
    /// 4.26.5 : une demande déjà en attente n'est plus repoussée. Avant, chaque ouverture de Montée, chaque passage
    /// en arrière-plan et chaque réveil discret (Santé, montre, widgets) redemandait « dans 3 h » : tant que Montée
    /// était réveillée au moins une fois toutes les 3 h, l'heure prévue reculait sans fin et iOS ne lançait jamais la lecture.
    /// On ne remplace la demande que si aucune n'attend, ou si un moment utile (fin de match, sortie) arrive plus tôt.
    static func schedule() {
        let want = Date(timeIntervalSinceNow: nextDelay())
        BGTaskScheduler.shared.getPendingTaskRequests { pending in
            DispatchQueue.main.async {
                let at = { (id: String) -> Date? in pending.first(where: { $0.identifier == id }).map { $0.earliestBeginDate ?? Date.distantPast } }
                let r0 = at(kRefreshTaskId), p0 = at(kProcessTaskId)
                if r0 == nil || r0! > want.addingTimeInterval(60) {
                    let request = BGAppRefreshTaskRequest(identifier: kRefreshTaskId)
                    request.earliestBeginDate = want
                    submit(request, "court")
                }
                if p0 == nil || p0! > want.addingTimeInterval(60) {
                    let long = BGProcessingTaskRequest(identifier: kProcessTaskId)
                    long.requiresNetworkConnectivity = true
                    long.requiresExternalPower = false
                    long.earliestBeginDate = want
                    submit(long, "long")
                }
                // Affiché dans Réglages › Notifications : à partir de quand iOS peut relancer Montée
                let next = min(r0.map { min($0, want) } ?? want, p0.map { min($0, want) } ?? want)
                UserDefaults.standard.set(next.timeIntervalSince1970, forKey: "montee.bgNext")
            }
        }
    }

    /// handle() : la demande qui vient de s'exécuter n'est plus en attente, on en pose une neuve.
    static func scheduleFresh() {
        BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: kRefreshTaskId)
        BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: kProcessTaskId)
        schedule()
    }

    /// 4.25.1 : iOS refuse-t-il la demande de réveil ? (1 = actualisation indisponible, 2 = trop de demandes,
    /// 3 = identifiant non autorisé). Noté une fois dans le journal, sans répéter la même ligne.
    static func submit(_ r: BGTaskRequest, _ kind: String) {
        do { try BGTaskScheduler.shared.submit(r) } catch {
            let code = "refus-ios:\(kind):\((error as NSError).code)"
            let last = (UserDefaults.standard.stringArray(forKey: "montee.bgLog") ?? []).last ?? ""
            if !last.hasSuffix("|" + code) { log(code) }
        }
    }

    /// Une seule lecture à la fois (les deux tâches peuvent tomber ensemble).
    /// 4.108.1 : iOS lance les deux tâches sur deux files différentes, en même temps : « busy » est lu et posé sous verrou
    /// (avant, les deux passaient le test ensemble et deux lectures se marchaient dessus).
    static var busy = false
    static let gate = NSLock()
    static func claim() -> Bool { gate.lock(); defer { gate.unlock() }; if busy { return false }; busy = true; return true }
    static func release() { gate.lock(); busy = false; gate.unlock() }

    /// 4.5.0 : 3 h comme avant, ou plus tôt si un moment utile arrive avant (au moins 5 min plus tard).
    /// iOS reste libre de l'heure exacte ; demander ce moment-là lui donne la bonne heure au plus tôt.
    static func nextDelay() -> TimeInterval {
        let now = Date().timeIntervalSince1970
        var best: TimeInterval = 3 * 3600
        for x in (MonteeStore.moments ?? "").split(separator: ",") {
            guard let ms = Double(x.trimmingCharacters(in: .whitespaces)) else { continue }
            let dt = ms / 1000 - now
            if dt > 5 * 60 && dt < best { best = dt }
        }
        let dd = MonteeStore.due / 1000 - now // 4.205.0 : la prochaine lecture utile
        if dd > 5 * 60 && dd < best { best = dd }
        return best
    }

    /// 4.205.0 : l'heure de la prochaine lecture (ms), rendue par le script : "next":123 ou [next:123]
    static func nextOf(_ text: String) -> Double? {
        let head = text.hasPrefix("MONTEE1") ? String(text.prefix(80)) : text
        guard let r = head.range(of: "next\"?:[0-9]{12,14}", options: .regularExpression) else { return nil }
        return Double(head[r].filter { $0.isNumber })
    }
    /// Ten'Up refuse (« limite les lectures ») ou est en panne
    static func stopped(_ text: String) -> Bool { text.hasPrefix("MONTEE-ERR refus") || text.hasPrefix("MONTEE-ERR lent") }
    /// Le script n'a rien demandé à Ten'Up : rien à relire pour l'instant
    static func nothing(_ text: String) -> Bool { text.hasPrefix("MONTEE-ERR rien à lire") }

    /// 3.69 : journal des passages (« heure|résultat »), les 12 derniers : sert à comprendre pourquoi peu de notifications arrivent.
    static func log(_ result: String) {
        var l = UserDefaults.standard.stringArray(forKey: "montee.bgLog") ?? []
        l.append("\(Int(Date().timeIntervalSince1970))|\(result)")
        if l.count > 12 { l.removeFirst(l.count - 12) }
        UserDefaults.standard.set(l, forKey: "montee.bgLog")
    }

    static func handle(task: BGTask, timeout: TimeInterval) {
        scheduleFresh()
        if !claim() { task.setTaskCompleted(success: true); return }
        UserDefaults.standard.set(Date().timeIntervalSince1970, forKey: "montee.bgLast") // 3.59 : affiché dans Réglages › Notifications
        guard let script = MonteeStore.script, MonteeStore.state != nil else {
            log("sans-lecture")
            release()
            task.setTaskCompleted(success: true)
            return
        }
        // 4.205.0 : rien d'attendu avant cette heure (fin de match, sortie, poule, suivis) ou pause après un refus : aucune demande à Ten'Up
        if MonteeStore.due / 1000 > Date().timeIntervalSince1970 + 120 {
            release()
            task.setTaskCompleted(success: true)
            return
        }
        var completed = false
        // 4.31.2 : une vérification coupée net (plantage, iPhone qui arrête Montée) ne laissait aucune trace :
        // l'étape en cours est notée, et relue au passage suivant (« coupe:direct » ou « coupe:page »).
        if let step = UserDefaults.standard.string(forKey: "montee.bgStep") { log("coupe:" + step) }
        UserDefaults.standard.set("direct", forKey: "montee.bgStep")
        // 4.31.2 : la fin est signalée à iOS TOUT DE SUITE quand le temps est écoulé (avant : via la file principale,
        // parfois trop tard ; iOS arrête alors l'app comme un plantage).
        let done = NSLock()
        var signaled = false
        let complete: (Bool) -> Bool = { ok in
            done.lock(); defer { done.unlock() }
            if signaled { return false }
            signaled = true
            UserDefaults.standard.removeObject(forKey: "montee.bgStep")
            task.setTaskCompleted(success: ok)
            return true
        }
        let started = Date()
        task.expirationHandler = {
            if complete(false) {
                // 4.42.7 : au bout de combien de secondes iOS a coupé, et la lecture en cours est arrêtée
                // (avant, elle continuait, se faisait « remplacer » par le passage suivant et notait un faux refus de Ten'Up)
                log("interrompu:\(Int(Date().timeIntervalSince(started)))")
                NativeTenup.cancel()
                TenupSilentRefresh.cancel()
                DispatchQueue.main.async { completed = true; release() }
            }
        }
        // 4.24.1 : d'abord la lecture directe (quelques secondes, sans navigateur caché) ; si Ten'Up la refuse,
        // la page Ten'Up cachée comme avant, avec le temps qui reste.
        let deadline = Date().addingTimeInterval(timeout)
        let finish: (String) -> Void = { text in
            DispatchQueue.main.async {
                if completed { return }
                completed = true
                release()
                if signaled { return }
                if let next = nextOf(text) {
                    MonteeStore.due = next
                    if text.hasPrefix("MONTEE-ERR refus") || text.prefix(80).contains("\"stop\":\"refus\"") { MonteeStore.stop = next }
                    schedule()
                }
                if text.hasPrefix("MONTEE1") {
                    // 3.43.2 : une relance « joueurs suivis » n'écrase pas un palmarès pas encore importé
                    if !(text.contains("\"folOnly\":true") && MonteeStore.pending != nil) { MonteeStore.pending = text }
                    let res = MonteeSummary.compute(payload: text, state: MonteeStore.state ?? "{}")
                    for note in res.notes {
                        notify(title: note.title, body: note.body, at8: res.at8, url: note.url)
                    }
                    log(res.notes.isEmpty ? "rien" : res.at8 ? "nuit:\(res.notes.count)" : "notif:\(res.notes.count)")
                } else if text.contains("connecte-toi") {
                    log("deconnecte")
                    if !MonteeStore.expiredNotified {
                        MonteeStore.expiredNotified = true
                        notify(title: "Ten'Up t'a déconnecté", body: "Ouvre Montée et reconnecte-toi pour suivre tes nouveaux matchs.", url: "montee://open/tenup")
                    }
                } else if stopped(text) {
                    log(text.hasPrefix("MONTEE-ERR refus") ? "refus" : "lent")
                } else if text != "MONTEE-ERR direct" && !nothing(text) {
                    // 4.18.1 : où ça a coincé : la page Ten'Up n'est jamais arrivée, ou la lecture a été trop longue
                    log(text.contains("délai") ? (text.contains("[page]") ? "timeout-page" : text.contains("[lecture]") ? "timeout-lecture" : "timeout") : text.contains("maintenance") ? "maintenance" : "erreur")
                }
                _ = complete(true)
            }
        }
        NativeTenup.run(script: script, timeout: min(18, timeout - 4)) { direct in
            if signaled || completed { return } // 4.42.7 : passage déjà coupé par iOS : rien à noter de plus
            if direct.hasPrefix("MONTEE1") || direct.contains("maintenance") || stopped(direct) || nothing(direct) { finish(direct); return }
            log("direct-ko:" + directWhy(direct))
            // 4.31.2 : la page Ten'Up cachée (navigateur complet) seulement pendant une vérification longue,
            // jamais dans un réveil court de 30 s où elle n'a jamais abouti et peut faire arrêter Montée.
            let left = deadline.timeIntervalSinceNow - 5
            if completed || timeout < 60 || left < 20 { finish("MONTEE-ERR direct"); return } // déjà noté ci-dessus
            if !signaled { UserDefaults.standard.set("page", forKey: "montee.bgStep") }
            TenupSilentRefresh.run(script: script, timeout: left, early: true, completion: finish)
        }
    }

    /// 4.31.2 : pourquoi la lecture directe a échoué, en un mot, pour le journal
    static func directWhy(_ t: String) -> String {
        if t.contains("pas de session") { return "session" }
        if t.contains("connecte-toi") { return "connexion" }
        if t.contains("délai") { return "delai" }
        if t.contains("moteur") { return "moteur" }
        if t.contains("Failed to fetch") { return "reseau" }
        return "autre"
    }

    /// at8 : la nouveauté a été trouvée la nuit ; l'iPhone la montre à 8 h (jamais entre 21 h et 8 h).
    static func notify(title: String, body: String, at8: Bool = false, url: String = "") {
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        // 4.33.1 : toucher la notif ouvre le bon écran (poule, joueur suivi), comme les notifs programmées par l'app
        if !url.isEmpty { content.userInfo = ["cap_extra": ["url": url]] }
        var trigger: UNNotificationTrigger? = nil
        if at8 {
            var c = DateComponents()
            c.hour = 8
            c.minute = 0
            trigger = UNCalendarNotificationTrigger(dateMatching: c, repeats: false)
        }
        let id = (at8 ? kMorningPrefix : "montee-") + UUID().uuidString
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: content, trigger: trigger), withCompletionHandler: nil)
    }

    /// Ouvrir Montée avant 8 h : ces nouvelles sont déjà dans l'app, on ne les envoie plus.
    static func dropMorning() {
        let c = UNUserNotificationCenter.current()
        c.getPendingNotificationRequests { list in
            let ids = list.map { $0.identifier }.filter { $0.hasPrefix(kMorningPrefix) }
            if !ids.isEmpty { c.removePendingNotificationRequests(withIdentifiers: ids) }
        }
    }
}

// MARK: - Apple Santé : séances de tennis (lecture seule, rien n'est envoyé ailleurs)

enum MonteeHealth {
    static let store = HKHealthStore()
    static let workoutType = HKObjectType.workoutType()
    static var observer: HKObserverQuery?

    static var available: Bool { HKHealthStore.isHealthDataAvailable() }
    /// iOS ne dit jamais si la lecture a été acceptée : on retient seulement que la demande a été faite.
    static var asked: Bool {
        get { UserDefaults.standard.bool(forKey: "montee.healthAsked") }
        set { UserDefaults.standard.set(newValue, forKey: "montee.healthAsked") }
    }

    /// 3.53 : fréquence cardiaque et énergie, pour la courbe cardio des matchs (demandées en plus des séances)
    static let hrType = HKQuantityType.quantityType(forIdentifier: .heartRate)!
    static let energyType = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned)!
    /// 3.53.3 : pour les zones cardio (Karvonen) : FC de repos et date de naissance
    static let restType = HKQuantityType.quantityType(forIdentifier: .restingHeartRate)!
    static let birthType = HKObjectType.characteristicType(forIdentifier: .dateOfBirth)!
    static var hrAsked: Bool {
        get { UserDefaults.standard.bool(forKey: "montee.healthHRAsked") }
        set { UserDefaults.standard.set(newValue, forKey: "montee.healthHRAsked") }
    }

    static func request(completion: @escaping (Bool) -> Void) {
        store.requestAuthorization(toShare: nil, read: [workoutType, hrType, energyType, restType, birthType]) { ok, _ in
            DispatchQueue.main.async {
                if ok { MonteeHealth.asked = true; MonteeHealth.hrAsked = true }
                completion(ok)
            }
        }
    }

    /// 3.55 : heures de sommeil de la nuit dernière (hier 18 h → maintenant). Une seule source comptée
    /// (celle qui en a le plus : montre ou iPhone) pour ne pas additionner deux fois la même nuit. nil si rien ou refusé.
    static func lastNight(completion: @escaping (Double?) -> Void) {
        guard let sleepType = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) else { completion(nil); return }
        store.requestAuthorization(toShare: nil, read: [sleepType]) { _, _ in
            let cal = Calendar.current
            let start = cal.date(byAdding: .hour, value: -6, to: cal.startOfDay(for: Date())) ?? Date().addingTimeInterval(-86400)
            let pred = HKQuery.predicateForSamples(withStart: start, end: Date(), options: [])
            let q = HKSampleQuery(sampleType: sleepType, predicate: pred, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, res, _ in
                var bySource: [String: Double] = [:]
                let inBed = HKCategoryValueSleepAnalysis.inBed.rawValue
                let awake = HKCategoryValueSleepAnalysis.awake.rawValue
                for case let x as HKCategorySample in res ?? [] where x.value != inBed && x.value != awake {
                    bySource[x.sourceRevision.source.bundleIdentifier, default: 0] += x.endDate.timeIntervalSince(x.startDate)
                }
                let secs = bySource.values.max() ?? 0
                DispatchQueue.main.async { completion(secs >= 1800 ? (secs / 3600 * 10).rounded() / 10 : nil) }
            }
            store.execute(q)
        }
    }

    /// Année de naissance et FC de repos moyenne des 30 derniers jours (rien si non autorisé)
    static func profile(completion: @escaping ([String: Any]) -> Void) {
        guard available else { completion(["error": "indisponible"]); return }
        var out: [String: Any] = [:]
        if let c = try? store.dateOfBirthComponents(), let y = c.year { out["year"] = y }
        let end = Date(), start = end.addingTimeInterval(-30 * 86400)
        let pred = HKQuery.predicateForSamples(withStart: start, end: end, options: [])
        let bpm = HKUnit.count().unitDivided(by: .minute())
        let q = HKStatisticsQuery(quantityType: restType, quantitySamplePredicate: pred, options: .discreteAverage) { _, st, _ in
            if let v = st?.averageQuantity()?.doubleValue(for: bpm) { out["rest"] = v }
            // 3.53.3 : ta FC max mesurée sur 12 mois (toutes activités), comme la « plage » de l'app Santé
            let p2 = HKQuery.predicateForSamples(withStart: end.addingTimeInterval(-365 * 86400), end: end, options: [])
            let q2 = HKStatisticsQuery(quantityType: hrType, quantitySamplePredicate: p2, options: .discreteMax) { _, st2, _ in
                if let v = st2?.maximumQuantity()?.doubleValue(for: bpm) { out["max"] = v }
                DispatchQueue.main.async { completion(out) }
            }
            MonteeHealth.store.execute(q2)
        }
        store.execute(q)
    }

    /// Fréquence cardiaque entre deux instants : points (secondes depuis le début, bpm) et énergie active.
    static func heartRate(start: Date, end: Date, completion: @escaping ([String: Any]) -> Void) {
        guard available else { completion(["error": "indisponible"]); return }
        let pred = HKQuery.predicateForSamples(withStart: start, end: end, options: [])
        let sort = NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)
        let unit = HKUnit.count().unitDivided(by: .minute())
        let q = HKSampleQuery(sampleType: hrType, predicate: pred, limit: 5000, sortDescriptors: [sort]) { _, samples, error in
            if error != nil { DispatchQueue.main.async { completion(["error": "lecture impossible"]) }; return }
            var t: [Int] = [], v: [Int] = [], watch = false
            for s in samples ?? [] {
                guard let qs = s as? HKQuantitySample else { continue }
                t.append(Int(qs.startDate.timeIntervalSince(start)))
                v.append(Int(qs.quantity.doubleValue(for: unit).rounded()))
                let m = ((qs.device?.model ?? "") + " " + (qs.device?.name ?? "")).lowercased()
                if m.contains("watch") { watch = true }
            }
            let eq = HKStatisticsQuery(quantityType: energyType, quantitySamplePredicate: pred, options: .cumulativeSum) { _, st, _ in
                let kcal = st?.sumQuantity()?.doubleValue(for: .kilocalorie()) ?? 0
                DispatchQueue.main.async { completion(["t": t, "v": v, "kcal": kcal, "watch": watch]) }
            }
            MonteeHealth.store.execute(eq)
        }
        MonteeHealth.store.execute(q)
    }

    static func typeName(_ t: HKWorkoutActivityType) -> String {
        switch t {
        case .tennis: return "TENNIS"
        case .running: return "RUNNING"
        case .walking: return "WALKING"
        case .cycling: return "BIKING"
        case .traditionalStrengthTraining, .functionalStrengthTraining: return "STRENGTH_TRAINING"
        case .badminton: return "BADMINTON"
        case .squash: return "SQUASH"
        case .racquetball: return "RACQUETBALL"
        case .tableTennis: return "TABLE_TENNIS"
        case .swimming: return "SWIMMING_POOL"
        case .yoga: return "YOGA"
        case .highIntensityIntervalTraining: return "HIGH_INTENSITY_INTERVAL_TRAINING"
        case .soccer: return "SOCCER"
        case .basketball: return "BASKETBALL"
        case .hiking: return "HIKING"
        case .elliptical: return "ELLIPTICAL"
        case .pilates: return "PILATES"
        default: return "OTHER_WORKOUT"
        }
    }

    /// Séances d'entraînement des `days` derniers jours (le tri tennis / autres se fait dans l'app).
    static func read(days: Int, completion: @escaping ([[String: Any]]?) -> Void) {
        guard available else { completion(nil); return }
        let end = Date()
        let start = end.addingTimeInterval(-Double(max(1, days)) * 86400)
        let pred = HKQuery.predicateForSamples(withStart: start, end: end, options: [])
        let sort = NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: false)
        let q = HKSampleQuery(sampleType: workoutType, predicate: pred, limit: 500, sortDescriptors: [sort]) { _, samples, error in
            if error != nil {
                DispatchQueue.main.async { completion(nil) }
                return
            }
            var out: [[String: Any]] = []
            for s in samples ?? [] {
                guard let w = s as? HKWorkout else { continue }
                let src = w.sourceRevision.source
                var o: [String: Any] = [
                    "id": w.uuid.uuidString,
                    "start": NSNumber(value: Int64(w.startDate.timeIntervalSince1970 * 1000)),
                    "end": NSNumber(value: Int64(w.endDate.timeIntervalSince1970 * 1000)),
                    "tennis": w.workoutActivityType == .tennis,
                    "typeName": MonteeHealth.typeName(w.workoutActivityType),
                    "origin": src.bundleIdentifier,
                    "device": w.device?.name ?? src.name
                ]
                let model = (w.device?.model ?? "") + " " + (w.device?.name ?? "")
                if model.lowercased().contains("watch") { o["deviceType"] = 1 }
                out.append(o)
            }
            DispatchQueue.main.async { completion(out) }
        }
        store.execute(q)
    }

    static func json(_ v: Any) -> String {
        guard JSONSerialization.isValidJSONObject(v),
              let d = try? JSONSerialization.data(withJSONObject: v, options: []),
              let s = String(data: d, encoding: .utf8) else { return "[]" }
        return s
    }

    static func idSet(_ key: String) -> Set<String> {
        guard let s = UserDefaults.standard.string(forKey: key), let d = s.data(using: .utf8),
              let a = try? JSONSerialization.jsonObject(with: d, options: []) as? [String] else { return [] }
        return Set(a)
    }

    /// Nouvelle séance détectée en arrière-plan : notification (iOS réveille l'app, environ toutes les heures au plus).
    static func startObserver() {
        let d = UserDefaults.standard
        let on = available && asked && d.bool(forKey: "montee.healthOn") && d.object(forKey: "montee.healthNotify") as? Bool != false
        if !on {
            if let o = observer { store.stop(o); observer = nil }
            store.disableBackgroundDelivery(for: workoutType) { _, _ in }
            return
        }
        if observer != nil { return }
        let q = HKObserverQuery(sampleType: workoutType, predicate: nil) { _, done, error in
            if error != nil { done(); return }
            MonteeHealth.check { done() }
        }
        observer = q
        store.execute(q)
        store.enableBackgroundDelivery(for: workoutType, frequency: .hourly) { _, _ in }
    }

    static func check(done: @escaping () -> Void) {
        MonteeHealth.read(days: 3) { list in
            guard let list = list else { done(); return }
            let d = UserDefaults.standard
            let known = MonteeHealth.idSet("montee.healthKnown")
            var notified = MonteeHealth.idSet("montee.healthNotified")
            let matchDays = MonteeHealth.idSet("montee.healthMatchDays")
            let since = Double(d.string(forKey: "montee.healthSince") ?? "0") ?? 0
            let f = DateFormatter()
            f.dateFormat = "yyyy-MM-dd"
            f.locale = Locale(identifier: "fr_FR")
            var best: [String: Any]? = nil
            var count = 0
            for o in list {
                guard let id = o["id"] as? String, (o["tennis"] as? Bool) == true else { continue }
                let start = (o["start"] as? NSNumber)?.doubleValue ?? 0
                let end = (o["end"] as? NSNumber)?.doubleValue ?? 0
                if known.contains(id) || notified.contains(id) || start < since || end - start < 600000 { continue }
                if matchDays.contains(f.string(from: Date(timeIntervalSince1970: start / 1000))) { continue }
                count += 1
                notified.insert(id)
                if best == nil || start > ((best?["start"] as? NSNumber)?.doubleValue ?? 0) { best = o }
            }
            if let b = best {
                d.set(MonteeHealth.json(Array(notified)), forKey: "montee.healthNotified")
                let start = Date(timeIntervalSince1970: ((b["start"] as? NSNumber)?.doubleValue ?? 0) / 1000)
                let end = Date(timeIntervalSince1970: ((b["end"] as? NSNumber)?.doubleValue ?? 0) / 1000)
                let mins = max(0, Int(end.timeIntervalSince(start) / 60))
                let dur = mins >= 60 ? "\(mins / 60) h" + (mins % 60 > 0 ? String(format: " %02d", mins % 60) : "") : "\(mins) min"
                let h = DateFormatter()
                h.locale = Locale(identifier: "fr_FR")
                h.dateFormat = "EEEE d MMMM, H 'h'"
                let w0 = h.string(from: start)
                let when = Calendar.current.isDateInToday(start) ? "Aujourd'hui" : Calendar.current.isDateInYesterday(start) ? "Hier" : w0.prefix(1).uppercased() + String(w0.dropFirst())
                MonteeBackground.notify(title: count > 1 ? "\(count) nouvelles séances de tennis" : "Nouvelle séance de tennis",
                                        body: "\(when) · \(dur). Ouvre Montée pour l'ajouter à tes entraînements, avec ta raquette.",
                                        url: "montee://open/sante/nouvelle") // 4.90.2 (Yann, 3/12) : ouvre la séance à annoter, plus la dernière page vue
            }
            done()
        }
    }
}


// MARK: - Montée+ (StoreKit 2)

enum MonteeStoreKit {
    static var updates: Task<Void, Never>?
    static func listen() {
        updates = Task.detached {
            for await r in Transaction.updates {
                if case .verified(let t) = r { await t.finish() }
            }
        }
    }
    /// Produits actifs : achat à vie, ou abonnement en cours (non remboursé, non expiré)
    static func owned() async -> [String] {
        var ids = [String]()
        for await r in Transaction.currentEntitlements {
            if case .verified(let t) = r, t.revocationDate == nil {
                if let exp = t.expirationDate, exp < Date() { continue }
                ids.append(t.productID)
            }
        }
        return ids
    }
    /// 3.57 : l'essai gratuit en cours (offre d'introduction d'un abonnement), sinon nil
    static func trial() async -> [String: Any]? {
        for await r in Transaction.currentEntitlements {
            guard case .verified(let t) = r, t.revocationDate == nil, t.productType == .autoRenewable,
                  t.offerType == .introductory, let exp = t.expirationDate, exp > Date() else { continue }
            var o: [String: Any] = ["id": t.productID,
                                    "start": t.purchaseDate.timeIntervalSince1970 * 1000,
                                    "end": exp.timeIntervalSince1970 * 1000]
            if #available(iOS 17.0, *) {
                if let st = await t.subscriptionStatus, case .verified(let ri) = st.renewalInfo { o["renew"] = ri.willAutoRenew }
            }
            return o
        }
        return nil
    }
}

// MARK: - Apple Watch (WatchConnectivity)

/// Envoie à la montre le contexte préparé par l'app web, reçoit les matchs comptés au poignet.
final class WatchLink: NSObject, WCSessionDelegate {
    static let shared = WatchLink()
    static let matchArrived = Notification.Name("monteeWatchMatch")
    static let liveArrived = Notification.Name("monteeWatchLive")
    private let liveKey = "montee.watch.live"
    /// 4.83 : le dernier état du match compté sur la montre (gardé si l'app est relancée)
    var liveJson: String? { UserDefaults.standard.string(forKey: liveKey) }
    private let pendingKey = "montee.watch.pending"
    private var lastJson: String?
    /// 4.180.1 : ce qui attend que la liaison soit prête (au plus 3 s)
    private var waiting: [() -> Void] = []

    func ready(_ f: @escaping () -> Void) {
        DispatchQueue.main.async {
            guard WCSession.isSupported(), WCSession.default.activationState != .activated else { f(); return }
            self.waiting.append(f)
            if WCSession.default.delegate == nil { self.start() }
            DispatchQueue.main.asyncAfter(deadline: .now() + 3) { self.flush() }
        }
    }
    private func flush() { let w = waiting; waiting = []; w.forEach { $0() } }

    func start() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    func push(_ json: String) {
        lastJson = json
        send()
    }

    private func send() {
        guard WCSession.isSupported(), let json = lastJson else { return }
        let s = WCSession.default
        guard s.activationState == .activated, s.isPaired, s.isWatchAppInstalled else { return }
        do {
            try s.updateApplicationContext(["json": json, "at": Date().timeIntervalSince1970])
        } catch {
            // 3.92.1 : envoi refusé (souvent trop gros) : on renvoie sans la photo ni la séance du jour,
            // sinon la montre garde ses anciennes données (par exemple celles d'un autre compte)
            guard let d = json.data(using: .utf8), var o = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] else { return }
            o["photo"] = nil
            o["seance"] = nil
            guard let d2 = try? JSONSerialization.data(withJSONObject: o), let j2 = String(data: d2, encoding: .utf8) else { return }
            try? s.updateApplicationContext(["json": j2, "at": Date().timeIntervalSince1970])
        }
    }

    /// 3.55 : l'échauffement guidé. En direct si la montre est joignable, sinon en file (reçu à l'ouverture).
    func warm(_ oid: String) {
        guard WCSession.isSupported() else { return }
        let s = WCSession.default
        guard s.activationState == .activated else { return }
        let msg: [String: Any] = ["warm": oid, "at": Date().timeIntervalSince1970]
        if s.isReachable {
            s.sendMessage(msg, replyHandler: nil) { _ in _ = s.transferUserInfo(msg) }
        } else {
            _ = s.transferUserInfo(msg)
        }
    }

    /// 3.59 : les étapes de la séance du jour (même chemin que l'échauffement)
    func seance(_ json: String) {
        guard WCSession.isSupported() else { return }
        let s = WCSession.default
        guard s.activationState == .activated else { return }
        let msg: [String: Any] = ["seance": json, "at": Date().timeIntervalSince1970]
        if s.isReachable {
            s.sendMessage(msg, replyHandler: nil) { _ in _ = s.transferUserInfo(msg) }
        } else {
            _ = s.transferUserInfo(msg)
        }
    }

    func take() -> [String] {
        let d = UserDefaults.standard
        let items = d.stringArray(forKey: pendingKey) ?? []
        d.removeObject(forKey: pendingKey)
        return items
    }

    private func store(_ json: String) {
        let d = UserDefaults.standard
        var items = d.stringArray(forKey: pendingKey) ?? []
        items.append(json)
        d.set(items, forKey: pendingKey)
        DispatchQueue.main.async { NotificationCenter.default.post(name: WatchLink.matchArrived, object: nil) }
    }

    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        DispatchQueue.main.async { self.send(); self.flush() }
    }
    func sessionDidBecomeInactive(_ session: WCSession) {}
    func sessionDidDeactivate(_ session: WCSession) { WCSession.default.activate() }
    func sessionWatchStateDidChange(_ session: WCSession) {
        DispatchQueue.main.async { self.send() }
    }
    func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
        if let j = userInfo["match"] as? String { store(j) }
    }
    /// 4.83 : le match en cours, point par point (message direct, ou dernier état laissé dans le contexte quand l'iPhone était loin)
    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        if let j = message["live"] as? String { gotLive(j) }
        if let j = message["match"] as? String { store(j) }
    }
    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        if let j = applicationContext["live"] as? String { gotLive(j) }
    }
    private func gotLive(_ j: String) {
        let d = UserDefaults.standard
        if j == "end" { d.removeObject(forKey: liveKey) } else { d.set(j, forKey: liveKey) }
        // l'écran verrouillé suit même si l'app est en arrière-plan (elle seule peut le faire démarrer, au premier plan)
        if #available(iOS 16.2, *) { LiveMatch.fromWatch(j) }
        DispatchQueue.main.async { NotificationCenter.default.post(name: WatchLink.liveArrived, object: nil) }
    }
    func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
        // 3.47 : un match envoyé en direct quand l'iPhone est joignable (plus rapide que la file d'attente du système)
        if let j = message["match"] as? String { store(j); replyHandler(["ok": 1]); return }
        // La montre demande le contexte (premier lancement)
        if message["hello"] != nil, let j = lastJson { replyHandler(["json": j]) } else { replyHandler([:]) }
    }
}


// MARK: - 4.62 : match en direct sur l'écran verrouillé (Live Activity)
// Même structure que dans MonteeWidgets.swift (le widget la lit par son nom) : à garder identiques.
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

private struct LivePayload: Decodable {
    var opp: String?
    var rank: String?
    var title: String?
    var me: [Int]?
    var him: [Int]?
    var cur: Int?
    var serveMe: Bool?
    var setLab: String?
    var tip: String?
    var over: Bool?
}

@available(iOS 16.2, *)
enum LiveMatch {
    static func set(_ json: String) {
        guard ActivityAuthorizationInfo().areActivitiesEnabled,
              let data = json.data(using: .utf8),
              let p = try? JSONDecoder().decode(LivePayload.self, from: data) else { return }
        let st = MonteeMatchAttributes.ContentState(me: p.me ?? [], him: p.him ?? [], cur: p.cur ?? 0, serveMe: p.serveMe ?? true,
                                                    setLab: p.setLab ?? "", tip: p.tip ?? "", over: p.over ?? false)
        let content = ActivityContent(state: st, staleDate: Date().addingTimeInterval(4 * 3600))
        // 4.182.3 (Yann, 18/12 : « un match terminé et même supprimé laisse une activité en direct dans ma dynamic island ») :
        // match fini = la carte garde le score final 15 min puis iOS la retire, sans attendre que l'app ou la montre l'arrête ;
        // et un score final ne pose jamais de nouvelle carte.
        if st.over {
            Task { for a in Activity<MonteeMatchAttributes>.activities where a.activityState == .active { await a.end(content, dismissalPolicy: .after(Date().addingTimeInterval(15 * 60))) } }
            return
        }
        if let a = Activity<MonteeMatchAttributes>.activities.first(where: { $0.activityState == .active }) {
            Task { await a.update(content) }
        } else {
            DayMatch.end() // 4.167 : le score prend la place du jour de match
            let at = MonteeMatchAttributes(opp: p.opp ?? "", rank: p.rank ?? "", title: p.title ?? "Match en direct")
            _ = try? Activity<MonteeMatchAttributes>.request(attributes: at, content: content, pushType: nil)
        }
    }
    /// 4.83 : le match compté sur la montre (« la » = le contenu préparé par la montre ; « end » = plus de match en cours)
    static func fromWatch(_ j: String) {
        if j == "end" {
            Task { for a in Activity<MonteeMatchAttributes>.activities where a.attributes.title == watchTitle { await a.end(nil, dismissalPolicy: .after(Date().addingTimeInterval(15 * 60))) } }
            return
        }
        guard let d = j.data(using: .utf8), let o = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any],
              let la = o["la"], let d2 = try? JSONSerialization.data(withJSONObject: la), let s = String(data: d2, encoding: .utf8) else { return }
        set(s)
    }
    static let watchTitle = "En direct de ta montre"
    static func end() {
        Task {
            for a in Activity<MonteeMatchAttributes>.activities {
                await a.end(nil, dismissalPolicy: .immediate)
            }
        }
    }
}

// MARK: - 4.167 : le jour de match sur l'écran verrouillé
// Même structure que dans MonteeWidgets.swift : à garder identiques.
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

private struct DayPayload: Decodable {
    var k: String?
    var opp: String?
    var rank: String?
    var sub: String?
    var hour: String?
    var warm: String?
    var at: Double?
    var tip: String?
}

@available(iOS 16.2, *)
enum DayMatch {
    static func set(_ json: String) {
        guard ActivityAuthorizationInfo().areActivitiesEnabled,
              let data = json.data(using: .utf8),
              let p = try? JSONDecoder().decode(DayPayload.self, from: data), let ms = p.at else { return }
        let match = Date(timeIntervalSince1970: ms / 1000)
        // À l'heure du match, iOS redessine la carte d'elle-même en « C'est l'heure »
        let content = ActivityContent(state: MonteeDayAttributes.ContentState(tip: p.tip ?? ""), staleDate: match)
        let cur = Activity<MonteeDayAttributes>.activities.filter { $0.activityState == .active }
        if let a = cur.first, a.attributes.match == match, a.attributes.opp == (p.opp ?? "") {
            Task { await a.update(content) }
            return
        }
        Task {
            for a in cur { await a.end(nil, dismissalPolicy: .immediate) } // un autre match (heure ou adversaire changés)
            if !Activity<MonteeMatchAttributes>.activities.filter({ $0.activityState == .active }).isEmpty { return } // le score est déjà là
            let at = MonteeDayAttributes(opp: p.opp ?? "", rank: p.rank ?? "", sub: p.sub ?? "", hour: p.hour ?? "", warm: p.warm ?? "",
                                         start: Date(), match: match)
            _ = try? Activity<MonteeDayAttributes>.request(attributes: at, content: content, pushType: nil)
        }
    }
    static func end() {
        Task {
            for a in Activity<MonteeDayAttributes>.activities {
                await a.end(nil, dismissalPolicy: .immediate)
            }
        }
    }
}

// MARK: - 4.78.0 (Yann, 2/12) : le sélecteur NATIF de date et d'heure
// Une feuille d'Apple : calendrier, interrupteur « Heure » (le jour sans l'heure reste possible), roue des heures par pas de 10 min.
extension TenupPlugin {
    @objc func pickWhen(_ call: CAPPluginCall) {
        let mode = call.getString("mode") ?? "datetime"
        DispatchQueue.main.async {
            let vc = NatPickerVC(mode: mode, date: call.getString("date") ?? "", time: call.getString("time") ?? "",
                                 minS: call.getString("min") ?? "", maxS: call.getString("max") ?? "",
                                 hMin: call.getInt("hMin") ?? 0, hMax: call.getInt("hMax") ?? (24 * 60 - 10),
                                 step: call.getInt("step") ?? 10, title: call.getString("title") ?? "") { ok, d, t in
                call.resolve(["ok": ok, "date": d, "time": t])
            }
            let nav = UINavigationController(rootViewController: vc)
            nav.overrideUserInterfaceStyle = (call.getBool("dark") ?? false) ? .dark : .light
            if let c = NatPickerVC.color(call.getString("tint") ?? "") { nav.view.tintColor = c }
            nav.modalPresentationStyle = .pageSheet
            if let sh = nav.sheetPresentationController {
                sh.detents = mode == "time" ? [.medium()] : [.large()]
                sh.prefersGrabberVisible = true
            }
            nav.presentationController?.delegate = vc
            guard let host = self.bridge?.viewController else { call.resolve(["ok": false, "date": "", "time": ""]); return }
            host.present(nav, animated: true)
        }
    }
}

final class NatPickerVC: UIViewController, UIAdaptivePresentationControllerDelegate {
    private let mode: String
    private let step: Int
    private let hMin: Int
    private let hMax: Int
    private let hadTime: Bool
    private let startDay: Date
    private let startMin: Int
    private let minDay: Date?
    private let maxDay: Date?
    private let onEnd: (Bool, String, String) -> Void
    private let datePk = UIDatePicker()
    private let timePk = UIDatePicker()
    private let sw = UISwitch()
    private let stack = UIStackView()
    private var ended = false

    private static let fmt: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.calendar = Calendar(identifier: .gregorian)
        f.timeZone = TimeZone.current
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()

    static func day(_ s: String) -> Date? {
        guard s.count >= 10 else { return nil }
        return fmt.date(from: String(s.prefix(10)))
    }

    static func color(_ hex: String) -> UIColor? {
        let h = hex.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: "#", with: "")
        guard h.count == 6, let v = UInt32(h, radix: 16) else { return nil }
        return UIColor(red: CGFloat((v >> 16) & 255) / 255, green: CGFloat((v >> 8) & 255) / 255, blue: CGFloat(v & 255) / 255, alpha: 1)
    }

    init(mode: String, date: String, time: String, minS: String, maxS: String, hMin: Int, hMax: Int, step: Int, title: String,
         onEnd: @escaping (Bool, String, String) -> Void) {
        let st = Swift.max(1, Swift.min(30, step))
        self.mode = mode
        self.step = st
        self.hMin = hMin
        self.hMax = Swift.max(hMin, hMax)
        self.onEnd = onEnd
        let mnDay = NatPickerVC.day(minS)
        self.minDay = mnDay
        self.maxDay = NatPickerVC.day(maxS)
        var d = NatPickerVC.day(date) ?? Calendar.current.startOfDay(for: Date())
        if let mn = mnDay, d < mn { d = mn }
        self.startDay = d
        let p = time.split(separator: ":").compactMap { Int($0) }
        self.hadTime = p.count >= 2 || date.isEmpty
        var m = p.count >= 2 ? p[0] * 60 + p[1] : 18 * 60
        m = Int((Double(m) / Double(st)).rounded()) * st
        self.startMin = Swift.min(Swift.max(m, hMin), Swift.max(hMin, hMax))
        super.init(nibName: nil, bundle: nil)
        self.title = !title.isEmpty ? title : (mode == "time" ? "Heure" : mode == "date" ? "Date" : "Date et heure")
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) non utilisé") }

    private func timeOfDay(_ minutes: Int) -> Date {
        let base = Calendar.current.startOfDay(for: Date())
        return Calendar.current.date(bySettingHour: minutes / 60, minute: minutes % 60, second: 0, of: base) ?? base
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemGroupedBackground
        navigationItem.leftBarButtonItem = UIBarButtonItem(barButtonSystemItem: .cancel, target: self, action: #selector(cancelTap))
        navigationItem.rightBarButtonItem = UIBarButtonItem(title: "OK", style: .done, target: self, action: #selector(okTap))
        let fr = Locale(identifier: "fr_FR")
        var cal = Calendar(identifier: .gregorian)
        cal.locale = fr
        cal.firstWeekday = 2

        let scroll = UIScrollView()
        scroll.translatesAutoresizingMaskIntoConstraints = false
        stack.translatesAutoresizingMaskIntoConstraints = false
        stack.axis = .vertical
        stack.spacing = 8
        view.addSubview(scroll)
        scroll.addSubview(stack)
        NSLayoutConstraint.activate([
            scroll.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            scroll.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            scroll.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            scroll.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            stack.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor, constant: 8),
            stack.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor, constant: -24),
            stack.leadingAnchor.constraint(equalTo: scroll.frameLayoutGuide.leadingAnchor, constant: 16),
            stack.trailingAnchor.constraint(equalTo: scroll.frameLayoutGuide.trailingAnchor, constant: -16)
        ])

        if mode != "time" {
            datePk.datePickerMode = .date
            datePk.preferredDatePickerStyle = .inline
            datePk.locale = fr
            datePk.calendar = cal
            datePk.minimumDate = minDay
            datePk.maximumDate = maxDay
            datePk.date = startDay
            stack.addArrangedSubview(datePk)
        }
        if mode == "datetime" {
            let row = UIStackView()
            row.axis = .horizontal
            row.alignment = .center
            row.isLayoutMarginsRelativeArrangement = true
            row.layoutMargins = UIEdgeInsets(top: 8, left: 4, bottom: 8, right: 4)
            let lb = UILabel()
            lb.text = "Heure"
            lb.font = UIFont.preferredFont(forTextStyle: .body)
            sw.isOn = hadTime
            sw.addTarget(self, action: #selector(swChanged), for: .valueChanged)
            row.addArrangedSubview(lb)
            row.addArrangedSubview(sw)
            stack.addArrangedSubview(row)
        }
        if mode != "date" {
            timePk.datePickerMode = .time
            timePk.preferredDatePickerStyle = .wheels
            timePk.locale = fr
            timePk.minuteInterval = step
            timePk.minimumDate = timeOfDay(hMin)
            timePk.maximumDate = timeOfDay(hMax)
            timePk.date = timeOfDay(startMin)
            timePk.isHidden = mode == "datetime" && !hadTime
            stack.addArrangedSubview(timePk)
        }
    }

    @objc private func swChanged() {
        UISelectionFeedbackGenerator().selectionChanged()
        UIView.animate(withDuration: 0.25) { self.timePk.isHidden = !self.sw.isOn }
    }

    @objc private func cancelTap() {
        finish(false, "", "")
        dismiss(animated: true)
    }

    @objc private func okTap() {
        var d = ""
        var t = ""
        if mode != "time" { d = NatPickerVC.fmt.string(from: datePk.date) }
        if mode == "time" || (mode == "datetime" && sw.isOn) {
            let c = Calendar.current.dateComponents([.hour, .minute], from: timePk.date)
            var m = (c.hour ?? 0) * 60 + (c.minute ?? 0)
            m = Int((Double(m) / Double(step)).rounded()) * step
            m = Swift.min(Swift.max(m, hMin), hMax)
            t = String(format: "%02d:%02d", m / 60, m % 60)
        }
        finish(true, d, t)
        dismiss(animated: true)
    }

    private func finish(_ ok: Bool, _ d: String, _ t: String) {
        if ended { return }
        ended = true
        onEnd(ok, d, t)
    }

    func presentationControllerDidDismiss(_ presentationController: UIPresentationController) { finish(false, "", "") }
}


// MARK: - 4.89.0 (Yann, 4/12) : lire le texte d'une capture (votes d'un sondage WhatsApp), SUR le téléphone (Vision d'Apple, sans serveur)
// Renvoie les lignes avec leur cadre en proportion de l'image, origine en haut à gauche : { lines: [{ t, x, y, w, h }], W, H }
extension TenupPlugin {
    @objc func readText(_ call: CAPPluginCall) {
        let b64 = call.getString("base64") ?? ""
        guard let data = Data(base64Encoded: b64, options: .ignoreUnknownCharacters), let img = UIImage(data: data), let cg = img.cgImage else {
            call.reject("image"); return
        }
        let req = VNRecognizeTextRequest { request, error in
            if let error = error { call.reject("ocr", nil, error); return }
            var out: [[String: Any]] = []
            for case let obs as VNRecognizedTextObservation in (request.results ?? []) {
                guard let best = obs.topCandidates(1).first else { continue }
                let b = obs.boundingBox
                out.append(["t": best.string, "x": Double(b.origin.x), "y": Double(1 - b.origin.y - b.size.height), "w": Double(b.size.width), "h": Double(b.size.height)])
            }
            call.resolve(["lines": out, "W": cg.width, "H": cg.height])
        }
        req.recognitionLevel = .accurate
        req.usesLanguageCorrection = false
        req.recognitionLanguages = ["fr-FR", "en-US"]
        DispatchQueue.global(qos: .userInitiated).async {
            do { try VNImageRequestHandler(cgImage: cg, orientation: .up, options: [:]).perform([req]) }
            catch { call.reject("ocr", nil, error) }
        }
    }
}


// MARK: - 4.167.0 (Yann, 16/12, maquette validée) : Siri, Centre de contrôle, écran verrouillé, bouton Action
// Les réponses sont préparées par la page dans le fichier des widgets (siriData dans app.js, même calcul que l'accueil) :
// ici on les lit seulement. Les lancements passent par le chemin unique des liens (montee://open/lancer/…, openLink).
// Apple exige le nom de l'app dans chaque phrase ; « Montee » sans accent est déclaré en synonyme (INAlternativeAppNames).

enum MonteeSiri {
    static func part(_ k: String) -> [String: Any]? {
        guard let dir = MonteeWidgetsShared.dir, let raw = try? Data(contentsOf: dir.appendingPathComponent("data.json")),
              let obj = try? JSONSerialization.jsonObject(with: raw) as? [String: Any],
              let s = obj["siri"] as? [String: Any] else { return nil }
        return s[k] as? [String: Any]
    }
    static func go(_ path: String) {
        MonteeStore.action = "montee://open/" + path
        NotificationCenter.default.post(name: .monteeWidgetAction, object: nil)
    }
}

@available(iOS 16.0, *)
struct MonteeSiriCard: View {
    let title: String
    let text: String
    let pct: Int?
    var body: some View {
        VStack(alignment: .leading, spacing: 9) {
            HStack(spacing: 10) {
                Image("ace").resizable().scaledToFit().frame(width: 42, height: 42)
                Text(title).font(.system(size: 18, weight: .heavy)).fixedSize(horizontal: false, vertical: true)
            }
            if let p = pct {
                ProgressView(value: Double(min(max(p, 0), 100)), total: 100).tint(Color(red: 0.24, green: 0.60, blue: 0.42))
            }
            if !text.isEmpty {
                Text(text).font(.system(size: 14, weight: .medium)).foregroundColor(.secondary).fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(14)
    }
}

@available(iOS 16.0, *)
struct MonteeRankIntent: AppIntent {
    static var title: LocalizedStringResource = "Mon classement"
    static var description = IntentDescription("Ton classement du jour et ce qu'il te manque pour monter.")
    func perform() async throws -> some IntentResult & ProvidesDialog & ShowsSnippetView {
        let k = MonteeSiri.part("rank")
        let t = (k?["t"] as? String) ?? "Ouvre Montée une fois, et je te dirai où tu en es."
        let x = (k?["x"] as? String) ?? ""
        let p = (k?["pct"] as? NSNumber)?.intValue
        let say = x.isEmpty ? t : t + ". " + x
        return .result(dialog: "\(say)", view: MonteeSiriCard(title: t, text: x, pct: p))
    }
}

@available(iOS 16.0, *)
struct MonteeNextMatchIntent: AppIntent {
    static var title: LocalizedStringResource = "Mon prochain match"
    static var description = IntentDescription("Ton prochain adversaire, l'heure et tes chances.")
    func perform() async throws -> some IntentResult & ProvidesDialog & ShowsSnippetView {
        let m = MonteeSiri.part("match")
        let t = (m?["t"] as? String) ?? "Pas de match prévu"
        let x = (m?["x"] as? String) ?? ""
        let say = x.isEmpty ? t : t + ". " + x
        return .result(dialog: "\(say)", view: MonteeSiriCard(title: t, text: x, pct: nil))
    }
}

@available(iOS 16.0, *)
struct MonteeLaunchMatchIntent: AppIntent {
    static var title: LocalizedStringResource = "Lancer un match"
    static var description = IntentDescription("Montée prête à compter les points, sur ta montre si elle est là.")
    static var openAppWhenRun: Bool = true
    @MainActor func perform() async throws -> some IntentResult { MonteeSiri.go("lancer/match"); return .result() }
}

@available(iOS 16.0, *)
struct MonteeLaunchTrainIntent: AppIntent {
    static var title: LocalizedStringResource = "Lancer un entraînement"
    static var description = IntentDescription("Un entraînement libre sur ta montre.")
    static var openAppWhenRun: Bool = true
    @MainActor func perform() async throws -> some IntentResult { MonteeSiri.go("lancer/entrainement"); return .result() }
}

@available(iOS 16.0, *)
struct MonteeLaunchSeanceIntent: AppIntent {
    static var title: LocalizedStringResource = "Lancer la séance du jour"
    static var description = IntentDescription("La séance du jour de Montée, sur ta montre si elle est là.")
    static var openAppWhenRun: Bool = true
    @MainActor func perform() async throws -> some IntentResult { MonteeSiri.go("lancer/seance"); return .result() }
}

/// Bouton « Mon classement » du Centre de contrôle (iOS 18) : ouvre l'accueil. Même type déclaré dans MonteeWidgets.swift.
@available(iOS 16.0, *)
struct MonteeOpenRankIntent: AppIntent {
    static var title: LocalizedStringResource = "Ouvrir mon classement"
    static var openAppWhenRun: Bool = true
    @MainActor func perform() async throws -> some IntentResult { MonteeSiri.go("accueil"); return .result() }
}

@available(iOS 16.0, *)
struct MonteeShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: MonteeRankIntent(), phrases: [
            "Quel est mon classement de tennis sur \(.applicationName)",
            "Quel est mon classement sur \(.applicationName)",
            "Mon classement sur \(.applicationName)",
            "Mon classement \(.applicationName)",
            "Combien il me manque pour monter sur \(.applicationName)"
        ])
        AppShortcut(intent: MonteeNextMatchIntent(), phrases: [
            "C'est quand mon prochain match sur \(.applicationName)",
            "Quel est mon prochain match sur \(.applicationName)",
            "Mon prochain match sur \(.applicationName)",
            "Mon prochain match \(.applicationName)"
        ])
        AppShortcut(intent: MonteeLaunchMatchIntent(), phrases: [
            "Lance un match de tennis sur \(.applicationName)",
            "Lance un match sur \(.applicationName)",
            "Lance le score sur \(.applicationName)",
            "Compte les points sur \(.applicationName)"
        ])
        AppShortcut(intent: MonteeLaunchTrainIntent(), phrases: [
            "Lance un entraînement sur \(.applicationName)",
            "Lance un entraînement de tennis sur \(.applicationName)"
        ])
        AppShortcut(intent: MonteeLaunchSeanceIntent(), phrases: [
            "Lance la séance du jour sur \(.applicationName)",
            "Ma séance du jour sur \(.applicationName)"
        ])
    }
}
#if canImport(FoundationModels)
// 4.167.0 : ce que l'IA lit dans la phrase (vide = pas dit). Les chiffres, eux, sont toujours calculés par l'app.
@available(iOS 26.0, *)
@Generable
struct AceLecture {
    @Guide(description: "Le sujet principal", .anyOf(["match passé", "adversaire", "statistique", "jour ou heure", "mental", "technique", "service", "prochain match", "autre"]))
    var sujet: String
    @Guide(description: "Le nom de famille de l'adversaire cité, sinon vide")
    var adversaire: String
    @Guide(description: "Le jour de la semaine cité (lundi à dimanche), sinon vide")
    var jour: String
    @Guide(description: "Le moment de la journée cité (matin, midi, soir), sinon vide")
    var moment: String
    @Guide(description: "Le coup ou la zone du joueur qui parle : revers, coup droit, service, retour, filet, sinon vide")
    var cote: String
    @Guide(description: "Le score ou la situation de score citée, par exemple 5-3 ou balle de set, sinon vide")
    var score: String
    @Guide(description: "L'émotion ou l'état du joueur : crispé, stressé, fatigué, énervé, confiant, sinon vide")
    var emotion: String
    @Guide(description: "Ce qu'il veut", .anyOf(["comprendre", "conseil", "chiffre"]))
    var veut: String
}
#endif
