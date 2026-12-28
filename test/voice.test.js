import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.Audio = class {}; // 브라우저에만 있는 것
const {bestVoice} = await import('../js/voice.js');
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
