import SwiftUI

/// Hauptfenster: links/oben die Web-App, rechts der Coach (als Seitenleiste, auf dem iPhone als Blatt).
struct ContentView: View {
    @StateObject private var web = WebController()
    @StateObject private var coach = CoachModel()
    @State private var showCoach = false

    var body: some View {
        NavigationStack {
            WebContainer(controller: web)
                #if os(iOS)
                .ignoresSafeArea(edges: .bottom)
                .navigationBarTitleDisplayMode(.inline)
                #endif
                .navigationTitle("Bass-Lehrer")
                .overlay(alignment: .bottom) {
                    if let tip = coach.toast {
                        CoachToast(text: tip, isThinking: coach.isFeedbackWorking) {
                            showCoach = true
                            coach.toast = nil
                        } onClose: {
                            coach.toast = nil
                        }
                        .padding()
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                    }
                }
                .animation(.easeInOut(duration: 0.25), value: coach.toast)
                .inspector(isPresented: $showCoach) {
                    CoachPanel(coach: coach) { route in
                        web.open(route: route)
                        #if os(iOS)
                        // Auf schmalen Bildschirmen verdeckt das Blatt die Übung: schließen.
                        if UIDevice.current.userInterfaceIdiom == .phone { showCoach = false }
                        #endif
                    }
                    .inspectorColumnWidth(min: 300, ideal: 380, max: 520)
                }
                .toolbar {
                    ToolbarItem(placement: .primaryAction) {
                        Button {
                            showCoach.toggle()
                        } label: {
                            Label("Coach", systemImage: "graduationcap")
                        }
                        .help("Dein Coach: Feedback, Tagesplan und Fragen")
                        .keyboardShortcut("k", modifiers: .command)
                    }
                }
        }
        .onAppear { web.coach = coach }
    }
}

/// Kurze Meldung des Coaches nach einer Übung, unten über der Web-App.
struct CoachToast: View {
    let text: String
    let isThinking: Bool
    let onOpen: () -> Void
    let onClose: () -> Void

    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            Image(systemName: "graduationcap.fill")
                .font(.title2)
                .foregroundStyle(.tint)
            VStack(alignment: .leading, spacing: 4) {
                Text("Coach").font(.caption).foregroundStyle(.secondary)
                if isThinking && text.isEmpty {
                    ProgressView().controlSize(.small)
                } else {
                    Text(text).font(.callout).fixedSize(horizontal: false, vertical: true)
                }
            }
            Spacer(minLength: 8)
            Button("Mehr", action: onOpen).buttonStyle(.borderless)
            Button(action: onClose) { Image(systemName: "xmark") }
                .buttonStyle(.borderless)
                .accessibilityLabel("Schließen")
        }
        .padding(14)
        .frame(maxWidth: 620)
        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 14))
        .shadow(radius: 8, y: 2)
    }
}
