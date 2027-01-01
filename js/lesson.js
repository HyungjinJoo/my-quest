// 학습 내용(JSON)에서 회차와 문제를 만든다. 화면과 무관한 계산만 둔다.
import {pickReviews, weakest, slotOf, weekOf, josa, learned, TOTAL, SUBJECTS, NUM_KIND} from './rules.js';

const JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
export const jamo = ch => { const k = ch.charCodeAt(0) - 0xAC00; return [CHO[Math.floor(k / 588)], JUNG[Math.floor(k % 588 / 28)]]; };
// 받침. 없으면 빈 글자
export const batchim = ch => JONG[(ch.charCodeAt(0) - 0xAC00) % 28].trim();
const bare = ch => String.fromCharCode(ch.charCodeAt(0) - (ch.charCodeAt(0) - 0xAC00) % 28); // 받침을 뺀 글자
// 소리가 같은 글자(개·게, 낫·낮)를 같게 만든다. 소리만 듣고 고르는 문제에 함께 내지 않으려고 쓴다
const SAME = {ㅔ:'ㅐ', ㅖ:'ㅒ', ㅙ:'ㅚ', ㅞ:'ㅚ', ㅅ:'ㄷ', ㅆ:'ㄷ', ㅈ:'ㄷ', ㅊ:'ㄷ', ㅌ:'ㄷ', ㅎ:'ㄷ', ㅋ:'ㄱ', ㄲ:'ㄱ', ㅍ:'ㅂ'}, same = j => SAME[j] ?? j;
export const heard = t => [...t].map(ch => { if (!/[가-힣]/.test(ch)) return /[ㅏ-ㅣ]/.test(ch) ? same(ch) : ch; const [c, v] = jamo(ch); return c + same(v) + same(batchim(ch)); }).join('');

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
  letters: Object.assign({}, ...months.map(m => m.letters)), english: Object.assign({}, ...months.map(m => m.english)), rhymes: Object.assign({}, ...months.map(m => m.rhymes)),
  homes: months.flatMap(m => m.homes ?? m.weeks.map(w => w.home).filter(h => typeof h === 'object')) // 집에서 하는 모험
});
const ONES = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'], TENS = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'], DIGIT = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
// 개수로 읽기(열세 개)와 수로 읽기(십삼)
export const count = n => n === 0 ? '영' : n === 20 ? '스무' : n === 100 ? '백' : TENS[Math.floor(n / 10)] + ONES[n % 10];
export const read = n => n === 0 ? '영' : n === 100 ? '백' : (n < 10 ? '' : (n < 20 ? '' : DIGIT[Math.floor(n / 10)]) + '십') + DIGIT[n % 10];
// 아이폰·아이패드는 대문자 하나를 'capital A'처럼 읽는다. 글자 하나는 소문자로 넘겨 글자 이름만 들리게 한다
const en = t => ({t: /^[A-Z]$/.test(t) ? t.toLowerCase() : t, lang: 'en-US'});
// 글자 소리는 다른 말에 묻히지 않게 따로 떼어 천천히 읽는다
const slow = t => ({t: `${t}.`, slow: true}), twice = t => [slow(t), slow(t)];

// 배운 순서대로 늘어놓은 모든 낱말과 글자. 보기의 오답은 먼저 배운 것에서 고른다
const HAN = {letters: h => h.letters, syllables: h => h.syllables, words: h => h.words.map(x => x[0]), lines: h => (h.lines ?? []).map(x => x[0])};
// 영어는 대문자, 소문자, 낱말, 문장을 섞지 않는다. ^ 는 첫소리, ~ 는 소리가 닮은 낱말 문제다
const engKind = k => /^[A-Z]$/.test(k) ? 'upper' : /^[a-z]$/.test(k) ? 'lower' : k[0] === '^' ? 'first' : k[0] === '~' ? 'rhyme' : / |[.!?]$/.test(k) ? 'line' : 'word';
const itemsOf = (weeks, kind) => weeks.flatMap(w => HAN[kind] ? HAN[kind](w.han) : w.eng.filter(k => engKind(k) === kind));
const pool = (data, kind) => [...new Set(itemsOf(data.weeks, kind))];
const kindOf = (data, v) => ['letters', 'syllables', 'words', 'lines'].find(k => pool(data, k).includes(v));
const picture = (data, v) => data.weeks.flatMap(w => [...w.han.words, ...(w.han.lines ?? [])]).find(x => x[0] === v)[1];

