// 기록은 이 기기 안에만 저장한다.
import {newState, AREAS} from './rules.js';
const KEY = 'kids-learning';
const clamp = (v, lo, hi, or) => Number.isInteger(v) && v >= lo && v <= hi ? v : or;

// 저장된 값이나 가져온 파일을 점검해 쓸 수 있는 상태로 만든다. 우리 기록이 아니면 null
export function clean(raw) {
  if (!raw || typeof raw !== 'object' || raw.v !== 1 || typeof raw.name !== 'string' || !raw.items || typeof raw.items !== 'object') return null;
  const s = {...newState(), ...raw};
  s.name = s.name.slice(0, 10);
  s.hero = clamp(raw.hero, 0, 11, null);
  s.done = clamp(raw.done, 0, 9999, 0);
  for (const a in AREAS) { s.weeks[a] = clamp(raw.weeks?.[a], 1, 4, 1); s.choices[a] = clamp(raw.choices?.[a], 2, 4, 3); }
  s.items = Object.fromEntries(Object.entries(raw.items).filter(([id, it]) => /^(han|num|think|eng)\/.+/.test(id) && it && it.area === id.split('/')[0] && Number.isInteger(it.step) && Number.isInteger(it.due)));
  s.stats = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
  s.wear = raw.wear && typeof raw.wear === 'object' ? raw.wear : {};
  s.today = raw.today && raw.today.n === s.done + 1 && Array.isArray(raw.today.did) ? raw.today : null;
  return s;
}
export function load() { try { return clean(JSON.parse(localStorage.getItem(KEY))) ?? newState(); } catch { return newState(); } }
export function save(state) { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } }
export function erase() { try { localStorage.removeItem(KEY); } catch { /* 저장소를 못 쓰면 지울 것도 없다 */ } }
