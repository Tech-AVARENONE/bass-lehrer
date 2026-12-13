// Rendert Titel-, Kapitel-, Text- und Platzhalterkarten (1920x1080 PNG) sowie einen Thumbnail-Entwurf (1280x720).
// Aufruf: node tools/youtube-video/cards.js  → tools/youtube-video/out/cards/*.png
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { build } = require('./timeline');
const OUT = path.join(__dirname, 'out', 'cards');
const ICON = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(__dirname, '../../icons/icon.svg')).toString('base64');

const CSS = `*{box-sizing:border-box;margin:0}
body{width:1920px;height:1080px;overflow:hidden;font-family:Inter,-apple-system,sans-serif;color:#fff;
  background:radial-gradient(circle at 28% 18%,#22304f,#0d0f14 68%);display:flex;flex-direction:column;justify-content:center;padding:0 180px}
.tag{font-size:28px;letter-spacing:.12em;text-transform:uppercase;color:#8fb8ff;font-weight:600}
h1{font-size:104px;line-height:1.05;font-weight:800;margin:.25em 0 .2em;letter-spacing:-.02em}
h2{font-size:76px;line-height:1.1;font-weight:800;margin:.2em 0;letter-spacing:-.01em}
p{font-size:40px;line-height:1.45;color:#c7cede;max-width:1400px}
.num{font-size:200px;font-weight:900;color:#4f9dff;line-height:1;opacity:.9}
.row{display:flex;gap:60px;align-items:center}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:60px;margin-top:50px}
.box{background:rgba(255,255,255,.05);border:2px solid rgba(143,184,255,.35);border-radius:28px;padding:48px 54px}
.box h3{font-size:44px;margin-bottom:24px}
.box li{font-size:36px;line-height:1.6;color:#d6dbe7;list-style:none}
.box li:before{content:'✓ ';color:#3ecf8e;font-weight:700}
.chat{background:#1a2133;border-radius:32px 32px 32px 8px;padding:50px 60px;font-size:36px;line-height:1.5;color:#e6eaf3;max-width:1450px;border:2px solid #2c3956}
.chat b{color:#8fb8ff}
.slate{border:4px dashed #ffd23f;border-radius:36px;padding:70px 80px;background:rgba(255,210,63,.06)}
.slate .tag{color:#ffd23f}
.icon{width:150px;height:150px}
.big{font-size:130px}`;

function html(body, extra = '') { return `<!doctype html><meta charset="utf-8"><style>${CSS}${extra}</style><body>${body}</body>`; }

