import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildSession, joinMonths, jamo, batchim, heard, count, read, idsOf, question, rngFrom, labelOf} from '../js/lesson.js';
import {newState, record, finishSession, SUBJECTS, PACKS, TOTAL, HOMES, replayOf, matchRooms, learned} from '../js/rules.js';
import {hasStrokes} from '../js/strokes.js';
import {clean} from '../js/store.js';
const data = joinMonths(Array.from({length: PACKS}, (_, i) => i + 1).map(m => JSON.parse(readFileSync(new URL(`../data/month${m}.json`, import.meta.url)))));

function check(q) {
  assert.ok(q.say.length && q.say.every(Boolean));
  if (q.options) { assert.ok(q.options.includes(q.answer), JSON.stringify(q)); assert.equal(new Set(q.options).size, q.options.length); assert.ok(q.options.length >= 2 && q.options.length <= 4); assert.ok(q.options.every(o => o !== undefined)); }
  if (q.type === 'trace') assert.ok(hasStrokes(q.glyph), q.glyph);
  if (q.type === 'write') assert.ok([...q.text].every(c => c === ' ' || hasStrokes(c)), q.text);
  if (q.type === 'merge') { assert.ok(q.parts.length >= 2, q.id); assert.ok(q.cards.every(c => c.sound.t && c.sound.slow), q.id); assert.deepEqual(q.cards.map(c => c.face).sort(), [...q.parts].sort()); }
  assert.ok(![...q.say, ...(q.tell ?? [])].some(p => /undefined|NaN/.test(p.t ?? p)), JSON.stringify(q));
  if (q.type === 'math') { assert.equal(q.answer, q.op === '+' ? q.a + q.b : q.a - q.b); assert.ok(q.answer >= 1 && q.answer <= 10 && q.a <= 10); }
}
test('과목마다 260회차와 잔치까지 만들어지고 정답이 보기에 있다', () => {
  for (const subject in SUBJECTS) for (const luck of [1, .5, 0]) for (const c of [2, 3, 4]) {
    const s = newState(), rng = rngFrom(7);
    for (let n = 1; n <= TOTAL + 3; n++) {
      for (const k in s.choices) s.choices[k] = c;
      const ses = buildSession(data, s, subject), story = subject === 'han' && n % 5 === 0 && n <= TOTAL;
      assert.deepEqual(ses.rooms.map(r => r.questions.length), story ? [2, 3, 2] : [3, 2], `${subject} ${n}`);
      assert.equal(ses.rooms.some(r => r.boss), n % 5 === 0 && n <= TOTAL); assert.ok(ses.warm.length <= 2); if (n === 1) assert.equal(ses.warm.length, 0);
      for (const q of [...ses.warm, ...ses.rooms.flatMap(r => r.questions)]) { check(q); if (q.id) { assert.ok(SUBJECTS[subject].includes(q.area)); record(s, q.id, q.area, rng() < luck, n); } }
      finishSession(s, subject, 'd' + n);
    }
  }
});
const playMonth = (s, seen) => { for (const subject in SUBJECTS) while (s.quests[subject].done < TOTAL) { const n = s.quests[subject].done + 1; for (const q of buildSession(data, s, subject).rooms.flatMap(r => r.questions)) if (q.id) { seen.add(q.id); record(s, q.id, q.area, true, n); } finishSession(s, subject, subject + n); } };
const missing = seen => data.weeks.map((_, i) => i + 1).flatMap(w => ['han', 'num', 'think', 'eng'].flatMap(k => idsOf(data, k, w))).filter(id => !seen.has(id));
test('입학 전까지 모든 글자, 셈, 영어를 한 번 이상 만난다', () => { const seen = new Set(); playMonth(newState(), seen); assert.deepEqual(missing(seen), []); });
test('글자와 낱말은 그때까지 배운 자음·모음만 쓴다', () => {
  const known = new Set();
  for (const w of data.weeks) {
    w.han.letters.forEach(l => known.add(l)); [...(w.han.batchim ?? '')].forEach(l => known.add('받침' + l));
    const texts = [...w.han.syllables, ...w.han.words.map(x => x[0]), ...(w.han.lines ?? []).map(x => x[0]), ...(w.han.texts ?? []).flatMap(t => [t.title, t.text]), ...(w.han.write ?? [])];
    for (const t of texts) for (const ch of t.replace(/[^가-힣]/g, '')) for (const j of [...jamo(ch), ...(batchim(ch) ? ['받침' + batchim(ch)] : [])]) assert.ok(known.has(j), `${w.theme} / ${t}: ${j}`);
  }
  for (const j of 'ㅐㅔㄲㄸㅃㅆㅉㅘㅝㅚㅟㅢㅖ') assert.ok(known.has(j), j);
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
  for (const {home: h} of data.weeks.slice(0, 4)) { assert.ok(h.title && h.need && h.say && h.tip && h.more); assert.equal(h.steps.length, 3); for (const t of h.steps) assert.ok(t.pic.length && t.pic.every(Boolean) && t.name && t.say); }
});

