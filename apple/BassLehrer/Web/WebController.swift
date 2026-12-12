import SwiftUI
import WebKit
#if os(macOS)
import AppKit
#else
import UIKit
#endif

/// Besitzt den WKWebView mit der Web-App und kümmert sich um alles, was ein Browser sonst
/// selbst erledigt: Mikrofon-Freigabe, Dialoge (confirm/alert), Datei-Auswahl, Downloads
/// (Sicherung, Aufnahmen) und externe Links.
@MainActor
final class WebController: NSObject, ObservableObject {
    let webView: WKWebView
    weak var coach: CoachModel?

    #if os(iOS)
    private var downloadURLs: [ObjectIdentifier: URL] = [:]
    #endif

    override init() {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: BundleSchemeHandler.scheme)
        config.websiteDataStore = .default()   // localStorage bleibt erhalten
        config.mediaTypesRequiringUserActionForPlayback = []
        #if os(iOS)
        config.allowsInlineMediaPlayback = true
        #endif

        let controller = WKUserContentController()
        controller.addUserScript(WKUserScript(source: BridgeScript.source,
                                              injectionTime: .atDocumentStart,
                                              forMainFrameOnly: true))
        config.userContentController = controller

        webView = WKWebView(frame: .zero, configuration: config)
        super.init()

        controller.add(WeakMessageHandler(self), name: BridgeScript.handlerName)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        #if DEBUG
        webView.isInspectable = true  // Safari → Entwickler → Bass-Lehrer
        #endif
        #if os(macOS)
        webView.setValue(false, forKey: "drawsBackground")
        #else
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 0.08, green: 0.09, blue: 0.11, alpha: 1)
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        #endif

        if BundleSchemeHandler.webRoot.map({ FileManager.default.fileExists(atPath: $0.appendingPathComponent("index.html").path) }) == true {
            webView.load(URLRequest(url: BundleSchemeHandler.startURL))
        } else {
            webView.loadHTMLString("""
                <body style="font-family:-apple-system;padding:2em;color:#eee;background:#14161c">
                <h2>Web-App fehlt im App-Paket</h2>
                <p>Der Ordner „Web“ wurde beim Bauen nicht befüllt. Prüfe in Xcode unter
                <b>Target → Build Phases</b>, ob der Schritt „Web-App ins App-Paket kopieren“ vorhanden ist,
                und baue mit ⌘B neu.</p></body>
                """, baseURL: nil)
        }
    }

    /// Öffnet eine Seite der Web-App, z. B. `#lektion/g3`.
    func open(route: String) {
        let hash = route.hasPrefix("#") ? route : "#" + route
        let js = "location.hash = \(Self.jsString(hash));"
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    static func jsString(_ s: String) -> String {
        let data = (try? JSONSerialization.data(withJSONObject: [s])) ?? Data("[\"\"]".utf8)
        let arr = String(decoding: data, as: UTF8.self)
        return String(arr.dropFirst().dropLast())
    }

    fileprivate func handle(message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let type = body["type"] as? String else { return }
        let payload = body["payload"] as? String ?? ""
        switch type {
        case "progress": coach?.updateProgress(json: payload)
        case "catalog": coach?.updateCatalog(json: payload)
        case "attempt": coach?.handleAttempt(json: payload)
        case "route": coach?.currentRoute = payload
        case "log": print("[Web] \(payload)")
        default: break
        }
    }

    // MARK: Hilfen für Dialoge

    #if os(iOS)
    private var presenter: UIViewController? {
        var vc = webView.window?.rootViewController
        while let presented = vc?.presentedViewController { vc = presented }
        return vc
    }
    #endif
}

/// Verhindert einen Speicher-Kreislauf zwischen WKUserContentController und WebController.
private final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    weak var target: WebController?
    init(_ target: WebController) { self.target = target }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        MainActor.assumeIsolated {
            target?.handle(message: message)
        }
    }
}

// MARK: - Navigation, externe Links, Downloads

