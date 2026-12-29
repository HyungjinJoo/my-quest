import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fit, square, checked, START, ZOOM} from '../js/photo.js';
import {ANIMALS, draw, drawHero, setFace} from '../js/art.js';

test('동그라미는 사진 밖으로 나가지 않는다', () => {
  for (const [w, h] of [[1000, 750], [750, 1000], [500, 500], [1000, 90]]) for (const x of [-9, 0, .5, 1, 9]) for (const y of [-9, 0, .5, 1, 9]) for (const z of [0, 1, 2.5, 99]) {
    const s = square({x, y, z}, w, h), e = 1e-6;
    assert.ok(s.x >= -e && s.y >= -e && s.x + s.size <= w + e && s.y + s.size <= h + e, `${w}x${h} ${x} ${y} ${z}`);
    assert.ok(s.size >= Math.min(w, h) / ZOOM - e);
  }
  assert.deepEqual(fit({x: 'a', y: NaN}, 500, 500), START); assert.deepEqual(fit(null, 500, 500), START);
});
test('망가진 사진은 없는 것으로 본다', () => {
  const ok = {src: 'data:image/jpeg;base64,AAAA', face: 'data:image/jpeg;base64,BBBB', w: 10, h: 10, view: {x: .5, y: .5, z: 1}};
  assert.deepEqual(checked(ok), ok);
  for (const bad of [undefined, null, {}, {...ok, w: 0}, {...ok, face: ''}, {...ok, src: 'https://a.b/c.jpg'}, {...ok, face: 'data:image/jpeg;base64,A"><script>'}]) assert.equal(checked(bad), null);
});
test('사진은 고른 영웅에만 들어가고, 지우면 동물 얼굴로 돌아간다', () => {
  const face = 'data:image/jpeg;base64,BBBB', plain = s => s.replace(/\bg\d+/g, 'g');
  setFace(face);
  for (const a of ANIMALS) { assert.ok(drawHero(a, {hat: 'hat4'}).includes(face), a.n); assert.ok(!draw(a).includes('<image'), a.n); }
  setFace(''); for (const a of ANIMALS) assert.equal(plain(drawHero(a, {})), plain(draw(a, {})));
});
test('앱 파일은 모두 인터넷 없이 여는 목록에 있다', () => {
  assert.ok(readFileSync(new URL('../sw.js', import.meta.url), 'utf8').includes("'js/photo.js'"));
});
