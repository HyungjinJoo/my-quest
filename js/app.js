// 화면 흐름: 시작 → (처음이면 이름, 영웅) → 마을에서 과목 고르기 → 던전 지도 → 놀이 → 클리어
// 마을의 집을 누르면: 집에서 하는 모험(home) → 창문에 불 켜기(lit)
import {ANIMALS, CAT, GEAR, draw, drawHero, setFace, goblin, gear, gearIcon, scene, pathColor, pathSide, homeHouse} from './art.js';
import {setSolid, wantsSolid, chooseLook, isSolid, preload} from './solid.js';
import * as R from './rules.js';
import {buildSession, joinMonths, PLACE} from './lesson.js';
import {load, save as write, canSave, loadLink, saveLink, erase} from './store.js';
import {db, idOf} from './cloud.js';
import {find, reconcile, merge, move} from './sync.js';
import {koDay, sendMemo} from './memo.js';
import * as voice from './voice.js';
import {makeGames} from './games.js';
import {parentView, stepView, holdFor} from './parent.js';
import {helpView} from './help.js';
import {loadClips} from './family.js';
import {loadPhoto, setIcon} from './photo.js';

const $ = id => document.getElementById(id);
const pause = ms => new Promise(r => setTimeout(r, ms));
const hop = (el, cls = 'hop') => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }, redraw = (el, html, cls) => { el.innerHTML = html; hop(el, cls); };
let state = load(), data, session, won = false, screen = '', visit = 0;
const feastNow = s => R.isFeast(state, s, R.dayKey());
// 오늘 할 회차를 만든다. 다음 묶음이 열리기 전이면 잔치(복습)다
function open(subject) { const feast = feastNow(subject); R.matchRooms(state, subject, feast); return buildSession(data, state, subject, feast); }
// 오늘 마친 과목은 같은 회차를 몇 번이든 다시 한다. 끝낸 방은 session.did 에만 두고 진도, 복습 차례, 장비는 바꾸지 않는다
let replays = 0;
function enter(s) { session = (R.canPlay(state, s, R.dayKey()) ? open : openAgain)(s); show('map'); }
function openAgain(subject) { const r = R.replayOf(state, subject); return {...buildSession(data, r.state, subject, r.feast, ++replays), again: true, did: []}; }
// 아이가 누르는 '다음 진도'
function goNext(s) { R.openNext(state, s, R.dayKey()); save(state); enter(s); }
// 저장에 실패하면 화면 맨 위에 알리고, 다시 저장되면 지운다
let unsaved = false;
function warn(on) { unsaved = on; $('unsaved').hidden = !on; document.body.classList.toggle('unsaved', on); }
function save(s) { const ok = write(s); warn(!ok); if (link && !link.dirty) setLink({...link, dirty: true}); return ok; }
const keep = next => { state = next; save(state); entitle(); };
// 시작 화면, 브라우저 탭, 홈 화면에 추가할 때의 이름을 아이 이름으로 맞춘다
function entitle() {
  const t = R.titleOf(state.name);
  $('title').textContent = document.title = t; $('title').style.setProperty('--len', t.length);
  document.querySelector('meta[name=apple-mobile-web-app-title]').content = t;
}
/* ---------- 인터넷 저장소와 맞추기. 기기에 먼저 저장하고, 화면이 바뀔 때와 인터넷이 다시 될 때 올린다 ---------- */
let link = loadLink(), running = null;
function setLink(l) { link = l; saveLink(l); }
// 저장소에서 받은 기록으로 바꾼다
function take(next, l) { state = next; warn(!write(state)); setLink(l); entitle(); }
const FREE = ['', 'open', 'town', 'closet', 'clear', 'lit']; // 기록이 바뀌어도 하던 일이 끊기지 않는 화면
// 'ok' 맞췄음 | 'later' 하던 일을 마치면 맞춤 | 'offline' 저장소에 닿지 못함 | 'gone' 저장소에서 지워짐 | 'off' 이어지지 않음
function sync(now = false) { return running ??= meet(now).finally(() => { running = null; }); }
async function meet(now) {
  if (!link) return 'off';
  const before = JSON.stringify(state), id = link.id; let r;
  try { r = await reconcile(db, JSON.parse(before), link); } catch { return 'offline'; }
  if (link?.id !== id) return 'later';
  const played = JSON.stringify(state) !== before; // 맞추는 사이에 더 했으면 다음에 다시 올린다
  if (r.gone) { setLink(null); return 'gone'; }
  if (!r.state) { setLink({...r.link, dirty: played}); return played ? 'later' : 'ok'; }
  if (!now && !FREE.includes(screen)) return 'later';
  take(played ? merge(state, r.state) : r.state, {...r.link, dirty: played});
  if (screen === 'town') show('town');
  return 'ok';
}
// 부모 화면에서 쓰는 기능. 앞서 맞추던 것이 있으면 끝난 뒤에 한다
const settle = async () => { await running; return sync(true); };
const online = {
  link: () => link, sync: settle, show(note) { show('parent'); $('o-msg').textContent = note; $('p-online').scrollIntoView({block: 'center'}); },
  async start() { setLink({id: await idOf(state.name, state.birth), rev: 0, dirty: true}); return settle(); },
  // 이름과 생일을 바꾼다: 'ok' | 'offline' | 'taken' 이미 다른 기록이 쓰고 있음
  async rename(name, birth) {
    const id = await idOf(name, birth), next = {...state, name, birth};
    if (id === link.id) { keep(next); return 'ok'; }
    if (await settle() !== 'ok') return 'offline';
    try { const l = await move(db, {...state, name, birth}, link, id); if (!l) return 'taken'; take({...state, name, birth}, l); return 'ok'; } catch { return 'offline'; }
  },
  // 이 기기에서만 나간다. 올리지 못한 기록이 있으면 나가지 않는다
  async leave() { if (await settle() !== 'ok' || link?.dirty) return false; erase(); location.reload(); return true; },
  async erase() { await running; if (link) try { await db.remove(link.id); } catch { return false; } erase(); location.reload(); return true; },
  // 다른 아이의 기록 파일을 가져왔으면 지금 이어진 기록을 덮어쓰지 않게 끊는다
  async imported(next) { if (link && await idOf(next.name, next.birth) !== link.id) setLink(null); keep(next); }
};
const me = () => R.call(state.name), hero = () => ANIMALS[state.hero]; voice.setCaller(() => state.name ? me() : '');

