// Offline support: keeps a copy of the page and rule files after the first visit.
// It caches only files from this site. Nothing the visitor enters is ever cached.
const VERSION = 'ks-v1.0.0';
const CORE = [
  './', 'index.html', 'assets/css/site.css', 'manifest.webmanifest',
  'assets/js/app.js', 'assets/js/engine.js', 'assets/js/dom.js', 'assets/js/time.js', 'assets/js/handover.js', 'assets/js/config.js',
  'assets/img/logo.svg', 'assets/img/favicon.svg',
  'assets/fonts/barlow-semi-condensed-latin-400-normal.woff2', 'assets/fonts/barlow-semi-condensed-latin-600-normal.woff2', 'assets/fonts/barlow-semi-condensed-latin-700-normal.woff2',
  'rules/platforms.json', 'rules/sources.json', 'rules/queries.json', 'data/source-status.json',
];
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(CORE);
    const list = await (await fetch('rules/platforms.json')).json();
    await cache.addAll(list.platforms.map((p) => `rules/${p.file}`));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});
// Network first, so rule fixes arrive quickly; the cached copy is used when offline.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(e.request);
      if (res.ok) { const c = await caches.open(VERSION); c.put(e.request, res.clone()); }
      return res;
    } catch {
      const hit = await caches.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      throw new Error('offline and not cached');
    }
  })());
});
