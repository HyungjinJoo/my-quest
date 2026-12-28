// 말하기와 녹음. 소리를 낼 수 없는 기기에서도 멈추지 않고 넘어간다.
let turn = 0, files = {}, audio = null, ctx = null, cutAt = -1000, now = null, started = false;
const player = new Audio();
const wait = ms => new Promise(r => setTimeout(r, ms));

// data/voice.json 에 {"기역을 찾아봐.": "voice/giyeok.mp3"} 처럼 적으면 그 문장은 녹음 파일로 들려준다
export async function setup() { try { files = await (await fetch('data/voice.json')).json(); } catch { files = {}; } }
// 아이패드·아이폰의 무음 모드에서도 들리도록 '미디어 재생'으로 알린다. 지원하지 않는 기기에서는 아무 일도 없다
function session(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* 소리는 기본 방식으로 난다 */ } }
// 아이패드는 화면을 누른 순간에만 소리를 켤 수 있다. 말소리는 누른 순간 speak 를 바로 불러 켠다
export function unlock() {
  session('playback');
  try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch { ctx = null; }
}
export function hush() {
  turn++; const s = window.speechSynthesis;
  if (s?.speaking || s?.pending) { s.cancel(); cutAt = performance.now(); }
  player.pause(); try { audio?.stop(); } catch { /* 이미 끝난 소리 */ }
}

// 기기에 있는 목소리 중 가장 자연스러운 것을 고른다. 아이폰·아이패드·맥은 로봇 같은 목소리(Eloquence)와 장난 목소리가 목록 앞에 올 수 있다
const ROBOT = /eloquence|speech\.synthesis\.voice|espeak|\b(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b|할머니|할아버지/i;
const quality = v => { const s = `${v.voiceURI ?? ''} ${v.name ?? ''}`; return ROBOT.test(s) ? 0 : /super-compact/i.test(s) ? 1 : /premium|프리미엄|natural/i.test(s) ? 4 : /enhanced|고품질|향상/i.test(s) ? 3 : 2; };
export function bestVoice(voices, lang) {
  // 안드로이드는 ko_KR 처럼 밑줄로 적는다. 품질이 같으면 기기가 먼저 준 것을 쓴다
  return voices.filter(v => v.lang.replace('_', '-') === lang).reduce((best, v) => !best || quality(v) > quality(best) ? v : best, null);
}

function utter(text, lang, slow) {
  return new Promise(done => {
    const u = now = new SpeechSynthesisUtterance(text); // 변수에 잡아 두지 않으면 말하는 도중에 지워지는 기기가 있다
    u.lang = lang; u.rate = slow ? .6 : lang === 'ko-KR' ? .92 : .8; u.pitch = 1.15;
    const v = bestVoice(speechSynthesis.getVoices(), lang); if (v) u.voice = v;
    u.onstart = () => { started = true; };
    u.onend = () => { started = true; done(); }; // 시작 신호 없이 끝 신호만 보내는 브라우저도 있다
    u.onerror = done;
    setTimeout(done, 1800 + text.length * 260); // 끝났다는 신호가 안 와도 넘어간다
    speechSynthesis.resume(); speechSynthesis.speak(u);
  });
}
const playFile = src => new Promise(done => { player.src = src; player.onended = player.onerror = done; player.play().catch(done); });

// parts: '한국어 문장' 또는 {t, lang, slow}. slow 는 글자 하나를 또렷하게 들려줄 때 쓴다. 끝까지 말했으면 true, 다른 말에 끊겼으면 false
export async function speak(parts) {
  hush(); const mine = turn;
  // cancel 직후의 speak 는 사파리가 무시하는 일이 있어 잠깐 쉰다. 끊은 말이 없으면 누른 순간 바로 말해야 소리가 허용된다
  if (performance.now() - cutAt < 70) await wait(70);
  for (const p of [parts].flat()) {
    if (mine !== turn) return false;
    const {t, lang = 'ko-KR', slow} = typeof p === 'string' ? {t: p} : p;
    if (files[t]) await playFile(files[t]); else if ('speechSynthesis' in window) await utter(t, lang, slow);
  }
  return mine === turn;
}

// 맞혔을 때 나는 짧은 소리
export function chime(notes = [660, 880]) {
  if (!ctx) return;
  if (ctx.state !== 'running') ctx.resume(); // 다른 앱에 다녀오면 멈춰 있다
  notes.forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * .11; o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .35); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .4); });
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
// 녹음을 시작하고 {stop, done} 을 돌려준다. done 은 자기 목소리를 다 들려준 뒤 끝난다. 녹음은 저장하지 않는다
export async function record(maxMs = 5000) {
  session('play-and-record');
  const stream = await navigator.mediaDevices.getUserMedia({audio: true}).catch(e => { session('playback'); throw e; });
  const rec = new MediaRecorder(stream), chunks = [];
  rec.ondataavailable = e => chunks.push(e.data);
  const ended = new Promise(r => { rec.onstop = r; }), stop = () => { if (rec.state !== 'inactive') rec.stop(); };
  rec.start(); const timer = setTimeout(stop, maxMs);
  const done = (async () => {
    await ended; clearTimeout(timer); stream.getTracks().forEach(t => t.stop()); session('playback');
    const buf = await ctx.decodeAudioData(await new Blob(chunks, {type: rec.mimeType}).arrayBuffer());
    await ctx.resume(); audio = ctx.createBufferSource(); audio.buffer = buf; audio.connect(ctx.destination);
    await new Promise(r => { audio.onended = r; audio.start(); setTimeout(r, buf.duration * 1000 + 800); });
  })();
  return {stop, done};
}
