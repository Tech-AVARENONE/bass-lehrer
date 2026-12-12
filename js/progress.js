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
  lastBackup: 0,   // Zeitpunkt der letzten Sicherung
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

  /** Sicherung: nur der Lernstand, keine gerätespezifischen Einstellungen. */
  exportJson() {
    const d = this.data;
    return JSON.stringify({
      app: 'bass-lehrer', version: 1, exported: new Date().toISOString(),
      done: d.done, stepDone: d.stepDone, practice: d.practice, last: d.last,
    }, null, 1);
  },

  /** Lädt eine Sicherung und führt sie mit dem aktuellen Stand zusammen
   *  (so geht weder auf dem einen noch auf dem anderen Gerät etwas verloren). */
  importJson(text) {
    let b;
    try { b = JSON.parse(text); } catch { throw new Error('Die Datei ist keine gültige Sicherung.'); }
    if (!b || b.app !== 'bass-lehrer' || typeof b.done !== 'object') throw new Error('Das ist keine Sicherung vom Bass-Lehrer.');
    const d = this.data;
    let newLessons = 0;
    for (const [k, v] of Object.entries(b.done || {})) { if (!d.done[k]) { d.done[k] = v; newLessons++; } }
    for (const [k, v] of Object.entries(b.stepDone || {})) if (v) d.stepDone[k] = true;
    for (const [k, v] of Object.entries(b.practice || {})) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(v)) d.practice[k] = Math.max(d.practice[k] || 0, v);
    }
    if (!d.last && b.last) d.last = b.last;
    this.save();
    return { newLessons, exported: b.exported };
  },
};
