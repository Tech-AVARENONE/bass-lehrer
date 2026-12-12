// Noten-Lesetrainer: zufällige kurze Phrasen, Stufe für Stufe schwerer.
import { pitchClass, positionsFor } from './notes.js';

const NATURAL = [0, 2, 4, 5, 7, 9, 11];
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export const READ_LEVELS = [
  { name: 'Viertel auf E- und A-Saite', desc: 'Nur Viertelnoten, Töne E bis D', pool: range(28, 38).filter(m => NATURAL.includes(pitchClass(m))), durs: ['q'], bpm: 60 },
  { name: '+ halbe Noten, D-Saite', desc: 'Viertel und Halbe, Töne bis G', pool: range(28, 43).filter(m => NATURAL.includes(pitchClass(m))), durs: ['q', 'q', 'h'], bpm: 60 },
  { name: '+ Achtel, alle Saiten', desc: 'Dazu Achtelpaare, Töne bis C', pool: range(28, 48).filter(m => NATURAL.includes(pitchClass(m))), durs: ['q', 'q', 'h', 'ee'], bpm: 60 },
  { name: '+ Pausen und Punktierte', desc: 'Viertelpausen und punktierte Viertel', pool: range(28, 48).filter(m => NATURAL.includes(pitchClass(m))), durs: ['q', 'q', 'h', 'ee', 'r', 'dq'], bpm: 66 },
  { name: '+ ♯-Töne', desc: 'Alle Töne bis Bund 5, auch Kreuze', pool: range(28, 48), durs: ['q', 'q', 'h', 'ee', 'r', 'dq'], bpm: 66 },
];

/** Griff mit möglichst kleinem Bund (Lesen bleibt in der ersten Lage). */
function posFor(m) {
  const p = positionsFor(m, 7).sort((a, b) => (a[1] > 5) - (b[1] > 5) || b[0] - a[0])[0];
  return p || [0, 0];
}

/** Erzeugt eine Phrase über `bars` Takte (4/4). Tonschritte bleiben klein, damit sie lesbar ist. */
export function makePhrase(level, bars = 2) {
  const L = READ_LEVELS[level];
  const pool = L.pool;
  let idx = Math.floor(Math.random() * pool.length);
  const notes = [];
  const nextPitch = () => {
    const step = [-3, -2, -1, -1, 1, 1, 2, 3, 0][Math.floor(Math.random() * 9)];
    idx = Math.max(0, Math.min(pool.length - 1, idx + step));
    return pool[idx];
  };
  const add = (b, d) => { const midi = nextPitch(); const [s, f] = posFor(midi); notes.push({ b, d, midi, s, f }); };
  for (let bar = 0; bar < bars; bar++) {
    let pos = 0;
    while (pos < 4) {
      const left = 4 - pos;
      const opts = L.durs.filter(t => ({ q: 1, h: 2, ee: 1, r: 1, dq: 2 }[t]) <= left && !(t === 'h' && pos % 2 !== 0) && !(t === 'dq' && pos % 1 !== 0));
      let t = opts[Math.floor(Math.random() * opts.length)] || 'q';
      if (t === 'r' && (pos === 0 && bar === 0)) t = 'q'; // nicht mit Pause beginnen
      const b = bar * 4 + pos;
      if (t === 'q') { add(b, 1); pos += 1; }
      else if (t === 'h') { add(b, 2); pos += 2; }
      else if (t === 'ee') { add(b, 0.5); add(b + 0.5, 0.5); pos += 1; }
      else if (t === 'r') { pos += 1; }
      else if (t === 'dq') { add(b, 1.5); add(b + 1.5, 0.5); pos += 2; }
    }
  }
  return notes;
}
