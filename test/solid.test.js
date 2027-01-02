import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync, readdirSync} from 'node:fs';
import {ANIMALS, CAT, GEAR, GOBLINS, draw, drawHero, goblin, gearIcon, scene, homeHouse} from '../js/art.js';
import {setSolid, wantsSolid} from '../js/solid.js';
import {HOMES} from '../js/rules.js';
const at = f => new URL(`../${f}`, import.meta.url), used = html => [...html.matchAll(/href="(art\/[^"]+)"/g)].map(m => m[1]);

test('입체 그림은 쓰는 곳마다 파일이 있고, 모두 인터넷 없이 여는 목록에 있다', () => {
  setSolid(true);
  const all = new Set(), need = (name, html, n = 1) => { const u = used(html); assert.equal(u.length, n, name); u.forEach(f => { assert.ok(existsSync(at(f)), f); all.add(f); }); };
  for (const a of [...ANIMALS, CAT]) need(a.n ?? '고양이', draw(a));
  for (const a of ANIMALS) need(a.n, drawHero(a, {}, 'data:image/jpeg;base64,AAAA'));
  for (const g of GEAR) { need(g.name, gearIcon(g)); need(g.name, draw(ANIMALS[0], {[g.slot]: g.id}), 2); }
  for (const k in GOBLINS) for (const m of [0, .6, 1]) need(k, goblin(k, m));
  for (let i = 0; i <= HOMES; i++) need(`집 ${i}`, homeHouse(i));
  for (const k of ['sky', 'town']) need(k, scene(k));
  for (const w of [1, 2, 3, 4]) { need('지도', scene('map', w)); need('방', scene('room', w)); }
  setSolid(false);
  const files = readdirSync(at('art/')).map(f => `art/${f}`).sort(); assert.deepEqual([...all].sort(), files);
  const sw = readFileSync(at('sw.js'), 'utf8'), list = new Function(`${sw.match(/const run = [\s\S]*?const PICS = [\s\S]*?\)\);/)[0]} return PICS;`)();
  assert.deepEqual(list.map(n => `art/${n}.webp`).sort(), files);
});
test('아이 사진은 입체 그림에도 들어가고, 예전 그림으로 되돌릴 수 있다', () => {
  const face = 'data:image/jpeg;base64,BBBB'; assert.equal(wantsSolid(), true);
  setSolid(true); for (const a of ANIMALS) { assert.ok(drawHero(a, {}, face).includes(face)); assert.ok(!draw(a).includes(face)); }
  setSolid(false); assert.equal(used(draw(ANIMALS[2]) + scene('town') + goblin('han')).length, 0);
});
