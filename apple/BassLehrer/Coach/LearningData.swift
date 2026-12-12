import Foundation

// Datenmodelle für das, was die Web-App über den Lernstand meldet.
// Das Einlesen ist absichtlich nachsichtig: Fehlt ein Feld, gilt ein sinnvoller Standardwert,
// damit neue oder alte Versionen der Web-App die Mac-App nicht aus dem Tritt bringen.

/// Lernstand aus localStorage (`bass-lehrer-v1`), siehe js/progress.js.
struct ProgressSnapshot {
    struct Best { var stars = 0; var score: Int?; var bpm: Int? }
    struct Review { var level = 0; var due = ""; var last = "" }

    var done: [String: String] = [:]          // Lektion → Datum
    var practice: [String: Double] = [:]      // "YYYY-MM-DD" → Sekunden
    var best: [String: Best] = [:]            // "g3:4", "song:saints", "ear:ton:1", "read:0:takt" …
    var review: [String: Review] = [:]        // Lektion → Wiederholungsplan
    var ear: [String: Int] = [:]              // Gehörübung → freigeschaltete Stufe
    var last: String?
    var dailyGoalMin = 20
    var weekGoalDays = 5

    static let empty = ProgressSnapshot()

    static func parse(_ json: String) -> ProgressSnapshot? {
        guard let data = json.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return nil }
        var p = ProgressSnapshot()
        for (k, v) in obj["done"] as? [String: Any] ?? [:] {
            p.done[k] = (v as? [String: Any])?["date"] as? String ?? ""
        }
        for (k, v) in obj["practice"] as? [String: Any] ?? [:] {
            if let n = num(v) { p.practice[k] = n }
        }
        for (k, v) in obj["best"] as? [String: Any] ?? [:] {
            guard let d = v as? [String: Any] else { continue }
            p.best[k] = Best(stars: int(d["stars"]) ?? 0, score: int(d["score"]), bpm: int(d["bpm"]))
        }
        for (k, v) in obj["review"] as? [String: Any] ?? [:] {
            guard let d = v as? [String: Any] else { continue }
            p.review[k] = Review(level: int(d["level"]) ?? 0, due: d["due"] as? String ?? "", last: d["last"] as? String ?? "")
        }
        for (k, v) in obj["ear"] as? [String: Any] ?? [:] {
            if let n = int(v) { p.ear[k] = n }
        }
        p.last = obj["last"] as? String
        if let s = obj["settings"] as? [String: Any] {
            p.dailyGoalMin = int(s["dailyGoalMin"]) ?? 20
            p.weekGoalDays = int(s["weekGoalDays"]) ?? 5
        }
        return p
    }
}

/// Titel der Inhalte, damit der Coach Lektionen beim Namen nennen kann.
struct Catalog {
    struct Step { var type: String; var title: String }
    struct Lesson { var id: String; var unit: String; var title: String; var goal: String; var minutes: Int; var steps: [Step] }
    struct EarMode { var id: String; var title: String; var levels: [String] }
    struct Song { var id: String; var title: String; var style: String; var bpm: Int; var lesson: String }

    var lessons: [Lesson] = []
    var ear: [EarMode] = []
    var reading: [String] = []
    var songs: [Song] = []

    static let empty = Catalog()

    func lesson(_ id: String) -> Lesson? { lessons.first { $0.id == id } }

    /// Lesbarer Name für einen Schlüssel aus `best`, z. B. "g3:4" → „Im Takt: Viertelnoten – Schritt 5 (…)“.
    func describe(key: String) -> String {
        let parts = key.split(separator: ":").map(String.init)
        switch parts.first ?? "" {
        case "song":
            let id = parts.dropFirst().joined(separator: ":")
            return "Song „\(songs.first { $0.id == id }?.title ?? id)“"
        case "ear":
            if parts.count >= 3, let mode = ear.first(where: { $0.id == parts[1] }), let lvl = Int(parts[2]) {
                return "Gehörbildung „\(mode.title)“, Stufe \(lvl + 1)"
            }
            return "Gehörbildung"
        case "read":
            if parts.count >= 3, let lvl = Int(parts[1]) {
                let name = lvl < reading.count ? reading[lvl] : "Stufe \(lvl + 1)"
                return "Notenlesen „\(name)“ (\(parts[2] == "takt" ? "im Takt" : "in Ruhe"))"
            }
            return "Notenlesen"
        default:
            guard parts.count == 2, let l = lesson(parts[0]), let i = Int(parts[1]) else { return key }
            let step = i < l.steps.count ? l.steps[i].title : "Schritt \(i + 1)"
            return "Lektion „\(l.title)“, Übung „\(step)“"
        }
    }

