import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildSession, joinMonths, jamo, idsOf, question, rngFrom} from '../js/lesson.js';
import {newState, record, finishSession, SUBJECTS, HOME_WEEKS} from '../js/rules.js';
import {hasStrokes} from '../js/strokes.js';
import {clean} from '../js/store.js';
const data = joinMonths([1, 2].map(m => JSON.parse(readFileSync(new URL(`../data/month${m}.json`, import.meta.url)))));

function check(q) {
  assert.ok(q.say.length && q.say.every(Boolean));
  if (q.options) { assert.ok(q.options.includes(q.answer), JSON.stringify(q)); assert.equal(new Set(q.options).size, q.options.length); assert.ok(q.options.length >= 2 && q.options.length <= 4); assert.ok(q.options.every(o => o !== undefined)); }
  if (q.type === 'trace') assert.ok(hasStrokes(q.glyph));
  if (q.type === 'math') { assert.equal(q.answer, q.op === '+' ? q.a + q.b : q.a - q.b); assert.ok(q.answer >= 1 && q.answer <= 10 && q.a <= 10); }
}
test('과목마다 40회차와 잔치까지 만들어지고 정답이 보기에 있다', () => {
  for (const subject in SUBJECTS) for (const luck of [1, .5, 0]) for (const c of [2, 3, 4]) {
    const s = newState(), rng = rngFrom(7);
    for (let n = 1; n <= 43; n++) {
      for (const k in s.choices) s.choices[k] = c;
      const ses = buildSession(data, s, subject), story = subject === 'han' && n % 5 === 0 && n <= 40;
      assert.deepEqual(ses.rooms.map(r => r.questions.length), story ? [2, 3, 2] : [3, 2], `${subject} ${n}`);
      assert.equal(ses.rooms.some(r => r.boss), n % 5 === 0 && n <= 40); assert.ok(ses.warm.length <= 2); if (n === 1) assert.equal(ses.warm.length, 0);
      for (const q of [...ses.warm, ...ses.rooms.flatMap(r => r.questions)]) { check(q); if (q.id) { assert.ok(SUBJECTS[subject].includes(q.area)); record(s, q.id, q.area, rng() < luck, n); } }
      finishSession(s, subject, 'd' + n);
    }
  }
});
const playMonth = (s, seen) => { for (const subject in SUBJECTS) while (s.quests[subject].done < 40) { const n = s.quests[subject].done + 1; for (const q of buildSession(data, s, subject).rooms.flatMap(r => r.questions)) if (q.id) { seen.add(q.id); record(s, q.id, q.area, true, n); } finishSession(s, subject, subject + n); } };
const missing = seen => data.weeks.map((_, i) => i + 1).flatMap(w => ['han', 'num', 'think', 'eng'].flatMap(k => idsOf(data, k, w))).filter(id => !seen.has(id));
test('두 달 동안 모든 글자, 셈, 영어를 한 번 이상 만난다', () => { const seen = new Set(); playMonth(newState(), seen); assert.deepEqual(missing(seen), []); });
test('글자와 낱말은 그때까지 배운 자음·모음만 쓴다', () => {
  const known = new Set();
  for (const w of data.weeks) { w.han.letters.forEach(l => known.add(l)); for (const t of [...w.han.syllables, ...w.han.words.map(x => x[0])]) for (const ch of t) for (const j of jamo(ch)) assert.ok(known.has(j), `${t}: ${j}`); }
  assert.equal(known.size, 24);
});
test('같은 회차를 다시 열면 같은 문제가 나온다', () => {
  const s = newState(); for (const k in SUBJECTS) assert.deepEqual(buildSession(data, s, k), buildSession(data, s, k));
});
test('수만 3주차로 옮기면 수 문제만 바뀐다', () => {
  const s = newState(); s.weeks.num = 3; assert.ok(buildSession(data, s, 'num').rooms[0].questions.every(q => idsOf(data, 'num', 3).includes(q.id))); assert.equal(buildSession(data, s, 'han').rooms[0].questions[0].id, 'han/ㅏ');
});
test('덧셈 읽기에 조사가 맞는다', () => {
  const q = question(data, 'num/2+1', {rng: rngFrom(1)}); assert.deepEqual(q.tell, ['이 더하기 일은 삼!']); assert.deepEqual(question(data, 'num/5-2', {rng: rngFrom(1)}).tell, ['오 빼기 이는 삼!']);
});
test('21회차는 2개월 차 첫 글자로 시작하고, 마지막 주 영어는 배운 글자를 모두 다시 낸다', () => {
  const s = newState(), ids = k => buildSession(data, s, k).rooms.flatMap(r => r.questions).map(q => q.id);
  for (const k in SUBJECTS) for (let i = 0; i < 20; i++) finishSession(s, k, 'd' + i);
  assert.equal(ids('han')[0], 'han/ㅓ'); assert.equal(ids('num')[0], 'num/1+5'); assert.equal(ids('eng')[0], 'eng/J');
  const seen = new Set(); for (let i = 20; i < 40; i++) { if (i >= 35) ids('eng').forEach(id => seen.add(id)); finishSession(s, 'eng', 'd' + i); }
  assert.equal(seen.size, 18);
});
test('ㅛ ㅠ ㅡ 는 글자를 위아래로 붙인다', () => {
  for (const [t, stack] of [['요', true], ['유', true], ['스', true], ['여', false]]) assert.equal(question(data, 'han/' + t, {rng: rngFrom(1), mode: 'merge'}).stack, stack, t);
});
test('글자 소리는 따로 떼어 천천히 두 번 읽는다', () => {
  const slow = q => q.say.filter(p => p.slow).map(p => p.t);
  for (const k of ['가', '나', '다', '라', 'ㅏ', '나비']) assert.deepEqual(slow(question(data, `han/${k}`, {rng: rngFrom(1), week: 3})), k === 'ㅏ' ? ['아.', '아.'] : [`${k}.`, `${k}.`]);
  assert.deepEqual(slow(question(data, 'han/ㄱ', {rng: rngFrom(1), mode: 'trace'})), ['그.', '그.']);
});
test('글자 붙이기의 조각마다 맞는 소리가 있다', () => {
  const sounds = id => Object.fromEntries(question(data, id, {rng: rngFrom(1), mode: 'merge'}).cards.map(c => [c.face, c.sound.t]));
  assert.deepEqual(sounds('han/가'), {ㄱ: '그.', ㅏ: '아.'}); assert.deepEqual(sounds('han/나비'), {나: '나.', 비: '비.'});
  for (let w = 1; w <= data.weeks.length; w++) for (const id of idsOf(data, 'han', w)) { const q = question(data, id, {rng: rngFrom(1), mode: 'merge'}); if (q.type === 'merge') assert.ok(q.cards.every(c => c.sound.t && c.sound.slow), id); }
});
// 열에 여덟을 맞히는 아이가 숫자 동굴을 to 회차까지 이어서 한다
const playNum = (s, to) => { const rng = rngFrom(100); while (s.quests.num.done < to) { const n = s.quests.num.done + 1, ses = buildSession(data, s, 'num'); for (const q of [...ses.warm, ...ses.rooms.flatMap(r => r.questions)]) record(s, q.id, q.area, rng() < .8, n); finishSession(s, 'num', 'd' + n); } return s; };
const behind = s => Object.values(s.items).filter(it => !it.mastered && it.due <= s.quests.num.done + 1).length;
test('숫자 복습이 한 달 뒤에도 절반 넘게 밀리지 않는다', () => {
  const s = playNum(newState(), 20); assert.equal(Object.keys(s.items).length, 88); assert.ok(behind(s) <= 44, `밀림 ${behind(s)}`);
});
test('이미 많이 밀린 예전 기록도 10회차 안에 모두 차례가 온다', () => {
  const s = newState(); s.quests.num.done = 20; s.weeks.num = s.weeks.think = 4;
  for (const w of [1, 2, 3, 4]) for (const area of ['num', 'think']) for (const id of idsOf(data, area, w)) s.items[id] = {area, step: 0, due: w * 5, wrong: 0, last: w * 5 - 1, mastered: false};
  const kept = Object.keys(s.items); assert.equal(behind(s), kept.length); playNum(s, 30);
  assert.deepEqual(Object.keys(s.items).filter(id => kept.includes(id)), kept);
  assert.deepEqual(Object.entries(s.items).filter(([, it]) => it.due <= 20).map(([id]) => id), []); // 밀려 있던 문제가 모두 한 번은 차례를 받았다
});
test('잔치를 하던 예전 기록을 옮겨 2개월 차를 마쳐도 숫자 복습이 절반 넘게 밀리지 않는다', () => {
  // 2개월 차가 없던 앱에서 26회차까지 한 기록: 20회차 뒤에는 4주차에 머물며 회차만 올랐다
  const old = {...playNum(newState(), 20), name: '서아'}; old.quests.num.done = 26; old.weeks.num = old.weeks.think = 4; for (const it of Object.values(old.items)) it.due += 6;
  const s = clean(JSON.parse(JSON.stringify(old))), before = Object.keys(s.items);
  assert.equal(s.quests.num.done, 20); assert.equal(buildSession(data, s, 'num').rooms[0].questions[0].id, 'num/1+5');
  playNum(s, 40); assert.ok(before.every(id => id in s.items)); assert.equal(Object.keys(s.items).length, 88 + 84);
  assert.ok(behind(s) <= 86, `밀림 ${behind(s)}`);
});
test('집 모험은 주마다 하나, 세 단계이고 빈칸이 없다', () => {
  for (const {home: h} of data.weeks.slice(0, HOME_WEEKS)) { assert.ok(h.title && h.need && h.say && h.tip && h.more); assert.equal(h.steps.length, 3); for (const t of h.steps) assert.ok(t.pic.length && t.pic.every(Boolean) && t.name && t.say); }
});
