// 인터넷이 되면 새 파일을 받고, 안 되거나 느리면 저장해 둔 파일로 연다.
const CACHE = 'kids-learning-9';
const FILES = ['./', 'style.css', 'manifest.webmanifest', 'js/app.js', 'js/art.js', 'js/family.js', 'js/games.js', 'js/lesson.js', 'js/parent.js', 'js/photo.js', 'js/rules.js', 'js/store.js', 'js/strokes.js', 'js/voice.js', 'data/month1.json', 'data/month2.json', 'data/voice.json', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const store = async (req, res) => { if (res.ok && res.status === 200) (await caches.open(CACHE)).put(req, res.clone()); return res; };
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (e.request.method !== 'GET' || (url.origin !== location.origin && !font)) return;
  e.respondWith((async () => {
    const saved = await caches.match(e.request, {ignoreSearch: !font});
    if (font && saved) return saved;
    const fresh = fetch(e.request, font ? {} : {cache: 'no-cache'}).then(r => store(e.request, r));
    if (!saved) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    return Promise.race([fresh, new Promise(r => setTimeout(r, 2500, saved))]).catch(() => saved);
  })());
});
