// 부모 화면
import {AREAS, owner, status, TOTAL, dayKey} from './rules.js';
import {PLACE} from './lesson.js';
import {clean, erase} from './store.js';

const label = id => { const k = id.split('/')[1]; return id.startsWith('num/c') ? `${k.slice(1)}개 세기` : id.startsWith('think') ? null : k.replace('-', '−'); };
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export function parentView(root, state, data, {change, close, hello}) {
  const themes = data.weeks.map(w => w.theme), quests = Object.entries(state.quests);
  const weeksDone = Math.min(4, Math.floor(Math.max(...quests.map(([, q]) => q.done)) / 5)), home = weeksDone ? data.weeks[weeksDone - 1] : null; // 가장 앞선 과목이 마친 주
  const rate = a => { const s = state.stats[a]; return s?.all ? Math.round(s.ok / s.all * 100) : null; };
  const chips = a => {
    const all = Object.entries(state.items).filter(([, it]) => it.area === a), by = {'배우는 중': [], '익숙해짐': [], '익힘': []};
    all.sort((x, y) => y[1].wrong - x[1].wrong).forEach(([id, it]) => by[status(it)].push([label(id) ?? data.weeks[id.split('/')[1][0] - 1].theme + ' 놀이', it.wrong]));
    return Object.entries(by).filter(([, v]) => v.length).map(([k, v]) => `<p><b>${k}</b> ${[...new Map(v)].map(([t, w]) => `<span class="chip ${w > 1 ? 'hard' : ''}">${esc(t)}</span>`).join('')}</p>`).join('') || '<p>아직 시작하지 않았어요.</p>';
  };
  root.innerHTML = `<header><h1>${esc(owner(state.name))} 학습</h1><button class="small" id="p-close">마을로 돌아가기</button></header>
  <section class="card"><h2>${state.done}일 모험했어요</h2>${quests.map(([s, q]) => `<p class="goal"><b>${PLACE[s].name}</b> ${q.done >= TOTAL ? '1개월 차를 마쳐 복습하고 있어요' : `${TOTAL}번 중 ${q.done}번`}<span>${q.last ? `마지막으로 한 날 ${q.last.replaceAll('-', '. ')}.` : '아직 안 했어요'}</span></p><div class="bar"><i style="width:${Math.min(100, q.done / TOTAL * 100)}%"></i></div>`).join('')}<p class="note">과목마다 하루에 한 번씩 할 수 있어요. 생각 놀이는 숫자 동굴에, 이야기와 말하기는 한글 숲의 다섯 번째 모험마다 나와요.</p></section>
  ${home ? `<section class="card home"><h2>함께 할 놀이</h2><p>${home.home}</p></section>` : ''}
  <div class="cards">${Object.entries(AREAS).map(([a, name]) => `<section class="card"><h2>${name}</h2><p class="rate">${rate(a) === null ? '기록 없음' : `처음에 맞힌 비율 <b>${rate(a)}%</b>`}</p>${chips(a)}<label for="wk-${a}">진도 <select id="wk-${a}" data-a="${a}">${themes.map((t, i) => `<option value="${i + 1}" ${state.weeks[a] === i + 1 ? 'selected' : ''}>${i + 1}주차</option>`).join('')}</select></label></section>`).join('')}</div>
  <p class="note">분홍색은 두 번 이상 헷갈린 것이에요. 진도를 바꾸면 다음 퀘스트부터 적용돼요.</p>
  <section class="card"><h2>아이 정보</h2><form id="p-info"><label for="p-name">부르는 이름 <input id="p-name" maxlength="10" autocomplete="off" required value="${esc(state.name)}"></label><label for="p-birth">생일 <input id="p-birth" type="date" value="${esc(state.birth)}"></label><button class="small">저장하고 들어 보기</button></form></section>
  <section class="card"><h2>기록 보관</h2><p>기록은 이 기기에만 있어요. 앱을 지우기 전에 내보내 두세요.</p><div class="row"><button class="small" id="p-out">내보내기</button><label class="small file" for="p-in">가져오기<input id="p-in" type="file" accept="application/json,.json"></label><button class="small danger" id="p-del">모두 지우기</button></div><p id="p-msg" role="status"></p></section>`;
  const $ = id => root.querySelector('#' + id), msg = t => { $('p-msg').textContent = t; };
  $('p-close').onclick = close;
  root.querySelectorAll('select').forEach(s => { s.onchange = () => { state.weeks[s.dataset.a] = +s.value; change(state); }; });
  $('p-info').onsubmit = e => { e.preventDefault(); const name = $('p-name').value.trim(); if (!name) return; state.name = name; state.birth = $('p-birth').value; change(state); root.querySelector('h1').textContent = `${owner(name)} 학습`; hello(name); };
  $('p-out').onclick = async () => {
    const file = new File([JSON.stringify(state)], `학습기록-${dayKey()}.json`, {type: 'application/json'});
    if (navigator.canShare?.({files: [file]})) { try { await navigator.share({files: [file]}); return msg('내보냈어요.'); } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); msg('파일로 저장했어요.');
  };
  $('p-in').onchange = async e => {
    let next = null; try { next = clean(JSON.parse(await e.target.files[0].text())); } catch { /* 아래에서 알린다 */ }
    e.target.value = '';
    if (!next) return msg('이 앱에서 내보낸 기록 파일이 아니에요. 지금 기록은 그대로예요.');
    change(next); parentView(root, next, data, {change, close, hello}); root.querySelector('#p-msg').textContent = '기록을 가져왔어요.';
  };
  let sure = false;
  $('p-del').onclick = e => { if (!sure) { sure = true; e.target.textContent = '정말 지우려면 한 번 더 누르세요'; return msg('이름과 학습 기록이 모두 사라지고 되돌릴 수 없어요.'); } erase(); location.reload(); };
}
