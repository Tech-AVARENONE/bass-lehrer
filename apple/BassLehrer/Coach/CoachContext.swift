import Foundation

/// Wertet den Lernstand aus: Was ist fällig, wo hakt es, was kommt als Nächstes?
/// Daraus entstehen (1) Fakten für Apple Intelligence und (2) der Tagesplan.
/// Der Plan selbst wird immer hier berechnet, damit er verlässlich ist und jeder Punkt
/// direkt in die passende Seite der Web-App springen kann. Die KI erklärt und motiviert.
struct CoachContext {
    let progress: ProgressSnapshot
    let catalog: Catalog
    let attempts: [Attempt]
    let today: String

    init(progress: ProgressSnapshot, catalog: Catalog, attempts: [Attempt], today: String = Day.key()) {
        self.progress = progress
        self.catalog = catalog
        self.attempts = attempts
        self.today = today
    }

    // MARK: Auswertungen

    var minutesToday: Int { Int((progress.practice[today] ?? 0) / 60) }
    var totalMinutes: Int { Int(progress.practice.values.reduce(0, +) / 60) }

    var weekReached: Int {
        let cal = Calendar(identifier: .gregorian)
        guard let now = Day.date(today) else { return 0 }
        let weekday = cal.component(.weekday, from: now)          // 1 = Sonntag
        let fromMonday = (weekday + 5) % 7
        let goalSec = Double(progress.dailyGoalMin * 60)
        return (0...fromMonday).filter { i in
            guard let d = cal.date(byAdding: .day, value: -i, to: now) else { return false }
            return (progress.practice[Day.key(d)] ?? 0) >= goalSec
        }.count
    }

    var nextLesson: Catalog.Lesson? {
        catalog.lessons.first { progress.done[$0.id] == nil }
    }

    /// Fällige Wiederholungen, älteste zuerst.
    var dueReviews: [(lesson: Catalog.Lesson?, id: String, overdue: Int)] {
        progress.review
            .filter { !$0.value.due.isEmpty && $0.value.due <= today }
            .sorted { $0.value.due < $1.value.due }
            .map { (lesson: catalog.lesson($0.key), id: $0.key, overdue: Day.daysBetween($0.value.due, today)) }
    }

    /// Lektions-Übungen mit weniger als drei Sternen, schwächste zuerst.
    var weakSteps: [(key: String, best: ProgressSnapshot.Best)] {
        progress.best
            .filter { key, b in
                let p = key.split(separator: ":")
                return p.count == 2 && catalog.lesson(String(p[0])) != nil && b.stars < 3
            }
            .sorted { ($0.value.stars, $0.value.score ?? 0) < ($1.value.stars, $1.value.score ?? 0) }
            .map { (key: $0.key, best: $0.value) }
    }

    var recentAttempts: [Attempt] { Array(attempts.suffix(8)) }

    /// Wiederkehrende Muster aus den letzten Versuchen (z. B. „schleppt hinter dem Klick“).
    var patterns: [String] {
        var out: [String] = []
        let timed = attempts.suffix(10).compactMap(\.timingMs)
        if timed.count >= 3 {
            let avg = timed.reduce(0, +) / timed.count
            if avg > 35 { out.append("Spielt in den letzten Übungen meist \(avg) ms hinter dem Schlag (schleppt).") }
            if avg < -35 { out.append("Spielt in den letzten Übungen meist \(-avg) ms vor dem Schlag (eilt).") }
        }
        let fails = attempts.suffix(10).filter { !$0.passed }
        if fails.count >= 3 { out.append("\(fails.count) der letzten 10 Versuche waren noch nicht geschafft.") }
        let slow = attempts.suffix(10).filter { a in
            guard let b = a.bpm, let g = a.goalBpm else { return false }
            return a.passed && b < g
        }
        if slow.count >= 2 { out.append("Schafft Übungen, aber noch unter dem Zieltempo.") }
        return out
    }

    // MARK: Fakten-Text für die KI (kompakt, das Modell hat nur ein kleines Kontextfenster)

