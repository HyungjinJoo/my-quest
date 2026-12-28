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
  for (const gap of [1, 3, 7, 14]) { assert.equal(s.items.a.due, n + gap); n += gap; assert.deepEqual(R.pickReviews(s, n), ['a']); R.record(s, 'a', 'han', true, n); }
  assert.equal(s.items.a.mastered, true); assert.deepEqual(R.pickReviews(s, 99), []); assert.equal(R.status(s.items.a), '익힘');
});
test('틀리면 다음 회차로 돌아온다', () => {
  const s = R.newState(); R.record(s, 'a', 'han', true, 1); R.record(s, 'a', 'han', true, 2); R.record(s, 'a', 'han', false, 5);
  assert.equal(s.items.a.due, 6); assert.equal(s.items.a.step, 0);
});
test('같은 회차에 여러 번 맞혀도 한 번만 오른다', () => {
  const s = R.newState(); R.record(s, 'a', 'han', true, 1); R.record(s, 'a', 'han', true, 2); R.record(s, 'a', 'han', true, 2);
  assert.equal(s.items.a.step, 1);
});
test('하루 복습은 3개까지, 자주 틀린 것부터', () => {
  const s = R.newState();
  for (const [id, w] of [['a', 0], ['b', 2], ['c', 1], ['d', 0]]) { R.record(s, id, 'num', true, 1); s.items[id].wrong = w; }
  assert.deepEqual(R.pickReviews(s, 2), ['b', 'c', 'a']);
});
test('보기 개수는 2~4개', () => {
  assert.equal(R.adjustChoices(3, .8), 4); assert.equal(R.adjustChoices(4, 1), 4); assert.equal(R.adjustChoices(3, .4), 2); assert.equal(R.adjustChoices(2, 0), 2); assert.equal(R.adjustChoices(3, .6), 3);
});
test('하루에 한 회차, 며칠 쉬어도 이어진다', () => {
  const s = R.newState(); assert.ok(R.canPlay(s, '2027-01-01')); R.finishSession(s, '2027-01-01');
  assert.equal(R.canPlay(s, '2027-01-01'), false); assert.ok(R.canPlay(s, '2027-01-09')); assert.equal(s.done, 1);
});
test('5회차를 마치면 영역별 주차가 1씩 오르고 4에서 멈춘다', () => {
  const s = R.newState(); s.weeks.num = 4; for (let i = 0; i < 5; i++) R.finishSession(s, 'd' + i);
  assert.deepEqual(s.weeks, {han: 2, num: 4, think: 2, eng: 2});
});
test('따라 쓰기: 대충 맞으면 통과, 한 획을 빼먹으면 아직', () => {
  assert.ok(tracedEnough('ㄴ', [[[30, 22], [28, 72], [76, 82]]]));
  assert.equal(tracedEnough('ㅏ', [[[40, 12], [40, 88]]]), false);
  assert.equal(tracedEnough('ㄱ', [[[50, 50]]]), false);
});
