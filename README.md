# Bass-Lehrer

Eine kostenlose Web-App, mit der du E-Bass von Grund auf lernst. Sie hört dir über den Audio-Eingang zu, zeigt dir auf dem Griffbrett, was du spielen sollst, und sagt dir sofort, ob Ton und Timing stimmen.

**App öffnen:** https://tech-avarenone.github.io/bass-lehrer/

## Was die App kann

- **Stimmgerät** für 4-Saiter (E-A-D-G) mit Referenztönen
- **Griffbrett** bis zum 12. Bund: antippen zum Anhören, gespielte Töne werden angezeigt
- **Noten parallel lernen:** Unter dem Griffbrett stehen dieselben Töne als Notenzeile (Bassschlüssel) und als Tab. Notennamen lassen sich schrittweise ausblenden.
- **Griffbrett-Quiz:** Ton wird angezeigt, du suchst und spielst ihn
- **13 Lektionen** mit Live-Feedback: Grundlagen (Stimmen, Haltung, Saiten, Rhythmus, Notennamen, Tonleiter, Grundton-Quinte, Achtel), dann Funk, Soul, Jazz (Walking Bass) und Acid Jazz. Alle Grooves sind eigene Übungsgrooves.
- **Rhythmus-Bewertung** zum Metronom (pünktlich / knapp / daneben, in Millisekunden) mit Latenz-Kalibrierung
- **Tagesplan** für 30 bis 45 Minuten: Aufwärmen, fällige Wiederholungen, neue Lektion, Quiz, frei spielen
- **Wiederholen in wachsenden Abständen:** Geschaffte Lektionen kommen nach 1, 3, 7, 14 und 30 Tagen zurück, gemischt aus mehreren Lektionen. Jede Wiederholung wird etwas anspruchsvoller (ohne Notennamen, schneller, nur nach Noten und Tab). Stufen: 🌱 gelernt → 🌿 gefestigt → 🌳 gemeistert
- **Sterne und Rekorde:** 1 bis 3 Sterne pro Übung, Tempo-Rekord pro Rhythmusübung
- **Tempo-Treppe:** Rhythmusübungen starten langsamer und werden bei 90 % automatisch 5 BPM schneller, bis zum Zieltempo
- **Gehörbildung** in vier Übungen mit je vier Stufen: Ton nachspielen, Motive nachspielen, Intervalle hören (mit Griffbild), Grundton eines Akkords finden. Ab 8 von 10 wird die nächste Stufe frei
- **Selbstaufnahme** in Spiel- und Rhythmusübungen und beim freien Spielen: aufnehmen, direkt anhören, auf Wunsch speichern (bleibt auf dem Gerät)
- **Songs:** ganze Stücke mit Notenbild, Tab und Akkorden, Schlagzeug-Begleitung, eigenes Tempo (mit Tempo-Treppe), Abschnitte in der Schleife, „Schritt für Schritt“ und „Anhören“. Eingebaut sind zwei traditionelle Stücke und vier eigene Stücke, die die Riffs aus den Lektionen verwenden
- **Eigene Songs laden:** Guitar-Pro- (.gp, .gpx, .gp5 …) und MusicXML-Dateien werden mit [alphaTab](https://alphatab.net) eingelesen und nur lokal im Browser gespeichert, nie hochgeladen
- **Noten lesen:** Lesetrainer mit fünf Stufen (Viertel → Halbe → Achtel → Pausen und Punktierte → ♯-Töne), „In Ruhe“ oder „Im Takt“
- **Wochenziel** statt Druck durch Serien: z. B. an 5 von 7 Tagen mindestens 20 Minuten (einstellbar), dazu leise **Meilensteine**
- Fortschritt bleibt lokal im Browser gespeichert, kein Konto, keine Kosten
- **Fortschritt sichern und laden** als kleine Datei (z. B. über iCloud Drive), um zwischen Mac und iPad zu wechseln oder eine Sicherung zu haben

## So schließt du den Bass an

Verstärker (Kopfhörer- oder Line-Ausgang) → Klinke-auf-USB-C-Adapter → Mac oder iPad. In der App oben rechts auf **Audio starten** tippen und den Mikrofonzugriff erlauben.

## Mac oder iPad?

Beides funktioniert. Der Mac ist etwas komfortabler:

| | Mac (Safari oder Chrome) | iPad (Safari) |
|---|---|---|
| Eingang wählen | in den Einstellungen der App | iPadOS nimmt automatisch den eingesteckten Adapter |
| Latenz | gering | etwas höher, einmal „Latenz messen“ |
| Referenztöne | gut hörbar | eingebaute Lautsprecher haben kaum Bass, Kopfhörer helfen |

Hinweise fürs iPad:
- Adapter **vor** „Audio starten“ einstecken.
- Bluetooth-Kopfhörer verzögern das Metronom deutlich. Für Rhythmusübungen Lautsprecher oder Kabel nutzen.
- „Teilen → Zum Home-Bildschirm“ macht daraus eine App im Vollbild.
- Mac und iPad speichern den Fortschritt jeweils getrennt. Mit „Fortschritt sichern“ und „Fortschritt laden“ in den Einstellungen nimmst du ihn mit.
- Safari löscht Daten von Webseiten, die 7 Tage nicht geöffnet wurden. Als App auf dem Home-Bildschirm passiert das nicht.

## Ohne Bass ausprobieren

In den Einstellungen den **Testmodus** einschalten: Dann zählt ein Klick aufs Griffbrett als gespielter Ton.

## Technik

Reines HTML/CSS/JavaScript ohne Build-Schritt und ohne Abhängigkeiten. Tonhöhenerkennung mit dem YIN-Algorithmus (Web Audio API), Metronom mit vorausgeplanten Klicks. Gehostet über GitHub Pages, weil der Browser den Audio-Eingang nur über HTTPS freigibt.

Lokal starten: `npx http-server .` und `http://localhost:8080` öffnen.

```
index.html          Grundgerüst
css/style.css       Aussehen
js/app.js           Ansichten, Lektionsablauf, Feedback
js/lessons.js       Lernpfad (neue Lektionen hier eintragen)
js/pitch.js         Tonhöhenerkennung
js/listener.js      Anschlag- und Tonerkennung aus dem Eingang
js/audio.js         Eingang, Referenzton-Synth, Metronom
js/fretboard.js     Griffbrett (SVG)
js/notation.js      Notenzeile und Tabulatur (SVG)
js/tuner.js         Stimmgerät
js/progress.js      Fortschritt, Bestwerte, Wiederholungsplan, Wochenziel (localStorage)
js/badges.js        Meilensteine
js/ear.js           Gehörbildung (Aufgaben je Stufe)
js/songs.js         eingebaute Songs, Import (Guitar Pro, MusicXML)
js/score.js         Notenbild mit Rhythmus (Songs, Lesetrainer)
js/reading.js       Lesetrainer (Phrasen je Stufe)
vendor/alphatab/    alphaTab (MPL-2.0), nur zum Einlesen von Dateien
```

## Unterstützen

Der Bass-Lehrer ist kostenlos und ohne Werbung. Wenn er dir hilft, freue ich mich über eine kleine Spende: [Spenden ♥](SPENDEN-LINK-EINTRAGEN) <!-- PLATZHALTER: Spenden-Link hier und in js/config.js eintragen -->