test('낱말, 문장, 영어의 그림은 저마다 달라서 답이 둘이 되지 않는다', () => {
  for (const kind of ['words', 'lines']) { const l = data.weeks.flatMap(w => w.han[kind] ?? []), t = l.map(x => x[0]), p = l.map(x => x[1]); for (const a of [t, p]) assert.deepEqual(a.filter((x, i) => a.indexOf(x) !== i), []); }
  for (const f of [k => !/ |[.!?]$/.test(k) && k.length > 1, k => / |[.!?]$/.test(k)]) { const p = Object.entries(data.english).filter(([k]) => f(k)).map(([, v]) => v[1]); assert.deepEqual(p.filter((x, i) => p.indexOf(x) !== i), []); }
});
test('소리가 같은 글자는 함께 보기에 나오지 않는다', () => {
  assert.equal(heard('개'), heard('게')); assert.equal(heard('낮'), heard('낫')); assert.notEqual(heard('가'), heard('개'));
  for (const id of ['han/개', 'han/게', 'han/ㅐ', 'han/낮', 'han/예']) for (let i = 1; i < 60; i++) { const q = question(data, id, {rng: rngFrom(i), week: 52, choices: 4}); if (/[가-힣ㄱ-ㅣ]/.test(q.answer)) assert.equal(new Set(q.options.map(heard)).size, 4, q.options.join()); }
});
test('받침이 있는 글자는 받침 없는 글자 아래에 받침을 붙인다', () => {
  const q = question(data, 'han/공', {rng: rngFrom(1), mode: 'merge'}); assert.deepEqual(q.parts, ['고', 'ㅇ']); assert.ok(q.stack); assert.deepEqual(q.cards.map(c => c.sound.t).sort(), ['고.', '이응.']);
  assert.deepEqual(question(data, 'han/사과', {rng: rngFrom(1), mode: 'merge'}).parts, ['사', '과']);
});
test('100까지 읽고, 놀이마다 답이 맞다', () => {
  assert.deepEqual([1, 10, 13, 20, 21, 34, 99, 100].map(n => `${count(n)}/${read(n)}`), ['한/일', '열/십', '열세/십삼', '스무/이십', '스물한/이십일', '서른네/삼십사', '아흔아홉/구십구', '백/백']);
  const a = (id, seed = 1) => question(data, 'num/' + id, {rng: rngFrom(seed)}).answer;
  assert.deepEqual(['t34', 'u19', 'd20', 's10=4', 'q12', 'r3+4', 'w5+3', 'w9-4'].map(id => a(id)), ['34', '20', '19', '6', '12', '4', '8', '5']);
  for (let i = 1; i < 20; i++) { const q = question(data, 'num/v13:17', {rng: rngFrom(i)}); assert.equal(q.answer, q.say[0].includes('큰') ? '17' : '13'); const h = question(data, 'num/h3h', {rng: rngFrom(i)}); assert.ok(h.answer === '3시 30분' || h.answer.clock === 3 && h.answer.half); }
});
test('생각 놀이: 정답이 하나이고 섞어 세기의 개수가 맞다', () => {
  for (const w of data.weeks) for (const t of w.think) {
    if (t.pick) assert.equal(new Set(t.pick.map(x => JSON.stringify(x))).size, t.pick.length);
    if (t.show?.target) assert.equal(t.pick[0], `${t.show.mixes[0].filter(x => x === t.show.target).length}개`);
    if (t.pick?.[0].bar) { const b = t.pick.map(x => x.bar); assert.equal(b[0], t.say.includes('긴') ? Math.max(...b) : Math.min(...b)); }
    if (t.seq && t.seq.length >= 5) { const all = [...t.seq, t.next], p = [2, 3, 4].find(p => all.every((x, i) => i < p || x === all[i - p])); assert.ok(p, all.join('')); }
  }
});
test('내 이름은 한글 이름이면 이름을, 아니면 나를 쓴다', () => {
  const q = name => question(data, 'han/쓰기:내 이름', {rng: rngFrom(1), name}); assert.equal(q('서아').text, '서아'); assert.equal(q('Leo').text, '나'); assert.ok(q('서아').free);
});
test('다음 묶음이 열리기 전에는 배운 것만 복습하고 배울 차례는 그대로다', () => {
  const s = newState(); for (const k in SUBJECTS) for (let i = 0; i < 40; i++) { for (const q of buildSession(data, s, k).rooms.flatMap(r => r.questions)) if (q.id && !q.free) record(s, q.id, q.area, true, i + 1); finishSession(s, k, 'd' + i); }
  const known = new Set(Object.keys(s.items));
  for (let i = 0; i < 12; i++) for (const k in SUBJECTS) {
    const ses = buildSession(data, s, k, true); assert.ok(ses.feast);
    for (const q of ses.rooms.flatMap(r => r.questions)) { check(q); assert.ok(known.has(q.id), q.id); if (k === 'han' && q.options) for (const o of q.options) if (/[ㅐㅔ가-힣]/.test(o)) assert.ok(![...o].some(c => c === 'ㅐ' || c === 'ㅔ' || /[가-힣]/.test(c) && 'ㅐㅔ'.includes(jamo(c)[1])), o); record(s, q.id, q.area, true, ses.n); }
    finishSession(s, k, 'f' + i, true);
  }
  assert.equal(s.weeks.han, 9); assert.equal(buildSession(data, s, 'han').rooms[0].questions[0].id, 'han/ㅐ'); assert.equal(buildSession(data, s, 'han').n, 53);
});
test('집 모험 16개가 빠짐없이 있고, 부모 화면의 이름이 비지 않는다', () => {
  assert.equal(data.homes.length, HOMES); for (const h of data.homes) { assert.equal(h.steps.length, 3); assert.ok(h.title && h.need && h.say && h.tip && h.more && h.steps.every(t => t.pic.length && t.name && t.say)); }
  for (let w = 1; w <= data.weeks.length; w++) for (const a of ['han', 'num', 'eng']) for (const id of idsOf(data, a, w)) assert.ok(labelOf(id) && !/undefined|NaN/.test(labelOf(id)), id);
  assert.deepEqual(['num/c13', 'num/h3h', 'num/6-2', 'num/v13:17', 'eng/^bear', 'han/글:수박'].map(labelOf), ['13개 세기', '3시 30분 시계', '6−2', '13과 17 비교', 'bear 첫소리', '글: 수박']);
});
test('오늘 마친 회차를 다시 열면 같은 문제가 나오고 진짜 기록은 그대로다', () => {
  const asked = s => s.rooms.map(r => [r.key, r.questions.map(q => q.id ?? q.text ?? q.say[0])]);
  for (const subject of ['han', 'num', 'eng']) {
    const s = newState();
    for (let i = 1; i <= TOTAL; i++) {
      const first = buildSession(data, s, subject, false); finishSession(s, subject, 'd' + i, false);
      const before = structuredClone(s), r = replayOf(s, subject), again = buildSession(data, r.state, subject, r.feast, 2);
      assert.deepEqual(asked(again), asked(first), `${subject} ${i}`); assert.deepEqual(again.warm, []); assert.deepEqual(s, before);
    }
  }
  // 잔치를 마친 날에는 잔치를 다시 한다
  const s = newState(); s.quests.han.done = 40; s.weeks.han = 9; record(s, 'han/ㄱ', 'han', true, 1); matchRooms(s, 'han', true); finishSession(s, 'han', 'd', true);
  const r = replayOf(s, 'han'), again = buildSession(data, r.state, 'han', r.feast, 1);
  assert.equal(again.feast, true); assert.equal(learned(r.state, 'han'), 40); assert.ok(again.rooms[0].questions.length);
});
test('영어 낱말이 있는 글자 문제는 앞에 아무 말도 붙이지 않고 낱말부터 읽는다', () => {
  for (const [L, [word, pic]] of Object.entries(data.english).filter(([k]) => /^[A-Z]$/.test(k))) for (const key of [L, L.toLowerCase()]) {
    assert.deepEqual(question(data, `eng/${key}`, {rng: rngFrom(1), mode: 'trace'}).say, [{t: word, lang: 'en-US'}, '손가락으로 따라 써 봐.']);
    const asks = Array.from({length: 30}, (_, i) => question(data, `eng/${key}`, {rng: rngFrom(i + 1), week: 8})).filter(q => q.answer === pic);
    assert.ok(asks.length, key); for (const q of asks) assert.deepEqual(q.say, [{t: word, lang: 'en-US'}, '그림을 찾아봐.']);
  }
});
test('영어 음성에 대문자 하나만 넘기지 않는다 (아이패드가 capital 을 붙여 읽는다)', () => {
  let letters = 0;
  for (let w = 1; w <= data.weeks.length; w++) for (const id of idsOf(data, 'eng', w)) for (const mode of [undefined, 'trace']) for (let i = 1; i <= 12; i++) {
    const q = question(data, id, {rng: rngFrom(i), week: w, mode}); if (mode && !/^eng\/[A-Za-z]$/.test(id)) continue;
    for (const p of [...q.say, ...(q.tell ?? [])]) if (p.lang === 'en-US') { assert.doesNotMatch(p.t, /^[A-Z][.,]?$|^[A-Z], /, id); if (p.t.length === 1) { letters++; if (q.hide) assert.equal(p.t, q.answer.toLowerCase()); } }
  }
  assert.ok(letters);
});