extension WebController: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 preferences: WKWebpagePreferences) async -> (WKNavigationActionPolicy, WKWebpagePreferences) {
        if navigationAction.shouldPerformDownload { return (.download, preferences) }
        guard let url = navigationAction.request.url else { return (.allow, preferences) }
        let scheme = url.scheme?.lowercased() ?? ""
        if scheme == BundleSchemeHandler.scheme || scheme == "about" || scheme == "blob" || scheme == "data" {
            return (.allow, preferences)
        }
        // http(s), mailto … im Standard-Browser bzw. der passenden App öffnen.
        #if os(macOS)
        NSWorkspace.shared.open(url)
        #else
        _ = await UIApplication.shared.open(url)
        #endif
        return (.cancel, preferences)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse) async -> WKNavigationResponsePolicy {
        navigationResponse.canShowMIMEType ? .allow : .download
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }
}

extension WebController: WKDownloadDelegate {
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                  suggestedFilename: String) async -> URL? {
        #if os(macOS)
        let panel = NSSavePanel()
        panel.nameFieldStringValue = suggestedFilename
        panel.canCreateDirectories = true
        let result = await panel.begin()
        guard result == .OK, let url = panel.url else { return nil }
        try? FileManager.default.removeItem(at: url)   // WebKit überschreibt nicht selbst
        return url
        #else
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let url = dir.appendingPathComponent(suggestedFilename)
        downloadURLs[ObjectIdentifier(download)] = url
        return url
        #endif
    }

    func downloadDidFinish(_ download: WKDownload) {
        #if os(iOS)
        guard let url = downloadURLs.removeValue(forKey: ObjectIdentifier(download)) else { return }
        // In „Dateien“ sichern lassen.
        let picker = UIDocumentPickerViewController(forExporting: [url], asCopy: true)
        presenter?.present(picker, animated: true)
        #endif
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        print("[Download] fehlgeschlagen: \(error.localizedDescription)")
    }
}

// MARK: - Mikrofon, Dialoge, Datei-Auswahl

extension WebController: WKUIDelegate {
    /// Audio-Eingang: Die eigentliche Erlaubnis fragt macOS/iPadOS beim ersten Mal selbst ab
    /// (Text aus NSMicrophoneUsageDescription). Hier sagen wir nur: Die Web-App darf.
    /// Swift-Name der async-Variante laut SDK: decideMediaCapturePermissionsFor/initiatedBy.
    func webView(_ webView: WKWebView, decideMediaCapturePermissionsFor origin: WKSecurityOrigin,
                 initiatedBy frame: WKFrameInfo, type: WKMediaCaptureType) async -> WKPermissionDecision {
        origin.protocol == BundleSchemeHandler.scheme ? .grant : .deny
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo) async {
        _ = await ask(message, cancel: nil)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo) async -> Bool {
        await ask(message, cancel: "Abbrechen")
    }

    #if os(macOS)
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo) async -> [URL]? {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = false
        panel.canChooseFiles = true
        let result = await panel.begin()
        return result == .OK ? panel.urls : nil
    }
    #endif

    private func ask(_ message: String, cancel: String?) async -> Bool {
        #if os(macOS)
        let alert = NSAlert()
        alert.messageText = message
        alert.addButton(withTitle: "OK")
        if let cancel { alert.addButton(withTitle: cancel) }
        return alert.runModal() == .alertFirstButtonReturn
        #else
        guard let presenter else { return cancel == nil }
        return await withCheckedContinuation { cont in
            let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in cont.resume(returning: true) })
            if let cancel {
                alert.addAction(UIAlertAction(title: cancel, style: .cancel) { _ in cont.resume(returning: false) })
            }
            presenter.present(alert, animated: true)
        }
        #endif
    }
}

// MARK: - SwiftUI-Anbindung

#if os(macOS)
struct WebContainer: NSViewRepresentable {
    let controller: WebController
    func makeNSView(context: Context) -> WKWebView { controller.webView }
    func updateNSView(_ nsView: WKWebView, context: Context) {}
}
#else
struct WebContainer: UIViewRepresentable {
    let controller: WebController
    func makeUIView(context: Context) -> WKWebView { controller.webView }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
#endif
