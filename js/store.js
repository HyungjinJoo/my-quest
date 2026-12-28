// 기록은 이 기기 안에만 저장한다.
import {newState, AREAS, SUBJECTS, MONTH, LAST_WEEK} from './rules.js';
const KEY = 'kids-learning';
const clamp = (v, lo, hi, or) => Number.isInteger(v) && v >= lo && v <= hi ? v : or;

const day = v => /^\d{4}-\d\d-\d\d$/.test(v) ? v : '';

// 과목을 나누기 전의 기록: 하루 퀘스트 하나에 모든 과목이 섞여 있었다. 배운 데까지 과목별로 옮긴다
function split(s) {
  for (const k in SUBJECTS) Object.assign(s.quests[k], {done: s.done, last: s.lastDay});
  // 영어는 5회차에 두 번(2, 4회차)만 나왔으므로 아직 안 배운 글자부터 이어지게 회차를 줄인다
  const back = [0, 1, 1, 2, 1][s.done % 5]; s.quests.eng.done -= back;
  for (const it of Object.values(s.items)) if (it.area === 'eng') { it.due -= back; it.last -= back; }
}

// 1개월 차만 있던 때의 기록: 20회차 뒤에는 잔치를 하며 회차가 계속 올랐다. 2개월 차를 처음부터 배우도록 20회차로 되돌린다
const MONTHS = 2; // 기록에 남기는 표시. 이 값이 있으면 다시 옮기지 않는다
function extend(s) {
  for (const [k, areas] of Object.entries(SUBJECTS)) {
    const q = s.quests[k], back = q.done - MONTH;
    if (back < 0) continue;
    Object.assign(q, {done: MONTH, did: []}); // 하다 만 잔치는 방이 달라지므로 비운다
    for (const it of Object.values(s.items)) if (areas.includes(it.area)) { it.due -= back; it.last -= back; }
    for (const a of areas) if (s.weeks[a] === 4) s.weeks[a] = 5; // 부모가 낮춰 둔 주차는 그대로 둔다
  }
}
export const fresh = () => ({...newState(), months: MONTHS});

// 저장된 값이나 가져온 파일을 점검해 쓸 수 있는 상태로 만든다. 우리 기록이 아니면 null
export function clean(raw) {
  if (!raw || typeof raw !== 'object' || raw.v !== 1 || typeof raw.name !== 'string' || !raw.items || typeof raw.items !== 'object') return null;
  const s = {...newState(), ...raw};
  s.name = s.name.slice(0, 10);
  s.hero = clamp(raw.hero, 0, 11, null);
  s.done = clamp(raw.done, 0, 9999, 0);
  s.lastDay = day(raw.lastDay);
  for (const a in AREAS) { s.weeks[a] = clamp(raw.weeks?.[a], 1, LAST_WEEK, 1); s.choices[a] = clamp(raw.choices?.[a], 2, 4, 3); }
  s.items = Object.fromEntries(Object.entries(raw.items).filter(([id, it]) => /^(han|num|think|eng)\/.+/.test(id) && it && it.area === id.split('/')[0] && Number.isInteger(it.step) && Number.isInteger(it.due)));
  s.stats = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
  s.wear = raw.wear && typeof raw.wear === 'object' ? raw.wear : {};
  // 집에서 하는 모험이 생기기 전의 기록에는 이 칸이 없다. 없거나 잘못된 값은 '아직 안 함'으로 읽는다
  s.home = Object.fromEntries([1, 2, 3, 4].map(w => [w, day(raw.home?.[w])]).filter(([, d]) => d));
  s.quests = newState().quests; delete s.today;
  if (!raw.quests) split(s);
  else for (const k in SUBJECTS) {
    const q = raw.quests[k];
    s.quests[k] = {done: clamp(q?.done, 0, 9999, 0), last: day(q?.last), did: Array.isArray(q?.did) ? q.did.filter(d => d === 'warm' || [0, 1, 2].includes(d)) : []};
  }
  if (raw.months !== MONTHS) extend(s);
  s.months = MONTHS;
  return s;
}
export function load() { try { return clean(JSON.parse(localStorage.getItem(KEY))) ?? fresh(); } catch { return fresh(); } }
export function save(state) { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } }
export function erase() { try { localStorage.removeItem(KEY); } catch { /* 저장소를 못 쓰면 지울 것도 없다 */ } }