/* ---------- 고양이 대장의 말. 20초 동안 반응이 없으면 두 번까지 이름을 부른다 ---------- */
let line = [], idle, nudges = 0;
function rest() { clearTimeout(idle); if (['map', 'room'].includes(screen) && nudges < 2) idle = setTimeout(() => { nudges++; voice.speak([`${me()}, 같이 해 볼까?`, ...line]).then(rest); }, 20000); }
function say(parts, shown = '') {
  line = [parts].flat(); $('talk').textContent = shown || line.map(p => p.t ?? p).join(' ');
  const done = voice.speak(line); done.then(rest); return done;
}
addEventListener('pointerdown', () => { nudges = 0; rest(); }, true);

function show(next) {
  screen = next; visit++; if ($('drawer').open) $('drawer').close(); voice.hush(); clearTimeout(idle); nudges = 0;
  document.querySelectorAll('main > section').forEach(s => { s.hidden = s.id !== next; });
  $('guide').hidden = ['open', 'join', 'parent', 'help'].includes(next);
  $('bg').innerHTML = scene(['town', 'map', 'room'].includes(next) ? next : next === 'home' ? 'town' : 'sky', session?.place.ground);
  VIEW[next]?.();
  if (['town', 'map', 'clear'].includes(next)) sync();
}

