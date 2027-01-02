// 진도와 복습 규칙. 화면과 무관한 계산만 둔다.
export const AREAS = {han: '한글', num: '수', think: '생각', eng: '영어'};
// 마을에서 고르는 퀘스트와 그 안에서 다루는 영역
export const SUBJECTS = {han: ['han'], num: ['num', 'think'], eng: ['eng']};
export const INTERVALS = [1, 3, 7, 14]; // 몇 회차 뒤에 다시 낼지
export const MONTH = 20;                // 한 달 회차 수 (과목마다)
export const PACKS = 13;                // 묶음 수. 묶음 하나가 과목마다 한 달 치(20회차)다. 1, 2는 1·2개월 차
export const TOTAL = MONTH * PACKS;     // 준비된 회차 수. 입학 전까지 있다
export const LAST_WEEK = TOTAL / 5;

/* done, lastDay: 모험한 날 수와 마지막 날. 그날 첫 퀘스트를 마치면 하나 오르고 장비를 받는다
   home: 집에서 하는 모험을 마친 날. {주차: 날짜}
   quests: 과목마다 마친 회차(done), 마지막으로 마친 날(last), 지금 회차에서 끝낸 방(did)
   feasts: 과목마다 done 가운데 잔치(복습만 하는 회차)이거나 진도를 앞으로 되돌린 회차 수. 배울 차례는 done 에서 이것을 뺀 만큼이다
   picks: 부모가 진도를 직접 고른 과목. {n: 고른 횟수, pack: 고른 묶음}. 고른 묶음은 여는 날이 아직이어도 배운다
   party: 과목마다 지금 did 가 잔치의 방인지. shift: 부모가 다음 묶음을 앞당기거나 미룬 달 수 */
export const newState = () => ({
  v: 1, name: '', birth: '', hero: null, done: 0, lastDay: '',
  quests: Object.fromEntries(Object.keys(SUBJECTS).map(s => [s, {done: 0, last: '', did: []}])),
  weeks: {han: 1, num: 1, think: 1, eng: 1}, choices: {han: 3, num: 3, think: 3, eng: 3},
  items: {}, stats: {}, wear: {}, home: {}, feasts: {}, party: {}, picks: {}, shift: 0
});

export function hasBatchim(word) {
  const k = word.charCodeAt(word.length - 1) - 0xAC00;
  return k >= 0 && k <= 11171 && k % 28 > 0;
}
const isHangul = word => /[가-힣]$/.test(word);
// 민준 → 민준아, 서아 → 서아야. 한글이 아니면 그대로 부른다
export const call = name => !isHangul(name) ? name : name + (hasBatchim(name) ? '아' : '야');
// 민준 → 민준이의, 서아 → 서아의
export const owner = name => `${name}${isHangul(name) && hasBatchim(name) ? '이' : ''}의`;
export const titleOf = name => name ? `${owner(name)} 모험` : '열두 띠 모험';
export const josa = (word, withB, withoutB) => word + (hasBatchim(word) ? withB : withoutB);

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const canPlay = (state, subject, today) => state.quests[subject].last !== today;
const daysBetween = (from, to) => Math.round((new Date(to) - new Date(from)) / 864e5);
// 다른 과목은 하는데 사흘 넘게 쉬고 있는 과목. 도깨비가 같이 놀자고 부른다
export function lonely(state, today) {
  const open = Object.keys(SUBJECTS).filter(s => canPlay(state, s, today)).sort((a, b) => state.quests[a].last < state.quests[b].last ? -1 : 1), s = open[0];
  if (!s || state.done < 3 || state.quests[s].last === state.lastDay) return null;
  return !state.quests[s].last || daysBetween(state.quests[s].last, today) >= 3 ? s : null;
}
export const slotOf = n => (n - 1) % 5 + 1;
export const weekOf = n => Math.min(LAST_WEEK, Math.ceil(n / 5));

// 새로 배운 회차 수. 복습 간격은 done 으로 세고, 무엇을 배울 차례인지는 이것으로 정한다
export const learned = (state, subject) => state.quests[subject].done - (state.feasts[subject] ?? 0);

/* 묶음은 석 달에 하나씩 열린다. 묶음 3이 2027년 4월 1일, 마지막 묶음 13이 2029년 10월 1일이다.
   열린 묶음을 다 배우면 다음 묶음이 열릴 때까지 잔치에서 복습한다 */
