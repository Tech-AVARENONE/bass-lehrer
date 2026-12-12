// Zuhör-Schleife: liest den Eingang in jedem Bild und erzeugt Ereignisse:
//   onFrame({freq, midiFloat, cents, level, time})
//   onOnset(time)             – ein Anschlag (Zeit in AudioContext-Sekunden, latenzkorrigiert)
//   onNote({midi, cents, time}) – ein stabil erkannter Ton (einmal pro Anschlag)
import { freqToMidiFloat } from './notes.js';

export class Listener {
  constructor(engine, getSettings) {
    this.engine = engine;
    this.getSettings = getSettings;
    this.handlers = new Set();
    this.running = false;
    this.ignoreUntil = 0;
    this.lastSignal = 0;
    this.reset();
    this.freqHist = [];
  }

  reset() {
    this.lastMidi = null;
    this.stableFrames = 0;
    this.stableSince = 0;
    this.emitted = false;
    this.silentFrames = 0;
    this.levels = [0, 0, 0, 0];
    this.lastOnset = -1;
  }

  add(h) { this.handlers.add(h); return () => this.handlers.delete(h); }
  emit(type, data) { this.handlers.forEach(h => h[type] && h[type](data)); }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.tick();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  stop() { this.running = false; }

  latency() {
    const s = this.getSettings();
    // Ohne Kalibrierung: geschätzte Ein- und Ausgabelatenz des Systems.
    if (s.latencyMs) return s.latencyMs / 1000;
    return this.engine.inputDelay() + this.engine.outputDelay();
  }

  tick() {
    const s = this.getSettings();
    const r = this.engine.read(s.sensitivity);
    if (!r) return;
    const now = r.time;
    const ignoring = now < this.ignoreUntil;

    // Anschlagerkennung über plötzlichen Pegelanstieg.
    const minPrev = Math.min(...this.levels);
    this.levels.shift();
    this.levels.push(r.level);
    if (r.level > s.sensitivity * 1.5) this.lastSignal = performance.now();
    if (!ignoring && r.level > s.sensitivity * 1.5 && r.level > minPrev * 1.6 + 0.002 && now - this.lastOnset > 0.1) {
      this.lastOnset = now;
      const t = now - 256 / this.engine.ctx.sampleRate - this.latency();
      this.emitted = false;
      this.stableFrames = 0;
      this.emit('onOnset', t);
    }

    if (!r.pitch) {
      this.silentFrames++;
      if (this.silentFrames > 4) { this.lastMidi = null; this.emitted = false; this.freqHist = []; }
      this.emit('onFrame', { freq: 0, level: r.level, time: now });
      return;
    }
    this.silentFrames = 0;
    // Median über die letzten Werte glättet die Anzeige.
    this.freqHist.push(r.pitch.freq);
    if (this.freqHist.length > 5) this.freqHist.shift();
    const sorted = [...this.freqHist].sort((a, b) => a - b);
    const freq = sorted[Math.floor(sorted.length / 2)];
    const mf = freqToMidiFloat(freq);
    const midi = Math.round(mf);
    const cents = (mf - midi) * 100;
    this.emit('onFrame', { freq, midiFloat: mf, midi, cents, level: r.level, time: now });

    if (ignoring) return;
    const rawMidi = Math.round(freqToMidiFloat(r.pitch.freq));
    if (rawMidi === this.lastMidi) {
      this.stableFrames++;
    } else {
      this.lastMidi = rawMidi;
      this.stableFrames = 1;
      this.stableSince = now;
      this.emitted = false;
    }
    if (!this.emitted && this.stableFrames >= 3 && now - this.stableSince >= 0.03) {
      this.emitted = true;
      this.emit('onNote', { midi: rawMidi, cents, time: now });
    }
  }

  /** Testmodus: simuliert einen gespielten Ton (ohne Bass). */
  simulate(midi) {
    const ctx = this.engine.ctx;
    const t = ctx ? ctx.currentTime : performance.now() / 1000;
    this.emit('onOnset', t);
    setTimeout(() => this.emit('onNote', { midi, cents: 0, time: t + 0.05 }), 40);
    this.lastSignal = performance.now();
  }
}