/* ---------- 화면 ---------- */
const VIEW = {
  join() { asked(); $('form').hidden = false; $('memo').hidden = true; $('name').value = state.name; $('birth').value = state.birth; hello(); },
  choose() {
    // 2023년 설날은 1월 22일. 그 전에 태어났으면 호랑이띠
    const [y, m, d] = (state.birth || '2023-06-01').split('-').map(Number), tti = (y - (y === 2023 && m === 1 && d < 22 ? 5 : 4)) % 12;
    $('ring').querySelectorAll('.zo').forEach(b => b.remove());
    $('ring').insertAdjacentHTML('beforeend', ANIMALS.map((a, i) => { const r = (i * 30 - 90) * Math.PI / 180;
      return `<button class="zo" data-i="${i}" aria-label="${a.n}" aria-pressed="${i === state.hero}" style="--c:${a.c};left:${50 + 41 * Math.cos(r)}%;top:${50 + 41 * Math.sin(r)}%">${draw(a)}${i === tti ? `<span class="tti">${a.n}띠</span>` : ''}</button>`; }).join(''));
    $('big').innerHTML = state.hero === null ? '' : drawHero(hero(), state.wear); $('with').hidden = state.hero === null;
    say(`${me()}, 누구랑 모험을 떠날까?`);
  },
  town() {
    const today = R.dayKey(), open = Object.keys(PLACE).filter(s => R.canPlay(state, s, today)), calling = R.lonely(state, today), others = ANIMALS.filter((_, i) => i !== state.hero), birthday = state.birth && state.birth.slice(5) === today.slice(5);
    $('folks').innerHTML = [[49, 7], [57, 3], [65, 7]].map(([x, b], i) => `<div class="folk" style="left:${x}%;--b:${b}%">${draw(others[(i * 3 + state.done) % 11])}</div>`).join('');
    $('me').innerHTML = drawHero(hero(), state.wear); $('me').classList.toggle('sleepy', !open.length);
    $('lv').textContent = `레벨 ${state.done + 1}`; $('bag').hidden = !state.done; $('grown').classList.toggle('due', !link);
    $('gates').innerHTML = Object.entries(PLACE).map(([s, p]) => { const can = open.includes(s);
      return `<div class="way"><button class="gate ${s === calling ? 'calling' : can ? '' : 'over'}" data-s="${s}" aria-label="${p.name}${can ? '' : ', 오늘은 끝. 한 번 더 하기'}">${goblin(s, can ? 0 : 1)}<span class="sign">${p.sign}</span><span class="nth">${can ? `${feastNow(s) ? state.quests[s].done + 1 : R.learned(state, s) + 1}번째 모험` : '⭐ 한 번 더!'}</span></button>${R.canNext(state, s, today) ? `<button class="next" data-next="${s}" aria-label="${p.name} 다음 진도">다음 진도 ▶</button>` : ''}</div>`; }).join('');
    const task = R.homeNext(state); $('house').hidden = !R.homeOpen(state) && !R.homeCount(state); $('house').classList.toggle('wait', !!task);
    $('house').innerHTML = `${homeHouse(R.homeCount(state))}<span class="sign">집</span>`; $('house').setAttribute('aria-label', task ? '집에서 하는 모험' : '우리 집');
    const hi = birthday ? `${me()}, 생일 축하해!` : `${me()}!`;
    say(!open.length && task ? [hi, '여기 모험은 오늘 끝! 이제 집에서 하는 모험을 해 볼까?']
      : !open.length ? [hi, '오늘 모험은 끝!', '더 놀고 싶으면 골라 봐. 쉬어도 좋아!']
      : calling ? [hi, `${PLACE[calling].name} 도깨비가 같이 놀고 싶대!`]
      : task ? [hi, '오늘은 어디로 갈까?', '집에서 하는 모험도 있어!']
      : open.length < 3 ? [hi, '더 놀고 싶으면 골라 봐. 쉬어도 좋아!'] : [hi, '오늘은 어디로 갈까?']);
  },
  closet() {
    const got = R.gearCount(state.done, GEAR.length), shown = Math.min(GEAR.length, Math.max(20, Math.ceil((got + 1) / 5) * 5)), left = R.gearLeft(state.done, GEAR.length);
    $('wearing').innerHTML = drawHero(hero(), state.wear);
    $('gears').innerHTML = GEAR.slice(0, shown).map((g, i) => i < got ? `<button class="gear" data-id="${g.id}" aria-label="${g.name}" aria-pressed="${state.wear[g.slot] === g.id}">${gearIcon(g)}</button>` : '<span class="gear none" aria-hidden="true">?</span>').join('');
    $('gears').scrollTop = got > 20 ? 1e5 : 0;
    say(got >= 20 && left ? ['무엇을 입어 볼까?', `${left === 1 ? '한' : ['두', '세', '네', '다섯'][left - 2]} 번 더 모험하면 새 장비를 받아!`] : '무엇을 입어 볼까?');
  },
  map() {
    if (!session.again) session = open(session.subject);
    $('road').setAttribute('stroke', pathColor(session.place.ground)); $('road-side').setAttribute('stroke', pathSide(session.place.ground)); drawRooms();
    const at = nextRoom(), warm = session.warm.length && !did().includes('warm');
    if (warm) say([`${me()}, 친구 도깨비가 길에서 기다리고 있어!`, '반짝이는 친구를 눌러 봐.']);
    else if (at === 0 && session.again) say([`${me()}, 또 왔구나!`, '한 번 더 놀자! 반짝이는 도깨비를 눌러 봐!']);
    else if (at === 0) say([session.feast ? '친구가 된 도깨비들이 잔치를 연대!' : `여기는 ${R.josa(session.place.name, '이야', '야')}.`, session.rooms.some(r => r.boss) ? '오늘은 대장 도깨비도 기다리고 있어!' : '반짝이는 도깨비를 눌러 봐!']);
    else say([`${me()}, 잘했어! 친구가 생겼어.`, '다음 도깨비를 만나러 가자!']);
  },
  // 집에서 하는 모험. 단계를 누르면 읽어 준다
  home() {
    const h = data.homes[R.homeNext(state) - 1];
    $('steps').innerHTML = h.steps.map((t, i) => `<button class="step" data-i="${i}"><i>${i + 1}</i><span class="heaps ${t.pic.join(' ').split(' ').length > 2 ? 'many' : ''}">${t.pic.map(p => `<span class="heap">${p.split(' ').map(e => `<span class="emo">${e}</span>`).join('')}</span>`).join('')}</span><span>${t.name}</span></button>`).join('');
    $('need').innerHTML = `준비물: ${h.need}<br>다 하면 부모님이 3초 동안 눌러 주세요.`; $('asker').innerHTML = goblin('num', .6);
    say([`${me()}, 집에서 하는 모험이야!`, h.say]);
  },
  lit() {
    const n = R.homeCount(state);
    redraw($('glow'), homeHouse(n)); voice.chime([523, 659, 784, 1047]);
    say([`${me()}, 해냈어!`, n % 4 === 0 ? '이 집 창문이 모두 환해졌어!' : '우리 집 창문에 불이 켜졌어!']);
  },
  clear() {
    save(state); $('onward').hidden = !R.canNext(state, session.subject, R.dayKey());
    const g = won && newGear();
    $('won').innerHTML = ''; redraw($('won'), drawHero(hero(), state.wear)); voice.chime([523, 659, 784, 1047]);
    say([`${me()}, 해냈어!`, g ? `${R.josa(g.name, '을', '를')} 받았어!` : '오늘도 정말 멋진 모험이었어!']);
  },
  parent() { parentView($('parent'), state, data, {change: keep, close: () => show('town'), hello: name => voice.speak({t: `${R.call(name)}, 안녕!`, named: true}), check: () => voice.check({t: `${me()}, 안녕!`, named: true}), help: () => help('parent'), unsaved: () => unsaved, online, look: v => { chooseLook(v); paint(); }}); },
  help() { helpView($('help'), () => show(helpFrom)); }
};
let helpFrom = 'open'; // 사용 방법을 닫으면 돌아갈 화면
const help = from => { helpFrom = from; show('help'); };