export const FIRST = {pack: 3, year: 2027, month: 4}, SHIFT = 36;
export function openDay(pack, shift = 0) {
  const m = FIRST.month - 1 + (pack - FIRST.pack) * 3 + shift;
  return pack < FIRST.pack ? '' : `${FIRST.year + Math.floor(m / 12)}-${String((m % 12 + 12) % 12 + 1).padStart(2, '0')}-01`;
}
export const openPacks = (state, today) => { let p = FIRST.pack - 1; while (p < PACKS && openDay(p + 1, state.shift) <= today) p++; return p; };
// 과목마다 배울 수 있는 마지막 묶음. 부모가 고른 묶음은 여는 날이 아직이어도 배운다
export const packsFor = (state, subject, today) => Math.max(openPacks(state, today), state.picks[subject]?.pack ?? 0);
export const isFeast = (state, subject, today) => learned(state, subject) >= packsFor(state, subject, today) * MONTH;
// 하다 만 방은 배우는 회차와 잔치가 서로 다르다. 그 사이에 종류가 바뀌었으면 처음부터 한다
export function matchRooms(state, subject, feast) {
  if (!!state.party[subject] !== feast) { state.party[subject] = feast; state.quests[subject].did = []; }
}

/* 부모가 고른 주차의 slot 번째 모험부터 배우게 한다. 오늘 이미 마친 과목도 바로 할 수 있게 연다. 맞힌 기록, 장비, 레벨은 그대로다
   회차(done)는 복습 차례를 세는 데 쓰므로 줄이지 않는다. 뒤로 가면 feasts 를 늘리고, 앞으로 가면 feasts 를 먼저 쓴 뒤 모자란 만큼만 done 과 복습할 때를 함께 민다 */
export function setProgress(state, subject, week, slot, today) {
  const q = state.quests[subject], move = (week - 1) * 5 + slot - 1 - learned(state, subject), feasts = state.feasts[subject] ?? 0;
  const left = Math.max(0, feasts - move), jump = Math.max(0, move - feasts);
  if (left) state.feasts[subject] = left; else delete state.feasts[subject];
  if (jump) for (const it of Object.values(state.items)) if (SUBJECTS[subject].includes(it.area)) { it.due += jump; it.last += jump; }
  Object.assign(q, {done: q.done + jump, last: q.last === today ? '' : q.last, did: []});
  state.party[subject] = false;
  state.picks[subject] = {n: (state.picks[subject]?.n ?? 0) + 1, pack: Math.ceil(week / 4)};
  for (const a of SUBJECTS[subject]) state.weeks[a] = week;
}

// 오늘 마친 과목에서 다음 진도로 넘어갈 수 있는지. 한 회차를 마쳐야 나오므로 건너뛰는 내용이 없다. 배울 새 내용이 없는 잔치 때는 넘어가지 않는다
export const canNext = (state, subject, today) => !canPlay(state, subject, today) && !isFeast(state, subject, today);
// 다음 회차를 오늘 바로 할 수 있게 연다. 장비와 레벨은 그대로 하루에 한 번만 오른다
export function openNext(state, subject, today) { if (canNext(state, subject, today)) state.quests[subject].last = ''; }

// 집에서 하는 모험: 처음 넷은 숫자 동굴에서 한 주(5회차)를 마칠 때마다, 다음부터는 묶음마다 첫 주를 마치면 하나씩, 마지막은 모두 마치면 열린다
export const HOMES = 16;
const homeNeed = i => i <= 4 ? i * 5 : i === HOMES ? TOTAL : (i - 3) * MONTH + 5;
export const homeOpen = state => { const n = learned(state, 'num'); let i = 0; while (i < HOMES && homeNeed(i + 1) <= n) i++; return i; };
// 열린 것 가운데 아직 안 한 가장 앞 주차. 없으면 null
export const homeNext = state => Array.from({length: homeOpen(state)}, (_, i) => i + 1).find(w => !state.home[w]) ?? null;
export const homeCount = state => Object.keys(state.home).length;

// 장비: 처음 20개는 모험한 날마다, 그 뒤로는 다섯 번 모험할 때마다 하나씩 받는다
export const DAILY = 20, EVERY = 5;
export const gearCount = (done, all) => Math.min(all, done <= DAILY ? done : DAILY + Math.floor((done - DAILY) / EVERY));
// 다음 장비까지 남은 모험 수. 더 받을 것이 없으면 0
export const gearLeft = (done, all) => gearCount(done, all) >= all ? 0 : done < DAILY ? 1 : EVERY - (done - DAILY) % EVERY;

// 같은 것을 배우는 문제 묶음. 셈은 세기, 5까지와 10까지의 더하기·빼기와 놀이 종류, 생각은 주차별 놀이. 글자와 낱말은 하나하나가 따로다
export const NUM_KIND = {t: '묶어 세기', u: '하나 더', d: '하나 덜', s: '가르기', v: '크기 비교', q: '순서', h: '시계', w: '이야기 셈', r: '셈의 짝'};
const tens = n => n <= 20 ? 20 : n <= 50 ? 50 : 100;
export function skillOf(id) {
  const [, count, a, op, b] = id.match(/^num\/(?:(c)\d+|(\d+)([+-])(\d+))$/) ?? [];
  if (count) return 'num/세기';
  if (op) return `num/${op}${(op === '+' ? +a + +b : +a) <= 5 ? 5 : 10}`;
  const kind = NUM_KIND[id.match(/^num\/([a-z])/)?.[1]];
  if (kind) return `num/${kind}${/^num\/[tudvq]/.test(id) ? tens(Math.max(...id.match(/\d+/g).map(Number))) : id.endsWith('h') ? ' 반' : ''}`;
  return id.match(/^think\/\d+(?=-)/)?.[0] ?? id;
}
// 틀린 뒤 아직 다시 맞히지 못한 문제. 묶음에 기대지 않고 직접 다시 풀어야 한다
const missed = it => it.step === 0 && it.wrong > 0;
const isDue = (it, n) => !it.mastered && it.due <= n && it.last !== n;
function stepUp(it, n) {
  it.step++;
  if (it.step >= INTERVALS.length) it.mastered = true; else it.due = n + INTERVALS[it.step];
}

