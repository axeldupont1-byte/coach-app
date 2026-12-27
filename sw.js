// Cache de l'interface seulement. Les données Intervals.icu ne passent jamais par ce cache.
// Réseau d'abord, sans cache HTTP, pour que chaque mise à jour arrive dès l'ouverture.
// Partagé avec come/, qui règle self.VERSION_APP avant de charger ce fichier : chaque version a son propre cache.
const V = self.VERSION_APP || {cache: 'coach-v', base: './'};
const CACHE = V.cache + '21';
const PROPRES = ['./', './index.html', './manifest.webmanifest', './profil.js?v=21'];
const COMMUNS = ['socle.js?v=21', 'app.css?v=21', 'terrain.css?v=21', 'app.js?v=21', 'sommets.js?v=21', 'fonts/barlow-condensed-latin-600-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2', 'fonts/barlow-condensed-latin-800-normal.woff2', 'fonts/barlow-latin-400-normal.woff2', 'fonts/barlow-latin-500-normal.woff2', 'fonts/barlow-latin-600-normal.woff2', 'fonts/barlow-latin-700-normal.woff2', 'fonts/ibm-plex-mono-latin-500-normal.woff2', 'relief.jpg', 'relief-ph.jpg', 'biblio.js?v=21', 'garmin.js?v=21', 'extras.js?v=21', 'son.js?v=21', 'haptique.js?v=21', 'details.js?v=21', 'chat.js?v=21', 'gpx.js?v=21', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
const SHELL = [...PROPRES, ...COMMUNS.map(f => V.base + f)];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(V.cache) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET') return;
  if (url.pathname.endsWith('version.json')) return; // toujours en direct
  if (!self.VERSION_APP && url.pathname.startsWith(new URL('./come/', self.location).pathname)) return; // l'autre version a son propre cache
  e.respondWith(
    fetch(e.request.url, {cache: 'no-store', credentials: 'same-origin'}).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
