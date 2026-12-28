// 학습 내용(JSON)에서 회차와 문제를 만든다. 화면과 무관한 계산만 둔다.
import {pickReviews, weakest, slotOf, weekOf, josa, TOTAL} from './rules.js';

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
const COUNT = ['영', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
const READ = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구', '십'];
const en = t => ({t, lang: 'en-US'});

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
    if (mode === 'trace') return {...q, type: 'trace', glyph: key, say: [vowel ? `${name}! 손가락으로 따라 써 봐.` : `${josa(name, '이야', '야')}. ${sound}, ${sound}. 손가락으로 따라 써 봐.`]};
    return {...q, type: 'pick', hide: true, answer: key, options: options(key, pool(data, kind), choices, rng, week, data, kind), say: [`${josa(name, '을', '를')} 찾아봐.`]};
  }
  if (mode === 'merge') {
    const parts = kind === 'syllables' ? jamo(key) : [...key];
    if (parts.length > 1) return {...q, type: 'merge', parts, stack: kind === 'syllables' && 'ㅗㅜ'.includes(parts[1]), result: key, pic: kind === 'words' ? picture(data, key) : '',
      cards: shuffle(parts.map((face, slot) => ({face, slot})), rng), say: [kind === 'syllables' ? '글자 두 개를 붙여서 소리를 만들어 볼까?' : '글자를 차례대로 붙여서 낱말을 만들어 볼까?'], tell: [`${key}!`]};
  }
  const opts = options(key, pool(data, kind), choices, rng, week, data, kind);
  if (kind === 'words' && rng() < .5) return {...q, type: 'pick', show: key, answer: picture(data, key), options: opts.map(w => picture(data, w)), say: [`${key}. 그림을 찾아봐.`], hide: true};
  return {...q, type: 'pick', hide: true, answer: key, options: opts, say: [`${key}. 이 글자를 찾아봐.`]};
}

export const idsOf = (data, area, week) => {
  const w = data.weeks[week - 1];
  if (area === 'han') return [...w.han.letters, ...w.han.syllables, ...w.han.words.map(x => x[0])].map(k => `han/${k}`);
  if (area === 'num') return w.num.map(k => `num/${k}`);
  if (area === 'eng') return w.eng.map(k => `eng/${k}`);
  return w.think.map((_, i) => `think/${week}-${i}`);
};
const take = (list, from, n) => Array.from({length: n}, (_, i) => list[(from + i) % list.length]);
const TITLE = {han: '한글 방', num: '숫자 방', think: '생각 방', eng: '영어 방'}, SIGN = {han: '가 나', num: '1 2 3', think: '● ■ ●', eng: 'A B C'};

export function buildSession(data, state) {
  const n = state.done + 1, slot = slotOf(n), week = weekOf(n), info = data.weeks[week - 1], rng = rngFrom(n);
  const ask = (area, id, mode) => question(data, id, {choices: state.choices[area], rng, week: state.weeks[area], mode});
  const room = (area, qs, more) => ({key: area, area, title: TITLE[area], sign: SIGN[area], questions: qs, ...more});
  const base = {n, week, theme: info.theme, place: info.place, quest: info.quest};
  const warm = pickReviews(state, n).map(id => ask(id.split('/')[0], id));

  if (n > TOTAL) { // 친구들의 잔치: 덜 익힌 것 위주
    const feast = areas => room(areas[0], weakest(state, areas, 5).map(id => ask(id.split('/')[0], id, id.startsWith('han') && rng() < .4 ? 'merge' : undefined)));
    return {...base, feast: true, theme: '친구들의 잔치', quest: '친구가 된 도깨비들이 잔치를 연대. 놀러 가자!', warm: [], rooms: [feast(['han']), feast(['num']), feast(['eng', 'think'])]};
  }
  const W = state.weeks, hanW = data.weeks[W.han - 1].han, [L0, L1, L2] = hanW.letters.map(l => `han/${l}`);
  const joined = [...hanW.syllables, ...hanW.words.map(x => x[0])].map(k => `han/${k}`), num = idsOf(data, 'num', W.num), think = idsOf(data, 'think', W.think), eng = idsOf(data, 'eng', W.eng);
  const mix = (list, k, seed) => { const s = shuffle(list, rngFrom(seed)); return take(s, 0, k); };

  const han = {
    1: () => [ask('han', L0, 'trace'), ask('han', L0), ask('han', L1, 'trace'), ask('han', L1), ask('han', L0)],
    2: () => [ask('han', L2, 'trace'), ask('han', L2), ask('han', L1, 'trace'), ask('han', L1), ask('han', L2)],
    // 낱말을 꼭 만나도록 뒤에서부터 다섯 개, 모자라면 합치기와 고르기를 번갈아
    3: () => joined.length >= 5 ? joined.slice(-5).map(id => ask('han', id, 'merge')) : take(joined, 0, 5).map((id, i) => ask('han', id, i < joined.length || i === 4 ? 'merge' : undefined)),
    // 3회차에 못 만난 글자를 먼저 내고 나머지를 섞는다
    4: () => { const left = joined.slice(0, -5); return [...left, ...mix([L0, L1, L2, ...joined.slice(-5)], 5 - left.length, n)].map((id, i) => ask('han', id, i % 2 ? 'merge' : undefined)); }
  };
  const nums = {
    1: () => n === 1 ? [ask('num', 'num/c3'), ask('num', 'num/c5'), ...num.slice(0, 3).map(id => ask('num', id))] : num.slice(0, 5).map(id => ask('num', id)),
    2: () => take(num, n === 2 ? 3 : 5, 5).map(id => ask('num', id)), 3: () => take(num, num.length - 5, 5).map(id => ask('num', id)), 4: () => mix(num, 5, n).map(id => ask('num', id))
  };
  const engs = () => {
    const c = W.eng === 4 ? take(eng, slot === 2 ? 0 : 5, 5) : null; // 4주차는 A~I 다시 찾기
    if (c) return c.map(id => ask('eng', id));
    const [a, b, d] = eng;
    return slot === 2 ? [ask('eng', a, 'trace'), ask('eng', a), ask('eng', b, 'trace'), ask('eng', b), ask('eng', a)] : [ask('eng', d, 'trace'), ask('eng', d), ask('eng', a), ask('eng', b), ask('eng', d)];
  };
  const thinks = () => take(think, slot === 1 ? 0 : 5, 5).map(id => ask('think', id));

  if (slot < 5) return {...base, memory: slot === 4, warm, rooms: [room('han', han[slot]()), room('num', nums[slot]()), slot % 2 ? room('think', thinks()) : room('eng', engs())]};
  const boss = [mix(joined, 1, n)[0], ...mix(num, 2, n), mix(think, 1, n)[0], mix(eng, 1, n)[0]];
  return {...base, warm, rooms: [
    {key: 'story', title: '이야기 방', sign: '📖', story: info.story, questions: info.story.quiz.map(q => ({type: 'pick', answer: q.options[0], options: shuffle(q.options, rng), say: [q.say]}))},
    {key: 'say', title: '말하기 방', sign: '🎤', questions: info.say.map(t => ({type: 'say', text: t, say: ['잘 듣고 따라 말해 봐.', t]}))},
    {key: 'boss', boss: true, title: '대장 도깨비', sign: '👑', questions: boss.map(id => ask(id.split('/')[0], id))}]};
}
