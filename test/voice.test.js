import test from 'node:test';
import assert from 'node:assert/strict';
// 브라우저에만 있는 것을 흉내 낸다. 녹음은 1초짜리이고, silent 면 끝났다는 신호를 보내지 않는다
const spoken = [], played = []; let silent = false, state = 'running', broken = false, frozen = false, made = 0, filed = 0;
class Ctx { constructor() { made++; } get currentTime() { return frozen ? 1 : performance.now(); } close() { return Promise.resolve(); } get state() { return state; } resume() { return state === 'running' ? Promise.resolve() : new Promise(() => {}); } createGain() { return {gain: {}, connect: x => x}; }
  decodeAudioData() { return broken ? Promise.reject(new Error('못 읽음')) : Promise.resolve({sampleRate: 100, duration: 1, getChannelData: () => new Float32Array(100).fill(.5)}); }
  createBufferSource() { const s = {connect: x => x, stop() {}, start() { played.push(s); if (!silent) setTimeout(() => s.onended(), 20); }}; return s; } }
globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
globalThis.speechSynthesis = {getVoices: () => [], resume() {}, cancel() {}, speak(u) { if (u.text.trim()) spoken.push(u.text); setTimeout(() => u.onend?.(), 5); }};
globalThis.window = {AudioContext: Ctx, speechSynthesis};
globalThis.Audio = class { play() { filed++; setTimeout(() => this.onended?.(), 20); return Promise.resolve(); } pause() {} };
const {bestVoice, speak, hush, unlock, setClips, wake, hear, record, effect} = await import('../js/voice.js');
const v = (name, lang = 'ko-KR', voiceURI = name) => ({name, lang, voiceURI});
const pick = (list, lang = 'ko-KR') => bestVoice(list, lang)?.name;

test('로봇 같은 목소리가 앞에 있어도 자연스러운 한국어 목소리를 고른다', () => {
  assert.equal(pick([v('Eddy', 'ko-KR', 'com.apple.eloquence.ko-KR.Eddy'), v('할머니'), v('유나', 'ko-KR', 'com.apple.voice.compact.ko-KR.Yuna')]), '유나');
  assert.equal(pick([v('Albert', 'en-US', 'com.apple.speech.synthesis.voice.Albert'), v('Samantha', 'en-US', 'com.apple.voice.compact.en-US.Samantha')], 'en-US'), 'Samantha');
});
test('내려받은 고품질 목소리가 있으면 그것을 고른다', () => {
  assert.equal(pick([v('유나', 'ko-KR', 'com.apple.voice.compact.ko-KR.Yuna'), v('유나 고품질', 'ko-KR', 'com.apple.voice.enhanced.ko-KR.Yuna')]), '유나 고품질');
});
test('안드로이드의 ko_KR 도 찾고, 품질이 같으면 먼저 온 것을 쓴다', () => { assert.equal(pick([v('영어', 'en_US'), v('하나', 'ko_KR'), v('둘', 'ko_KR')]), '하나'); });
test('로봇 목소리뿐이면 그것이라도 쓰고, 없으면 비워 둔다', () => { assert.equal(pick([v('Eddy')]), 'Eddy'); assert.equal(pick([v('영어', 'en-US')]), undefined); });

const clip = () => ({type: 'audio/mp4', data: new ArrayBuffer(8)});
const reset = () => { spoken.length = played.length = 0; silent = broken = frozen = false; filed = 0; state = 'running'; unlock(); setClips(new Map([['최고야!', clip()]])); };
const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms, '멈춤'))]);

test('녹음한 문장은 녹음으로, 나머지는 기계 음성으로 차례대로 들려준다', async () => {
  reset(); assert.equal(await speak(['최고야!', '가.']), true); assert.equal(played.length, 1); assert.deepEqual(spoken, ['가.']);
});
test('녹음을 듣는 중에 끊겨도 멈추지 않는다', async () => {
  for (const cut of [hush, () => speak('가.')]) { reset(); silent = true; const p = speak(['최고야!', '나.']); await new Promise(r => setTimeout(r, 20)); assert.equal(played.length, 1); cut(); assert.equal(await within(p, 200), false); assert.ok(!spoken.includes('나.')); }
});
test('끝났다는 신호가 안 와도 녹음 길이만큼 기다린 뒤 넘어간다', async () => { reset(); silent = true; assert.equal(await within(speak('최고야!'), 2500), true); });
test('녹음을 들려줄 수 없으면 기계 음성으로 읽는다', async () => {
  reset(); broken = true; await speak('최고야!'); assert.deepEqual(spoken, ['최고야!']);
  reset(); state = 'suspended'; await speak('최고야!'); assert.deepEqual(spoken, ['최고야!']); assert.equal(played.length, 0);
});

