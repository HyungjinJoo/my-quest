// 기기의 기록과 인터넷 저장소의 기록을 맞춘다. 화면과 무관한 계산만 둔다.
import {SUBJECTS} from './rules.js';
import {clean} from './store.js';

/* 두 기기에서 따로 한 기록을 합친다. 과목마다 부모가 진도를 나중에 고른 쪽, 같으면 더 많이 한 쪽을 통째로 고른다. 문제 하나하나를 섞으면 복습 차례가 어긋난다 */
const tries = (s, subject) => SUBJECTS[subject].reduce((n, a) => n + (s.stats[a]?.all ?? 0), 0);
function ahead(a, b, subject) {
  const x = a.quests[subject], y = b.quests[subject];
  return ((a.picks[subject]?.n ?? 0) - (b.picks[subject]?.n ?? 0) || x.done - y.done || (x.last > y.last) - (x.last < y.last) || x.did.length - y.did.length || tries(a, subject) - tries(b, subject)) >= 0 ? a : b;
}
export function merge(mine, theirs) {
  const later = mine.lastDay >= theirs.lastDay ? mine : theirs;
  const s = {...later, name: mine.name, birth: mine.birth, hero: mine.hero ?? theirs.hero, done: Math.max(mine.done, theirs.done), lastDay: later.lastDay,
    home: {...theirs.home, ...mine.home}, quests: {}, feasts: {}, party: {}, picks: {}, weeks: {}, choices: {}, stats: {}, items: {}};
  for (const [subject, areas] of Object.entries(SUBJECTS)) {
    const from = ahead(mine, theirs, subject);
    for (const k of ['quests', 'feasts', 'party', 'picks']) if (from[k][subject] !== undefined) s[k][subject] = from[k][subject];
    for (const a of areas) {
      for (const k of ['weeks', 'choices', 'stats']) if (from[k][a] !== undefined) s[k][a] = from[k][a];
      for (const [id, it] of Object.entries(from.items)) if (it.area === a) s.items[id] = it;
    }
  }
  return structuredClone(s);
}

const pack = (state, rev) => ({rev, data: JSON.stringify(state)});
function unpack(row) { const s = clean(JSON.parse(row.data)); if (!s) throw new Error('읽을 수 없는 기록'); return s; }
// 이름을 바꾼 기록이면 새 번호까지 따라간다
async function follow(db, id) {
  for (let i = 0; i < 5; i++) { const row = await db.read(id); if (!row?.moved) return {id, row}; id = row.moved; }
  throw new Error('기록을 따라갈 수 없음');
}
// 이름과 생일로 기록을 찾는다. 없으면 null
export async function find(db, first) { const {id, row} = await follow(db, first); return row && {state: unpack(row), link: {id, rev: row.rev, dirty: false}}; }

/* link: 이 기기가 이어진 기록. id 번호, rev 마지막으로 맞춘 저장 번호(0 이면 아직 올린 적 없음), dirty 아직 올리지 않은 것이 있는지
   돌려주는 것: {link, state}. state 는 이 기기의 기록을 바꿔야 할 때만 있다. 저장소에서 기록이 지워졌으면 {gone: true} */
export async function reconcile(db, state, link) {
  for (let i = 0; i < 5; i++) {
    const {id, row} = await follow(db, link.id), news = !!row && (id !== link.id || row.rev !== link.rev);
    if (!row && link.rev > 0) return {gone: true};
    const theirs = news ? unpack(row) : null, next = !news ? state : link.dirty ? named(merge(state, theirs), id === link.id ? state : theirs) : theirs, rev = row?.rev ?? 0;
    if (row && !link.dirty) return {link: {id, rev, dirty: false}, state: news ? next : null};
    if (await db.write(id, pack(next, rev + 1))) return {link: {id, rev: rev + 1, dirty: false}, state: news ? next : null};
  }
  throw new Error('다른 기기와 계속 겹침');
}
const named = (s, from) => ({...s, name: from.name, birth: from.birth}); // 다른 기기에서 이름을 바꿨으면 그 이름을 쓴다

// 이름이나 생일을 바꾸면 기록을 새 번호로 옮기고 예전 번호에는 옮긴 곳을 남긴다. 새 번호에 이미 다른 기록이 있으면 null
export async function move(db, state, link, id) {
  const there = await db.read(id); if (there && !there.moved) return null;
  const rev = (there?.rev ?? 0) + 1; if (!await db.write(id, pack(state, rev))) return null;
  const old = await db.read(link.id); if (old) await db.write(link.id, {rev: old.rev + 1, moved: id});
  return {id, rev, dirty: false};
}
