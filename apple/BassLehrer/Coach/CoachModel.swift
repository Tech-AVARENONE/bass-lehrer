import Foundation
import SwiftUI

/// Der Coach: bekommt Lernstand und Übungsversuche aus der Web-App und antwortet darauf
/// wie ein Lehrer – mit Apple Intelligence, wenn verfügbar, sonst mit festen Regeln.
@MainActor
final class CoachModel: ObservableObject {

    struct ChatMessage: Identifiable, Equatable {
        let id = UUID()
        var fromUser: Bool
        var text: String
    }

    // Was die Web-App meldet
    @Published private(set) var progress = ProgressSnapshot.empty
    @Published private(set) var catalog = Catalog.empty
    @Published private(set) var attempts: [Attempt] = []
    @Published var currentRoute = ""

    // Was der Coach anzeigt
    @Published private(set) var status = AppleIntelligence.status
    @Published private(set) var lastAttempt: Attempt?
    @Published private(set) var feedbackText = ""
    @Published private(set) var isFeedbackWorking = false
    @Published private(set) var plan: [CoachContext.PlanItem] = []
    @Published private(set) var planComment = ""
    @Published private(set) var isPlanWorking = false
    @Published var planMinutes: Int = 30
    @Published private(set) var chat: [ChatMessage] = []
    @Published private(set) var isChatWorking = false
    @Published var toast: String?

    /// Nach jeder Übung kurz melden (unten eingeblendet).
    @Published var autoFeedback: Bool = UserDefaults.standard.object(forKey: "coach.autoFeedback") as? Bool ?? true {
        didSet { UserDefaults.standard.set(autoFeedback, forKey: "coach.autoFeedback") }
    }

    private let chatSession = CoachChat(instructions: CoachModel.chatInstructions)
    private var feedbackTask: Task<Void, Never>?
    nonisolated private static let attemptsKey = "coach.attempts"

    init() {
        if let data = UserDefaults.standard.data(forKey: Self.attemptsKey),
           let saved = try? JSONDecoder().decode([Attempt].self, from: data) {
            attempts = saved
            lastAttempt = saved.last
        }
    }

    var context: CoachContext { CoachContext(progress: progress, catalog: catalog, attempts: attempts) }

    func refreshStatus() { status = AppleIntelligence.status }

    // MARK: Eingänge aus der Web-App

    func updateProgress(json: String) {
        if let p = ProgressSnapshot.parse(json) {
            progress = p
            if planMinutes == 30, p.dailyGoalMin > 30 { planMinutes = min(45, p.dailyGoalMin) }
        }
    }

    func updateCatalog(json: String) {
        if let c = Catalog.parse(json) { catalog = c }
    }

    func handleAttempt(json: String) {
        guard let a = Attempt.parse(json) else { return }
        attempts.append(a)
        if attempts.count > 60 { attempts.removeFirst(attempts.count - 60) }
        if let data = try? JSONEncoder().encode(attempts) { UserDefaults.standard.set(data, forKey: Self.attemptsKey) }
        lastAttempt = a
        if autoFeedback { giveFeedback(on: a, showToast: true) }
    }

    // MARK: Feedback nach einer Übung

    func giveFeedback(on attempt: Attempt? = nil, showToast: Bool = false) {
        guard let a = attempt ?? lastAttempt else { return }
        feedbackTask?.cancel()
        refreshStatus()
        let ruleText = RuleCoach.feedback(for: a)

        guard status.available else {
            feedbackText = ruleText
            if showToast { toast = ruleText }
            return
        }

        isFeedbackWorking = true
        if showToast { toast = "" }
        let ctx = context
        let prompt = """
        Fakten zum Schüler:
        \(ctx.facts)

        Gerade beendet: \(a.summary(catalog: ctx.catalog)).
        Hinweise eines einfachen Regelsystems (nur als Anregung): \(ruleText)

        Gib jetzt Feedback zu genau diesem Versuch in höchstens drei kurzen Sätzen: \
        zuerst, was gut war, dann genau ein konkreter nächster Schritt (z. B. Tempo in BPM, Wiederholungen, worauf achten).
        """
        feedbackTask = Task {
            let text: String
            do {
                text = try await AppleIntelligence.respond(instructions: Self.teacherInstructions, prompt: prompt)
            } catch {
                text = ruleText
            }
            guard !Task.isCancelled else { return }
            feedbackText = text
            isFeedbackWorking = false
            if showToast, toast != nil { toast = text }
        }
    }

