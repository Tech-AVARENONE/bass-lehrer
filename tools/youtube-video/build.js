// Baut aus Karten (cards.js) und B-Roll (record.js) den Rohschnitt und alle Textdateien.
// Aufruf: node tools/youtube-video/build.js
// Ergebnis in tools/youtube-video/out/:
//   rohschnitt.mp4                 ohne Text, mit stummer Tonspur → hier kommt dein Voice-over drauf
//   rohschnitt-mit-sprechtext.mp4  derselbe Schnitt mit eingeblendetem Sprechtext als Spickzettel und Timing-Hilfe
//   sprechtext.srt                 Sprechtext mit Zeitmarken (Basis für YouTube-Untertitel)
//   kapitel.txt                    Kapitelmarken für die YouTube-Beschreibung
//   broll-1080p/*.mp4              die Bildschirmaufnahmen einzeln, für dein eigenes Schnittprogramm
// Zusätzlich: docs/youtube/skript.md (Sprechskript mit Zeitmarken)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { build, fmt, spoken, words } = require('./timeline');
const HERE = __dirname, OUT = path.join(HERE, 'out'), SEG = path.join(OUT, 'seg'), BR = path.join(OUT, 'broll');
const ff = args => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
const ENC = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '30'];
fs.mkdirSync(SEG, { recursive: true }); fs.mkdirSync(path.join(OUT, 'broll-1080p'), { recursive: true });

const { segs, chapters, total } = build();
const offsets = JSON.parse(fs.readFileSync(path.join(BR, 'offsets.json'), 'utf8'));
const cardFor = (s, i) => ({ titel: 'titel', ende: 'ende', kapitel: 'kapitel-' + s.chapter, kamera: 'kamera-' + i, karte: s.card })[s.kind];

// 1) Einzelne Segmente
const list = [];
segs.forEach((s, i) => {
  const out = path.join(SEG, String(i).padStart(2, '0') + '.mp4'); list.push(out);
  const fade = `fade=t=in:st=0:d=0.3,fade=t=out:st=${(s.dur - 0.3).toFixed(2)}:d=0.3`;
  if (s.kind === 'broll') {
    const src = path.join(BR, s.scene + '.webm');
    ff(['-ss', String(offsets[s.scene]), '-i', src, '-t', String(s.dur), '-vf', `fps=30,tpad=stop_mode=clone:stop_duration=${s.dur},trim=duration=${s.dur},${fade}`, '-an', ...ENC, out]);
    ff(['-ss', String(offsets[s.scene]), '-i', src, '-t', String(s.dur), '-vf', 'fps=30', '-an', ...ENC, path.join(OUT, 'broll-1080p', `${String(i).padStart(2, '0')}-${s.scene}.mp4`)]);
  } else {
    ff(['-loop', '1', '-framerate', '30', '-t', String(s.dur), '-i', path.join(OUT, 'cards', cardFor(s, i) + '.png'), '-vf', fade, ...ENC, out]);
  }
});

// 2) Zusammenfügen, stumme Tonspur dazu
fs.writeFileSync(path.join(SEG, 'list.txt'), list.map(f => `file '${f}'`).join('\n'));
const clean = path.join(OUT, 'rohschnitt.mp4');
ff(['-f', 'concat', '-safe', '0', '-i', path.join(SEG, 'list.txt'), '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo',
  '-c:v', 'copy', '-c:a', 'aac', '-shortest', '-movflags', '+faststart', clean]);

// 3) Untertitel (Sprechtext in Häppchen, Regie gelb)
const ts = (t, sep) => { const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60;
  return `${h}:${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`.replace('.', sep); };
