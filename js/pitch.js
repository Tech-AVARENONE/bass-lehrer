// Tonhöhenerkennung (YIN-Algorithmus), optimiert für Bassfrequenzen.
// Das Signal wird vorher heruntergerechnet (~11 kHz), damit es auch auf dem
// iPad flüssig in jedem Bild läuft.

export function rms(buf, from = 0, to = buf.length) {
  let s = 0;
  for (let i = from; i < to; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / Math.max(1, to - from));
}

let work = null;
let diff = null;

/**
 * @param {Float32Array} buf  Zeitsignal
 * @param {number} sampleRate
 * @param {object} opt minFreq, maxFreq, threshold, gate
 * @returns {{freq:number, clarity:number, rms:number}|null}
 */
export function detectPitch(buf, sampleRate, opt = {}) {
  const minFreq = opt.minFreq ?? 30;
  const maxFreq = opt.maxFreq ?? 450;
  const threshold = opt.threshold ?? 0.15;
  const gate = opt.gate ?? 0.01;

  const level = rms(buf);
  if (level < gate) return null;

  // Herunterrechnen mit einfachem Mittelwertfilter.
  const d = Math.max(1, Math.floor(sampleRate / 11025));
  const sr = sampleRate / d;
  const n = Math.floor(buf.length / d);
  if (!work || work.length !== n) work = new Float32Array(n);
  let mean = 0;
  for (let i = 0; i < n; i++) {
    let s = 0;
    const o = i * d;
    for (let k = 0; k < d; k++) s += buf[o + k];
    work[i] = s / d;
    mean += work[i];
  }
  mean /= n;
  for (let i = 0; i < n; i++) work[i] -= mean;

  const tauMin = Math.max(2, Math.floor(sr / maxFreq));
  const tauMax = Math.min(Math.ceil(sr / minFreq), Math.floor(n / 2));
  const W = n - tauMax;
  if (W < tauMax / 2) return null;

  if (!diff || diff.length !== tauMax + 2) diff = new Float32Array(tauMax + 2);
  diff[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= tauMax + 1; tau++) {
    let s = 0;
    for (let i = 0; i < W; i++) {
      const v = work[i] - work[i + tau];
      s += v * v;
    }
    running += s;
    diff[tau] = running > 0 ? (s * tau) / running : 1; // CMNDF
  }

  let tau = -1;
  for (let t = tauMin; t <= tauMax; t++) {
    if (diff[t] < threshold) {
      while (t + 1 <= tauMax && diff[t + 1] < diff[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) {
    // Kein klares Minimum unter der Schwelle: bestes Minimum nehmen, wenn ok.
    let best = tauMin;
    for (let t = tauMin; t <= tauMax; t++) if (diff[t] < diff[best]) best = t;
    if (diff[best] > 0.35) return null;
    tau = best;
  }

  // Parabolische Interpolation für Sub-Sample-Genauigkeit.
  let better = tau;
  if (tau > 1 && tau < tauMax) {
    const a = diff[tau - 1], b = diff[tau], c = diff[tau + 1];
    const den = a + c - 2 * b;
    if (den !== 0) better = tau + (a - c) / (2 * den);
  }
  const freq = sr / better;
  if (freq < minFreq || freq > maxFreq) return null;
  return { freq, clarity: 1 - diff[tau], rms: level };
}
