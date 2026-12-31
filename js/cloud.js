// 인터넷 저장소(Firebase 실시간 데이터베이스). 이름과 생일로 만든 번호 아래에 학습 기록 하나를 둔다.
// 저장소 주소. Firebase 화면에서 받은 주소를 그대로 적는다. 비어 있으면 이 기기에만 저장된다
export const DB = 'https://my-quest-9a176-default-rtdb.asia-southeast1.firebasedatabase.app';
// PC 에서 확인할 때는 진짜 저장소 대신 serve.js 의 가짜 저장소를 쓴다
const base = () => ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:8771' : DB.replace(/\/+$/, '');

// 이름과 생일로 기록의 번호를 만든다. 이름과 생일이 주소에 드러나지 않고, 여러 이름을 빠르게 넣어 보기 어렵게 일부러 오래 계산한다
export async function idOf(name, birth) {
  const bytes = t => new TextEncoder().encode(t), who = `${name.normalize('NFC').replace(/\s+/g, '').toLowerCase()}|${birth}`;
  const key = await crypto.subtle.importKey('raw', bytes(who), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: bytes('kids-learning'), iterations: 300000}, key, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function call(id, method, body) {
  if (!base()) throw new Error('저장소 주소가 없습니다');
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 10000);
  try {
    const r = await fetch(`${base()}/records/${id}.json`, {method, body: body && JSON.stringify(body), signal: stop.signal, cache: 'no-store'});
    return {status: r.status, value: r.ok ? await r.json() : null};
  } finally { clearTimeout(timer); }
}
const must = r => { if (r.status !== 200) throw new Error(`저장소 오류 ${r.status}`); return r.value; };

/* 저장하는 모양: {rev: 저장 번호, data: 기록(JSON 글자)}. 이름을 바꾸면 예전 번호에는 {rev, moved: 새 번호} 를 남긴다
   저장소 규칙(firebase-rules.json)은 rev 가 지금보다 꼭 1 클 때만 받는다. 다른 기기가 먼저 저장했으면 거절(401)되어 서로 덮어쓰지 않는다 */
export const db = {
  read: async id => must(await call(id, 'GET')),
  // 저장했으면 true, 다른 기기가 먼저 저장했으면 false
  async write(id, body) { const r = await call(id, 'PUT', body); if (r.status === 401) return false; must(r); return true; },
  remove: async id => { must(await call(id, 'DELETE')); }
};
