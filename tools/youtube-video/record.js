// Nimmt die B-Roll-Szenen fürs YouTube-Video in 1920x1080 auf (eine WebM-Datei pro Szene, ohne Einblendungen).
// Vorher die App lokal starten: python3 -m http.server 8123 (im Repo-Ordner).
// Aufruf: node tools/youtube-video/record.js [szene ...]  → tools/youtube-video/out/broll/<szene>.webm + offsets.json
// Die Länge jeder Szene kommt aus timeline.js (Dauer des Voice-overs).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { build } = require('./timeline');
const HERE = __dirname;
const DEMO = path.join(HERE, '../demo-video');
const OUT = path.join(HERE, 'out', 'broll');
const URL = 'http://localhost:8123/';
const Z = 1.4; // Zoom: App wirkt wie 1370 px breit, wird aber scharf in 1080p gerendert

const CURSOR = `(() => {
  const Z = ${Z};
  addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style');
    st.textContent = 'html{zoom:' + Z + '} .test-badge{display:none!important}' +
      '#__cur{position:fixed;z-index:100001;left:0;top:0;pointer-events:none}#__cur svg{filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))}' +
      '.__rp{position:fixed;z-index:100000;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;border:3px solid #ffd23f;pointer-events:none;animation:__rp .5s ease-out forwards}' +
      '@keyframes __rp{from{transform:scale(.3);opacity:1}to{transform:scale(1.3);opacity:0}}';
    document.head.appendChild(st);
    const cur = document.createElement('div'); cur.id = '__cur';
    cur.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24"><path d="M3 2l7.5 19 2.6-7.9L21 10.5z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    document.body.appendChild(cur);
    window.__place = (x, y) => { cur.style.transform = 'translate(' + (x / Z - 3) + 'px,' + (y / Z - 2) + 'px)'; };
    window.__ripple = (x, y) => { const r = document.createElement('div'); r.className = '__rp'; r.style.left = x / Z + 'px'; r.style.top = y / Z + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 600); };
    window.__place(window.__start?.x ?? 1700, window.__start?.y ?? 900);
  });
})();`;

function helpers(p) {
  const W = ms => p.waitForTimeout(ms);
  let cx = 1700, cy = 900;
  async function moveTo(x, y, steps = 16) {
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const nx = cx + (x - cx) * e, ny = cy + (y - cy) * e;
      await p.mouse.move(nx, ny); await p.evaluate(([a, b]) => window.__place && window.__place(a, b), [nx, ny]);
    }
    cx = x; cy = y;
  }
  async function click(loc, o = {}) {
    const l = typeof loc === 'string' ? p.locator(loc).first() : loc.first();
    await l.scrollIntoViewIfNeeded();
    const bb = await l.boundingBox();
    const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2;
    await moveTo(x, y, o.steps || 14);
    await W(o.pause ?? 150);
    await p.evaluate(([a, b]) => window.__ripple(a, b), [x, y]);
    await p.mouse.down(); await p.mouse.up();
    await W(o.after ?? 350);
  }
  const scroll = async (dy, steps = 12) => { for (let i = 0; i < steps; i++) { await p.mouse.wheel(0, dy / steps); await W(35); } };
  const fret = (s, f) => `.fb-cell[data-s="${s}"][data-f="${f}"]`;
  const nav = name => click(p.locator('nav a', { hasText: name }));
  return { W, moveTo, click, scroll, fret, nav, tap: async () => { await p.evaluate(([a, b]) => window.__ripple(a, b), [cx, cy]); await p.mouse.down(); await p.mouse.up(); } };
}

