// Songs: eingebaute Stücke (eigene Basslinien, nur gemeinfreie Melodien/Formen)
// und importierte Dateien (Guitar Pro, MusicXML), die nur lokal gespeichert werden.
import { STRINGS, positionsFor } from './notes.js';

// Schreibweise je Takt: "[Akkord] A3/4 D2/8 r/8 E0/2."
//   Saite (E A D G) + Bund, "/" Notenwert (1 2 4 8 16), "." = punktiert, r = Pause.
const SI = { E: 0, A: 1, D: 2, G: 3 };
export function parseBars(bars, bpb = 4) {
  const notes = [], chords = {};
  bars.forEach((bar, bi) => {
    let pos = bi * bpb;
    bar.trim().split(/\s+/).forEach(tok => {
      if (!tok) return;
      const ch = tok.match(/^\[(.+)\]$/);
      if (ch) { chords[bi] = ch[1]; return; }
      const m = tok.match(/^(?:([EADG])(\d+)|r)\/(\d+)(\.?)$/);
      if (!m) throw new Error(`Unbekanntes Zeichen „${tok}“ in Takt ${bi + 1}`);
      let d = 4 / +m[3];
      if (m[4]) d *= 1.5;
      if (m[1]) {
        const s = SI[m[1]], f = +m[2];
        notes.push({ b: pos, d, s, f, midi: STRINGS[s].midi + f });
      }
      pos += d;
    });
    if (Math.abs(pos - (bi + 1) * bpb) > 1e-6) throw new Error(`Takt ${bi + 1} hat ${pos - bi * bpb} statt ${bpb} Schläge`);
  });
  return { notes, chords, bars: bars.length };
}

const rep = (arr, n) => Array.from({ length: n }, () => arr).flat();

