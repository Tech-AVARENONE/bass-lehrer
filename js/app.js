// Bass-Lehrer: Hauptlogik (Ansichten, Lektionsablauf, Feedback).
import { STRINGS, MAX_FRET, midiAt, noteName, setNaming, positionsFor, pitchClass } from './notes.js';
import { AudioEngine } from './audio.js';
import { Listener } from './listener.js';
import { Fretboard } from './fretboard.js';
import { renderNotation } from './notation.js';
import { TunerView } from './tuner.js';
import { LESSONS, UNITS, lessonById } from './lessons.js';
import { store, masteryOf, REVIEW_DAYS, reportAttempt } from './progress.js';
import { BADGES, checkBadges } from './badges.js';
import { EAR_MODES, ROUND, earHint, shapeText, lowPos } from './ear.js';
import { renderScore } from './score.js';
import { BUILTIN, importedSongs, saveImported, deleteImported, songById, readScoreFile, convertTrack, shiftImported } from './songs.js';
import { READ_LEVELS, makePhrase } from './reading.js';
import { DONATE_URL } from './config.js';

store.load();
setNaming(store.s.naming);
// Nur Lektionen mit Übungen (Spielen, Rhythmus, Quiz) kommen zur Wiederholung.
const reviewable = l => !!l && l.steps.some(st => ['play', 'rhythm', 'quiz'].includes(st.type));
for (const id of Object.keys(store.data.review)) if (!reviewable(lessonById(id))) delete store.data.review[id];
const dueList = () => store.dueLessons().map(lessonById).filter(reviewable);

const engine = new AudioEngine();
const listener = new Listener(engine, () => store.s);
const $ = (sel, root = document) => root.querySelector(sel);
const view = $('#view');

let cleanup = [];            // Aufräumfunktionen der aktuellen Ansicht
function onLeave(fn) { cleanup.push(fn); }
function leaveView() { cleanup.forEach(f => { try { f(); } catch (e) { console.error(e); } }); cleanup = []; }

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// ---------------------------------------------------------------- Audio-Kopfleiste
const $audioBtn = $('#audio-btn');
const $level = $('#level-bar');
const $live = $('#live-note');

async function startAudio() {
  try {
    await engine.startInput(store.s.deviceId || undefined);
  } catch (e) {
    if (store.s.deviceId) {
      // Gespeichertes Gerät nicht mehr da: Standard-Eingang versuchen.
      store.set('deviceId', '');
      try { await engine.startInput(); } catch (e2) { return audioError(e2); }
    } else return audioError(e);
  }
  listener.start();
  updateAudioUi();
  toast(`Eingang aktiv: ${engine.deviceLabel}`);
}

function audioError(e) {
  console.error(e);
  let msg = e.message || String(e);
  if (e.name === 'NotAllowedError') msg = 'Zugriff auf den Audio-Eingang wurde abgelehnt. Erlaube das Mikrofon in den Browser-Einstellungen für diese Seite.';
  if (e.name === 'NotFoundError') msg = 'Kein Audio-Eingang gefunden. Ist der Adapter eingesteckt?';
  toast(msg, 6000);
  updateAudioUi();
}

function updateAudioUi() {
  $audioBtn.textContent = engine.inputActive ? 'Audio läuft' : 'Audio starten';
  $audioBtn.classList.toggle('on', engine.inputActive);
  document.body.classList.toggle('test-mode', store.s.testMode);
  if (!engine.inputActive) { $level.style.width = '0%'; $live.textContent = ''; }
}

$audioBtn.addEventListener('click', async () => {
  if (engine.inputActive) { engine.stopInput(); updateAudioUi(); return; }
  await startAudio();
});

listener.add({
  onFrame(fr) {
    const lv = Math.min(1, Math.sqrt(fr.level) * 3);
    $level.style.width = (lv * 100).toFixed(0) + '%';
    $level.classList.toggle('clip', fr.level > 0.7);
    $live.textContent = fr.freq ? noteName(fr.midi) : '';
  },
});

// Übungszeit zählen: wenn die Seite sichtbar ist und in den letzten 20 s gespielt wurde.
setInterval(() => {
  if (document.visibilityState !== 'visible') return;
  if (performance.now() - listener.lastSignal < 20000) {
    store.addPractice(1);
    if (Math.random() < 0.07) store.save();
    if (++practiceTicks % 60 === 0) announceBadges();
  }
}, 1000);
let practiceTicks = 0;
window.addEventListener('pagehide', () => store.save());

// ---------------------------------------------------------------- Hilfen
let toastTimer = null;
function toast(msg, ms = 3000) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

/** Neu erreichte Meilensteine kurz anzeigen. */
function announceBadges() {
  const fresh = checkBadges(store);
  fresh.forEach((b, i) => setTimeout(() => toast(`${b.icon} Meilenstein erreicht: ${b.title}. ${b.desc}`, 4500), 1200 + i * 4700));
  return fresh;
}

const starStr = n => '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));
const fmtDate = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }); };
function daysUntil(key) {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((new Date(y, m - 1, d) - t) / 86400000);
}

async function playRef(midi, dur = 1.2) {
  await engine.ensureContext();
  listener.ignoreUntil = engine.ctx.currentTime + 0.3;
  engine.playNote(midi, dur);
}

/** Klick aufs Griffbrett: Ton vorspielen, im Testmodus zusätzlich als gespielt werten. */
async function fretClick(fb, s, f) {
  const m = midiAt(s, f);
  fb.flash(s, f);
  await engine.ensureContext();
  if (store.s.testMode) {
    engine.playNote(m, 0.8);
    listener.simulate(m);
  } else {
    playRef(m, 1.0);
  }
}

function hintFor(played, target) {
  if (pitchClass(played) === pitchClass(target)) {
    return `Richtiger Ton (${noteName(target)}), aber eine Oktave ${played > target ? 'zu hoch' : 'zu tief'}. Prüfe Saite und Bund.`;
  }
  const d = target - played;
  const n = Math.abs(d);
  const dir = d > 0 ? 'höher' : 'tiefer';
  if (n <= 5) return `Du hast ${noteName(played)} gespielt, gesucht ist ${noteName(target)}: ${n} ${n === 1 ? 'Bund' : 'Bünde'} ${dir}.`;
  return `Du hast ${noteName(played)} gespielt, gesucht ist ${noteName(target)}. Schau aufs Griffbrett, der Ton liegt deutlich ${dir}.`;
}

function notesMatch(played, target) {
  if (played === target) return true;
  return store.s.octaveTolerant && pitchClass(played) === pitchClass(target);
}

// ---------------------------------------------------------------- Router
const routes = { heute: viewToday, lektionen: viewLessons, lektion: viewLesson, wiederholen: viewReview, hoeren: viewEar, songs: viewSongs, song: viewSong, lesen: viewReading, stimmen: viewTuner, griffbrett: viewFretboard, einstellungen: viewSettings };

function route() {
  leaveView();
  const [name, arg] = (location.hash.slice(1) || 'heute').split('/');
  (routes[name] || viewToday)(arg);
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + (name === 'lektion' ? 'lektionen' : name === 'song' ? 'songs' : name)));
  const due = dueList().length;
  const $nb = $('#due-badge');
  if ($nb) { $nb.textContent = due || ''; $nb.hidden = !due; }
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

// ---------------------------------------------------------------- Heute
function nextLesson() { return LESSONS.find(l => !store.isDone(l.id)) || LESSONS[LESSONS.length - 1]; }