function options(answer, kind, count, rng, week, data) {
  const ok = v => v !== answer && (!HAN[kind] || heard(v) !== heard(answer));
  const near = shuffle([...new Set(itemsOf(data.weeks.slice(0, week), kind))].filter(ok), rng), rest = pool(data, kind).filter(v => ok(v) && !near.includes(v));
  return shuffle([answer, ...[...near, ...rest].slice(0, count - 1)], rng);
}
function numbers(answer, count, rng, max = 10) {
  const near = [answer - 1, answer + 1, ...(max > 20 ? [answer + 10, answer - 10] : []), answer + 2, answer - 2, answer + 3, answer - 3].filter(v => v > 0 && v <= max);
  return shuffle([answer, ...near.slice(0, count - 1)], rng);
}

// 이야기 셈: 그림, 처음 있던 것, 더 오거나 떠난 것, 묻는 말
const TALES = {'+': [['🐦', a => `나무에 새 ${a} 마리가 앉아 있었어.`, b => `${b} 마리가 더 날아왔어.`, '모두 몇 마리일까?'], ['🚗', a => `주차장에 자동차 ${a} 대가 있었어.`, b => `${b} 대가 더 들어왔어.`, '모두 몇 대일까?'],
  ['🧒', a => `놀이터에 친구 ${a} 명이 있었어.`, b => `${b} 명이 더 놀러 왔어.`, '모두 몇 명일까?'], ['🌷', a => `꽃밭에 꽃 ${a} 송이가 피었어.`, b => `다음 날 ${b} 송이가 더 피었어.`, '모두 몇 송이일까?']],
'-': [['🐦', a => `나무에 새 ${a} 마리가 앉아 있었어.`, b => `${b} 마리가 날아갔어.`, '몇 마리가 남았을까?'], ['🚗', a => `주차장에 자동차 ${a} 대가 있었어.`, b => `${b} 대가 나갔어.`, '몇 대가 남았을까?'],
  ['🧒', a => `놀이터에 친구 ${a} 명이 있었어.`, b => `${b} 명이 집에 갔어.`, '몇 명이 남았을까?'], ['🍪', a => `접시에 쿠키 ${a} 개가 있었어.`, b => `${b} 개를 먹었어.`, '몇 개가 남았을까?']]};