/* ---------- 던전 지도 ---------- */
const SPOTS = {2: [[33, 58], [76, 60]], 3: [[27, 58], [53, 46], [80, 58]]}, WARM = [8, 78];
const newGear = () => { const n = R.gearCount(state.done, GEAR.length); return n > R.gearCount(state.done - 1, GEAR.length) ? GEAR[n - 1] : null; }; // 오늘 받은 장비
const did = () => session.again ? session.did : state.quests[session.subject].did, nextRoom = () => session.rooms.findIndex((_, i) => !did().includes(i));
function drawRooms() {
  const SPOT = SPOTS[session.rooms.length], warm = session.warm.length && !did().includes('warm'), now = warm ? -1 : nextRoom();
  $('rooms').innerHTML = (warm ? `<button class="room now warm" data-i="-1" aria-label="친구의 부탁" style="left:${WARM[0]}%;top:${WARM[1]}%">${goblin(session.subject, 1)}<span class="sign">💌</span></button>` : '')
    + session.rooms.map((r, i) => { const done = did().includes(i); return `<button class="room ${i === now ? 'now' : done ? '' : 'later'} ${r.boss ? 'boss' : ''}" data-i="${i}" ${i === now ? '' : 'disabled'} aria-label="${r.title}" style="left:${SPOT[i][0]}%;top:${SPOT[i][1]}%">${goblin(r.key, done ? 1 : 0)}<span class="sign">${r.sign}</span></button>`; }).join('');
  const i = warm ? 0 : now, [x, y] = i > 0 ? [SPOT[i - 1][0] + 13, SPOT[i - 1][1] + 25] : [warm ? 21 : 9, 90];
  $('walker').innerHTML = drawHero(hero(), state.wear); walk(x, y);
}
const walk = (x, y) => { $('walker').style.left = `${x}%`; $('walker').style.top = `${y}%`; };
let walking = false;
$('rooms').onclick = async e => {
  const b = e.target.closest('.room.now'); if (!b || walking) return;
  walking = true; const i = +b.dataset.i, [x, y] = i < 0 ? WARM : SPOTS[session.rooms.length][i]; voice.hush(); walk(x + 10, y + 22); await pause(950); walking = false;
  if (screen === 'map') playRoom(i);
};

