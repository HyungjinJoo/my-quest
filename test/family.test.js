import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {phrases, trim, pack, unpack} from '../js/family.js';
import {question, idsOf, rngFrom} from '../js/lesson.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), data = JSON.parse(read('data/month1.json'));

test('녹음할 문장은 앱이 실제로 말하는 문장과 똑같다', () => {
  const said = new Set();
  for (const w of [1, 2, 3, 4]) for (const area of ['han', 'num', 'think', 'eng']) for (const id of idsOf(data, area, w)) for (const mode of [undefined, 'trace', 'merge']) for (const seed of [1, 2, 3, 4]) {
    if (mode === 'trace' && !/^(han\/[ㄱ-ㅣ]|eng)/.test(id)) continue;
    const q = question(data, id, {rng: rngFrom(seed), week: 4, mode}); for (const p of [...q.say, ...(q.ask ?? []), ...(q.tell ?? [])]) said.add(p.t ?? p);
  }
  const code = read('js/app.js') + read('js/games.js'), list = phrases('민준');
  for (const t of list) assert.ok(said.has(t) || code.includes(`'${t}'`) || code.includes('`' + t.replace('민준아', '${me()}') + '`'), t);
  assert.equal(new Set(list).size, 30); assert.ok(phrases('서아').includes('서아야, 해냈어!'));
});
test('말소리 앞뒤의 빈 곳을 빼고, 소리가 없으면 알려 준다', () => {
  const s = new Float32Array(3000); s.fill(.3, 1000, 2000); const t = trim(s, 1000);
  assert.ok(Math.abs(t.start - .92) < .01 && Math.abs(t.length - 1.28) < .01); assert.ok(Math.abs(t.gain - 3) < .01);
  assert.equal(trim(new Float32Array(3000), 1000), null);
});
test('내보낸 목소리 파일을 그대로 다시 읽는다', () => {
  const bytes = Uint8Array.from({length: 20000}, (_, i) => i % 256), back = unpack(pack(new Map([['최고야!', {type: 'audio/mp4', data: bytes.buffer}]])));
  assert.equal(back.get('최고야!').type, 'audio/mp4'); assert.deepEqual(new Uint8Array(back.get('최고야!').data), bytes);
});
test('다른 파일은 받지 않고, 망가진 목소리는 뺀다', () => {
  for (const bad of ['', '{', 'null', '[]', '{"v":1,"name":"서아","items":{}}']) assert.equal(unpack(bad), null);
  assert.deepEqual([...unpack(JSON.stringify({v: 1, kind: 'family-voice', clips: [null, {t: 3}, {t: 'a', type: 'x', data: '%%'}, {t: '최고야!', type: 'audio/mp4', data: 'AAAA'}]})).keys()], ['최고야!']);
});
