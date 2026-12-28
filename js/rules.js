// 진도와 복습 규칙. 화면과 무관한 계산만 둔다.
export const AREAS = {han: '한글', num: '수', think: '생각', eng: '영어'};
export const INTERVALS = [1, 3, 7, 14]; // 몇 회차 뒤에 다시 낼지
export const TOTAL = 20;                // 1개월 차 회차 수
const LAST_WEEK = 4;

export const newState = () => ({
  v: 1, name: '', birth: '', hero: null, done: 0, lastDay: '',
  weeks: {han: 1, num: 1, think: 1, eng: 1}, choices: {han: 3, num: 3, think: 3, eng: 3},
  items: {}, stats: {}, today: null, wear: {}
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
export const canPlay = (state, today) => state.lastDay !== today;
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
export const pickReviews = (state, n, max = 3) => Object.entries(state.items)
  .filter(([, it]) => !it.mastered && it.due <= n && it.last !== n).sort(weakFirst).slice(0, max).map(([id]) => id);
// 한 달을 마친 뒤의 잔치 회차: 덜 익힌 것부터
export const weakest = (state, areas, max) => Object.entries(state.items)
  .filter(([, it]) => areas.includes(it.area)).sort((a, b) => a[1].mastered - b[1].mastered || weakFirst(a, b)).slice(0, max).map(([id]) => id);

export const status = it => it.mastered ? '익힘' : it.step >= 2 ? '익숙해짐' : '배우는 중';
export const adjustChoices = (now, rate) => rate >= .8 ? Math.min(4, now + 1) : rate < .5 ? Math.max(2, now - 1) : now;

export function finishSession(state, today) {
  state.done++;
  state.lastDay = today;
  state.today = null;
  if (slotOf(state.done) === 5) for (const a in state.weeks) state.weeks[a] = Math.min(LAST_WEEK, state.weeks[a] + 1);
}
