import Foundation

/// JavaScript, das die App beim Laden in die Web-App einschleust.
/// Es verändert die Web-App nicht, sondern hört nur zu und meldet an die App:
///  • `progress` – jedes Mal, wenn die Web-App ihren Lernstand speichert (localStorage)
///  • `attempt`  – nach jedem Übungsversuch (Ereignis `basslehrer:attempt` aus js/progress.js)
///  • `catalog`  – Titel der Lektionen, Gehörübungen, Lesestufen und Songs
///  • `route`    – welche Seite gerade offen ist
enum BridgeScript {
    static let handlerName = "basslehrer"

    static let source = #"""
    (() => {
      const h = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.basslehrer;
      if (!h) return;
      const KEY = 'bass-lehrer-v1';
      const send = (type, payload) => { try { h.postMessage({ type, payload }); } catch (e) { /* egal */ } };

      // Lernstand: localStorage.setItem abfangen (die Web-App speichert dort alles).
      const origSet = Storage.prototype.setItem;
      let timer = null;
      Storage.prototype.setItem = function (k, v) {
        const r = origSet.apply(this, arguments);
        if (k === KEY) {
          clearTimeout(timer);
          timer = setTimeout(() => send('progress', String(v)), 300);
        }
        return r;
      };

      // Übungsversuche.
      window.addEventListener('basslehrer:attempt', (e) => send('attempt', JSON.stringify(e.detail || {})));

      // Seitenwechsel.
      window.addEventListener('hashchange', () => send('route', location.hash));

      // Katalog der Inhalte (Titel), damit der Coach weiß, wovon er spricht.
      async function sendCatalog() {
        try {
          const base = location.href.split('#')[0];
          const [L, E, R, S] = await Promise.all([
            import(new URL('js/lessons.js', base).href),
            import(new URL('js/ear.js', base).href),
            import(new URL('js/reading.js', base).href),
            import(new URL('js/songs.js', base).href),
          ]);
          send('catalog', JSON.stringify({
            lessons: L.LESSONS.map(l => ({ id: l.id, unit: l.unit, title: l.title, goal: l.goal || '', minutes: l.minutes || 0,
              steps: (l.steps || []).map(s => ({ type: s.type, title: s.title || '' })) })),
            ear: E.EAR_MODES.map(m => ({ id: m.id, title: m.title, levels: m.levels || [] })),
            reading: R.READ_LEVELS.map(r => r.name),
            songs: S.BUILTIN.map(s => ({ id: s.id, title: s.title, style: s.style || '', bpm: s.bpm || 0, lesson: s.lesson || '' })),
          }));
        } catch (e) {
          send('log', 'Katalog nicht geladen: ' + e);
        }
      }

      window.addEventListener('DOMContentLoaded', () => {
        send('progress', localStorage.getItem(KEY) || 'null');
        send('route', location.hash);
        sendCatalog();
      });
    })();
    """#
}