    // MARK: Tagesplan

    func makePlan() {
        refreshStatus()
        let ctx = context
        plan = ctx.plan(minutes: planMinutes)
        let ruleComment = RuleCoach.planComment(ctx)
        guard status.available else {
            planComment = ruleComment
            return
        }
        isPlanWorking = true
        planComment = ""
        let planText = plan.map { "• \($0.minutes) Min: \($0.title)" }.joined(separator: "\n")
        let prompt = """
        Fakten zum Schüler:
        \(ctx.facts)

        Der Übeplan für heute (\(planMinutes) Minuten) steht fest:
        \(planText)

        Schreib dazu einen kurzen Kommentar als Lehrer (höchstens vier Sätze): Warum diese Reihenfolge heute sinnvoll ist, \
        worauf er besonders achten soll (nutze die Fakten, z. B. Timing oder schwache Übungen) und ein ermutigender Schluss. \
        Wiederhole den Plan nicht als Liste.
        """
        Task {
            do {
                planComment = try await AppleIntelligence.respond(instructions: Self.teacherInstructions, prompt: prompt)
            } catch {
                planComment = ruleComment
            }
            isPlanWorking = false
        }
    }

    // MARK: Frag den Coach

    func ask(_ question: String) {
        let q = question.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty, !isChatWorking else { return }
        chat.append(ChatMessage(fromUser: true, text: q))
        refreshStatus()
        guard status.available else {
            chat.append(ChatMessage(fromUser: false, text: RuleCoach.answer(q)))
            return
        }
        isChatWorking = true
        let ctx = context
        let prompt = """
        (Aktueller Stand des Schülers, nur zur Orientierung:
        \(ctx.facts))

        Frage: \(q)
        """
        Task {
            let answer: String
            do {
                answer = try await chatSession.ask(prompt)
            } catch {
                answer = RuleCoach.answer(q)
            }
            chat.append(ChatMessage(fromUser: false, text: answer))
            isChatWorking = false
        }
    }

    func clearChat() {
        chat.removeAll()
        chatSession.reset()
    }

    // MARK: Anweisungen an das Modell

    nonisolated static let teacherInstructions = """
    Du bist der Coach in der App „Bass-Lehrer“: ein geduldiger, erfahrener E-Bass-Lehrer. \
    Dein Schüler ist Anfänger, kann noch keine Noten lesen und übt täglich 30 bis 45 Minuten \
    auf einem viersaitigen E-Bass (Saiten E, A, D, G). Er möchte später Funk, Soul, Jazz und Acid Jazz spielen.
    Regeln:
    - Antworte immer auf Deutsch und duze den Schüler.
    - Sei warm und ermutigend, aber ehrlich. Kein übertriebenes Lob.
    - Sei konkret: Tempo in BPM, Anzahl Wiederholungen, Minuten, Name der Lektion.
    - Nutze nur die Fakten aus der Nachricht. Erfinde keine Lektionen, Songs, Funktionen oder Zahlen.
    - Schreib kurz und ohne Überschriften. Kein Markdown.
    """

    nonisolated static let chatInstructions = teacherInstructions + """

    Du beantwortest jetzt Fragen zu Musiktheorie, Technik und zum Üben. Erkläre Fachbegriffe einfach, \
    mit einem Beispiel auf dem Bass (Saite und Bund). Höchstens sechs Sätze. \
    Wenn du etwas nicht sicher weißt, sag das.
    """
}