    var facts: String {
        var lines: [String] = []
        let weekday = Day.date(today).map { $0.formatted(.dateTime.weekday(.wide).locale(Locale(identifier: "de_DE"))) } ?? ""
        lines.append("Heute: \(weekday), \(today).")
        lines.append("Heute geübt: \(minutesToday) Min (Tagesziel \(progress.dailyGoalMin) Min). Wochenziel: \(weekReached) von \(progress.weekGoalDays) Tagen erreicht. Insgesamt \(totalMinutes) Min geübt.")
        lines.append("Lektionen geschafft: \(progress.done.count) von \(catalog.lessons.count).")
        if let n = nextLesson {
            lines.append("Nächste neue Lektion: „\(n.title)“ (\(n.unit), ca. \(n.minutes) Min). Ziel: \(n.goal)")
        }
        let due = dueReviews.prefix(3).map { "„\($0.lesson?.title ?? $0.id)“" + ($0.overdue > 0 ? " (seit \($0.overdue) Tagen fällig)" : "") }
        lines.append(due.isEmpty ? "Keine Wiederholung fällig." : "Fällige Wiederholungen: " + due.joined(separator: ", ") + ".")
        let weak = weakSteps.prefix(3).map { "\(catalog.describe(key: $0.key)): \($0.best.stars) Sterne" + ($0.best.score.map { ", \($0) %" } ?? "") }
        if !weak.isEmpty { lines.append("Schwächste Übungen: " + weak.joined(separator: "; ") + ".") }
        let ear = catalog.ear.map { m in "\(m.title) Stufe \((progress.ear[m.id] ?? 0) + 1)/\(max(m.levels.count, 1))" }
        if !ear.isEmpty { lines.append("Gehörbildung: " + ear.joined(separator: ", ") + ".") }
        lines.append(contentsOf: patterns)
        let recent = recentAttempts.suffix(4).map { $0.summary(catalog: catalog) }
        if !recent.isEmpty { lines.append("Letzte Versuche: " + recent.joined(separator: " | ")) }
        return lines.joined(separator: "\n")
    }

    // MARK: Tagesplan

    struct PlanItem: Identifiable, Equatable {
        let id = UUID()
        var minutes: Int
        var title: String
        var detail: String
        var route: String?
    }

    func plan(minutes total: Int) -> [PlanItem] {
        var items: [PlanItem] = []
        var left = total

        func add(_ wanted: Int, _ title: String, _ detail: String, _ route: String?) {
            let m = min(wanted, left)
            guard m > 0 else { return }
            items.append(PlanItem(minutes: m, title: title, detail: detail, route: route))
            left -= m
        }

        add(5, "Stimmen und Aufwärmen",
            "Alle vier Saiten stimmen, dann leere Saiten langsam zum Klick: E, A, D, G, je vier Schläge.",
            "#stimmen")

        for r in dueReviews.prefix(total >= 40 ? 2 : 1) {
            add(7, "Wiederholen: \(r.lesson?.title ?? r.id)",
                "Fällig\(r.overdue > 0 ? " seit \(r.overdue) Tagen" : ""). Kurz wiederholen festigt mehr als lange Pausen.",
                "#wiederholen")
        }

        if let weak = weakSteps.first, let lessonId = weak.key.split(separator: ":").first {
            add(6, "Schwachstelle: \(catalog.describe(key: weak.key))",
                "Bisher \(weak.best.stars) von 3 Sternen. Erst 10 BPM langsamer, dann zum Zieltempo steigern.",
                "#lektion/\(lessonId)")
        }

        let earMode = catalog.ear.min { (progress.ear[$0.id] ?? 0) < (progress.ear[$1.id] ?? 0) }
        let earMinutes = total >= 30 ? 5 : 0
        if let n = nextLesson {
            add(max(left - earMinutes, 0), "Neu: \(n.title)", n.goal, "#lektion/\(n.id)")
        } else if let song = catalog.songs.first {
            add(max(left - earMinutes, 0), "Song: \(song.title)", "Den ganzen Song im eigenen Tempo, dann mit Tempo-Treppe.", "#song/\(song.id)")
        }
        if let m = earMode {
            add(left, "Gehör: \(m.title)", "Kurz und konzentriert. Hören ist die halbe Miete.", "#hoeren")
        }
        if left > 0, let last = items.indices.last { items[last].minutes += left }
        return items
    }
}
