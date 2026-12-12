// Fortschritt und Einstellungen, lokal im Browser gespeichert (localStorage).
const KEY = 'bass-lehrer-v1';

const DEFAULTS = {
  settings: {
    naming: 'de',          // 'de' (H) oder 'int' (B)
    labels: 'targets',     // 'all' | 'targets' | 'none'
    showStaff: true,
    showTab: true,
    showNames: true,
    latencyMs: 0,          // Kalibrierwert (+ = Eingang kommt später an)
    sensitivity: 0.012,    // Rauschschwelle
    octaveTolerant: false,
    testMode: false,
    deviceId: '',
  },
  done: {},        // lessonId -> { date, best }
  stepDone: {},    // `${lessonId}:${i}` -> true
  practice: {},    // 'YYYY-MM-DD' -> Sekunden
  last: null,      // zuletzt geöffnete Lektion
};

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const store = {
  data: null,
  load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      this.data = raw ? { ...structuredClone(DEFAULTS), ...raw, settings: { ...DEFAULTS.settings, ...(raw.settings || {}) } } : structuredClone(DEFAULTS);
    } catch {
      this.data = structuredClone(DEFAULTS);
    }
    return this.data;
  },
  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* privater Modus */ }
  },
  get s() { return this.data.settings; },
  set(key, value) { this.data.settings[key] = value; this.save(); },
  markStep(lessonId, i) { this.data.stepDone[`${lessonId}:${i}`] = true; this.save(); },
  isStepDone(lessonId, i) { return !!this.data.stepDone[`${lessonId}:${i}`]; },
  markLesson(lessonId) { this.data.done[lessonId] = { date: today() }; this.save(); },
  isDone(lessonId) { return !!this.data.done[lessonId]; },
  addPractice(sec) {
    const t = today();
    this.data.practice[t] = (this.data.practice[t] || 0) + sec;
  },
  minutesToday() { return Math.floor((this.data.practice[today()] || 0) / 60); },
  lastDays(n = 7) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      out.push({ key: k, day: d.toLocaleDateString('de-DE', { weekday: 'short' }), min: Math.floor((this.data.practice[k] || 0) / 60) });
    }
    return out;
  },
  streak() {
    let n = 0;
    for (let i = 0; i < 365; i++) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if ((this.data.practice[k] || 0) >= 300) n++;
      else if (i > 0) break;
    }
    return n;
  },
  reset() { this.data = structuredClone(DEFAULTS); this.save(); },
};