const srtTs = t => { const ms = Math.round(t * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
const cues = [];
segs.forEach(s => {
  const notes = [...(s.text || '').matchAll(/\[([^\]]*)\]/g)].map(m => m[1]);
  if (s.regie) notes.unshift(s.regie);
  const txt = spoken(s.text).replace(/\s+/g, ' ');
  if (!txt && !notes.length) return;
  const sentences = txt ? txt.match(/[^.!?:]+[.!?:]+[“"]?|[^.!?:]+$/g).map(x => x.trim()) : [];
  const chunks = []; let cur = '';
  sentences.forEach(x => { if (cur && words(cur + ' ' + x) > 16) { chunks.push(cur); cur = x; } else cur = cur ? cur + ' ' + x : x; });
  if (cur) chunks.push(cur);
  const total = chunks.reduce((n, c) => n + words(c), 0) || 1;
  const usable = s.dur - 0.6; let t = s.start + 0.3;
  chunks.forEach(c => { const d = usable * words(c) / total; cues.push({ a: t, b: t + d, text: c }); t += d; });
  if (notes.length) cues.push({ a: s.start + 0.3, b: s.start + s.dur - 0.3, text: notes.join(' · '), regie: true });
});
const srt = cues.filter(c => !c.regie).map((c, i) => `${i + 1}\n${srtTs(c.a)} --> ${srtTs(c.b)}\n${c.text}\n`).join('\n');
fs.writeFileSync(path.join(OUT, 'sprechtext.srt'), srt);
const ass = `[Script Info]\nScriptType: v4.00+\nPlayResX: 1920\nPlayResY: 1080\n\n[V4+ Styles]\n` +
  `Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n` +
  `Style: VO,Inter,44,&H00FFFFFF,&H00FFFFFF,&H00000000,&HC0140E0A,0,0,0,0,100,100,0,0,3,14,0,2,200,200,60,1\n` +
  `Style: Regie,Inter,34,&H003FD2FF,&H003FD2FF,&H00000000,&HC0140E0A,1,0,0,0,100,100,0,0,3,12,0,8,200,200,40,1\n\n` +
  `[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n` +
  cues.map(c => `Dialogue: 0,${ts(c.a, '.')},${ts(c.b, '.')},${c.regie ? 'Regie' : 'VO'},,0,0,0,,${c.regie ? 'REGIE: ' : ''}${c.text}`).join('\n') + '\n';
fs.writeFileSync(path.join(SEG, 'sprechtext.ass'), ass);
ff(['-i', clean, '-vf', `subtitles=${path.join(SEG, 'sprechtext.ass')}`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-pix_fmt', 'yuv420p',
  '-c:a', 'copy', '-movflags', '+faststart', path.join(OUT, 'rohschnitt-mit-sprechtext.mp4')]);

// 4) Kapitelmarken und Skript
fs.writeFileSync(path.join(OUT, 'kapitel.txt'), chapters.map(c => `${fmt(c.start)} ${c.title}`).join('\n') + '\n');
const label = { kamera: '🎥 Kamera', broll: '🖥️ Bildschirm', karte: '🪧 Textkarte' };
let md = `# Sprechskript: „Ich kann keine Noten. Also hat mir eine KI einen Bass-Lehrer gebaut.“\n\n` +
  `Länge ca. ${fmt(total)} Min. bei ruhigem Sprechtempo (ca. 140 Wörter pro Minute). Die Zeitmarken passen zum Rohschnitt.\n\n` +
  `- **🎥 Kamera**: du sprichst in die Kamera (oder nur Ton, dann bleibt die Platzhalter-Karte bzw. du legst B-Roll drüber).\n` +
  `- **🖥️ Bildschirm** und **🪧 Textkarte**: du sprichst als Voice-over, im Bild läuft die App bzw. eine Karte.\n` +
  `- *[Eckige Klammern]*: Regie oder Stellen, die du mit deinen eigenen Worten füllst. Nicht vorlesen.\n\n` +
  `Der Text ist ein Vorschlag. Sprich ihn so, wie du redest, und ändere alles, was nicht nach dir klingt.\n`;
chapters.forEach((c, ci) => {
  md += `\n## ${fmt(c.start)} · ${ci ? 'Kapitel ' + ci + ': ' : ''}${c.title}\n`;
  segs.filter(s => s.chapter === ci && label[s.kind]).forEach(s => {
    const what = s.kind === 'broll' ? ` (${s.scene})` : s.kind === 'karte' ? ` (${s.card})` : '';
    md += `\n**${fmt(s.start)} ${label[s.kind]}${what}, ${s.dur} s**${s.regie ? ` · *${s.regie}*` : ''}\n\n> ${s.text.replace(/\[([^\]]*)\]/g, '*[$1]*')}\n`;
  });
  segs.filter(s => s.chapter === ci && (s.kind === 'titel' || s.kind === 'ende')).forEach(s =>
    md += `\n**${fmt(s.start)} ${s.kind === 'titel' ? 'Titelkarte' : 'Endkarte mit Link und KI-Hinweis'}, ${s.dur} s** (ohne Sprechen oder mit Musik)\n`);
});
fs.mkdirSync(path.join(HERE, '../../docs/youtube'), { recursive: true });
fs.writeFileSync(path.join(HERE, '../../docs/youtube/skript.md'), md);
console.log('Fertig:', fmt(total), '·', segs.length, 'Segmente ·', cues.length, 'Untertitel');