/* ---------- 놀이 ---------- */
const PRAISE = ['딩동댕!', '우아, 맞았어!', '정말 잘했어!', '최고야!', '바로 그거야!'];
let praised = 0;
// 맞힌 자리에서 별이 터진다
function burst() {
  const at = $('board').querySelector('.opt.right, .trace, .show.pop, .basket') ?? $('board'), r = at.getBoundingClientRect(), box = document.createElement('div');
  box.className = 'burst'; box.style.left = `${r.x + r.width / 2}px`; box.style.top = `${r.y + r.height / 2}px`;
  box.innerHTML = Array.from({length: 10}, (_, i) => `<i style="--a:${i * 36}deg;--d:${i % 2 ? 1 : .7}"></i>`).join('');
  document.body.append(box); setTimeout(() => box.remove(), 800);
}
const game = makeGames($('board'), {say, async cheer(q) {
  const mine = visit; burst(); voice.chime(); await pause(300); if (visit !== mine) return; // 딩동 소리가 난 뒤에 칭찬해야 말이 묻히지 않는다
  await Promise.race([say([PRAISE[praised++ % PRAISE.length], ...(q.tell ?? [])]), pause(14000)]); await pause(900); // 칭찬이 끝나고 잠깐 쉬었다가 다음 문제로 간다
}});
async function playRoom(i) {
  const warm = i < 0, room = warm ? {key: session.subject, questions: session.warm} : session.rooms[i], mine = (show('room'), visit), left = () => visit !== mine;
  $('foe').dataset.key = room.key; $('buddy').innerHTML = drawHero(hero(), state.wear);
  const mood = done => { const pic = goblin(room.key, warm ? 1 : done / room.questions.length * .99); if (!done || !isSolid() || pic !== $('foe').dataset.pic) $('foe').innerHTML = pic; $('foe').dataset.pic = pic; $('stars').innerHTML = room.questions.map((_, k) => `<i class="${k < done ? 'on' : ''}"></i>`).join(''); };
  mood(0);
  if (warm) { await say('친구야, 나 좀 도와줘!'); if (left()) return; }
  if (room.boss) { await say(['내가 바로 대장 도깨비다!', '문제를 다 맞히면 친구가 되어 줄게!']); if (left()) return; }
  if (room.story) for (const [pic, text] of room.story.pages) {
    $('board').innerHTML = `<div class="page"><span class="emo">${pic}</span></div><button class="ok" aria-label="다음 장">▶</button>`;
    say(text); await new Promise(r => { $('board').querySelector('.ok').onclick = r; }); if (left()) return;
  }
  const again = []; let scored = 0, right = 0;
  for (const [k, q] of room.questions.entries()) {
    const ok = await game(q); if (left()) return;
    if (session.again) { if (q.id && ok === false && again.length < 2) again.push(q); } // 다시 하는 모험은 연습이라 남기지 않는다
    else if (q.id && ok !== null) { scored++; if (ok) right++; R.record(state, q.id, q.area, ok, session.n); if (!ok && again.length < 2) again.push(q); }
    // 따라 쓰기만 한 글자도 다음 복습에 나오도록 남긴다. 맞고 틀림은 세지 않는다
    else if (q.id && !q.free && !state.items[q.id]) state.items[q.id] = {area: q.area, step: 0, due: session.n + 1, wrong: 0, last: session.n, mastered: false};
    save(state); mood(k + 1); hop($('foe'));
  }
  if (!warm) for (const q of again) { await say('한 번만 더!'); if (left()) return; await game(q); if (left()) return; }
  // 방 하나에는 한 영역만 있다. 한 문제만으로는 난이도를 바꾸지 않는다
  const area = room.questions[0].area;
  if (!warm && scored > 1) state.choices[area] = R.adjustChoices(state.choices[area], right / scored);
  did().push(warm ? 'warm' : i);
  redraw($('foe'), goblin(room.key, 1)); $('board').innerHTML = `<div class="show pop friend">${goblin(room.key, 1)}</div>`; voice.chime([523, 659, 784]);
  const last = !warm && nextRoom() < 0;
  if (last) { // 마지막 방: 회차를 마친다. 그날 첫 퀘스트였으면 장비를 받아 입는다
    won = !session.again && R.finishSession(state, session.subject, R.dayKey(), session.feast); const g = won && newGear(); if (g) state.wear[g.slot] = g.id;
  }
  save(state);
  await Promise.race([say(warm ? '고마워! 역시 내 친구야!' : `${me()}, 이제 우리 친구야!`), pause(9000)]); await pause(500); if (left()) return;
  show(last ? 'clear' : 'map');
}

