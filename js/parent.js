// 부모 화면
import {iconHtml, placeNow} from './help.js';
import {AREAS, owner, status, dayKey, homeOpen, homeNext, homeCount, HOMES, MONTH, PACKS, SHIFT, learned, openPacks, packsFor, openDay, slotOf, isFeast, setProgress, SUBJECTS, josa} from './rules.js';
import {PLACE, labelOf, idsOf} from './lesson.js';
import {readFile} from './store.js';
import {phrases, loadClips, saveClips, removeClip, removeAll, pack, unpack} from './family.js';
import {koDay, sendMemo} from './memo.js';
import * as voice from './voice.js';
import {ANIMALS, drawHero, setFace} from './art.js';
import {isSolid} from './solid.js';
import {START, ZOOM, fit, square, shrink, cut, loadPhoto, savePhoto, removePhoto, setIcon} from './photo.js';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// 아이가 실수로 누르지 않게 3초 동안 눌러야 하는 단추. 짧게 누르면 tip 을 한다
export function holdFor(el, act, tip) {
  let timer; const release = () => { clearTimeout(timer); el.classList.remove('hold'); };
  el.onpointerdown = () => { release(); el.classList.add('hold'); timer = setTimeout(() => { release(); act(); }, 3000); };
  el.onpointerup = el.onpointerleave = el.onpointercancel = release; el.onclick = tip;
}

