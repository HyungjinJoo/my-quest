// 놀이 화면. play(q) 는 문제를 다 풀면 첫 시도에 맞혔는지(true/false)를, 점수가 없는 놀이면 null 을 돌려준다.
import {look} from './art.js';
import {strokePaths, tracer} from './strokes.js';
import * as voice from './voice.js';

const LETTER = /[A-Za-zㄱ-힣]|\d(?!\uFE0F?\u20E3)/, pics = v => v.match(/\p{Extended_Pictographic}\uFE0F?(\u200D\p{Extended_Pictographic}\uFE0F?)*/gu)?.length ?? 1;
// 네 글자가 넘으면 글로 보고 작게 쓴다. 그림이 둘 이상이면 나란히 들어가게 줄인다
const texty = v => typeof v === 'string' && LETTER.test(v) && v.length > 3;
const face = v => typeof v === 'object' ? look(v) : `<span class="${!LETTER.test(v) ? pics(v) > 1 ? 'emo pair' : 'emo' : texty(v) ? 'word text' : v.length > 1 ? `word long${/^\d+$/.test(v) ? ' num' : v.length > 2 ? ' three' : ''}` : 'word'}">${v}</span>`;
const pause = ms => new Promise(r => setTimeout(r, ms));
const nudge = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

// 놓은 자리에서 새 자리로 부드럽게 날아간다. spot 은 마지막으로 놓거나 누른 물건이 있던 자리
let spot = null;
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
function fly(el, from = spot) {
  if (!el || !from || calm()) return;
  const to = el.getBoundingClientRect(), dx = from.x + from.width / 2 - to.x - to.width / 2, dy = from.y + from.height / 2 - to.y - to.height / 2;
  if (Math.hypot(dx, dy) < 2) return;
  el.animate([{translate: `${dx}px ${dy}px`, scale: 1.1, zIndex: 9, position: 'relative'}, {translate: '0 0', scale: 1, zIndex: 9, position: 'relative'}], {duration: 260, easing: 'cubic-bezier(.3,1.25,.5,1)'});
}
// 끌어 놓기. 손가락을 거의 움직이지 않았으면 누른 것으로 본다. 놓을 곳이 맞지 않으면 제자리로 돌아간다.
// sound 를 주면(숫자 놀이) 집을 때, 끄는 동안, 제자리로 돌아갈 때 소리가 난다
const SLIDE = 45, SLIDE_MS = 70; // 이만큼 움직일 때마다 한 번, 아무리 빨라도 이 시간에 한 번
const WOBBLE = 16, QUICK = 300, QUICK_WOBBLE = 40; // 아이 손가락은 누를 때도 미끄러진다. 짧게 눌렀으면 더 봐준다
const NEAR = 40; // 놓을 곳에서 이만큼 벗어나도 넣어 준다
const STILL = 700; // 이만큼 움직임이 없으면 놓친 것으로 보고 새로 누른 것을 끈다
// 한 번에 하나만 끈다. 다른 손가락이나 손바닥이 닿아도 흔들리지 않는다: {el, touch, at(마지막으로 움직인 때), drop(지금 자리에 놓기), stop(제자리로)}
// 손을 뗐다는 신호가 안 오는 일이 있다. 그때 이 값이 남으면 그 뒤로 아무것도 끌 수 없으므로, 아래 여러 길로 반드시 비운다
let holding = null;
if (typeof window !== 'undefined') {
  for (const type of ['touchend', 'touchcancel']) window.addEventListener(type, e => { const h = holding; if (h?.touch && !e.touches.length) setTimeout(() => { if (holding === h) type === 'touchend' ? h.drop() : h.stop(); }, 60); }, {capture: true, passive: true});
  window.addEventListener('blur', () => holding?.stop()); document.addEventListener('visibilitychange', () => holding?.stop());
}
function draggable(el, zones, onDrop, onTap, sound) {
  el.onpointerdown = e => {
    if (el.disabled || e.button > 0) return;
    if (holding) { if (holding.el.isConnected && !e.isPrimary && performance.now() - holding.at < STILL) return; holding.stop(); }
    try { el.setPointerCapture(e.pointerId); } catch { /* 이미 뗀 손가락 */ }
    el.getAnimations().forEach(a => a.cancel()); el.classList.add('held');
    const id = e.pointerId, x = e.clientX, y = e.clientY, began = e.timeStamp, home = el.getBoundingClientRect(); let far = 0, px = x, py = y, fx = x, fy = y, last = 0, over = null;
    // 손가락이나 물건 가운데가 닿은 곳 가운데 가장 가까운 곳
    const aim = (fx, fy) => {
      const cx = home.x + home.width / 2 + fx - x, cy = home.y + home.height / 2 + fy - y; let best = null, near = NEAR;
      for (const z of zones()) { const b = z.getBoundingClientRect(), d = Math.min(...[[fx, fy], [cx, cy]].map(([a, c]) => Math.hypot(Math.max(b.left - a, 0, a - b.right), Math.max(b.top - c, 0, c - b.bottom)))); if (d < near) { near = d; best = z; } }
      return best;
    };
    const light = z => { if (z === over) return; over?.classList.remove('aim'); over = z; over?.classList.add('aim'); };
    const move = m => { if (m.pointerId !== id) return; mine.at = performance.now(); fx = m.clientX; fy = m.clientY; const dx = m.clientX - x, dy = m.clientY - y; far = Math.max(far, Math.hypot(dx, dy)); el.style.translate = `${dx}px ${dy}px`;
      if (far >= WOBBLE) { const z = aim(m.clientX, m.clientY); light(z?.contains(el) ? null : z); }
      if (sound && Math.hypot(m.clientX - px, m.clientY - py) >= SLIDE && m.timeStamp - last >= SLIDE_MS) { px = m.clientX; py = m.clientY; last = m.timeStamp; sound('slide', px / innerWidth); } };
    const end = u => {
      if (u.pointerId !== id) return;
      window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', end, true); window.removeEventListener('pointercancel', end, true); if (holding === mine) holding = null; light(null);
      spot = el.getBoundingClientRect(); el.classList.remove('held'); el.style.translate = '';
      if (u.type === 'pointercancel') return fly(el);
      const zone = aim(u.clientX, u.clientY), quick = u.timeStamp - began < QUICK && far < QUICK_WOBBLE;
      if (far < WOBBLE || quick && (!zone || zone.contains(el))) { fly(el); return onTap?.(el); }
      const parent = el.parentElement;
      if (zone) onDrop(el, zone); else sound?.('back');
      if (el.parentElement === parent && !el.classList.contains('gone')) fly(el); // 넣지 못했으면 제자리로 돌아간다
    };
    const late = type => end({type, pointerId: id, clientX: fx, clientY: fy, timeStamp: performance.now()});
    const mine = holding = {el, touch: e.pointerType === 'touch', at: performance.now(), drop: () => late('pointerup'), stop: () => late('pointercancel')};
    // 물건이 아니라 창에서 듣는다. 손가락을 물건에 붙여 두는 기능이 풀려도 놓치지 않는다
    window.addEventListener('pointermove', move, true); window.addEventListener('pointerup', end, true); window.addEventListener('pointercancel', end, true);
    sound?.('pick');
  };
  // 키보드로도 쓸 수 있게
  el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); spot = el.getBoundingClientRect(); onTap?.(el); } };
}

