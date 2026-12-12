// Notenbild mit Rhythmus: Takte, Notenwerte, Pausen, Bassschlüssel und Tab.
// Für Songs und den Lesetrainer. Gezeichnet wird einmal, danach werden nur
// Zustände (aktuell, richtig, knapp, falsch) und der Abspielkopf aktualisiert.
import { STRINGS, diatonic, noteName } from './notes.js';

const NS = 'http://www.w3.org/2000/svg';
function el(name, attrs = {}, parent, text) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

const REST_GLYPH = { 4: '𝄻', 3: '𝄼', 2: '𝄼', 1.5: '𝄽', 1: '𝄽', 0.75: '𝄾', 0.5: '𝄾', 0.25: '𝄿' };
const PIECES = [4, 2, 1, 0.5, 0.25];

/** Lücken eines Taktes mit Pausen füllen (nur für die Darstellung). */
function restsFor(notes, bar, bpb) {
  const start = bar * bpb, end = start + bpb;
  const inBar = notes.filter(n => n.b >= start - 1e-6 && n.b < end - 1e-6).sort((a, b) => a.b - b.b);
  const out = [];
  let pos = start;
  const fill = (from, to) => {
    let p = from;
    while (to - p > 0.124) {
      const off = p - start;
      const len = PIECES.find(x => x <= to - p + 1e-6 && Math.abs(off / x - Math.round(off / x)) < 1e-6 && !(x === 4 && bpb !== 4)) || 0.25;
      out.push({ b: p, d: len });
      p += len;
    }
  };
  inBar.forEach(n => { if (n.b > pos + 0.12) fill(pos, n.b); pos = Math.max(pos, n.b + n.d); });
  if (pos < end - 0.12) fill(pos, end);
  return out;
}

/**
 * @param {HTMLElement} container
 * @param {Array<{b:number,d:number,midi:number,s?:number,f?:number}>} notes  Startschlag und Dauer in Vierteln
 * @param {object} o bars, beatsPerBar, chords{bar: 'C'}, showStaff, showTab, showNames, barsPerLine, onBarClick
 */
