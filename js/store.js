// 기록은 이 기기 안에만 저장한다.
import {newState, AREAS, SUBJECTS, MONTH, PACKS, LAST_WEEK, HOMES, SHIFT} from './rules.js';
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
// 2개월 차까지만 있던 때의 기록: 40회차 뒤의 잔치도 회차에 들어 있다. 잔치 수를 따로 적어 묶음 3을 처음부터 배우게 한다.
// 표시는 months 와 따로 둔다. months 를 바꾸면 기기에 남아 있던 예전 앱이 20회차로 되돌린다
const PACKED = 13;
function packs(s) {
  for (const [k, areas] of Object.entries(SUBJECTS)) {
    const over = s.quests[k].done - MONTH * 2;
    if (over < 0) continue;
    if (over) s.feasts[k] = over;
    s.party[k] = true; // 하다 만 방이 있으면 잔치의 방이다
    for (const a of areas) if (s.weeks[a] === 8) s.weeks[a] = 9; // 부모가 낮춰 둔 주차는 그대로 둔다
  }
}
export const fresh = () => ({...newState(), months: MONTHS, packs: PACKED});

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
  s.home = Object.fromEntries(Array.from({length: HOMES}, (_, i) => i + 1).map(w => [w, day(raw.home?.[w])]).filter(([, d]) => d));
  s.quests = newState().quests; delete s.today;
  if (!raw.quests) split(s);
  else for (const k in SUBJECTS) {
    const q = raw.quests[k];
    s.quests[k] = {done: clamp(q?.done, 0, 9999, 0), last: day(q?.last), did: Array.isArray(q?.did) ? q.did.filter(d => d === 'warm' || [0, 1, 2].includes(d)) : []};
  }
  s.feasts = {}; s.party = {}; s.shift = clamp(raw.shift, -SHIFT, SHIFT, 0);
  if (raw.months !== MONTHS) extend(s);
  if (raw.packs !== PACKED) packs(s);
  else for (const k in SUBJECTS) {
    const n = clamp(raw.feasts?.[k], 1, s.quests[k].done, 0); if (n) s.feasts[k] = n;
    if (typeof raw.party?.[k] === 'boolean') s.party[k] = raw.party[k];
  }
  // 진도를 직접 고르기 전의 기록에는 이 칸이 없다. 없거나 잘못된 값은 '고른 적 없음'으로 읽는다
  s.picks = {};
  for (const k in SUBJECTS) { const p = raw.picks?.[k], n = clamp(p?.n, 1, 1e6, 0), pack = clamp(p?.pack, 1, PACKS, 0); if (n && pack) s.picks[k] = {n, pack}; }
  s.months = MONTHS; s.packs = PACKED;
  return s;
}
export function load() { try { return clean(JSON.parse(localStorage.getItem(KEY))) ?? fresh(); } catch { return fresh(); } }
export function save(state) { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } }
// 고른 파일에서 기록을 읽는다. 우리 기록이 아니면 null
export async function readFile(file) { try { return clean(JSON.parse(await file.text())); } catch { return null; } }
// 이 기기에 저장할 수 있는지 기록은 건드리지 않고 미리 본다
export function canSave() { try { localStorage.setItem(`${KEY}-test`, '1'); localStorage.removeItem(`${KEY}-test`); return true; } catch { return false; } }
// 인터넷 저장소와 이어진 정보 {id, rev, dirty}. 이어지지 않았으면 null (sync.js 의 reconcile 참고)
const LINK = `${KEY}-link`;
export function loadLink() { try { const l = JSON.parse(localStorage.getItem(LINK)); return /^[0-9a-f]{64}$/.test(l?.id) && Number.isInteger(l.rev) ? {id: l.id, rev: l.rev, dirty: l.dirty !== false} : null; } catch { return null; } }
export function saveLink(link) { try { if (link) localStorage.setItem(LINK, JSON.stringify(link)); else localStorage.removeItem(LINK); } catch { /* 저장하지 못하면 다음에 열 때 다시 이름을 적는다 */ } }
export function erase() { saveLink(null); try { localStorage.removeItem(KEY); } catch { /* 저장소를 못 쓰면 지울 것도 없다 */ } }
