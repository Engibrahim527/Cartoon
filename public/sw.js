// عامل خدمة بسيط: يجعل التطبيق يعمل دون إنترنت بعد أول فتح.
const CACHE = 'hakaya-v1';
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest']))); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return; // ElevenLabs وغيرها تمر مباشرة
  const isPage = req.mode === 'navigate';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (isPage) {
      // الصفحة: الشبكة أولاً حتى تصل التحديثات، ثم النسخة المحفوظة
      try { const r = await fetch(req); cache.put('./index.html', r.clone()); return r; }
      catch { return (await cache.match('./index.html')) || Response.error(); }
    }
    const hit = await cache.match(req);
    if (hit) return hit;
    const r = await fetch(req);
    if (r.ok) cache.put(req, r.clone());
    return r;
  })());
});
