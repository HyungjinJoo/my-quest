// 말하기와 녹음. 소리를 낼 수 없는 기기에서도 멈추지 않고 넘어간다.
import {trim} from './family.js';
let turn = 0, files = {}, clips = new Map(), audio = null, finish = null, ctx = null, cutAt = -1000, now = null, started = false, primed = false, stale = false;
const sounds = new Map(), loading = new Map(), KEEP = 40; // 한 번 푼 소리는 다시 풀지 않는다. 기기 메모리가 차지 않게 최근 것만 남긴다
const MADE = 'audio/mpeg'; // 만들어 둔 목소리의 종류. 기기에서 녹음한 것은 mp4 나 webm 이다
const REST = 320;
let caller = () => ''; // 아이를 부르는 말. 예: 민준아
export function setCaller(f) { caller = f; }
const wait = ms => new Promise(r => setTimeout(r, ms));

// data/voice.json 에 {"기역을 찾아봐.": "voice/giyeok.mp3"} 처럼 적힌 문장은 만들어 둔 소리 파일로 들려준다. 없는 문장은 기기 음성이 읽는다 (만드는 법: dev/make_voice.py)
export async function setup() { try { files = await (await fetch('data/voice.json')).json(); } catch { files = {}; } }
// 소리 파일이 처음 쓰이는 묶음. 3묶음부터는 voice/3/이름.mp3 처럼 폴더로 나눠 둔다
const packOf = f => +(f.match(/^voice\/(\d+)\//)?.[1] ?? 1);
// 소리 파일을 뒤에서 조금씩 받아 두어 인터넷이 없어도 들리게 한다. 한꺼번에 다 받지 않고 upto 묶음까지만 받는다. 그 뒤의 것은 쓸 때 하나씩 받는다.
// 지금 쓰지 않는 예전 파일은 지운다
export async function download(upto = 1) {
  try {
    const box = await caches.open('kids-voice'), full = f => new URL(f, location.href).href, want = new Map(Object.values(files).map(f => [full(f), packOf(f)])), have = new Set((await box.keys()).map(r => r.url));
    if (!want.size) return;
    for (const url of have) if (!want.has(url)) await box.delete(url);
    const left = [...want].filter(([url, pack]) => pack <= upto && !have.has(url)).sort((a, b) => a[1] - b[1]).map(([url]) => url);
    await Promise.all([0, 1, 2].map(async () => { for (let url; url = left.shift();) { const r = await fetch(url); if (r.ok) await box.put(url, r); } }));
  } catch { /* 인터넷이 끊겼으면 다음에 열 때 이어 받는다 */ }
}
// 이 기기에 녹음해 둔 가족 목소리: 문장 → {type, data}
export function setClips(map) { clips = map; sounds.clear(); loading.clear(); }
// 아이패드·아이폰의 무음 모드에서도 들리도록 '미디어 재생'으로 알린다. 지원하지 않는 기기에서는 아무 일도 없다
function session(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* 소리는 기본 방식으로 난다 */ } }
// 아이패드는 화면을 누른 순간에만 소리를 켤 수 있다. 말소리는 누른 순간 speak 를 바로 불러 켠다
export function unlock() {
  session('playback');
  try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume().catch(() => {}); } catch { ctx = null; }
}
// 아이패드·아이폰은 마이크를 쓰고 나면 소리 장치가 멈추거나, 켜져 있다면서 소리를 안 내기도 한다. 화면을 누른 순간 새로 만들거나 다시 켠다
export function wake() {
  if (!ctx) return;
  if (stale) {
    const old = ctx;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); stale = false; setTimeout(() => old.close?.().catch(() => {}), 3000); } catch { ctx = old; } // 쓰던 곳이 끝난 뒤 닫는다
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
export function hush() {
  turn++; const s = window.speechSynthesis;
  if (s?.speaking || s?.pending) { s.cancel(); cutAt = performance.now(); }
  try { audio?.stop(); } catch { /* 이미 끝난 소리 */ }
  finish?.(); // 끊긴 녹음을 기다리던 곳이 멈춰 있지 않게 바로 끝낸다
}

