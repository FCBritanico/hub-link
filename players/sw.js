// Keeps the app's own files on the phone so it opens instantly, and shows notifications.
const V = 'fcb-players-v4';
const FILES = ['./', './index.html', './app.js', './config.js', './crest.webp', './icon-192.png', './manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('fcb-players-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !(u.origin === location.origin || /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  // The saved copy at once, and a fresh one fetched for next time
  e.respondWith(caches.open(V).then(async c => {
    const old = await c.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (old) { e.waitUntil(fresh.catch(() => {})); return old; }
    return fresh;
  }));
});
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(m.title || 'FC Británico', { body: m.body || 'Open the app to see what is new.', icon: 'icon-192.png', badge: 'icon-192.png', tag: m.tag || undefined, data: { go: /^[a-z]+$/.test(m.go) ? m.go : 'home' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const go = e.notification.data.go, url = new URL('./#' + go, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    const w = l.find(c => c.url.startsWith(self.registration.scope));
    if (!w) return self.clients.openWindow(url);
    w.postMessage({ go }); return w.focus();
  }));
});
