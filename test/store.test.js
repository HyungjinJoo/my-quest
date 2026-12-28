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
  const s = clean({v: 1, name: '서아', items: {'<b>': {area: 'x'}, 'han/ㄱ': {area: 'han', step: 0, due: 2}}, hero: 99, done: -3, weeks: {num: 9}, quests: {han: {done: 'x', last: '<b>', did: [0, 9, 'warm']}}});
  assert.equal(s.hero, null); assert.equal(s.done, 0); assert.equal(s.weeks.num, 1); assert.deepEqual(s.quests.han, {done: 0, last: '', did: [0, 'warm']}); assert.equal(s.quests.eng.done, 0); assert.deepEqual(Object.keys(s.items), ['han/ㄱ']);
});
test('과목을 나누기 전의 기록을 이어받는다', () => {
  const old = done => ({v: 1, name: '서아', birth: '', hero: 4, done, lastDay: '2027-01-02', weeks: {han: 1, num: 1, think: 1, eng: 1}, choices: {han: 4, num: 2, think: 3, eng: 3},
    items: {'num/1+1': {area: 'num', step: 1, due: 5, wrong: 1, last: 2, mastered: false}, 'eng/A': {area: 'eng', step: 0, due: 3, wrong: 0, last: 2, mastered: false}}, stats: {num: {ok: 3, all: 4}}, today: {n: done + 1, did: [0]}, wear: {hat: 'hat1'}});
  const s = clean(old(2));
  assert.equal(s.done, 2); assert.equal(s.hero, 4); assert.deepEqual(s.wear, {hat: 'hat1'}); assert.equal(s.choices.han, 4); assert.equal(s.stats.num.ok, 3); assert.ok(!('today' in s));
  assert.deepEqual(s.quests, {han: {done: 2, last: '2027-01-02', did: []}, num: {done: 2, last: '2027-01-02', did: []}, eng: {done: 1, last: '2027-01-02', did: []}});
  assert.equal(s.items['num/1+1'].due, 5); assert.equal(s.items['eng/A'].due, 2); assert.equal(s.items['eng/A'].last, 1);
  assert.deepEqual(clean(JSON.parse(JSON.stringify(s))), s); // 두 번 옮기지 않는다
  // 5회차 안에서 어디까지 했든 영어는 못 배운 글자부터 이어진다 (배운 글자: 2회차 A·B, 4회차 C)
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(d => clean(old(d)).quests.eng.done), [0, 0, 1, 1, 3, 5]);
});
test('인터넷 없이 열 때 필요한 파일이 빠짐없이 목록에 있다', () => {
  const list = readFileSync(at('sw.js'), 'utf8').match(/FILES = \[(.*?)\]/s)[1].match(/'([^']+)'/g).map(s => s.slice(1, -1));
  for (const f of list.filter(f => f !== './')) assert.ok(existsSync(at(f)), f);
  for (const f of readdirSync(at('js'))) assert.ok(list.includes('js/' + f), f);
});
