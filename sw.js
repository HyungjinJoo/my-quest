// 인터넷이 되면 새 파일을 받고, 안 되거나 느리면 저장해 둔 파일로 연다.
const CACHE = 'kids-learning-21', VOICE = 'kids-voice'; // 소리 파일은 따로 두어 앱이 바뀌어도 다시 받지 않는다;
const FILES = ['./', 'style.css', 'manifest.webmanifest', 'js/app.js', 'js/art.js', 'js/cloud.js', 'js/family.js', 'js/games.js', 'js/help.js', 'js/lesson.js', 'js/memo.js', 'js/parent.js', 'js/photo.js', 'js/rules.js', 'js/store.js', 'js/strokes.js', 'js/sync.js', 'js/voice.js', 'data/month1.json', 'data/month2.json', 'data/month3.json', 'data/month4.json', 'data/month5.json', 'data/month6.json', 'data/month7.json', 'data/month8.json', 'data/month9.json', 'data/month10.json', 'data/month11.json', 'data/month12.json', 'data/month13.json', 'data/voice.json', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== VOICE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const store = async (req, res) => { if (res.ok && res.status === 200) (await caches.open(CACHE)).put(req, res.clone()); return res; };
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (e.request.method !== 'GET' || (url.origin !== location.origin && !font)) return;
  // 소리 파일은 내용이 바뀌면 이름도 바뀌므로, 받아 둔 것이 있으면 그대로 쓴다
  if (url.pathname.includes('/voice/')) return e.respondWith((async () => { const box = await caches.open(VOICE), saved = await box.match(e.request); if (saved) return saved; const res = await fetch(e.request); if (res.status === 200) await box.put(e.request, res.clone()); return res; })());
  e.respondWith((async () => {
    const saved = await caches.match(e.request, {ignoreSearch: !font});
    if (font && saved) return saved;
    const fresh = fetch(e.request, font ? {} : {cache: 'no-cache'}).then(r => store(e.request, r));
    if (!saved) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    return Promise.race([fresh, new Promise(r => setTimeout(r, 2500, saved))]).catch(() => saved);
  })());
});
