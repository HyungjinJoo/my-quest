// 가족 목소리: 이 기기 안에만 저장한다. 학습 기록(store.js)과 따로 두어 서로 영향을 주지 않는다.
import {call} from './rules.js';

// 먼저 녹음할 문장. 한 달치를 모의 실행해 자주 나온 순서로 뽑았다. 앱이 말하는 문장과 글자 하나까지 같아야 들린다
export const phrases = name => { const me = call(name); return [
  `${me}, 이제 우리 친구야!`, '딩동댕!', '우아, 맞았어!', '정말 잘했어!', '그림을 찾아봐.', '최고야!', '바로 그거야!', '다시 해 볼까?', `${me}!`, '이 소리가 나는 글자를 찾아봐.',
  `${me}, 잘했어! 친구가 생겼어.`, '다음 도깨비를 만나러 가자!', `${me}, 해냈어!`, '이 글자를 찾아봐.', `${me}, 친구 도깨비가 길에서 기다리고 있어!`, '반짝이는 친구를 눌러 봐.', '친구야, 나 좀 도와줘!', '고마워! 역시 내 친구야!', '모두 몇 개일까?', '한 번만 더!',
  '몇 개가 남았을까?', '반짝이는 도깨비를 눌러 봐!', '더 놀고 싶으면 골라 봐. 쉬어도 좋아!', '오늘도 정말 멋진 모험이었어!', '차례대로 놓여 있어. 다음에는 뭐가 올까?', '아.', '손가락으로 따라 써 봐.', '글자 두 개를 붙여서 소리를 만들어 볼까?', '오.', '가.'
]; };

// 말소리의 앞뒤 빈 곳을 찾고, 작게 녹음된 소리는 키울 만큼을 정한다. 말소리가 없으면 null
export function trim(samples, rate) {
  let peak = 0; for (const v of samples) peak = Math.max(peak, Math.abs(v));
  if (peak < .01) return null;
  const loud = v => Math.abs(v) > peak * .06; let a = 0, b = samples.length - 1;
  while (!loud(samples[a])) a++; while (!loud(samples[b])) b--;
  const start = Math.max(0, a / rate - .08), end = Math.min(samples.length / rate, b / rate + .2);
  return {start, length: end - start, gain: Math.min(4, .9 / peak)};
}

/* ---------- 저장 ---------- */
let opened;
const open = () => opened ??= new Promise((ok, no) => {
  const r = indexedDB.open('kids-learning-voice', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('clips'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
}).catch(e => { opened = null; throw e; });
async function run(mode, work) {
  const tx = (await open()).transaction('clips', mode), result = work(tx.objectStore('clips'));
  await new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error); });
  return result;
}
export async function loadClips() {
  const [keys, values] = await run('readonly', s => [s.getAllKeys(), s.getAll()]);
  return new Map(keys.result.map((t, i) => [t, values.result[i]]));
}
export const saveClips = entries => run('readwrite', s => { for (const [t, c] of entries) s.put(c, t); });
export const removeClip = t => run('readwrite', s => { s.delete(t); });
export const removeAll = () => run('readwrite', s => { s.clear(); });

/* ---------- 다른 기기로 옮기는 파일 ---------- */
const KIND = 'family-voice';
export function pack(clips) {
  const text = data => { const b = new Uint8Array(data); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
  return JSON.stringify({v: 1, kind: KIND, clips: [...clips].map(([t, c]) => ({t, type: c.type, data: text(c.data)}))});
}
// 우리 목소리 파일이 아니면 null. 망가진 항목은 뺀다
export function unpack(json) {
  let raw; try { raw = JSON.parse(json); } catch { return null; }
  if (raw?.kind !== KIND || raw.v !== 1 || !Array.isArray(raw.clips)) return null;
  const out = new Map();
  for (const c of raw.clips) try {
    if (typeof c.t !== 'string' || !c.t || c.t.length > 100 || typeof c.type !== 'string' || typeof c.data !== 'string') continue;
    const data = Uint8Array.from(atob(c.data), x => x.charCodeAt(0)).buffer; if (data.byteLength) out.set(c.t, {type: c.type, data});
  } catch { /* 망가진 항목은 건너뛴다 */ }
  return out;
}