// 마이크를 흉내 낸다. 멈추면 바로 녹음이 끝난다
Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {mediaDevices: {getUserMedia: async () => ({getTracks: () => [{stop() {}}]})}}});
globalThis.MediaRecorder = class { state = 'inactive'; mimeType = 'audio/mp4'; start() { this.state = 'recording'; } stop() { this.state = 'inactive'; this.ondataavailable({data: 'x'}); this.onstop(); } };

test('마이크를 쓴 뒤 화면을 누르면 소리 장치를 한 번만 새로 만든다', async () => {
  reset(); wake(); const before = made; const r = await record(); r.stop(); await r.done; assert.equal(played.length, 1);
  wake(); wake(); assert.equal(made, before + 1); assert.equal(await hear('최고야!'), true); assert.equal(played.length, 2);
});
test('소리 장치가 멈춰 있어도 듣기는 녹음을 들려주고, 기계 음성으로 바꾸지 않는다', async () => {
  reset(); state = 'suspended'; assert.equal(await within(hear('최고야!'), 2000), true); assert.equal(filed, 1);
  reset(); frozen = silent = true; assert.equal(await within(hear('최고야!'), 2000), true); assert.equal(filed, 1); assert.deepEqual(spoken, []);
});
test('따라 말하기에서 소리 장치가 안 켜져도 놀이가 멈추지 않는다', async () => {
  reset(); const r = await record(); state = 'suspended'; r.stop(); assert.notEqual(await within(r.done, 2000), '멈춤');
});
test('녹음이 없는 문장의 듣기는 false', async () => { reset(); assert.equal(await hear('없는 문장'), false); });

test('움직이는 소리: 소리 장치가 켜져 있을 때만 내고, 멈춰 있으면 쌓아 두지 않는다', () => {
  const tones = [], ramp = {setValueAtTime(v) { assert.ok(v > 0); }, exponentialRampToValueAtTime(v) { assert.ok(v > 0); }};
  Ctx.prototype.createOscillator = () => ({frequency: {...ramp, setValueAtTime: f => tones.push(f)}, connect: x => x, start() {}, stop() {}});
  const gain = Ctx.prototype.createGain; Ctx.prototype.createGain = () => ({gain: ramp, connect: x => x});
  reset(); for (const [name, value] of [['pick'], ['slide', 0], ['slide', 1.2], ['slide', -1], ['drop', 0], ['drop', 19], ['full'], ['back'], ['tap'], ['stroke', 9], ['no']]) { const n = tones.length; effect(name, value); assert.ok(tones.length > n && tones.slice(n).every(f => f > 0), name); }
  tones.length = 0; effect('slide', 0); effect('slide', .99); assert.ok(tones[1] > tones[0]); // 오른쪽으로 갈수록 높다
  tones.length = 0; state = 'suspended'; effect('pick'); assert.equal(tones.length, 0);
  Ctx.prototype.createGain = gain; reset();
});

test('만들어 둔 소리 파일: 있는 문장은 파일로, 파일을 못 받으면 기기 음성으로, 가족 녹음이 있으면 그것 먼저', async () => {
  const got = []; let online = true;
  globalThis.fetch = async f => { got.push(f); if (f === 'data/voice.json') return {json: async () => ({'가.': 'voice/a.mp3', '나.': 'voice/b.mp3', '최고야!': 'voice/c.mp3'})}; if (!online) throw new Error('인터넷 없음'); return {arrayBuffer: async () => new ArrayBuffer(8)}; };
  const {setup} = await import('../js/voice.js'); await setup(); reset();
  assert.equal(await speak([{t: '가.', slow: true}, {t: '가.', slow: true}, '나.']), true); assert.equal(played.length, 3); assert.deepEqual(spoken, []);
  assert.deepEqual(got.slice(1), ['voice/a.mp3', 'voice/b.mp3']); // 같은 소리는 한 번만 받는다
  reset(); got.length = 0; await speak('최고야!'); assert.equal(played.length, 1); assert.deepEqual(got, []);
  reset(); online = false; await speak('나.'); assert.deepEqual(spoken, ['나.']);
  delete globalThis.fetch; await setup(); reset();
});
test('소리 파일 목록에 적힌 파일이 모두 있고, 남는 파일이 없다', async () => {
  const {readdirSync, readFileSync, existsSync} = await import('node:fs'), root = new URL('../', import.meta.url), list = JSON.parse(readFileSync(new URL('data/voice.json', root)));
  const files = existsSync(new URL('voice', root)) ? readdirSync(new URL('voice', root), {recursive: true}).filter(f => f.endsWith('.mp3')).map(f => `voice/${f.replaceAll('\\', '/')}`) : [];
  assert.deepEqual([...new Set(Object.values(list))].sort(), files.sort());
});

