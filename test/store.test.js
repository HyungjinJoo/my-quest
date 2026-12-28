import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync, readdirSync} from 'node:fs';
import {clean} from '../js/store.js';
import {newState, record} from '../js/rules.js';
const at = p => new URL('../' + p, import.meta.url);

test('내보낸 기록을 그대로 다시 읽는다', () => {
  const s = {...newState(), name: '서아', hero: 4}; record(s, 'han/ㄱ', 'han', true, 1);
  assert.deepEqual(clean(JSON.parse(JSON.stringify(s))), s);
});
test('다른 파일이나 망가진 값은 받지 않거나 바로잡는다', () => {
  for (const bad of [null, 1, {}, [], {v: 1, name: 3, items: {}}, {v: 2, name: 'a', items: {}}]) assert.equal(clean(bad), null);
  const s = clean({v: 1, name: '서아', items: {'<b>': {area: 'x'}, 'han/ㄱ': {area: 'han', step: 0, due: 2}}, hero: 99, done: -3, weeks: {num: 9}, today: {n: 7, did: []}});
  assert.equal(s.hero, null); assert.equal(s.done, 0); assert.equal(s.weeks.num, 1); assert.equal(s.today, null); assert.deepEqual(Object.keys(s.items), ['han/ㄱ']);
});
test('인터넷 없이 열 때 필요한 파일이 빠짐없이 목록에 있다', () => {
  const list = readFileSync(at('sw.js'), 'utf8').match(/FILES = \[(.*?)\]/s)[1].match(/'([^']+)'/g).map(s => s.slice(1, -1));
  for (const f of list.filter(f => f !== './')) assert.ok(existsSync(at(f)), f);
  for (const f of readdirSync(at('js'))) assert.ok(list.includes('js/' + f), f);
});
