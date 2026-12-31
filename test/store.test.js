import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync, readdirSync} from 'node:fs';
import {clean, fresh} from '../js/store.js';
import {newState, record, finishSession, learned, setProgress, SUBJECTS, homeNext, homeOpen} from '../js/rules.js';
const at = p => new URL('../' + p, import.meta.url);

test('내보낸 기록을 그대로 다시 읽는다', () => {
  const s = {...fresh(), name: '서아', hero: 4}; record(s, 'han/ㄱ', 'han', true, 1);
  assert.deepEqual(clean(JSON.parse(JSON.stringify(s))), s);
});
test('다른 파일이나 망가진 값은 받지 않거나 바로잡는다', () => {
  for (const bad of [null, 1, {}, [], {v: 1, name: 3, items: {}}, {v: 2, name: 'a', items: {}}]) assert.equal(clean(bad), null);
  const s = clean({v: 1, name: '서아', items: {'<b>': {area: 'x'}, 'han/ㄱ': {area: 'han', step: 0, due: 2}}, hero: 99, done: -3, weeks: {num: 99}, quests: {han: {done: 'x', last: '<b>', did: [0, 9, 'warm']}}});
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
test('20회차를 넘긴 예전 기록은 2개월 차 첫 회차부터 이어진다', () => {
  const s = {...newState(), name: '서아', hero: 4, done: 26, lastDay: '2027-02-01', weeks: {han: 4, num: 4, think: 2, eng: 3}, wear: {hat: 'hat1'}};
  Object.assign(s.quests.han, {done: 26, last: '2027-02-01', did: [0]}); Object.assign(s.quests.num, {done: 20, did: ['warm']}); Object.assign(s.quests.eng, {done: 12, did: [0]});
  for (const id of ['han/ㄱ', 'num/1+1', 'eng/A']) s.items[id] = {area: id.split('/')[0], step: 1, due: 27, wrong: 2, last: 24, mastered: false};
  const c = clean(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(c.quests, {han: {done: 20, last: '2027-02-01', did: []}, num: {done: 20, last: '', did: []}, eng: {done: 12, last: '', did: [0]}});
  assert.deepEqual(c.weeks, {han: 5, num: 5, think: 2, eng: 3}); // 부모가 낮춰 둔 생각 주차는 그대로
  assert.deepEqual(c.items['han/ㄱ'], {area: 'han', step: 1, due: 21, wrong: 2, last: 18, mastered: false});
  assert.equal(c.items['num/1+1'].due, 27); assert.equal(c.items['eng/A'].due, 27);
  assert.equal(c.done, 26); assert.equal(c.lastDay, '2027-02-01'); assert.deepEqual(c.wear, {hat: 'hat1'});
  assert.deepEqual(clean(JSON.parse(JSON.stringify(c))), c); // 두 번 옮기지 않는다
});
test('2개월 차를 배우는 중이거나 마친 기록은 되돌리지 않는다', () => {
  const s = {...fresh(), name: '서아'};
  for (let i = 1; i <= 43; i++) { for (const k in SUBJECTS) finishSession(s, k, `2027-01-${String(i % 28 + 1).padStart(2, '0')}`); assert.deepEqual(clean(JSON.parse(JSON.stringify(s))), s); }
  assert.equal(s.quests.han.done, 43); assert.equal(s.weeks.han, 9);
});
const twoMonths = done => { const s = {...newState(), months: 2, name: '서아', hero: 4, done, lastDay: '2027-02-01', weeks: {han: 8, num: 8, think: 3, eng: 7}}; for (const k of ['feasts', 'party', 'shift']) delete s[k]; Object.assign(s.quests.han, {done, last: '2027-02-01', did: [0]}); Object.assign(s.quests.num, {done: 40, last: '2027-02-01'}); Object.assign(s.quests.eng, {done: 33, did: [0]});
  for (const id of ['han/ㄱ', 'eng/A']) s.items[id] = {area: id.split('/')[0], step: 2, due: done + 2, wrong: 1, last: done - 5, mastered: false}; return JSON.parse(JSON.stringify(s)); };
test('2개월 차를 마치고 잔치를 하던 기록은 회차와 복습 날짜를 그대로 두고 묶음 3부터 배운다', () => {
  const old = twoMonths(47), c = clean(old);
  assert.deepEqual(c.quests, old.quests); assert.deepEqual(c.items, old.items); assert.equal(c.done, 47); assert.deepEqual(c.feasts, {han: 7});
  assert.equal(learned(c, 'han'), 40); assert.equal(learned(c, 'num'), 40); assert.equal(learned(c, 'eng'), 33); assert.deepEqual(c.weeks, {han: 9, num: 9, think: 3, eng: 7}); // 부모가 낮춰 둔 주차는 그대로
  assert.deepEqual(c.party, {han: true, num: true}); assert.deepEqual(clean(JSON.parse(JSON.stringify(c))), c); // 두 번 옮기지 않는다
});
test('묶음 3을 배우던 기록과 당긴 날짜를 그대로 다시 읽고, 잘못된 값은 바로잡는다', () => {
  const s = {...fresh(), name: '서아', shift: -2}; for (let i = 0; i < 52; i++) finishSession(s, 'han', '2027-04-01', i >= 40 && i < 46);
  assert.equal(learned(s, 'han'), 46); assert.deepEqual(clean(JSON.parse(JSON.stringify(s))), s);
  const bad = clean({...s, shift: 'x', feasts: {han: 999, num: -1}, party: {han: 'x'}}); assert.equal(bad.shift, 0); assert.deepEqual(bad.feasts, {}); assert.deepEqual(bad.party, {});
});
test('예전 앱이 잠깐 읽고 저장해도 새로 배운 회차 수가 남는다', () => {
  const s = {...fresh(), name: '서아'}; for (let i = 0; i < 50; i++) finishSession(s, 'han', '2027-04-01', i >= 40 && i < 45);
  assert.equal(s.months, 2); // 예전 앱은 이 값이 2가 아니면 20회차로 되돌린다
  const c = clean(JSON.parse(JSON.stringify(s))); assert.equal(learned(c, 'han'), 45);
});
test('진도 고르기가 없던 기록도 그대로 열리고, 고른 진도는 다시 읽는다', () => {
  const s = {...fresh(), name: '서아'}; for (let i = 0; i < 7; i++) finishSession(s, 'han', '2027-01-01'); const old = JSON.parse(JSON.stringify(s)); delete old.picks;
  assert.deepEqual(clean(old), s);
  for (const [week, slot] of [[30, 2], [3, 4], [1, 1]]) { setProgress(s, 'han', week, slot, '2027-01-01'); assert.deepEqual(clean(JSON.parse(JSON.stringify(s))), s); assert.equal(learned(s, 'han'), (week - 1) * 5 + slot - 1); }
  for (const bad of [null, 'x', {han: 3}, {han: {n: 1, pack: 99}}]) assert.deepEqual(clean({...s, picks: bad}).picks, {});
});
test('집 모험이 없던 기록도 그대로 열리고, 마친 날은 다시 읽는다', () => {
  const s = {...fresh(), name: '서아', done: 7}; s.quests.num.done = 6; const old = JSON.parse(JSON.stringify(s)); delete old.home;
  assert.deepEqual(clean(old), s); assert.equal(homeNext(clean(old)), 1);
  s.home = {1: '2027-01-02'}; assert.deepEqual(clean(JSON.parse(JSON.stringify(s))), s);
  assert.deepEqual(clean({...s, home: {1: '<b>', 2: '2027-01-03', 99: '2027-01-04'}}).home, {2: '2027-01-03'});
  for (const bad of [null, 3, 'x', []]) assert.deepEqual(clean({...s, home: bad}).home, {});
});
test('2개월 차로 옮긴 기록과 40회차를 마친 기록에서도 집 모험은 묶음 3을 배우기 전까지 4개만 열린다', () => {
  const old = {...newState(), name: '서아'}; old.quests.num.done = 26; delete old.home;
  const s = clean(JSON.parse(JSON.stringify(old))); assert.equal(s.quests.num.done, 20); assert.equal(homeOpen(s), 4); assert.equal(homeNext(s), 1);
  s.home = {1: '2027-01-02', 2: '2027-01-03', 3: '2027-01-04', 4: '2027-01-05'};
  for (const n of [20, 25, 40, 44]) { s.quests.num.done = n; assert.equal(homeOpen(s), 4); assert.equal(homeNext(s), null); assert.deepEqual(clean(JSON.parse(JSON.stringify(s))).home, s.home); }
});
test('인터넷 없이 열 때 필요한 파일이 빠짐없이 목록에 있다', () => {
  const list = readFileSync(at('sw.js'), 'utf8').match(/FILES = \[(.*?)\]/s)[1].match(/'([^']+)'/g).map(s => s.slice(1, -1));
  for (const f of list.filter(f => f !== './')) assert.ok(existsSync(at(f)), f);
  for (const d of ['js', 'data']) for (const f of readdirSync(at(d))) assert.ok(list.includes(`${d}/${f}`), f);
});
