// Ablauf des YouTube-Videos: eine Quelle für Sprechskript, Rohschnitt, Untertitel und Kapitelmarken.
// Arten: titel/kapitel/ende = Karte; kamera = Platzhalter für Marcos Kamera-Einspieler;
// broll = Bildschirmaufnahme (scene = Name in record.js); karte = Textkarte unter dem Voice-over.
// text = was Marco spricht. [eckige Klammern] = Regie oder persönliche Ergänzung, wird nicht gezählt.

const WPS = 2.3; // Sprechtempo: ca. 140 Wörter pro Minute

const chapters = [
  {
    title: 'Intro', segments: [
      { kind: 'kamera', text: 'Ich will E-Bass spielen lernen. Ich kann keine Noten, ich habe kein Gefühl dafür, wie ein Ton klingen soll, und ich will erst mal kein Geld für Abos oder Unterricht ausgeben.' },
      { kind: 'broll', scene: 'teaser', text: 'Also habe ich mir meinen eigenen Bass-Lehrer gebaut. Genauer gesagt: Eine KI hat ihn gebaut, und ich habe gesagt, was er können soll.' },
      { kind: 'kamera', text: 'In diesem Video zeige ich dir, warum ich das gemacht habe, wie das abgelaufen ist und was die App heute kann.' },
      { kind: 'titel' },
    ],
  },
  {
    title: 'Das Problem', segments: [
      { kind: 'kamera', text: 'Fangen wir beim Problem an. Ich bin kompletter Anfänger. [Optional ein Satz von dir: warum ausgerechnet Bass?] Der naheliegende Weg ist YouTube. Da gibt es tolle Lehrer und unzählige Videos.' },
      { kind: 'karte', card: 'problem1', text: 'Aber ich habe schnell gemerkt: Das Video spielt vor, und ich spiele nach. Ob ich das richtig mache, sagt mir keiner. Das Video hört mir nicht zu.' },
      { kind: 'karte', card: 'problem2', text: 'Dazu kommt: Viele Tutorials setzen Noten oder Tabs voraus, und ich wusste anfangs nicht mal, welcher Ton wo auf dem Griffbrett liegt.' },
      { kind: 'karte', card: 'problem3', text: 'Und das Wichtigste: Mir fehlt das Gefühl, wie ein Ton klingen soll. Ist das jetzt ein A oder ein B? Bin ich im Takt, oder schleppe ich? Als Anfänger hörst du das einfach noch nicht.' },
    ],
  },
  {
    title: 'Warum keine Lern-App oder kein Lehrer?', segments: [
      { kind: 'kamera', text: 'Natürlich gibt es dafür Lösungen. Es gibt Lern-Apps, die zuhören und Feedback geben, und ein echter Lehrer ist sowieso das Beste. Beides kostet aber Geld, meistens jeden Monat. Und bevor ich weiß, ob ich in einem halben Jahr noch dabei bin, wollte ich das nicht ausgeben. Also war die Frage: Geht das auch anders?' },
    ],
  },
  {
    title: 'Die Idee: KI baut, ich gebe die Richtung vor', segments: [
      { kind: 'kamera', text: 'Meine Idee: Ich lasse mir mit KI ein eigenes Lern-Tool bauen. Ich habe dabei nicht selbst programmiert.' },
      { kind: 'karte', card: 'rollen', text: 'Den Code, die Lektionen und die Texte hat das KI-Modell Claude von Anthropic geschrieben. Meine Rolle war eine andere: Ich habe beschrieben, was ich brauche, Entscheidungen getroffen, alles ausprobiert und gesagt, was nicht passt.' },
      { kind: 'karte', card: 'anfrage', text: 'Am Anfang stand eine einzige Nachricht, im Grunde genau das Problem, das ich dir gerade erzählt habe. Dazu ein paar Eckdaten: Viersaiter, Standardstimmung, Rechtshänder. Der Bass geht über den Verstärker und einen Adapter von Klinke auf USB-C in den Mac oder das iPad. Und ich wollte zuerst das Griffbrett sehen, die Noten sollten nebenher mitlaufen.' },
      { kind: 'broll', scene: 'github', text: 'Daraus ist Schritt für Schritt eine Web-App entstanden. Jede Erweiterung kam als Änderungsvorschlag auf GitHub, als sogenannter Pull Request. Ich habe ihn mir angesehen, getestet und erst dann übernommen. Die ersten neun davon an einem einzigen Tag. Die App läuft kostenlos über GitHub Pages, ohne Konto und ohne Abo.' },
    ],
  },
  {
    title: 'Anschließen und Stimmen', segments: [
      { kind: 'kamera', regie: 'Kamera-Einspieler: Nahaufnahme Bass, Kabel in den Verstärker, Adapter in den Mac.', text: 'Jetzt zeige ich dir das Tool. Ganz am Anfang: Bass anschließen. Verstärker, Kabel, Adapter, Mac.' },
      { kind: 'broll', scene: 'stimmen', text: 'In der App auf „Audio starten“ tippen, Mikrofonzugriff erlauben, fertig. Ab jetzt hört die App jeden Ton, den ich spiele. Das Erste ist das Stimmgerät. Ich zupfe eine Saite und sehe sofort, ob sie zu tief oder zu hoch ist. Klingt banal, aber genau das hat mir am Anfang gefehlt: eine Rückmeldung, die ich verstehe.' },
    ],
  },
  {
    title: 'Griffbrett zuerst, Noten nebenbei', segments: [
      { kind: 'broll', scene: 'griffbrett', text: 'Im Mittelpunkt steht das Griffbrett. Ich tippe einen Punkt an und höre den Ton. Wenn ich spiele, zeigt mir die App orange, wo derselbe Ton noch überall liegt.' },
      { kind: 'broll', scene: 'noten', text: 'Darunter laufen die gleichen Töne als Notenzeile und als Tab mit. Ich muss also keine Noten können, um anzufangen, lerne sie aber nebenbei. Die Notennamen kann ich später Stück für Stück ausblenden.' },
    ],
  },
  {
    title: 'Lektionen mit Live-Feedback', segments: [
      { kind: 'broll', scene: 'lektionen', text: 'Der Kern sind die Lektionen. Dreizehn Stück, von „Einrichten und Stimmen“ über Rhythmus, Notennamen und die erste Tonleiter bis zu Grooves aus Funk, Soul, Jazz und Acid Jazz.' },
      { kind: 'broll', scene: 'lektion', text: 'Jede Lektion zeigt mir, was ich spielen soll, und während ich spiele, wird jeder Ton grün oder rot. Kein Raten mehr, ob es stimmt.' },
      { kind: 'kamera', regie: 'Optional: ein echter Take. Du spielst diese Übung, die App im Bild-im-Bild.', text: '[Optional: ein kurzer echter Take von dir mit dem Bass, ca. 10 Sekunden, ohne Sprechen.]', dur: 10 },
    ],
  },
  {
    title: 'Dranbleiben: Tagesplan, Rhythmus, Gehör, Songs', segments: [
      { kind: 'broll', scene: 'heute', text: 'Damit ich dranbleibe, gibt es jeden Tag einen Plan für 30 bis 45 Minuten: Aufwärmen, Wiederholungen, eine neue Lektion, ein Quiz, frei spielen. Statt einer Serie, die reißt, wenn ich mal einen Tag aussetze, gibt es ein Wochenziel.' },
      { kind: 'broll', scene: 'rhythmus', text: 'Bei Rhythmusübungen läuft ein Metronom, und die App sagt mir in Millisekunden, ob ich pünktlich war, knapp dran oder daneben. Geschaffte Lektionen kommen nach ein paar Tagen zurück, jedes Mal etwas schwieriger.' },
      { kind: 'broll', scene: 'hoeren', text: 'Fürs Gehör gibt es eigene Übungen: Töne und kleine Motive nachspielen, Intervalle erkennen, den Grundton eines Akkords finden. Genau das Gefühl für Töne, das mir gefehlt hat.' },
      { kind: 'broll', scene: 'songs', text: 'Und irgendwann will man ja Musik machen: Im Song-Modus spiele ich ganze Stücke mit Schlagzeug, in meinem Tempo, schwierige Stellen in der Schleife.' },
      { kind: 'broll', scene: 'lesen', text: 'Und der Lesetrainer bringt mir in fünf Stufen das Notenlesen bei, erst in Ruhe, dann im Takt.' },
    ],
  },
  {
    title: 'Mein Fazit', segments: [
      { kind: 'kamera', text: 'Was habe ich daraus gelernt? Erstens: Man muss nicht programmieren können, um sich ein Werkzeug zu bauen, das genau zum eigenen Problem passt. Man muss aber sehr genau sagen können, was man will, und ehrlich testen.' },
      { kind: 'kamera', text: 'Zweitens: Die KI ersetzt keinen guten Lehrer. Sie hat auch Fehler gemacht, und manches habe ich erst beim Ausprobieren gemerkt. [Ein konkretes Beispiel von dir.] Aber für den Einstieg ist sie ein geduldiger Begleiter, der immer zuhört.' },
      { kind: 'kamera', text: 'Und drittens: [Dein ehrlicher Stand nach den ersten Wochen, zum Beispiel: Ich übe mehr, seit ich eine Rückmeldung bekomme.]', dur: 7 },
    ],
  },
  {
    title: 'Selbst ausprobieren', segments: [
      { kind: 'broll', scene: 'transparenz', text: 'Die App ist kostenlos und läuft im Browser auf Mac und iPad. In der App steht übrigens auch offen, dass sie mit KI entwickelt wurde.' },
      { kind: 'kamera', text: 'Den Link findest du in der Beschreibung. Wenn du sie ausprobierst, schreib mir in die Kommentare, was dir fehlt oder was nicht funktioniert. Und wenn du sehen willst, ob ich in ein paar Monaten wirklich Bass spielen kann: Abonnier den Kanal. Bis dann!' },
      { kind: 'ende' },
    ],
  },
];

const FIXED = { titel: 4, kapitel: 2.5, ende: 8 };
const spoken = t => (t || '').replace(/\[[^\]]*\]/g, ' ').trim();
const words = t => spoken(t).split(/\s+/).filter(Boolean).length;

function build() {
  const segs = []; let t = 0;
  chapters.forEach((ch, ci) => {
    const start = t;
    ch.segments.forEach((s, si) => {
      if (ci > 0 && si === 0) { segs.push({ kind: 'kapitel', chapter: ci, title: ch.title, start: t, dur: FIXED.kapitel }); t += FIXED.kapitel; }
      const dur = s.dur || FIXED[s.kind] || Math.max(4, Math.ceil((words(s.text) / WPS + 1.0) * 2) / 2);
      segs.push({ ...s, chapter: ci, chapterTitle: ch.title, start: t, dur }); t += dur;
    });
    ch.start = start;
  });
  return { segs, chapters, total: t };
}

const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
module.exports = { build, fmt, spoken, words };

if (require.main === module) {
  const { segs, chapters, total } = build();
  chapters.forEach(c => console.log(fmt(c.start), c.title));
  console.log('Gesamt', fmt(total), '·', segs.reduce((n, s) => n + words(s.text), 0), 'Wörter');
}
