import test from 'node:test';
import assert from 'node:assert/strict';
// 브라우저에만 있는 것을 흉내 낸다. 녹음은 1초짜리이고, silent 면 끝났다는 신호를 보내지 않는다
const spoken = [], played = []; let silent = false, state = 'running', broken = false;
class Ctx { get state() { return state; } resume() { return state === 'running' ? Promise.resolve() : new Promise(() => {}); } createGain() { return {gain: {}, connect: x => x}; }
  decodeAudioData() { return broken ? Promise.reject(new Error('못 읽음')) : Promise.resolve({sampleRate: 100, duration: 1, getChannelData: () => new Float32Array(100).fill(.5)}); }
  createBufferSource() { const s = {connect: x => x, stop() {}, start() { played.push(s); if (!silent) setTimeout(() => s.onended(), 20); }}; return s; } }
globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
globalThis.speechSynthesis = {getVoices: () => [], resume() {}, cancel() {}, speak(u) { if (u.text.trim()) spoken.push(u.text); setTimeout(() => u.onend?.(), 5); }};
globalThis.window = {AudioContext: Ctx, speechSynthesis};
const {bestVoice, speak, hush, unlock, setClips} = await import('../js/voice.js');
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
const reset = () => { spoken.length = played.length = 0; silent = broken = false; state = 'running'; unlock(); setClips(new Map([['최고야!', clip()]])); };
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