// Hinweis zu Rechten: Melodien von „When the Saints“ und die 12-Takt-Bluesform sind
// traditionell und gemeinfrei. Alle Basslinien hier sind selbst geschrieben.
const RAW = [
  {
    id: 'saints', title: 'When the Saints Go Marching In', style: 'Traditional', lesson: 'g8', bpm: 90,
    info: 'Traditioneller Spiritual, gemeinfrei. Die Basslinie spielt Grundton und Quinte in halben Noten, genau wie in der Lektion „Grundton und Quinte“.',
    bars: [
      '[C] A3/2 E3/2', 'A3/2 E3/2', 'A3/2 E3/2', 'A3/2 E3/2',
      '[C] A3/2 E3/2', 'A3/2 E3/2', '[G] E3/2 A5/2', 'E3/2 A5/2',
      '[C] A3/2 E3/2', '[C7] A3/2 E3/2', '[F] E1/2 A3/2', 'E1/2 A3/2',
      '[C] A3/2 E3/2', '[G] E3/2 A5/2', '[C] A3/2 E3/2', 'A3/1',
    ],
  },
  {
    id: 'blues-a', title: '12-Takt-Blues in A', style: 'Blues', lesson: 'g7', bpm: 80,
    info: 'Die Bluesform ist traditionell. Die Linie läuft durch Grundton, Terz, Quinte, Sexte und kleine Septime: das klassische Boogie-Muster.',
    bars: [
      '[A7] A0/4 A4/4 D2/4 D4/4', 'D5/4 D4/4 D2/4 A4/4', 'A0/4 A4/4 D2/4 D4/4', 'D5/4 D4/4 D2/4 A4/4',
      '[D7] D0/4 D4/4 G2/4 G4/4', 'G5/4 G4/4 G2/4 D4/4', '[A7] A0/4 A4/4 D2/4 D4/4', 'D5/4 D4/4 D2/4 A4/4',
      '[E7] E0/4 E4/4 A2/4 A4/4', '[D7] D0/4 D4/4 G2/4 G4/4', '[A7] A0/4 A4/4 D2/4 D4/4', '[E7] E0/4 E4/4 A2/4 A4/4',
    ],
  },
  {
    id: 'oktaven-party', title: 'Oktaven-Party', style: 'Funk (eigenes Stück)', lesson: 'f1', bpm: 88,
    info: 'Eigenes Stück aus dem Oktaven-Groove der Funk-Lektion. Im B-Teil wandert derselbe Griff auf die A-Saite.',
    bars: [
      ...rep(['[E7] E0/8 D2/8 E0/8 D2/8 E3/8 D5/8 A0/8 G2/8'], 4),
      ...rep(['[A7] A0/8 G2/8 A0/8 G2/8 A3/8 G5/8 E0/8 D2/8'], 2),
      ...rep(['[E7] E0/8 D2/8 E0/8 D2/8 E3/8 D5/8 A0/8 G2/8'], 2),
    ],
  },
  {
    id: 'sonntagssoul', title: 'Sonntagssoul', style: 'Soul (eigenes Stück)', lesson: 's1', bpm: 72,
    info: 'Eigenes Stück mit der Synkopen-Linie aus der Soul-Lektion. Im Mittelteil spielst du dasselbe Muster ab dem 5. Bund.',
    bars: [
      '[Am] A0/4. D2/8 G2/4 D2/4', '[Em] E0/4. A2/8 D2/4 A2/4',
      '[Am] A0/4. D2/8 G2/4 D2/4', '[Em] E0/4. A2/8 D2/4 A2/4',
      '[Dm] A5/4. D7/8 G7/4 D7/4', '[Am] E5/4. A7/8 D7/4 A7/4',
      '[Am] A0/4. D2/8 G2/4 D2/4', '[Em] E0/4. A2/8 D2/4 A2/4',
      '[Am] A0/1',
    ],
  },
  {
    id: 'spaziergang', title: 'Kleiner Spaziergang', style: 'Jazz (eigenes Stück)', lesson: 'j1', bpm: 90,
    info: 'Eigenes Stück über die II-V-I in C. Takt 3 bleibt auf C, Takt 4 nähert sich mit einem Halbton von oben wieder dem D.',
    bars: rep([
      '[Dm7] D0/4 D3/4 G2/4 G1/4', '[G7] E3/4 A2/4 A5/4 A4/4',
      '[Cmaj7] A3/4 D2/4 D5/4 D2/4', '[Cmaj7] A3/4 D2/4 D5/4 D1/4',
    ], 2),
  },
  {
    id: 'neon-pentatonik', title: 'Neon-Pentatonik', style: 'Acid Jazz (eigenes Stück)', lesson: 'a1', bpm: 95,
    info: 'Eigenes Stück mit dem Pentatonik-Groove der Acid-Jazz-Lektion. Der B-Teil verschiebt den Groove nach A-Moll.',
    bars: [
      ...rep(['[Em7] E0/4 D2/8 D0/8 A2/8 A0/8 E3/8 A0/8'], 4),
      ...rep(['[Am7] A0/4 G2/8 G0/8 D2/8 D0/8 A3/8 D0/8'], 2),
      ...rep(['[Em7] E0/4 D2/8 D0/8 A2/8 A0/8 E3/8 A0/8'], 2),
    ],
  },
];

export const BUILTIN = RAW.map(r => ({ ...r, ...parseBars(r.bars), beatsPerBar: 4, builtin: true }));

// ---------------------------------------------------------------- importierte Songs (nur lokal)
const KEY = 'bass-lehrer-songs';
export function importedSongs() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]').map(unpack); } catch { return []; }
}
function unpack(s) { return { ...s, notes: s.notes.map(([b, d, midi, st, f]) => ({ b, d, midi, s: st, f })) }; }
function pack(s) { return { ...s, notes: s.notes.map(n => [n.b, n.d, n.midi, n.s, n.f]) }; }
export function saveImported(song) {
  const all = importedSongs().filter(s => s.id !== song.id);
  all.push(song);
  localStorage.setItem(KEY, JSON.stringify(all.map(pack)));
}
export function deleteImported(id) {
  localStorage.setItem(KEY, JSON.stringify(importedSongs().filter(s => s.id !== id).map(pack)));
}
export function songById(id) { return BUILTIN.find(s => s.id === id) || importedSongs().find(s => s.id === id) || null; }

let alphaTab = null;
async function loadAlphaTab() {
  if (!alphaTab) alphaTab = await import('../vendor/alphatab/alphaTab.core.min.mjs');
  return alphaTab;
}

