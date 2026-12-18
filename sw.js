// Offline-first cache: serve from cache instantly, refresh in background. Bump VERSION when shipping new files.
const VERSION = 'ielts-twinkle-v4';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'data/tests.json', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/app.js', 'js/store.js', 'js/util.js', 'js/mascot.js', 'js/charts.js', 'js/ai.js', 'js/sheet.js', 'js/test.js', 'js/writing.js', 'js/speaking.js', 'js/vocab.js', 'js/badges.js', 'data/vocab.json', 'data/img/WA5.jpg', 'data/img/WA6.jpg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // never touch API calls (AI, dictionary, translate)
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r && r.ok) c.put(e.request, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || (e.request.mode === 'navigate' ? c.match('index.html') : Response.error());
  }));
});