const top = n => n <= 20 ? 20 : n <= 50 ? 50 : 100, clockText = (h, half) => `${h}시${half ? ' 30분' : ''}`;
// 셈 가운데 그림을 보고 고르는 놀이. key 의 첫 글자가 종류다 (rules.js 의 NUM_KIND)
function numPick(q, key, choices, rng) {
  const [a, b] = key.match(/\d+/g).map(Number), ask = (show, answer, max, say, tell) => ({...q, type: 'pick', show, answer: String(answer), options: numbers(answer, choices, rng, max).map(String), say, tell});
  switch (key[0]) {
    case 't': return ask({blocks: a}, a, top(a), [a > 10 ? '모두 몇 개일까? 열 개 묶음부터 세어 봐.' : '모두 몇 개일까?'], [`${count(a)} 개! ${read(a)}!`]);
    case 'u': return ask({blocks: a, name: true}, a + 1, top(a + 1), [`${read(a)}보다 하나 더 많은 수는 무엇일까?`], [`${read(a + 1)}!`]);
    case 'd': return ask({blocks: a, name: true}, a - 1, top(a), [`${read(a)}보다 하나 더 적은 수는 무엇일까?`], [`${read(a - 1)}!`]);
    case 's': return ask({whole: a, part: b}, a - b, 10, [`${count(a)} 개를 둘로 나눴어. 한쪽은 ${count(b)} 개야.`, '다른 쪽은 몇 개일까?'], [`${josa(read(a), '은', '는')} ${josa(read(b), '과', '와')} ${read(a - b)}!`]);
    case 'q': return {...ask(null, a, top(a + 1), ['수가 차례대로 놓여 있어. 빈칸에는 어떤 수가 올까?'], [`${read(a)}!`]), show: {hole: [a - 2, a - 1, a, a + 1].filter(v => v > 0).map(v => v === a ? '?' : String(v))}};
    case 'v': { const big = rng() < .5; return {...q, type: 'pick', answer: String(big ? Math.max(a, b) : Math.min(a, b)), options: [String(a), String(b)], say: [big ? '더 큰 수를 찾아봐.' : '더 작은 수를 찾아봐.']}; }
    case 'h': {
      const half = key.endsWith('h'), hours = [a, ...shuffle([1,2,3,4,5,6,7,8,9,10,11,12].filter(h => h !== a), rng).slice(0, choices - 1)], said = `${count(a)} 시${half ? ' 삼십 분' : ''}`;
      if (rng() < .5) return {...q, type: 'pick', show: {clock: a, half}, answer: clockText(a, half), options: shuffle(hours.map(h => clockText(h, half)), rng), say: ['몇 시일까? 짧은바늘부터 봐.'], tell: [`${said}!`]};
      const faces = hours.map(h => ({clock: h, half})); return {...q, type: 'pick', answer: faces[0], options: shuffle(faces, rng), say: [`${said}를 찾아봐.`.replace('분를', '분을')]};
    }
    case 'r': return {...ask({read: `${a} + ${b} = ${a + b}\n${a + b} − ${a} = ?`}, b, 10, [`${read(a)} 더하기 ${josa(read(b), '은', '는')} ${read(a + b)}.`, `그럼 ${read(a + b)} 빼기 ${josa(read(a), '은', '는')} 무엇일까?`], [`${read(b)}!`])};
    case 'w': { const op = key.includes('+') ? '+' : '-', [pic, first, then, last] = TALES[op][Math.floor(rng() * 4)], row = (n, off = 0) => Array.from({length: n}, (_, i) => i >= n - off ? `-${pic}` : pic);
      return ask({mixes: op === '+' ? [row(a), row(b)] : [row(a, b)]}, op === '+' ? a + b : a - b, 10, [first(count(a)), then(count(b)), last], [`${read(a)} ${op === '+' ? '더하기' : '빼기'} ${josa(read(b), '은', '는')} ${read(op === '+' ? a + b : a - b)}!`]); }
  }
}
// 띄어쓰기를 한 칸씩 틀리게 옮긴 문장들
function misspaced(line) {
  const words = line.split(' '), flat = words.join(''), cuts = []; let at = 0; for (const w of words.slice(0, -1)) cuts.push(at += w.length);
  const put = cs => [...flat].map((c, i) => (cs.includes(i) ? ' ' : '') + c).join('');
  return [...new Set([put(cuts.map(c => c + 1)), put(cuts.map(c => c - 1)), flat])].filter(t => t !== line && t.trim() === t);
}

/* 항목 이름(id): han/ㄱ, han/나비, han/소가 자요, han/글:제목, han/쓰기:나무, num/2+1, num/c3(세기), num/t13(종류+수), think/주차-번호, eng/A, eng/^bear(첫소리), eng/~cat(닮은 소리)
   mode: trace(따라 쓰기) | merge(합치기) | space(띄어 읽기) | 없으면 고르기. name 은 이름 쓰기에 쓴다 */
