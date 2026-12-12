// Audio: Eingang (Bass über Interface/Adapter), Referenzton-Synth, Metronom.
import { midiToFreq } from './notes.js';
import { detectPitch, rms } from './pitch.js';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.stream = null;
    this.buf = null;
    this.master = null;
    this.inputActive = false;
    this.deviceLabel = '';
    this.metro = null;
  }

  async ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state !== 'running') await this.ctx.resume();
    return this.ctx;
  }

  async listInputs() {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const all = await navigator.mediaDevices.enumerateDevices();
    return all.filter(d => d.kind === 'audioinput');
  }

  async startInput(deviceId) {
    await this.ensureContext();
    this.stopInput();
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Dieser Browser erlaubt keinen Audio-Eingang (HTTPS nötig).');
    }
    const audio = {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1,
    };
    if (deviceId) audio.deviceId = { exact: deviceId };
    this.stream = await navigator.mediaDevices.getUserMedia({ audio });
    const track = this.stream.getAudioTracks()[0];
    this.deviceLabel = track?.label || 'Audio-Eingang';
    const src = this.ctx.createMediaStreamSource(this.stream);
    this.src = src;
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 4096;
    this.analyser.smoothingTimeConstant = 0;
    src.connect(this.analyser);
    this.buf = new Float32Array(this.analyser.fftSize);
    this.inputActive = true;
    track?.addEventListener('ended', () => { this.inputActive = false; });
  }

  stopInput() {
    this.stopRecording();
    if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    this.stream = null;
    this.analyser = null;
    this.inputActive = false;
  }

  // ------------------------------------------------------------ Aufnahme
  get canRecord() { return typeof MediaRecorder !== 'undefined'; }

  /** Nimmt den Bass auf, auf Wunsch gemischt mit Klick und Referenztönen der App. */
  startRecording(withApp = true) {
    if (!this.canRecord) throw new Error('Dieser Browser kann nicht aufnehmen.');
    if (!this.src) throw new Error('Bitte zuerst „Audio starten“.');
    this.stopRecording();
    const dest = this.ctx.createMediaStreamDestination();
    this.src.connect(dest);
    if (withApp) this.master.connect(dest);
    const types = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'];
    const mimeType = types.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(dest.stream, mimeType ? { mimeType } : undefined);
    const chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    const done = new Promise(resolve => {
      rec.onstop = () => {
        try { this.src && this.src.disconnect(dest); } catch { /* schon getrennt */ }
        try { this.master.disconnect(dest); } catch { /* schon getrennt */ }
        resolve(new Blob(chunks, { type: rec.mimeType || mimeType || 'audio/webm' }));
      };
    });
    rec.start();
    this.rec = { rec, done, started: performance.now() };
    return this.rec;
  }

  /** Beendet die Aufnahme und liefert die Datei (Blob) oder null. */
  async stopRecording() {
    const r = this.rec;
    this.rec = null;
    if (!r) return null;
    if (r.rec.state !== 'inactive') r.rec.stop();
    return r.done;
  }

  /** Mehrere Töne gleichzeitig (Akkord), z. B. für die Gehörbildung. */
  playChord(midis, dur = 1.6, when = 0) {
    midis.forEach(m => this.playNote(m, dur, when, 0.55));
  }

  /** Liest das aktuelle Eingangssignal und gibt Tonhöhe + Pegel zurück. */
  read(gate) {
    if (!this.analyser) return null;
    this.analyser.getFloatTimeDomainData(this.buf);
    const n = this.buf.length;
    const recent = rms(this.buf, n - 512, n); // kurzes Fenster für Anschläge
    const p = detectPitch(this.buf, this.ctx.sampleRate, { gate });
    return { pitch: p, level: recent, time: this.ctx.currentTime };
  }

  /** Geschätzte Verzögerung des Eingangs in Sekunden (ohne Kalibrierung). */
  inputDelay() {
    if (!this.ctx) return 0;
    return 256 / this.ctx.sampleRate + (this.ctx.baseLatency || 0);
  }
  outputDelay() {
    if (!this.ctx) return 0;
    return (this.ctx.outputLatency || 0);
  }

  /** Bassähnlicher Referenzton. Tiefe Töne sind über Laptop-/iPad-Lautsprecher
   *  nur über ihre Obertöne hörbar, darum bewusst obertonreich. */
  playNote(midi, dur = 1.2, when = 0, vel = 1) {
    if (!this.ctx) return;
    const t = Math.max(this.ctx.currentTime, when || this.ctx.currentTime);
    const f = midiToFreq(midi);
    const o1 = this.ctx.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.value = f;
    const o2 = this.ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = f;
    const o3 = this.ctx.createOscillator(); // Oktave drüber für kleine Lautsprecher
    o3.type = 'triangle';
    o3.frequency.value = f * 2;
    const g3 = this.ctx.createGain();
    g3.gain.value = 0.35;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 2;
    lp.frequency.setValueAtTime(Math.min(4000, f * 18), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(200, f * 4), t + 0.35);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.5 * vel, t + 0.008);
    env.gain.exponentialRampToValueAtTime(0.25 * vel, t + 0.25);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o1.connect(lp); o2.connect(lp); o3.connect(g3).connect(lp);
    lp.connect(env).connect(this.master);
    [o1, o2, o3].forEach(o => { o.start(t); o.stop(t + dur + 0.05); });
  }

  click(when, accent = false) {
    const t = when;
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = accent ? 1600 : 1000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(accent ? 0.35 : 0.22, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.06);
  }

  /** Einfaches Schlagzeug aus Rauschen und Sinus: 'kick', 'snare', 'hat'. */
  drum(type, when) {
    const ctx = this.ctx;
    const t = Math.max(ctx.currentTime, when);
    if (!this.noise) {
      const len = ctx.sampleRate * 0.5;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (type === 'kick') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.9, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.connect(g).connect(this.master);
      o.start(t); o.stop(t + 0.3);
      return;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    if (type === 'snare') {
      f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.7;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.frequency.value = 190;
      og.gain.setValueAtTime(0.3, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(og).connect(this.master); o.start(t); o.stop(t + 0.12);
    } else {
      f.type = 'highpass'; f.frequency.value = 7000;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    }
    src.connect(f).connect(g).connect(this.master);
    src.start(t); src.stop(t + 0.25);
  }

  /**
   * Metronom mit Vorausplanung (präzises Timing unabhängig vom Bildschirm).
   * onBeat(index, audioTime) wird beim Einplanen jedes Schlags aufgerufen.
   */
  startMetronome(bpm, beatsPerBar = 4, onBeat = null, startDelay = 0.15) {
    this.stopMetronome();
    const beat = 60 / bpm;
    const m = {
      bpm, beat, beatsPerBar,
      start: this.ctx.currentTime + startDelay,
      next: 0,
      timer: null,
      muted: false,
    };
    const tick = () => {
      const ahead = this.ctx.currentTime + 0.12;
      while (m.start + m.next * beat < ahead) {
        const t = m.start + m.next * beat;
        if (!m.muted) this.click(t, m.next % beatsPerBar === 0);
        onBeat && onBeat(m.next, t);
        m.next++;
      }
    };
    tick();
    m.timer = setInterval(tick, 25);
    this.metro = m;
    return m;
  }

  stopMetronome() {
    if (this.metro) clearInterval(this.metro.timer);
    this.metro = null;
  }
}