function viewToday() {
  announceBadges();
  const nl = nextLesson();
  const wk = store.week();
  const maxMin = Math.max(store.s.dailyGoalMin * 1.5, ...wk.days.map(d => d.min));
  const goalPct = Math.round(store.s.dailyGoalMin / maxMin * 100);
  const doneCount = LESSONS.filter(l => store.isDone(l.id)).length;
  const firstTime = doneCount === 0;
  const due = dueList();
  const earned = BADGES.filter(b => store.data.badges[b.id]);
  const minToday = store.minutesToday();
  const dayNo = Math.floor(Date.now() / 86400000);
  const earToday = EAR_MODES[Math.floor(dayNo / 2) % EAR_MODES.length];
  // Song: einer, dessen Lektion geschafft ist; bevorzugt einer mit wenig Sternen.
  const songPool = BUILTIN.filter(s => s.lesson && store.isDone(s.lesson));
  const songToday = songPool.length ? [...songPool].sort((a, b) => ((store.getBest('song:' + a.id) || {}).stars || 0) - ((store.getBest('song:' + b.id) || {}).stars || 0) || 0)[dayNo % Math.min(2, songPool.length)] : null;
  const repItem = due.length
    ? `<li><a href="#wiederholen"><span class="pt">10 Min.</span> <b>Wiederholen: ${due.length} ${due.length === 1 ? 'Lektion' : 'Lektionen'} fällig</b><br><span class="muted">${esc(due.slice(0, 3).map(l => l.title).join(', '))}${due.length > 3 ? ' …' : ''}. Gemischt geübt, jedes Mal etwas anspruchsvoller.</span></a></li>`
    : doneCount ? `<li><a href="#wiederholen/frei"><span class="pt">10 Min.</span> <b>Festigen (freiwillig)</b><br><span class="muted">Heute ist keine Wiederholung fällig. Hol dir Sterne bei Übungen, die noch wackeln.</span></a></li>` : '';
  view.innerHTML = `
    <section class="card hero">
      <h1>${firstTime ? 'Willkommen! Lass uns Bass spielen.' : 'Schön, dass du wieder da bist.'}</h1>
      <p>${firstTime
        ? 'Ich führe dich Schritt für Schritt: erst Stimmen und Grundlagen, dann Grooves aus Funk, Soul, Jazz und Acid Jazz. Plane 30 bis 45 Minuten am Tag ein.'
        : `Du hast ${doneCount} von ${LESSONS.length} Lektionen geschafft. Weiter geht's mit <b>${esc(nl.title)}</b>.`}</p>
      <div class="stats">
        <div><b>${minToday}<small>/${store.s.dailyGoalMin}</small></b><span>Min. heute</span></div>
        <div class="${wk.done ? 'goal-done' : ''}"><b>${wk.reached}<small>/${wk.goal}</small></b><span>Wochenziel (Tage)</span></div>
        <div><b>${store.totalStars()}</b><span>Sterne</span></div>
        <div><b>${doneCount}/${LESSONS.length}</b><span>Lektionen</span></div>
      </div>
      <div class="wk" title="Diese Woche. Die gestrichelte Linie ist dein Tagesziel von ${store.s.dailyGoalMin} Minuten.">
        <div class="wk-bars"><div class="goal-line" style="bottom:${goalPct}%"></div>
          ${wk.days.map(d => `<div class="wk-col ${d.reached ? 'reached' : ''}"><div class="bar" style="height:${Math.round(d.min / maxMin * 100)}%"></div></div>`).join('')}</div>
        <div class="wk-labels">${wk.days.map(d => `<span class="${d.today ? 'today' : ''} ${d.reached ? 'reached' : ''}">${d.reached ? '✓ ' : ''}${d.day}</span>`).join('')}</div>
      </div>
      <p class="muted small">${wk.done ? 'Wochenziel geschafft! Alles, was jetzt noch kommt, ist Bonus.'
        : `Wochenziel: an ${wk.goal} von 7 Tagen mindestens ${store.s.dailyGoalMin} Minuten. Pausentage sind eingeplant.`}</p>
    </section>
    <section class="card">
      <h2>Dein Plan für heute (ca. 40 Min.)</h2>
      <ol class="plan">
        <li><a href="#stimmen"><span class="pt">5 Min.</span> <b>Stimmen und Aufwärmen</b><br><span class="muted">Stimm deinen Bass und spiel ein paar leere Saiten im Wechselschlag.</span></a></li>
        ${repItem}
        <li><a href="#lektion/${nl.id}"><span class="pt">15 Min.</span> <b>Neu: ${esc(nl.title)}</b><br><span class="muted">${esc(nl.goal)}</span></a></li>
        ${dayNo % 2 === 0 || doneCount < 5
          ? `<li><a href="#hoeren/${earToday.id}"><span class="pt">5 Min.</span> <b>Gehörbildung: ${earToday.title}</b><br><span class="muted">Stufe ${store.earLevel(earToday.id) + 1}: ${esc(earToday.levels[store.earLevel(earToday.id)])}. Jeden Tag eine andere Hör-Übung.</span></a></li>`
          : `<li><a href="#lesen"><span class="pt">5 Min.</span> <b>Noten lesen</b><br><span class="muted">Stufe ${store.earLevel('lesen') + 1}: ${esc(READ_LEVELS[store.earLevel('lesen')].name)}. Abwechselnd mit der Gehörbildung.</span></a></li>`}
        ${songToday
          ? `<li><a href="#song/${songToday.id}"><span class="pt">5 Min.</span> <b>Song: ${esc(songToday.title)}</b><br><span class="muted">Wende dein Riff im ganzen Stück an. Danach frei spielen und dich aufnehmen.</span></a></li>`
          : `<li><a href="#griffbrett/quiz"><span class="pt">5 Min.</span> <b>Griffbrett-Quiz, dann frei spielen</b><br><span class="muted">Noten finden, danach einfach ausprobieren und dich dabei aufnehmen.</span></a></li>`}
      </ol>
    </section>
    ${!engine.inputActive ? `<section class="card note-card"><p><b>Tipp:</b> Tippe oben rechts auf <b>Audio starten</b>, damit ich dich hören kann.
      ${isIOS ? 'Auf dem iPad: Stecke den Adapter vor dem Start ein, iPadOS nimmt dann automatisch ihn als Eingang.' : ''}</p></section>` : ''}
    <section class="card">
      <div class="row-between"><h2>Meilensteine</h2><span class="muted small">${earned.length} von ${BADGES.length}</span></div>
      <div class="badges">${BADGES.map(b => {
        const got = store.data.badges[b.id];
        return `<div class="badge ${got ? 'got' : 'locked'}" title="${esc(b.desc)}${got ? ' (' + got.split('-').reverse().join('.') + ')' : ''}">
          <span class="bi">${got ? b.icon : '🔒'}</span><b>${esc(b.title)}</b><span class="muted small">${esc(b.desc)}</span></div>`;
      }).join('')}</div>
    </section>
    ${donateLine()}
  `;
}

// Dezenter Spenden-Hinweis. Erscheint nur, wenn in js/config.js ein Link eingetragen ist.
function donateLine() {
  if (!DONATE_URL) return '';
  return `<p class="donate-line muted small">Der Bass-Lehrer ist kostenlos und ohne Werbung. Wenn er dir hilft, freue ich mich über
    <a href="${esc(DONATE_URL)}" target="_blank" rel="noopener">eine kleine Spende ♥</a></p>`;
}

// ---------------------------------------------------------------- Lektionsliste
function masteryChip(id) {
  const r = store.reviewOf(id);
  if (!r) return '';
  const m = masteryOf(r.level);
  const d = daysUntil(r.due);
  const when = d <= 0 ? 'Wiederholung fällig' : d === 1 ? 'Wiederholung morgen' : `Wiederholung in ${d} Tagen`;
  return `<span class="mchip m-${m.name}" title="${when}">${m.icon} ${m.name}${d <= 0 ? ' · fällig' : ''}</span>`;
}

function viewLessons() {
  view.innerHTML = `<section class="card note-card"><p class="small">
      <b>So festigst du:</b> Geschaffte Lektionen kommen nach 1, 3, 7, 14 und 30 Tagen zur <a href="#wiederholen">Wiederholung</a> zurück.
      Jede bestandene Wiederholung hebt die Stufe: 🌱 gelernt → 🌿 gefestigt → 🌳 gemeistert.</p></section>` + UNITS.map(u => {
    const ls = LESSONS.filter(l => l.unit === u);
    return `<section class="card"><h2>${u}</h2><ul class="lesson-list">
      ${ls.map(l => {
        const n = LESSONS.indexOf(l) + 1;
        const done = store.isDone(l.id);
        const st = store.starsOfLesson(l);
        return `<li class="${done ? 'done' : ''}"><a href="#lektion/${l.id}">
          <span class="ln">${done ? '✓' : n}</span>
          <span class="lt"><b>${esc(l.title)}</b> ${masteryChip(l.id)}<br><span class="muted">${esc(l.goal)}</span></span>
          <span class="lm">${st.got ? `<span class="lstars">★ ${st.got}/${st.max}</span><br>` : ''}${l.minutes} Min.</span></a></li>`;
      }).join('')}
    </ul></section>`;
  }).join('');
}

// ---------------------------------------------------------------- Lektion
function viewLesson(id) {
  const lesson = lessonById(id) || LESSONS[0];
  store.data.last = lesson.id; store.save();
  let startIdx = 0;
  const firstOpen = lesson.steps.findIndex((st, i) => st.type !== 'info' && !store.isStepDone(lesson.id, i));
  if (firstOpen > 0 && store.isStepDone(lesson.id, 0)) startIdx = firstOpen;

  runSession({
    unit: lesson.unit, title: lesson.title, back: '#lektionen', backLabel: '‹ Lektionen',
    items: lesson.steps.map((st, i) => ({ lesson, idx: i, st, variant: null })),
    startIdx,
    isDone: i => store.isStepDone(lesson.id, i),
    onDone(i) {
      store.markStep(lesson.id, i);
      const all = lesson.steps.every((st, k) => st.type === 'info' || store.isStepDone(lesson.id, k));
      if (all && !store.isDone(lesson.id)) {
        store.markLesson(lesson.id);
        if (!reviewable(lesson)) delete store.data.review[lesson.id];
        toast(reviewable(lesson) ? 'Lektion geschafft! 🎉 Morgen kommt sie zur ersten Wiederholung.' : 'Lektion geschafft! 🎉', 4000);
      }
    },
    onFinish() {
      const idx = LESSONS.indexOf(lesson);
      location.hash = store.isDone(lesson.id) && LESSONS[idx + 1] ? '#heute' : '#lektionen';
    },
  });
}

// ---------------------------------------------------------------- Wiederholung
// Vertiefung: Mit jeder Stufe wird dieselbe Übung etwas anspruchsvoller.
const VARIANT_TEXT = {
  noNames: 'ohne Notennamen auf dem Griffbrett',
  faster: 'Zieltempo 10 BPM schneller',
  notesOnly: 'nur nach Noten und Tab, das Griffbrett zeigt nichts',
  wider: 'größerer Bereich bis Bund 7',
  sharps: 'mit ♯-Tönen',
};
function variantFor(st, level) {
  if (!level) return null;
  if (st.type === 'rhythm') return level >= 2 ? { noNames: true, faster: true } : { noNames: true };
  if (st.type === 'play') return level >= 3 ? { notesOnly: true } : { noNames: true };
  if (st.type === 'quiz') return level >= 3 ? { wider: true, sharps: true } : { wider: true };
  return null;
}
function variantLabel(v) { return v ? Object.keys(v).filter(k => v[k]).map(k => VARIANT_TEXT[k]).join(', ') : ''; }

function pickReviewItems(lessons) {
  // Pro Lektion bis zu zwei Übungen, die schwächsten zuerst; dann reihum gemischt.
  const per = lessons.map(l => {
    const level = (store.reviewOf(l.id) || {}).level || 0;
    const cand = l.steps.map((st, idx) => ({ st, idx })).filter(x => ['play', 'rhythm', 'quiz'].includes(x.st.type));
    cand.forEach(x => { x.stars = (store.getBest(`${l.id}:${x.idx}`) || {}).stars || 0; x.r = Math.random(); });
    cand.sort((a, b) => a.stars - b.stars || a.r - b.r);
    return cand.slice(0, 2).sort((a, b) => a.idx - b.idx).map(x => ({ lesson: l, idx: x.idx, st: x.st, variant: variantFor(x.st, level) }));
  });
  const out = [];
  for (let k = 0; out.length < per.flat().length; k++) per.forEach(list => { if (list[k]) out.push(list[k]); });
  return out;
}

function viewReview(arg) {
  const doneLessons = LESSONS.filter(l => store.isDone(l.id) && reviewable(l));
  const due = dueList();
  const voluntary = !due.length;
  if (!doneLessons.length) {
    view.innerHTML = `<section class="card"><h1>Wiederholen</h1><p>Sobald du deine erste Lektion geschafft hast, plane ich hier die Wiederholungen ein:
      nach 1, 3, 7, 14 und 30 Tagen. So bleibt das Gelernte hängen.</p><a class="btn" href="#lektion/${nextLesson().id}">Zur nächsten Lektion</a></section>`;
    return;
  }
  if (voluntary && arg !== 'frei') {
    const nd = store.nextDue();
    view.innerHTML = `<section class="card"><h1>Wiederholen</h1>
      <p>Heute ist nichts fällig. 🎉 ${nd ? `Die nächste Wiederholung ist am <b>${fmtDate(nd)}</b>.` : ''}</p>
      <p>Du kannst trotzdem freiwillig festigen: Ich suche dir Übungen mit wenigen Sternen heraus. Das zählt für Sterne und Rekorde, verschiebt aber den Plan nicht.</p>
      <a class="btn" href="#wiederholen/frei">Freiwillig festigen</a></section>`;
    return;
  }
  const lessons = voluntary
    ? [...doneLessons].sort((a, b) => { const x = store.starsOfLesson(a), y = store.starsOfLesson(b); return x.got / x.max - y.got / y.max; }).slice(0, 3)
    : due.slice(0, 3);
  const items = pickReviewItems(lessons);
  const passed = new Set(), skipped = new Set(), recorded = new Set();

  function lessonItems(l) { return items.map((it, i) => (it.lesson === l ? i : -1)).filter(i => i >= 0); }
  function record(l) {
    if (voluntary || recorded.has(l.id)) return;
    const all = lessonItems(l).every(i => passed.has(i));
    if (!all) return;
    recorded.add(l.id);
    const r = store.reviewResult(l.id, true);
    const m = masteryOf(r.level);
    toast(`${l.title}: ${m.icon} ${m.name}. Nächste Wiederholung in ${REVIEW_DAYS[Math.min(r.level, REVIEW_DAYS.length - 1)]} Tagen.`, 4500);
  }

  runSession({
    unit: voluntary ? 'Freiwillig festigen' : 'Wiederholung', title: lessons.map(l => l.title).join(' · '),
    back: '#heute', backLabel: '‹ Heute',
    items, startIdx: 0,
    isDone: i => passed.has(i),
    onDone(i) { passed.add(i); skipped.delete(i); record(items[i].lesson); },
    onNext(i) { if (!passed.has(i)) skipped.add(i); },
    onFinish() {
      const rows = lessons.map(l => {
        const idx = lessonItems(l);
        let txt;
        if (voluntary) txt = `${idx.filter(i => passed.has(i)).length} von ${idx.length} Übungen geschafft`;
        else if (recorded.has(l.id)) { const r = store.reviewOf(l.id); txt = `${masteryOf(r.level).icon} ${masteryOf(r.level).name}, nächste Wiederholung ${fmtDate(r.due)}`; }
        else if (idx.some(i => skipped.has(i))) { store.reviewResult(l.id, false); txt = 'noch nicht sicher: kommt morgen wieder'; }
        else txt = 'nicht ganz durchgespielt, bleibt fällig';
        return `<li><b>${esc(l.title)}</b><br><span class="muted">${txt}</span></li>`;
      }).join('');
      announceBadges();
      const left = dueList().length;
      view.innerHTML = `<section class="card"><h1>${voluntary ? 'Gut gefestigt!' : 'Wiederholung beendet'}</h1>
        <ul class="summary">${rows}</ul>
        <p>${left ? `Es ${left === 1 ? 'ist noch 1 Lektion' : `sind noch ${left} Lektionen`} fällig.` : 'Für heute ist alles wiederholt.'}</p>
        <div class="step-actions">${left ? '<a class="btn" href="#wiederholen">Weiter wiederholen</a>' : ''}<a class="btn ${left ? 'ghost' : ''}" href="#heute">Zurück zu Heute</a></div></section>`;
      window.scrollTo(0, 0);
    },
  });
}

// ---------------------------------------------------------------- Übungs-Ablauf (Lektion und Wiederholung)
function runSession(cfg) {
  const { items } = cfg;
  let stepIdx = cfg.startIdx || 0;
  view.innerHTML = `
    <div class="lesson">
      <div class="lesson-head">
        <a href="${cfg.back}" class="back">${cfg.backLabel}</a>
        <div><span class="unit">${esc(cfg.unit)}</span><h1>${esc(cfg.title)}</h1></div>
        <div class="steps-dots"></div>
      </div>
      <section class="card step-card">
        <h2 class="step-title"></h2>
        <div class="step-meta"></div>
        <div class="step-body"></div>
        <div class="feedback" aria-live="polite"></div>
        <div class="step-actions"></div>
        <div class="rec-host"></div>
      </section>
      <section class="card board-card">
        <div class="fb-wrap"></div>
        <div class="nt-wrap"></div>
      </section>
      <div class="lesson-nav">
        <button class="btn ghost go-prev">‹ Zurück</button>
        <button class="btn go-next">Weiter ›</button>
      </div>
    </div>`;

  const fb = new Fretboard($('.fb-wrap', view), { labelMode: store.s.labels, onClick: (s, f) => fretClick(fb, s, f) });
  const $title = $('.step-title', view), $body = $('.step-body', view), $fbk = $('.feedback', view), $act = $('.step-actions', view);
  const $dots = $('.steps-dots', view), $nt = $('.nt-wrap', view), $board = $('.board-card', view), $meta = $('.step-meta', view);
  let runner = null, recUi = null;
  const $rec = $('.rec-host', view);

  function feedback(text, kind = '') { $fbk.className = 'feedback ' + kind; $fbk.innerHTML = text; }
  function dots() {
    $dots.innerHTML = items.map((it, i) => {
      const b = store.getBest(`${it.lesson.id}:${it.idx}`);
      return `<span class="dot ${i === stepIdx ? 'cur' : ''} ${cfg.isDone(i) ? 'ok' : ''}" title="Schritt ${i + 1}${b && b.stars ? ': ' + starStr(b.stars) : ''}"></span>`;
    }).join('');
  }
  function meta(last) {
    const it = items[stepIdx];
    if (['info', 'tune'].includes(it.st.type)) { $meta.innerHTML = ''; return; }
    const b = store.getBest(`${it.lesson.id}:${it.idx}`);
    const parts = [];
    if (cfg.title !== it.lesson.title) parts.push(`<span class="muted">aus „${esc(it.lesson.title)}“</span>`);
    if (it.variant) parts.push(`<span class="vchip">Vertiefung: ${esc(variantLabel(it.variant))}</span>`);
    if (last) parts.push(`<span>Diesmal <span class="stars">${starStr(last.stars)}</span></span>`);
    parts.push(b && b.stars ? `<span class="muted">Bestwert <span class="stars">${starStr(b.stars)}</span>${b.bpm ? ` · Rekord ${b.bpm} BPM` : ''}</span>` : '<span class="muted">Noch keine Sterne</span>');
    $meta.innerHTML = parts.join('');
  }

  function show(i) {
    if (runner) runner.stop();
    runner = null;
    if (recUi) recUi.stop();
    recUi = null; $rec.innerHTML = '';
    stepIdx = Math.max(0, Math.min(items.length - 1, i));
    const it = items[stepIdx];
    const st = it.st;
    const key = `${it.lesson.id}:${it.idx}`;
    $title.textContent = `Schritt ${stepIdx + 1} von ${items.length}: ${st.title}`;
    $body.innerHTML = ''; $act.innerHTML = ''; feedback('');
    const v = it.variant || {};
    const labelMode = v.noNames || v.notesOnly ? 'none' : store.s.labels;
    fb.clear(); fb.setLabelMode(labelMode); $nt.innerHTML = '';
    $board.hidden = st.type === 'info' || st.type === 'tune';
    $('.go-next', view).classList.remove('pulse');
    $('.go-prev', view).disabled = stepIdx === 0;
    $('.go-next', view).textContent = stepIdx === items.length - 1 ? 'Fertig ✓' : 'Weiter ›';
    const stepDone = (res) => {
      if (res) {
        const better = store.recordResult(key, res);
        reportAttempt({ kind: st.type, key, lesson: it.lesson.id, step: st.title, ...res, passed: true });
        if (better.bpm) toast(`Neuer Tempo-Rekord: ${res.bpm} BPM! 🚀`);
        else if (better.stars) toast(`Neuer Bestwert: ${starStr(res.stars)}`);
      }
      cfg.onDone(stepIdx, res);
      dots(); meta(res);
      $('.go-next', view).classList.add('pulse');
      announceBadges();
    };
    const ctx = { lesson: it.lesson, st, fb, $body, $act, $nt, feedback, stepDone, variant: v, best: store.getBest(key), labelMode };
    if (st.type === 'info') { $body.innerHTML = st.html; cfg.onDone(stepIdx, null); }
    else if (st.type === 'tune') runner = tuneStep(ctx);
    else if (st.type === 'play') runner = playStep(ctx);
    else if (st.type === 'rhythm') runner = rhythmStep(ctx);
    else if (st.type === 'quiz') runner = quizStep(ctx);
    if (st.type === 'play' || st.type === 'rhythm') recUi = recorderUi($rec);
    dots(); meta();
  }

  $('.go-prev', view).addEventListener('click', () => show(stepIdx - 1));
  $('.go-next', view).addEventListener('click', () => {
    if (cfg.onNext) cfg.onNext(stepIdx);
    if (stepIdx < items.length - 1) show(stepIdx + 1);
    else { if (runner) runner.stop(); runner = null; if (recUi) recUi.stop(); recUi = null; cfg.onFinish(); }
  });
  onLeave(() => { if (runner) runner.stop(); if (recUi) recUi.stop(); });
  show(stepIdx);
}

function needAudioHint() {
  if (engine.inputActive || store.s.testMode) return '';
  return `<p class="warn">Audio ist noch aus. Tippe oben auf <b>Audio starten</b>, damit ich dich hören kann.</p>`;
}

// --- Schritt: Stimmen
function tuneStep({ $body, feedback, stepDone }) {
  $body.innerHTML = needAudioHint() + '<div class="tuner-host"></div>';
  const tv = new TunerView($('.tuner-host', $body), {
    track: true,
    onRef: i => playRef(STRINGS[i].midi, 2),
    onAllTuned: () => { feedback('Alle vier Saiten sind gestimmt. Weiter geht\'s!', 'good'); stepDone(); },
  });
  const off = listener.add({ onFrame: fr => tv.update(fr) });
  return { stop: off };
}

// --- Schritt: Töne nacheinander spielen
function playStep({ st, fb, $body, $act, $nt, feedback, stepDone, variant = {}, labelMode }) {
  const blind = !!variant.notesOnly;   // Vertiefung: nur Noten/Tab, Griffbrett zeigt nichts an
  const showNames = labelMode !== 'none';
  const items = st.notes.map(([s, f]) => ({ s, f, midi: midiAt(s, f) }));
  let idx = 0, states = [], mistakes = 0, demo = null;
  $body.innerHTML = needAudioHint() + (blind
    ? `<p>Diesmal ohne Hilfe auf dem Griffbrett: Lies die Töne aus der Notenzeile und der Tabulatur. Lass dir Zeit, es zählt nur der richtige Ton.</p>`
    : `<p>Spiel die markierten Töne nacheinander. Der <span class="chip target">blaue</span> Punkt ist der aktuelle Ton,
    der <span class="chip next">umrandete</span> der nächste. Lass dir Zeit, es zählt nur der richtige Ton.</p>`);
  $act.innerHTML = `<button class="btn ghost demo">▶ Vorspielen</button><button class="btn ghost restart">↺ Neu starten</button>`;

  function draw() {
    fb.clear();
    if (idx < items.length && !blind) {
      fb.mark([[items[idx].s, items[idx].f]], 'target');
      if (idx + 1 < items.length && (items[idx + 1].s !== items[idx].s || items[idx + 1].f !== items[idx].f)) fb.mark([[items[idx + 1].s, items[idx + 1].f]], 'next');
    }
    renderNotation($nt, items, { current: idx, states, showStaff: store.s.showStaff || blind, showTab: store.s.showTab || blind, showNames });
  }
  function restart() { idx = 0; states = []; mistakes = 0; feedback(''); draw(); }

  const off = listener.add({
    onNote({ midi }) {
      if (idx >= items.length || demo) return;
      const target = items[idx].midi;
      if (notesMatch(midi, target)) {
        states[idx] = 'hit';
        fb.flash(items[idx].s, items[idx].f);
        idx++;
        if (idx >= items.length) {
          draw();
          const stars = mistakes === 0 ? 3 : mistakes <= 3 ? 2 : 1;
          const msg = mistakes === 0 ? 'Perfekt, alles richtig!' : mistakes <= 3 ? `Geschafft! (${mistakes} kleine Fehler)` : `Geschafft! ${mistakes} Fehler: Spiel es ruhig noch einmal.`;
          feedback(`<span class="stars">${starStr(stars)}</span> ${msg}` + (stars < 3 ? ' Ohne Fehler gibt es drei Sterne.' : '') + ' Du kannst es wiederholen oder mit <b>Weiter</b> fortfahren.', 'good');
          stepDone({ stars, score: Math.round(items.length / (items.length + mistakes) * 100) });
        } else {
          feedback(`Richtig: ${noteName(target)} ✓`, 'good');
          draw();
        }
      } else {
        mistakes++;
        states[idx] = 'wrong';
        feedback(hintFor(midi, target), 'bad');
        const pos = positionsFor(midi);
        fb.mark(pos, 'wrong');
        setTimeout(() => { fb.clear('wrong'); }, 700);
        draw();
        states[idx] = undefined;
      }
    },
  });

  $('.demo', $act).addEventListener('click', async () => {
    await engine.ensureContext();
    if (demo) return;
    const beat = 0.6;
    const t0 = engine.ctx.currentTime + 0.1;
    items.forEach((it, i) => engine.playNote(it.midi, beat * 0.95, t0 + i * beat));
    listener.ignoreUntil = t0 + items.length * beat + 0.3;
    let i = 0;
    const saved = idx;
    demo = setInterval(() => {
      if (i >= items.length) { clearInterval(demo); demo = null; idx = saved; draw(); return; }
      fb.clear(); fb.mark([[items[i].s, items[i].f]], 'target');
      renderNotation($nt, items, { current: i, showStaff: store.s.showStaff || blind, showTab: store.s.showTab || blind, showNames });
      i++;
    }, beat * 1000);
  });
  $('.restart', $act).addEventListener('click', restart);
  draw();
  return { stop() { off(); if (demo) clearInterval(demo); demo = null; } };
}

// --- Schritt: Rhythmus mit Metronom
function rhythmStep({ lesson, st, fb, $body, $act, $nt, feedback, stepDone, variant = {}, best, labelMode }) {
  const items = st.pattern.map(p => ({ ...p, midi: midiAt(p.s, p.f) }));
  const beatsPerBar = 4;
  const goal = st.bpm + (variant.faster ? 10 : 0);
  const showNames = labelMode !== 'none';
  // Tempo-Treppe: langsamer anfangen (beim letzten geschafften Tempo) und bei ≥ 90 % um 5 BPM steigern.
  const ladderStart = () => Math.max(40, best && best.bpm ? Math.min(best.bpm, goal) : goal - 15);
  let bpm = store.s.tempoLadder ? ladderStart() : goal;
  let run = null;
  $body.innerHTML = needAudioHint() + `
    <p>Erst kommt ein Takt zum Einzählen (4 Klicks), dann spielst du die Töne im Takt. Das Muster läuft ${st.passes}-mal.
    Unter den Noten siehst du für jeden Ton: <span class="chip good">pünktlich</span> <span class="chip ok">knapp</span> <span class="chip bad">daneben</span>.</p>
    <div class="rhythm-panel">
      <div class="tempo"><button class="btn small ghost slower">−5</button><span class="bpm">${bpm} BPM</span><button class="btn small ghost faster">+5</button>
        <span class="tempo-goal muted small">Ziel: ${goal} BPM</span></div>
      <label class="check small ladder"><input type="checkbox" class="ladder-cb" ${store.s.tempoLadder ? 'checked' : ''}> Tempo-Treppe (bei 90 % geht's 5 BPM schneller)</label>
      <div class="beat-lights">${Array.from({ length: beatsPerBar }, (_, i) => `<span class="bl" data-i="${i}">${i + 1}</span>`).join('')}</div>
      <div class="pass-info muted"></div>
    </div>
    <div class="timing-row"></div>`;
  $act.innerHTML = `<button class="btn start">▶ Start</button><button class="btn ghost demo">♪ Vorspielen</button>`;
  const $bpm = $('.bpm', $body), $lights = [...$body.querySelectorAll('.bl')], $pass = $('.pass-info', $body), $timing = $('.timing-row', $body);

  const draw = (cur = -1, states = []) => {
    renderNotation($nt, items, { current: cur, states, showStaff: store.s.showStaff, showTab: store.s.showTab, showNames });
  };
  draw();
  fb.mark(items.map(it => [it.s, it.f]), 'target');

  function setTempo(d) { if (run) return; bpm = Math.max(40, Math.min(160, bpm + d)); $bpm.textContent = bpm + ' BPM'; }
  $('.slower', $body).addEventListener('click', () => setTempo(-5));
  $('.faster', $body).addEventListener('click', () => setTempo(5));
  $('.ladder-cb', $body).addEventListener('change', e => {
    store.set('tempoLadder', e.target.checked);
    if (!run) { bpm = e.target.checked ? ladderStart() : goal; $bpm.textContent = bpm + ' BPM'; }
  });

  function stopRun() {
    if (!run) return;
    engine.stopMetronome();
    clearInterval(run.timer);
    run.off();
    run = null;
    $('.start', $act).textContent = '▶ Start';
    $lights.forEach(l => l.classList.remove('on'));
  }

  function start(demoMode) {
    stopRun();
    const beat = 60 / bpm;
    const barBeats = st.bars * beatsPerBar;
    const passes = demoMode ? 1 : st.passes;
    const totalBeats = beatsPerBar + passes * barBeats;
    // Fenster je Ton: knapp unter der Hälfte des Abstands zum Nachbarton.
    const seq = [];
    for (let p = 0; p < passes; p++) items.forEach((it, i) => seq.push({ ...it, i, pass: p, beatPos: beatsPerBar + p * barBeats + it.b }));
    seq.forEach((e, k) => {
      const prev = k > 0 ? e.beatPos - seq[k - 1].beatPos : 2;
      const next = k < seq.length - 1 ? seq[k + 1].beatPos - e.beatPos : 2;
      e.win = Math.min(0.3, 0.45 * Math.min(prev, next) * beat);
    });
    const m = engine.startMetronome(bpm, beatsPerBar, (n, t) => {
      const delay = Math.max(0, (t - engine.ctx.currentTime) * 1000);
      setTimeout(() => {
        if (!run) return;
        $lights.forEach((l, i) => l.classList.toggle('on', i === n % beatsPerBar));
        $lights.forEach(l => l.classList.toggle('count', n < beatsPerBar));
        if (n < beatsPerBar) $pass.textContent = demoMode ? 'Hör zu …' : `Einzählen: ${n + 1}`;
        else if (!demoMode && n < totalBeats) $pass.textContent = `Durchgang ${Math.floor((n - beatsPerBar) / barBeats) + 1} von ${passes}`;
      }, delay);
      if (n >= totalBeats) setTimeout(() => finish(), delay + 50);
    });
    seq.forEach(e => { e.t = m.start + e.beatPos * beat; });
    if (demoMode) {
      seq.forEach(e => engine.playNote(e.midi, Math.min(0.9, beat * 0.9), e.t));
      listener.ignoreUntil = seq[seq.length - 1].t + 0.5;
    }

    let pending = null; // Anschlag wartet auf erkannte Tonhöhe
    const results = [];
    let cursor = 0;
    const passStates = () => {
      const curPass = seq[Math.min(cursor, seq.length - 1)].pass;
      const sts = [];
      seq.forEach(e => { if (e.pass === curPass && e.result) sts[e.i] = e.result; });
      return sts;
    };
    function judge(e) {
      const err = e.err;
      const pitchOk = e.pitch === undefined ? null : notesMatch(e.pitch, e.midi);
      let r;
      if (err === undefined) r = 'miss';
      else if (pitchOk === false) r = 'wrong';
      else if (Math.abs(err) <= 0.07) r = 'good';
      else if (Math.abs(err) <= 0.14) r = 'ok';
      else r = 'late';
      e.result = r === 'good' ? 'hit' : r === 'ok' ? 'ok' : 'wrong';
      e.r = r;
      results.push(e);
      const dot = document.createElement('span');
      dot.className = 'td ' + (r === 'good' ? 'good' : r === 'ok' ? 'ok' : 'bad');
      const ms = err !== undefined ? Math.round(err * 1000) : null;
      dot.title = r === 'miss' ? 'nicht gespielt' : r === 'wrong' ? `falscher Ton (${noteName(e.pitch)} statt ${noteName(e.midi)})` : `${ms > 0 ? '+' : ''}${ms} ms`;
      dot.textContent = r === 'miss' ? '–' : r === 'wrong' ? '✗' : (ms > 0 ? '+' : '') + ms;
      $timing.appendChild(dot);
      if (r === 'wrong' && e.pitch !== undefined) feedback(hintFor(e.pitch, e.midi), 'bad');
      else if (r === 'late' || r === 'ok') feedback(err > 0 ? 'Etwas zu spät, hör genau auf den Klick.' : 'Etwas zu früh, nicht hetzen.', 'warn');
      else if (r === 'good') feedback('Pünktlich!', 'good');
      else if (r === 'miss') feedback(`Ton verpasst: ${noteName(e.midi)} (${STRINGS[e.s].name}-Saite, ${e.f === 0 ? 'leer' : e.f + '. Bund'})`, 'warn');
    }

    const off = demoMode ? () => {} : listener.add({
      onOnset(t) {
        // Nächsten offenen Ton im Zeitfenster suchen.
        let best = null;
        for (const e of seq) {
          if (e.err !== undefined || e.r) continue;
          const d = t - e.t;
          if (Math.abs(d) <= e.win && (!best || Math.abs(d) < Math.abs(t - best.t))) best = e;
        }
        if (best) { best.err = t - best.t; pending = { e: best, until: performance.now() + 250 }; }
      },
      onNote({ midi }) {
        if (pending && pending.e.pitch === undefined) pending.e.pitch = midi;
      },
    });

    $timing.innerHTML = '';
    feedback('');
    run = {
      off,
      timer: setInterval(() => {
        const now = engine.ctx.currentTime;
        // Cursor (aktueller Ton) und Zielmarkierung auf dem Griffbrett
        while (cursor < seq.length && now > seq[cursor].t + seq[cursor].win) cursor++;
        const cur = seq[Math.min(cursor, seq.length - 1)];
        if (!demoMode) {
          seq.forEach(e => {
            if (!e.r && now > e.t + e.win + 0.3 && (!pending || pending.e !== e || performance.now() > pending.until)) judge(e);
          });
        }
        const upcoming = seq.find(e => now < e.t + 0.05);
        fb.clear('next');
        if (upcoming && upcoming.t - now < beat * 1.2) fb.mark([[upcoming.s, upcoming.f]], 'next');
        draw(cur && now > seq[0].t - beat ? cur.i : -1, demoMode ? [] : passStates());
      }, 40),
    };
    $('.start', $act).textContent = '■ Stopp';

    function finish() {
      if (!run) return;
      if (!demoMode) {
        seq.forEach(e => { if (!e.r) judge(e); });
        const good = results.filter(e => e.r === 'good').length;
        const ok = results.filter(e => e.r === 'ok').length;
        const score = Math.round(((good + ok) / results.length) * 100);
        const timed = results.filter(e => e.err !== undefined && e.r !== 'wrong');
        const avg = timed.length ? timed.reduce((a, e) => a + e.err, 0) / timed.length : 0;
        let msg = `<b>${score} %</b> der Töne richtig und im Takt (${good} pünktlich, ${ok} knapp).`;
        if (timed.length > 4 && Math.abs(avg) > 0.06) {
          msg += ` Du liegst im Schnitt ${Math.round(Math.abs(avg) * 1000)} ms ${avg > 0 ? 'hinter' : 'vor'} dem Klick.`;
          if (avg > 0.08) msg += ' Falls sich das für dich pünktlich angefühlt hat: Miss die Latenz in den <a href="#einstellungen">Einstellungen</a>.';
        }
        const played = bpm;
        const timingMs = timed.length > 4 ? Math.round(avg * 1000) : null;
        if (score < 75) reportAttempt({ kind: 'rhythm', lesson: lesson && lesson.id, step: st.title, score, bpm: played, goalBpm: goal, timingMs, passed: false });
        if (score >= 75) {
          const stars = 1 + (score >= 90 ? 1 : 0) + (played >= goal ? 1 : 0);
          let extra = '';
          if (stars < 3) extra = played < goal ? ` Drei Sterne gibt's mit 90 % im Zieltempo (${goal} BPM).` : ' Mit 90 % gibt es drei Sterne.';
          if (store.s.tempoLadder && score >= 90 && played < goal) {
            bpm = Math.min(goal, played + 5);
            $bpm.textContent = bpm + ' BPM';
            extra = ` Tempo-Treppe: Weiter mit <b>${bpm} BPM</b>, drück einfach nochmal Start.`;
          } else if (score >= 90 && played >= goal) extra = ' Zieltempo geschafft!';
          feedback(`<span class="stars">${starStr(stars)}</span> ` + msg + ' Schritt geschafft!' + extra, 'good');
          stepDone({ stars, score, bpm: played, goalBpm: goal, timingMs });
        }
        else feedback(msg + ' Ziel sind 75 %. Tipp: Tempo mit −5 verlangsamen und nochmal.', 'warn');
      } else {
        feedback('So klingt es. Jetzt du: Start drücken.', '');
      }
      stopRun();
      draw();
    }
  }

  $('.start', $act).addEventListener('click', async () => {
    await engine.ensureContext();
    if (run) { stopRun(); draw(); return; }
    start(false);
  });
  $('.demo', $act).addEventListener('click', async () => {
    await engine.ensureContext();
    start(true);
  });
  return { stop: stopRun };
}

