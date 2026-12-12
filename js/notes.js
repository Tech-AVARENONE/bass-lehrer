// Notenlehre: MIDI-Nummern, Frequenzen, Notennamen, Bass-Saiten.

// Saiten von tief nach hoch: Index 0 = E (dickste Saite), 3 = G (dünnste).
export const STRINGS = [
  { name: 'E', midi: 28 }, // E1  41,2 Hz
  { name: 'A', midi: 33 }, // A1  55,0 Hz
  { name: 'D', midi: 38 }, // D2  73,4 Hz
  { name: 'G', midi: 43 }, // G2  98,0 Hz
];

export const MAX_FRET = 12;

const NAMES_DE = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'H'];
const NAMES_INT = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

let naming = 'de';
export function setNaming(n) { naming = n === 'int' ? 'int' : 'de'; }

export function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }
export function freqToMidiFloat(f) { return 69 + 12 * Math.log2(f / 440); }

export function pitchClass(m) { return ((m % 12) + 12) % 12; }

export function noteName(m, withOctave = false) {
  const names = naming === 'int' ? NAMES_INT : NAMES_DE;
  const n = names[pitchClass(Math.round(m))];
  if (!withOctave) return n;
  return n + (Math.floor(Math.round(m) / 12) - 1);
}

export function midiAt(s, f) { return STRINGS[s].midi + f; }

// Alle Griffbrett-Positionen (Saite, Bund) für einen Ton.
export function positionsFor(m, maxFret = MAX_FRET) {
  const out = [];
  STRINGS.forEach((st, s) => {
    const f = m - st.midi;
    if (f >= 0 && f <= maxFret) out.push([s, f]);
  });
  return out;
}

// Diatonische Position (für die Notenzeile). Kreuz-Noten werden auf die
// Stammnote darunter gesetzt und bekommen ein ♯.
const DIA = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const SHARP = [false, true, false, true, false, false, true, false, true, false, true, false];
export function diatonic(m) {
  const oct = Math.floor(m / 12) - 1;
  const pc = pitchClass(m);
  return { step: DIA[pc] + 7 * oct, sharp: SHARP[pc] };
}

// Nächstgelegene Saite für das Stimmgerät.
export function nearestString(freq) {
  const mf = freqToMidiFloat(freq);
  let best = 0, bestD = Infinity;
  STRINGS.forEach((st, i) => {
    const d = Math.abs(mf - st.midi);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}
