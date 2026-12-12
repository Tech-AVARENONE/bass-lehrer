# Mitmachen

Schön, dass du helfen möchtest! Bass-Lehrer ist ein kleines Hobby-Projekt ohne festes Team. Antworten können deshalb ein paar Tage dauern.

Bitte halte dich an den [Verhaltenskodex](CODE_OF_CONDUCT.md).

## Fehler melden und Ideen einbringen

Öffne ein [Issue](../../issues) und beschreibe:

- was du gemacht hast und was passiert ist
- Gerät und Browser (z. B. iPad mit Safari, Mac mit Chrome)
- bei Problemen mit der Tonerkennung: Bass, Verstärker und Adapter

Besonders hilfreich sind Hinweise auf **fachliche Fehler in den Lektionen** (falscher Ton, falscher Fingersatz, missverständliche Erklärung). Die Texte sind KI-generiert, darum lohnt sich ein zweiter Blick von Menschen, die Bass spielen.

Sicherheitslücken bitte **nicht** als öffentliches Issue melden, sondern wie in [SECURITY.md](SECURITY.md) beschrieben.

## Code beitragen

1. Repository forken und einen Branch anlegen.
2. App lokal starten: `npx http-server .` oder `python3 -m http.server`, dann `http://localhost:8080` bzw. `:8000` öffnen.
3. Ohne Bass testen: Einstellungen → **Testmodus**. Dann zählt ein Klick aufs Griffbrett als gespielter Ton.
4. Pull Request mit einer kurzen Beschreibung öffnen: was, warum, wie getestet.

Ein paar Grundsätze:

- **Kein Build-Schritt, keine neuen Abhängigkeiten.** Reines HTML, CSS und JavaScript (ES-Module), damit die App direkt über GitHub Pages läuft.
- **Oberfläche auf Deutsch**, einfache Sprache für Anfänger.
- **Neue Lektionen** kommen in `js/lessons.js` (Schritt-Typen `info`, `tune`, `play`, `rhythm`, `quiz`).
- **Keine urheberrechtlich geschützten Songs, Tabs oder Noten.** Erlaubt sind eigene Stücke und gemeinfreie Werke (in Deutschland: Komponist mehr als 70 Jahre tot). Importierte Dateien bleiben lokal im Browser und gehören nicht ins Repository.
- **Daten bleiben auf dem Gerät.** Kein Tracking, keine Server, keine Konten.
- **Links relativ halten**, damit sie auch nach einer Umbenennung funktionieren.
- Ändert sich das Aussehen deutlich, lassen sich Screenshots und Erklärvideo mit `tools/demo-video/video.js` neu aufnehmen.

## KI-Unterstützung

Die App wurde mit dem KI-Modell Claude entwickelt (siehe README). Beiträge mit KI-Hilfe sind willkommen. Schreib im Pull Request kurz dazu, dass und wofür du KI genutzt hast, und prüfe das Ergebnis selbst, bevor du es einreichst.

## Lizenz

Mit einem Beitrag erklärst du dich einverstanden, dass er unter der Lizenz des Projekts steht: [GPL-3.0](LICENSE).