const cards = {
  titel: html(`<div class="row"><img class="icon" src="${ICON}"><div class="tag">Ein Anfänger, eine KI, ein Bass</div></div>
    <h1>Ich kann keine Noten.<br>Also hat mir eine KI<br>einen Bass-Lehrer gebaut.</h1>`),
  problem1: html(`<div class="num">1</div><h2>Das Video hört nicht zu.</h2><p>Es spielt vor, ich spiele nach. Ob es stimmt, sagt mir keiner.</p>`),
  problem2: html(`<div class="num">2</div><h2>Noten? Fehlanzeige.</h2><p>Viele Tutorials setzen Noten oder Tabs voraus. Ich wusste nicht mal, wo welcher Ton liegt.</p>`),
  problem3: html(`<div class="num">3</div><h2>Kein Gefühl für Ton und Timing.</h2><p>Ist das ein A oder ein B? Bin ich im Takt? Als Anfänger hört man das noch nicht.</p>`),
  rollen: html(`<div class="tag">Wer hat was gemacht?</div>
    <div class="cols">
      <div class="box"><h3>🤖 KI (Claude, Anthropic)</h3><ul><li>Code</li><li>Lektionen und Übungen</li><li>Texte in der App</li><li>Tests</li></ul></div>
      <div class="box"><h3>🙋 Ich</h3><ul><li>Idee und Problem</li><li>Anforderungen</li><li>Entscheidungen</li><li>Ausprobieren und Review</li></ul></div>
    </div>`),
  anfrage: html(`<div class="tag" style="margin-bottom:40px">Meine erste Nachricht an die KI (gekürzt, Tippfehler korrigiert)</div>
    <div class="chat">„Ich möchte E-Bass spielen lernen. Über YouTube-Videos ist das recht schwierig, ich kann keine Noten und mir fehlt das Gefühl, wie die Töne sich anhören. Ich bin kompletter Anfänger und möchte vorerst kein Geld für Plattformen oder Lehrer ausgeben. Das Tool soll mein Lehrer sein, <b>mich an die Hand nehmen</b> und mir <b>visuell und akustisch</b> das Spielen beibringen.“</div>
    <p style="margin-top:40px;font-size:34px">4-Saiter · E-A-D-G · Verstärker → Klinke auf USB-C → Mac oder iPad · Griffbrett zuerst, Noten parallel</p>`),
  ende: html(`<div class="row"><img class="icon" src="${ICON}"><div><div class="tag">Kostenlos im Browser · Mac & iPad</div>
    <h2 style="font-size:84px">Bass-Lehrer</h2><p style="font-size:42px;color:#8fb8ff">mweissenfeldt.github.io/bass-lehrer</p></div></div>
    <p style="margin-top:70px;font-size:32px;color:#9aa3b5">Die App wurde mit dem KI-Modell Claude (Anthropic) entwickelt: Code, Lektionen und Texte sind KI-generiert.<br>
    Idee, Anforderungen und Review: Marco. Stimme und Bild in diesem Video sind echt, nicht KI-generiert.</p>`),
  thumbnail: `<!doctype html><meta charset="utf-8"><style>*{margin:0;box-sizing:border-box}
    body{width:1280px;height:720px;overflow:hidden;font-family:Inter,sans-serif;background:radial-gradient(circle at 75% 40%,#22304f,#0b0d12 70%);position:relative}
    .face{position:absolute;left:40px;bottom:0;width:520px;height:640px;border:5px dashed #ffd23f;border-radius:30px 30px 0 0;display:flex;align-items:center;justify-content:center;
      color:#ffd23f;font:700 34px/1.3 Inter;text-align:center;padding:30px;background:rgba(255,210,63,.07)}
    .t{position:absolute;right:50px;top:70px;width:640px;color:#fff;font:900 92px/1.0 Inter;letter-spacing:-.02em;text-align:right}
    .t span{color:#ffd23f}
    .fb{position:absolute;right:40px;bottom:50px;width:660px;height:200px;border-radius:18px;background:#4a3324;border:4px solid #e9dcc0}
    .s{position:absolute;left:0;right:0;height:5px;background:#d9d9d9}
    .d{position:absolute;width:52px;height:52px;border-radius:50%;border:4px solid #fff}
    </style><body>
    <div class="face">Hier dein Foto:<br>Bass in der Hand,<br>fragender Blick<br>Richtung Text</div>
    <div class="t">Keine Noten.<br>Kein Lehrer.<br><span>KI-App.</span></div>
    <div class="fb"><div class="s" style="top:30px"></div><div class="s" style="top:75px"></div><div class="s" style="top:120px"></div><div class="s" style="top:165px"></div>
      <div class="d" style="left:180px;top:49px;background:#3ecf8e"></div><div class="d" style="left:380px;top:94px;background:#3ecf8e"></div><div class="d" style="left:520px;top:139px;background:#ff5a5a"></div></div>
    </body>`,
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { segs } = build();
  segs.forEach(s => {
    if (s.kind === 'kapitel') cards['kapitel-' + s.chapter] = html(`<div class="tag">Kapitel ${s.chapter}</div><h1 style="font-size:96px">${s.title}</h1>`,
      'body{background:linear-gradient(120deg,#0d0f14 40%,#16233d)}');
  });
  segs.forEach((s, i) => {
    if (s.kind !== 'kamera') return;
    cards['kamera-' + i] = html(`<div class="slate"><div class="tag">🎥 Kamera-Einspieler · ${s.chapterTitle}</div>
      <h2 style="font-size:64px;margin-top:.5em">${s.regie || 'Marco spricht in die Kamera'}</h2>
      <p style="margin-top:.6em;font-size:32px">Länge im Rohschnitt: ${s.dur} s · Text steht im Skript und in der Textspur</p></div>`);
  });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  for (const [name, h] of Object.entries(cards)) {
    if (name === 'thumbnail') await p.setViewportSize({ width: 1280, height: 720 }); else await p.setViewportSize({ width: 1920, height: 1080 });
    await p.setContent(h); await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(OUT, name + '.png') });
  }
  await b.close();
  console.log(Object.keys(cards).length, 'Karten in', OUT);
})();
