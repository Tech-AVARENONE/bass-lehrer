# Sicherheit

## Wie die App arbeitet

Bass-Lehrer läuft vollständig im Browser und wird als statische Seite über GitHub Pages ausgeliefert. Es gibt keinen Server, keine Konten und kein Tracking.

- Das Audiosignal vom Bass wird nur im Browser ausgewertet und nirgendwohin gesendet.
- Fortschritt, Einstellungen, Aufnahmen und importierte Songs bleiben auf dem Gerät (im Browser-Speicher oder als Datei, die du selbst speicherst).
- Sicherungsdateien („Fortschritt sichern“) erstellt der Browser lokal. Wohin du sie legst, entscheidest du.

## Unterstützte Version

Unterstützt wird nur der aktuelle Stand des Branches `main`, also die Version auf GitHub Pages. Ältere Stände bekommen keine Korrekturen.

## Sicherheitslücke melden

Bitte melde Sicherheitslücken **nicht** als öffentliches Issue.

Nutze stattdessen die private Meldung von GitHub: im Repository unter **Security → Report a vulnerability**. Beschreibe, was passiert, wie man es nachstellt und welche Auswirkung du erwartest.

Relevant sind zum Beispiel:

- Einschleusen von Code (XSS) über importierte Song-Dateien (Guitar Pro, MusicXML) oder geladene Sicherungsdateien
- Probleme in der mitgelieferten Bibliothek `vendor/alphatab/`
- alles, wodurch Daten das Gerät verlassen könnten

Das ist ein Hobby-Projekt: Ich melde mich in der Regel innerhalb von etwa einer Woche, behebe bestätigte Lücken so bald wie möglich und nenne dich auf Wunsch im Pull Request.
