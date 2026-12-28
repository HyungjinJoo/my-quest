// 진도와 복습 규칙. 화면과 무관한 계산만 둔다.
export const AREAS = {han: '한글', num: '수', think: '생각', eng: '영어'};
// 마을에서 고르는 퀘스트와 그 안에서 다루는 영역
export const SUBJECTS = {han: ['han'], num: ['num', 'think'], eng: ['eng']};
export const INTERVALS = [1, 3, 7, 14]; // 몇 회차 뒤에 다시 낼지
export const MONTH = 20;                // 한 달 회차 수 (과목마다)
export const TOTAL = MONTH * 2;         // 지금 준비된 회차 수. 2개월 차까지 있다
export const LAST_WEEK = TOTAL / 5;

/* done, lastDay: 모험한 날 수와 마지막 날. 그날 첫 퀘스트를 마치면 하나 오르고 장비를 받는다
   home: 집에서 하는 모험을 마친 날. {주차: 날짜}
   quests: 과목마다 마친 회차(done), 마지막으로 마친 날(last), 지금 회차에서 끝낸 방(did) */
export const newState = () => ({
  v: 1, name: '', birth: '', hero: null, done: 0, lastDay: '',
  quests: Object.fromEntries(Object.keys(SUBJECTS).map(s => [s, {done: 0, last: '', did: []}])),
  weeks: {han: 1, num: 1, think: 1, eng: 1}, choices: {han: 3, num: 3, think: 3, eng: 3},
  items: {}, stats: {}, wear: {}, home: {}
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

// 집에서 하는 모험: 숫자 동굴에서 한 주(5회차)를 마칠 때마다 하나씩 열린다. 지금은 1개월 차의 4주만 있다
export const HOME_WEEKS = 4;
export const homeOpen = state => Math.min(HOME_WEEKS, Math.floor(state.quests.num.done / 5));
// 열린 것 가운데 아직 안 한 가장 앞 주차. 없으면 null
export const homeNext = state => Array.from({length: homeOpen(state)}, (_, i) => i + 1).find(w => !state.home[w]) ?? null;
export const homeCount = state => Object.keys(state.home).length;

// 같은 것을 배우는 문제 묶음. 셈은 세기, 5까지와 10까지의 더하기·빼기, 생각은 주차별 놀이. 글자와 낱말은 하나하나가 따로다
export function skillOf(id) {
  const [, count, a, op, b] = id.match(/^num\/(?:(c)\d+|(\d+)([+-])(\d+))$/) ?? [];
  if (count) return 'num/세기';
  if (op) return `num/${op}${(op === '+' ? +a + +b : +a) <= 5 ? 5 : 10}`;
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

// 과목 하나의 회차를 마친다. 그날 첫 퀘스트였으면 true (장비를 받는다)
export function finishSession(state, subject, today) {
  const q = state.quests[subject];
  Object.assign(q, {done: q.done + 1, last: today, did: []});
  if (slotOf(q.done) === 5) for (const a of SUBJECTS[subject]) state.weeks[a] = Math.min(LAST_WEEK, state.weeks[a] + 1);
  if (state.lastDay === today) return false;
  state.done++; state.lastDay = today;
  return true;
}