/* ---------- 누르기 ---------- */
const hello = () => { const n = $('name').value.trim(); $('hello').textContent = n ? `“${R.call(n)}, 안녕!”` : '이름을 적으면 이렇게 불러요'; return n; };
$('name').oninput = () => { hello(); asked(); }; $('birth').oninput = () => asked();
$('hear').onclick = () => { const n = hello(); if (n) voice.speak({t: `${R.call(n)}, 안녕!`, named: true}); else $('name').focus(); };
// 이름과 생일로 하던 기록을 찾는다. 없거나 찾지 못하면 까닭을 알리고 새로 시작할지 묻는다
function asked(text = '', fresh = '', tips = false) { $('join-tips').hidden = !tips; $('join-msg').textContent = text; $('fresh').hidden = !fresh; $('fresh').textContent = fresh; }
let looking = false;
$('form').onsubmit = async e => {
  e.preventDefault(); const name = hello(), birth = $('birth').value; if (looking) return;
  if (!name) return $('name').focus(); if (!birth) return $('birth').focus();
  looking = true; asked('하던 기록이 있는지 찾고 있어요…');
  let got; try { got = await find(db, await idOf(name, birth)); } catch { got = undefined; }
  looking = false; if (screen !== 'join' || $('name').value.trim() !== name || $('birth').value !== birth) return asked();
  if (got) { take(got.state, got.link); show(state.hero === null ? 'choose' : 'town'); if (screen === 'town') say(`${me()}, 다시 만나서 반가워! 하던 모험을 이어서 하자.`); }
  else if (got === null) asked('이 이름과 생일로 된 기록이 없어요. 전에 했다면 이것을 봐 주세요.', '처음이에요, 새로 시작', true);
  else asked('인터넷 저장소에 연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요. 새로 시작해도 나중에 연결되면 하던 기록과 합쳐져요.', '이 기기에서 먼저 시작');
};
$('fresh').onclick = async () => {
  state.name = hello(); state.birth = $('birth').value; const id = await idOf(state.name, state.birth);
  setLink({id, rev: 0, dirty: true}); keep(state); sync();
  // 영웅을 고르기 전에 이름과 생일을 남겨 두라고 한 번 권한다
  $('form').hidden = true; $('memo').hidden = false; $('memo-msg').textContent = ''; $('memo-who').textContent = `${state.name}, ${koDay(state.birth)}`;
};
$('memo-send').onclick = async () => { $('memo-msg').textContent = await sendMemo(state.name, state.birth); };
$('memo-go').onclick = () => show('choose');
$('ring').onclick = e => {
  const b = e.target.closest('.zo'); if (!b) return;
  const i = +b.dataset.i, a = ANIMALS[i]; $('with').dataset.i = i;
  $('ring').querySelectorAll('.zo').forEach(z => z.setAttribute('aria-pressed', z === b));
  redraw($('big'), drawHero(a, state.wear)); $('with').hidden = false; say(`${a.cry} 나는 ${R.josa(a.n, '이야', '야')}.`);
};
$('with').onclick = () => { if ($('with').dataset.i) state.hero = +$('with').dataset.i; save(state); show('town'); };
$('gates').onclick = e => { const b = e.target.closest('.gate'); if (b) return enter(b.dataset.s); const next = e.target.closest('.next'); if (next) goNext(next.dataset.next); };
$('onward').onclick = () => goNext(session.subject);
$('bag').onclick = () => show('closet');
$('change').onclick = () => show('choose');
$('gears').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const g = gear(b.dataset.id); if (state.wear[g.slot] === g.id) delete state.wear[g.slot]; else state.wear[g.slot] = g.id;
  save(state); $('gears').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', state.wear[gear(x.dataset.id).slot] === x.dataset.id));
  redraw($('wearing'), drawHero(hero(), state.wear)); say(`${g.name}!`);
};
document.querySelectorAll('.back').forEach(b => { b.onclick = () => show('town'); });
$('again').onclick = () => say(line, $('talk').textContent);
$('house').onclick = () => {
  if (R.homeNext(state)) show('home');
  else say(R.homeCount(state) === R.HOMES ? '우리 집 창문이 모두 환해!' : '다음 집 모험은 숫자 동굴에서 더 놀면 열려!');
};
$('steps').onclick = e => { const b = e.target.closest('.step'); if (b) say(data.homes[R.homeNext(state) - 1].steps[b.dataset.i].say); };
$('grown').onclick = () => show('parent');
// 진도 고르기 창. 열려 있는 동안은 screen 을 바꿔 두어, 다른 기기의 기록이 들어와 고르던 것이 바뀌지 않게 한다
$('steer').onclick = () => { screen = 'steer'; voice.hush(); stepView($('drawer'), state, data, {change: keep, close: () => show('town'), start: enter}); $('drawer').showModal(); $('drawer').scrollTop = 0; };
$('drawer').oncancel = e => { e.preventDefault(); show('town'); };
$('drawer').onclick = e => { if (e.target === $('drawer') && e.clientX < $('drawer').getBoundingClientRect().left) show('town'); }; // 창 바깥을 누르면 닫는다
holdFor($('did'), () => { if (screen !== 'home') return; state.home[R.homeNext(state)] = R.dayKey(); save(state); show('lit'); }, () => { if (screen === 'home') say('다 했으면 부모님이 꾹 눌러 주세요!'); });
// 단추를 누르는 순간 톡 소리를 낸다. 끌어 옮기는 물건은 저마다 소리가 있어서 뺀다
document.addEventListener('pointerdown', e => { const b = e.target.closest?.('main button, main .step'); if (b && !b.disabled && !b.onpointerdown && !b.closest('#parent, #help')) voice.effect('tap'); }, true);
document.addEventListener('touchstart', () => {}, {passive: true}); // 아이패드는 이것이 있어야 누르는 동안 단추 모양이 바뀐다
document.addEventListener('click', voice.wake, true); // 누른 순간에만 소리를 다시 켤 수 있다
document.addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { voice.hush(); clearTimeout(idle); } else if (screen === 'town') show('town'); sync(); });
addEventListener('online', () => sync());