test('소리 파일은 열린 묶음과 다음 묶음까지만 미리 받고, 안 쓰는 것은 지운다', async () => {
  const box = new Map([['http://x/voice/old.mp3', 1], ['http://x/voice/9/z.mp3', 1]]); let got = []; const list = {가: 'voice/a.mp3', 나: 'voice/3/b.mp3', 다: 'voice/4/c.mp3', 라: 'voice/12/d.mp3', 마: 'voice/9/z.mp3'};
  globalThis.location = {href: 'http://x/'}; globalThis.caches = {open: async () => ({keys: async () => [...box.keys()].map(url => ({url})), delete: async u => box.delete(u), put: async (u, r) => box.set(u, r)})};
  globalThis.fetch = async u => { if (u !== 'data/voice.json') got.push(u); return {ok: true, json: async () => list}; };
  const {setup, download} = await import('../js/voice.js'); await setup();
  await download(3); assert.deepEqual(got.sort(), ['http://x/voice/3/b.mp3', 'http://x/voice/a.mp3']);
  assert.deepEqual([...box.keys()].sort(), ['http://x/voice/3/b.mp3', 'http://x/voice/9/z.mp3', 'http://x/voice/a.mp3']); // 앞 묶음에서 이미 받은 것은 남는다
  got = []; await download(4); assert.deepEqual(got, ['http://x/voice/4/c.mp3']);
  delete globalThis.location; delete globalThis.caches; delete globalThis.fetch; await setup();
});

test('한 번 말하는 동안 목소리가 바뀌지 않고, 이어 읽은 소리를 먼저 쓴다', async () => {
  globalThis.fetch = async () => ({json: async () => ({'가.': 'a', '찾아봐.': 'b', '가. 가. 찾아봐.': 'c', '다시.': 'd', 'apple': 'e'})});
  const {setup, plan} = await import('../js/voice.js'); await setup(); reset(); setClips(new Map());
  const slow = {t: '가.', slow: true}, en = {t: 'apple', lang: 'en-US'}, way = p => plan(p).map(x => `${x.by}:${x.t}`);
  assert.deepEqual(way(['다시.', slow, slow, '찾아봐.']), ['file:다시.', 'file:가. 가. 찾아봐.']);
  assert.deepEqual(way([en, '찾아봐.']), ['file:apple', 'file:찾아봐.']);
  assert.deepEqual(way(['민준아!', '다시.', '찾아봐.']), ['tts:민준아! 다시. 찾아봐.']); // 이름이 든 말은 파일이 없다
  assert.deepEqual(way([en, '없는 말.', '찾아봐.']), ['file:apple', 'tts:없는 말. 찾아봐.']);
  setClips(new Map([['민준아! 다시.', clip()], ['가.', clip()]]));
  assert.deepEqual(way(['민준아!', '다시.', '찾아봐.']), ['clip:민준아! 다시.', 'file:찾아봐.']);
  assert.deepEqual(way([slow, slow, '찾아봐.']), ['clip:가.', 'clip:가.', 'file:찾아봐.']); // 직접 녹음한 마디가 있으면 그것이 먼저다
  delete globalThis.fetch; await setup(); reset();
});

test('이름이 든 말은 이름이 든 녹음이 없으면 부르는 말을 빼고 만들어 둔 목소리로 들려준다', async () => {
  globalThis.fetch = async () => ({json: async () => ({'어디로 갈까?': 'a', '해냈어!': 'b', '받았어!': 'c', '해냈어! 받았어!': 'd', '안녕!': 'e'})});
  const {setup, plan, setCaller} = await import('../js/voice.js'); await setup(); reset(); setClips(new Map()); setCaller(() => '민준아');
  const way = p => plan(p).map(x => `${x.by}:${x.t}`);
  assert.deepEqual(way(['민준아!', '어디로 갈까?']), ['file:어디로 갈까?']);
  assert.deepEqual(way(['민준아, 해냈어!', '받았어!']), ['file:해냈어! 받았어!']);
  assert.deepEqual(way(['민준아!', '없는 말.']), ['tts:민준아! 없는 말.']); // 어차피 기기 음성이면 이름도 부른다
  assert.deepEqual(way({t: '민준아, 안녕!', named: true}), ['tts:민준아, 안녕!']); // 이름을 들어 보는 단추
  assert.deepEqual(way('민준아!'), ['tts:민준아!']);
  setClips(new Map([['민준아! 어디로 갈까?', clip()]]));
  assert.deepEqual(way(['민준아!', '어디로 갈까?']), ['clip:민준아! 어디로 갈까?']);
  setCaller(() => ''); delete globalThis.fetch; await setup(); reset();
});
