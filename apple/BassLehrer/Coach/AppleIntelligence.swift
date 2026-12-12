import Foundation
#if canImport(FoundationModels)
import FoundationModels
#endif

/// Dünne Schicht um das Foundation-Models-Framework (Apple Intelligence, läuft auf dem Gerät).
/// Alles, was macOS/iPadOS 26 braucht, steckt hier. Der Rest der App bleibt auf älteren
/// Systemen lauffähig und nutzt dann den RuleCoach.
enum AppleIntelligence {

    struct Status: Equatable {
        var available: Bool
        var text: String
    }

    static var status: Status {
        #if canImport(FoundationModels)
        if #available(macOS 26.0, iOS 26.0, *) {
            switch SystemLanguageModel.default.availability {
            case .available:
                return Status(available: true, text: "Apple Intelligence ist aktiv. Der Coach läuft privat auf deinem Gerät.")
            case .unavailable(.deviceNotEligible):
                return Status(available: false, text: "Dieses Gerät unterstützt Apple Intelligence nicht. Der einfache Coach hilft trotzdem.")
            case .unavailable(.appleIntelligenceNotEnabled):
                return Status(available: false, text: "Apple Intelligence ist ausgeschaltet. Einschalten unter Systemeinstellungen → Apple Intelligence & Siri.")
            case .unavailable(.modelNotReady):
                return Status(available: false, text: "Das Apple-Modell wird noch geladen. Bis dahin hilft der einfache Coach.")
            @unknown default:
                return Status(available: false, text: "Apple Intelligence ist gerade nicht verfügbar.")
            }
        }
        return Status(available: false, text: "Apple Intelligence braucht macOS bzw. iPadOS 26. Bis dahin hilft der einfache Coach.")
        #else
        return Status(available: false, text: "Diese Version wurde ohne Apple Intelligence gebaut (Xcode 26 nötig). Der einfache Coach hilft trotzdem.")
        #endif
    }

    enum Failure: LocalizedError {
        case unavailable
        var errorDescription: String? { "Apple Intelligence ist nicht verfügbar." }
    }

    /// Eine einzelne Anfrage ohne Gedächtnis (Feedback, Tagesplan-Kommentar).
    static func respond(instructions: String, prompt: String) async throws -> String {
        #if canImport(FoundationModels)
        if #available(macOS 26.0, iOS 26.0, *) {
            let session = LanguageModelSession(instructions: instructions)
            let response = try await session.respond(to: prompt)
            return response.content.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        #endif
        throw Failure.unavailable
    }
}

/// Gespräch mit Gedächtnis für „Frag den Coach“. Läuft das kleine Kontextfenster des Modells
/// voll, beginnt das Gespräch automatisch neu.
final class CoachChat {
    private var session: AnyObject?
    private let instructions: String

    init(instructions: String) { self.instructions = instructions }

    func reset() { session = nil }

    func ask(_ prompt: String) async throws -> String {
        #if canImport(FoundationModels)
        if #available(macOS 26.0, iOS 26.0, *) {
            let s = (session as? LanguageModelSession) ?? LanguageModelSession(instructions: instructions)
            session = s
            do {
                let response = try await s.respond(to: prompt)
                return response.content.trimmingCharacters(in: .whitespacesAndNewlines)
            } catch {
                // Meist: Kontextfenster voll. Mit frischem Gespräch einmal neu versuchen.
                let fresh = LanguageModelSession(instructions: instructions)
                session = fresh
                let response = try await fresh.respond(to: prompt)
                return response.content.trimmingCharacters(in: .whitespacesAndNewlines)
            }
        }
        #endif
        throw AppleIntelligence.Failure.unavailable
    }
}
