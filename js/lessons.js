// Lernpfad. Positionen sind [Saite, Bund], Saite 0 = E (tief) … 3 = G (hoch).
// Alle Grooves sind eigene Übungsgrooves, keine nachgebauten Songs.
//
// Schritt-Typen:
//   info   – Erklärung
//   tune   – alle vier Saiten stimmen
//   play   – Töne nacheinander spielen (ohne Zeitdruck)
//   rhythm – Töne zum Metronom spielen (Timing wird bewertet)
//   quiz   – Griffbrett-Quiz: angezeigten Ton finden

const q = (b, s, f) => ({ b, s, f });

export const UNITS = ['Grundlagen', 'Funk', 'Soul', 'Jazz', 'Acid Jazz'];

export const LESSONS = [
  {
    id: 'g1', unit: 'Grundlagen', title: 'Einrichten und Stimmen', minutes: 10,
    goal: 'Bass anschließen, Audio starten und alle vier Saiten stimmen.',
    steps: [
      { type: 'info', title: 'So hört dich die App', html: `
        <p>Verbinde den Kopfhörer- oder Line-Ausgang deines Verstärkers über den Adapter (Klinke auf USB-C) mit deinem Mac oder iPad.
        Tippe dann oben auf <b>Audio starten</b> und erlaube den Zugriff auf das Mikrofon. Der Adapter gilt für den Browser als Mikrofon.</p>
        <p>Spiel eine leere Saite: Die Pegelanzeige oben sollte ausschlagen. Wenn nicht, wähle in den <b>Einstellungen</b> den richtigen Eingang
        oder dreh den Verstärker etwas lauter.</p>
        <p>Ohne Verbindung geht es notfalls auch mit dem eingebauten Mikrofon, die Erkennung ist dann aber ungenauer.</p>` },
      { type: 'info', title: 'Was beim Stimmen passiert', html: `
        <p>Die vier Saiten heißen von der dicksten zur dünnsten <b>E – A – D – G</b>. Merksatz: <i>„Eine Alte Dame Geht.“</i></p>
        <p>Spiel eine Saite und lass sie klingen. Die Nadel zeigt, ob der Ton zu tief (links) oder zu hoch (rechts) ist.
        Dreh die passende Mechanik, bis die Anzeige grün wird. Tipp: Immer von unten an den Ton heranstimmen, dann hält die Stimmung besser.</p>` },
      { type: 'tune', title: 'Stimme alle vier Saiten' },
    ],
  },
  {
    id: 'g2', unit: 'Grundlagen', title: 'Die vier leeren Saiten', minutes: 15,
    goal: 'Saiten sicher finden und mit Zeige- und Mittelfinger im Wechsel anschlagen.',
    steps: [
      { type: 'info', title: 'Haltung und Anschlag', html: `
        <p>Setz dich aufrecht hin, der Bass liegt auf dem rechten Oberschenkel, der Hals zeigt leicht nach oben.</p>
        <p>Den rechten Daumen legst du auf den Tonabnehmer. Zupfe mit <b>Zeigefinger und Mittelfinger im Wechsel</b>:
        Der Finger zieht über die Saite und bleibt auf der nächsttieferen Saite liegen. Das nennt man <i>Wechselschlag</i>.</p>
        <p>Klick auf <b>Vorspielen</b>, um zu hören, wie es klingen soll. Danach bist du dran.</p>` },
      { type: 'play', title: 'Von tief nach hoch und zurück', notes: [[0,0],[1,0],[2,0],[3,0],[3,0],[2,0],[1,0],[0,0]] },
      { type: 'play', title: 'Sprünge zwischen den Saiten', notes: [[0,0],[2,0],[1,0],[3,0],[0,0],[3,0],[1,0],[2,0]] },
    ],
  },
  {
    id: 'g3', unit: 'Grundlagen', title: 'Im Takt: Viertelnoten', minutes: 15,
    goal: 'Gleichmäßig zum Metronom spielen.',
    steps: [
      { type: 'info', title: 'Zählen lernen', html: `
        <p>Fast jede Musik in Funk, Soul und Jazz steht im <b>4/4-Takt</b>: Man zählt „1 – 2 – 3 – 4“ und fängt wieder von vorn an.
        Jeder dieser Schläge ist eine <b>Viertelnote</b>. Die „1“ klickt das Metronom höher.</p>
        <p>Zuerst kommt ein Takt zum Einzählen. Spiel dann genau auf jeden Klick. Die App zeigt dir, ob du zu früh oder zu spät bist.</p>
        <p>Als Bassist bist du zusammen mit dem Schlagzeug für den Puls der Band zuständig. Gleichmäßig zu spielen ist darum wichtiger als schnell.</p>` },
      { type: 'rhythm', title: 'Leere E-Saite, 60 BPM', bpm: 60, bars: 1, passes: 4,
        pattern: [q(0,0,0), q(1,0,0), q(2,0,0), q(3,0,0)] },
      { type: 'rhythm', title: 'E und A im Wechsel, 70 BPM', bpm: 70, bars: 2, passes: 3,
        pattern: [q(0,0,0), q(1,0,0), q(2,0,0), q(3,0,0), q(4,1,0), q(5,1,0), q(6,1,0), q(7,1,0)] },
    ],
  },
  {
    id: 'g4', unit: 'Grundlagen', title: 'Linke Hand: ein Finger pro Bund', minutes: 15,
    goal: 'Mit der Greifhand sauber greifen, jeder Finger hat seinen Bund.',
    steps: [
      { type: 'info', title: 'Die Greifhand', html: `
        <p>Der Daumen der linken Hand liegt locker hinter dem Hals, etwa hinter dem Mittelfinger.
        Jeder Finger ist für einen Bund zuständig: <b>Zeigefinger = 1. Bund, Mittelfinger = 2., Ringfinger = 3., kleiner Finger = 4.</b></p>
        <p>Drück die Saite kurz <i>vor</i> dem Bundstäbchen, nicht darauf. Dann klingt der Ton sauber und du brauchst wenig Kraft.</p>
        <p>Ein <b>Bund</b> weiter heißt: Der Ton wird einen Halbton höher.</p>` },
      { type: 'play', title: 'E-Saite: Bund 0 bis 4', notes: [[0,0],[0,1],[0,2],[0,3],[0,4],[0,3],[0,2],[0,1],[0,0]] },
      { type: 'play', title: 'Fingerübung über zwei Saiten', notes: [[1,1],[1,2],[1,3],[1,4],[2,1],[2,2],[2,3],[2,4],[2,4],[2,3],[2,2],[2,1],[1,4],[1,3],[1,2],[1,1]] },
    ],
  },
  {
    id: 'g5', unit: 'Grundlagen', title: 'Notennamen auf E- und A-Saite', minutes: 20,
    goal: 'Die Stammtöne auf den beiden tiefen Saiten kennen und in der Notenzeile erkennen.',
    steps: [
      { type: 'info', title: 'Die sieben Stammtöne', html: `
        <p>Es gibt sieben Stammtöne: <b>C D E F G A H</b>. Dazwischen liegen die Töne mit Kreuz (♯), z. B. F♯ zwischen F und G.</p>
        <p>Wichtig: Zwischen <b>E und F</b> und zwischen <b>H und C</b> liegt kein weiterer Ton. Dort sind die Töne nur einen Bund auseinander,
        sonst zwei Bünde.</p>
        <p>Unter dem Griffbrett siehst du jetzt immer dieselben Töne als <b>Note</b> (Bassschlüssel) und als <b>Tab</b> (Zahl = Bund).
        So lernst du die Noten nebenbei mit.</p>` },
      { type: 'play', title: 'E-Saite: E F G A', notes: [[0,0],[0,1],[0,3],[0,5],[0,3],[0,1],[0,0]] },
      { type: 'play', title: 'A-Saite: A H C D', notes: [[1,0],[1,2],[1,3],[1,5],[1,3],[1,2],[1,0]] },
      { type: 'quiz', title: 'Quiz: Finde den Ton', strings: [0,1], frets: [0,5], naturalOnly: true, count: 8 },
    ],
  },
  {
    id: 'g6', unit: 'Grundlagen', title: 'Notennamen auf D- und G-Saite', minutes: 20,
    goal: 'Stammtöne auf allen vier Saiten bis zum 5. Bund finden.',
    steps: [
      { type: 'info', title: 'Gleiches Muster, zwei Saiten höher', html: `
        <p>Auf der D-Saite liegen <b>D E F G</b>, auf der G-Saite <b>G A H C</b>. Achte auf die Abstände:
        E–F und H–C liegen direkt nebeneinander.</p>
        <p>Übrigens: Der 5. Bund einer Saite klingt genauso wie die nächste leere Saite. Das kannst du auch zum Stimmen nutzen.</p>` },
      { type: 'play', title: 'D-Saite: D E F G', notes: [[2,0],[2,2],[2,3],[2,5],[2,3],[2,2],[2,0]] },
      { type: 'play', title: 'G-Saite: G A H C', notes: [[3,0],[3,2],[3,4],[3,5],[3,4],[3,2],[3,0]] },
      { type: 'quiz', title: 'Quiz: alle Saiten bis Bund 5', strings: [0,1,2,3], frets: [0,5], naturalOnly: true, count: 10 },
    ],
  },
  {
    id: 'g7', unit: 'Grundlagen', title: 'Die C-Dur-Tonleiter', minutes: 20,
    goal: 'Eine Tonleiter über drei Saiten spielen, erst frei, dann im Takt.',
    steps: [
      { type: 'info', title: 'Was ist eine Tonleiter?', html: `
        <p>Eine Tonleiter ist eine Folge von Tönen von einem Grundton bis zu seiner Oktave. Die <b>C-Dur-Tonleiter</b> besteht nur aus
        Stammtönen: C D E F G A H C.</p>
        <p>Fingersatz: C mit dem Mittelfinger (3. Bund A-Saite), D mit dem kleinen Finger, E mit dem Zeigefinger auf der D-Saite und so weiter.
        Das Griffbrett zeigt dir immer den nächsten Ton.</p>` },
      { type: 'play', title: 'C-Dur aufwärts und abwärts', notes: [[1,3],[1,5],[2,2],[2,3],[2,5],[3,2],[3,4],[3,5],[3,4],[3,2],[2,5],[2,3],[2,2],[1,5],[1,3]] },
      { type: 'rhythm', title: 'C-Dur aufwärts im Takt, 70 BPM', bpm: 70, bars: 2, passes: 3,
        pattern: [q(0,1,3), q(1,1,5), q(2,2,2), q(3,2,3), q(4,2,5), q(5,3,2), q(6,3,4), q(7,3,5)] },
    ],
  },
  {
    id: 'g8', unit: 'Grundlagen', title: 'Grundton und Quinte', minutes: 20,
    goal: 'Das wichtigste Bass-Muster: Grundton und Quinte.',
    steps: [
      { type: 'info', title: 'Die Quinte', html: `
        <p>Der <b>Grundton</b> ist der Ton, nach dem ein Akkord heißt (bei C-Dur das C). Die <b>Quinte</b> ist der fünfte Ton der Tonleiter
        (bei C das G). Grundton und Quinte klingen fast immer gut, darum sind sie das Fundament unzähliger Basslinien.</p>
        <p>Auf dem Griffbrett ist das immer die gleiche Form: <b>eine Saite höher, zwei Bünde weiter</b>.</p>` },
      { type: 'play', title: 'C – G und F – C', notes: [[1,3],[2,5],[1,3],[2,5],[0,1],[1,3],[0,1],[1,3]] },
      { type: 'rhythm', title: 'Grundton-Quinte im Takt, 70 BPM', bpm: 70, bars: 2, passes: 3,
        pattern: [q(0,1,3), q(1,1,3), q(2,2,5), q(3,2,5), q(4,0,1), q(5,0,1), q(6,1,3), q(7,1,3)] },
    ],
  },
  {
    id: 'g9', unit: 'Grundlagen', title: 'Achtelnoten', minutes: 15,
    goal: 'Zwei gleichmäßige Töne pro Schlag spielen.',
    steps: [
      { type: 'info', title: '1 und 2 und …', html: `
        <p>Eine <b>Achtelnote</b> ist halb so lang wie eine Viertelnote. Man zählt „1 und 2 und 3 und 4 und“.
        Auf die Zahlen fällt der Klick, auf das „und“ genau dazwischen.</p>
        <p>Achtel sind die Grundlage für Funk und Acid Jazz. Bleib locker im Wechselschlag.</p>` },
      { type: 'rhythm', title: 'Achtel auf der E-Saite, 60 BPM', bpm: 60, bars: 1, passes: 4,
        pattern: [0,0.5,1,1.5,2,2.5,3,3.5].map(b => q(b,0,0)) },
      { type: 'rhythm', title: 'Achtel E und A, 70 BPM', bpm: 70, bars: 1, passes: 4,
        pattern: [q(0,0,0), q(0.5,0,0), q(1,0,0), q(1.5,0,0), q(2,1,0), q(2.5,1,0), q(3,1,0), q(3.5,1,0)] },
    ],
  },
  {
    id: 'f1', unit: 'Funk', title: 'Funk: der Oktaven-Groove', minutes: 20,
    goal: 'Oktaven greifen und kurz, präzise auf Achteln spielen.',
    steps: [
      { type: 'info', title: 'Funk lebt von Präzision', html: `
        <p>Im Funk sind die Töne oft <b>kurz</b>: Nach dem Anschlag nimmst du den Druck der Greifhand leicht weg, damit der Ton abreißt.
        Die Pausen sind genauso wichtig wie die Töne.</p>
        <p>Die <b>Oktave</b> ist derselbe Ton, nur höher. Form: <b>zwei Saiten höher, zwei Bünde weiter</b>.
        Greif den Grundton mit dem Zeigefinger und die Oktave mit dem Ringfinger oder kleinen Finger.</p>` },
      { type: 'play', title: 'Oktaven finden', notes: [[0,0],[2,2],[0,3],[2,5],[1,0],[3,2],[1,2],[3,4]] },
      { type: 'rhythm', title: 'Oktaven-Groove, 70 BPM', bpm: 70, bars: 1, passes: 4,
        pattern: [q(0,0,0), q(0.5,2,2), q(1,0,0), q(1.5,2,2), q(2,0,3), q(2.5,2,5), q(3,1,0), q(3.5,3,2)] },
      { type: 'rhythm', title: 'Oktaven-Groove, 88 BPM', bpm: 88, bars: 1, passes: 4,
        pattern: [q(0,0,0), q(0.5,2,2), q(1,0,0), q(1.5,2,2), q(2,0,3), q(2.5,2,5), q(3,1,0), q(3.5,3,2)] },
    ],
  },
  {
    id: 's1', unit: 'Soul', title: 'Soul: Grundton, Quinte, Oktave', minutes: 20,
    goal: 'Eine Soul-Linie mit Synkope: ein Ton kommt auf das „und“.',
    steps: [
      { type: 'info', title: 'Entspannt hinter dem Schlag', html: `
        <p>Soul-Bass klingt <b>warm und rund</b>: Töne lang klingen lassen, weich anschlagen, eher in der Nähe des Halses zupfen.</p>
        <p>Neu ist die <b>Synkope</b>: Ein Ton kommt nicht auf den Klick, sondern auf das „und“ dazwischen (hier auf „2 und“).
        Das gibt der Linie Schwung.</p>
        <p>Muster: Grundton, Quinte (eine Saite höher, zwei Bünde weiter), Oktave (zwei Saiten höher, zwei Bünde weiter).</p>` },
      { type: 'play', title: 'Die Töne der Linie', notes: [[1,0],[2,2],[3,2],[2,2],[0,0],[1,2],[2,2],[1,2]] },
      { type: 'rhythm', title: 'Soul-Linie, 72 BPM', bpm: 72, bars: 2, passes: 3,
        pattern: [q(0,1,0), q(1.5,2,2), q(2,3,2), q(3,2,2), q(4,0,0), q(5.5,1,2), q(6,2,2), q(7,1,2)] },
    ],
  },
  {
    id: 'j1', unit: 'Jazz', title: 'Jazz: Walking Bass, erste Schritte', minutes: 25,
    goal: 'Über die Akkordfolge Dm7 – G7 – Cmaj7 „laufen“.',
    steps: [
      { type: 'info', title: 'Was ist Walking Bass?', html: `
        <p>Im Jazz spielt der Bass oft auf <b>jeden Schlag einen Ton</b>, als würde er gehen. Die Grundregel:</p>
        <ul><li>Schlag 1: der <b>Grundton</b> des Akkords</li>
        <li>Schlag 2 und 3: Töne aus dem Akkord (Terz, Quinte)</li>
        <li>Schlag 4: ein <b>Annäherungston</b>, einen Halbton über oder unter dem nächsten Grundton</li></ul>
        <p>Die Folge <b>Dm7 – G7 – Cmaj7</b> (die „II-V-I“) ist die wichtigste Akkordfolge im Jazz.</p>` },
      { type: 'play', title: 'Die Linie in Ruhe', notes: [[2,0],[2,3],[3,2],[3,1],[0,3],[1,2],[1,5],[1,4],[1,3],[2,2],[2,5],[1,4]] },
      { type: 'rhythm', title: 'Walking, 80 BPM', bpm: 80, bars: 3, passes: 2,
        pattern: [q(0,2,0), q(1,2,3), q(2,3,2), q(3,3,1), q(4,0,3), q(5,1,2), q(6,1,5), q(7,1,4), q(8,1,3), q(9,2,2), q(10,2,5), q(11,1,4)] },
      { type: 'rhythm', title: 'Walking, 100 BPM', bpm: 100, bars: 3, passes: 2,
        pattern: [q(0,2,0), q(1,2,3), q(2,3,2), q(3,3,1), q(4,0,3), q(5,1,2), q(6,1,5), q(7,1,4), q(8,1,3), q(9,2,2), q(10,2,5), q(11,1,4)] },
    ],
  },
  {
    id: 'a1', unit: 'Acid Jazz', title: 'Acid Jazz: Moll-Pentatonik-Groove', minutes: 25,
    goal: 'Mit der E-Moll-Pentatonik einen treibenden Groove spielen.',
    steps: [
      { type: 'info', title: 'Die Moll-Pentatonik', html: `
        <p>Acid Jazz verbindet Jazz-Harmonien mit Funk- und Hip-Hop-Grooves. Viele Linien bauen auf der <b>Moll-Pentatonik</b> auf,
        einer Tonleiter mit nur fünf Tönen. In E-Moll: <b>E G A H D</b>.</p>
        <p>Das Schöne: Mit diesen Tönen klingt fast nichts falsch. Darum ist sie perfekt zum Improvisieren.</p>` },
      { type: 'play', title: 'E-Moll-Pentatonik', notes: [[0,0],[0,3],[1,0],[1,2],[2,0],[2,2],[2,0],[1,2],[1,0],[0,3],[0,0]] },
      { type: 'rhythm', title: 'Pentatonik-Groove, 80 BPM', bpm: 80, bars: 1, passes: 4,
        pattern: [q(0,0,0), q(1,2,2), q(1.5,2,0), q(2,1,2), q(2.5,1,0), q(3,0,3), q(3.5,1,0)] },
      { type: 'rhythm', title: 'Pentatonik-Groove, 95 BPM', bpm: 95, bars: 1, passes: 4,
        pattern: [q(0,0,0), q(1,2,2), q(1.5,2,0), q(2,1,2), q(2.5,1,0), q(3,0,3), q(3.5,1,0)] },
    ],
  },
];

export function lessonById(id) { return LESSONS.find(l => l.id === id); }
