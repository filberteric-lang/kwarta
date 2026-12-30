const C = 'kwarta-v1', FILES = ['./', 'index.html', 'style.css', 'icons.js', 'assets.js', 'doc.js', 'app.js', 'local.js', 'jspdf.umd.min.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('kwarta-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !/^https?:/.test(e.request.url)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(async () => (await caches.match(e.request, {ignoreSearch: true})) || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
