// Notenzeile (Bassschlüssel) + Tabulatur. Bass klingt eine Oktave tiefer als
// notiert, darum wird hier midi + 12 gezeichnet (das ist die übliche Schreibweise).
import { STRINGS, diatonic, noteName } from './notes.js';

const NS = 'http://www.w3.org/2000/svg';
function el(name, attrs = {}, parent, text) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

const STEP_X = 56;
const LEFT = 78;

/**
 * @param {HTMLElement} container
 * @param {Array<{s:number,f:number,midi:number}>} items
 * @param {object} o current, states (Array), showStaff, showTab, showNames
 */
export function renderNotation(container, items, o = {}) {
  const showStaff = o.showStaff !== false;
  const showTab = o.showTab !== false;
  const showNames = o.showNames !== false;
  container.innerHTML = '';
  if (!items.length || (!showStaff && !showTab)) return;

  const staffH = showStaff ? 115 : 0;
  const tabH = showTab ? 80 : 0;
  const namesH = showNames ? 22 : 0;
  const width = Math.max(420, LEFT + items.length * STEP_X + 20);
  const height = staffH + tabH + namesH + 6;
  const svg = el('svg', { viewBox: `0 0 ${width} ${height}`, width, height, class: 'notation', preserveAspectRatio: 'xMinYMin meet' });
  container.appendChild(svg);

  const xOf = i => LEFT + i * STEP_X + STEP_X / 2;
  const stateOf = i => {
    const st = o.states?.[i];
    if (st) return st;
    return i === o.current ? 'current' : '';
  };

  if (o.current !== undefined && o.current >= 0 && o.current < items.length) {
    el('rect', { x: xOf(o.current) - STEP_X / 2 + 4, y: 2, width: STEP_X - 8, height: height - 4, rx: 8, class: 'nt-cursor' }, svg);
  }

  if (showStaff) {
    const bottomLine = 90;
    const y = d => bottomLine - (d - 18) * 5;
    for (let d = 18; d <= 26; d += 2) el('line', { x1: 8, y1: y(d), x2: width - 8, y2: y(d), class: 'nt-line' }, svg);
    el('text', { x: 12, y: y(24) + 22, class: 'nt-clef' }, svg, '𝄢');
    items.forEach((it, i) => {
      const { step, sharp } = diatonic(it.midi + 12);
      const x = xOf(i);
      const cls = 'nt-note ' + stateOf(i);
      const g = el('g', { class: cls }, svg);
      for (let d = 16; d >= step; d -= 2) el('line', { x1: x - 11, y1: y(d), x2: x + 11, y2: y(d), class: 'nt-ledger' }, g);
      for (let d = 28; d <= step; d += 2) el('line', { x1: x - 11, y1: y(d), x2: x + 11, y2: y(d), class: 'nt-ledger' }, g);
      el('ellipse', { cx: x, cy: y(step), rx: 6.8, ry: 5, transform: `rotate(-20 ${x} ${y(step)})`, class: 'nt-head' }, g);
      if (step < 22) el('line', { x1: x + 6.2, y1: y(step) - 1, x2: x + 6.2, y2: y(step) - 34, class: 'nt-stem' }, g);
      else el('line', { x1: x - 6.2, y1: y(step) + 1, x2: x - 6.2, y2: y(step) + 34, class: 'nt-stem' }, g);
      if (sharp) el('text', { x: x - 20, y: y(step) + 5, class: 'nt-acc' }, g, '♯');
    });
  }

  if (showTab) {
    const top = staffH + 12;
    const sp = 15;
    const ty = s => top + (STRINGS.length - 1 - s) * sp; // G oben
    STRINGS.forEach((st, s) => {
      el('line', { x1: 8, y1: ty(s), x2: width - 8, y2: ty(s), class: 'nt-line' }, svg);
      el('text', { x: 30, y: ty(s) + 4, class: 'nt-tabstring' }, svg, st.name);
    });
    el('text', { x: 12, y: top + 12, class: 'nt-tablabel' }, svg, 'T');
    el('text', { x: 12, y: top + 26, class: 'nt-tablabel' }, svg, 'A');
    el('text', { x: 12, y: top + 40, class: 'nt-tablabel' }, svg, 'B');
    items.forEach((it, i) => {
      const x = xOf(i);
      const g = el('g', { class: 'nt-tab ' + stateOf(i) }, svg);
      el('rect', { x: x - 10, y: ty(it.s) - 8, width: 20, height: 16, class: 'nt-tabbg' }, g);
      el('text', { x, y: ty(it.s) + 5, class: 'nt-fret' }, g, String(it.f));
    });
  }

  if (showNames) {
    const yy = staffH + tabH + 16;
    items.forEach((it, i) => {
      el('text', { x: xOf(i), y: yy, class: 'nt-name ' + stateOf(i) }, svg, noteName(it.midi));
    });
  }

  // Aktuelle Note in den sichtbaren Bereich scrollen.
  if (o.current > 3) {
    const ratio = xOf(o.current) / width;
    container.scrollLeft = Math.max(0, ratio * container.scrollWidth - container.clientWidth / 2);
  }
}