export function renderScore(container, notes, o = {}) {
  const bpb = o.beatsPerBar || 4;
  const bars = o.bars || Math.max(1, Math.ceil(Math.max(0, ...notes.map(n => n.b + n.d)) / bpb - 1e-6));
  const showStaff = o.showStaff !== false;
  const showTab = o.showTab !== false && notes.some(n => n.s !== undefined && n.s !== null);
  const showNames = !!o.showNames;
  container.innerHTML = '';
  const width = Math.max(560, Math.min(1100, container.clientWidth || 900));
  const perLine = o.barsPerLine || (width < 700 ? 2 : 4);
  const LEFT = 66, RIGHT = 8;
  const barW = (width - LEFT - RIGHT) / perLine;
  const chordH = o.chords ? 18 : 4;
  const staffH = showStaff ? 104 : 0;
  const tabH = showTab ? 74 : 0;
  const namesH = showNames ? 18 : 0;
  const lineH = chordH + staffH + tabH + namesH + 16;
  const lines = Math.ceil(bars / perLine);
  const height = lines * lineH + 4;
  const svg = el('svg', { viewBox: `0 0 ${width} ${height}`, width: '100%', class: 'notation score', preserveAspectRatio: 'xMinYMin meet' });
  container.appendChild(svg);

  const loopRect = el('rect', { class: 'sc-loop', x: 0, y: 0, width: 0, height: 0, rx: 6 }, svg);
  const barX = bar => LEFT + (bar % perLine) * barW;
  const lineY = bar => Math.floor(bar / perLine) * lineH;
  const PAD = 18;
  const xAt = beat => {
    const bar = Math.min(bars - 1, Math.floor(beat / bpb + 1e-9));
    return barX(bar) + PAD + ((beat - bar * bpb) / bpb) * (barW - 2 * PAD + 8);
  };

  for (let L = 0; L < lines; L++) {
    const y0 = L * lineH + chordH;
    const firstBar = L * perLine;
    const lastBar = Math.min(bars, firstBar + perLine);
    const x1 = 6, x2 = barX(lastBar - 1) + barW;
    if (showStaff) {
      const sy = d => y0 + 80 - (d - 18) * 5;
      for (let d = 18; d <= 26; d += 2) el('line', { x1, y1: sy(d), x2, y2: sy(d), class: 'nt-line' }, svg);
      el('text', { x: x1 + 2, y: sy(24) + 22, class: 'nt-clef' }, svg, '𝄢');
      for (let b = firstBar; b <= lastBar; b++) {
        const bx = b === lastBar ? x2 : barX(b);
        el('line', { x1: bx, y1: sy(26), x2: bx, y2: sy(18), class: 'nt-line' }, svg);
      }
      if (L === 0 && o.timeSig !== false) {
        el('text', { x: LEFT - 12, y: sy(22) - 1, class: 'sc-time' }, svg, String(o.timeNum || bpb));
        el('text', { x: LEFT - 12, y: sy(18) - 1, class: 'sc-time' }, svg, String(o.timeDen || 4));
      }
    }
    if (showTab) {
      const top = y0 + staffH + 10;
      const ty = s => top + (STRINGS.length - 1 - s) * 14;
      STRINGS.forEach((st, s) => el('line', { x1, y1: ty(s), x2, y2: ty(s), class: 'nt-line' }, svg));
      ['T', 'A', 'B'].forEach((c, i) => el('text', { x: x1 + 6, y: top + 10 + i * 14, class: 'nt-tablabel' }, svg, c));
      for (let b = firstBar; b <= lastBar; b++) {
        const bx = b === lastBar ? x2 : barX(b);
        el('line', { x1: bx, y1: ty(3), x2: bx, y2: ty(0), class: 'nt-line' }, svg);
      }
    }
    for (let b = firstBar; b < lastBar; b++) {
      el('text', { x: barX(b) + 3, y: y0 + (showStaff ? 18 : 10), class: 'sc-barno' }, svg, String(b + 1));
      if (o.chords && o.chords[b]) el('text', { x: barX(b) + PAD, y: y0 - 4, class: 'sc-chord' }, svg, o.chords[b]);
      if (o.onBarClick) {
        const r = el('rect', { x: barX(b), y: y0, width: barW, height: staffH + tabH, class: 'sc-barhit' }, svg);
        r.addEventListener('click', () => o.onBarClick(b));
      }
    }
  }

  // Pausen
  if (showStaff) {
    for (let b = 0; b < bars; b++) {
      restsFor(notes, b, bpb).forEach(r => {
        const y0 = lineY(b) + chordH;
        el('text', { x: xAt(r.b) - 6, y: y0 + 62, class: 'sc-rest' }, svg, REST_GLYPH[r.d] || '𝄽');
      });
    }
  }

  // Noten
  const groups = notes.map((n, i) => {
    const bar = Math.floor(n.b / bpb + 1e-9);
    const y0 = lineY(bar) + chordH;
    const x = xAt(n.b);
    const g = el('g', { class: 'sc-note', 'data-i': i }, svg);
    if (showStaff) {
      const sy = d => y0 + 80 - (d - 18) * 5;
      const { step, sharp } = diatonic(n.midi + 12);
      const hy = sy(step);
      for (let d = 16; d >= step; d -= 2) el('line', { x1: x - 10, y1: sy(d), x2: x + 10, y2: sy(d), class: 'nt-ledger' }, g);
      for (let d = 28; d <= step; d += 2) el('line', { x1: x - 10, y1: sy(d), x2: x + 10, y2: sy(d), class: 'nt-ledger' }, g);
      const base = n.d >= 3.9 ? 4 : n.d >= 1.9 ? 2 : n.d >= 0.9 ? 1 : n.d >= 0.45 ? 0.5 : 0.25;
      const dotted = Math.abs(n.d - base * 1.5) < 0.01;
      const hollow = base >= 2;
      el('ellipse', { cx: x, cy: hy, rx: 6.6, ry: 4.8, transform: `rotate(-20 ${x} ${hy})`, class: 'nt-head' + (hollow ? ' hollow' : '') }, g);
      if (dotted) el('circle', { cx: x + 11, cy: hy - (step % 2 === 0 ? 3 : 0), r: 1.9, class: 'nt-head' }, g);
      if (sharp) el('text', { x: x - 19, y: hy + 5, class: 'nt-acc' }, g, '♯');
      if (base < 4) {
        const up = step < 22;
        const sx = up ? x + 6 : x - 6;
        const ey = up ? hy - 32 : hy + 32;
        el('line', { x1: sx, y1: hy + (up ? -1 : 1), x2: sx, y2: ey, class: 'nt-stem' }, g);
        const flags = base === 0.5 ? 1 : base === 0.25 ? 2 : 0;
        for (let k = 0; k < flags; k++) {
          const fy = ey + (up ? k * 7 : -k * 7);
          el('path', { d: up ? `M${sx} ${fy} q 2 9 9 13` : `M${sx} ${fy} q 2 -9 9 -13`, class: 'nt-flag' }, g);
        }
      }
    }
    if (showTab && n.s !== undefined && n.s !== null) {
      const top = y0 + staffH + 10;
      const ty = top + (STRINGS.length - 1 - n.s) * 14;
      el('rect', { x: x - 9, y: ty - 7, width: 18, height: 14, class: 'nt-tabbg' }, g);
      el('text', { x, y: ty + 5, class: 'nt-fret' }, g, String(n.f));
    }
    if (showNames) el('text', { x, y: y0 + staffH + tabH + 14, class: 'nt-name' }, g, noteName(n.midi));
    return g;
  });

  const head = el('line', { class: 'sc-head', x1: -10, x2: -10, y1: 0, y2: 0 }, svg);
  let cur = -1;

  function scrollToBar(bar) {
    const y = lineY(bar) / height * svg.getBoundingClientRect().height;
    const box = container;
    if (box.scrollHeight > box.clientHeight + 4) {
      const target = Math.max(0, y - 10);
      if (Math.abs(box.scrollTop - target) > 30) box.scrollTo({ top: target, behavior: 'smooth' });
    }
  }

  return {
    setState(i, st) { const g = groups[i]; if (!g) return; g.classList.remove('hit', 'ok', 'wrong'); if (st) g.classList.add(st); },
    clearStates() { groups.forEach(g => g.classList.remove('hit', 'ok', 'wrong', 'current')); cur = -1; },
    setCurrent(i) {
      if (i === cur) return;
      if (groups[cur]) groups[cur].classList.remove('current');
      cur = i;
      if (groups[i]) { groups[i].classList.add('current'); scrollToBar(Math.floor(notes[i].b / bpb + 1e-9)); }
    },
    setPlayhead(beat) {
      if (beat === null || beat < 0 || beat >= bars * bpb) { head.setAttribute('x1', -10); head.setAttribute('x2', -10); return; }
      const bar = Math.floor(beat / bpb);
      const x = xAt(beat), y0 = lineY(bar) + chordH;
      head.setAttribute('x1', x); head.setAttribute('x2', x);
      head.setAttribute('y1', y0 + 4); head.setAttribute('y2', y0 + staffH + tabH);
    },
    setLoop(from, to) {
      if (from === null) { loopRect.setAttribute('width', 0); return; }
      // Nur sinnvoll, wenn der Bereich in einer Zeile liegt; sonst ersten bis letzten Takt der Zeilen markieren.
      const y0 = lineY(from), y1 = lineY(to) + lineH;
      const x0 = lines === 1 || lineY(from) === lineY(to) ? barX(from) : LEFT;
      const xe = lineY(from) === lineY(to) ? barX(to) + barW : width - RIGHT;
      loopRect.setAttribute('x', x0); loopRect.setAttribute('y', y0 + 2);
      loopRect.setAttribute('width', xe - x0); loopRect.setAttribute('height', y1 - y0 - 6);
    },
    bars,
  };
}
