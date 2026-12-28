import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';
import {tracedEnough} from '../js/strokes.js';

test('이름을 받침에 맞게 부른다', () => {
  assert.equal(R.call('민준'), '민준아'); assert.equal(R.call('서아'), '서아야'); assert.equal(R.call('Leo'), 'Leo');
});
test('제목에 아이 이름을 넣는다', () => {
  assert.equal(R.titleOf('민준'), '민준이의 모험'); assert.equal(R.titleOf('서아'), '서아의 모험'); assert.equal(R.titleOf('Leo'), 'Leo의 모험'); assert.equal(R.titleOf(''), '열두 띠 모험');
});
test('맞히면 1, 3, 7, 14회차 뒤에 나오고 그다음은 익힘', () => {
  const s = R.newState(); R.record(s, 'a', 'han', true, 1);
  let n = 1;
  for (const gap of [1, 3, 7, 14]) { assert.equal(s.items.a.due, n + gap); n += gap; assert.deepEqual(R.pickReviews(s, n, ['han']), ['a']); R.record(s, 'a', 'han', true, n); }
  assert.equal(s.items.a.mastered, true); assert.deepEqual(R.pickReviews(s, 99, ['han']), []); assert.equal(R.status(s.items.a), '익힘');
});
test('틀리면 다음 회차로 돌아온다', () => {
  const s = R.newState(); R.record(s, 'a', 'han', true, 1); R.record(s, 'a', 'han', true, 2); R.record(s, 'a', 'han', false, 5);
  assert.equal(s.items.a.due, 6); assert.equal(s.items.a.step, 0);
});
test('같은 회차에 여러 번 맞혀도 한 번만 오른다', () => {
  const s = R.newState(); R.record(s, 'a', 'han', true, 1); R.record(s, 'a', 'han', true, 2); R.record(s, 'a', 'han', true, 2);
  assert.equal(s.items.a.step, 1);
});
test('복습은 그 과목에서 2개까지, 자주 틀린 것부터', () => {
  const s = R.newState();
  for (const [id, w] of [['a', 0], ['b', 2], ['c', 1], ['d', 0]]) { R.record(s, id, 'num', true, 1); s.items[id].wrong = w; }
  R.record(s, 'z', 'han', false, 1);
  assert.deepEqual(R.pickReviews(s, 2, ['num', 'think']), ['b', 'c']);
});
test('셈과 생각은 같은 것을 배우는 문제끼리 묶는다', () => {
  assert.deepEqual(['num/c3', 'num/2+3', 'num/5+1', 'num/5-4', 'num/6-1', 'think/2-7', 'han/나비', 'eng/A'].map(R.skillOf), ['num/세기', 'num/+5', 'num/+10', 'num/-5', 'num/-10', 'think/2', 'han/나비', 'eng/A']);
});
test('하나를 맞히면 같은 묶음의 밀린 문제도 한 단계 오르고, 틀렸던 문제와 다른 묶음은 그대로다', () => {
  const s = R.newState(); for (const [id, ok] of [['1+1', true], ['2+1', true], ['1+2', false], ['5+1', true]]) R.record(s, 'num/' + id, 'num', ok, 1);
  R.record(s, 'num/1+1', 'num', true, 2);
  assert.deepEqual(Object.values(s.items).map(it => [it.step, it.due]), [[1, 5], [1, 5], [0, 2], [0, 2]]);
  assert.equal(s.items['num/2+1'].last, 1); assert.deepEqual(s.stats.num, {ok: 4, all: 5}); // 풀지 않은 문제는 푼 것으로 세지 않는다
  R.record(s, 'num/1+1', 'num', false, 5); assert.equal(s.items['num/2+1'].step, 1); // 틀리면 그 문제만 처음으로
});
test('복습은 한 묶음에서 하나만, 틀렸던 문제는 따로 고른다', () => {
  const s = R.newState(); for (const id of ['1+1', '2+1', '3-1']) R.record(s, 'num/' + id, 'num', true, 1);
  assert.deepEqual(R.pickReviews(s, 2, ['num']), ['num/1+1', 'num/3-1']);
  R.record(s, 'num/3-1', 'num', true, 2); R.record(s, 'num/2+1', 'num', false, 2);
  assert.deepEqual(R.pickReviews(s, 3, ['num']), ['num/2+1', 'num/1+1']);
});
test('자주 틀린 문제가 있어도 오래 기다린 문제의 차례가 온다', () => {
  const s = R.newState(); for (const id of ['a', 'b', 'c', 'd']) R.record(s, id, 'han', id === 'd', 1);
  for (let n = 2; n <= 4; n++) for (const id of ['a', 'b', 'c']) R.record(s, id, 'han', false, n);
  assert.ok(R.pickReviews(s, 5, ['han']).includes('d')); assert.ok(R.weakest(s, 5, ['han'], 2).includes('d'));
});
test('보기 개수는 2~4개', () => {
  assert.equal(R.adjustChoices(3, .8), 4); assert.equal(R.adjustChoices(4, 1), 4); assert.equal(R.adjustChoices(3, .4), 2); assert.equal(R.adjustChoices(2, 0), 2); assert.equal(R.adjustChoices(3, .6), 3);
});
test('과목마다 하루에 하나, 장비는 그날 첫 퀘스트에만', () => {
  const s = R.newState(); assert.equal(R.finishSession(s, 'han', '2027-01-01'), true);
  assert.equal(R.canPlay(s, 'han', '2027-01-01'), false); assert.ok(R.canPlay(s, 'num', '2027-01-01')); assert.ok(R.canPlay(s, 'han', '2027-01-09'));
  assert.equal(R.finishSession(s, 'num', '2027-01-01'), false); assert.equal(s.done, 1); assert.equal(s.quests.eng.done, 0);
  assert.equal(R.finishSession(s, 'num', '2027-01-02'), true); assert.equal(s.done, 2); assert.equal(s.quests.num.done, 2);
});
test('5회차를 마치면 그 과목만 주차가 오르고 마지막 주차 8에서 멈춘다', () => {
  const s = R.newState(); s.weeks.num = 8; for (let i = 0; i < 5; i++) R.finishSession(s, 'num', 'd' + i);
  assert.deepEqual(s.weeks, {han: 1, num: 8, think: 2, eng: 1});
});
test('집 모험은 숫자 동굴 5회차마다 하나씩, 안 한 것부터 나온다', () => {
  const s = R.newState(); s.quests.han.done = 20; assert.equal(R.homeNext(s), null);
  s.quests.num.done = 4; assert.equal(R.homeNext(s), null); s.quests.num.done = 5; assert.equal(R.homeNext(s), 1);
  s.home[1] = '2027-01-01'; assert.equal(R.homeNext(s), null); s.quests.num.done = 27; assert.equal(R.homeOpen(s), 4); assert.equal(R.homeNext(s), 2);
  for (const w of [2, 3, 4]) s.home[w] = '2027-01-02'; assert.equal(R.homeNext(s), null); assert.equal(R.homeCount(s), 4);
});
test('사흘 넘게 쉰 과목의 도깨비가 부른다', () => {
  const s = R.newState(); assert.equal(R.lonely(s, '2027-01-01'), null);
  for (const d of ['01', '02', '03', '04']) for (const k of ['han', 'num']) R.finishSession(s, k, '2027-01-' + d);
  assert.equal(R.lonely(s, '2027-01-05'), 'eng'); R.finishSession(s, 'eng', '2027-01-05');
  assert.equal(R.lonely(s, '2027-01-06'), null); // 어제까지 했으면 부르지 않는다
  R.finishSession(s, 'han', '2027-01-08'); assert.equal(R.lonely(s, '2027-01-09'), 'num');
  const all = R.newState(); all.done = 5; all.lastDay = '2027-01-01'; for (const k in all.quests) all.quests[k].last = '2027-01-01';
  assert.equal(R.lonely(all, '2027-02-01'), null); // 모두 함께 쉬었으면 한 과목만 부르지 않는다
});
test('따라 쓰기: 대충 맞으면 통과, 한 획을 빼먹으면 아직', () => {
  assert.ok(tracedEnough('ㄴ', [[[30, 22], [28, 72], [76, 82]]]));
  assert.equal(tracedEnough('ㅏ', [[[40, 12], [40, 88]]]), false);
  assert.equal(tracedEnough('ㄱ', [[[50, 50]]]), false);
});