// --- Schritt: Griffbrett-Quiz
function quizStep({ st: st0, fb, $body, $act, $nt, feedback, stepDone, variant = {} }, standalone = false) {
  const st = { ...st0 };
  if (variant.wider) st.frets = [st.frets[0], Math.max(st.frets[1], 7)];
  if (variant.sharps) st.naturalOnly = false;
  let wrongTotal = 0;
  const candidates = [];
  st.strings.forEach(s => { for (let f = st.frets[0]; f <= st.frets[1]; f++) candidates.push(midiAt(s, f)); });
  let pool = [...new Set(candidates)];
  if (st.naturalOnly) pool = pool.filter(m => ![1, 3, 6, 8, 10].includes(pitchClass(m)));
  const allowed = new Set(candidates);
  let target = null, correct = 0, wrongInRow = 0, last = null;
  const count = st.count || 10;
  fb.setLabelMode('none');
  $body.innerHTML = needAudioHint() + `
    <p>Suche den Ton auf ${st.strings.length === 4 ? 'irgendeiner Saite' : st.strings.map(s => STRINGS[s].name).join('- oder ') + '-Saite'}
    (Bund ${st.frets[0]} bis ${st.frets[1]}) und spiel ihn. Die Notennamen auf dem Griffbrett sind ausgeblendet.</p>
    <div class="quiz"><div class="quiz-q">Finde: <b class="quiz-note">–</b></div><div class="quiz-score muted"></div></div>`;
  $act.innerHTML = `<button class="btn ghost listen">♪ Ton anhören</button><button class="btn ghost reveal">Tipp zeigen</button>`;
  const $note = $('.quiz-note', $body), $score = $('.quiz-score', $body);

  function next() {
    fb.clear();
    wrongInRow = 0;
    do { target = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 1 && pitchClass(target) === last);
    last = pitchClass(target);
    $note.textContent = noteName(target);
    $score.textContent = standalone ? `${correct} richtig` : `${correct} von ${count}`;
    const pos = positionsFor(target).filter(([s, f]) => st.strings.includes(s) && f >= st.frets[0] && f <= st.frets[1]);
    const [s, f] = pos[0];
    renderNotation($nt, [{ s, f, midi: target }], { showStaff: store.s.showStaff, showTab: false, showNames: false });
  }
  function reveal() {
    const pos = positionsFor(target).filter(([s, f]) => st.strings.includes(s) && f >= st.frets[0] && f <= st.frets[1]);
    fb.mark(pos, 'target');
    fb.setLabelMode('targets');
  }
  const off = listener.add({
    onNote({ midi }) {
      if (target === null) return;
      if (pitchClass(midi) === pitchClass(target) && (allowed.has(midi) || store.s.octaveTolerant)) {
        correct++;
        fb.mark(positionsFor(midi).filter(([s]) => st.strings.includes(s)), 'hit');
        fb.setLabelMode('targets');
        feedback(`Richtig, das ist ${noteName(target)}!`, 'good');
        const t = target; target = null;
        if (!standalone && correct >= count) {
          $score.textContent = `${correct} von ${count}`;
          const acc = count / (count + wrongTotal);
          const stars = acc >= 0.9 ? 3 : acc >= 0.7 ? 2 : 1;
          feedback(`<span class="stars">${starStr(stars)}</span> Quiz geschafft: ${count} Töne gefunden, ${wrongTotal} Fehlversuche.`, 'good');
          stepDone({ stars, score: Math.round(acc * 100) });
          return;
        }
        setTimeout(() => { fb.setLabelMode('none'); next(); }, 900);
        void t;
      } else {
        wrongInRow++; wrongTotal++;
        feedback(`Das war ${noteName(midi)}. Gesucht ist ${noteName(target)}.${wrongInRow >= 2 ? ' Ich zeige dir, wo er liegt.' : ''}`, 'bad');
        if (wrongInRow >= 2) reveal();
      }
    },
  });
  $('.listen', $act).addEventListener('click', () => target !== null && playRef(target));
  $('.reveal', $act).addEventListener('click', () => target !== null && reveal());
  next();
  return { stop: off };
}