// 파일로 내보낸다. 공유 창을 쓸 수 있으면 공유 창으로. 보여 줄 말을 돌려준다
async function send(text, name) {
  const file = new File([text], name, {type: 'application/json'});
  if (navigator.canShare?.({files: [file]})) { try { await navigator.share({files: [file]}); return '내보냈어요.'; } catch (e) { if (e.name === 'AbortError') return ''; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return '파일로 저장했어요.';
}

/* ---------- 가족 목소리 ---------- */
let mic = null; // 지금 녹음 중이면 {t, stop}
function familyCard(card, nameOf) {
  let clips = new Map(), busy = false, open = false, playing = null; // playing: 듣고 있는 문장 {t}
  const gone = () => !card.isConnected || card.closest('[hidden]');
  const list = () => phrases(nameOf()), $ = s => card.querySelector(s), msg = t => { const m = $('#f-msg'); if (m) m.textContent = t; };
  const use = async () => { clips = await loadClips(); voice.setClips(clips); };
  // at 을 주면 알림을 그 문장 바로 아래에, 없으면 단추 위에 보여 준다
  function draw(note = '', at = '') {
    const status = `<p id="f-msg" role="status">${esc(note)}</p>`;
    const all = list(), done = all.filter(t => clips.has(t)).length, able = voice.canRecord();
    card.innerHTML = `<h2>가족 목소리</h2><p>녹음한 문장은 기계 음성 대신 가족 목소리로 들려요. 목소리는 이 기기에만 저장돼요.</p>
    <p class="goal"><b>${all.length}문장 중 ${done}문장 녹음했어요</b></p><div class="bar"><i style="width:${done / all.length * 100}%"></i></div>
    ${able ? '' : '<p>이 화면에서는 녹음할 수 없어요. 사파리나 크롬으로 열어 주세요.</p>'}
    <details ${open ? 'open' : ''}><summary class="small">문장 보고 녹음하기</summary><ol class="lines">${all.map((t, i) => { const has = clips.has(t), on = mic?.t === t;
      return `<li class="${has ? 'has' : ''}"><span>${esc(t)}</span><span class="row"><button class="small ${on ? 'danger' : ''}" data-do="rec" data-i="${i}" aria-label="${esc(t)} ${on ? '멈추기' : has ? '다시 녹음' : '녹음'}" ${!able || busy || mic && !on ? 'disabled' : ''}>${on ? '■ 멈추기' : has ? '다시 녹음' : '● 녹음'}</button>${has && !on ? `<button class="small" data-do="play" data-i="${i}" aria-label="${esc(t)} 듣기" ${busy || mic ? 'disabled' : ''}>${playing?.t === t ? '♪ 듣는 중' : '듣기'}</button><button class="small" data-do="del" data-i="${i}" aria-label="${esc(t)} 지우기" ${busy || mic ? 'disabled' : ''}>지우기</button>` : ''}</span>${t === at ? status : ''}</li>`; }).join('')}</ol></details>
    ${at ? '' : status}
    <p class="note">앱을 지우면 목소리도 사라져요. 녹음한 뒤 내보내 보관해 두세요. 파일에는 아이 이름과 목소리가 들어 있으니 공개된 곳에 올리지 마세요.</p>
    <div class="row"><button class="small" id="f-out" ${clips.size ? '' : 'disabled'}>목소리 내보내기</button><label class="small file" for="f-in">목소리 가져오기<input id="f-in" type="file" accept="application/json,.json"></label><button class="small danger press" id="f-del" ${clips.size ? '' : 'disabled'}><span>목소리 모두 지우기</span></button></div>`;
    $('details').ontoggle = e => { open = e.target.open; };
    $('#f-out').onclick = async () => msg(await send(pack(clips), `가족목소리-${dayKey()}.json`));
    $('#f-in').onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      const text = await file.text().catch(() => ''), got = unpack(text); e.target.value = '';
      if (!got) return msg('이 앱에서 내보낸 목소리 파일이 아니에요. 지금 목소리는 그대로예요.');
      msg('목소리를 확인하고 있어요…');
      const good = []; const mine = /^\{[^[]*"made": ?true/.test(text); // 만들어 드린 목소리는 직접 녹음한 문장을 덮어쓰지 않는다
      for (const x of got) if (mine && clips.has(x[0]) && clips.get(x[0]).type !== x[1].type) got.delete(x[0]); else if (await voice.playable(x[1])) good.push(x);
      try { await saveClips(good); await use(); } catch { return msg('목소리를 저장하지 못했어요. 기기의 저장 공간을 확인해 주세요.'); }
      draw(`${good.length}문장을 가져왔어요.${got.size > good.length ? ` 이 기기에서 들을 수 없는 ${got.size - good.length}문장은 뺐어요.` : ''}`);
    };
    holdFor($('#f-del'), async () => {
      try { await removeAll(); await use(); draw('목소리를 모두 지웠어요.'); } catch { msg('지우지 못했어요. 앱을 닫았다가 다시 열어 주세요.'); }
    }, () => msg('3초 동안 꾹 누르면 녹음한 목소리가 모두 사라져요. 되돌릴 수 없어요.'));
  }
  // 누른 것이 보이게 바로 표시하고, 소리가 안 나면 알려 준다
  async function play(t, first = '', fail = '소리가 나지 않았어요. 듣기를 한 번 더 눌러 주세요.') {
    const mine = playing = {t}, heard = voice.hear(t); draw(`${first}들려주고 있어요…`, t); // 소리는 누른 순간 먼저 켠다
    const ok = await heard; if (playing !== mine) return;
    playing = null; if (!gone()) draw(ok ? first.trim() : first + fail, t);
  }
  async function rec(t) {
    if (mic) return mic.stop();
    if (busy) return;
    busy = true; playing = null; voice.hush(); draw('마이크를 켜고 있어요…', t); let shot;
    try { shot = await voice.capture(10000, {audioBitsPerSecond: 64000}); } catch { busy = false; return draw('마이크를 켜지 못했어요. 기기 설정에서 이 앱(사파리)의 마이크를 허용해 주세요.', t); }
    if (gone()) { shot.stop(); busy = false; return; } // 마이크를 켜는 사이에 화면을 나갔다
    const mine = mic = {t, stop: shot.stop}, done = () => { if (mic === mine) mic = null; }; busy = false; draw('지금 말해 주세요. 다 말하면 멈추기를 누르세요.', t);
    let note;
    try {
      const clip = await shot.clip; done(); busy = true;
      if (!await voice.playable(clip)) note = '목소리가 들어오지 않았어요. 조금 더 가까이에서 다시 녹음해 주세요.';
      else { await saveClips([[t, clip]]); await use(); note = '저장했어요.'; }
    } catch { note = '저장하지 못했어요. 기기의 저장 공간을 확인해 주세요.'; }
    done(); busy = false; if (gone()) return;
    if (note === '저장했어요.') play(t, '저장했어요. ', '듣기를 누르면 들을 수 있어요.'); else draw(note, t);
  }
  card.onclick = async e => {
    const b = e.target.closest('[data-do]'); if (!b) return; const t = list()[b.dataset.i];
    if (b.dataset.do === 'rec') rec(t);
    else if (b.dataset.do === 'play') play(t);
    else if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '한 번 더 눌러 지우기'; }
    else { playing = null; voice.hush(); try { await removeClip(t); await use(); draw('지웠어요. 이 문장은 다시 기계 음성으로 들려요.', t); } catch { msg('지우지 못했어요. 앱을 닫았다가 다시 열어 주세요.'); } }
  };
  draw(); use().then(() => draw()).catch(() => msg('이 기기에서는 목소리를 저장할 수 없어요.'));
  return draw;
}

/* ---------- 영웅 얼굴 ---------- */
function photoCard(card, state) {
  let kept = null, now = null, view = null, turn = 0; // kept: 저장한 사진, now 와 view: 맞추고 있는 사진과 자리
  const $ = s => card.querySelector(s), msg = t => { const m = $('#h-msg'); if (m) m.textContent = t; };
  const wear = face => { setFace(face); setIcon(face); };
  const hero = src => `<div class="ph-hero">${drawHero(ANIMALS[state.hero ?? 0], state.wear, src)}</div>`;
  const picker = (id, text, cls = '') => `<label class="small file ${cls}" for="${id}">${text}<input id="${id}" type="file" accept="image/*"></label>`;
  function show(note = '') {
    card.innerHTML = `<h2>영웅 얼굴</h2><p>아이 사진을 넣으면 영웅이 아이 얼굴로 바뀌어요. 사진은 이 기기에만 저장돼요.</p>
    <div class="ph">${now ? `<div class="ph-crop"><img src="${now.src}" alt="고른 사진" draggable="false"><i></i></div><div class="ph-side"><p><b>얼굴을 동그라미에 맞춰 주세요</b></p><p>사진을 손가락으로 끌어 옮기세요.</p><label for="h-size">크기<input id="h-size" type="range" min="1" max="${ZOOM}" step=".01" value="${view.z}"></label><div class="row"><button class="small ph-main" id="h-ok">이 얼굴로 할래요</button><button class="small" id="h-no">취소</button></div></div>${hero(now.src)}`
      : kept ? `${hero(kept.face)}<div class="ph-side"><p><b>아이 얼굴을 쓰고 있어요</b></p><div class="row">${picker('h-in', '사진 바꾸기')}<button class="small" id="h-move">위치 다시 맞추기</button><button class="small danger press" id="h-del"><span>사진 지우기</span></button></div><p>사진을 지우면 동물 얼굴로 돌아가요.</p></div>`
      : `${hero('')}<div class="ph-side"><p><b>아직 사진이 없어요</b></p><p>얼굴이 크고 밝게 나온 사진이 좋아요.</p><div class="row">${picker('h-in', '사진 고르기', 'ph-main')}</div></div>`}</div>
    <p id="h-msg" role="status">${esc(note)}</p>${kept && !now ? iconHtml(placeNow(), kept.face) : ''}<p class="note">기기마다 따로 넣어야 해요. 앱을 지우면 이 사진도 사라지지만, 사진 앱의 원본은 그대로 있어요.</p>`;
    if (now) return fitting();
    $('#h-in').onchange = async e => {
      const file = e.target.files[0], mine = ++turn; e.target.value = ''; if (!file) return;
      msg('사진을 읽고 있어요…');
      try { const p = await shrink(file); if (mine === turn) { now = p; view = fit(START, p.w, p.h); show(); } }
      catch { if (mine === turn) msg('이 사진은 읽을 수 없어요. 다른 사진을 골라 주세요.'); }
    };
    if (!kept) return;
    $('#h-move').onclick = () => { turn++; now = kept; view = kept.view; show(); };
    holdFor($('#h-del'), async () => {
      turn++; try { await removePhoto(); kept = null; wear(''); show('사진을 지웠어요.'); } catch { msg('지우지 못했어요. 앱을 닫았다가 다시 열어 주세요.'); }
    }, () => msg('3초 동안 꾹 누르면 지워요.'));
  }
  // 끌고 키우는 대로 왼쪽 사진과 오른쪽 영웅을 함께 바꾼다
  function fitting() {
    const box = $('.ph-crop'), img = box.querySelector('img'), ring = box.querySelector('i'), small = $('.ph-hero image.face'), size = $('#h-size'); let from = null;
    const scale = () => ring.offsetWidth / square(view, now.w, now.h).size;
    function place() {
      view = fit(view, now.w, now.h); const s = square(view, now.w, now.h), k = scale(), edge = (box.clientWidth - ring.offsetWidth) / 2, r = 144 / s.size;
      Object.assign(img.style, {width: `${now.w * k}px`, height: `${now.h * k}px`, left: `${edge - s.x * k}px`, top: `${edge - s.y * k}px`});
      for (const [n, v] of Object.entries({x: 78 - s.x * r, y: 62 - s.y * r, width: now.w * r, height: now.h * r})) small.setAttribute(n, v);
      size.style.setProperty('--v', `${(view.z - 1) / (ZOOM - 1) * 100}%`);
    }
    size.oninput = () => { view = {...view, z: +size.value}; place(); };
    box.onpointerdown = e => { if (from) return; from = {id: e.pointerId, x: e.clientX, y: e.clientY, view}; box.setPointerCapture(e.pointerId); };
    box.onpointermove = e => { if (from?.id !== e.pointerId) return; const k = scale(); view = {...from.view, x: from.view.x - (e.clientX - from.x) / k / now.w, y: from.view.y - (e.clientY - from.y) / k / now.h}; place(); };
    box.onpointerup = box.onpointercancel = e => { if (from?.id === e.pointerId) from = null; };
    $('#h-no').onclick = () => { now = null; show(); };
    $('#h-ok').onclick = async e => {
      e.target.disabled = true; const next = {src: now.src, w: now.w, h: now.h, view};
      try { next.face = await cut(next, view); await savePhoto(next); } catch { e.target.disabled = false; return msg('사진을 저장하지 못했어요. 기기의 저장 공간을 확인해 주세요.'); }
      kept = next; now = null; wear(next.face); show('저장했어요. 이제 영웅이 아이 얼굴이에요!');
    };
    place();
  }
  show(); const mine = turn;
  loadPhoto().then(p => { if (p && mine === turn && !now) { kept = p; wear(p.face); show(); } }).catch(() => msg('이 기기에서는 사진을 저장할 수 없어요.'));
}

/* ---------- 다른 기기에서 이어 하기 ---------- */
// 맞추고 나면 기록이 새것으로 바뀔 수 있으므로 부모 화면을 통째로 다시 그린다 (online.show)
function onlineCard(card, state, online, note = '') {
  const link = online.link(), $ = s => card.querySelector(s), again = t => { if (card.isConnected) onlineCard(card, state, online, t); };
  const button = (id, text) => `<button class="small" id="${id}">${text}</button>`;
  card.classList.toggle('home', !link);
  card.innerHTML = `<h2>다른 기기에서 이어 하기</h2>${link
    ? `<p>다른 기기에서 이름 <b>${esc(state.name)}</b>, 생일 <b>${koDay(state.birth)}</b>을 똑같이 적으면 이어서 할 수 있어요.</p><p>${link.dirty ? '아직 올리지 못한 기록이 있어요. 인터넷이 되면 저절로 올라가요.' : '기록을 모두 올렸어요.'}</p><div class="row">${button('o-memo', '이름과 생일 보내 두기')}${button('o-sync', '지금 맞추기')}${button('o-leave', '이 기기에서 나가기')}</div>`
    : `<p>지금은 기록이 이 기기에만 있어요. 켜면 이름, 생일, 학습 기록이 인터넷 저장소에 저장되어 어느 기기에서든 이어서 할 수 있어요.</p><p>이름과 생일을 아는 사람은 기록을 볼 수 있으니 가족끼리만 써 주세요. 사진과 가족 목소리는 올리지 않아요.</p>${state.birth ? `<div class="row">${button('o-start', '켜기')}</div>` : '<p><b>아래 ‘아이 정보’에 생일을 먼저 적어 주세요.</b></p>'}`}
  <p id="o-msg" role="status">${esc(note)}</p>`;
  const SAY = {ok: '맞췄어요.', later: '조금 뒤에 다시 맞출게요.', offline: '인터넷 저장소에 연결하지 못했어요. 연결되면 저절로 올라가요.', gone: '인터넷 저장소에서 기록이 지워졌어요. 이 기기의 기록은 그대로예요.', off: ''};
  const run = work => async e => { e.target.disabled = true; $('#o-msg').textContent = '맞추고 있어요…'; const r = await work(); if (card.isConnected && !card.closest('[hidden]')) online.show(SAY[r]); };
  if ($('#o-start')) $('#o-start').onclick = run(online.start);
  if (!link) return;
  $('#o-memo').onclick = async () => { const t = await sendMemo(state.name, state.birth); if ($('#o-msg')) $('#o-msg').textContent = t; };
  $('#o-sync').onclick = run(online.sync);
  let sure = false;
  $('#o-leave').onclick = async e => {
    if (!sure) { sure = true; e.target.textContent = '정말 나가려면 한 번 더 누르세요'; $('#o-msg').textContent = '이 기기에서만 나가요. 이름과 생일을 다시 적으면 이어서 할 수 있어요. 영웅 얼굴 사진과 가족 목소리는 이 기기에 남아요.'; return; }
    if (!await online.leave()) again('아직 올리지 못한 기록이 있어 나가지 않았어요. 인터넷에 연결한 뒤 다시 눌러 주세요.');
  };
}

/* ---------- 진도 고르기: 마을 옆에서 나오는 창 ---------- */
const atText = (state, s) => isFeast(state, s, dayKey()) ? '배운 것을 복습하는 잔치' : `${state.weeks[s]}주차 ${slotOf(learned(state, s) + 1)}번째 모험`;
// 그 주에 배우는 것을 몇 개만 보여 준다. 과목의 첫 영역(한글, 수, 영어)만 본다
function lessonText(data, s, week) { const all = idsOf(data, s, week).map(labelOf); return all.slice(0, 8).join(', ') + (all.length > 8 ? ' …' : ''); }
export function stepView(card, state, data, {change, close, start}) {
  const pick = (s, k, name, body) => `<select data-pick="${s}" data-k="${k}" aria-label="${PLACE[s].name} ${name}">${body}</select>`, option = (n, text, now) => `<option value="${n}" ${n === now ? 'selected' : ''}>${text}</option>`;
  // 주차가 52개라 묶음(네 주)마다 나누어 보여 준다
  const weeks = now => Array.from({length: PACKS}, (_, p) => `<optgroup label="묶음 ${p + 1}">${data.weeks.slice(p * 4, p * 4 + 4).map((w, i) => option(p * 4 + i + 1, `${p * 4 + i + 1}주차 · ${esc(w.theme)}`, now)).join('')}</optgroup>`).join('');
  card.innerHTML = `<header><h2>진도 고르기</h2><button class="small" id="s-close">닫기</button></header><p>주차와 몇 번째 모험인지 고르고 ‘여기부터 하기’를 누르세요. 오늘 이미 한 과목도 바로 다시 열려요.</p>
  ${Object.keys(PLACE).map(s => { const feast = isFeast(state, s, dayKey()), week = state.weeks[s];
    return `<div class="step-pick"><p><b>${PLACE[s].name}</b> 지금은 ${atText(state, s)}</p><div class="row">${pick(s, 'week', '주차', weeks(week))}${pick(s, 'slot', '모험', [1, 2, 3, 4, 5].map(n => option(n, `${n}번째 모험`, feast ? 1 : slotOf(learned(state, s) + 1))).join(''))}<button class="small" data-start="${s}">여기부터 하기</button></div><p class="note" data-what="${s}">${esc(lessonText(data, s, week))}</p><div class="row" data-note="${s}" role="status"></div></div>`; }).join('')}
  <p class="note">한 주는 모험 5번이에요. 골라도 맞힌 기록, 장비, 레벨은 그대로예요. 건너뛴 내용은 복습에 나오지 않고, 다시 고르면 언제든 되돌아갈 수 있어요. 집 모험은 숫자 진도에 맞춰 열려요.</p>`;
  card.querySelector('#s-close').onclick = close;
  const value = (s, k) => +card.querySelector(`[data-pick=${s}][data-k=${k}]`).value;
  card.querySelectorAll('[data-k=week]').forEach(el => { el.onchange = () => { card.querySelector(`[data-pick=${el.dataset.pick}][data-k=slot]`).value = 1; card.querySelector(`[data-what=${el.dataset.pick}]`).textContent = lessonText(data, el.dataset.pick, +el.value); }; });
  card.querySelectorAll('[data-start]').forEach(b => { b.onclick = () => {
    const s = b.dataset.start, before = atText(state, s); setProgress(state, s, value(s, 'week'), value(s, 'slot'), dayKey());
    change(state); stepView(card, state, data, {change, close, start});
    const row = card.querySelector(`[data-note=${s}]`); row.innerHTML = `<span>${josa(PLACE[s].name, '을', '를')} ${atText(state, s)}부터 해요. (바꾸기 전: ${before})</span><button class="small ph-main">지금 바로 하기</button>`;
    row.querySelector('button').onclick = () => start(s); row.scrollIntoView({block: 'center'});
  }; });
}

export function parentView(root, state, data, {change, close, hello, check, help, unsaved, online, look}) {
  const themes = data.weeks.map(w => w.theme), quests = Object.entries(state.quests);
  const homeWeek = homeNext(state) ?? homeOpen(state), home = homeWeek ? data.homes[homeWeek - 1] : null; // 지금 할 집 모험. 다 했으면 마지막에 한 것
  const weeksDone = Math.min(data.weeks.length, Math.floor(Math.max(...quests.map(([k]) => learned(state, k))) / 5)), text = data.weeks[weeksDone - 1]?.home, play = typeof text === 'string' ? text : null; // 집 모험이 없는 5~8주차에는 가장 앞선 과목이 마친 주의 놀이 글을 보여 준다
  const rate = a => { const s = state.stats[a]; return s?.all ? Math.round(s.ok / s.all * 100) : null; };
  const chips = a => {
    const all = Object.entries(state.items).filter(([, it]) => it.area === a), by = {'배우는 중': [], '익숙해짐': [], '익힘': []};
    all.sort((x, y) => y[1].wrong - x[1].wrong).forEach(([id, it]) => by[status(it)].push([labelOf(id) ?? `${themes[parseInt(id.split('/')[1]) - 1]} 놀이`, it.wrong]));
    return Object.entries(by).filter(([, v]) => v.length).map(([k, v]) => `<p><b>${k}</b> ${[...new Map(v)].map(([t, w]) => `<span class="chip ${w > 1 ? 'hard' : ''}">${esc(t)}</span>`).join('')}</p>`).join('') || '<p>아직 시작하지 않았어요.</p>';
  };
  const packs = openPacks(state, dayKey()), next = packs < PACKS ? packs + 1 : 0, coming = next ? data.weeks.slice((next - 1) * 4, next * 4) : [];
  const shown = Math.min(themes.length, Math.max(packs * 4, ...Object.values(state.weeks))); // 진도는 열린 묶음까지만 고른다
  root.innerHTML = `<header><h1>${esc(owner(state.name))} 학습</h1><div class="row"><button class="small" id="p-help">사용 방법</button><button class="small" id="p-close">마을로 돌아가기</button></div></header>
  ${unsaved() ? '<section class="card alert"><h2>기록이 저장되지 않고 있어요</h2><p>앱을 닫으면 방금 한 것이 사라져요. 닫기 전에 먼저 내보내 주세요.</p><ol><li>아래 버튼으로 기록을 파일로 저장해요.</li><li>시크릿 모드(개인정보 보호 탭)라면 일반 창으로 열어요. 아니라면 기기의 저장 공간을 비워요.</li><li>앱을 다시 열어 기록을 가져와요.</li></ol><div class="row"><button class="small" data-out>내보내기</button></div><p role="status"></p></section>' : ''}
  <section class="card ${online.link() ? '' : 'home'}" id="p-online"></section>
  <section class="card"><h2>${state.done}일 모험했어요</h2>${quests.map(([s, q]) => `<p class="goal"><b>${PLACE[s].name}</b> ${isFeast(state, s, dayKey()) ? `묶음 ${packsFor(state, s, dayKey())}까지 마쳐 복습하고 있어요` : `${atText(state, s)} 차례`}<span>${q.last ? `마지막으로 한 날 ${q.last.replaceAll('-', '. ')}.` : q.done ? '오늘 할 수 있어요' : '아직 안 했어요'}</span></p><div class="bar"><i style="width:${Math.min(100, learned(state, s) / (packsFor(state, s, dayKey()) * MONTH) * 100)}%"></i></div>`).join('')}<p class="note">과목마다 하루에 한 번씩 새로 배워요. 더 하고 싶으면 마을의 ‘진도 고르기’에서 골라 주세요. 생각 놀이는 숫자 동굴에, 이야기와 말하기는 한글 숲의 다섯 번째 모험마다 나와요.</p></section>
  <section class="card"><h2>${next ? `다음은 묶음 ${next}` : '묶음이 모두 열렸어요'}</h2>${next ? `<p><b>${koDay(openDay(next, state.shift))}</b>에 열려요. 그때까지 배운 것을 잔치에서 복습해요.</p><p>${coming.map(w => esc(w.theme)).join(', ')}</p>` : '<p>입학 전까지 배운 것을 잔치에서 복습해요.</p>'}
  <p class="note">새 묶음은 석 달에 하나씩 열려요. 아래에서 처음에 맞힌 비율이 80%보다 낮으면 한 달 미루고 더 다져 주세요. 바꾸면 뒤의 묶음도 함께 움직여요.</p>
  <div class="row"><button class="small" data-shift="-1" ${!next || state.shift <= -SHIFT ? 'disabled' : ''}>한 달 당기기</button><button class="small" data-shift="1" ${state.shift >= SHIFT ? 'disabled' : ''}>한 달 미루기</button>${state.shift ? `<button class="small" data-shift="0">처음 날짜로</button>` : ''}</div><p id="p-shift" role="status"></p></section>
  ${home ? `<section class="card home"><h2>집 모험: ${home.title}</h2><p><b>준비물</b> ${home.need}</p><ol>${home.steps.map(t => `<li>${t.say}</li>`).join('')}</ol><p><b>안전하게</b> ${home.tip} 동전, 구슬, 자석처럼 작은 물건은 쓰지 마세요.</p><p><b>더 하고 싶으면</b> ${home.more}</p><p class="note">${state.home[homeWeek] ? `${state.home[homeWeek].replaceAll('-', '. ')}.에 마쳤어요.` : '마을의 ‘집’을 누르면 아이와 함께 할 수 있어요. 마치면 ‘다 했어요!’를 3초 눌러 주세요.'} 지금까지 ${HOMES}개 중 ${homeCount(state)}개를 했어요. 숫자 동굴에서 놀면 하나씩 열려요.</p></section>` : ''}
  ${play ? `<section class="card home"><h2>함께 할 놀이</h2><p>${play}</p></section>` : ''}
  <div class="cards">${Object.entries(AREAS).map(([a, name]) => `<section class="card"><h2>${name}</h2><p class="rate">${rate(a) === null ? '기록 없음' : `처음에 맞힌 비율 <b>${rate(a)}%</b>`}</p>${chips(a)}${a in SUBJECTS ? '' : `<label for="wk-${a}">진도 <select id="wk-${a}" data-a="${a}">${themes.slice(0, shown).map((t, i) => `<option value="${i + 1}" ${state.weeks[a] === i + 1 ? 'selected' : ''}>${i + 1}주차</option>`).join('')}</select></label>`}</section>`).join('')}</div>
  <p class="note">분홍색은 두 번 이상 헷갈린 것이에요. 생각 놀이는 숫자 동굴에서 함께 나오고, 마을의 ‘진도 고르기’에서 숫자를 바꾸면 같은 주차로 맞춰져요. 생각 놀이만 따로 바꿀 수도 있어요.</p>
  <section class="card"><h2>아이 정보</h2><form id="p-info"><label for="p-name">부르는 이름 <input id="p-name" maxlength="10" autocomplete="off" required value="${esc(state.name)}"></label><label for="p-birth">생일 <input id="p-birth" type="date" value="${esc(state.birth)}"></label><button class="small">저장하고 들어 보기</button></form><p id="p-info-msg" role="status"></p></section>
  <section class="card"><h2>소리 확인</h2><p>누르면 “딩동” 소리와 아이 이름이 차례로 들려야 해요.</p><button class="small" id="p-sound">소리 들어 보기</button><p id="p-heard" role="status"></p></section>
  <section class="card" id="p-photo"></section>
  <section class="card"><h2>그림 모양</h2><p>캐릭터와 배경을 어떤 그림으로 볼지 골라요. 학습 기록은 그대로예요.</p><div class="row"><button class="small look-pick" data-look="1" aria-pressed="${isSolid()}">입체 그림</button><button class="small look-pick" data-look="" aria-pressed="${!isSolid()}">예전 그림</button></div></section>
  <section class="card" id="p-family"></section>
  <section class="card"><h2>기록 파일</h2><p>기록을 파일로도 남겨 둘 수 있어요. 실수로 지웠을 때 되살리는 비상용이에요.</p><div class="row"><button class="small" data-out>내보내기</button><label class="small file" for="p-in">가져오기<input id="p-in" type="file" accept="application/json,.json"></label><button class="small danger press" id="p-del"><span>모두 지우기</span></button></div><p id="p-msg" role="status"></p></section>`;
  const $ = id => root.querySelector('#' + id), msg = t => { $('p-msg').textContent = t; };
  mic?.stop(); mic = null; const redrawFamily = familyCard($('p-family'), () => state.name);
  root.querySelectorAll('.look-pick').forEach(b => { b.onclick = () => { look(!!b.dataset.look); root.querySelectorAll('.look-pick').forEach(o => o.setAttribute('aria-pressed', o === b)); photoCard($('p-photo'), state); }; });
  photoCard($('p-photo'), state); onlineCard($('p-online'), state, online);
  $('p-close').onclick = () => { mic?.stop(); close(); };
  $('p-help').onclick = () => { mic?.stop(); help(); };
  root.querySelectorAll('select[data-a]').forEach(s => { s.onchange = () => { state.weeks[s.dataset.a] = +s.value; change(state); }; });
  root.querySelectorAll('[data-shift]').forEach(b => { b.onclick = () => {
    const by = +b.dataset.shift; state.shift = by ? state.shift + by : 0; change(state); parentView(root, state, data, {change, close, hello, check, help, unsaved, online, look});
    const now = openPacks(state, dayKey()); root.querySelector('#p-shift').textContent = now !== packs ? now > packs ? `묶음 ${now}이 열렸어요.`.replace(/([2459])이/, '$1가') : '열렸던 묶음을 닫고 더 다져요. 기록은 그대로예요.' : '날짜를 바꿨어요.'; root.querySelector('[data-shift]').closest('.card').scrollIntoView({block: 'center'});
  }; });
  $('p-info').onsubmit = async e => {
    e.preventDefault(); const name = $('p-name').value.trim(), birth = $('p-birth').value, note = t => { if ($('p-info-msg')) $('p-info-msg').textContent = t; }; if (!name) return;
    if (online.link()) {
      if (!birth) return note('생일이 있어야 다른 기기에서 이어서 할 수 있어요.');
      note('바꾸고 있어요…'); const r = await online.rename(name, birth);
      if (r !== 'ok') return note(r === 'taken' ? '이 이름과 생일로 된 기록이 이미 있어요. 바꾸지 않았어요.' : '인터넷에 연결한 뒤 다시 눌러 주세요. 바꾸지 않았어요.');
      close(); return hello(name);
    }
    state.name = name; state.birth = birth; change(state); note(''); root.querySelector('h1').textContent = `${owner(name)} 학습`; redrawFamily(); onlineCard($('p-online'), state, online); hello(name);
  };
  const HEARD = {
    ok: '기기가 소리를 냈어요. 안 들렸다면 음량을 올리고, 무음 모드와 블루투스 이어폰 연결을 확인해 주세요.',
    noKorean: '소리는 냈지만 이 기기에서 한국어 목소리를 찾지 못했어요. 기기 설정에서 한국어 음성을 내려받아 주세요.',
    blocked: '기기가 말소리를 시작하지 않았어요. 앱을 완전히 닫았다가 다시 열어 주세요.',
    none: '이 화면에서는 말소리를 낼 수 없어요. 카카오톡 같은 앱 안에서 열었다면 사파리나 크롬으로 열어 주세요.'
  };
  $('p-sound').onclick = async () => { $('p-heard').textContent = '소리를 내고 있어요…'; const r = await check(); if ($('p-heard')) $('p-heard').textContent = HEARD[r]; };
  root.querySelectorAll('[data-out]').forEach(b => { b.onclick = async () => { b.closest('.card').querySelector('[role=status]').textContent = await send(JSON.stringify(state), `학습기록-${dayKey()}.json`); }; });
  $('p-in').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    const next = await readFile(file); e.target.value = '';
    if (!next) return msg('이 앱에서 내보낸 기록 파일이 아니에요. 지금 기록은 그대로예요.');
    await online.imported(next); parentView(root, next, data, {change, close, hello, check, help, unsaved, online, look}); root.querySelector('#p-msg').textContent = '기록을 가져왔어요.';
  };
  holdFor($('p-del'), async () => { if (!await online.erase()) msg('인터넷 저장소의 기록을 지우지 못했어요. 인터넷에 연결한 뒤 다시 눌러 주세요. 아직 아무것도 지우지 않았어요.'); },
    () => msg('3초 동안 꾹 누르면 이름과 학습 기록이 이 기기와 인터넷 저장소에서 모두 사라져요. 되돌릴 수 없어요. 영웅 얼굴 사진과 가족 목소리는 위에서 따로 지울 수 있어요.'));
}
