import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fresh, readFile, save, canSave} from '../js/store.js';
import {record, finishSession, setProgress, learned} from '../js/rules.js';
import {merge, find, reconcile, move} from '../js/sync.js';
import {idOf} from '../js/cloud.js';

const A = 'a'.repeat(64), B = 'b'.repeat(64), copy = s => structuredClone(s);
const kid = o => ({...fresh(), name: '서아', birth: '2023-05-05', hero: 4, ...o});
// 진짜 저장소와 같은 규칙: 저장 번호가 꼭 1 클 때만 받는다
function store() {
  const rows = new Map();
  return {rows, read: async id => copy(rows.get(id) ?? null), async write(id, row) { if (row.rev !== (rows.get(id)?.rev ?? 0) + 1) return false; rows.set(id, copy(row)); return true; }};
}
const play = (s, subject, day, id) => { record(s, id, id.split('/')[0], true, s.quests[subject].done + 1); finishSession(s, subject, day); return s; };
const up = async (db, s, id = A) => (await reconcile(db, s, {id, rev: 0, dirty: true})).link;

test('이름과 생일이 같으면 같은 번호가 되고, 띄어쓰기는 상관없다', async () => {
  const id = await idOf('서아', '2023-05-05');
  assert.match(id, /^[0-9a-f]{64}$/); assert.equal(await idOf(' 서 아', '2023-05-05'), id);
  assert.notEqual(await idOf('서아', '2023-05-06'), id); assert.notEqual(await idOf('서우', '2023-05-05'), id);
});
test('다른 기기에서 이름과 생일로 하던 기록을 그대로 이어받는다', async () => {
  const db = store(), s = play(kid(), 'han', '2027-01-02', 'han/ㄱ');
  assert.equal(await find(db, A), null);
  const link = await up(db, s), got = await find(db, A);
  assert.deepEqual(got.state, s); assert.deepEqual(got.link, link);
});
test('두 기기에서 번갈아 하면 늘 최신 기록이 된다', async () => {
  const db = store(), one = kid(), l1 = await up(db, one), {state: two, link: l2} = await find(db, A);
  play(two, 'num', '2027-01-02', 'num/1+1'); await reconcile(db, two, {...l2, dirty: true});
  const r = await reconcile(db, one, l1);
  assert.deepEqual(r.state, two); assert.equal(r.link.dirty, false);
  assert.equal((await reconcile(db, r.state, r.link)).state, null); // 더 바꿀 것이 없다
});
test('두 기기에서 따로 한 과목은 모두 남고, 같은 과목은 더 많이 한 쪽이 남는다', async () => {
  const db = store(), one = kid(), l1 = await up(db, one), {state: two, link: l2} = await find(db, A);
  play(one, 'han', '2027-01-02', 'han/ㄱ');
  play(two, 'num', '2027-01-02', 'num/1+1'); play(play(two, 'eng', '2027-01-02', 'eng/A'), 'eng', '2027-01-03', 'eng/B');
  await reconcile(db, two, {...l2, dirty: true}); const {state: s} = await reconcile(db, one, {...l1, dirty: true});
  assert.deepEqual([s.quests.han.done, s.quests.num.done, s.quests.eng.done, s.done, s.lastDay], [1, 1, 2, 2, '2027-01-03']);
  assert.deepEqual(Object.keys(s.items).sort(), ['eng/A', 'eng/B', 'han/ㄱ', 'num/1+1']); assert.equal(s.stats.eng.all, 2);
  assert.deepEqual((await find(db, A)).state, s);
});
test('같은 기록을 합치면 그대로이고 원래 기록은 바뀌지 않는다', () => {
  const s = play(kid({home: {1: '2027-01-02'}}), 'han', '2027-01-02', 'han/ㄱ'), was = copy(s), m = merge(s, copy(s));
  assert.deepEqual(m, s); m.items['han/ㄱ'].wrong = 9; assert.deepEqual(s, was);
});
test('저장하는 사이에 다른 기기가 먼저 저장하면 다시 읽어 합친다', async () => {
  const db = store(), one = kid(), l1 = await up(db, one), {state: two, link: l2} = await find(db, A), write = db.write;
  play(one, 'han', '2027-01-02', 'han/ㄱ'); play(two, 'num', '2027-01-02', 'num/1+1');
  let first = true; db.write = async (...a) => { if (first) { first = false; await reconcile({...db, write}, two, {...l2, dirty: true}); } return write(...a); };
  const {state: s} = await reconcile(db, one, {...l1, dirty: true});
  assert.equal(s.quests.han.done, 1); assert.equal(s.quests.num.done, 1);
});
test('이름을 바꾸면 예전 기기도 새 이름으로 이어지고, 이미 있는 기록은 덮어쓰지 않는다', async () => {
  const db = store(), s = kid(), link = await up(db, s), renamed = {...s, name: '서우'};
  const l = await move(db, renamed, link, B); assert.equal(l.id, B);
  play(s, 'han', '2027-01-02', 'han/ㄱ'); const r = await reconcile(db, s, {...link, dirty: true});
  assert.equal(r.link.id, B); assert.equal(r.state.name, '서우'); assert.equal(r.state.quests.han.done, 1);
  assert.equal((await find(db, A)).link.id, B); // 예전 이름으로 적어도 찾는다
  const back = await move(db, s, r.link, A); assert.equal(back.id, A); assert.equal((await find(db, B)).link.id, A);
  const other = 'c'.repeat(64); await up(db, kid({name: '민준'}), other); assert.equal(await move(db, s, back, other), null);
});
test('저장소에서 지운 기록은 다시 만들지 않고, 망가진 기록으로 바꾸지도 않는다', async () => {
  const db = store(), s = kid(), link = await up(db, s); db.rows.delete(A);
  assert.deepEqual(await reconcile(db, s, {...link, dirty: true}), {gone: true}); assert.equal(db.rows.size, 0);
  db.rows.set(A, {rev: 5, data: '{}'}); await assert.rejects(reconcile(db, s, link)); assert.equal(db.rows.get(A).rev, 5);
});
test('저장소 규칙 파일은 기록 목록을 볼 수 없게 한다', () => {
  const {rules} = JSON.parse(readFileSync(new URL('../firebase-rules.json', import.meta.url), 'utf8'));
  for (const at of [rules, rules.records]) { assert.equal(at['.read'], undefined); assert.equal(at['.write'], undefined); }
});
test('고른 파일이 우리 기록일 때만 읽는다', async () => {
  const s = kid(); assert.deepEqual(await readFile(new Blob([JSON.stringify(s)])), s);
  for (const t of ['', '사진', '{}', '{"kind":"family-voice","v":1}']) assert.equal(await readFile(new Blob([t])), null);
});
test('저장할 수 없는 기기를 알아채고, 되는 기기에는 흔적을 남기지 않는다', () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'), put = value => Object.defineProperty(globalThis, 'localStorage', {value, configurable: true, writable: true});
  try {
    put({setItem() { throw new Error('가득 참'); }, removeItem() {}}); assert.equal(canSave(), false); assert.equal(save(fresh()), false);
    const kept = new Map(); put({setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k)}); assert.equal(canSave(), true); assert.equal(kept.size, 0);
  } finally { if (had) Object.defineProperty(globalThis, 'localStorage', had); else delete globalThis.localStorage; }
});
test('두 기기를 합칠 때 부모가 나중에 고른 진도가 남는다', () => {
  const one = kid(); for (let i = 1; i <= 6; i++) finishSession(one, 'han', '2027-01-0' + i);
  const two = copy(one); finishSession(two, 'han', '2027-01-07'); setProgress(one, 'han', 1, 2, '2027-01-07');
  for (const m of [merge(one, two), merge(two, one)]) { assert.equal(learned(m, 'han'), 1); assert.deepEqual(m.picks, {han: {n: 1, pack: 1}}); assert.equal(m.weeks.han, 1); }
});