// ---------------------------------------------------------------- Aufnahme
/** Aufnahme-Knopf: nimmt Bass (plus Klick/Referenztöne) auf und spielt es direkt wieder ab. */
function recorderUi($host) {
  if (!engine.canRecord) { $host.innerHTML = ''; return { stop() {} }; }
  $host.innerHTML = `<div class="rec"><button class="btn small ghost rec-btn">● Aufnehmen</button><span class="rec-time muted small"></span>
    <div class="rec-out"></div></div>`;
  const $btn = $('.rec-btn', $host), $time = $('.rec-time', $host), $out = $('.rec-out', $host);
  let timer = null, url = null, recording = false;
  async function stop(show = true) {
    if (!recording) return;
    recording = false;
    clearInterval(timer);
    $btn.textContent = '● Aufnehmen'; $btn.classList.remove('recording'); $time.textContent = '';
    const blob = await engine.stopRecording();
    if (!show || !blob || !blob.size) return;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    const ext = /mp4/.test(blob.type) ? 'm4a' : /ogg/.test(blob.type) ? 'ogg' : 'webm';
    const d = new Date();
    const name = `bass-aufnahme-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}.${ext}`;
    $out.innerHTML = `<audio controls src="${url}"></audio><a class="btn small ghost" href="${url}" download="${name}">Speichern</a>
      <p class="muted small">Hör genau hin: Klingt jeder Ton sauber aus, ohne Schnarren? Sitzen die Töne auf dem Klick? Was dir auffällt, ist dein Ziel für den nächsten Durchgang.</p>`;
  }
  $btn.addEventListener('click', async () => {
    if (recording) { stop(); return; }
    if (!engine.inputActive) { toast('Bitte zuerst oben „Audio starten“.'); return; }
    try { engine.startRecording(true); } catch (e) { toast(e.message); return; }
    recording = true;
    const t0 = performance.now();
    $btn.textContent = '■ Aufnahme stoppen'; $btn.classList.add('recording');
    timer = setInterval(() => {
      const sec = Math.floor((performance.now() - t0) / 1000);
      $time.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      if (sec >= 180) stop();
    }, 250);
  });
  return { stop() { stop(false); if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); } };
}

