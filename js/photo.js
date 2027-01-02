// 영웅 얼굴 사진: 이 기기 안에만 저장한다. 학습 기록(store.js)과 따로 두어 서로 영향을 주지 않는다.

/* ---------- 자를 자리 ---------- */
// v = {x, y, z}. x, y 는 동그라미 가운데가 사진의 어디인지(0~1), z 는 키운 정도. w, h 는 사진 크기
export const START = {x: .5, y: .45, z: 1.5}, ZOOM = 4;
const side = (z, w, h) => Math.min(w, h) / z;
// 동그라미가 사진 밖으로 나가지 않게 한다. 잘못된 값은 처음 자리로 돌린다
export function fit(v, w, h) {
  const num = (n, or) => Number.isFinite(n) ? n : or, between = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const z = between(num(v?.z, START.z), 1, ZOOM), rx = side(z, w, h) / 2 / w, ry = side(z, w, h) / 2 / h;
  return {x: between(num(v?.x, START.x), rx, 1 - rx), y: between(num(v?.y, START.y), ry, 1 - ry), z};
}
// 사진에서 잘라 낼 정사각형
export function square(v, w, h) { const f = fit(v, w, h), size = side(f.z, w, h); return {x: f.x * w - size / 2, y: f.y * h - size / 2, size}; }

/* ---------- 사진 읽기와 자르기 ---------- */
const BIG = 1000, FACE = 360;
const open = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => i.naturalWidth ? ok(i) : no(new Error('빈 사진')); i.onerror = () => no(new Error('읽을 수 없는 사진')); i.src = src; });
function paint(w, h, work) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); work(x); return c.toDataURL('image/jpeg', .88);
}
// 고른 파일을 작게 줄인다. 다시 그리므로 찍은 곳 같은 정보는 남지 않는다
export async function shrink(file) {
  const url = URL.createObjectURL(file);
  try { const i = await open(url), r = Math.min(1, BIG / Math.max(i.naturalWidth, i.naturalHeight)), w = Math.max(1, Math.round(i.naturalWidth * r)), h = Math.max(1, Math.round(i.naturalHeight * r)); return {src: paint(w, h, x => x.drawImage(i, 0, 0, w, h)), w, h}; }
  finally { URL.revokeObjectURL(url); }
}
export async function cut({src, w, h}, view) {
  const i = await open(src), s = square(view, w, h); return paint(FACE, FACE, x => x.drawImage(i, s.x, s.y, s.size, s.size, 0, 0, FACE, FACE));
}

/* ---------- 홈 화면 아이콘 ---------- */
// 아이폰과 아이패드는 '홈 화면에 추가'를 누를 때 이 태그의 그림을 쓴다. 사진은 어디에도 올리지 않고 주소 안에 그림째로 넣는다
const ICON = 180; let turn = 0, plain;
export async function setIcon(face) {
  const link = document.querySelector('link[rel=apple-touch-icon]'), mine = ++turn; if (!link) return;
  plain ??= link.getAttribute('href'); let href = plain;
  if (face) try {
    const i = await open(face), c = document.createElement('canvas'); c.width = c.height = ICON;
    c.getContext('2d').drawImage(i, 0, 0, ICON, ICON); href = c.toDataURL('image/png');
  } catch { /* 그리지 못하면 원래 그림을 쓴다 */ }
  if (mine === turn) link.setAttribute('href', href); // 그리는 사이에 사진이 또 바뀌었으면 나중 것만 쓴다
}

/* ---------- 저장 ---------- */
// 저장하는 것: {src: 줄인 사진, w, h, view: 자를 자리, face: 잘라 낸 얼굴}. 망가진 것은 없는 것으로 본다
const jpeg = s => typeof s === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
export const checked = p => p && jpeg(p.src) && jpeg(p.face) && p.w > 0 && p.h > 0 ? {src: p.src, w: p.w, h: p.h, view: fit(p.view, p.w, p.h), face: p.face} : null;
let opened;
const base = () => opened ??= new Promise((ok, no) => {
  const r = indexedDB.open('kids-learning-photo', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
}).catch(e => { opened = null; throw e; });
async function run(mode, work) {
  const tx = (await base()).transaction('photos', mode), result = work(tx.objectStore('photos'));
  await new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error); });
  return result;
}
export const loadPhoto = async () => checked((await run('readonly', s => s.get('hero'))).result);
export const savePhoto = p => run('readwrite', s => { s.put(p, 'hero'); });
export const removePhoto = () => run('readwrite', s => { s.delete('hero'); });
