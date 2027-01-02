import {test} from 'node:test';
import assert from 'node:assert/strict';
import {placeOf, helpHtml, iconHtml} from '../js/help.js';

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
test('앱을 연 곳을 알아낸다', () => {
  const android = 'Mozilla/5.0 (Linux; Android 15; SM-S928N) Chrome/130.0 Mobile Safari/537.36';
  assert.equal(placeOf({ua: MAC, touch: 5}), 'ios'); // 아이패드 사파리
  assert.equal(placeOf({ua: MAC, touch: 0}), 'pc');
  assert.equal(placeOf({ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', touch: 5}), 'ios');
  assert.equal(placeOf({ua: android, touch: 5}), 'android');
  assert.equal(placeOf({ua: `${android} KAKAOTALK 11.0`, touch: 5}), 'inapp');
  assert.equal(placeOf({ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0', touch: 10}), 'pc');
  assert.equal(placeOf({ua: MAC, touch: 5, installed: true}), 'app');
});
test('아이패드에서는 홈 화면에 추가한 뒤 이름과 생일을 다시 적으라고 알려 준다', () => {
  const html = helpHtml('ios'), at = ['홈 화면에 추가</b>를 누르고', '이름과 생일을 똑같이'].map(t => html.indexOf(t));
  assert.ok(at[0] > 0 && at[0] < at[1]);
});
test('어디에서 열어도 안내에 빈 값이 없다', () => {
  for (const p of ['app', 'inapp', 'ios', 'android', 'pc']) assert.doesNotMatch(helpHtml(p), /undefined|null/);
});
test('사진을 아이콘으로 쓰는 안내는 기록을 먼저 챙기고, 홈 화면 앱에서는 사파리로 열라고 한다', () => {
  const face = 'data:image/jpeg;base64,BBBB', order = (html, words) => { const at = words.map(w => html.indexOf(w)); assert.ok(at.every((n, i) => n >= 0 && (!i || n > at[i - 1])), at.join()); };
  order(iconHtml('ios', face), [face, '다른 기기에서 이어 하기', '홈 화면에 추가</b>를 누르고', '이름과 생일을 똑같이', '쓰던 아이콘을 지워']);
  order(iconHtml('app', face), ['다른 기기에서 이어 하기', '<b>사파리</b>로', '홈 화면에 추가</b>를 누르고', '이름과 생일을 똑같이']);
  for (const p of ['pc', 'android']) assert.ok(!iconHtml(p, face).includes('<ol>'));
});
