// Gehörbildung: Aufgaben-Generatoren. Jede Übung hat vier Stufen.
// Eine Aufgabe beschreibt, was die App vorspielt und welche Antwort richtig ist.
import { pitchClass, positionsFor, STRINGS } from './notes.js';

const NATURAL = [0, 2, 4, 5, 7, 9, 11];
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const naturals = (a, b) => range(a, b).filter(m => NATURAL.includes(pitchClass(m)));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

/** Griffposition für einen Ton, möglichst tief am Hals (Bund 0–7). */
export function lowPos(m) {
  const p = positionsFor(m, 12).sort((a, b) => (a[1] > 7) - (b[1] > 7) || b[0] - a[0]);
  return p[0];
}

function seqTask(pool, len) {
  const notes = [];
  while (notes.length < len) {
    const m = pick(pool);
    if (m !== notes[notes.length - 1]) notes.push(m);
  }
  return { kind: 'play', play: notes, targets: notes };
}

const INTERVALS = {
  Halbton: 1, Ganzton: 2, 'kleine Terz': 3, 'große Terz': 4, Quarte: 5, Quinte: 7, 'kleine Septime': 10, Oktave: 12,
};
const IV_LEVELS = [
  ['Quinte', 'Oktave'],
  ['Quarte', 'Quinte', 'Oktave'],
  ['kleine Terz', 'große Terz', 'Quarte', 'Quinte', 'Oktave'],
  ['Halbton', 'Ganzton', 'kleine Terz', 'große Terz', 'Quarte', 'Quinte', 'kleine Septime', 'Oktave'],
];

const CHORD_LEVELS = [
  [[0, 'maj'], [5, 'maj'], [7, 'maj']],
  [[0, 'maj'], [5, 'maj'], [7, 'maj'], [9, 'min'], [2, 'min'], [4, 'min']],
  NATURAL.flatMap(r => [[r, 'maj'], [r, 'min']]),
  range(0, 11).flatMap(r => [[r, 'maj'], [r, 'min']]),
];

export const EAR_MODES = [
  {
    id: 'ton', title: 'Ton nachspielen', icon: '🎯',
    intro: 'Ich spiele einen Ton, du suchst ihn auf dem Bass. Hör genau hin: Ist dein Ton höher oder tiefer? So verbindest du Klang und Griffbrett.',
    levels: ['Leere Saiten', 'E- und A-Saite bis Bund 5', 'Alle Saiten bis Bund 5', 'Bis Bund 7, auch ♯-Töne'],
    make(level) {
      const pool = [[28, 33, 38, 43], naturals(28, 38), naturals(28, 48), range(28, 50)][level];
      return seqTask(pool, 1);
    },
  },
  {
    id: 'motiv', title: 'Motive nachspielen', icon: '🔁',
    intro: 'Ich spiele eine kurze Tonfolge, du spielst sie nach, Ton für Ton. Das ist Frage und Antwort, wie beim Jammen.',
    levels: ['2 Töne: Grundton, Quinte, Oktave', '3 Töne aus C-Dur', '4 Töne aus C-Dur', '4 Töne aus E-Moll-Pentatonik'],
    make(level) {
      const pools = [[36, 43, 48], naturals(36, 48), naturals(36, 48), [28, 31, 33, 35, 38, 40, 43]];
      return seqTask(pools[level], [2, 3, 4, 4][level]);
    },
  },
  {
    id: 'intervall', title: 'Intervalle hören', icon: '📏',
    intro: 'Zwei Töne nacheinander, dann zusammen. Wie weit liegen sie auseinander? Danach zeige ich dir, wie das Intervall als Griffbild auf dem Bass aussieht.',
    levels: ['Quinte und Oktave', '+ Quarte', '+ große und kleine Terz', '+ Ganzton, Halbton, kleine Septime'],
    make(level) {
      const names = IV_LEVELS[level];
      const name = pick(names);
      const root = pick(range(33, 40)); // A-Saite, Bund 0–7
      const top = root + INTERVALS[name];
      const rs = [1, root - STRINGS[1].midi];
      const tp = positionsFor(top, 12).filter(([s]) => s >= 1).sort((a, b) => Math.abs(a[1] - rs[1]) - Math.abs(b[1] - rs[1]))[0];
      return { kind: 'choice', play: [root, top], harmonic: [root, top], choices: names, correct: name, shape: [rs, tp] };
    },
  },
  {
    id: 'grundton', title: 'Grundton finden', icon: '🏠',
    intro: 'Ich spiele einen Akkord. Finde den Ton, auf dem er „zu Hause“ ist, und spiel ihn. Genau das macht ein Bassist bei jedem Akkordwechsel.',
    levels: ['Dur: C, F, G', 'Dazu Moll: Am, Dm, Em', 'Alle Stammtöne, Dur und Moll', 'Alle 12 Grundtöne'],
    make(level) {
      const [r, q] = pick(CHORD_LEVELS[level]);
      const root = 48 + r;
      const chord = [root, root + (q === 'maj' ? 4 : 3), root + 7, root + 12];
      return { kind: 'play', chord, targets: [root], chordName: q, root };
    },
  },
];

export const ROUND = 10;

/** Richtungshinweis ohne den Ton zu verraten (Oktave egal). */
export function earHint(played, target) {
  let d = pitchClass(target) - pitchClass(played);
  if (d > 6) d -= 12;
  if (d < -6) d += 12;
  const n = Math.abs(d);
  const dir = d > 0 ? 'höher' : 'tiefer';
  if (n <= 2) return `Knapp daneben. Der gesuchte Ton liegt etwas ${dir}.`;
  return `Hör nochmal hin: Der gesuchte Ton liegt deutlich ${dir}.`;
}

/** Beschreibt ein Intervall-Griffbild in Worten. */
export function shapeText(a, b) {
  const ds = b[0] - a[0], df = b[1] - a[1];
  const s = ds === 0 ? 'gleiche Saite' : ds === 1 ? 'eine Saite höher' : ds === 2 ? 'zwei Saiten höher' : 'drei Saiten höher';
  const f = df === 0 ? 'gleicher Bund' : df > 0 ? `${df} ${df === 1 ? 'Bund' : 'Bünde'} weiter` : `${-df} ${df === -1 ? 'Bund' : 'Bünde'} zurück`;
  return `${s}, ${f}`;
}