/* 문제 하나의 첫 시도 결과를 남긴다. n 은 지금 회차 번호
   맞히면 같은 묶음에서 복습할 때가 된 문제도 한 단계씩 오른다. 셈과 생각은 88개라 하나씩 복습하면 끝없이 밀린다 */
export function record(state, id, area, ok, n) {
  const s = state.stats[area] ??= {ok: 0, all: 0};
  s.all++; if (ok) s.ok++;
  const it = state.items[id], skill = skillOf(id);
  if (ok) for (const [k, o] of Object.entries(state.items)) if (k !== id && skillOf(k) === skill && isDue(o, n) && !missed(o)) stepUp(o, n);
  if (!it) { state.items[id] = {area, step: 0, due: n + 1, wrong: ok ? 0 : 1, last: n, mastered: false}; return; }
  if (!ok) Object.assign(it, {step: 0, due: n + 1, wrong: it.wrong + 1, mastered: false});
  else if (isDue(it, n)) stepUp(it, n);
  it.last = n;
}
const weakFirst = (a, b) => b[1].wrong - a[1].wrong || a[1].last - b[1].last;
const longest = (a, b) => a[1].due - b[1].due || weakFirst(a, b);
// 자주 틀린 것과 오래 기다린 것을 번갈아 고른다. 자주 틀린 것만 고르면 나머지는 차례가 오지 않는다. 한 묶음에서는 하나만
function mix(list, max) {
  const picked = [], used = new Set(), key = ([id, it]) => missed(it) ? id : skillOf(id);
  while (picked.length < max) {
    const next = list.filter(e => !used.has(key(e))).sort(picked.length % 2 ? longest : weakFirst)[0];
    if (!next) break;
    used.add(key(next)); picked.push(next[0]);
  }
  return picked;
}
const inAreas = (state, areas) => Object.entries(state.items).filter(([, it]) => areas.includes(it.area));
export const pickReviews = (state, n, areas, max = 2) => mix(inAreas(state, areas).filter(([, it]) => isDue(it, n)), max);
// 준비된 달을 모두 마친 뒤의 잔치 회차: 복습할 때가 된 것부터. 모자라면 덜 익힌 것으로 채운다
export function weakest(state, n, areas, max) {
  const due = pickReviews(state, n, areas, max);
  const rest = inAreas(state, areas).filter(([id]) => !due.includes(id)).sort((a, b) => a[1].mastered - b[1].mastered || a[1].last - b[1].last || weakFirst(a, b));
  return [...due, ...rest.slice(0, max - due.length).map(([id]) => id)];
}

export const status = it => it.mastered ? '익힘' : it.step >= 2 ? '익숙해짐' : '배우는 중';
export const adjustChoices = (now, rate) => rate >= .8 ? Math.min(4, now + 1) : rate < .5 ? Math.max(2, now - 1) : now;

// 오늘 마친 회차를 다시 할 때 쓰는 기록: 그 회차를 마치기 바로 전의 진도다. 진짜 기록은 건드리지 않는다
export function replayOf(state, subject) {
  const s = structuredClone(state), feast = !!s.party[subject], n = learned(s, subject);
  s.quests[subject].done--;
  if (feast) s.feasts[subject]--;
  // 5회차를 마치며 오른 주차를 되돌린다. 모든 회차를 마쳤을 때는 주차가 오르지 않고 멈춰 있다
  else if (slotOf(n) === 5 && n < TOTAL) for (const a of SUBJECTS[subject]) s.weeks[a] = Math.max(1, s.weeks[a] - 1);
  return {state: s, feast};
}

// 과목 하나의 회차를 마친다. 그날 첫 퀘스트였으면 true (장비를 받는다)
export function finishSession(state, subject, today, feast = learned(state, subject) >= TOTAL) {
  const q = state.quests[subject];
  if (feast) state.feasts[subject] = (state.feasts[subject] ?? 0) + 1;
  Object.assign(q, {done: q.done + 1, last: today, did: []});
  if (!feast && slotOf(learned(state, subject)) === 5) for (const a of SUBJECTS[subject]) state.weeks[a] = Math.min(LAST_WEEK, state.weeks[a] + 1);
  if (state.lastDay === today) return false;
  state.done++; state.lastDay = today;
  return true;
}
