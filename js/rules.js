// 진도와 복습 규칙. 화면과 무관한 계산만 둔다.
export const AREAS = {han: '한글', num: '수', think: '생각', eng: '영어'};
// 마을에서 고르는 퀘스트와 그 안에서 다루는 영역
export const SUBJECTS = {han: ['han'], num: ['num', 'think'], eng: ['eng']};
export const INTERVALS = [1, 3, 7, 14]; // 몇 회차 뒤에 다시 낼지
export const TOTAL = 20;                // 1개월 차 회차 수 (과목마다)
const LAST_WEEK = 4;

/* done, lastDay: 모험한 날 수와 마지막 날. 그날 첫 퀘스트를 마치면 하나 오르고 장비를 받는다
   quests: 과목마다 마친 회차(done), 마지막으로 마친 날(last), 지금 회차에서 끝낸 방(did) */
export const newState = () => ({
  v: 1, name: '', birth: '', hero: null, done: 0, lastDay: '',
  quests: Object.fromEntries(Object.keys(SUBJECTS).map(s => [s, {done: 0, last: '', did: []}])),
  weeks: {han: 1, num: 1, think: 1, eng: 1}, choices: {han: 3, num: 3, think: 3, eng: 3},
  items: {}, stats: {}, wear: {}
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

// 문제 하나의 첫 시도 결과를 남긴다. n 은 지금 회차 번호
export function record(state, id, area, ok, n) {
  const s = state.stats[area] ??= {ok: 0, all: 0};
  s.all++; if (ok) s.ok++;
  const it = state.items[id];
  if (!it) { state.items[id] = {area, step: 0, due: n + 1, wrong: ok ? 0 : 1, last: n, mastered: false}; return; }
  if (!ok) Object.assign(it, {step: 0, due: n + 1, wrong: it.wrong + 1, mastered: false});
  else if (it.last !== n && it.due <= n && !it.mastered) {
    it.step++;
    if (it.step >= INTERVALS.length) it.mastered = true; else it.due = n + INTERVALS[it.step];
  }
  it.last = n;
}
const weakFirst = (a, b) => b[1].wrong - a[1].wrong || a[1].last - b[1].last;
export const pickReviews = (state, n, areas, max = 2) => Object.entries(state.items)
  .filter(([, it]) => areas.includes(it.area) && !it.mastered && it.due <= n && it.last !== n).sort(weakFirst).slice(0, max).map(([id]) => id);
// 한 달을 마친 뒤의 잔치 회차: 덜 익힌 것부터
export const weakest = (state, areas, max) => Object.entries(state.items)
  .filter(([, it]) => areas.includes(it.area)).sort((a, b) => a[1].mastered - b[1].mastered || weakFirst(a, b)).slice(0, max).map(([id]) => id);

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
