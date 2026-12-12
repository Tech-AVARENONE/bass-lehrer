// Griffbrett als SVG. Blickrichtung wie beim Spielen von oben:
// G-Saite oben, E-Saite unten (wie in Tabs).
import { STRINGS, MAX_FRET, midiAt, noteName } from './notes.js';

const NS = 'http://www.w3.org/2000/svg';
const W = 1000, H = 230;
const NUT = 100, END = 985;
const TOP = 35, BOTTOM = 175;
const L = (END - NUT) / (1 - Math.pow(2, -MAX_FRET / 12));

function fretX(f) { return NUT + L * (1 - Math.pow(2, -f / 12)); }
function noteX(f) { return f === 0 ? NUT - 32 : (fretX(f - 1) + fretX(f)) / 2; }
function stringY(s) { return BOTTOM - s * (BOTTOM - TOP) / (STRINGS.length - 1); }

function el(name, attrs = {}, parent) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
}

export class Fretboard {
  /**
   * @param {HTMLElement} container
   * @param {object} opt onClick(s,f), labelMode: 'all'|'targets'|'none'
   */
  constructor(container, opt = {}) {
    this.onClick = opt.onClick || null;
    this.labelMode = opt.labelMode || 'targets';
    this.svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'fretboard', role: 'img', 'aria-label': 'Bass-Griffbrett' });
    container.innerHTML = '';
    container.appendChild(this.svg);
    this.cells = new Map();
    this.state = new Map(); // key -> Set of classes
    this.draw();
  }

  draw() {
    const g = el('g', {}, this.svg);
    el('rect', { x: NUT, y: TOP - 18, width: END - NUT, height: BOTTOM - TOP + 36, rx: 4, class: 'fb-wood' }, g);
    // Bundmarkierungen
    [3, 5, 7, 9].forEach(f => el('circle', { cx: noteX(f), cy: (TOP + BOTTOM) / 2, r: 8, class: 'fb-inlay' }, g));
    el('circle', { cx: noteX(12), cy: TOP + (BOTTOM - TOP) * 0.25, r: 8, class: 'fb-inlay' }, g);
    el('circle', { cx: noteX(12), cy: TOP + (BOTTOM - TOP) * 0.75, r: 8, class: 'fb-inlay' }, g);
    // Bünde
    for (let f = 1; f <= MAX_FRET; f++) {
      el('line', { x1: fretX(f), y1: TOP - 18, x2: fretX(f), y2: BOTTOM + 18, class: 'fb-fret' }, g);
      const t = el('text', { x: noteX(f), y: H - 8, class: 'fb-fretnum' }, g);
      t.textContent = f;
    }
    const t0 = el('text', { x: noteX(0), y: H - 8, class: 'fb-fretnum' }, g);
    t0.textContent = 'leer';
    el('rect', { x: NUT - 6, y: TOP - 18, width: 8, height: BOTTOM - TOP + 36, class: 'fb-nut' }, g);
    // Saiten
    STRINGS.forEach((st, s) => {
      const y = stringY(s);
      el('line', { x1: NUT - 50, y1: y, x2: END, y2: y, class: 'fb-string', 'stroke-width': 4.5 - s * 0.9 }, g);
      const lab = el('text', { x: 14, y: y + 6, class: 'fb-stringname' }, g);
      lab.textContent = st.name;
    });
    // Klickbare Notenpunkte
    const notes = el('g', {}, this.svg);
    STRINGS.forEach((st, s) => {
      for (let f = 0; f <= MAX_FRET; f++) {
        const cell = el('g', { class: 'fb-cell', 'data-s': s, 'data-f': f }, notes);
        el('rect', { x: noteX(f) - 24, y: stringY(s) - 22, width: 48, height: 44, class: 'fb-hit' }, cell);
        el('circle', { cx: noteX(f), cy: stringY(s), r: 16, class: 'fb-dot' }, cell);
        const tx = el('text', { x: noteX(f), y: stringY(s) + 5, class: 'fb-label' }, cell);
        tx.textContent = noteName(midiAt(s, f));
        cell.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.onClick && this.onClick(s, f);
        });
        this.cells.set(`${s}:${f}`, cell);
      }
    });
    this.refreshLabels();
  }

  setLabelMode(mode) { this.labelMode = mode; this.refreshLabels(); }

  refreshLabels() {
    this.cells.forEach((cell, key) => {
      const [s, f] = key.split(':').map(Number);
      cell.querySelector('text').textContent = noteName(midiAt(s, f));
      this.applyClasses(key);
    });
  }

  applyClasses(key) {
    const cell = this.cells.get(key);
    const cls = this.state.get(key) || new Set();
    let c = 'fb-cell';
    cls.forEach(x => { c += ' ' + x; });
    const marked = cls.size > 0;
    if (this.labelMode === 'all' || (this.labelMode === 'targets' && marked)) c += ' show-label';
    cell.setAttribute('class', c);
  }

  /** Setzt eine Klasse (target, next, hit, wrong, detected, flash) auf Positionen. */
  mark(positions, cls) {
    positions.forEach(([s, f]) => {
      const key = `${s}:${f}`;
      if (!this.cells.has(key)) return;
      if (!this.state.has(key)) this.state.set(key, new Set());
      this.state.get(key).add(cls);
      this.applyClasses(key);
    });
  }

  clear(cls) {
    this.state.forEach((set, key) => {
      if (cls ? set.delete(cls) : set.size) {
        if (!cls) set.clear();
        this.applyClasses(key);
      }
    });
  }

  flash(s, f) {
    const key = `${s}:${f}`;
    this.mark([[s, f]], 'flash');
    setTimeout(() => {
      this.state.get(key)?.delete('flash');
      this.applyClasses(key);
    }, 350);
  }
}
