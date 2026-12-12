# Bass-Lehrer als Mac- und iPad-App (mit Coach)

Dieser Ordner enthält eine echte App für Mac und iPad. Sie zeigt die bekannte Web-App
an und ergänzt sie um einen **Coach**: Nach jeder Übung meldet er sich kurz, er stellt dir
einen Tagesplan zusammen und beantwortet Fragen zu Theorie und Technik.

Wenn dein Gerät **Apple Intelligence** hat, schreibt der Coach seine Antworten mit dem
Apple-Sprachmodell. Das läuft komplett auf deinem Gerät: offline, gratis, und nichts verlässt
den Mac. Ohne Apple Intelligence springt ein einfacher Coach mit festen Regeln ein.

---

## Was du brauchst

| | Mindestens | Für Apple Intelligence |
|---|---|---|
| Mac zum Bauen | macOS 15.6 und **Xcode 26** (gratis im App Store) | |
| App auf dem Mac | macOS 14 | macOS 26 und ein Mac mit M-Chip |
| App auf dem iPad | iPadOS 17 | iPadOS 26 und ein iPad mit M-Chip oder A17 Pro |

Außerdem brauchst du eine Apple-ID. Ein bezahlter Entwickler-Account ist **nicht** nötig.

---

## Schritt für Schritt: die App auf deinem Mac starten

### 1. Xcode installieren
Öffne den **App Store**, suche nach **Xcode** und installiere es. Das ist groß (über 10 GB)
und dauert eine Weile. Starte Xcode danach einmal. Fragt es nach zusätzlichen Komponenten,
bestätige mit **Install**. macOS reicht, iOS/iPadOS nur, wenn du die App aufs iPad bringen willst.

### 2. Den Code holen
Du brauchst den **ganzen** Repo-Ordner, nicht nur `apple/`, weil die App die Web-App aus dem
übergeordneten Ordner einbaut.

Am einfachsten mit dem Terminal (Programme → Dienstprogramme → Terminal), Zeile für Zeile:

```sh
cd ~/Documents
git clone https://github.com/mweissenfeldt/bass-lehrer.git
cd bass-lehrer
git checkout claude/project-thread-64i0ua
open apple/BassLehrer.xcodeproj
```

> Sobald der Branch in `main` übernommen ist, entfällt die Zeile mit `git checkout`.

Ohne Terminal: Auf GitHub den Branch `claude/project-thread-64i0ua` wählen,
**Code → Download ZIP**, entpacken und im entpackten Ordner `apple/BassLehrer.xcodeproj`
doppelklicken.

### 3. Mit deiner Apple-ID signieren (einmalig)
1. Klick in Xcode links oben auf das blaue Symbol **BassLehrer**.
2. In der Mitte unter **TARGETS** auf **BassLehrer**, dann oben auf den Reiter **Signing & Capabilities**.
3. Bei **Team** auf das Menü klicken → **Add an Account…** → mit deiner Apple-ID anmelden.
4. Danach bei **Team** „Dein Name (Personal Team)“ auswählen.

Meldet Xcode einen Fehler zur **Bundle Identifier**, ändere sie in etwas Eigenes, zum Beispiel
`de.deinname.basslehrer`.

### 4. Starten
1. Oben in der Mitte von Xcode als Ziel **My Mac** wählen.
2. Auf **▶︎** klicken (oder `⌘R`). Beim ersten Mal dauert das Bauen ein, zwei Minuten.
3. Die App öffnet sich. Klick in der App auf **Audio starten**. macOS fragt, ob Bass-Lehrer
   das Mikrofon nutzen darf: **Erlauben**. (Dein Adapter gilt für den Mac als Mikrofon.)
4. Oben rechts ist der Knopf **Coach** (`⌘K`). Dort findest du Feedback, Tagesplan und Fragen.

Die fertige App kannst du behalten: In Xcode **Product → Show Build Folder in Finder**, dort
unter `Products/Debug` liegt **Bass-Lehrer.app**. Zieh sie in deinen Programme-Ordner.

### 5. Apple Intelligence einschalten
**Systemeinstellungen → Apple Intelligence & Siri** → einschalten. Das Modell lädt danach im
Hintergrund, das kann etwas dauern. Der Coach zeigt oben an, ob er Apple Intelligence nutzt.