// 기기에 있는 목소리 중 가장 자연스러운 것을 고른다. 아이폰·아이패드·맥은 로봇 같은 목소리(Eloquence)와 장난 목소리가 목록 앞에 올 수 있다
const ROBOT = /eloquence|speech\.synthesis\.voice|espeak|\b(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b|할머니|할아버지/i;
const quality = v => { const s = `${v.voiceURI ?? ''} ${v.name ?? ''}`; return ROBOT.test(s) ? 0 : /super-compact/i.test(s) ? 1 : /premium|프리미엄|natural/i.test(s) ? 4 : /enhanced|고품질|향상/i.test(s) ? 3 : 2; };
export function bestVoice(voices, lang) {
  // 안드로이드는 ko_KR 처럼 밑줄로 적는다. 품질이 같으면 기기가 먼저 준 것을 쓴다
  return voices.filter(v => v.lang.replace('_', '-') === lang).reduce((best, v) => !best || quality(v) > quality(best) ? v : best, null);
}

function utter(text, lang, slow) {
  primed = true;
  return new Promise(done => {
    const u = now = new SpeechSynthesisUtterance(text); // 변수에 잡아 두지 않으면 말하는 도중에 지워지는 기기가 있다
    u.lang = lang; u.rate = slow ? .6 : lang === 'ko-KR' ? .92 : .8; u.pitch = 1; // 높이를 바꾸면 더 기계처럼 들린다
    const v = bestVoice(speechSynthesis.getVoices(), lang); if (v) u.voice = v;
    u.onstart = () => { started = true; };
    u.onend = () => { started = true; done(); }; // 시작 신호 없이 끝 신호만 보내는 브라우저도 있다
    u.onerror = done;
    setTimeout(done, 1800 + text.length * 260); // 끝났다는 신호가 안 와도 넘어간다
    speechSynthesis.resume(); speechSynthesis.speak(u);
  });
}

const decode = data => ctx.decodeAudioData(data.slice(0)); // 풀면서 원본이 비워지므로 복사본을 넘긴다
// 녹음을 풀어서 앞뒤 빈 소리를 뺀 구간과 함께 돌려준다. 들려줄 수 없으면 null
function soundOf(t) {
  if (sounds.has(t)) { const s = sounds.get(t); sounds.delete(t); sounds.set(t, s); return s; }
  if (!loading.has(t)) { const p = open(t).finally(() => { if (loading.get(t) === p) loading.delete(t); }); loading.set(t, p); }
  return loading.get(t);
}
async function open(t) {
  try {
    const from = clips, buf = await decode(clips.get(t)?.data ?? await (await fetch(files[t])).arrayBuffer()), cut = clips.get(t)?.type !== MADE && clips.has(t) ? trim(buf.getChannelData(0), buf.sampleRate) : {start: 0, length: buf.duration, gain: 1}, sound = cut && {buf, ...cut}; // 만들어 둔 소리는 앞뒤와 크기가 이미 맞춰져 있다
    if (from === clips) { sounds.set(t, sound); if (sounds.size > KEEP) sounds.delete(sounds.keys().next().value); }
    return sound;
  } catch { return null; }
}
// 끝까지 들었거나 끊기면 true, 소리를 켤 수 없으면 false
async function playSound({buf, start, length, gain}, mine) {
  if (ctx.state !== 'running') await Promise.race([ctx.resume().catch(() => {}), wait(1200)]); // 처음 켤 때 늦는 기기가 있다. 서두르면 첫마디가 기기 음성으로 나온다
  if (mine !== turn) return true;
  if (ctx.state !== 'running') { stale = true; return false; }
  const from = ctx, at = from.currentTime; let dead = false;
  await new Promise(done => {
    const src = audio = ctx.createBufferSource(), g = ctx.createGain();
    const end = () => { clearTimeout(timer); clearTimeout(look); if (finish === end) finish = null; done(); };
    const timer = setTimeout(end, length * 1000 + 800); // 끝났다는 신호가 안 와도 넘어간다
    // 켜져 있다면서 시계가 멈춰 있으면 소리가 안 나는 것이다
    const look = setTimeout(() => { if (from.currentTime !== at) return; dead = stale = true; try { src.stop(); } catch { /* 이미 끝난 소리 */ } end(); }, 600);
    finish = end; src.onended = end; src.buffer = buf; g.gain.value = gain;
    src.connect(g).connect(ctx.destination); src.start(0, start, length);
  });
  return !dead;
}
// 위 방법으로 소리가 안 나면 브라우저의 재생기로 들려준다
async function playFile({type, data}, mine) {
  const url = URL.createObjectURL(new Blob([data], {type})), el = new Audio(url);
  try {
    if (await Promise.race([el.play().then(() => true), wait(1500)]) !== true) return false;
    if (mine !== turn) return true;
    await new Promise(done => { const end = () => { clearTimeout(timer); if (finish === end) finish = null; done(); }, timer = setTimeout(end, 12000); audio = {stop() { el.pause(); }}; finish = end; el.onended = el.onerror = end; });
    return true;
  } catch { return false; } finally { el.pause(); URL.revokeObjectURL(url); }
}
const playClip = async (sound, clip, mine) => await playSound(sound, mine) || mine !== turn || await playFile(clip, mine);
// 부모 화면의 듣기: 녹음한 목소리만 들려준다. 기계 음성으로 바꾸지 않고, 들려주지 못하면 false
export async function hear(t) {
  hush(); const mine = turn, clip = clips.get(t); if (!ctx || !clip) return false;
  const sound = await soundOf(t);
  return mine !== turn || (sound ? playClip(sound, clip, mine) : playFile(clip, mine));
}
// 첫마디가 녹음이면 기계 음성은 누른 순간을 놓친다. 뒤에 나올 기계 음성이 막히지 않도록 소리 없는 말을 먼저 넣어 둔다
function prime() {
  if (primed || !('speechSynthesis' in window)) return; primed = true;
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch { /* 없어도 녹음은 들린다 */ }
}

// 할 말을 무엇으로 들려줄지 정한다: 가족 목소리(clip), 만들어 둔 소리(file), 기기 음성(tts).
// 이어지는 마디는 한 번에 읽은 소리가 있으면 그것을 쓴다. 한 번 말하는 동안 만들어 둔 목소리와 기기 음성이 섞이면 어색하므로,
// 소리 파일이 없는 마디가 하나라도 있으면 가족 목소리가 아닌 한국어는 모두 기기 음성으로 읽는다. 영어는 영어 하나로 따로 본다.
// 이름이 든 말은 공개된 소리 파일에 없다. 이름이 든 녹음도 없으면 부르는 말을 빼고 만들어 둔 목소리로 들려준다. named 는 이름을 꼭 들려줘야 하는 말이다
export function plan(parts) {
  const whole = [parts].flat().map(p => typeof p === 'string' ? {t: p} : p), full = ({t, lang = 'ko-KR', slow = false}) => ({t, lang, slow}), ko = p => p.lang === 'ko-KR', out = [], me = caller();
  const bare = ({t, ...p}) => ({...p, t: me && !p.named && (t.startsWith(`${me}!`) || t.startsWith(`${me},`)) ? t.slice(me.length + 1).trim() : t});
  const cover = (use, all = whole.map(full)) => { const got = [];
    for (let i = 0; i < all.length;) {
      let end = i + 1, hit = null; if (ko(all[i])) while (end < all.length && ko(all[end])) end++;
      for (let j = end; j > i && !hit; j--) { const run = all.slice(i, j), t = run.map(p => p.t).join(' ');
        if (ctx && clips.has(t)) hit = {...all[i], t, by: 'clip', n: j - i}; else if (ctx && use && files[t] && !run.some(p => clips.has(p.t))) hit = {...all[i], t, by: 'file', n: j - i}; }
      hit ??= {...all[i], by: !ko(all[i]) && ctx && files[all[i].t] ? 'file' : 'tts', n: 1}; got.push(hit); i += hit.n;
    }
    return got; };
  const rough = way => way.some(p => p.by === 'tts' && ko(p));
  let way = cover(true); if (rough(way)) { way = cover(true, whole.map(bare).filter(p => p.t).map(full)); if (!way.length || rough(way)) way = cover(false); }
  // 기기 음성도 마디마다 끊지 않고 이어서 읽는다
  for (const p of way) { const last = out.at(-1); if (last?.by === 'tts' && p.by === 'tts' && last.lang === p.lang && !last.slow && !p.slow) last.t += ` ${p.t}`; else out.push({...p}); }
  return out;
}
// 말과 말 사이의 쉼. 그 사이에 다른 말이 시작되면 바로 끝난다
const rest = () => new Promise(done => { const end = () => { clearTimeout(timer); if (finish === end) finish = null; done(); }, timer = setTimeout(end, REST); finish = end; });
// parts: '한국어 문장' 또는 {t, lang, slow}. slow 는 글자 하나를 또렷하게 들려줄 때 쓴다. 끝까지 말했으면 true, 다른 말에 끊겼으면 false
export async function speak(parts) {
  hush(); const mine = turn;
  // cancel 직후의 speak 는 사파리가 무시하는 일이 있어 잠깐 쉰다. 끊은 말이 없으면 누른 순간 바로 말해야 소리가 허용된다
  if (performance.now() - cutAt < 70) await wait(70);
  if (mine !== turn) return false;
  const way = plan(parts);
  way.forEach(p => { if (p.by !== 'tts') soundOf(p.t); }); // 말 사이가 뜨지 않게 뒤에 할 말까지 미리 푼다
  for (const [i, {t, lang, slow, by}] of way.entries()) {
    if (i && mine === turn) await rest(); // 한 말이 끝나고 다음 말까지 한숨 쉰다
    if (mine !== turn) return false;
    if (by !== 'tts') {
      prime();
      const sound = await Promise.race([soundOf(t), wait(2000)]); if (mine !== turn) return false; // 인터넷이 느려 늦으면 기기 음성으로 읽는다
      if (sound && await playSound(sound, mine)) { started = true; continue; }
    }
    if (mine !== turn) return false;
    if ('speechSynthesis' in window) await utter(t, lang, slow); // 소리가 없거나 들려줄 수 없으면 기기 음성으로 읽는다
  }
  return mine === turn;
}

/* ---------- 효과음. 나무 실로폰처럼 둥글게 울린다. 파일을 받지 않고 그때그때 만든다 ---------- */
// 모든 효과음이 지나가는 길: 겹쳐도 찢어지지 않게 누르고, 작은 방처럼 살짝 울리게 한다. 소리 장치마다 하나씩 만든다
const buses = new WeakMap();
function bus() {
  if (buses.has(ctx)) return buses.get(ctx);
  let into = ctx.destination;
  try {
    const gain = ctx.createGain(), press = ctx.createDynamicsCompressor(), room = ctx.createConvolver(), wet = ctx.createGain();
    const n = Math.floor(ctx.sampleRate * .35), echo = ctx.createBuffer(2, n, ctx.sampleRate);
    for (const c of [0, 1]) { const d = echo.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; }
    room.buffer = echo; wet.gain.value = .16; press.threshold.value = -14; press.ratio.value = 4;
    gain.connect(press); gain.connect(room).connect(wet).connect(press); press.connect(ctx.destination); into = gain;
  } catch { /* 울림이 없어도 소리는 난다 */ }
  buses.set(ctx, into); return into;
}
function tone(from, to, long, loud, late = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + late; o.type = 'sine';
  o.frequency.setValueAtTime(from, t); if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + long);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + long); o.connect(g).connect(bus()); o.start(t); o.stop(t + long + .02);
}
// 실로폰 한 음: 몸통 소리에, 채가 닿는 높고 짧은 소리를 얹는다
function bell(f, loud, late = 0, long = .5) { tone(f, f, long, loud, late); tone(f * 4, f * 4, long * .3, loud * .28, late); tone(f * 9.2, f * 9.2, .04, loud * .1, late); }
// 맞혔을 때 나는 짧은 소리
export function chime(notes = [784, 1047]) {
  if (!ctx) return;
  if (ctx.state !== 'running') ctx.resume(); // 다른 앱에 다녀오면 멈춰 있다
  notes.forEach((f, i) => bell(f, .22, i * .1, i === notes.length - 1 ? .8 : .45));
}

