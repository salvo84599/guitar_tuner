// Keeps a copy of the pages on the phone, so they open without internet. Online, the newest version always wins.
const NAME = 'tuner-2';
const FILES = ['./', 'songs.html', 'calibrate.html', 'manifest.webmanifest', 'icon.png', 'pdfjs/pdf.min.mjs', 'pdfjs/pdf.worker.min.mjs'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('.enc')) return;   // the songbook is kept elsewhere
  const key = url.origin + url.pathname.replace(/index[.]html$/, '');
  e.respondWith((async () => {
    const cache = await caches.open(NAME), kept = await cache.match(key);
    if (kept && url.pathname.includes('/pdfjs/')) return kept;
    const fresh = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) cache.put(key, r.clone()); return r; });
    if (!kept) return fresh;
    fresh.catch(() => {});
    // On a slow connection, open the kept copy instead of waiting.
    return Promise.race([fresh.catch(() => kept), new Promise(r => setTimeout(() => r(kept.clone()), 3000))]);
  })());
});
