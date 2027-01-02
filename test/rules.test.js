import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';
import {GEAR} from '../js/art.js';
import {tracer, strokePoints, hasStrokes} from '../js/strokes.js';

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
test('5회차를 마치면 그 과목만 주차가 오르고 마지막 주차에서 멈춘다', () => {
  const s = R.newState(); s.weeks.num = R.LAST_WEEK; for (let i = 0; i < 5; i++) R.finishSession(s, 'num', 'd' + i);
  assert.deepEqual(s.weeks, {han: 1, num: 52, think: 2, eng: 1});
});
test('집 모험은 숫자 동굴 5회차마다 하나씩, 안 한 것부터 나온다', () => {
  const s = R.newState(); s.quests.han.done = 20; assert.equal(R.homeNext(s), null);
  s.quests.num.done = 4; assert.equal(R.homeNext(s), null); s.quests.num.done = 5; assert.equal(R.homeNext(s), 1);
  s.home[1] = '2027-01-01'; assert.equal(R.homeNext(s), null); s.quests.num.done = 27; assert.equal(R.homeOpen(s), 4); assert.equal(R.homeNext(s), 2);
  for (const w of [2, 3, 4]) s.home[w] = '2027-01-02'; assert.equal(R.homeNext(s), null); assert.equal(R.homeCount(s), 4);
});
test('새 묶음은 석 달에 하나씩 열리고 부모가 당기거나 미룰 수 있다', () => {
  assert.equal(R.openDay(3), '2027-04-01'); assert.equal(R.openDay(4), '2027-07-01'); assert.equal(R.openDay(13), '2029-10-01'); assert.equal(R.openDay(3, -4), '2026-12-01'); assert.equal(R.openDay(6, 1), '2028-02-01');
  const s = R.newState(), at = d => R.openPacks(s, d); assert.deepEqual(['2026-12-30', '2027-03-31', '2027-04-01', '2027-06-30', '2029-12-31', '2031-01-01'].map(at), [2, 2, 3, 3, 13, 13]);
  s.shift = 1; assert.equal(at('2027-04-01'), 2); assert.equal(at('2027-05-01'), 3);
  s.shift = 0; s.quests.han.done = 40; assert.ok(R.isFeast(s, 'han', '2027-03-31')); assert.ok(!R.isFeast(s, 'han', '2027-04-01')); assert.ok(!R.isFeast(s, 'num', '2027-03-31'));
});
test('잔치를 해도 배울 차례와 주차는 그대로고, 종류가 바뀌면 하다 만 방을 비운다', () => {
  const s = R.newState(); s.quests.han.done = 40; s.weeks.han = 9; for (let i = 0; i < 7; i++) R.finishSession(s, 'han', 'd' + i, true);
  assert.equal(s.quests.han.done, 47); assert.equal(R.learned(s, 'han'), 40); assert.equal(s.weeks.han, 9);
  R.matchRooms(s, 'han', true); s.quests.han.did = [0]; R.matchRooms(s, 'han', true); assert.deepEqual(s.quests.han.did, [0]); R.matchRooms(s, 'han', false); assert.deepEqual(s.quests.han.did, []);
});
test('부모가 고른 주차와 모험부터 배우고, 오늘 마친 과목도 바로 열린다', () => {
  const day = '2027-01-05', s = R.newState(); for (let i = 1; i <= 8; i++) R.finishSession(s, 'num', i === 8 ? day : '2027-01-0' + (i % 4 + 1));
  R.record(s, 'num/1+1', 'num', true, 8); R.record(s, 'han/ㄱ', 'han', true, 1); s.quests.num.did = [0]; const han = structuredClone(s.items['han/ㄱ']), days = s.done;
  R.setProgress(s, 'num', 1, 3, day); // 뒤로: 회차는 줄지 않는다
  assert.equal(R.learned(s, 'num'), 2); assert.equal(s.quests.num.done, 8); assert.equal(s.weeks.num, 1); assert.equal(s.weeks.think, 1); assert.equal(s.weeks.han, 1); assert.ok(R.canPlay(s, 'num', day)); assert.deepEqual(s.quests.num.did, []); assert.equal(s.items['num/1+1'].due, 9);
  R.setProgress(s, 'num', 2, 4, day); assert.equal(R.learned(s, 'num'), 8); assert.equal(s.quests.num.done, 8); assert.deepEqual(s.feasts, {}); // 제자리로
  R.setProgress(s, 'num', 20, 5, day); // 아직 열리지 않은 묶음 5
  assert.equal(R.learned(s, 'num'), 99); assert.equal(s.quests.num.done, 99); assert.equal(s.items['num/1+1'].due, 100); assert.deepEqual(s.items['han/ㄱ'], han);
  assert.ok(!R.isFeast(s, 'num', day)); assert.equal(s.done, days);
  R.finishSession(s, 'num', day, false); assert.equal(s.weeks.num, 21); assert.ok(R.isFeast(s, 'num', day)); assert.ok(!R.isFeast(s, 'num', '2028-01-01')); assert.equal(R.canPlay(s, 'num', day), false);
  assert.equal(s.done, days); assert.equal(R.replayOf(s, 'num').state.weeks.num, 20); // 장비는 하루에 하나, 다시 하면 고른 모험이 나온다
});
test('한 회차를 마치면 같은 날 다음 진도로 하나씩 넘어가고, 잔치 때는 넘어가지 않는다', () => {
  const day = '2027-01-05', s = R.newState(); assert.equal(R.canNext(s, 'han', day), false); R.openNext(s, 'han', day); assert.equal(R.learned(s, 'han'), 0); // 아직 안 마쳤으면 건너뛸 수 없다
  for (let i = 1; i <= 40; i++) { R.finishSession(s, 'han', day, false); assert.equal(R.learned(s, 'han'), i); assert.equal(R.canNext(s, 'han', day), i < 40); R.openNext(s, 'han', day); R.openNext(s, 'han', day); assert.equal(R.learned(s, 'han'), i); assert.equal(R.canPlay(s, 'han', day), i < 40); }
  assert.equal(s.done, 1); assert.equal(s.weeks.han, 9); // 레벨은 하루에 한 번
});
test('진도를 여러 번 앞뒤로 바꿔도 회차가 끝없이 늘지 않는다', () => {
  const s = R.newState(); for (let i = 0; i < 100; i++) { R.setProgress(s, 'eng', 52, 5, 'd'); R.setProgress(s, 'eng', 1, 1, 'd'); }
  assert.equal(s.quests.eng.done, 259); assert.equal(R.learned(s, 'eng'), 0);
});
test('장비는 20개까지 날마다, 그 뒤로는 다섯 번마다 하나씩', () => {
  assert.equal(GEAR.length, 100); for (const k of ['id', 'name', 'art']) assert.equal(new Set(GEAR.map(g => g[k])).size, 100, k);
  assert.deepEqual([0, 1, 20, 24, 25, 30, 419, 420, 900].map(n => R.gearCount(n, 100)), [0, 1, 20, 20, 21, 22, 99, 100, 100]); assert.deepEqual([3, 20, 24, 25, 420].map(n => R.gearLeft(n, 100)), [1, 5, 1, 5, 0]);
});
test('묶음마다 집 모험이 하나씩 열리고 모두 마치면 마지막이 열린다', () => {
  const s = R.newState(); for (const [n, want] of [[44, 4], [45, 5], [64, 5], [65, 6], [245, 15], [259, 15], [260, 16]]) { s.quests.num.done = n; assert.equal(R.homeOpen(s), want, String(n)); }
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
// lines 를 차례로 긋고 다 썼는지 본다
const draws = (ch, lines) => { const t = tracer(ch); for (const l of lines) { t.down(l[0]); for (const p of l) t.move(p); t.up(); } return t.done; };
test('모든 글자: 획은 칸 안에 있고, 순서대로 다 그어야만 완성된다', () => {
  const all = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣㅐㅔ가나공책쌍둥이할머니원숭이의사까치뼈왕관윷'].filter(hasStrokes); assert.ok(all.length > 80);
  for (const ch of all) {
    const s = strokePoints(ch); assert.ok(s.flat().every(([x, y]) => x >= 2 && x <= 104 && y >= 0 && y <= 104), ch);
    assert.ok(draws(ch, s), ch); assert.ok(draws(ch, s.map(l => l.filter((_, i) => i % 9 === 0 || i === l.length - 1))), `${ch} 빠르게`);
    assert.ok(draws(ch, s.map(l => l.map(([x, y], i) => [x + 4 * Math.sin(i / 4), y + 4 * Math.cos(i / 5)]))), `${ch} 삐뚤빼뚤`);
    for (let i = 0; i < s.length; i++) assert.equal(draws(ch, s.filter((_, k) => k !== i)), false, `${ch} ${i + 1}번째 획 빠짐`);
    if (s.at(-1).length > 9) assert.equal(draws(ch, s.map((l, i) => i === s.length - 1 ? l.slice(0, Math.ceil(l.length * .7)) : l)), false, `${ch} 마지막 획 덜 씀`);
  }
});
test('따라 쓰기: 마구 칠하거나 거꾸로 긋거나 점만 찍으면 아직', () => {
  const zigzag = n => Array.from({length: n + 1}, (_, i) => [i % 2 ? 90 : 10, 10 + 80 * i / n]);
  for (const ch of 'ㄱㅏㅇ가공나ABSa') { for (const n of [3, 5, 8]) assert.equal(draws(ch, [zigzag(n)]), false, `${ch} 지그재그 ${n}`); assert.equal(draws(ch, strokePoints(ch).map(l => [l[0]])), false, `${ch} 점`); }
  assert.equal(draws('ㅡ', [strokePoints('ㅡ')[0].toReversed()]), false);
  assert.equal(draws('A', strokePoints('A').slice(0, 2)), false);
});
test('따라 쓰기: 손가락을 떼었다가 멈춘 곳에서 이어 쓸 수 있다', () => {
  const [l] = strokePoints('ㅡ'), t = tracer('ㅡ'); t.down(l[0]); for (const p of l.slice(0, 40)) t.move(p); t.up();
  const at = t.head; assert.ok(at > 30); assert.equal(t.down([50, 95]), 'off'); t.move([60, 95]); assert.equal(t.head, at); t.up();
  t.down(l[at]); for (const p of l.slice(at)) t.move(p); assert.ok(t.done);
});
