// 말하기와 녹음. 소리를 낼 수 없는 기기에서도 멈추지 않고 넘어간다.
let turn = 0, files = {}, audio = null, ctx = null;
const player = new Audio();
const wait = ms => new Promise(r => setTimeout(r, ms));

// data/voice.json 에 {"기역을 찾아봐.": "voice/giyeok.mp3"} 처럼 적으면 그 문장은 녹음 파일로 들려준다
export async function setup() { try { files = await (await fetch('data/voice.json')).json(); } catch { files = {}; } }
// 아이패드는 화면을 누른 순간에만 소리를 켤 수 있다
export function unlock() {
  try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch { ctx = null; }
  if ('speechSynthesis' in window) speechSynthesis.speak(new SpeechSynthesisUtterance(' '));
}
export function hush() { turn++; window.speechSynthesis?.cancel(); player.pause(); try { audio?.stop(); } catch { /* 이미 끝난 소리 */ } }

function utter(text, lang) {
  return new Promise(done => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang; u.rate = lang === 'ko-KR' ? .92 : .8; u.pitch = 1.15;
    const v = speechSynthesis.getVoices().find(x => x.lang.replace('_', '-') === lang); if (v) u.voice = v;
    u.onend = u.onerror = done;
    setTimeout(done, 1800 + text.length * 260); // 끝났다는 신호가 안 와도 넘어간다
    speechSynthesis.speak(u);
  });
}
const playFile = src => new Promise(done => { player.src = src; player.onended = player.onerror = done; player.play().catch(done); });

// parts: '한국어 문장' 또는 {t, lang}. 끝까지 말했으면 true, 다른 말에 끊겼으면 false
export async function speak(parts) {
  hush(); const mine = turn;
  await wait(70); // cancel 직후의 speak 를 사파리가 무시하는 일이 있다
  for (const p of [parts].flat()) {
    if (mine !== turn) return false;
    const {t, lang = 'ko-KR'} = typeof p === 'string' ? {t: p} : p;
    if (files[t]) await playFile(files[t]); else if ('speechSynthesis' in window) await utter(t, lang);
  }
  return mine === turn;
}

// 맞혔을 때 나는 짧은 소리
export function chime(notes = [660, 880]) {
  if (!ctx) return;
  notes.forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * .11; o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .35); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .4); });
}

export const canRecord = () => !!(ctx && navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
// 녹음을 시작하고 {stop, done} 을 돌려준다. done 은 자기 목소리를 다 들려준 뒤 끝난다. 녹음은 저장하지 않는다
export async function record(maxMs = 5000) {
  const stream = await navigator.mediaDevices.getUserMedia({audio: true});
  const rec = new MediaRecorder(stream), chunks = [];
  rec.ondataavailable = e => chunks.push(e.data);
  const ended = new Promise(r => { rec.onstop = r; }), stop = () => { if (rec.state !== 'inactive') rec.stop(); };
  rec.start(); const timer = setTimeout(stop, maxMs);
  const done = (async () => {
    await ended; clearTimeout(timer); stream.getTracks().forEach(t => t.stop());
    const buf = await ctx.decodeAudioData(await new Blob(chunks, {type: rec.mimeType}).arrayBuffer());
    await ctx.resume(); audio = ctx.createBufferSource(); audio.buffer = buf; audio.connect(ctx.destination);
    await new Promise(r => { audio.onended = r; audio.start(); setTimeout(r, buf.duration * 1000 + 800); });
  })();
  return {stop, done};
}
