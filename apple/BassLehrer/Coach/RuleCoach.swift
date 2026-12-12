import Foundation

/// Einfacher Coach ohne KI. Er springt ein, wenn Apple Intelligence nicht verfügbar ist
/// (älteres Gerät, ausgeschaltet, Modell lädt noch, nicht unterstützte Sprache).
/// Er arbeitet mit festen Regeln und einem kleinen Glossar.
enum RuleCoach {

    static func feedback(for a: Attempt) -> String {
        var s: [String] = []
        let score = a.score ?? 0

        if a.passed {
            switch a.stars ?? 0 {
            case 3: s.append("Stark, drei Sterne! Das sitzt.")
            case 2: s.append("Gut gemacht, \(score) %.")
            default: s.append("Geschafft. Ein guter Anfang.")
            }
        } else if score >= 60 {
            s.append("Knapp daneben (\(score) %). Noch ein, zwei Durchgänge, dann klappt es.")
        } else {
            s.append("Das war noch holprig (\(score) %). Kein Problem, genau dafür übst du.")
        }

        if let t = a.timingMs {
            if t > 40 {
                s.append("Du bist im Schnitt \(t) ms hinter dem Schlag. Zähl laut mit und spiel bewusst genau auf die Eins. Fühlt es sich pünktlich an, miss in den Einstellungen die Latenz.")
            } else if t < -40 {
                s.append("Du eilst etwa \(-t) ms vor dem Schlag. Atme aus, lass den Klick kommen und spiel erst, wenn du ihn hörst.")
            } else if abs(t) <= 20 && a.passed {
                s.append("Dein Timing ist sehr genau.")
            }
        }

        if !a.passed, let bpm = a.bpm {
            s.append(score < 50
                     ? "Stell das Tempo auf \(max(bpm - 10, 40)) BPM und spiel es dreimal sauber, bevor du schneller wirst."
                     : "Probier es mit \(max(bpm - 5, 40)) BPM.")
        } else if a.passed, let bpm = a.bpm, let goal = a.goalBpm, bpm < goal {
            s.append("Nächstes Ziel: \(min(bpm + 5, goal)) BPM. Zieltempo ist \(goal) BPM.")
        } else if !a.passed, a.kind == "play" || a.kind == "quiz" {
            s.append("Sag beim Greifen den Tonnamen laut und schau aufs Griffbrett. Tempo ist hier egal.")
        } else if !a.passed, a.kind == "reading" {
            s.append("Nimm die nächste Runde „in Ruhe“ ohne Takt und lies jede Note bewusst.")
        }
        return s.joined(separator: " ")
    }

    static func planComment(_ ctx: CoachContext) -> String {
        var s: [String] = []
        if ctx.minutesToday >= ctx.progress.dailyGoalMin {
            s.append("Dein Tagesziel hast du heute schon geschafft. Alles Weitere ist Bonus.")
        } else if ctx.minutesToday > 0 {
            s.append("Heute schon \(ctx.minutesToday) Minuten, noch \(ctx.progress.dailyGoalMin - ctx.minutesToday) bis zum Tagesziel.")
        }
        if !ctx.dueReviews.isEmpty { s.append("Wiederholungen zuerst: So bleibt Gelerntes hängen.") }
        s.append(contentsOf: ctx.patterns.prefix(1).map { "Mir fällt auf: \($0)" })
        s.append("Lieber langsam und sauber als schnell und wackelig.")
        return s.joined(separator: " ")
    }

    static func answer(_ question: String) -> String {
        let q = question.lowercased()
        if let hit = glossary.first(where: { entry in entry.keys.contains { q.contains($0) } }) {
            return hit.text
        }
        let topics = glossary.map(\.title).joined(separator: ", ")
        return "Ohne Apple Intelligence kann ich nur Begriffe aus meinem kleinen Glossar erklären: \(topics). Frag zum Beispiel: „Was ist eine Ghost Note?“"
    }

    struct Entry { let title: String; let keys: [String]; let text: String }

