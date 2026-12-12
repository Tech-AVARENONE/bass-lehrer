// Meilensteine: leise Belohnungen für gutes Üben (keine Ranglisten, kein Wettbewerb).
// Jeder Meilenstein prüft den gespeicherten Stand; erreichte werden mit Datum gemerkt.
import { LESSONS, UNITS } from './lessons.js';

const doneCount = s => LESSONS.filter(l => s.isDone(l.id)).length;
const unitDone = (s, u) => LESSONS.filter(l => l.unit === u).every(l => s.isDone(l.id));

export const BADGES = [
  { id: 'first-lesson', icon: '🎸', title: 'Erste Lektion', desc: 'Deine erste Lektion geschafft.', test: s => doneCount(s) >= 1 },
  { id: 'first-3star', icon: '⭐', title: 'Drei Sterne', desc: 'Eine Übung mit drei Sternen gespielt.', test: s => Object.values(s.data.best).some(b => b.stars >= 3) },
  { id: 'ear-3star', icon: '👂', title: 'Gutes Gehör', desc: 'Eine Hör-Runde mit drei Sternen geschafft.', test: s => Object.entries(s.data.best).some(([k, b]) => k.startsWith('ear:') && b.stars >= 3) },
  { id: 'first-song', icon: '🎶', title: 'Erster Song', desc: 'Einen ganzen Song mit mindestens einem Stern gespielt.', test: s => Object.entries(s.data.best).some(([k, b]) => k.startsWith('song:') && b.stars >= 1) },
  { id: 'first-review', icon: '🔁', title: 'Gefestigt', desc: 'Die erste Wiederholung bestanden.', test: s => s.reviewsDone() >= 1 },
  { id: 'week-goal', icon: '📅', title: 'Wochenziel', desc: 'Dein Wochenziel erreicht.', test: s => s.week().done },
  { id: 'streak-7', icon: '🔥', title: '7 Tage', desc: 'Sieben Tage hintereinander geübt.', test: s => s.streak() >= 7 },
  { id: 'hours-5', icon: '⏱️', title: '5 Stunden', desc: 'Insgesamt fünf Stunden geübt.', test: s => s.totalMinutes() >= 300 },
  { id: 'basics', icon: '🧱', title: 'Fundament', desc: 'Alle Grundlagen-Lektionen geschafft.', test: s => unitDone(s, UNITS[0]) },
  { id: 'stars-25', icon: '🌟', title: '25 Sterne', desc: '25 Sterne gesammelt.', test: s => s.totalStars() >= 25 },
  { id: 'bpm-100', icon: '🚀', title: '100 BPM', desc: 'Eine Rhythmusübung mit 100 BPM bestanden.', test: s => s.maxBpm() >= 100 },
  { id: 'mastered', icon: '🏅', title: 'Gemeistert', desc: 'Eine Lektion dreimal erfolgreich wiederholt.', test: s => Object.values(s.data.review).some(r => r.level >= 3) },
  { id: 'hours-20', icon: '⌛', title: '20 Stunden', desc: 'Insgesamt zwanzig Stunden geübt.', test: s => s.totalMinutes() >= 1200 },
  { id: 'streak-30', icon: '🏆', title: '30 Tage', desc: 'Dreißig Tage hintereinander geübt.', test: s => s.streak() >= 30 },
  { id: 'ear-pro', icon: '🎧', title: 'Feines Ohr', desc: 'In allen vier Hör-Übungen Stufe 3 erreicht.', test: s => ['ton', 'motiv', 'intervall', 'grundton'].every(m => s.earLevel(m) >= 2) },
  { id: 'reader', icon: '📖', title: 'Notenleser', desc: 'Beim Noten lesen Stufe 3 erreicht.', test: s => s.earLevel('lesen') >= 2 },
  { id: 'song-3star', icon: '🎤', title: 'Bühnenreif', desc: 'Einen Song mit drei Sternen gespielt.', test: s => Object.entries(s.data.best).some(([k, b]) => k.startsWith('song:') && b.stars >= 3) },
  { id: 'all-lessons', icon: '🎓', title: 'Alle Lektionen', desc: 'Den ganzen Lernpfad geschafft.', test: s => doneCount(s) >= LESSONS.length },
];

/** Prüft alle Meilensteine und gibt die neu erreichten zurück. */
export function checkBadges(store) {
  const fresh = [];
  for (const b of BADGES) {
    if (store.data.badges[b.id]) continue;
    let ok = false;
    try { ok = b.test(store); } catch { ok = false; }
    if (ok) { store.data.badges[b.id] = new Date().toISOString().slice(0, 10); fresh.push(b); }
  }
  if (fresh.length) store.save();
  return fresh;
}