export function question(data, id, {choices = 3, rng, week = 1, mode, name = ''} = {}) {
  const [area, key] = id.split('/'), q = {id, area};
  if (area === 'num') {
    const [thing, name] = data.things[Math.floor(rng() * data.things.length)];
    if (key[0] === 'c') { const n = +key.slice(1); return {...q, type: 'count', n, thing, say: [`${name} ${count(n)} 개를 바구니에 담아 줘.`]}; }
    if (/[a-z]/.test(key[0])) return numPick(q, key, choices, rng);
    const op = key.includes('+') ? '+' : '-', [a, b] = key.split(op).map(Number), answer = op === '+' ? a + b : a - b;
    return {...q, type: 'math', op, a, b, answer, thing, options: numbers(answer, choices, rng),
      say: [op === '+' ? `${name} ${count(a)} 개가 있는데, ${count(b)} 개가 더 왔어. 하나로 모아 볼까?` : `${name} ${count(a)} 개가 있는데, 도깨비가 ${count(b)} 개를 달래. ${count(b)} 개를 줘 볼까?`],
      ask: [op === '+' ? '모두 몇 개일까?' : '몇 개가 남았을까?'],
      tell: [`${read(a)} ${op === '+' ? '더하기' : '빼기'} ${josa(read(b), '은', '는')} ${read(answer)}!`]};
  }
  if (area === 'think') {
    const [w, i] = key.split('-').map(Number), t = data.weeks[w - 1].think[i];
    if (t.sort) return {...q, type: 'sort', bins: t.sort, cards: shuffle(t.sort.flatMap((b, bin) => b.cards.map(face => ({face, bin}))), rng), say: [t.say]};
    if (t.order) return {...q, type: 'order', answer: t.order, cards: shuffle(t.order, rng), say: ['먼저 일어난 일부터 차례대로 눌러 봐.'], tell: [t.tip]};
    if (t.pick) return {...q, type: 'pick', show: t.show, answer: t.pick[0], options: shuffle(t.pick, rng), say: [t.say], ...(t.tip ? {tell: [t.tip]} : {})};
    const others = [...new Set(t.seq)].filter(v => v !== t.next), extra = ['🍄', '🎵', '🧩'].slice(0, Math.max(0, choices - 1 - others.length));
    return {...q, type: 'pick', seq: t.seq, answer: t.next, options: shuffle([t.next, ...others, ...extra], rng), say: ['차례대로 놓여 있어. 다음에는 뭐가 올까?']};
  }
  if (area === 'eng') {
    const kind = engKind(key), of = k => data.english[k.toUpperCase()] ?? data.english[k], opts = () => options(key, kind, choices, rng, week, data);
    if (kind === 'word' || kind === 'line') { const e = data.english; return {...q, type: 'pick', hide: true, answer: e[key][1], options: opts().map(k => e[k][1]), say: [en(e[key][0]), '그림을 찾아봐.']}; }
    if (kind === 'first') {
      const word = key.slice(1), rest = shuffle([...'bcdfghjklmnprstvwz'].filter(c => c !== word[0] && !('ck'.includes(c) && 'ck'.includes(word[0])) && !('gj'.includes(c) && 'gj'.includes(word[0]))), rng);
      return {...q, type: 'pick', show: data.english[word][1], answer: word[0], options: shuffle([word[0], ...rest.slice(0, choices - 1)], rng), say: [en(word), '이 낱말은 어떤 글자로 시작할까?'], tell: [en(word)]};
    }
    if (kind === 'rhyme') {
      const word = key.slice(1), mate = data.rhymes[word], rest = shuffle(Object.keys(data.rhymes).filter(k => k !== word), rng).slice(0, choices - 1), list = shuffle([mate, ...rest], rng);
      return {...q, type: 'pick', show: data.english[word][1], answer: data.english[mate][1], options: list.map(k => data.english[k][1]), say: [en(word), '이 낱말과 끝소리가 닮은 것은 무엇일까?', ...list.map(k => en(k))], tell: [en(`${word}, ${mate}`)]};
    }
    const [word, pic] = of(key);
    // 낱말이 있는 문제는 글자 이름을 앞에 붙이지 않고 낱말만 읽는다. 글자 이름은 소리를 듣고 글자를 찾는 문제에서 들려준다
    if (mode === 'trace') return {...q, type: 'trace', glyph: key, pic, say: [en(word), '손가락으로 따라 써 봐.']};
    // 소문자는 짝이 되는 대문자를 보여 주고 찾게도 한다
    if (kind === 'lower' && rng() < .5) return {...q, type: 'pick', show: key.toUpperCase(), answer: key, options: opts(), say: [en(key), '큰 글자의 짝이 되는 작은 글자를 찾아봐.']};
    if (rng() < .5) return {...q, type: 'pick', show: key, answer: pic, options: opts().map(l => of(l)[1]), say: [en(word), '그림을 찾아봐.']};
    return {...q, type: 'pick', hide: true, answer: key, options: opts(), say: [en(key), '이 소리가 나는 글자를 찾아봐.']};
  }
  // 한글
  if (key.startsWith('쓰기:')) { const mine = key === '쓰기:내 이름', text = mine ? (/^[가-힣]+$/.test(name) ? name : '나') : key.slice(3); return {...q, type: 'write', text, free: true, say: [mine ? '내 이름을 한 글자씩 써 볼까?' : '한 글자씩 따라 써 볼까?', slow(text)]}; }
  if (key.startsWith('글:')) { const t = data.weeks.flatMap(w => w.han.texts ?? []).find(t => t.title === key.slice(2)); return {...q, type: 'pick', show: {read: t.text.replaceAll('. ', '.\n')}, answer: t.options[0], options: shuffle(t.options, rng), say: ['글을 읽어 볼까?', t.ask], tell: [t.text]}; }
  const kind = kindOf(data, key);
  if (kind === 'letters') {
    const [name, sound] = data.letters[key], vowel = JUNG.includes(key);
    if (mode === 'trace') return {...q, type: 'trace', glyph: key, say: [...(vowel ? [] : [`${josa(name, '이야', '야')}.`]), ...twice(sound), '손가락으로 따라 써 봐.']};
    return {...q, type: 'pick', hide: true, answer: key, options: options(key, kind, choices, rng, week, data), say: vowel ? [...twice(sound), '이 글자를 찾아봐.'] : [`${josa(name, '을', '를')} 찾아봐.`]};
  }
  if (kind === 'lines') {
    if (mode === 'space') return {...q, type: 'pick', hide: true, answer: key, options: shuffle([key, ...misspaced(key).slice(0, 2)], rng), say: ['바르게 띄어 쓴 문장을 찾아봐.', key], tell: [key]};
    if (mode === 'merge') return {...q, type: 'merge', hide: true, parts: key.split(' '), result: key, pic: picture(data, key), cards: shuffle(key.split(' ').map((face, slot) => ({face, slot, sound: slow(face)})), rng), say: ['낱말을 차례대로 놓아서 문장을 만들어 볼까?', key], tell: [key]};
    return {...q, type: 'pick', show: {read: key}, answer: picture(data, key), options: options(key, kind, choices, rng, week, data).map(l => picture(data, l)), say: ['글을 읽고 맞는 그림을 찾아봐.'], tell: [key]};
  }
  if (mode === 'merge') {
    // 받침이 있는 글자는 받침 없는 글자에 받침을 붙인다: 고 + ㅇ = 공
    const single = key.length === 1, end = single && batchim(key), parts = end ? [bare(key), end] : single ? jamo(key) : [...key], sound = f => slow(!single || /[가-힣]/.test(f) ? f : data.letters[f][end ? 0 : 1]);
    return {...q, type: 'merge', parts, stack: single && (!!end || 'ㅗㅛㅜㅠㅡ'.includes(parts[1])), result: key, pic: kind === 'words' ? picture(data, key) : '',
      cards: shuffle(parts.map((face, slot) => ({face, slot, sound: sound(face)})), rng), say: [end ? '글자 아래에 받침을 붙여 볼까?' : single ? '글자 두 개를 붙여서 소리를 만들어 볼까?' : '글자를 차례대로 붙여서 낱말을 만들어 볼까?'], tell: twice(key)};
  }
  const opts = options(key, kind, choices, rng, week, data);
  if (kind === 'words' && rng() < .5) return {...q, type: 'pick', show: key, answer: picture(data, key), options: opts.map(w => picture(data, w)), say: [...twice(key), '그림을 찾아봐.'], hide: true};
  return {...q, type: 'pick', hide: true, answer: key, options: opts, say: [...twice(key), '이 글자를 찾아봐.']};
}