// 물건을 움직일 때 나는 소리. 말소리를 가리지 않게 작고 짧다
const STEPS = [392, 440, 523, 587, 659, 784, 880]; // 어디로 끌어도 서로 어울리는 음
const MOVES = {
  tap: () => tone(520, 700, .06, .09), // 단추를 누를 때 톡
  pick: () => tone(320, 640, .09, .14), // 집을 때 뽁
  slide: at => { const f = STEPS[Math.max(0, Math.min(STEPS.length - 1, Math.floor(at * STEPS.length)))]; tone(f, f, .07, .05); }, // 끄는 동안 또로록. 오른쪽으로 갈수록 높다
  drop: n => { tone(200, 110, .1, .2); bell(STEPS[n % STEPS.length], .17, .04); }, // 모일 때 통. 하나씩 늘 때마다 높아진다
  stroke: n => bell(STEPS[n % STEPS.length], .2, 0, .4), // 한 획을 다 썼을 때. 획마다 높아진다
  full: () => [523, 659, 784].forEach((f, i) => bell(f, .14, .22 + i * .09)), // 다 모였을 때 또로롱
  back: () => tone(420, 210, .16, .1), // 제자리로 돌아갈 때 뿅
  no: () => { tone(330, 300, .13, .13); tone(262, 235, .2, .13, .13); } // 틀렸을 때 낮고 부드럽게 두둥. 혼내는 소리로 들리지 않게 작다
};
export function effect(name, value = 0) {
  if (!ctx) return;
  if (ctx.state !== 'running') { ctx.resume().catch(() => {}); return; } // 멈춘 동안 쌓였다가 한꺼번에 나지 않게 이번 소리는 건너뛴다
  MOVES[name](value);
}