    static func parse(_ json: String) -> Catalog? {
        guard let data = json.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return nil }
        var c = Catalog()
        for l in obj["lessons"] as? [[String: Any]] ?? [] {
            let steps = (l["steps"] as? [[String: Any]] ?? []).map {
                Step(type: $0["type"] as? String ?? "", title: $0["title"] as? String ?? "")
            }
            c.lessons.append(Lesson(id: l["id"] as? String ?? "", unit: l["unit"] as? String ?? "",
                                    title: l["title"] as? String ?? "", goal: l["goal"] as? String ?? "",
                                    minutes: int(l["minutes"]) ?? 15, steps: steps))
        }
        for m in obj["ear"] as? [[String: Any]] ?? [] {
            c.ear.append(EarMode(id: m["id"] as? String ?? "", title: m["title"] as? String ?? "",
                                 levels: m["levels"] as? [String] ?? []))
        }
        c.reading = obj["reading"] as? [String] ?? []
        for s in obj["songs"] as? [[String: Any]] ?? [] {
            c.songs.append(Song(id: s["id"] as? String ?? "", title: s["title"] as? String ?? "",
                                style: s["style"] as? String ?? "", bpm: int(s["bpm"]) ?? 0,
                                lesson: s["lesson"] as? String ?? ""))
        }
        return c
    }
}

/// Ein einzelner Übungsversuch (Ereignis `basslehrer:attempt` aus der Web-App).
struct Attempt: Codable, Identifiable, Equatable {
    var id = UUID()
    var date = Date()
    var kind: String            // play | rhythm | quiz | song | reading | …
    var key: String?
    var lesson: String?
    var step: String?
    var song: String?
    var level: String?
    var timed: Bool?
    var whole: Bool?
    var stars: Int?
    var score: Int?
    var bpm: Int?
    var goalBpm: Int?
    var timingMs: Int?          // + = hinter dem Schlag, − = davor
    var passed: Bool

    static func parse(_ json: String) -> Attempt? {
        guard let data = json.data(using: .utf8),
              let d = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let kind = d["kind"] as? String else { return nil }
        return Attempt(kind: kind, key: d["key"] as? String, lesson: d["lesson"] as? String,
                       step: d["step"] as? String, song: d["song"] as? String, level: d["level"] as? String,
                       timed: d["timed"] as? Bool, whole: d["whole"] as? Bool,
                       stars: int(d["stars"]), score: int(d["score"]), bpm: int(d["bpm"]),
                       goalBpm: int(d["goalBpm"]), timingMs: int(d["timingMs"]),
                       passed: d["passed"] as? Bool ?? false)
    }

    /// Kurzbeschreibung in einer Zeile, für Coach und Verlauf.
    func summary(catalog: Catalog) -> String {
        var what: String
        switch kind {
        case "song": what = "Song „\(song ?? "?")“" + (whole == false ? " (Ausschnitt)" : "")
        case "reading": what = "Notenlesen „\(level ?? "?")“" + (timed == true ? " im Takt" : " in Ruhe")
        default:
            let lessonTitle = lesson.flatMap { catalog.lesson($0)?.title } ?? lesson ?? "?"
            let kindName = ["rhythm": "Rhythmus-Übung", "play": "Töne-Übung", "quiz": "Griffbrett-Quiz"][kind] ?? "Übung"
            what = "\(kindName) „\(step ?? "?")“ aus Lektion „\(lessonTitle)“"
        }
        var parts = [what]
        if let score { parts.append("\(score) %") }
        if let stars, stars > 0 { parts.append("\(stars) von 3 Sternen") }
        if let bpm {
            parts.append(goalBpm.map { "\(bpm) von \($0) BPM Zieltempo" } ?? "\(bpm) BPM")
        }
        if let t = timingMs, abs(t) >= 15 {
            parts.append("im Schnitt \(abs(t)) ms \(t > 0 ? "hinter" : "vor") dem Schlag")
        }
        parts.append(passed ? "geschafft" : "noch nicht geschafft")
        return parts.joined(separator: ", ")
    }
}

// MARK: - Hilfen

func num(_ v: Any?) -> Double? {
    if let n = v as? NSNumber { return n.doubleValue }
    if let s = v as? String { return Double(s) }
    return nil
}

func int(_ v: Any?) -> Int? { num(v).map { Int($0.rounded()) } }

enum Day {
    static let formatter: DateFormatter = {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = .current
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()

    static func key(_ date: Date = Date()) -> String { formatter.string(from: date) }
    static func date(_ key: String) -> Date? { formatter.date(from: key) }

    static func daysBetween(_ a: String, _ b: String) -> Int {
        guard let da = date(a), let db = date(b) else { return 0 }
        return Calendar(identifier: .gregorian).dateComponents([.day], from: da, to: db).day ?? 0
    }
}