// ---------------------------------------------------------------- Gehörbildung
function viewEar(arg) {
  const mode = EAR_MODES.find(m => m.id === arg) || EAR_MODES[0];
  let level = store.earLevel(mode.id);
  view.innerHTML = `
    <section class="card">
      <div class="row-between"><h1>Gehörbildung</h1>
        <div class="seg">${EAR_MODES.map(m => `<a href="#hoeren/${m.id}" class="${m === mode ? 'active' : ''}">${m.icon} ${m.title}</a>`).join('')}</div></div>
      <p>${mode.intro}</p>
      <div class="ear-levels"></div>
      <div class="ear-status muted small"></div>
      <div class="ear-prompt"></div>
      <div class="ear-choices"></div>
      <div class="feedback" aria-live="polite"></div>
      <div class="step-actions">
        <button class="btn start">▶ Runde starten</button>
        <button class="btn ghost replay" hidden>♪ Nochmal hören</button>
        <button class="btn next" hidden>Nächste ›</button>
        <button class="btn ghost levelup" hidden>Nächste Stufe ›</button>
      </div>
    </section>
    <section class="card board-card"><div class="fb-wrap"></div></section>
    <section class="card note-card"><p class="small"><b>Tipp:</b> Fünf Minuten am Tag bringen mehr als eine Stunde am Wochenende.
      Summ den Ton zuerst leise mit, bevor du ihn suchst. ${isIOS ? 'Über Kopfhörer per Kabel hörst du die tiefen Töne deutlich besser als über die iPad-Lautsprecher.' : ''}
      ${!engine.inputActive && !store.s.testMode ? '<br>Für die Übungen zum Nachspielen oben auf <b>Audio starten</b> tippen.' : ''}</p></section>`;

  const fb = new Fretboard($('.fb-wrap', view), { labelMode: 'none', onClick: (s, f) => fretClick(fb, s, f) });
  const $levels = $('.ear-levels', view), $status = $('.ear-status', view), $prompt = $('.ear-prompt', view), $choices = $('.ear-choices', view);
  const $start = $('.start', view), $replay = $('.replay', view), $next = $('.next', view), $levelup = $('.levelup', view);
  const feedback = (t, k = '') => { const el = $('.feedback', view); el.className = 'feedback ' + k; el.innerHTML = t; };
  let task = null, q = 0, firstTry = 0, pos = 0, mistakes = 0, solved = false, advanceT = null;

  function drawLevels() {
    const un = store.earLevel(mode.id);
    $levels.innerHTML = mode.levels.map((name, i) => {
      const b = store.getBest(`ear:${mode.id}:${i}`);
      return `<button class="lvl ${i === level ? 'active' : ''}" data-i="${i}" ${i > un ? 'disabled' : ''}>
        <b>Stufe ${i + 1}</b> ${i > un ? '🔒' : b && b.stars ? `<span class="stars">${starStr(b.stars)}</span>` : ''}<br><span class="small">${esc(name)}</span></button>`;
    }).join('');
    $levels.querySelectorAll('.lvl').forEach(btn => btn.addEventListener('click', () => {
      level = +btn.dataset.i; reset(); drawLevels();
    }));
  }
  function reset() {
    clearTimeout(advanceT);
    task = null; q = 0; firstTry = 0;
    $start.hidden = false; $start.textContent = '▶ Runde starten';
    $replay.hidden = true; $next.hidden = true; $levelup.hidden = true;
    $prompt.innerHTML = ''; $choices.innerHTML = ''; $status.textContent = `Eine Runde hat ${ROUND} Aufgaben. Ab 8 beim ersten Versuch richtig wird die nächste Stufe frei.`;
    feedback(''); fb.clear(); fb.setLabelMode('none');
  }

  async function playTask() {
    if (!task) return;
    await engine.ensureContext();
    const t0 = engine.ctx.currentTime + 0.1;
    let end = t0;
    if (task.chord) { engine.playChord(task.chord, 1.8, t0); end = t0 + 1.8; }
    else {
      task.play.forEach((m, i) => engine.playNote(m, 0.75, t0 + i * 0.8));
      end = t0 + task.play.length * 0.8;
      if (task.harmonic) { engine.playChord(task.harmonic, 1.4, end + 0.2); end += 1.6; }
    }
    listener.ignoreUntil = end + 0.25;
  }

  function drawPrompt() {
    const n = task.targets ? task.targets.length : 0;
    let txt;
    if (mode.id === 'ton') txt = 'Spiel den Ton nach.';
    else if (mode.id === 'motiv') txt = `Spiel die ${n} Töne nach: ` + task.targets.map((m, i) => `<span class="mdot ${i < pos ? 'ok' : ''}">${i < pos ? noteName(m) : '?'}</span>`).join(' ');
    else if (mode.id === 'grundton') txt = 'Spiel den Grundton dieses Akkords.';
    else txt = 'Welches Intervall war das?';
    $prompt.innerHTML = `<p class="ear-ask">${txt}</p>`;
    $status.textContent = `Aufgabe ${q} von ${ROUND} · ${firstTry} beim ersten Versuch richtig`;
  }

  function ask() {
    clearTimeout(advanceT);
    q++; pos = 0; mistakes = 0; solved = false;
    task = mode.make(level);
    fb.clear(); fb.setLabelMode('none'); feedback('');
    $next.hidden = true; $replay.hidden = false; $start.hidden = true; $levelup.hidden = true;
    $choices.innerHTML = task.kind === 'choice'
      ? task.choices.map(c => `<button class="btn ghost choice" data-c="${esc(c)}">${esc(c)}</button>`).join('') : '';
    $choices.querySelectorAll('.choice').forEach(b => b.addEventListener('click', () => choose(b)));
    drawPrompt();
    playTask();
  }

  function solve(text) {
    solved = true;
    if (mistakes === 0) firstTry++;
    feedback(text, 'good');
    drawPrompt();
    $status.textContent = `Aufgabe ${q} von ${ROUND} · ${firstTry} beim ersten Versuch richtig`;
    if (task.kind === 'play') advanceT = setTimeout(() => (q >= ROUND ? finish() : ask()), 1700);
    else $next.hidden = false;
    $next.textContent = q >= ROUND ? 'Auswertung ›' : 'Nächste ›';
  }

  function choose(btn) {
    if (solved) return;
    const c = btn.dataset.c;
    if (c === task.correct) {
      btn.classList.add('right');
      const [a, b] = task.shape;
      fb.mark([a], 'target'); fb.mark([b], 'hit'); fb.setLabelMode('targets');
      solve(`Richtig, ${/ton$/.test(c) ? 'ein' : 'eine'} ${c}! Als Griffbild: ${shapeText(a, b)}. Tippe die beiden Punkte an, um sie nochmal zu hören.`);
    } else {
      mistakes++;
      btn.classList.add('wrong'); btn.disabled = true;
      feedback('Nicht ganz. Hör nochmal hin und vergleiche den Abstand.', 'bad');
    }
  }

  const off = listener.add({
    onNote({ midi }) {
      if (!task || solved || task.kind !== 'play') return;
      const target = task.targets[pos];
      if (pitchClass(midi) === pitchClass(target)) {
        const p = positionsFor(midi)[0];
        if (p) fb.flash(p[0], p[1]);
        pos++;
        if (pos >= task.targets.length) {
          fb.clear(); fb.mark(task.targets.map(lowPos), 'hit'); fb.setLabelMode('targets');
          const oct = midi !== target ? ' (in einer anderen Oktave, das zählt auch)' : '';
          if (mode.id === 'grundton') solve(`Richtig: ${noteName(task.root)}${task.chordName === 'min' ? '-Moll' : '-Dur'}, Grundton ${noteName(task.root)}${oct}.`);
          else if (mode.id === 'motiv') solve(`Richtig: ${task.targets.map(m => noteName(m)).join(' – ')}`);
          else solve(`Richtig, das ist ${noteName(target)}${oct}!`);
        } else {
          feedback(`${noteName(midi)} ✓ Weiter mit dem nächsten Ton.`, 'good');
          drawPrompt();
        }
      } else {
        mistakes++;
        if (mistakes >= 3) {
          fb.clear(); fb.mark([lowPos(target)], 'target'); fb.setLabelMode('targets');
          feedback(`${earHint(midi, target)} Ich zeige dir, wo er liegt: Spiel ihn, dann geht es weiter.`, 'warn');
        } else feedback(earHint(midi, target), 'bad');
      }
    },
  });

  function finish() {
    task = null;
    $replay.hidden = true; $next.hidden = true; $choices.innerHTML = ''; $prompt.innerHTML = '';
    const stars = firstTry >= 9 ? 3 : firstTry >= 7 ? 2 : firstTry >= 5 ? 1 : 0;
    let msg = `<b>${firstTry} von ${ROUND}</b> beim ersten Versuch richtig. `;
    if (stars) {
      const better = store.recordResult(`ear:${mode.id}:${level}`, { stars, score: firstTry * 10 });
      msg = `<span class="stars">${starStr(stars)}</span> ` + msg + (better.stars ? 'Neuer Bestwert! ' : '');
    }
    let unlocked = false;
    if (firstTry >= 8 && level < 3) unlocked = store.unlockEar(mode.id, level + 1);
    if (unlocked) msg += `Stufe ${level + 2} ist jetzt frei: ${esc(mode.levels[level + 1])}.`;
    else if (firstTry < 8 && level < 3 && level === store.earLevel(mode.id)) msg += 'Ab 8 richtigen wird die nächste Stufe frei. Gleich nochmal?';
    feedback(msg, stars ? 'good' : 'warn');
    $start.hidden = false; $start.textContent = '↺ Nochmal';
    $levelup.hidden = !(level < store.earLevel(mode.id));
    $status.textContent = '';
    drawLevels();
    announceBadges();
  }

  $start.addEventListener('click', async () => { await engine.ensureContext(); q = 0; firstTry = 0; ask(); });
  $replay.addEventListener('click', playTask);
  $next.addEventListener('click', () => (q >= ROUND ? finish() : ask()));
  $levelup.addEventListener('click', () => { level = Math.min(3, level + 1); reset(); drawLevels(); });
  onLeave(() => { off(); clearTimeout(advanceT); });
  drawLevels(); reset();
}

// ---------------------------------------------------------------- Mitspielen im Takt (Songs, Lesetrainer)
/**
 * Spielt einen Abschnitt im Takt ab und bewertet Ton und Timing.
 * notes: [{b,d,midi,s,f}], Abschnitt [fromBeat, toBeat), countIn Takte Einzählen.
 */
function timedRun(o) {
  const { notes, bpm, bpb = 4, fromBeat = 0, toBeat, countIn = 1, backing = 'click', playBass = false, judge = true, sc, fb, feedback, onDone, $info } = o;
  const beat = 60 / bpm;
  const ciBeats = countIn * bpb;
  const totalBeats = ciBeats + (toBeat - fromBeat);
  const seq = [];
  notes.forEach((n, i) => { if (n.b >= fromBeat - 1e-6 && n.b < toBeat - 1e-6) seq.push({ ...n, i, beatPos: ciBeats + n.b - fromBeat }); });
  seq.forEach((e, k) => {
    const prev = k > 0 ? e.beatPos - seq[k - 1].beatPos : 2;
    const next = k < seq.length - 1 ? seq[k + 1].beatPos - e.beatPos : 2;
    e.win = Math.min(0.3, 0.45 * Math.min(prev, next) * beat);
  });
  seq.forEach(e => sc.setState(e.i, null));
  let finished = false, timer = null, off = () => {};
  const m = engine.startMetronome(bpm, bpb, (n, t) => {
    m.muted = n + 1 >= ciBeats && backing !== 'click';
    const rel = n - ciBeats;
    if (rel >= 0 && rel < totalBeats - ciBeats && backing === 'drums') {
      const inBar = rel % bpb;
      engine.drum(inBar % 2 === 0 ? 'kick' : 'snare', t);
      engine.drum('hat', t); engine.drum('hat', t + beat / 2);
      if (inBar === bpb - 1 && Math.random() < 0.3) engine.drum('kick', t + beat / 2);
    }
    const delay = Math.max(0, (t - engine.ctx.currentTime) * 1000);
    if (n < ciBeats && $info) setTimeout(() => { if (!finished) $info.textContent = `Einzählen: ${n + 1}`; }, delay);
    if (n === ciBeats && $info) setTimeout(() => { if (!finished) $info.textContent = ''; }, delay);
    if (n >= totalBeats) setTimeout(finish, delay + 60);
  });
  seq.forEach(e => { e.t = m.start + e.beatPos * beat; });
  if (playBass) seq.forEach(e => engine.playNote(e.midi, Math.min(1.2, e.d * beat * 0.92), e.t, 0.8));
  if (!judge || playBass) listener.ignoreUntil = m.start + totalBeats * beat + 0.4;

  const results = [];
  let pending = null;
  function judgeNote(e) {
    const err = e.err;
    const pitchOk = e.pitch === undefined ? null : notesMatch(e.pitch, e.midi);
    let r;
    if (err === undefined) r = 'miss';
    else if (pitchOk === false) r = 'wrong';
    else if (Math.abs(err) <= 0.07) r = 'good';
    else if (Math.abs(err) <= 0.14) r = 'ok';
    else r = 'late';
    e.r = r;
    results.push(e);
    sc.setState(e.i, r === 'good' ? 'hit' : r === 'ok' ? 'ok' : 'wrong');
    if (r === 'wrong' && e.pitch !== undefined) feedback(hintFor(e.pitch, e.midi), 'bad');
    else if (r === 'late' || r === 'ok') feedback(err > 0 ? 'Etwas zu spät.' : 'Etwas zu früh.', 'warn');
    else if (r === 'good') feedback('Pünktlich!', 'good');
    else if (r === 'miss') feedback(`Verpasst: ${noteName(e.midi)}`, 'warn');
  }
  if (judge) {
    off = listener.add({
      onOnset(t) {
        let best = null;
        for (const e of seq) {
          if (e.err !== undefined || e.r) continue;
          const d = t - e.t;
          if (Math.abs(d) <= e.win && (!best || Math.abs(d) < Math.abs(t - best.t))) best = e;
        }
        if (best) { best.err = t - best.t; pending = { e: best, until: performance.now() + 250 }; }
      },
      onNote({ midi }) { if (pending && pending.e.pitch === undefined) pending.e.pitch = midi; },
    });
  }
  let cursor = 0;
  timer = setInterval(() => {
    const now = engine.ctx.currentTime;
    while (cursor < seq.length && now > seq[cursor].t + seq[cursor].win) cursor++;
    if (judge) seq.forEach(e => { if (!e.r && now > e.t + e.win + 0.3 && (!pending || pending.e !== e || performance.now() > pending.until)) judgeNote(e); });
    const curBeat = fromBeat + (now - m.start) / beat - ciBeats;
    sc.setPlayhead(curBeat >= fromBeat ? curBeat : null);
    const cur = seq.find(e => now < e.t + Math.min(0.15, e.win));
    if (cur && cur.t - now < beat * 1.5) {
      sc.setCurrent(cur.i);
      fb.clear('target'); fb.clear('next');
      if (cur.s !== null && cur.s !== undefined && !o.hideBoard) fb.mark([[cur.s, cur.f]], 'target');
    }
  }, 40);

  function finish() {
    if (finished) return;
    finished = true;
    clearInterval(timer); engine.stopMetronome(); off();
    sc.setPlayhead(null); fb.clear('target');
    if (judge) seq.forEach(e => { if (!e.r) judgeNote(e); });
    const good = results.filter(e => e.r === 'good').length;
    const ok = results.filter(e => e.r === 'ok').length;
    const timed = results.filter(e => e.err !== undefined && e.r !== 'wrong');
    const avg = timed.length ? timed.reduce((a, e) => a + e.err, 0) / timed.length : 0;
    onDone && onDone({ score: results.length ? Math.round((good + ok) / results.length * 100) : 0, good, ok, total: results.length, avg, judged: judge });
  }
  return { stop() { if (!finished) { finished = true; clearInterval(timer); engine.stopMetronome(); off(); sc.setPlayhead(null); fb.clear('target'); } } };
}

