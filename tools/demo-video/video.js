// Nimmt das Erklärvideo (docs/bass-lehrer-erklaervideo.mp4) bzw. mit SHOTS=1 die Screenshots auf.
// Vorher die App lokal starten: python3 -m http.server 8123 (im Repo-Ordner).
// Danach: ffmpeg -i video/<datei>.webm -c:v libx264 -vf fps=15 -preset veryslow -tune stillimage -crf 32 -pix_fmt yuv420p -an -movflags +faststart docs/bass-lehrer-erklaervideo.mp4
const { chromium } = require('playwright');
const path = require('path');
const HERE = __dirname;
const OUT = path.join(HERE, 'video');
const SHOTS = !!process.env.SHOTS;
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
    '--use-file-for-fake-audio-capture=' + path.join(HERE, 'a.wav'), '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext(SHOTS ? { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, permissions: ['microphone'] }
    : { viewport: { width: 1280, height: 720 }, permissions: ['microphone'], recordVideo: { dir: OUT, size: { width: 1280, height: 720 } } });
  if (!SHOTS) await ctx.addInitScript(() => { window.__VIDEO = true; });
  else await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.test-badge{display:none!important}'; document.head.appendChild(s); }));
  await ctx.addInitScript({ path: path.join(HERE, 'seed.js') });
  await ctx.addInitScript({ path: path.join(HERE, 'overlay.js') });
  const p = await ctx.newPage();
  p.setDefaultTimeout(6000);
  p.on('pageerror', e => console.log('ERR', e.message));
  const t0 = Date.now(); const mark = n => console.log(((Date.now() - t0) / 1000).toFixed(1), n);
  const W = ms => p.waitForTimeout(ms);
  const snap = async n => { if (SHOTS) { await p.mouse.move(1270, 790); await W(300); await p.screenshot({ path: path.join(HERE, '../../docs/screenshots', n + '.png') }); } };
  const cap = (t, s) => SHOTS ? null : p.evaluate(([t, s]) => window.__caption(t, s), [t, s || '']);
  const card = h => SHOTS ? null : p.evaluate(h => window.__card(h), h);
  let cx = 640, cy = 400;
  async function moveTo(x, y, steps = 18) { await p.mouse.move(x, y, { steps }); cx = x; cy = y; }
  async function click(loc, opts = {}) {
    const l = typeof loc === 'string' ? p.locator(loc).first() : loc.first();
    await l.scrollIntoViewIfNeeded();
    const bb = await l.boundingBox();
    const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2;
    await moveTo(x, y, opts.steps || 16);
    await W(opts.pause ?? 180);
    await p.mouse.down(); await p.mouse.up();
    await W(opts.after ?? 350);
  }
  const fret = (s, f) => `.fb-cell[data-s="${s}"][data-f="${f}"]`;
  const nav = name => click(p.locator('nav a', { hasText: name }));
  const scroll = async (dy, steps = 10) => { for (let i = 0; i < steps; i++) { await p.mouse.wheel(0, dy / steps); await W(40); } };

  await p.goto('http://localhost:8123/#heute');
  await p.waitForLoadState('networkidle');
  await card(`<img src="icons/icon.svg"><div class="tag">Web-App · Mac & iPad · kostenlos</div><h1>Bass-Lehrer</h1>
    <p>E-Bass lernen ohne Noten-Vorkenntnisse: Die App hört über den Audio-Eingang zu, zeigt auf dem Griffbrett, was zu spielen ist, und gibt sofort Feedback zu Ton und Timing.</p>`);
  mark('intro'); await W(5500);
  await card(''); await W(600);

  // Heute
  mark('heute');
  await cap('Heute: der Tagesplan für 30–45 Minuten', 'Wochenziel statt Streak-Druck · Sterne · Fortschritt');
  await moveTo(300, 300); await W(2200); await snap('01-heute');
  await scroll(380); await W(2200); await scroll(-380); await W(400);

  // Stimmgerät
  mark('stimmen');
  await cap('Stimmgerät für den 4-Saiter', 'Bass über Verstärker und Klinke-auf-USB-C-Adapter an Mac oder iPad');
  await nav('Stimmen'); await W(500);
  await click('#audio-btn', { after: 3500 }); await snap('04-stimmgeraet');
  await click('.ts-chip[data-i="1"]', { after: 1200 });
  await click('#audio-btn', { after: 600 });

  // Griffbrett
  mark('griffbrett');
  await cap('Griffbrett: antippen und anhören', 'Derselbe Ton liegt an mehreren Stellen – die App zeigt alle');
  await nav('Griffbrett'); await W(500);
  for (const [s, f] of [[1, 3], [2, 5], [0, 5], [3, 2]]) await click(fret(s, f), { after: 900 });
  await snap('05-griffbrett');

  // Lektion: Spielen mit Feedback
  mark('lektion');
  await cap('13 Lektionen: von den Grundlagen bis Funk, Soul, Jazz und Acid Jazz');
  await nav('Lektionen'); await W(1600); await snap('02-lektionen');
  await click('a[href="#lektion/g7"]', { after: 900 });
  await click(p.getByRole('button', { name: /Weiter/ }), { after: 800 });
  await cap('Live-Feedback: Griffbrett, Notenzeile und Tab parallel', 'Gespielt wird hier im Testmodus per Klick – mit Bass erkennt die App die Töne');
  await scroll(250);
  const notes = [[1, 3], [1, 5], [2, 2], [2, 4], [2, 3], [2, 5], [3, 2]];
  for (const [s, f] of notes) await click(fret(s, f), { after: 750, steps: 10 });
  await W(800); await snap('03-lektion-live-feedback');

  // Wiederholen: Rhythmus
  mark('rhythmus');
  await cap('Wiederholen in wachsenden Abständen – mit Rhythmus-Bewertung', 'Pünktlich, knapp oder daneben, in Millisekunden zum Metronom');
  await nav('Wiederholen'); await W(900);
  await scroll(150);
  const e = p.locator(fret(0, 0)).first(); await e.scrollIntoViewIfNeeded();
  const bb = await e.boundingBox(); const ex = bb.x + bb.width / 2, ey = bb.y + bb.height / 2;
  await click(p.getByRole('button', { name: /Start/ }), { after: 100 });
  await moveTo(ex, ey, 14);
  // Takt erkennen: erste Einzähl-Lampe
  await p.waitForSelector('.bl.count.on[data-i="0"]');
  const tStart = Date.now();
  const offs = [30, -40, 10, 60, 0, -20, 90, 15].map(o => o - 190);
  for (let k = 0; k < 8; k++) {
    const target = tStart + (4 + k) * 1000 + offs[k];
    const wait = target - Date.now(); if (wait > 0) await W(wait);
    await p.mouse.down(); await p.mouse.up();
  }
  await snap('06-rhythmus'); await W(1500);

  // Hören
  mark('hoeren');
  await cap('Gehörbildung: hören, nachspielen, Intervalle und Grundtöne', 'Vier Übungen mit je vier Stufen');
  await nav('Hören'); await W(1200);
  await click(p.getByRole('button', { name: /Runde starten/ }), { after: 1800 });
  await click(fret(1, 2), { after: 1500 });
  await click(fret(1, 3), { after: 1500 }); await snap('07-gehoerbildung');

  // Songs
  mark('songs');
  await cap('Songs: ganze Stücke mit Schlagzeug, Tempo und Schleife', 'Eigene Guitar-Pro- und MusicXML-Dateien lassen sich lokal laden');
  await nav('Songs'); await W(1500);
  await click(p.locator('a', { hasText: 'Oktaven-Party' }), { after: 1000 });
  await click(p.getByText('App spielt den Bass mit'), { after: 400 });
  await click(p.getByRole('button', { name: /Anhören/ }), { after: 600 });
  await scroll(420); await W(3000); await snap('08-song'); await W(2500);
  await click('button.stop', { after: 400 }).catch(() => {});

  // Lesen
  mark('lesen');
  await cap('Noten lesen: Lesetrainer in fünf Stufen', 'Erst in Ruhe, dann im Takt');
  await nav('Lesen'); await W(900);
  await click(p.getByRole('button', { name: /Runde starten/ }), { after: 1500 });
  await click(fret(0, 0), { after: 1200 }); await click(fret(0, 3), { after: 1200 }); await snap('09-noten-lesen');

  // Einstellungen + KI-Hinweis
  mark('einstellungen');
  await cap('Einstellungen: Eingang, Latenz messen, Fortschritt sichern', 'Alles bleibt lokal im Browser – kein Konto, keine Kosten');
  await click('nav a[href="#einstellungen"]', { after: 1500 });
  await scroll(900, 14); await W(1200);
  await cap('Transparenz: KI-generierte App', 'Hinweis in der App und im README');
  await click(p.locator('.foot a'), { after: 3500 }); await snap('10-ki-hinweis');
  await cap('');

  mark('outro');
  await card(`<div class="tag">Hinweis zur Entstehung</div><h1 style="font-size:40px">Entwickelt mit dem KI-Modell Claude (Anthropic)</h1>
    <p>Code, Lektionen und Texte sind KI-generiert.<br>Idee, Anforderungen und Review: Marco.</p>
    <p style="font-size:18px;color:#8a93a6;margin-top:1.2em">Dieses Video wurde automatisiert aufgenommen (Playwright), ebenfalls mit Claude.</p>`);
  await W(6000);
  mark('end');
  await ctx.close(); await b.close();
})();
