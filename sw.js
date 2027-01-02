// 인터넷이 되면 새 파일을 받고, 안 되거나 느리면 저장해 둔 파일로 연다.
const CACHE = 'kids-learning-29', VOICE = 'kids-voice', ART = 'kids-art-1'; // 소리 파일은 따로 두어 앱이 바뀌어도 다시 받지 않는다;
const FILES = ['./', 'style.css', 'manifest.webmanifest', 'js/app.js', 'js/art.js', 'js/cloud.js', 'js/family.js', 'js/games.js', 'js/help.js', 'js/lesson.js', 'js/memo.js', 'js/parent.js', 'js/photo.js', 'js/rules.js', 'js/solid.js', 'js/solid-map.js', 'js/store.js', 'js/strokes.js', 'js/sync.js', 'js/voice.js', 'data/month1.json', 'data/month2.json', 'data/month3.json', 'data/month4.json', 'data/month5.json', 'data/month6.json', 'data/month7.json', 'data/month8.json', 'data/month9.json', 'data/month10.json', 'data/month11.json', 'data/month12.json', 'data/month13.json', 'data/voice.json', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
// 입체 그림 파일(art/이름.webp). 그림을 다시 만들면 ART 번호를 올린다
const run = (n, f, from = 0) => Array.from({length: n}, (_, i) => f(i + from));
const PICS = ['town', 'sky', 'in1', 'in2', 'in3', 'in4'].map(n => `bg-${n}`).concat(run(13, i => `a_${i}`), run(12, i => `a_${i}_f`), ['han', 'num', 'think', 'eng', 'story', 'say', 'boss'].flatMap(g => run(3, m => `g_${g}_${m}`)), run(17, i => `h_${i}`),
  run(5, i => `cape${i}`, 1), run(6, i => `hat${i}`, 1), run(5, i => `hand${i}`, 1), run(4, i => `badge${i}`, 1), ['cape', 'hat', 'hand', 'badge'].flatMap(s => run(20, i => `${s}-${i}`, 1)), run(5, i => `hand${i}_i`, 1), run(20, i => `hand-${i}_i`, 1));
// 앱이 먼저 열린 뒤에 여덟 장씩 받아 둔다(app.js 가 부른다). 못 받은 것은 다음에 열 때 다시 받는다
async function getPics() {
  const box = await caches.open(ART), left = PICS.map(n => `art/${n}.webp`);
  await Promise.all(run(8, async () => { for (let f; (f = left.shift());) if (!await box.match(f)) await box.add(f).catch(() => {}); }));
}
self.addEventListener('message', e => { if (e.data === '그림 받기') e.waitUntil(getPics()); });
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== VOICE && k !== ART).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const store = async (req, res) => { if (res.ok && res.status === 200) (await caches.open(CACHE)).put(req, res.clone()); return res; };
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (e.request.method !== 'GET' || (url.origin !== location.origin && !font)) return;
  if (url.pathname.includes('/art/')) return e.respondWith((async () => { const box = await caches.open(ART), saved = await box.match(e.request); if (saved) return saved; const res = await fetch(e.request); if (res.status === 200) await box.put(e.request, res.clone()); return res; })());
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