/** Schritt für Schritt: wartet bei jedem Ton, bis er richtig gespielt wird. */
function waitRun({ notes, from = 0, to = Infinity, sc, fb, feedback, onDone, hideBoard = false, reading = false }) {
  const seq = notes.map((n, i) => ({ ...n, i })).filter(n => n.b >= from - 1e-6 && n.b < to - 1e-6);
  let k = 0, mistakes = 0, firstTry = 0;
  seq.forEach(e => sc.setState(e.i, null));
  const show = () => {
    const e = seq[k];
    fb.clear(); if (!e) return;
    sc.setCurrent(e.i);
    if (!hideBoard && e.s !== null && e.s !== undefined) fb.mark([[e.s, e.f]], 'target');
  };
  const off = listener.add({
    onNote({ midi }) {
      const e = seq[k];
      if (!e) return;
      if (notesMatch(midi, e.midi) || (reading && pitchClass(midi) === pitchClass(e.midi) && Math.abs(midi - e.midi) === 12)) {
        if (mistakes === 0) firstTry++;
        sc.setState(e.i, mistakes === 0 ? 'hit' : 'ok');
        mistakes = 0; k++;
        feedback(`${noteName(e.midi)} ✓`, 'good');
        if (k >= seq.length) { off(); fb.clear(); onDone && onDone({ score: Math.round(firstTry / seq.length * 100), firstTry, total: seq.length }); return; }
        show();
      } else {
        mistakes++;
        if (reading) {
          if (mistakes === 1) feedback(`Das war ${noteName(midi)}. Lies nochmal: Liegt die Note auf einer Linie oder im Zwischenraum?`, 'bad');
          else if (mistakes === 2) feedback(`Gesucht ist <b>${noteName(e.midi)}</b>.`, 'bad');
          else { feedback(`Gesucht ist <b>${noteName(e.midi)}</b>, hier auf dem Griffbrett.`, 'bad'); fb.mark([[e.s, e.f]], 'target'); }
        } else feedback(hintFor(midi, e.midi), 'bad');
      }
    },
  });
  show();
  return { stop() { off(); fb.clear(); } };
}

// ---------------------------------------------------------------- Songs
function viewSongs() {
  const imp = importedSongs();
  const row = s => {
    const b = store.getBest('song:' + s.id);
    const l = s.lesson ? lessonById(s.lesson) : null;
    const ready = !l || store.isDone(l.id);
    return `<li><a href="#song/${esc(s.id)}">
      <span class="ln">${b && b.stars ? '★' : '♪'}</span>
      <span class="lt"><b>${esc(s.title)}</b> <span class="muted small">${esc(s.style || '')}</span><br>
        <span class="muted small">${l ? `${ready ? '✓' : '○'} Riff aus „${esc(l.title)}“ · ` : ''}${s.bpm} BPM · ${s.bars} Takte${s.artist ? ' · ' + esc(s.artist) : ''}</span></span>
      <span class="lm">${b && b.stars ? `<span class="stars">${starStr(b.stars)}</span>` : ''}</span></a></li>`;
  };
  view.innerHTML = `
    <section class="card"><h1>Songs</h1>
      <p>Hier wendest du an, was du in den Lektionen geübt hast: ganze Stücke mit Schlagzeug, im eigenen Tempo, abschnittsweise in der Schleife.
      Die App prüft dabei Töne und Timing. Für Sterne spielst du den ganzen Song.</p>
      <ul class="lesson-list">${BUILTIN.map(row).join('')}</ul></section>
    <section class="card"><h2>Deine Songs</h2>
      ${imp.length ? `<ul class="lesson-list">${imp.map(s => row(s).replace('</a></li>', `</a><button class="btn small ghost danger del" data-id="${esc(s.id)}">Entfernen</button></li>`)).join('')}</ul>` : '<p class="muted">Noch keine eigenen Songs geladen.</p>'}
      <h2>Song-Datei laden</h2>
      <p>Lade eine Basslinie als <b>Guitar-Pro-Datei</b> (.gp, .gpx, .gp5, .gp4, .gp3) oder <b>MusicXML</b> (.musicxml, .xml, .mxl).
      Solche Dateien bekommst du zum Beispiel bei Tab-Shops wie mySongBook (Guitar Pro), als Download zu gekauften Noten, oder als Export aus Notenprogrammen wie MuseScore.</p>
      <p class="muted small">Die Datei bleibt nur in diesem Browser auf diesem Gerät. Sie wird nirgends hochgeladen und landet auch nicht in Sicherungen. Auf dem iPad lädst du sie dort einfach nochmal.
      Wiederholungszeichen werden nicht aufgelöst: Der Song läuft so, wie er notiert ist. Das Einlesen übernimmt <a href="https://alphatab.net" target="_blank" rel="noopener">alphaTab</a> (Open Source, MPL-2.0).</p>
      <div class="step-actions"><button class="btn load">Datei auswählen</button><input type="file" class="songfile" accept=".gp,.gp3,.gp4,.gp5,.gpx,.gp7,.xml,.musicxml,.mxl" hidden></div>
      <div class="import-out"></div>
    </section>`;
  view.querySelectorAll('.del').forEach(b => b.addEventListener('click', () => {
    if (confirm('Diesen Song von diesem Gerät entfernen?')) { deleteImported(b.dataset.id); viewSongs(); }
  }));
  const $file = $('.songfile', view), $out = $('.import-out', view);
  $('.load', view).addEventListener('click', () => $file.click());
  $file.addEventListener('change', async () => {
    const f = $file.files[0]; $file.value = '';
    if (!f) return;
    $out.innerHTML = '<p class="muted">Lese Datei …</p>';
    try {
      const { score, tracks } = await readScoreFile(f);
      if (!tracks.length) throw new Error('In der Datei ist keine Spur.');
      const pre = (tracks.find(t => t.isBass) || tracks[0]).index;
      const finish = idx => {
        const song = convertTrack(score, idx, f.name);
        if (!song.notes.length) { $out.innerHTML = '<p class="warn">In dieser Spur sind keine Töne. Wähle eine andere Spur.</p>'; return; }
        saveImported(song);
        toast(`„${song.title}“ geladen: ${song.bars} Takte, ${song.notes.length} Töne.`, 4000);
        location.hash = '#song/' + song.id;
      };
      if (tracks.length === 1) return finish(0);
      $out.innerHTML = `<div class="field"><label>Welche Spur ist der Bass?</label><select class="trk">${tracks.map(t => `<option value="${t.index}" ${t.index === pre ? 'selected' : ''}>${esc(t.name)} (${t.strings} Saiten)${t.isBass ? ' · Bass' : ''}</option>`).join('')}</select>
        <button class="btn small take">Übernehmen</button></div>`;
      $('.take', $out).addEventListener('click', () => finish(+$('.trk', $out).value));
    } catch (e) {
      console.error(e);
      $out.innerHTML = `<p class="warn">${esc(e.message)}</p>`;
    }
  });
}

function viewSong(id) {
  const song = songById(decodeURIComponent(id || ''));
  if (!song) { location.hash = '#songs'; return; }
  const bpb = song.beatsPerBar || 4;
  const lesson = song.lesson ? lessonById(song.lesson) : null;
  const bestKey = 'song:' + song.id;
  const best = () => store.getBest(bestKey);
  let bpm = store.s.tempoLadder ? Math.max(40, Math.min(song.bpm, (best() && best().bpm) || song.bpm - 20)) : song.bpm;
  let from = 0, to = song.bars - 1;
  let run = null;
  view.innerHTML = `
    <div class="lesson">
      <div class="lesson-head">
        <a href="#songs" class="back">‹ Songs</a>
        <div><span class="unit">${esc(song.style || 'Song')}</span><h1>${esc(song.title)}</h1></div>
      </div>
      <section class="card">
        ${song.info ? `<p>${esc(song.info)}</p>` : ''}
        ${lesson ? `<p class="small">Passt zu: <a href="#lektion/${lesson.id}">${esc(lesson.title)}</a>${store.isDone(lesson.id) ? ' ✓' : ' (am besten vorher üben)'}</p>` : ''}
        ${song.raised ? `<p class="warn small">${song.raised} Töne lagen unter dem tiefen E (z. B. 5-Saiter) und wurden eine Oktave höher gesetzt.</p>` : ''}
        ${!song.builtin ? `<p class="muted small">${song.lowered ? 'Die Noten waren wie für Bass üblich eine Oktave höher notiert und wurden auf die klingende Lage gesetzt. ' : ''}
          Klingt die Linie in der falschen Oktave? <button class="btn small ghost oct-down">Oktave tiefer</button> <button class="btn small ghost oct-up">Oktave höher</button></p>` : ''}
        ${song.hasRepeats ? '<p class="muted small">Hinweis: Die Datei enthält Wiederholungszeichen. Sie werden nicht aufgelöst, der Song läuft so, wie er notiert ist.</p>' : ''}
        <div class="song-best step-meta"></div>
        <div class="song-ctrl">
          <div class="tempo"><span class="muted small">Tempo</span><button class="btn small ghost slower">−5</button><span class="bpm"></span><button class="btn small ghost faster">+5</button>
            <span class="muted small">Original ${song.bpm} BPM</span></div>
          <div><span class="muted small">Abschnitt</span> Takt <select class="from"></select> bis <select class="to"></select>
            <button class="btn small ghost all">Ganzer Song</button></div>
          <div><span class="muted small">Begleitung</span> <select class="backing">
            <option value="drums">Schlagzeug</option><option value="click">Klick</option><option value="none">nur einzählen</option></select></div>
          <label class="check small"><input type="checkbox" class="bassalong"> App spielt den Bass mit (zum Mitlernen, ohne Bewertung)</label>
          <label class="check small"><input type="checkbox" class="loop"> Schleife: Abschnitt automatisch wiederholen</label>
          <label class="check small"><input type="checkbox" class="ladder" ${store.s.tempoLadder ? 'checked' : ''}> Tempo-Treppe: bei 90 % 5 BPM schneller</label>
        </div>
        <div class="step-actions">
          <button class="btn go">▶ Mitspielen</button>
          <button class="btn ghost listen">♪ Anhören</button>
          <button class="btn ghost step">Schritt für Schritt</button>
          <button class="btn ghost stop" hidden>■ Stopp</button>
          <span class="run-info muted"></span>
        </div>
        <div class="feedback" aria-live="polite"></div>
        <div class="rec-host"></div>
      </section>
      <section class="card score-card"><p class="muted small">Tipp: Tippe auf einen Takt, um ab dort zu üben (4 Takte).</p><div class="score-wrap"></div></section>
      <section class="card board-card"><div class="fb-wrap"></div></section>
    </div>`;
  const fb = new Fretboard($('.fb-wrap', view), { labelMode: store.s.labels, onClick: (s, f) => fretClick(fb, s, f) });
  const feedback = (t, k = '') => { const el = $('.feedback', view); el.className = 'feedback ' + k; el.innerHTML = t; };
  const $from = $('.from', view), $to = $('.to', view), $bpm = $('.bpm', view), $info = $('.run-info', view);
  const sc = renderScore($('.score-wrap', view), song.notes, {
    bars: song.bars, beatsPerBar: bpb, chords: Object.keys(song.chords || {}).length ? song.chords : null, timeNum: song.timeNum, timeDen: song.timeDen,
    showStaff: store.s.showStaff || !store.s.showTab, showTab: store.s.showTab, showNames: store.s.labels === 'all',
    onBarClick: b => { if (run) return; from = b; to = Math.min(song.bars - 1, b + 3); syncRange(); },
  });
  const opts = n => Array.from({ length: song.bars }, (_, i) => `<option value="${i}">${i + 1}</option>`).join('');
  $from.innerHTML = opts(); $to.innerHTML = opts();
  function syncRange() {
    $from.value = from; $to.value = to;
    sc.setLoop(from === 0 && to === song.bars - 1 ? null : from, to);
  }
  function showBpm() { $bpm.textContent = bpm + ' BPM'; }
  function showBest() {
    const b = best();
    $('.song-best', view).innerHTML = b && b.stars ? `<span class="muted">Bestwert <span class="stars">${starStr(b.stars)}</span> · ${b.score} %${b.bpm ? ` · Rekord ${b.bpm} BPM` : ''}</span>` : '<span class="muted">Noch keine Sterne. Für Sterne spielst du den ganzen Song im Takt.</span>';
  }
  syncRange(); showBpm(); showBest();
  $from.addEventListener('change', () => { from = +$from.value; if (to < from) to = from; syncRange(); });
  $to.addEventListener('change', () => { to = +$to.value; if (from > to) from = to; syncRange(); });
  $('.all', view).addEventListener('click', () => { from = 0; to = song.bars - 1; syncRange(); });
  $('.slower', view).addEventListener('click', () => { if (!run) { bpm = Math.max(40, bpm - 5); showBpm(); } });
  $('.faster', view).addEventListener('click', () => { if (!run) { bpm = Math.min(220, bpm + 5); showBpm(); } });
  $('.ladder', view).addEventListener('change', e => store.set('tempoLadder', e.target.checked));
  const recUi = recorderUi($('.rec-host', view));
  view.querySelectorAll('.oct-down, .oct-up').forEach(b => b.addEventListener('click', () => {
    const sh = shiftImported(song.id, b.classList.contains('oct-up') ? 12 : -12);
    if (sh && sh.notes.some(n => n.midi < 28)) { shiftImported(song.id, 12); toast('Tiefer geht es auf dem 4-Saiter nicht.'); return; }
    viewSongReload();
  }));
  function viewSongReload() { leaveView(); viewSong(song.id); }

  function setRunning(on) {
    $('.go', view).hidden = on; $('.listen', view).hidden = on; $('.step', view).hidden = on; $('.stop', view).hidden = !on;
    if (!on) $info.textContent = '';
  }
  function stopRun() { if (run) run.stop(); run = null; setRunning(false); }

  async function start(mode) {
    await engine.ensureContext();
    stopRun();
    sc.clearStates();
    feedback('');
    const fromBeat = from * bpb, toBeat = (to + 1) * bpb;
    const whole = from === 0 && to === song.bars - 1;
    setRunning(true);
    if (mode === 'step') {
      $info.textContent = 'Spiel jeden Ton in deinem Tempo.';
      run = waitRun({ notes: song.notes, from: fromBeat, to: toBeat, sc, fb, feedback, onDone(r) {
        run = null; setRunning(false);
        feedback(`Abschnitt geschafft: ${r.firstTry} von ${r.total} Tönen beim ersten Versuch. Jetzt im Takt versuchen?`, 'good');
      } });
      return;
    }
    const listenOnly = mode === 'listen';
    const along = $('.bassalong', view).checked;
    run = timedRun({
      notes: song.notes, bpm, bpb, fromBeat, toBeat, countIn: 1, backing: $('.backing', view).value,
      playBass: listenOnly || along, judge: !listenOnly && !along, sc, fb, feedback, $info,
      onDone(r) {
        run = null; setRunning(false);
        if (!r.judged) { feedback(listenOnly ? 'So klingt es. Jetzt du: „Mitspielen“.' : 'Durchgang zu Ende.', ''); if ($('.loop', view).checked && !listenOnly) setTimeout(() => start(mode), 1200); return; }
        let msg = `<b>${r.score} %</b> richtig und im Takt (${r.good} pünktlich, ${r.ok} knapp von ${r.total}).`;
        reportAttempt({ kind: 'song', key: bestKey, song: song.title, score: r.score, bpm, goalBpm: song.bpm, timingMs: r.total > 4 ? Math.round(r.avg * 1000) : null, whole, passed: r.score >= 75 });
        if (r.total > 4 && Math.abs(r.avg) > 0.06) msg += ` Du liegst im Schnitt ${Math.round(Math.abs(r.avg) * 1000)} ms ${r.avg > 0 ? 'hinter' : 'vor'} dem Schlag.`;
        let kind = r.score >= 75 ? 'good' : 'warn';
        if (whole && r.score >= 75) {
          const stars = 1 + (r.score >= 90 ? 1 : 0) + (bpm >= song.bpm ? 1 : 0);
          const better = store.recordResult(bestKey, { stars, score: r.score, bpm });
          msg = `<span class="stars">${starStr(stars)}</span> ` + msg + (better.stars ? ' Neuer Bestwert!' : '') + (better.bpm ? ` Neuer Tempo-Rekord: ${bpm} BPM!` : '');
          showBest(); announceBadges();
        } else if (!whole) msg += ' Für Sterne den ganzen Song spielen.';
        if (store.s.tempoLadder && r.score >= 90 && bpm < song.bpm) {
          bpm = Math.min(song.bpm, bpm + 5); showBpm();
          msg += ` Tempo-Treppe: weiter mit <b>${bpm} BPM</b>.`;
        } else if (r.score < 75) msg += ' Tipp: Abschnitt kleiner wählen oder Tempo runter.';
        feedback(msg, kind);
        if ($('.loop', view).checked) setTimeout(() => { if (!run && location.hash.startsWith('#song/')) start(mode); }, 1800);
      },
    });
  }
  $('.go', view).addEventListener('click', () => start('play'));
  $('.listen', view).addEventListener('click', () => start('listen'));
  $('.step', view).addEventListener('click', () => start('step'));
  $('.stop', view).addEventListener('click', stopRun);
  onLeave(() => { stopRun(); recUi.stop(); });
}

