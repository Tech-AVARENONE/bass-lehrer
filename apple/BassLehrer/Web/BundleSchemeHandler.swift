import Foundation
import UniformTypeIdentifiers
import WebKit

/// Liefert die Web-App aus dem App-Paket unter einer eigenen Adresse aus:
/// `basslehrer://localhost/index.html`.
///
/// Warum nicht einfach `file://`? Die Web-App nutzt JavaScript-Module (`<script type="module">`).
/// Die lädt WebKit von `file://` nicht zuverlässig. Über ein eigenes Schema mit richtigem
/// MIME-Typ klappt das, `localStorage` bleibt zwischen Starts erhalten, und die Seite gilt als
/// „sicherer Kontext“, sodass der Audio-Eingang (getUserMedia) erlaubt ist.
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "basslehrer"
    static let host = "localhost"
    static var startURL: URL { URL(string: "\(scheme)://\(host)/index.html")! }

    /// Ordner „Web“ im App-Paket. Er wird beim Bauen vom Skript
    /// „Web-App ins App-Paket kopieren“ aus dem Repo befüllt.
    static var webRoot: URL? {
        Bundle.main.resourceURL?.appendingPathComponent("Web", isDirectory: true)
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url, let root = Self.webRoot?.standardizedFileURL else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }
        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        let fileURL = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL

        // Nur Dateien innerhalb des Web-Ordners ausliefern.
        guard fileURL.path.hasPrefix(root.path + "/"),
              let data = try? Data(contentsOf: fileURL) else {
            let body = Data("Nicht gefunden: \(path)".utf8)
            let response = HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1",
                                           headerFields: ["Content-Type": "text/plain; charset=utf-8",
                                                          "Content-Length": "\(body.count)"])!
            urlSchemeTask.didReceive(response)
            urlSchemeTask.didReceive(body)
            urlSchemeTask.didFinish()
            return
        }

        let headers = [
            "Content-Type": Self.mimeType(for: fileURL),
            "Content-Length": "\(data.count)",
            "Cache-Control": "no-cache",
            "Access-Control-Allow-Origin": "*",
        ]
        let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!
        urlSchemeTask.didReceive(response)
        urlSchemeTask.didReceive(data)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        // Alles wird synchron geliefert, es gibt nichts abzubrechen.
    }

    static func mimeType(for url: URL) -> String {
        switch url.pathExtension.lowercased() {
        case "html", "htm": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "webmanifest": return "application/manifest+json"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "wasm": return "application/wasm"
        case "woff": return "font/woff"
        case "woff2": return "font/woff2"
        case "otf": return "font/otf"
        case "ttf": return "font/ttf"
        case "sf2": return "audio/sf2"
        case "mp3": return "audio/mpeg"
        case "mp4": return "video/mp4"
        default:
            return UTType(filenameExtension: url.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        }
    }
}
