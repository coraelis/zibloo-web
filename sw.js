// Zibloo im Browser (Handy): hält die Programmdateien vor, damit Zibloo auch ohne Netz startet.
// Ausgeliefert wird sofort aus dem Speicher; im Hintergrund wird die neueste Fassung geholt und
// beim nächsten Start benutzt. Notizen liegen nicht hier, sondern im Speicher des Browsers (IndexedDB).
const CACHE = 'zibloo-app';
const FILES = ['./', 'index.html', 'style.css', 'i18n.js', 'app.js', 'dictate-worklet.js', 'manifest.webmanifest',
  'assets/icon.png', 'assets/wordmark.png', 'assets/icon-192.png', 'assets/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    const fresh = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(fresh); return hit; }
    return (await fresh) || (req.mode === 'navigate' ? c.match('index.html') : Response.error());
  }));
});
