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
    tempoLadder: true,     // Rhythmus: langsamer starten, bei ≥ 90 % schneller
    weekGoalDays: 5,       // Wochenziel: an so vielen Tagen …
    dailyGoalMin: 20,      // … mindestens so viele Minuten üben
  },
  done: {},        // lessonId -> { date, best }
  stepDone: {},    // `${lessonId}:${i}` -> true
  practice: {},    // 'YYYY-MM-DD' -> Sekunden
  last: null,      // zuletzt geöffnete Lektion
  lastBackup: 0,   // Zeitpunkt der letzten Sicherung
  best: {},        // `${lessonId}:${i}` -> { stars, score, bpm } (Bestwerte)
  review: {},      // lessonId -> { level, due: 'YYYY-MM-DD', last } (Wiederholungsplan)
  badges: {},      // Meilenstein-ID -> Datum
  ear: {},         // Gehörbildung: Übung -> freigeschaltete Stufe (0–3)
};

// Abstände (Tage) bis zur nächsten Wiederholung, je nach Stufe der Lektion.
// Stufe 0 = gerade gelernt, jede erfolgreiche Wiederholung hebt sie um 1.
export const REVIEW_DAYS = [1, 3, 7, 14, 30];
export const MASTERY = [
  { min: 0, name: 'gelernt', icon: '🌱' },
  { min: 1, name: 'gefestigt', icon: '🌿' },
  { min: 3, name: 'gemeistert', icon: '🌳' },
];
/** Meldet einen Übungsversuch als Ereignis. Die Web-App selbst reagiert nicht darauf;
 *  die Mac-/iPad-App (Ordner apple/) hört zu und lässt ihren Coach darauf antworten. */
export function reportAttempt(detail) {
  try { window.dispatchEvent(new CustomEvent('basslehrer:attempt', { detail: { ...detail, at: new Date().toISOString() } })); } catch { /* egal */ }
}

export function masteryOf(level) { return [...MASTERY].reverse().find(m => level >= m.min); }

export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}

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
    // Ältere Stände: geschaffte Lektionen ohne Wiederholungsplan ab heute einplanen.
    for (const [id, v] of Object.entries(this.data.done)) {
      if (!this.data.review[id]) this.data.review[id] = { level: 0, due: today(), last: (v && v.date) || today() };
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
  markLesson(lessonId) {
    this.data.done[lessonId] = { date: today() };
    if (!this.data.review[lessonId]) this.data.review[lessonId] = { level: 0, due: addDays(today(), REVIEW_DAYS[0]), last: today() };
    this.save();
  },

  // ---- Bestwerte und Sterne
  getBest(key) { return this.data.best[key] || null; },
  /** Speichert ein Ergebnis und meldet, was sich verbessert hat. */
  recordResult(key, { stars = 0, score = null, bpm = null }) {
    const old = this.data.best[key] || { stars: 0, score: null, bpm: null };
    const nb = { ...old };
    const better = { stars: false, bpm: false };
    if (stars > (old.stars || 0)) { nb.stars = stars; better.stars = old.stars > 0; }
    if (score !== null && (old.score === null || score > old.score)) nb.score = score;
    if (bpm !== null && (old.bpm === null || bpm > old.bpm)) { nb.bpm = bpm; better.bpm = old.bpm !== null; }
    this.data.best[key] = nb;
    this.save();
    return better;
  },
  starsOfLesson(lesson) {
    let got = 0, max = 0;
    lesson.steps.forEach((st, i) => {
      if (st.type === 'info' || st.type === 'tune') return;
      max += 3; got += (this.data.best[`${lesson.id}:${i}`] || {}).stars || 0;
    });
    return { got, max };
  },
  totalStars() { return Object.values(this.data.best).reduce((a, b) => a + (b.stars || 0), 0); },
  maxBpm() { return Object.values(this.data.best).reduce((a, b) => Math.max(a, b.bpm || 0), 0); },

  // ---- Wiederholung in wachsenden Abständen
  reviewOf(lessonId) { return this.data.review[lessonId] || null; },
  /** Lektionen, deren Wiederholung heute (oder früher) fällig ist, älteste zuerst. */
  dueLessons() {
    const t = today();
    return Object.entries(this.data.review)
      .filter(([, r]) => r.due <= t)
      .sort((a, b) => a[1].due.localeCompare(b[1].due))
      .map(([id]) => id);
  },
  nextDue() {
    const ds = Object.values(this.data.review).map(r => r.due).sort();
    return ds[0] || null;
  },
  /** Ergebnis einer Wiederholung: geschafft → nächste Stufe, längerer Abstand. Sonst morgen nochmal. */
  reviewResult(lessonId, ok) {
    const r = this.data.review[lessonId] || { level: 0 };
    const level = ok ? Math.min(r.level + 1, REVIEW_DAYS.length) : Math.max(0, r.level - 1);
    const days = ok ? REVIEW_DAYS[Math.min(level, REVIEW_DAYS.length - 1)] : 1;
    this.data.review[lessonId] = { level, due: addDays(today(), days), last: today() };
    this.save();
    return this.data.review[lessonId];
  },
  reviewsDone() { return Object.values(this.data.review).filter(r => r.level > 0).length; },

  // ---- Wochenziel (Montag bis Sonntag)
  week() {
    const now = new Date();
    const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const goalSec = this.s.dailyGoalMin * 60;
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday); d.setDate(monday.getDate() + i);
      const k = dayKey(d);
      const sec = this.data.practice[k] || 0;
      days.push({ key: k, day: d.toLocaleDateString('de-DE', { weekday: 'short' }), min: Math.floor(sec / 60), reached: sec >= goalSec, future: k > today(), today: k === today() });
    }
    const reached = days.filter(d => d.reached).length;
    return { days, reached, goal: this.s.weekGoalDays, done: reached >= this.s.weekGoalDays };
  },
  earLevel(mode) { return this.data.ear[mode] || 0; },
  unlockEar(mode, level, max = 3) { if (level > this.earLevel(mode)) { this.data.ear[mode] = Math.min(max, level); this.save(); return true; } return false; },
  totalMinutes() { return Math.floor(Object.values(this.data.practice).reduce((a, b) => a + b, 0) / 60); },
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
      best: d.best, review: d.review, badges: d.badges, ear: d.ear,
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
    for (const [k, v] of Object.entries(b.best || {})) {
      if (!v || typeof v !== 'object') continue;
      const o = d.best[k] || {};
      const max = (x, y) => (x == null ? y : y == null ? x : Math.max(x, y));
      d.best[k] = { stars: max(o.stars, v.stars) || 0, score: max(o.score, v.score), bpm: max(o.bpm, v.bpm) };
    }
    for (const [k, v] of Object.entries(b.review || {})) {
      if (!v || typeof v.due !== 'string') continue;
      const o = d.review[k];
      // Der weiter fortgeschrittene Stand gewinnt.
      if (!o || v.level > o.level || (v.level === o.level && (v.last || '') > (o.last || ''))) d.review[k] = { level: +v.level || 0, due: v.due, last: v.last || v.due };
    }
    for (const [k, v] of Object.entries(b.badges || {})) if (!d.badges[k]) d.badges[k] = v;
    for (const [k, v] of Object.entries(b.ear || {})) if (Number.isInteger(v)) d.ear[k] = Math.max(d.ear[k] || 0, Math.min(4, v));
    this.save();
    return { newLessons, exported: b.exported };
  },
};