// ---------------------------------------------------------------- Noten-Lesetrainer
function viewReading() {
  const MAX = READ_LEVELS.length - 1;
  let level = store.earLevel('lesen');
  let timed = false;
  const PHRASES = 4;
  view.innerHTML = `
    <section class="card">
      <div class="row-between"><h1>Noten lesen</h1>
        <div class="seg"><button class="m-calm active">In Ruhe</button><button class="m-timed">Im Takt</button></div></div>
      <p>Hier steht nur die Notenzeile, ohne Tab und ohne Namen. Lies die Noten und spiel sie. <b>In Ruhe</b> wartet die App bei jedem Ton,
      <b>Im Takt</b> zählt sie ein und läuft mit. Pro Runde gibt es ${PHRASES} kurze Phrasen. Ab 85 % wird die nächste Stufe frei.</p>
      <details class="help"><summary>Eselsbrücke für den Bassschlüssel</summary>
        <p>Die fünf Linien von unten nach oben: <b>G H D F A</b> („Geh Heim, Du Faules Aas“). Die Zwischenräume von unten: <b>A C E G</b> („Alle Cowboys Essen Gern“).
        Die leeren Saiten: <b>E</b> auf der ersten Hilfslinie unter dem System, <b>A</b> im untersten Zwischenraum, <b>D</b> auf der mittleren Linie, <b>G</b> im obersten Zwischenraum.</p></details>
      <div class="ear-levels"></div>
      <div class="ear-status muted small"></div>
      <div class="feedback" aria-live="polite"></div>
      <div class="step-actions"><button class="btn start">▶ Runde starten</button><button class="btn ghost skip" hidden>Phrase überspringen</button><span class="run-info muted"></span></div>
    </section>
    <section class="card score-card"><div class="score-wrap"></div></section>
    <section class="card board-card"><div class="fb-wrap"></div></section>`;
  const fb = new Fretboard($('.fb-wrap', view), { labelMode: 'none', onClick: (s, f) => fretClick(fb, s, f) });
  const feedback = (t, k = '') => { const el = $('.feedback', view); el.className = 'feedback ' + k; el.innerHTML = t; };
  const $levels = $('.ear-levels', view), $status = $('.ear-status', view), $start = $('.start', view), $skip = $('.skip', view), $info = $('.run-info', view);
  let run = null, phrase = 0, scores = [], nextT = null, sc = null, notes = [];
  const key = () => `read:${level}:${timed ? 'takt' : 'ruhe'}`;

  function drawLevels() {
    const un = store.earLevel('lesen');
    $levels.innerHTML = READ_LEVELS.map((L, i) => {
      const b1 = store.getBest(`read:${i}:ruhe`), b2 = store.getBest(`read:${i}:takt`);
      const st = Math.max((b1 && b1.stars) || 0, (b2 && b2.stars) || 0);
      return `<button class="lvl ${i === level ? 'active' : ''}" data-i="${i}" ${i > un ? 'disabled' : ''}><b>Stufe ${i + 1}</b> ${i > un ? '🔒' : st ? `<span class="stars">${starStr(st)}</span>` : ''}<br><span class="small">${esc(L.name)}</span></button>`;
    }).join('');
    $levels.querySelectorAll('.lvl').forEach(b => b.addEventListener('click', () => { if (run) return; level = +b.dataset.i; reset(); drawLevels(); }));
  }
  function reset() {
    if (run) run.stop(); run = null; clearTimeout(nextT);
    phrase = 0; scores = [];
    $start.hidden = false; $start.textContent = '▶ Runde starten'; $skip.hidden = true; $info.textContent = '';
    $status.textContent = `${READ_LEVELS[level].desc}.${timed ? ` Im Takt mit ${READ_LEVELS[level].bpm} BPM.` : ''}`;
    feedback(''); fb.clear();
    notes = makePhrase(level);
    sc = renderScore($('.score-wrap', view), notes, { bars: 2, showTab: false, showNames: false, barsPerLine: 2 });
  }
  function nextPhrase() {
    clearTimeout(nextT);
    if (run) run.stop();
    phrase++;
    notes = makePhrase(level);
    sc = renderScore($('.score-wrap', view), notes, { bars: 2, showTab: false, showNames: false, barsPerLine: 2 });
    fb.clear(); feedback('');
    $status.textContent = `Phrase ${phrase} von ${PHRASES}`;
    $start.hidden = true; $skip.hidden = false;
    const done = r => {
      run = null;
      scores.push(r.score);
      feedback(`${r.score} %${timed ? ' richtig und im Takt' : ' beim ersten Versuch richtig'}.`, r.score >= 75 ? 'good' : 'warn');
      if (phrase >= PHRASES) nextT = setTimeout(finishRound, 1200);
      else nextT = setTimeout(nextPhrase, 1800);
    };
    if (timed) {
      const go = () => { run = timedRun({ notes, bpm: READ_LEVELS[level].bpm, bpb: 4, fromBeat: 0, toBeat: 8, countIn: 1, backing: 'click', judge: true, sc, fb, feedback, $info, hideBoard: true, onDone: done }); };
      go();
    } else run = waitRun({ notes, sc, fb, feedback, hideBoard: true, reading: true, onDone: done });
  }
  function finishRound() {
    $skip.hidden = true;
    const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    const stars = avg >= 90 ? 3 : avg >= 75 ? 2 : avg >= 60 ? 1 : 0;
    let msg = `Runde fertig: <b>${avg} %</b>. `;
    reportAttempt({ kind: 'reading', key: key(), level: READ_LEVELS[level].name, timed, score: avg, passed: avg >= 75 });
    if (stars) { const better = store.recordResult(key(), { stars, score: avg }); msg = `<span class="stars">${starStr(stars)}</span> ` + msg + (better.stars ? 'Neuer Bestwert! ' : ''); }
    if (avg >= 85 && level < MAX && store.unlockEar('lesen', level + 1, MAX)) msg += `Stufe ${level + 2} ist frei: ${esc(READ_LEVELS[level + 1].name)}.`;
    else if (avg < 85 && level === store.earLevel('lesen') && level < MAX) msg += 'Ab 85 % wird die nächste Stufe frei.';
    if (!timed && avg >= 75) msg += ' Probier dieselbe Stufe jetzt „Im Takt“.';
    feedback(msg, stars ? 'good' : 'warn');
    $start.hidden = false; $start.textContent = '↺ Neue Runde';
    $status.textContent = '';
    drawLevels(); announceBadges();
  }
  $start.addEventListener('click', async () => { await engine.ensureContext(); phrase = 0; scores = []; nextPhrase(); });
  $skip.addEventListener('click', () => { scores.push(0); if (phrase >= PHRASES) finishRound(); else nextPhrase(); });
  const setMode = t => { if (run) return; timed = t; $('.m-calm', view).classList.toggle('active', !t); $('.m-timed', view).classList.toggle('active', t); reset(); };
  $('.m-calm', view).addEventListener('click', () => setMode(false));
  $('.m-timed', view).addEventListener('click', () => setMode(true));
  onLeave(() => { if (run) run.stop(); clearTimeout(nextT); });
  drawLevels(); reset();
}

// ---------------------------------------------------------------- Stimmgerät
function viewTuner() {
  view.innerHTML = `<section class="card"><h1>Stimmgerät</h1>${needAudioHint()}<div class="tuner-host"></div>
    <details class="help"><summary>So stimmst du richtig</summary>
      <p>Schlag die Saite kräftig an und lass sie klingen. Ist der Ton zu tief, drehst du die Mechanik so, dass die Saite straffer wird.
      Stimm am besten immer von unten an den Ton heran. Wenn die Anzeige zwischen zwei Saiten springt, ist die Saite weit verstimmt:
      Hör dir den Referenzton an und dreh in großen Schritten, bis der Name passt.</p></details></section>`;
  const tv = new TunerView($('.tuner-host', view), { onRef: i => playRef(STRINGS[i].midi, 2) });
  onLeave(listener.add({ onFrame: fr => tv.update(fr) }));
}

// ---------------------------------------------------------------- Griffbrett (frei + Quiz)
function viewFretboard(arg) {
  const quiz = arg === 'quiz';
  view.innerHTML = `
    <section class="card">
      <div class="row-between"><h1>${quiz ? 'Griffbrett-Quiz' : 'Griffbrett'}</h1>
        <div class="seg">
          <a href="#griffbrett" class="${quiz ? '' : 'active'}">Frei spielen</a>
          <a href="#griffbrett/quiz" class="${quiz ? 'active' : ''}">Quiz</a>
        </div></div>
      ${quiz ? `<div class="quiz-opts">Bereich: <select class="qrange">
          <option value="5">Bund 0–5</option><option value="7">Bund 0–7</option><option value="12">Bund 0–12</option></select>
          <label><input type="checkbox" class="qsharp"> mit ♯-Tönen</label></div>` :
        `<p>Tippe auf einen Punkt, um den Ton zu hören. Wenn du spielst, zeige ich dir orange, wo dieser Ton überall liegt.
         Derselbe Ton kommt auf dem Bass an mehreren Stellen vor.</p>
         <div class="label-opts">Notennamen: <div class="seg small">
          <button data-m="all">alle</button><button data-m="targets">nur gespielte</button><button data-m="none">aus</button></div></div>`}
      <div class="step-body"></div>
      <div class="feedback" aria-live="polite"></div>
      <div class="step-actions"></div>
    </section>
    <section class="card board-card"><div class="fb-wrap"></div><div class="nt-wrap"></div><div class="played-big"></div></section>
    ${quiz ? '' : '<section class="card"><h2>Aufnehmen</h2><p class="muted small">Spiel frei oder übe eine Linie, nimm dich auf und hör es dir an. Das ist einer der schnellsten Wege, besser zu werden.</p><div class="rec-host"></div></section>'}`;
  const fb = new Fretboard($('.fb-wrap', view), { labelMode: quiz ? 'none' : store.s.labels, onClick: (s, f) => fretClick(fb, s, f) });
  const $nt = $('.nt-wrap', view);
  const feedback = (t, k = '') => { const el = $('.feedback', view); el.className = 'feedback ' + k; el.innerHTML = t; };

  if (quiz) {
    let runner = null;
    const startQuiz = () => {
      runner && runner.stop();
      const maxF = +$('.qrange', view).value;
      runner = quizStep({ st: { strings: [0, 1, 2, 3], frets: [0, maxF], naturalOnly: !$('.qsharp', view).checked }, fb, $body: $('.step-body', view), $act: $('.step-actions', view), $nt, feedback, stepDone() {} }, true);
    };
    $('.qrange', view).addEventListener('change', startQuiz);
    $('.qsharp', view).addEventListener('change', startQuiz);
    startQuiz();
    onLeave(() => runner && runner.stop());
    return;
  }

  view.querySelectorAll('.label-opts button').forEach(b => {
    b.classList.toggle('active', b.dataset.m === fb.labelMode);
    b.addEventListener('click', () => {
      fb.setLabelMode(b.dataset.m); store.set('labels', b.dataset.m);
      view.querySelectorAll('.label-opts button').forEach(x => x.classList.toggle('active', x === b));
    });
  });
  const recFree = recorderUi($('.rec-host', view));
  onLeave(() => recFree.stop());
  const $big = $('.played-big', view);
  let lastShown = null, clearT = null;
  onLeave(listener.add({
    onNote({ midi }) {
      if (midi === lastShown) return;
      lastShown = midi;
      fb.clear('detected');
      const pos = positionsFor(midi);
      fb.mark(pos, 'detected');
      $big.innerHTML = `Du spielst: <b>${noteName(midi)}</b> <span class="muted">${noteName(midi, true)}</span>`;
      if (pos.length) renderNotation($nt, [{ s: pos[0][0], f: pos[0][1], midi }], { showStaff: store.s.showStaff, showTab: store.s.showTab, showNames: false });
      clearTimeout(clearT);
      clearT = setTimeout(() => { fb.clear('detected'); lastShown = null; }, 2500);
    },
  }));
  onLeave(() => clearTimeout(clearT));
}

