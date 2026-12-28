// 학습 내용(JSON)에서 회차와 문제를 만든다. 화면과 무관한 계산만 둔다.
import {pickReviews, weakest, slotOf, weekOf, josa, TOTAL, SUBJECTS} from './rules.js';

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
export const jamo = ch => { const k = ch.charCodeAt(0) - 0xAC00; return [CHO[Math.floor(k / 588)], JUNG[Math.floor(k % 588 / 28)]]; };

// 같은 회차를 다시 열어도 같은 문제가 나오도록 씨앗이 있는 난수를 쓴다
export function rngFrom(seed) {
  let a = seed * 2654435761 >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// 달마다 나눈 학습 내용을 배우는 순서대로 하나로 잇는다. 2개월 차 첫 주는 5주차가 된다
export const joinMonths = months => ({
  weeks: months.flatMap(m => m.weeks), things: months.flatMap(m => m.things ?? []),
  letters: Object.assign({}, ...months.map(m => m.letters)), english: Object.assign({}, ...months.map(m => m.english))
});
const COUNT = ['영', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
const READ = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구', '십'];
const en = t => ({t, lang: 'en-US'});
// 글자 소리는 다른 말에 묻히지 않게 따로 떼어 천천히 읽는다
const slow = t => ({t: `${t}.`, slow: true}), twice = t => [slow(t), slow(t)];

// 배운 순서대로 늘어놓은 모든 낱말과 글자. 보기의 오답은 먼저 배운 것에서 고른다
const pool = (data, kind) => [...new Set(data.weeks.flatMap(w => kind === 'eng' ? w.eng : kind === 'words' ? w.han.words.map(x => x[0]) : w.han[kind]))];
const kindOf = (data, v) => ['letters', 'syllables', 'words'].find(k => pool(data, k).includes(v));
const picture = (data, word) => data.weeks.flatMap(w => w.han.words).find(x => x[0] === word)[1];

function options(answer, all, count, rng, week, data, kind) {
  const known = data.weeks.slice(0, week).flatMap(w => kind === 'eng' ? w.eng : kind === 'words' ? w.han.words.map(x => x[0]) : w.han[kind]);
  const near = shuffle([...new Set(known)].filter(v => v !== answer), rng), rest = all.filter(v => v !== answer && !near.includes(v));
  return shuffle([answer, ...[...near, ...rest].slice(0, count - 1)], rng);
}
function numbers(answer, count, rng) {
  const near = [answer - 1, answer + 1, answer + 2, answer - 2, answer + 3].filter(v => v > 0 && v <= 10);
  return shuffle([answer, ...near.slice(0, count - 1)], rng);
}

/* 항목 이름(id): han/ㄱ, han/나비, num/2+1, num/c3(세기), think/주차-번호, eng/A
   mode: trace(따라 쓰기) | merge(합치기) | 없으면 고르기 */
export function question(data, id, {choices = 3, rng, week = 1, mode} = {}) {
  const [area, key] = id.split('/'), q = {id, area};
  if (area === 'num') {
    const [thing, name] = data.things[Math.floor(rng() * data.things.length)];
    if (key[0] === 'c') { const n = +key.slice(1); return {...q, type: 'count', n, thing, say: [`${name} ${COUNT[n]} 개를 바구니에 담아 줘.`]}; }
    const op = key.includes('+') ? '+' : '-', [a, b] = key.split(op).map(Number), answer = op === '+' ? a + b : a - b;
    return {...q, type: 'math', op, a, b, answer, thing, options: numbers(answer, choices, rng),
      say: [op === '+' ? `${name} ${COUNT[a]} 개가 있는데, ${COUNT[b]} 개가 더 왔어. 하나로 모아 볼까?` : `${name} ${COUNT[a]} 개가 있는데, 도깨비가 ${COUNT[b]} 개를 달래. ${COUNT[b]} 개를 줘 볼까?`],
      ask: [op === '+' ? '모두 몇 개일까?' : '몇 개가 남았을까?'],
      tell: [`${READ[a]} ${op === '+' ? '더하기' : '빼기'} ${josa(READ[b], '은', '는')} ${READ[answer]}!`]};
  }
  if (area === 'think') {
    const [w, i] = key.split('-').map(Number), t = data.weeks[w - 1].think[i];
    if (t.sort) return {...q, type: 'sort', bins: t.sort, cards: shuffle(t.sort.flatMap((b, bin) => b.cards.map(face => ({face, bin}))), rng), say: [t.say]};
    if (t.order) return {...q, type: 'order', answer: t.order, cards: shuffle(t.order, rng), say: ['먼저 일어난 일부터 차례대로 눌러 봐.'], tell: [t.tip]};
    const others = [...new Set(t.seq)].filter(v => v !== t.next), extra = ['🍄', '🎵', '🧩'].slice(0, Math.max(0, choices - 1 - others.length));
    return {...q, type: 'pick', seq: t.seq, answer: t.next, options: shuffle([t.next, ...others, ...extra], rng), say: ['차례대로 놓여 있어. 다음에는 뭐가 올까?']};
  }
  if (area === 'eng') {
    const [word, pic] = data.english[key];
    if (mode === 'trace') return {...q, type: 'trace', glyph: key, pic, say: [en(key), en(word), '손가락으로 따라 써 봐.']};
    if (rng() < .5) {
      const letters = options(key, pool(data, 'eng'), choices, rng, week, data, 'eng');
      return {...q, type: 'pick', show: key, answer: pic, options: letters.map(l => data.english[l][1]), say: [en(`${key}, ${word}.`), '그림을 찾아봐.']};
    }
    return {...q, type: 'pick', hide: true, answer: key, options: options(key, pool(data, 'eng'), choices, rng, week, data, 'eng'), say: [en(key), '이 소리가 나는 글자를 찾아봐.']};
  }
  // 한글
  const kind = kindOf(data, key);
  if (kind === 'letters') {
    const [name, sound] = data.letters[key], vowel = JUNG.includes(key);
    if (mode === 'trace') return {...q, type: 'trace', glyph: key, say: [...(vowel ? [] : [`${josa(name, '이야', '야')}.`]), ...twice(sound), '손가락으로 따라 써 봐.']};
    return {...q, type: 'pick', hide: true, answer: key, options: options(key, pool(data, kind), choices, rng, week, data, kind), say: vowel ? [...twice(sound), '이 글자를 찾아봐.'] : [`${josa(name, '을', '를')} 찾아봐.`]};
  }
  if (mode === 'merge') {
    const parts = kind === 'syllables' ? jamo(key) : [...key];
    if (parts.length > 1) return {...q, type: 'merge', parts, stack: kind === 'syllables' && 'ㅗㅛㅜㅠㅡ'.includes(parts[1]), result: key, pic: kind === 'words' ? picture(data, key) : '',
      cards: shuffle(parts.map((face, slot) => ({face, slot, sound: slow(kind === 'syllables' ? data.letters[face][1] : face)})), rng), say: [kind === 'syllables' ? '글자 두 개를 붙여서 소리를 만들어 볼까?' : '글자를 차례대로 붙여서 낱말을 만들어 볼까?'], tell: twice(key)};
  }
  const opts = options(key, pool(data, kind), choices, rng, week, data, kind);
  if (kind === 'words' && rng() < .5) return {...q, type: 'pick', show: key, answer: picture(data, key), options: opts.map(w => picture(data, w)), say: [...twice(key), '그림을 찾아봐.'], hide: true};
  return {...q, type: 'pick', hide: true, answer: key, options: opts, say: [...twice(key), '이 글자를 찾아봐.']};
}

export const idsOf = (data, area, week) => {
  const w = data.weeks[week - 1];
  if (area === 'han') return [...w.han.letters, ...w.han.syllables, ...w.han.words.map(x => x[0])].map(k => `han/${k}`);
  if (area === 'num') return w.num.map(k => `num/${k}`);
  if (area === 'eng') return w.eng.map(k => `eng/${k}`);
  return w.think.map((_, i) => `think/${week}-${i}`);
};
const take = (list, from, n) => Array.from({length: n}, (_, i) => list[(from + i) % list.length]);

// 과목마다 가는 곳. ground 는 배경 번호(1 숲, 2 바닷가, 3 동굴, 4 구름성)
export const PLACE = {
  han: {name: '한글 숲', sign: '한글', title: '한글 방', second: 'story', ground: 1},
  num: {name: '숫자 동굴', sign: '숫자', title: '숫자 방', second: 'think', ground: 3},
  eng: {name: '영어 바다', sign: '영어', title: '영어 방', second: 'say', ground: 2}
};
const CASTLE = {name: '구름성', ground: 4}; // 다섯 번째 퀘스트마다 대장 도깨비가 기다린다

// 한글 한 주: 1·2회차 글자, 3회차 합치기, 4회차 섞어서, 5회차 이야기와 말하기와 대장
function hanQuestions(data, week, slot, n, ask) {
  const w = data.weeks[week - 1].han, letters = w.letters.map(l => `han/${l}`), [a, b, c] = letters;
  const joined = [...w.syllables, ...w.words.map(x => x[0])].map(k => `han/${k}`), rest = joined.slice(0, -5);
  if (slot === 1) return [ask(a, 'trace'), ask(a), ask(b, 'trace'), ask(b), ask(a)];
  if (slot === 2) return [ask(c, 'trace'), ask(c), ask(b, 'trace'), ask(b), ask(c)];
  // 낱말을 꼭 만나도록 뒤에서부터 다섯 개, 모자라면 합치기와 고르기를 번갈아
  if (slot === 3) return joined.length >= 5 ? joined.slice(-5).map(id => ask(id, 'merge')) : take(joined, 0, 5).map((id, i) => ask(id, i < joined.length || i === 4 ? 'merge' : undefined));
  // 3회차에 못 만난 글자를 먼저 내고 나머지를 섞는다
  if (slot === 4) return [...rest, ...shuffle([...letters, ...joined.slice(-5)], rngFrom(n)).slice(0, 5 - rest.length)].map((id, i) => ask(id, i % 2 ? 'merge' : undefined));
  return take(shuffle(joined, rngFrom(n)), 0, 2).map(id => ask(id, 'merge'));
}
// 숫자는 날마다 셈 3개와 생각 2개
function numQuestions(data, weeks, slot, ask) {
  const sums = [...(weeks.num === 1 ? ['num/c3', 'num/c5'] : []), ...idsOf(data, 'num', weeks.num)];
  return [...take(sums, (slot - 1) * 3, 3), ...take(idsOf(data, 'think', weeks.think), (slot - 1) * 2, 2)].map(id => ask(id));
}
// 영어는 한 주에 글자 3개. 달마다 마지막 주는 그동안 배운 글자를 다시 찾는다
function engQuestions(data, week, slot, ask) {
  const ids = idsOf(data, 'eng', week), [a, b, c] = ids;
  if (week % 4 === 0 || slot > 3) return take(ids, (slot - 1) * 5, 5).map(id => ask(id));
  if (slot === 1) return [ask(a, 'trace'), ask(a), ask(b, 'trace'), ask(b), ask(a)];
  if (slot === 2) return [ask(b, 'trace'), ask(b), ask(a), ask(c, 'trace'), ask(c)];
  return [ask(c, 'trace'), ask(c), ask(b), ask(c), ask(a)];
}

// 과목 하나의 다음 회차. 방은 둘(문제 3개 + 2개), 한글 5회차만 이야기·말하기·대장 셋이다
export function buildSession(data, state, subject) {
  const n = state.quests[subject].done + 1, slot = slotOf(n), info = data.weeks[weekOf(n) - 1], areas = SUBJECTS[subject], place = PLACE[subject], feast = n > TOTAL;
  const rng = rngFrom(n), ask = (id, mode) => { const area = id.split('/')[0]; return question(data, id, {choices: state.choices[area], rng, week: state.weeks[area], mode}); };
  const boss = questions => ({key: 'boss', boss: true, title: '대장 도깨비', sign: '👑', questions});
  const base = {subject, n, feast, place: slot === 5 && !feast ? CASTLE : place, warm: feast ? [] : pickReviews(state, n, areas).map(id => ask(id))};
  const questions = feast ? weakest(state, n, areas, 5).map(id => ask(id, id.startsWith('han') && rng() < .4 ? 'merge' : undefined)) // 친구들의 잔치: 덜 익힌 것 위주
    : subject === 'han' ? hanQuestions(data, state.weeks.han, slot, n, ask) : subject === 'num' ? numQuestions(data, state.weeks, slot, ask) : engQuestions(data, state.weeks.eng, slot, ask);

  if (subject === 'han' && slot === 5 && !feast) return {...base, rooms: [
    {key: 'story', title: '이야기 방', sign: '📖', story: info.story, questions: info.story.quiz.map(q => ({type: 'pick', answer: q.options[0], options: shuffle(q.options, rng), say: [q.say]}))},
    {key: 'say', title: '말하기 방', sign: '🎤', questions: info.say.map(t => ({type: 'say', text: t, say: ['잘 듣고 따라 말해 봐.', t]}))},
    boss(questions)]};
  const second = {key: place.second, title: subject === 'num' ? '생각 방' : '별 방', sign: subject === 'num' ? '생각' : '★', questions: questions.slice(3)};
  return {...base, rooms: [{key: subject, title: place.title, sign: place.sign, questions: questions.slice(0, 3)}, slot === 5 && !feast ? boss(second.questions) : second]};
}
