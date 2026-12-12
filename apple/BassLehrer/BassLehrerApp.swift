// Einstiegspunkt der Mac- und iPad-App.
//
// Die App ist eine „Hülle“: Sie zeigt die bestehende Web-App (index.html, js/, css/ …)
// in einem WKWebView an und ergänzt sie um einen nativen Coach, der – wenn verfügbar –
// Apple Intelligence (Foundation Models, auf dem Gerät) nutzt.

import SwiftUI

@main
struct BassLehrerApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
                #if os(macOS)
                .frame(minWidth: 900, minHeight: 600)
                #endif
        }
        #if os(macOS)
        .defaultSize(width: 1280, height: 860)
        #endif
    }
}
