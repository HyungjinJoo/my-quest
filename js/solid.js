// 입체 그림: dev/3d 의 3D 모형을 미리 그려 둔 사진(art/*.webp)을 겹쳐 쓴다. 자리는 art.js 의 선 그림과 같은 칸을 쓴다.
import {BOX, HOLE} from './solid-map.js';
const KEY = 'kids-learning-look'; // 학습 기록과 따로, 이 기기에만 남긴다
let on = false, uid = 0;
export const isSolid = () => on;
// 부모가 고른 그림 모양. 고른 적이 없으면 입체 그림
export const wantsSolid = () => { try { return localStorage.getItem(KEY) !== 'flat'; } catch { return true; } };
export function setSolid(v) { on = v; if (typeof document !== 'undefined') document.documentElement.classList.toggle('solid', v); }
export function chooseLook(v) { try { localStorage.setItem(KEY, v ? 'solid' : 'flat'); } catch { /* 저장하지 못하면 앱을 닫을 때까지만 바뀐다 */ } setSolid(v); }

const file = n => `art/${n}.webp`, known = n => n && BOX[n];
const pic = n => { if (!known(n)) return ''; const [x, y, w, h] = BOX[n]; return `<image href="${file(n)}" x="${x}" y="${y}" width="${w}" height="${h}"/>`; };
// 사진은 선 그림에서와 같은 자리(가운데 150,134 반지름 72)에 그린 뒤 모형의 동그란 창으로 옮긴다
function faceIn(i, src) {
  const [x, y, rx, ry] = HOLE[i], c = `p3d${uid++}`;
  return `<g transform="translate(${x} ${y}) scale(${rx / 72} ${ry / 72}) translate(-150 -134)"><defs><clipPath id="${c}"><circle cx="150" cy="134" r="72"/></clipPath><radialGradient id="${c}s" cx=".5" cy=".56" r=".53"><stop offset=".78" stop-color="#33244d" stop-opacity="0"/><stop offset="1" stop-color="#33244d" stop-opacity=".38"/></radialGradient></defs>
    <image class="face" href="${src}" x="78" y="62" width="144" height="144" preserveAspectRatio="xMidYMid slice" clip-path="url(#${c})"/><circle cx="150" cy="134" r="72" fill="url(#${c}s)"/></g>`;
}
// i: 동물 차례(12는 길잡이 고양이)
export const hero3d = (i, wear, src) => `<svg viewBox="-10 -72 320 406" aria-hidden="true">${pic(wear.cape)}${src ? pic(`a_${i}_f`) + faceIn(i, src) : pic(`a_${i}`)}${pic(wear.badge)}${pic(wear.hand)}${pic(wear.hat)}</svg>`;
// 손에 드는 것은 주먹에 가린 데가 없는 그림(_i)이 따로 있다
export const gear3d = g => { const id = BOX[`${g}_i`] ? `${g}_i` : g, [x, y, w, h] = BOX[id]; return `<svg viewBox="${x} ${y} ${w} ${h}" aria-hidden="true">${pic(id)}</svg>`; };
export const goblin3d = (key, mood) => `<svg class="who" viewBox="-20 -66 340 396" aria-hidden="true">${pic(`g_${key}_${mood >= 1 ? 2 : mood >= .5 ? 1 : 0}`)}</svg>`;
export const house3d = done => `<svg viewBox="28 68 250 262" aria-hidden="true">${pic(`h_${Math.min(done, 16)}`)}</svg>`;
const TOP = {sky: '#309ffb', town: '#309ffb', in1: '#309ffb', in2: '#309ffb', in3: '#25186b', in4: '#6795fb'};
export function scene3d(kind, week) { const n = kind === 'map' || kind === 'room' ? `in${week}` : kind; return `<rect y="-1200" width="1200" height="2020" fill="${TOP[n]}"/><image href="${file(`bg-${n}`)}" width="1200" height="820" preserveAspectRatio="none"/>`; }
// 길의 윗면과 옆면 색
export const ROAD = [['#ffeec4', '#c99f62'], ['#fffaf0', '#cfa468'], ['#d9ccff', '#5d48b3'], ['#ffe59a', '#d3a24a']];

// 첫 화면에 나올 그림을 미리 읽는다. 하나라도 못 읽으면 false
const kept = []; // 읽은 그림을 놓지 않아야 다시 그릴 때 깜빡이지 않는다
export function preload(names) {
  return Promise.all(names.filter(n => n.startsWith('bg-') || known(n)).map(n => { const i = new Image(); i.src = file(n); kept.push(i); return i.decode(); })).then(() => true, () => false);
}
