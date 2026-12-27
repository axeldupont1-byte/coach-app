// Cache de l'interface seulement. Les données Intervals.icu ne passent jamais par ce cache.
// Réseau d'abord, sans cache HTTP, pour que chaque mise à jour arrive dès l'ouverture.
const CACHE = 'coach-v20';
const SHELL = ['./', './index.html', './app.css?v=20', './terrain.css?v=20', './app.js?v=20', './sommets.js?v=20', './fonts/barlow-condensed-latin-600-normal.woff2', './fonts/barlow-condensed-latin-700-normal.woff2', './fonts/barlow-condensed-latin-800-normal.woff2', './fonts/barlow-latin-400-normal.woff2', './fonts/barlow-latin-500-normal.woff2', './fonts/barlow-latin-600-normal.woff2', './fonts/barlow-latin-700-normal.woff2', './fonts/ibm-plex-mono-latin-500-normal.woff2', './relief.jpg', './relief-ph.jpg', './biblio.js?v=20', './garmin.js?v=20', './extras.js?v=20', './son.js?v=20', './haptique.js?v=20', './details.js?v=20', './chat.js?v=20', './gpx.js?v=20', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET') return;
  if (url.pathname.endsWith('version.json')) return; // toujours en direct
  e.respondWith(
    fetch(e.request.url, {cache: 'no-store', credentials: 'same-origin'}).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