const hanRest = h => [...h.syllables, ...HAN.words(h), ...HAN.lines(h), ...(h.texts ?? []).map(t => `글:${t.title}`), ...(h.write ?? []).map(t => `쓰기:${t}`)];
// 부모 화면에 보여 줄 이름. 생각 놀이는 주제로 보여 주므로 비워 둔다
export function labelOf(id) {
  const [area, k] = [id.slice(0, id.indexOf('/')), id.slice(id.indexOf('/') + 1)], [a, b] = (k.match(/\d+/g) ?? []).map(Number);
  if (area === 'think') return null;
  if (area === 'eng') return k[0] === '^' ? `${k.slice(1)} 첫소리` : k[0] === '~' ? `${k.slice(1)} 닮은 소리` : k;
  if (area === 'han') return k.replace(':', ': ');
  if (k[0] === 'c') return `${a}개 세기`;
  if (k[0] === 'h') return `${clockText(a, k.endsWith('h'))} 시계`;
  if (k[0] === 's') return `${a} 가르기(${b})`;
  if (k[0] === 'v') return `${a}과 ${b} 비교`.replace(/^(\d+)과/, (_, n) => josa(read(+n), '과', '와') === read(+n) + '과' ? `${n}과` : `${n}와`);
  return NUM_KIND[k[0]] ? `${NUM_KIND[k[0]]} ${k.slice(1).replace('-', '−')}` : k.replace('-', '−');
}
export const idsOf = (data, area, week) => {
  const w = data.weeks[week - 1];
  if (area === 'han') return [...w.han.letters, ...hanRest(w.han)].map(k => `han/${k}`);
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

// 새 글자가 없는 주: 낱말, 문장, 글을 차례대로 만난다. 붙이기와 고르기를 번갈아 하고, 5회차에는 대장 앞에서 두 개를 붙인다
function hanWords(w, slot, n, ask) {
  const joined = [...w.syllables, ...HAN.words(w), ...HAN.lines(w)].map(k => `han/${k}`);
  if (slot === 5) return shuffle(joined, rngFrom(n)).slice(0, 2).map(id => ask(id, 'merge'));
  return take(hanRest(w).map(k => `han/${k}`), (slot - 1) * 5, 5).map((id, i) => ask(id, (i + slot) % 2 ? 'merge' : w.space && id.includes(' ') ? 'space' : undefined));
}
// 한글 한 주: 1·2회차 글자, 3회차 합치기, 4회차 섞어서, 5회차 이야기와 말하기와 대장
function hanQuestions(data, week, slot, n, ask) {
  const w = data.weeks[week - 1].han, letters = w.letters.map(l => `han/${l}`), [a, b = a, c = a] = letters;
  if (!letters.length) return hanWords(w, slot, n, ask);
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
  const ids = idsOf(data, 'eng', week), [a, b, c = a] = ids, small = /^eng\/[a-z]$/.test(a);
  // 한 주에 네 글자를 배우는 주는 처음 두 회차에 따라 쓰기를 섞는다
  if (week % 4 === 0 || slot > 3 || ids.length > 3) return take(ids, (slot - 1) * 5, 5).map((id, i) => ask(id, small && ids.length > 3 && slot < 3 && i % 2 === 0 ? 'trace' : undefined));
  if (slot === 1) return [ask(a, 'trace'), ask(a), ask(b, 'trace'), ask(b), ask(a)];
  if (slot === 2) return [ask(b, 'trace'), ask(b), ask(a), ask(c, 'trace'), ask(c)];
  return [ask(c, 'trace'), ask(c), ask(b), ask(c), ask(a)];
}

// 과목 하나의 다음 회차. 방은 둘(문제 3개 + 2개), 한글 5회차만 이야기·말하기·대장 셋이다
// n 은 복습 간격을 세는 회차, at 은 배울 차례인 회차다. 잔치를 하면 n 만 오른다
// again 은 같은 회차를 몇 번째 다시 하는지다. 문제는 같고 보기 자리와 묻는 방법이 바뀐다
export function buildSession(data, state, subject, feast = learned(state, subject) >= TOTAL, again = 0) {
  const n = state.quests[subject].done + 1, at = learned(state, subject) + 1, slot = slotOf(at), info = data.weeks[weekOf(at) - 1], areas = SUBJECTS[subject], place = PLACE[subject];
  const rng = rngFrom(n + again * 10007), ask = (id, mode) => { const area = id.split('/')[0]; return question(data, id, {choices: state.choices[area], rng, week: feast ? Math.max(1, Math.min(state.weeks[area], Math.ceil((at - 1) / 5))) : state.weeks[area], mode, name: state.name}); };
  const boss = questions => ({key: 'boss', boss: true, title: '대장 도깨비', sign: '👑', questions});
  const base = {subject, n, feast, place: slot === 5 && !feast ? CASTLE : place, warm: feast || again ? [] : pickReviews(state, n, areas).map(id => ask(id))};
  const questions = feast ? weakest(state, n, areas, 5).map(id => ask(id, /^han\/[^:]+$/.test(id) && !/[ㄱ-ㅣ]/.test(id) && rng() < .4 ? 'merge' : undefined)) // 친구들의 잔치: 덜 익힌 것 위주
    : subject === 'han' ? hanQuestions(data, state.weeks.han, slot, n, ask) : subject === 'num' ? numQuestions(data, state.weeks, slot, ask) : engQuestions(data, state.weeks.eng, slot, ask);

  if (subject === 'han' && slot === 5 && !feast) return {...base, rooms: [
    {key: 'story', title: '이야기 방', sign: '📖', story: info.story, questions: info.story.quiz.map(q => ({type: 'pick', answer: q.options[0], options: shuffle(q.options, rng), say: [q.say]}))},
    {key: 'say', title: '말하기 방', sign: '🎤', questions: info.say.map(t => ({type: 'say', text: t, say: ['잘 듣고 따라 말해 봐.', t]}))},
    boss(questions)]};
  const second = {key: place.second, title: subject === 'num' ? '생각 방' : '별 방', sign: subject === 'num' ? '생각' : '★', questions: questions.slice(3)};
  return {...base, rooms: [{key: subject, title: place.title, sign: place.sign, questions: questions.slice(0, 3)}, slot === 5 && !feast ? boss(second.questions) : second]};
}