// 부모 화면의 소리 확인: 짧은 소리와 말소리를 내고, 기기가 말소리를 시작했는지 알려 준다
export async function check(text) {
  unlock(); chime(); started = false;
  if (!('speechSynthesis' in window)) return 'none';
  await speak(text);
  if (!started) return 'blocked';
  return speechSynthesis.getVoices().some(v => v.lang.startsWith('ko')) ? 'ok' : 'noKorean';
}

export const canRecord = () => !!(ctx && navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
// 녹음을 시작하고 {stop, clip} 을 돌려준다. clip 은 녹음이 끝나면 {type, data} 가 된다
export async function capture(maxMs, options) {
  session('play-and-record');
  const stream = await navigator.mediaDevices.getUserMedia({audio: true}).catch(e => { session('playback'); throw e; });
  const close = () => { stream.getTracks().forEach(t => t.stop()); session('playback'); stale = true; };
  try {
    const rec = new MediaRecorder(stream, options), chunks = [], stop = () => { if (rec.state !== 'inactive') rec.stop(); };
    rec.ondataavailable = e => chunks.push(e.data);
    const ended = new Promise(r => { rec.onstop = r; });
    rec.start(); const timer = setTimeout(stop, maxMs);
    const clip = ended.then(async () => { clearTimeout(timer); close(); return {type: rec.mimeType, data: await new Blob(chunks).arrayBuffer()}; });
    return {stop, clip};
  } catch (e) { close(); throw e; }
}
// 아이의 따라 말하기: {stop, done}. done 은 자기 목소리를 다 들려준 뒤 끝난다. 이 녹음은 저장하지 않는다
export async function record(maxMs = 5000) {
  const mine = turn, {stop, clip} = await capture(maxMs);
  const done = (async () => {
    const own = await clip, buf = await decode(own.data);
    await playClip({buf, start: 0, length: buf.duration, gain: 1}, own, mine); // 소리를 못 내도 놀이는 이어진다
  })();
  return {stop, done};
}
// 이 기기에서 들려줄 수 있고 말소리가 들어 있는 녹음인지 본다
export async function playable(clip) { try { const b = await decode(clip.data); return !!trim(b.getChannelData(0), b.sampleRate); } catch { return false; } }