// ---------------------------------------------------------------- Einstellungen
async function viewSettings(arg) {
  const s = store.s;
  view.innerHTML = `
    <section class="card"><h1>Einstellungen</h1>
      <h2>Audio-Eingang</h2>
      <div class="field"><label>Eingang</label><select class="dev"><option value="">Standard-Eingang</option></select>
        <button class="btn small ghost refresh">Aktualisieren</button></div>
      <p class="muted small">${isIOS
        ? 'Auf dem iPad bestimmt iPadOS den Eingang: Ist der USB-C-Adapter eingesteckt, wird automatisch er verwendet. Eine Auswahl ist hier oft nicht möglich.'
        : 'Wähle deinen Klinke-auf-USB-C-Adapter. Die Namen der Geräte erscheinen erst, nachdem du einmal „Audio starten“ erlaubt hast.'}</p>
      <div class="field"><label>Empfindlichkeit</label>
        <input type="range" class="sens" min="0.002" max="0.05" step="0.001" value="${s.sensitivity}">
        <span class="muted small">links = empfindlicher (leise Signale), rechts = ignoriert mehr Rauschen</span></div>

      <h2>Timing / Latenz</h2>
      <p>Zwischen deinem Anschlag und dem Moment, in dem die App ihn hört, vergeht etwas Zeit. Miss das einmal, damit die Rhythmus-Bewertung fair ist.</p>
      <div class="field"><label>Latenz</label><span class="lat">${s.latencyMs ? s.latencyMs + ' ms (gemessen)' : 'automatisch geschätzt'}</span>
        <button class="btn small calib">Latenz messen</button><button class="btn small ghost latreset">Zurücksetzen</button></div>
      <div class="calib-info muted"></div>

      <h2>Anzeige</h2>
      <div class="field"><label>Notennamen</label><select class="naming">
        <option value="de" ${s.naming === 'de' ? 'selected' : ''}>Deutsch (H, z. B. C D E F G A H)</option>
        <option value="int" ${s.naming === 'int' ? 'selected' : ''}>International (B statt H)</option></select></div>
      <div class="field"><label>Namen auf dem Griffbrett</label><select class="labels">
        <option value="all" ${s.labels === 'all' ? 'selected' : ''}>immer alle</option>
        <option value="targets" ${s.labels === 'targets' ? 'selected' : ''}>nur bei markierten Tönen</option>
        <option value="none" ${s.labels === 'none' ? 'selected' : ''}>aus (Profi-Modus)</option></select></div>
      <label class="check"><input type="checkbox" class="staff" ${s.showStaff ? 'checked' : ''}> Notenzeile (Bassschlüssel) anzeigen</label>
      <label class="check"><input type="checkbox" class="tab" ${s.showTab ? 'checked' : ''}> Tabulatur anzeigen</label>

      <h2>Wochenziel</h2>
      <div class="field"><label>Ziel</label>an <select class="wgd">${[3, 4, 5, 6, 7].map(n => `<option ${n === s.weekGoalDays ? 'selected' : ''}>${n}</option>`).join('')}</select>
        Tagen pro Woche mindestens <select class="dgm">${[10, 15, 20, 30, 45].map(n => `<option ${n === s.dailyGoalMin ? 'selected' : ''}>${n}</option>`).join('')}</select> Minuten</div>
      <p class="muted small">Gezählt wird nur Zeit, in der du wirklich spielst. 5 von 7 Tagen lässt Raum für Pausentage, ohne dass etwas „reißt“.</p>

      <h2>Hilfen</h2>
      <label class="check"><input type="checkbox" class="oct" ${s.octaveTolerant ? 'checked' : ''}> Oktave egal (wenn die Erkennung bei tiefen Tönen Oktaven verwechselt)</label>
      <label class="check"><input type="checkbox" class="test" ${s.testMode ? 'checked' : ''}> Testmodus: Klick aufs Griffbrett zählt als gespielter Ton (ohne Bass ausprobieren)</label>

      <h2>Fortschritt</h2>
      <p class="muted small">Dein Fortschritt wird nur hier im Browser gespeichert. Mac und iPad haben jeweils einen eigenen Stand.
        Mit <b>Sichern</b> speicherst du ihn als kleine Datei (z. B. in iCloud Drive). Mit <b>Laden</b> holst du ihn auf einem anderen Gerät
        oder nach dem Löschen der Browserdaten zurück. Beim Laden wird zusammengeführt: Was auf diesem Gerät schon geschafft ist, bleibt erhalten.</p>
      <div class="step-actions">
        <button class="btn backup">Fortschritt sichern</button>
        <button class="btn ghost restore">Fortschritt laden</button>
        <input type="file" class="restore-file" accept=".json,application/json" hidden>
        <button class="btn ghost danger reset">Fortschritt löschen</button>
      </div>
      <p class="muted small backup-info">${store.data.lastBackup ? 'Letzte Sicherung: ' + new Date(store.data.lastBackup).toLocaleString('de-DE') : 'Noch keine Sicherung erstellt.'}</p>
    </section>
    <section class="card"><h2>Mac oder iPad?</h2>
      <p><b>Beides geht.</b> Am Mac funktionieren Safari und Chrome, dort kannst du den Eingang frei wählen und die Latenz ist meist geringer.
      Auf dem iPad läuft jeder Browser intern mit Safari-Technik. Dort gilt:</p>
      <ul>
        <li>Der Adapter muss <b>vor</b> dem Tippen auf „Audio starten“ eingesteckt sein. iPadOS nimmt dann automatisch ihn als Eingang.</li>
        <li>Die Verzögerung ist etwas größer. Miss sie einmal mit „Latenz messen“.</li>
        <li>Bluetooth-Kopfhörer verzögern den Klick des Metronoms stark. Für Rhythmusübungen besser Lautsprecher oder Kabel nutzen.</li>
        <li>Tiefe Referenztöne hört man über die eingebauten Lautsprecher nur leise (sie haben kaum Bass). Kopfhörer helfen.</li>
        <li>Tipp: Über „Teilen → Zum Home-Bildschirm“ startet die App wie eine richtige App im Vollbild.</li>
      </ul></section>
    <section class="card about" id="ueber"><h2>Über diese App: Hinweis zu KI</h2>
      <p>Diese App ist mit dem KI-Modell <b>Claude</b> von Anthropic entstanden. Programmcode, Lektionstexte, Übungen, eigene Songs
      und diese Hilfetexte wurden von der KI erzeugt.</p>
      <p>Der Mensch dahinter, <b>Marco</b>, hat die Idee eingebracht, die Anforderungen und die Reihenfolge der Inhalte festgelegt
      und die Ergebnisse geprüft, bevor sie veröffentlicht wurden (Review).</p>
      <p class="muted small">Die Lektionen sind ein Übungsangebot und ersetzen keinen Unterricht. Wenn dir etwas falsch vorkommt, verlass dich
      auf dein Gehör und eine zweite Quelle.</p></section>`;
  if (arg === 'ueber') setTimeout(() => $('#ueber', view)?.scrollIntoView({ block: 'start' }), 0);

  const $dev = $('.dev', view);
  async function fillDevices() {
    const list = await engine.listInputs();
    $dev.innerHTML = '<option value="">Standard-Eingang</option>' + list.filter(d => d.deviceId && d.deviceId !== 'default')
      .map((d, i) => `<option value="${esc(d.deviceId)}" ${d.deviceId === s.deviceId ? 'selected' : ''}>${esc(d.label || 'Eingang ' + (i + 1))}</option>`).join('');
  }
  fillDevices();
  $('.refresh', view).addEventListener('click', fillDevices);
  $dev.addEventListener('change', async () => { store.set('deviceId', $dev.value); if (engine.inputActive) await startAudio(); });
  $('.sens', view).addEventListener('input', e => store.set('sensitivity', +e.target.value));
  $('.naming', view).addEventListener('change', e => { store.set('naming', e.target.value); setNaming(e.target.value); });
  $('.labels', view).addEventListener('change', e => store.set('labels', e.target.value));
  $('.staff', view).addEventListener('change', e => store.set('showStaff', e.target.checked));
  $('.tab', view).addEventListener('change', e => store.set('showTab', e.target.checked));
  $('.wgd', view).addEventListener('change', e => store.set('weekGoalDays', +e.target.value));
  $('.dgm', view).addEventListener('change', e => store.set('dailyGoalMin', +e.target.value));
  $('.oct', view).addEventListener('change', e => store.set('octaveTolerant', e.target.checked));
  $('.test', view).addEventListener('change', e => { store.set('testMode', e.target.checked); updateAudioUi(); });
  $('.reset', view).addEventListener('click', () => {
    if (confirm('Wirklich den gesamten Fortschritt löschen?')) { store.reset(); setNaming('de'); toast('Fortschritt gelöscht'); route(); }
  });
  $('.backup', view).addEventListener('click', async () => {
    const json = store.exportJson();
    const d = new Date();
    const name = `bass-lehrer-fortschritt-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    const file = new File([json], name, { type: 'application/json' });
    let ok = false;
    // iPad/iPhone: Teilen-Menü („In Dateien sichern“, AirDrop …). Sonst normaler Download.
    if (isIOS && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Bass-Lehrer Fortschritt' }); ok = true; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    if (!ok) {
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
    store.data.lastBackup = Date.now(); store.save();
    $('.backup-info', view).textContent = 'Letzte Sicherung: ' + new Date().toLocaleString('de-DE');
    toast('Sicherung erstellt: ' + name);
  });
  const $file = $('.restore-file', view);
  $('.restore', view).addEventListener('click', () => $file.click());
  $file.addEventListener('change', async () => {
    const f = $file.files[0];
    $file.value = '';
    if (!f) return;
    try {
      const r = store.importJson(await f.text());
      toast(r.newLessons ? `Fortschritt geladen: ${r.newLessons} Lektion${r.newLessons === 1 ? '' : 'en'} dazugekommen.` : 'Fortschritt geladen und zusammengeführt.', 5000);
    } catch (e) {
      toast(e.message, 6000);
    }
  });
  $('.latreset', view).addEventListener('click', () => { store.set('latencyMs', 0); $('.lat', view).textContent = 'automatisch geschätzt'; });

  // Latenzmessung: 16 Klicks bei 80 BPM, du spielst ab Klick 5 eine leere Saite mit.
  let calib = null;
  $('.calib', view).addEventListener('click', async () => {
    if (!engine.inputActive) { toast('Bitte zuerst „Audio starten“.'); return; }
    if (calib) return;
    const $info = $('.calib-info', view);
    const beat = 60 / 80;
    const raw = [];
    const saved = store.s.latencyMs;
    store.s.latencyMs = 0.0001; // Rohwerte messen (≈ keine Korrektur)
    const m = engine.startMetronome(80, 4, (n) => {
      setTimeout(() => { $info.textContent = n < 4 ? `Hör zu … ${n + 1}` : `Spiel mit! ${n - 3} / 12`; }, 0);
    });
    const off = listener.add({
      onOnset(t) {
        const n = Math.round((t - m.start) / beat);
        if (n < 4 || n > 15) return;
        const d = t - (m.start + n * beat);
        if (Math.abs(d) < 0.3) raw.push(d);
      },
    });
    calib = setTimeout(() => {
      engine.stopMetronome(); off(); calib = null;
      if (raw.length < 6) {
        store.s.latencyMs = saved; store.save();
        $info.textContent = `Nur ${raw.length} Anschläge erkannt. Versuch es nochmal und spiel kräftig mit jedem Klick.`;
        return;
      }
      raw.sort((a, b) => a - b);
      const med = raw[Math.floor(raw.length / 2)];
      const ms = Math.max(1, Math.round(med * 1000));
      store.set('latencyMs', ms);
      $('.lat', view).textContent = ms + ' ms (gemessen)';
      $info.textContent = `Fertig: ${raw.length} Anschläge, Latenz ${ms} ms. Die Rhythmus-Bewertung zieht das jetzt ab.`;
    }, (16 * beat + 0.6) * 1000);
    onLeave(() => { if (calib) { clearTimeout(calib); engine.stopMetronome(); off(); calib = null; store.s.latencyMs = saved; } });
    $info.textContent = 'Gleich geht\'s los: 4 Klicks zuhören, dann 12-mal eine leere Saite genau auf den Klick spielen.';
  });
}

// ---------------------------------------------------------------- Start
updateAudioUi();
route();
if (!window.isSecureContext) {
  toast('Hinweis: Der Audio-Eingang funktioniert nur über HTTPS (z. B. GitHub Pages) oder localhost.', 8000);
}
