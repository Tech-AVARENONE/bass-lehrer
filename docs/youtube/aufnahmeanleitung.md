# Aufnahmeanleitung: vom Rohschnitt zum fertigen Video

Du sprichst selbst und bist selbst im Bild. Alles andere ist vorbereitet: Karten, Bildschirmaufnahmen der App in 1080p und ein Rohschnitt mit dem richtigen Timing.

## Was du bekommst

| Datei | Wofür |
|---|---|
| `rohschnitt.mp4` | Der Schnitt ohne Text, 1920×1080, ca. 7:30 Min. Hier legst du dein Voice-over drauf und ersetzt die gelben Kamera-Platzhalter durch deine Aufnahmen. |
| `rohschnitt-mit-sprechtext.mp4` | Derselbe Schnitt, unten läuft der Sprechtext mit, oben in Gelb die Regie. Zum Üben und als Timing-Hilfe, nicht zum Hochladen. |
| `broll-1080p/*.mp4` | Die 13 Bildschirmaufnahmen einzeln (Nummer = Position im Schnitt), falls du lieber selbst schneidest. |
| `sprechtext.srt` | Sprechtext mit Zeitmarken. |
| `kapitel.txt` | Kapitelmarken für die YouTube-Beschreibung. |
| [`skript.md`](skript.md) | Das Sprechskript mit Zeitmarken, Kapiteln und Regie. |
| [`youtube-metadaten.md`](youtube-metadaten.md) | Titel, Beschreibung, Tags, Thumbnail, KI-Einstellung. |

## Ausrüstung (was du wahrscheinlich schon hast)

- **Kamera:** iPhone (Hauptkamera, 1080p oder 4K, 30 fps) auf einem Stativ oder an einen Stapel Bücher gelehnt, auf Augenhöhe. Alternativ die Mac-Kamera.
- **Ton:** Das Wichtigste am ganzen Video. Ein Ansteckmikro oder die kabelgebundenen Apple-Kopfhörer sind deutlich besser als das eingebaute Mikro aus zwei Metern Entfernung. Kleiner Raum mit Teppich, Sofa oder Vorhängen klingt besser als ein leerer Raum.
- **Licht:** Gesicht zum Fenster drehen, nicht das Fenster im Rücken.

## Schritt 1: Skript anpassen (15 Minuten)

Lies [`skript.md`](skript.md) einmal laut. Alles, was sich nicht nach dir anhört, umformulieren. Die Stellen in *[eckigen Klammern]* füllst du mit deinen eigenen Worten:

- Intro/Problem: warum ausgerechnet Bass (ein Satz reicht).
- Fazit: ein konkretes Beispiel, wo die KI danebenlag oder du etwas korrigieren musstest, und dein ehrlicher Stand nach den ersten Wochen.

Nur Dinge sagen, die für dich stimmen. Lieber kürzer als ausgedacht.

## Schritt 2: Kamera-Teile aufnehmen (30 Minuten)

Im Skript mit 🎥 markiert. Das sind Intro, Problem, „Warum keine Lern-App“, Idee, Fazit und Schluss, zusammen etwa 2:30 Minuten.

- Jeden Absatz einzeln aufnehmen, ruhig zwei, drei Versuche. Zwischen den Versuchen kurz in die Kamera schauen und schweigen, das erleichtert den Schnitt.
- In die Linse schauen, nicht aufs Display.
- Bass in die Hand oder neben dich, das erklärt das Thema ohne Worte.
- **Einspieler „Anschließen“** (Kapitel 4): Nahaufnahmen von Bass, Kabel in den Verstärker, Adapter in den Mac. 3 bis 4 kurze Clips à 2 bis 3 Sekunden, ohne Ton.
- **Optional „echter Take“** (Kapitel 6): Du spielst die C-Dur-Tonleiter aus der Lektion „Die C-Dur-Tonleiter“, Kamera auf Bass und Hände, den Bildschirm im Hintergrund oder später als Bild-im-Bild. Hier ist der echte Bass-Sound Gold wert.

## Schritt 3: Voice-over aufnehmen (20 Minuten)

Für alle Abschnitte mit 🖥️ (App) und 🪧 (Textkarte).

1. `rohschnitt-mit-sprechtext.mp4` öffnen und zweimal mitsprechen. Das Timing ist auf ruhiges Sprechen ausgelegt (ca. 140 Wörter pro Minute).
2. Aufnehmen: am einfachsten am Mac mit QuickTime (Ablage → Neue Audioaufnahme) oder in GarageBand, jeden Abschnitt als eigene Datei oder alles am Stück mit kurzen Pausen.
3. Gleiches Mikro und gleicher Raum wie bei den Kamera-Teilen, dann klingt alles wie aus einem Guss.

## Schritt 4: Schneiden (45 bis 60 Minuten)

Kostenlos und gut am Mac: **iMovie** (einfach) oder **DaVinci Resolve** (mehr Möglichkeiten).

1. Neues Projekt in 1920×1080, 30 fps. `rohschnitt.mp4` als unterste Spur einfügen.
2. Deine Kamera-Clips über die gelben Platzhalter legen. Wenn ein Clip länger oder kürzer ist: den Rohschnitt an der Stelle verlängern oder kürzen, der Rest verschiebt sich mit.
3. Voice-over-Dateien unter die passenden App-Szenen legen. Passt eine Szene nicht genau, die Szene etwas länger stehen lassen (Standbild am Ende) oder schneller schneiden. Die Einzel-Clips in `broll-1080p/` helfen dabei.
4. Ton prüfen: Stimme gut verständlich, gleich laut über das ganze Video. In iMovie: Clip auswählen → Lautstärke → „Automatisch“ bzw. Ton angleichen.
5. Optional leise Hintergrundmusik aus der YouTube-Audio-Mediathek, deutlich leiser als die Stimme.
6. Exportieren als 1080p MP4 (H.264).

## Schritt 5: Hochladen

1. Video hochladen, Titel und Beschreibung aus [`youtube-metadaten.md`](youtube-metadaten.md) einfügen.
2. Kapitelzeiten prüfen, wenn du beim Schnitt Längen geändert hast.
3. Thumbnail aus dem Entwurf mit deinem Foto bauen (Canva, Keynote oder Pixelmator) und hochladen.
4. „Veränderte oder synthetische Inhalte“: **Nein** (Begründung in den Metadaten).
5. Untertitel: deinen tatsächlich gesprochenen Text als Transkript einfügen und automatisch synchronisieren lassen.
6. Erst „Nicht gelistet“ hochladen, einmal komplett auf dem Handy ansehen, dann veröffentlichen.

## Rohschnitt neu erzeugen

Wenn sich die App ändert oder du das Skript anpasst, lässt sich alles neu bauen (Text und Reihenfolge stehen in `tools/youtube-video/timeline.js`):

```bash
python3 -m http.server 8123              # im Repo-Ordner, in einem eigenen Terminal
node tools/youtube-video/cards.js        # Karten
node tools/youtube-video/record.js       # Bildschirmaufnahmen (ca. 4 Min.)
node tools/youtube-video/build.js        # Rohschnitt, Untertitel, Kapitel, skript.md (ca. 7 Min.)
```

Voraussetzung: Node.js, Playwright mit Chromium und ffmpeg mit libass. Die Ergebnisse landen in `tools/youtube-video/out/` (nicht im Repo, weil groß).