---

## Auf dem iPad

1. iPad per USB-C-Kabel an den Mac stecken und auf dem iPad **Vertrauen** tippen.
2. Auf dem iPad den **Entwicklermodus** einschalten: Einstellungen → Datenschutz & Sicherheit →
   Entwicklermodus. Das iPad startet neu.
3. In Xcode oben als Ziel dein iPad wählen und **▶︎** klicken.
4. Beim ersten Mal auf dem iPad: Einstellungen → Allgemein → VPN & Geräteverwaltung →
   deine Apple-ID → **Vertrauen**.

Mit kostenloser Apple-ID läuft die App auf dem iPad **7 Tage**. Danach einfach wieder per
Kabel anschließen und in Xcode auf ▶︎ klicken. Dein Lernstand bleibt erhalten. Dauerhaft
geht es nur mit dem Apple-Entwicklerprogramm (99 € pro Jahr). Auf dem Mac gibt es diese
Grenze nicht.

---

## Lernstand aus dem Browser mitnehmen

Die App speichert ihren Lernstand getrennt vom Browser. So nimmst du ihn mit:

1. Im Browser auf der Web-App: **Einstellungen → Fortschritt sichern**.
2. In der App: **Einstellungen → Fortschritt laden** und die Datei auswählen.

Die beiden Stände werden zusammengeführt, es geht nichts verloren.

---

## Wenn etwas hakt

| Problem | Lösung |
|---|---|
| In der App steht „Web-App fehlt im App-Paket“ | Du hast nur den Ordner `apple/` geöffnet. Hol den ganzen Repo-Ordner (Schritt 2). |
| Xcode meldet „Signing for BassLehrer requires a development team“ | Schritt 3: Team auswählen. |
| Der Pegel bewegt sich nicht | Systemeinstellungen → Datenschutz & Sicherheit → Mikrofon → Bass-Lehrer einschalten. In der App unter Einstellungen den richtigen Eingang wählen. |
| Der Coach sagt „Apple Intelligence ist ausgeschaltet“ | Schritt 5. Auch die Sprache von Apple Intelligence muss unterstützt sein (Deutsch geht). |
| Xcode kennt `FoundationModels` nicht | Du hast eine ältere Xcode-Version. Bitte Xcode 26 installieren. |

---

## Wie es funktioniert (für Neugierige)

```
apple/
├── BassLehrer.xcodeproj        Xcode-Projekt (ein Ziel für Mac und iPad)
├── BassLehrer.entitlements     Rechte auf dem Mac: Sandbox, Audio-Eingang, Dateien
└── BassLehrer/
    ├── BassLehrerApp.swift     Start der App
    ├── ContentView.swift       Fenster: Web-App + Coach-Seitenleiste
    ├── Web/
    │   ├── WebController.swift      WKWebView: Mikrofon, Dialoge, Downloads, Links
    │   ├── BundleSchemeHandler.swift liefert die Web-App unter basslehrer://localhost aus
    │   └── BridgeScript.swift       hört der Web-App zu (Lernstand, Übungsversuche)
    └── Coach/
        ├── CoachModel.swift         Gehirn des Coaches
        ├── AppleIntelligence.swift  Anbindung an Apple Intelligence (Foundation Models)
        ├── RuleCoach.swift          Coach ohne KI: Regeln und Glossar
        ├── CoachContext.swift       wertet den Lernstand aus, baut den Tagesplan
        ├── LearningData.swift       Datenmodelle
        └── CoachPanel.swift         Oberfläche der Seitenleiste
```

- Beim Bauen kopiert der Schritt **„Web-App ins App-Paket kopieren“** die Dateien
  `index.html`, `js/`, `css/`, `icons/`, `vendor/` ins App-Paket. Änderungen an der Web-App
  landen also automatisch in der nächsten App-Version.
- Die Web-App meldet jeden Übungsversuch als Ereignis `basslehrer:attempt`
  (`reportAttempt` in `js/progress.js`). Im Browser passiert damit nichts, die App hört zu.
- Den Tagesplan berechnet die App selbst, damit er verlässlich ist und jeder Punkt in die
  passende Seite springt. Apple Intelligence formuliert Feedback und Erklärungen und bekommt
  dafür eine kurze Zusammenfassung deines Lernstands.