/* ---------- 시작 ---------- */
const paint = () => { $('cat').innerHTML = draw(CAT); $('openers').innerHTML = [ANIMALS[2], ANIMALS[3], ANIMALS[4]].map(a => draw(a)).join(''); };
setSolid(wantsSolid()); paint();
$('go').onclick = () => { voice.unlock(); show(!state.name ? 'join' : state.hero === null ? 'choose' : 'town'); };
warn(!canSave());
$('how').onclick = () => help('open');
$('bg').innerHTML = scene('sky'); entitle(); sync();
try {
  data = joinMonths(await Promise.all(Array.from({length: R.PACKS}, async (_, i) => (await fetch(`data/month${i + 1}.json`)).json()))); await voice.setup();
  // 가족 목소리나 사진을 못 읽거나 늦으면 기계 음성과 동물 얼굴로 시작한다. 늦게라도 읽으면 그때부터 쓴다
  await Promise.race([Promise.all([loadClips().then(voice.setClips).catch(() => {}), loadPhoto().then(p => { setFace(p?.face); setIcon(p?.face); }).catch(() => {})]), pause(2000)]);
  // 입체 그림을 못 읽으면(인터넷이 끊겼는데 아직 받아 두지 못했을 때) 이번에는 선 그림으로 연다
  if (isSolid() && await Promise.race([preload(['bg-sky', 'bg-town', 'a_12', 'a_2', 'a_3', 'a_4', `a_${state.hero ?? 2}`, `a_${state.hero ?? 2}_f`, ...Object.values(state.wear), ...['han', 'num', 'eng'].flatMap(g => [`g_${g}_0`, `g_${g}_1`, `g_${g}_2`])]), pause(8000)]) === false) { setSolid(false); paint(); $('bg').innerHTML = scene('sky'); }
  $('go').disabled = false; $('go').textContent = '시작!';
} catch { $('go').textContent = '인터넷을 확인한 뒤 다시 열어 주세요'; }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* 없어도 앱은 돌아간다 */ });
setTimeout(() => navigator.serviceWorker?.ready.then(r => r.active.postMessage('그림 받기')), 3000); // 그림을 인터넷 없이도 볼 수 있게 받아 둔다
navigator.storage?.persist?.();
// 첫 화면이 다 열린 뒤에 받는다. 지금 하는 묶음과 바로 다음 묶음까지 받아 두어, 새 묶음이 열리는 날 인터넷이 없어도 들린다
setTimeout(() => voice.download(Math.max(...Object.keys(PLACE).map(s => R.packsFor(state, s, R.dayKey()))) + 1), 4000);
