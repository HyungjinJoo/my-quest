// 기록은 이 기기 안에만 저장한다.
import {newState, AREAS, SUBJECTS} from './rules.js';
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

// 저장된 값이나 가져온 파일을 점검해 쓸 수 있는 상태로 만든다. 우리 기록이 아니면 null
export function clean(raw) {
  if (!raw || typeof raw !== 'object' || raw.v !== 1 || typeof raw.name !== 'string' || !raw.items || typeof raw.items !== 'object') return null;
  const s = {...newState(), ...raw};
  s.name = s.name.slice(0, 10);
  s.hero = clamp(raw.hero, 0, 11, null);
  s.done = clamp(raw.done, 0, 9999, 0);
  s.lastDay = day(raw.lastDay);
  for (const a in AREAS) { s.weeks[a] = clamp(raw.weeks?.[a], 1, 4, 1); s.choices[a] = clamp(raw.choices?.[a], 2, 4, 3); }
  s.items = Object.fromEntries(Object.entries(raw.items).filter(([id, it]) => /^(han|num|think|eng)\/.+/.test(id) && it && it.area === id.split('/')[0] && Number.isInteger(it.step) && Number.isInteger(it.due)));
  s.stats = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
  s.wear = raw.wear && typeof raw.wear === 'object' ? raw.wear : {};
  s.quests = newState().quests; delete s.today;
  if (!raw.quests) split(s);
  else for (const k in SUBJECTS) {
    const q = raw.quests[k];
    s.quests[k] = {done: clamp(q?.done, 0, 9999, 0), last: day(q?.last), did: Array.isArray(q?.did) ? q.did.filter(d => d === 'warm' || [0, 1, 2].includes(d)) : []};
  }
  return s;
}
export function load() { try { return clean(JSON.parse(localStorage.getItem(KEY))) ?? newState(); } catch { return newState(); } }
export function save(state) { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } }
export function erase() { try { localStorage.removeItem(KEY); } catch { /* 저장소를 못 쓰면 지울 것도 없다 */ } }
