// 개발용: 브라우저에서 앱을 끝까지 자동으로 풀어 본다. 콘솔에서 (await import('/dev/autoplay.js')).run(20)
const real = window.setTimeout.bind(window), wait = ms => new Promise(r => real(r, ms)), $ = id => document.getElementById(id);
import {count} from '../js/lesson.js';
export const log = {errors: [], types: {}, days: 0};
let offset = 0; const RealDate = Date;
export function prepare(speed = 10) {
  window.setTimeout = (f, t = 0, ...a) => real(f, t >= 15000 ? t : t / speed, ...a);
  speechSynthesis.speak = u => real(() => u.onend?.(), 4);
  AudioBufferSourceNode.prototype.start = function () { real(() => this.onended?.(), 4); }; // 소리 파일도 기다리지 않는다
  Element.prototype.setPointerCapture = () => {};
  if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('마이크 없음'));
  window.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + offset * 864e5); } };
  addEventListener('error', e => log.errors.push(e.message)); addEventListener('unhandledrejection', e => log.errors.push(String(e.reason)));
}
export const nextDay = (n = 1) => { offset += n; };
const fire = (el, type, x = 0, y = 0) => el.dispatchEvent(new PointerEvent(type, {bubbles: true, pointerId: 1, clientX: x, clientY: y}));
const tap = el => { fire(el, 'pointerdown'); fire(el, 'pointerup'); };
const NUM = Object.fromEntries(Array.from({length: 20}, (_, i) => [count(i + 1), i + 1]));
export function kind() { const b = $('board'); return b.querySelector('.page') ? 'page' : b.querySelector('.trace') ? 'trace' : b.querySelector('.merge') ? 'merge' : b.querySelector('.basket') ? 'count' : b.querySelector('.math') ? 'math' : b.querySelector('.bins') ? 'sort' : b.querySelector('.mic') ? 'say' : b.querySelector('.seq .set, .opt.big') ? 'order' : b.querySelector('.opts') ? 'pick' : ''; }
export function step() {
  const b = $('board'), k = kind(), opts = [...b.querySelectorAll('.opt:not(.gone):not([data-try])')]; if (!k) return; log.types[k] = (log.types[k] ?? 0) + 1;
  const guess = () => { const o = opts[Math.floor(Math.random() * opts.length)]; if (o && !b.querySelector('.right')) { o.dataset.try = 1; o.click(); } };
  if (k === 'say' && Math.random() < .3) b.querySelector('.mic:not([hidden])')?.click();
  if (k === 'page' || k === 'say') { const o = b.querySelector('.ok:not([hidden])'); o?.click(); }
  else if (k === 'trace') { const s = b.querySelector('svg'); if (s.matches('.good')) return; const r = s.getBoundingClientRect(); for (const p of s.querySelectorAll('.guide path')) { const at = l => { const q = p.getPointAtLength(l); return [r.x + q.x * r.width / 100, r.y + q.y * r.height / 100]; }, L = p.getTotalLength(); fire(s, 'pointerdown', ...at(0)); for (let l = 0; l <= L; l += 5) fire(s, 'pointermove', ...at(l)); fire(s, 'pointermove', ...at(L)); fire(s, 'pointerup', ...at(L)); } }
  else if (k === 'merge' || k === 'order') { const l = [...b.querySelectorAll('.opt:not(.gone)')]; if (l.length) tap(l[Math.floor(Math.random() * l.length)]); }
  else if (k === 'sort') { const l = [...b.querySelectorAll('.opt:not(.gone)')], bins = b.querySelectorAll('.bin'); if (l.length) { tap(l[0]); bins[Math.floor(Math.random() * 2)].click(); } }
  else if (k === 'count') { const ok = b.querySelector('.ok'); if (ok.disabled) return; const n = NUM[$('talk').textContent.match(/(\S+) 개를 바구니/)?.[1]], basket = b.querySelector('.basket'); if (!n) return; while (basket.children.length < n) tap(b.querySelector('.pile .thing')); ok.click(); }
  else if (k === 'math') { const t = [...b.querySelectorAll(b.querySelector('.give') ? '.main .thing' : Math.random() < .2 ? '.main .thing' : '.side .thing')].filter(x => !x.disabled); if (t.length) tap(t[0]); else guess(); }
  else guess();
}
// 퀘스트를 count 번 진행한다. 그날 할 과목이 없으면 다음 날로 넘긴다. only 를 주면 그 과목만 한다. stop(kind) 가 참이면 그 화면에서 멈춘다
export async function run(count, stop, only) {
  for (let i = 0; i < count; i++) {
    for (let t = 0; ; t++) {
      if (t > 6000) throw new Error(`멈춤: ${document.querySelector('main>section:not([hidden])').id} / ${kind()} / ${$('talk').textContent}`);
      const on = id => !$(id).hidden;
      if (on('town')) { const g = document.querySelector(`.gate:not(.over)${only ? `[data-s=${only}]` : ''}`); if (g) g.click(); else { nextDay(); log.nights = (log.nights ?? 0) + 1; document.querySelector('#closet .back').click(); } }
      else if (on('map')) document.querySelector('.room.now')?.click();
      else if (on('room')) { if (stop?.(kind())) return 'stopped'; step(); }
      else if (on('clear')) { log.days++; $('clear').querySelector('.back').click(); await wait(30); break; }
      await wait(12);
    }
  }
  return JSON.parse(JSON.stringify(log));
}