    static let glossary: [Entry] = [
        Entry(title: "Ghost Note", keys: ["ghost", "geisternote", "tote note", "dead note"],
              text: "Eine Ghost Note ist ein gedämpfter, perkussiver Ton ohne klare Tonhöhe. Du legst die Greifhand locker auf die Saite, ohne sie herunterzudrücken, und schlägst an. Im Funk geben Ghost Notes dem Groove den „Kick“ zwischen den echten Tönen."),
        Entry(title: "ii-V-I", keys: ["ii-v-i", "2-5-1", "ii v i", "zwei fünf eins"],
              text: "ii-V-I ist die wichtigste Akkordfolge im Jazz. In C-Dur: Dm7 (Stufe 2), G7 (Stufe 5), Cmaj7 (Stufe 1). Als Bassist spielst du zuerst die Grundtöne D, G, C. Später verbindest du sie im Walking Bass mit Tönen dazwischen."),
        Entry(title: "Grundton", keys: ["grundton", "root"],
              text: "Der Grundton ist der Ton, nach dem ein Akkord heißt, bei C-Dur also C. Der Bass spielt ihn meist auf der Eins und gibt damit der ganzen Band das Fundament."),
        Entry(title: "Quinte", keys: ["quinte", "fifth"],
              text: "Die Quinte liegt fünf Stufen über dem Grundton, zum Beispiel G über C. Auf dem Bass findest du sie eine Saite höher und zwei Bünde weiter. Grundton und Quinte sind das Brot-und-Butter-Muster im Country, Rock und Soul."),
        Entry(title: "Oktave", keys: ["oktave", "octave"],
              text: "Die Oktave ist derselbe Ton, nur höher. Auf dem Bass: zwei Saiten höher und zwei Bünde weiter. Oktav-Grooves sind typisch für Disco und Funk."),
        Entry(title: "Walking Bass", keys: ["walking"],
              text: "Walking Bass heißt: ein Ton auf jeden Schlag, wie gleichmäßiges Gehen. Auf der Eins meist der Grundton, dazwischen Akkord- und Durchgangstöne, die zum nächsten Akkord führen. Typisch für Jazz und Blues."),
        Entry(title: "Pentatonik", keys: ["pentaton"],
              text: "Die Pentatonik ist eine Tonleiter mit nur fünf Tönen. Die Moll-Pentatonik (z. B. E, G, A, H, D) klingt fast immer passend und ist die Basis vieler Funk-, Blues- und Acid-Jazz-Grooves."),
        Entry(title: "Synkope", keys: ["synkop", "offbeat", "off-beat"],
              text: "Eine Synkope ist ein Ton, der zwischen den Schlägen kommt, also auf dem „und“. Synkopen machen einen Groove spannend. Zähl laut „1 und 2 und …“ und spiel genau auf das „und“."),
        Entry(title: "BPM und Tempo", keys: ["bpm", "tempo", "metronom"],
              text: "BPM heißt Schläge pro Minute. 60 BPM ist ein Schlag pro Sekunde. Übe neue Sachen langsam und steigere in 5er-Schritten, sobald es dreimal sauber klappt."),
        Entry(title: "Viertel, Achtel, Sechzehntel", keys: ["viertel", "achtel", "sechzehntel", "notenwert"],
              text: "Viertelnoten: ein Ton pro Schlag. Achtel: zwei pro Schlag („1 und“). Sechzehntel: vier pro Schlag („1 e und e“). Je kleiner der Notenwert, desto wichtiger ist eine lockere Anschlagshand."),
        Entry(title: "Tabulatur", keys: ["tab", "tabulatur"],
              text: "Eine Tabulatur zeigt vier Linien für die vier Saiten (unten E, oben G). Die Zahl sagt, in welchem Bund du greifst, 0 heißt leere Saite. Tabs zeigen das Wo, Noten zusätzlich den Rhythmus."),
        Entry(title: "Timing und Groove", keys: ["timing", "groove", "im takt", "schleppen", "eilen"],
              text: "Groove entsteht, wenn du gleichmäßig und entspannt im Takt spielst. Übe mit Klick, zuerst langsam, und nimm dich auf. Schleppen heißt zu spät, eilen zu früh. Beides hörst du am besten in der eigenen Aufnahme."),
        Entry(title: "Slap", keys: ["slap", "slappen", "daumen"],
              text: "Beim Slap schlägt der Daumen die tiefe Saite an und der Zeigefinger zieht („Pop“) die hohe Saite. Das klingt perkussiv und ist typisch für Funk. Lern es erst, wenn Fingeranschlag und Timing sicher sind."),
        Entry(title: "Latenz", keys: ["latenz", "verzögerung", "delay"],
              text: "Latenz ist die Verzögerung zwischen deinem Anschlag und dem Moment, in dem der Computer den Ton hört. Ist sie hoch, wirkt dein Timing schlechter, als es ist. Miss sie in den Einstellungen der App."),
    ]
}