export function makeGames(board, {say, cheer}) {
  let misses = 0;
  const start = q => { misses = 0; return say(q.say, q.hide ? '잘 듣고 찾아봐!' : ''); };
  // 틀렸을 때: 다시 들려주고, 두 번째부터는 정답이 살짝 움직인다
  async function miss(again, answers) {
    misses++;
    if (misses >= 2) answers().forEach(a => a.classList.add('hint'));
    await say(['다시 해 볼까?', ...[again.say].flat()], again.hide ? '다시 잘 들어 봐!' : '');
  }

  // 보기 중 하나를 고르게 하고, 맞힐 때까지 기다린다
  const choose = (box, options, answer, again) => new Promise(done => {
    box.innerHTML = options.map((o, i) => `<button class="opt ${texty(o) ? 'text' : ''}" data-i="${i}">${face(o)}</button>`).join('');
    box.onclick = e => {
      const b = e.target.closest('.opt'); if (!b || b.disabled) return;
      if (options[b.dataset.i] === answer) { box.onclick = null; b.classList.remove('hint'); b.classList.add('right'); return done(misses === 0); }
      nudge(b, 'no'); voice.effect('no'); miss(again, () => [box.children[options.indexOf(answer)]]);
    };
  });

  const G = {
    async pick(q) {
      board.innerHTML = `${q.seq ? `<div class="seq">${q.seq.map(face).join('')}<span class="blank">?</span></div>` : q.show ? `<div class="show ${q.show.read ? 'reading' : ''}">${face(q.show)}</div>` : ''}<div class="opts ${q.seq || q.show ? '' : q.options.some(texty) ? '' : q.options.length === 4 ? 'four' : 'wide'}"></div>`;
      start(q);
      const ok = await choose(board.querySelector('.opts'), q.options, q.answer, q);
      if (q.seq) board.querySelector('.blank').outerHTML = `<span class="filled">${face(q.answer)}</span>`;
      return ok;
    },

    // 낱말을 한 글자씩 이어서 쓴다. 점수는 없다
    async write(q) {
      const all = [...q.text];
      for (const [i, glyph] of all.entries()) {
        if (glyph === ' ') continue;
        await G.trace({glyph, say: i ? [{t: `${glyph}.`, slow: true}] : q.say, strip: all.map((c, k) => c === ' ' ? ' ' : `<i class="${k < i ? 'done' : k === i ? 'now' : ''}">${c}</i>`).join('')});
        if (i < all.length - 1) { voice.chime([520]); await pause(450); }
        if (!board.isConnected || board.closest('[hidden]')) return null; // 쓰는 사이에 방을 나갔다
      }
      return null;
    },

    // 획마다 동그란 점에서 시작해 끝까지 따라간다. 손가락을 떼도 쓴 데까지는 남고, 점이 그 자리에서 기다린다
    trace: q => new Promise(done => {
      const paths = strokePaths(q.glyph);
      board.innerHTML = `${q.strip ? `<div class="strip word">${q.strip}</div>` : ''}<div class="trace"><svg viewBox="0 0 100 100"><g class="guide">${paths.map(d => `<path d="${d}"/>`).join('')}</g><g class="ink">${paths.map(() => '<path/>').join('')}</g><g class="demo"></g><g class="dot"><circle r="6"/><text y="2.9"></text></g></svg>${q.pic ? `<span class="emo side">${q.pic}</span>` : ''}</div>`;
      start(q);
      const svg = board.querySelector('svg'), ink = svg.querySelectorAll('.ink path'), guide = svg.querySelectorAll('.guide path'), dot = svg.querySelector('.dot'), demo = svg.querySelector('.demo');
      const size = svg.getBoundingClientRect().width || 300, wide = /[가-힣]/.test(q.glyph) ? 10 : 13; // 작은 화면에서도 손가락 굵기만큼은 봐준다
      const pen = tracer(q.glyph, Math.min(17, Math.max(wide, 2600 / size))); let id = null, at = 0, lost = 0, off = false;
      const point = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.x) / r.width * 100, (e.clientY - r.y) / r.height * 100]; };
      const line = pts => 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L');
      // 지금 획의 길을 진하게 하고, 쓰는 방향을 선이 흘러가며 보여 준다
      const show = () => {
        const s = pen.strokes[pen.at], [x, y] = s[pen.head];
        ink.forEach((p, i) => { const pts = i < pen.at || pen.done ? pen.strokes[i] : i === pen.at && pen.head ? s.slice(0, pen.head + 1) : null; if (pts) p.setAttribute('d', line(pts)); });
        guide.forEach((p, i) => p.classList.toggle('now', i === pen.at && !pen.done));
        dot.style.transform = `translate(${x}px,${y}px)`; dot.querySelector('text').textContent = pen.at + 1;
      };
      const lead = () => { demo.innerHTML = pen.done ? '' : `<path pathLength="1" d="${line(pen.strokes[pen.at].slice(pen.head))}"/>`; };
      show(); lead();
      svg.onpointerdown = e => {
        if (pen.done || id !== null && !e.isPrimary && performance.now() - at < STILL) return; // 뗐다는 신호가 빠져도 다시 쓸 수 있다
        if (id !== null) pen.up(); at = performance.now();
        id = e.pointerId; try { svg.setPointerCapture(id); } catch { /* 이미 뗀 손가락 */ } svg.classList.add('writing'); off = pen.down(point(e)) === 'off';
      };
      svg.onpointermove = e => {
        if (e.pointerId !== id) return; at = performance.now();
        const steps = e.getCoalescedEvents?.() ?? []; let moved = false, strokes = 0; // 빠르게 그어도 지나간 점을 모두 받는다
        for (const p of steps.length ? steps : [e]) { const r = pen.move(point(p)); if (r === 'off') off = true; else if (r !== 'stay') moved = true; if (r === 'stroke') strokes++; }
        if (!moved) return;
        off = false; lost = 0; show();
        if (strokes) { lead(); voice.effect('stroke', pen.done ? pen.strokes.length - 1 : pen.at - 1); }
        if (pen.done) { svg.onpointerdown = svg.onpointermove = null; svg.classList.add('good'); svg.classList.remove('writing'); done(null); }
      };
      svg.onpointerup = svg.onpointercancel = e => {
        if (e.pointerId !== id) return;
        id = null; pen.up(); if (pen.done) return;
        svg.classList.remove('writing'); lead(); nudge(dot, 'call');
        if (off && ++lost % 3 === 0) say('동그란 점에서 시작해 볼까?');
      };
    }),

    // 글자 조각을 순서대로 빈칸에 넣는다
    merge: q => new Promise(done => {
      board.innerHTML = `<div class="merge ${q.stack ? 'stack' : ''} ${q.parts.length > 3 || q.parts.some(p => p.length > 3) ? 'tight' : ''}">${q.parts.map((_, i) => `<div class="slot" data-i="${i}"></div>`).join('')}${q.pic ? `<span class="emo side ${pics(q.pic) > 1 ? 'pair' : ''}">${q.pic}</span>` : ''}</div><div class="opts">${q.cards.map((c, i) => `<button class="opt ${texty(c.face) ? 'text' : ''}" data-i="${i}">${face(c.face)}</button>`).join('')}</div>`;
      start(q);
      const slots = [...board.querySelectorAll('.slot')], cards = [...board.querySelectorAll('.opt')]; let left = q.parts.length;
      const put = async (el, zone) => {
        const c = q.cards[el.dataset.i], i = +zone.dataset.i;
        if (q.parts[i] !== c.face || zone.innerHTML) { nudge(el, 'no'); voice.effect('no'); const next = slots.find(z => !z.innerHTML); return miss(q, () => [cards.find(b => !b.classList.contains('gone') && q.cards[b.dataset.i].face === q.parts[next.dataset.i])]); }
        zone.innerHTML = face(c.face); zone.classList.add('set'); fly(zone.firstElementChild); el.classList.add('gone'); el.disabled = true; el.classList.remove('hint'); voice.effect('drop', q.parts.length - left);
        const heard = voice.speak(c.sound); // 옮긴 조각의 소리
        if (--left) return;
        await Promise.all([pause(350), Promise.race([heard, pause(3000)])]); // 마지막 조각 소리를 다 듣고 합친다
        if (!el.isConnected || board.closest('[hidden]')) return; // 듣는 사이에 방을 나갔다
        board.querySelector('.merge').innerHTML = `<div class="show pop">${face(q.result)}${q.pic ? face(q.pic) : ''}</div>`;
        done(misses === 0);
      };
      cards.forEach(el => draggable(el, () => slots, put, () => put(el, slots.find(z => !z.innerHTML))));
    }),

    // 물건을 개수만큼 바구니에 담고 다 됐다고 누른다. 바구니를 누르면 하나를 뺀다
    count: q => new Promise(done => {
      board.innerHTML = `<div class="pile ${q.n > 7 ? 'many' : ''}">${`<button class="thing">${face(q.thing)}</button>`.repeat(q.n > 10 ? q.n + 2 : Math.min(10, q.n + 3))}</div><div class="basket" aria-label="바구니"></div><button class="ok" aria-label="다 담았어요">✓</button>`;
      start(q);
      const pile = board.querySelector('.pile'), basket = board.querySelector('.basket'), move = el => { const into = el.parentElement === pile; (into ? basket : pile).append(el); fly(el); if (into) voice.effect('drop', basket.children.length - 1); else voice.effect('back'); };
      pile.querySelectorAll('.thing').forEach(el => draggable(el, () => [basket, pile], (t, zone) => { if (t.parentElement !== zone) move(t); else voice.effect('back'); }, move, voice.effect));
      board.querySelector('.ok').onclick = e => { if (basket.children.length === q.n) { e.target.disabled = true; done(misses === 0); } else { nudge(basket, 'no'); voice.effect('no'); miss(q, () => []); } };
    }),

    // 그림을 움직여 모으거나 덜어 낸 뒤 개수를 고른다. 맞히면 식을 보여준다
    async math(q) {
      const plus = q.op === '+', thing = `<button class="thing">${face(q.thing)}</button>`;
      board.innerHTML = `<div class="math ${plus ? 'sum' : ''} ${Math.max(q.a, q.a * plus + q.b) <= 5 ? 'few' : ''}"><div class="plate main">${thing.repeat(q.a)}</div><div class="plate side ${plus ? '' : 'give'}">${plus ? thing.repeat(q.b) : ''}</div></div><div class="opts"></div>`;
      const main = board.querySelector('.main'), side = board.querySelector('.side');
      start(q);
      await new Promise(moved => {
        // 모을 때는 왼쪽, 오른쪽 어느 쪽으로 모아도 된다. 덜어 낼 때는 준 것을 도로 가져올 수도 있다
        const over = () => plus ? !main.children.length || !side.children.length : side.children.length === q.b;
        const move = (el, to) => {
          if (el.disabled || el.parentElement === to) return;
          to.append(el); fly(el); if (!plus && to === main) return voice.effect('back');
          voice.effect('drop', Math.max(0, to.children.length - 1 - (!plus ? 0 : to === main ? q.a : q.b)));
          if (!over()) return; voice.effect('full'); board.querySelectorAll('.thing').forEach(t => { t.disabled = true; }); moved();
        };
        board.querySelectorAll('.thing').forEach(el => draggable(el, () => [main, side], move, el => move(el, el.parentElement === main ? side : main), voice.effect));
      });
      if (plus) (main.children.length ? side : main).classList.add('empty');
      say(q.ask);
      const ok = await choose(board.querySelector('.opts'), q.options.map(String), String(q.answer), {say: q.ask});
      board.querySelector('.opts').innerHTML = `<div class="show pop"><span class="word">${q.a} ${plus ? '+' : '−'} ${q.b} = ${q.answer}</span></div>`;
      return ok;
    },

    // 카드를 끌어다 맞는 상자에 넣는다. 카드를 누른 뒤 상자를 눌러도 된다
    sort: q => new Promise(done => {
      board.innerHTML = `<div class="opts">${q.cards.map((c, i) => `<button class="opt" data-i="${i}">${face(c.face)}</button>`).join('')}</div><div class="bins">${q.bins.map((b, i) => `<div class="bin" data-i="${i}" aria-label="${b.name}"><div class="lid">${face(b.icon)}</div><div class="in"></div></div>`).join('')}</div>`;
      start(q);
      const bins = [...board.querySelectorAll('.bin')], cards = [...board.querySelectorAll('.opt')]; let left = q.cards.length, chosen = null;
      const put = (el, bin) => {
        const c = q.cards[el.dataset.i]; chosen?.classList.remove('chosen'); chosen = null;
        if (c.bin !== +bin.dataset.i) { nudge(el, 'no'); voice.effect('no'); return miss(q, () => [bins[c.bin]]); }
        bins.forEach(b => b.classList.remove('hint')); bin.querySelector('.in').insertAdjacentHTML('beforeend', face(c.face)); fly(bin.querySelector('.in').lastElementChild); el.classList.add('gone'); el.disabled = true;
        const same = bin.querySelector('.in').children.length; voice.effect('drop', same - 1);
        if (!--left) return done(misses === 0);
        if (same === q.cards.filter(o => o.bin === c.bin).length) voice.effect('full'); // 같은 것끼리 다 모였다
      };
      cards.forEach(el => draggable(el, () => bins, put, () => { chosen?.classList.remove('chosen'); chosen = el; el.classList.add('chosen'); say(['어느 상자에 넣을까?']); }, voice.effect));
      bins.forEach(b => { b.onclick = () => { if (!chosen) return; spot = chosen.getBoundingClientRect(); put(chosen, b); }; });
    }),

    order: q => new Promise(done => {
      board.innerHTML = `<div class="seq">${q.answer.map(() => '<span class="blank"></span>').join('')}</div><div class="opts">${q.cards.map((c, i) => `<button class="opt big" data-i="${i}">${face(c)}</button>`).join('')}</div>`;
      start(q);
      const blanks = [...board.querySelectorAll('.blank')], cards = [...board.querySelectorAll('.opt')]; let step = 0;
      const put = el => {
        const c = q.cards[el.dataset.i];
        if (c !== q.answer[step]) { nudge(el, 'no'); voice.effect('no'); return miss(q, () => [cards[q.cards.indexOf(q.answer[step])]]); }
        blanks[step].innerHTML = face(c); blanks[step].classList.add('set'); fly(blanks[step].firstElementChild); el.classList.add('gone'); el.classList.remove('hint'); el.disabled = true; voice.effect('drop', step);
        if (++step === q.answer.length) done(misses === 0);
      };
      cards.forEach(el => draggable(el, () => blanks, put, put, voice.effect));
    }),

    // 듣고 따라 말하기. 녹음을 못 하면 말해 보고 넘어간다
    say: q => new Promise(done => {
      board.innerHTML = `<div class="show talk"><span class="word">${q.text}</span></div><div class="opts"><button class="mic" aria-label="말하기"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><rect x="8.500" y="2.500" width="7" height="12" rx="3.500" fill="#fff"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.500"/></svg></button><button class="ok" aria-label="다음" hidden>▶</button></div>`;
      const mic = board.querySelector('.mic'), next = board.querySelector('.ok'), finish = () => { next.hidden = false; };
      let now = null; const able = voice.canRecord();
      const heard = start(q);
      mic.hidden = !able;
      heard.then(async () => { await pause(4000); finish(); }); // 마이크를 누르지 않아도 넘어갈 수 있다
      mic.onclick = async () => {
        if (now) return now.stop();
        if (mic.dataset.busy) return; mic.dataset.busy = 1; voice.hush();
        try { now = await voice.record(); mic.classList.add('on'); const {done: played} = now; const off = () => mic.classList.remove('on'); setTimeout(off, 5000); await played; off(); }
        catch { mic.hidden = true; await say(['괜찮아. 큰 소리로 말해 볼까?', q.text]); await pause(1500); }
        now = null; delete mic.dataset.busy; finish();
      };
      next.onclick = () => { voice.hush(); done(null); };
    })
  };
  return async q => { holding = null; const ok = await G[q.type](q); await cheer(q, ok); return ok; };
}