const scenes = {
  teaser: { route: 'lektion/f1', async run(p, h) {
    for (let i = 0; i < 4 && !(await p.locator('.fb-cell.target').count()); i++) await h.click(p.getByRole('button', { name: /Weiter/ }), { after: 600 });
    await h.scroll(300); await h.W(300);
    for (let i = 0; i < 8; i++) { const t = p.locator('.fb-cell.target').first(); if (!(await t.count())) break; await h.click(t, { after: 600, steps: 10 }); }
  } },
  github: { file: 'github', async run(p, h) { await p.evaluate(() => window.__go()); } },
  stimmen: { route: 'stimmen', async run(p, h) {
    await h.W(600);
    await h.click('#audio-btn', { after: 4200 });
    await h.click('.ts-chip[data-i="1"]', { after: 3000 });
    await h.click('.ts-chip[data-i="2"]', { after: 3000 });
  } },
  griffbrett: { route: 'griffbrett', async run(p, h) {
    await h.W(500);
    for (const [s, f] of [[1, 3], [2, 5], [0, 5], [3, 2], [1, 7], [0, 8]]) await h.click(h.fret(s, f), { after: 1000 });
  } },
  noten: { route: 'lektion/g8', async run(p, h) {
    await h.click(p.getByRole('button', { name: /Weiter/ }), { after: 600 });
    await h.scroll(380); await h.W(400);
    const cells = await p.locator('.fb-cell.target').count();
    for (let i = 0; i < 8; i++) {
      const t = p.locator('.fb-cell.target').first();
      if (!(await t.count())) break;
      await h.click(t, { after: 900, steps: 10 });
    }
    void cells;
  } },
  lektionen: { route: 'lektionen', async run(p, h) {
    await h.W(800); await h.moveTo(900, 500); await h.W(800);
    await h.scroll(700, 30); await h.W(900); await h.scroll(700, 30); await h.W(900); await h.scroll(-1400, 30);
  } },
  lektion: { route: 'lektion/g7', async run(p, h) {
    await h.click(p.getByRole('button', { name: /Weiter/ }), { after: 600 });
    await h.scroll(300); await h.W(300);
    for (const [s, f] of [[1, 3], [1, 5], [2, 2], [2, 4], [2, 3], [2, 5], [3, 2], [3, 4]]) await h.click(h.fret(s, f), { after: 700, steps: 10 });
  } },
  heute: { route: 'heute', async run(p, h) {
    await h.moveTo(800, 500); await h.W(2500); await h.scroll(500, 30); await h.W(2500); await h.scroll(500, 30); await h.W(2000); await h.scroll(-1000, 30);
  } },
  rhythmus: { route: 'wiederholen', async run(p, h) {
    await h.W(700); await h.scroll(200);
    const e = p.locator(h.fret(0, 0)).first(); await e.scrollIntoViewIfNeeded();
    const bb = await e.boundingBox();
    await h.click(p.getByRole('button', { name: /Start/ }), { after: 100 });
    await h.moveTo(bb.x + bb.width / 2, bb.y + bb.height / 2, 12);
    await p.waitForSelector('.bl.count.on[data-i="0"]', { timeout: 8000 });
    const t0 = Date.now();
    const offs = [30, -40, 10, 60, 0, -20, 90, 15].map(o => o - 190);
    for (let k = 0; k < 8; k++) { const wait = t0 + (4 + k) * 1000 + offs[k] - Date.now(); if (wait > 0) await h.W(wait); await h.tap(); }
  } },
  hoeren: { route: 'hoeren', async run(p, h) {
    await h.W(800);
    await h.click(p.getByRole('button', { name: /Runde starten/ }), { after: 1800 });
    await h.click(h.fret(1, 2), { after: 1600 });
    await h.click(h.fret(1, 3), { after: 1600 });
    await h.click(h.fret(2, 0), { after: 1600 });
  } },
  songs: { route: 'songs', async run(p, h) {
    await h.W(800);
    await h.click(p.locator('a', { hasText: 'Oktaven-Party' }), { after: 900 });
    await h.click(p.getByText('App spielt den Bass mit'), { after: 300 });
    await h.click(p.getByRole('button', { name: /Anhören/ }), { after: 500 });
    await h.scroll(420); await h.W(9000);
  }, after: async (p, h) => { await h.click('button.stop', { after: 100 }).catch(() => {}); } },
  lesen: { route: 'lesen', async run(p, h) {
    await h.W(700);
    await h.click(p.getByRole('button', { name: /Runde starten/ }), { after: 1400 });
    await h.click(h.fret(0, 0), { after: 1200 }); await h.click(h.fret(0, 3), { after: 1200 }); await h.click(h.fret(1, 0), { after: 1200 });
  } },
  transparenz: { route: 'heute', async run(p, h) {
    await h.W(800);
    await h.click(p.locator('.foot a'), { after: 1500 });
  } },
};

