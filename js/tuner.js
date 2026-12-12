// Stimmgerät-Anzeige.
import { STRINGS, nearestString, freqToMidiFloat, noteName, midiToFreq } from './notes.js';

export class TunerView {
  /**
   * @param {HTMLElement} root
   * @param {object} o onRef(stringIndex), track (bool: Saiten abhaken), onAllTuned()
   */
  constructor(root, o = {}) {
    this.o = o;
    this.tuned = [0, 0, 0, 0]; // Sekunden „in Stimmung“
    this.done = [false, false, false, false];
    this.lastT = 0;
    root.innerHTML = `
      <div class="tuner">
        <div class="tuner-note"><span class="tn-name">–</span><span class="tn-oct"></span></div>
        <div class="tuner-meter">
          <div class="tm-scale"><span>-50</span><span>-25</span><span>0</span><span>+25</span><span>+50</span></div>
          <div class="tm-track"><div class="tm-zone"></div><div class="tm-needle"></div></div>
          <div class="tm-hint">Spiel eine leere Saite</div>
        </div>
        <div class="tuner-freq">– Hz</div>
        <div class="tuner-strings">
          ${STRINGS.map((st, i) => `
            <button class="ts-chip" data-i="${i}" title="Referenzton ${st.name} abspielen">
              <span class="ts-name">${st.name}</span>
              <span class="ts-hz">${midiToFreq(st.midi).toFixed(1)} Hz</span>
              <span class="ts-check">✓</span>
            </button>`).join('')}
        </div>
        <p class="muted small">Tippe auf eine Saite, um ihren Referenzton zu hören.</p>
      </div>`;
    this.root = root;
    this.$name = root.querySelector('.tn-name');
    this.$oct = root.querySelector('.tn-oct');
    this.$needle = root.querySelector('.tm-needle');
    this.$hint = root.querySelector('.tm-hint');
    this.$freq = root.querySelector('.tuner-freq');
    this.$chips = [...root.querySelectorAll('.ts-chip')];
    this.$chips.forEach(c => c.addEventListener('click', () => o.onRef && o.onRef(+c.dataset.i)));
  }

  update(fr) {
    const now = performance.now() / 1000;
    const dt = this.lastT ? Math.min(0.1, now - this.lastT) : 0;
    this.lastT = now;
    if (!fr.freq) {
      this.root.classList.remove('in-tune');
      this.$needle.style.opacity = 0.25;
      return;
    }
    this.$needle.style.opacity = 1;
    const si = nearestString(fr.freq);
    const target = STRINGS[si].midi;
    const mf = freqToMidiFloat(fr.freq);
    const offString = mf - target; // Halbtöne von der nächsten leeren Saite
    // Anzeige: nächster Halbton (wie ein chromatisches Stimmgerät)
    this.$name.textContent = noteName(fr.midi);
    this.$oct.textContent = Math.floor(fr.midi / 12) - 1;
    this.$freq.textContent = fr.freq.toFixed(1) + ' Hz';
    const c = Math.max(-50, Math.min(50, fr.cents));
    this.$needle.style.left = `${50 + c}%`;
    const inTune = Math.abs(fr.cents) < 5;
    this.root.classList.toggle('in-tune', inTune);
    this.$chips.forEach((ch, i) => ch.classList.toggle('active', i === si && Math.abs(offString) < 1.5));

    if (Math.abs(offString) < 0.5) {
      this.$hint.textContent = inTune ? `${STRINGS[si].name}-Saite ist gestimmt` :
        fr.cents < 0 ? `${STRINGS[si].name}-Saite etwas zu tief: Mechanik fester drehen` : `${STRINGS[si].name}-Saite etwas zu hoch: Mechanik lockern`;
      if (Math.abs(offString * 100) < 7) {
        this.tuned[si] += dt;
        if (this.tuned[si] > 0.6 && !this.done[si]) {
          this.done[si] = true;
          this.$chips[si].classList.add('done');
          if (this.o.track && this.done.every(Boolean)) this.o.onAllTuned && this.o.onAllTuned();
        }
      }
    } else if (Math.abs(offString) < 3) {
      this.$hint.textContent = offString < 0
        ? `Viel zu tief für die ${STRINGS[si].name}-Saite: höher stimmen`
        : `Viel zu hoch für die ${STRINGS[si].name}-Saite: tiefer stimmen`;
    } else {
      this.$hint.textContent = 'Spiel eine leere Saite';
    }
  }
}