/** Liest eine Guitar-Pro- oder MusicXML-Datei und gibt Score + Spurliste zurück. */
export async function readScoreFile(file) {
  const at = await loadAlphaTab();
  const bytes = new Uint8Array(await file.arrayBuffer());
  let score;
  try {
    score = at.importer.ScoreLoader.loadScoreFromBytes(bytes, new at.Settings());
  } catch (e) {
    throw new Error('Die Datei konnte nicht gelesen werden. Unterstützt werden Guitar Pro (.gp, .gp3, .gp4, .gp5, .gpx) und MusicXML (.xml, .musicxml, .mxl).');
  }
  const tracks = score.tracks.map((t, i) => {
    const tuning = (t.staves[0] && t.staves[0].tuning) || [];
    const isBass = /bass/i.test(t.name || '') || (tuning.length >= 4 && tuning.length <= 6 && Math.min(...tuning) < 40);
    return { index: i, name: t.name || `Spur ${i + 1}`, strings: tuning.length, isBass };
  });
  return { score, tracks };
}

/** Wandelt eine Spur in das Song-Format der App um. */
export function convertTrack(score, trackIndex, fileName) {
  const track = score.tracks[trackIndex];
  const staff = track.staves[0];
  const tuning = staff.tuning || [];
  const mb0 = score.masterBars[0];
  const bpb = mb0.timeSignatureNumerator * 4 / mb0.timeSignatureDenominator;
  const notes = [];
  let raised = 0;
  staff.bars.forEach(bar => {
    const barStart = bar.masterBar.start / 960;
    const voice = bar.voices[0];
    if (!voice) return;
    voice.beats.forEach(beat => {
      if (beat.isRest || !beat.notes.length) return;
      const b = barStart + beat.playbackStart / 960;
      const d = beat.playbackDuration / 960;
      // Bei Akkorden zählt der tiefste Ton.
      const n = [...beat.notes].sort((x, y) => x.realValue - y.realValue)[0];
      if (n.isTieDestination) {
        const prev = notes[notes.length - 1];
        if (prev) prev.d = b + d - prev.b;
        return;
      }
      let midi = n.realValue;
      let s = null, f = null;
      const ti = tuning.length - n.string;
      const sIdx = STRINGS.findIndex(st => st.midi === tuning[ti]);
      if (sIdx >= 0 && tuning[ti] + n.fret === midi) { s = sIdx; f = n.fret; }
      while (midi < STRINGS[0].midi) { midi += 12; raised++; }
      let fromFallback = false;
      if (s === null) {
        const pos = positionsFor(midi, 24).sort((a, c) => a[1] - c[1])[0];
        if (pos) [s, f] = pos;
        fromFallback = true;
      }
      notes.push({ b, d: Math.max(0.25, d), midi, s, f, fromFallback });
    });
  });
  // Noten für Bass werden eine Oktave höher notiert als sie klingen. Fehlen Saiten-Angaben
  // (typisch für MusicXML ohne Tab) und liegt alles hoch genug, eine Oktave tiefer setzen.
  let lowered = false;
  const noTab = !tuning.length || notes.every(n => n.fromFallback);
  if (noTab && notes.length && Math.min(...notes.map(n => n.midi)) - 12 >= STRINGS[0].midi) {
    notes.forEach(n => { n.midi -= 12; const pos = positionsFor(n.midi, 24).sort((a, c) => a[1] - c[1])[0]; if (pos) [n.s, n.f] = pos; });
    lowered = true;
  }
  notes.forEach(n => delete n.fromFallback);
  const bars = Math.max(1, score.masterBars.length);
  const title = score.title || fileName.replace(/\.[^.]+$/, '');
  return {
    id: 'imp-' + Date.now().toString(36), title, artist: score.artist || '', style: 'Importiert', bpm: Math.round(score.tempo || 100),
    beatsPerBar: bpb, timeNum: mb0.timeSignatureNumerator, timeDen: mb0.timeSignatureDenominator, bars, notes, chords: {},
    track: track.name, raised, lowered, hasRepeats: score.masterBars.some(m => m.isRepeatStart || m.repeatCount > 0),
  };
}

/** Importierten Song um eine Oktave verschieben (falls die Datei anders notiert ist). */
export function shiftImported(id, semis) {
  const song = importedSongs().find(s => s.id === id);
  if (!song) return null;
  song.notes.forEach(n => {
    n.midi += semis;
    const pos = positionsFor(n.midi, 24).sort((a, c) => a[1] - c[1])[0];
    if (pos) [n.s, n.f] = pos; else { n.s = null; n.f = null; }
  });
  song.lowered = false; song.raised = 0;
  saveImported(song);
  return song;
}