function githubPage() {
  const prs = JSON.parse(fs.readFileSync(path.join(HERE, 'prs.json'), 'utf8'));
  const rows = prs.map(r => `<div class="pr"><span class="m">✔ übernommen</span><span class="n">#${r.n}</span><span class="t">${r.t}</span>
    <span class="d">${new Date(r.m).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' })} Uhr</span></div>`).join('');
  return `<!doctype html><meta charset="utf-8"><style>*{margin:0;box-sizing:border-box}
  body{width:1920px;height:1080px;overflow:hidden;background:#0d1117;color:#e6edf3;font-family:Inter,sans-serif;padding:80px 160px}
  .h{font-size:30px;color:#8b949e;margin-bottom:10px}.h b{color:#e6edf3}
  h1{font-size:56px;margin-bottom:40px}
  .pr{display:flex;align-items:center;gap:28px;padding:22px 30px;border:1px solid #30363d;border-top:none;font-size:30px;opacity:0;transform:translateY(16px);transition:all .45s}
  .pr:first-child{border-top:1px solid #30363d;border-radius:12px 12px 0 0}.pr:last-child{border-radius:0 0 12px 12px}
  .pr.on{opacity:1;transform:none}
  .m{background:#8957e5;color:#fff;font-size:22px;font-weight:600;padding:6px 16px;border-radius:999px;white-space:nowrap}
  .n{color:#8b949e;width:60px}.t{flex:1}.d{color:#8b949e;font-size:24px;white-space:nowrap}
  </style><body><div class="h">github.com / mweissenfeldt / <b>bass-lehrer</b> · Pull Requests</div>
  <h1>Jede Erweiterung: vorgeschlagen von der KI, geprüft von mir</h1><div id="l">${rows}</div>
  <script>window.__go=()=>{[...document.querySelectorAll('.pr')].forEach((e,i)=>setTimeout(()=>e.classList.add('on'),400+i*1500));}</script></body>`;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const durs = {}; build().segs.forEach(s => { if (s.scene) durs[s.scene] = s.dur; });
  const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(scenes);
  const offFile = path.join(OUT, 'offsets.json');
  const offsets = fs.existsSync(offFile) ? JSON.parse(fs.readFileSync(offFile, 'utf8')) : {};
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
    '--use-file-for-fake-audio-capture=' + path.join(DEMO, 'a.wav'), '--autoplay-policy=no-user-gesture-required'] });
  for (const name of want) {
    const sc = scenes[name]; const dur = durs[name] || 8;
    const tmp = path.join(OUT, 'tmp-' + name); fs.rmSync(tmp, { recursive: true, force: true });
    const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, permissions: ['microphone'], recordVideo: { dir: tmp, size: { width: 1920, height: 1080 } } });
    await ctx.addInitScript({ path: path.join(DEMO, 'seed.js') });
    await ctx.addInitScript(CURSOR);
    const p = await ctx.newPage(); p.setDefaultTimeout(8000);
    p.on('pageerror', e => console.log('  ERR', e.message));
    const tPage = Date.now();
    if (sc.file) await p.setContent(githubPage());
    else { await p.goto(URL + '#' + sc.route); await p.waitForLoadState('networkidle'); }
    await p.waitForTimeout(700);
    const h = helpers(p);
    const tStart = Date.now();
    try { await sc.run(p, h); } catch (e) { console.log('  Szene', name, 'Fehler:', e.message.split('\n')[0]); }
    const rest = tStart + dur * 1000 + 600 - Date.now(); if (rest > 0) await p.waitForTimeout(rest);
    if (sc.after) await sc.after(p, h);
    const used = (Date.now() - tStart) / 1000;
    const vid = await p.video().path();
    await ctx.close();
    fs.renameSync(vid, path.join(OUT, name + '.webm')); fs.rmSync(tmp, { recursive: true, force: true });
    offsets[name] = (tStart - tPage) / 1000;
    console.log(name.padEnd(12), 'Ziel', dur, 's, Aktion', used.toFixed(1), 's');
  }
  fs.writeFileSync(offFile, JSON.stringify(offsets, null, 1));
  await b.close();
})();
