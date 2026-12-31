import {test} from 'node:test';
import assert from 'node:assert/strict';
import {memoText, sendMemo} from '../js/memo.js';

const put = (k, value) => Object.defineProperty(globalThis, k, {value, configurable: true, writable: true});
test('보내 두는 글에 주소, 이름, 생일이 들어 있다', () => {
  const t = memoText('민준', '2023-05-05', 'https://x.test/');
  for (const s of ['민준이의 모험', 'https://x.test/', '이름: 민준', '2023년 5월 5일']) assert.ok(t.includes(s));
});
test('공유 창이 없으면 복사하고, 복사도 안 되면 적어 둘 내용을 보여 준다', async () => {
  put('location', {origin: 'https://x.test', pathname: '/my/index.html'}); let got;
  put('navigator', {share: async o => { got = o.text; }}); assert.match(await sendMemo('서아', '2023-05-05'), /보냈어요/); assert.match(got, /https:\/\/x\.test\/my\/\n/);
  put('navigator', {share: async () => { throw Object.assign(new Error(), {name: 'AbortError'}); }}); assert.equal(await sendMemo('서아', '2023-05-05'), '');
  put('navigator', {clipboard: {writeText: async t => { got = t; }}}); assert.match(await sendMemo('서아', '2023-05-05'), /복사했어요/); assert.match(got, /서아/);
  put('navigator', {}); assert.match(await sendMemo('서아', '2023-05-05'), /서아.*5월 5일/);
});
