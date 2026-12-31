// 이름과 생일을 잊지 않게 카카오톡이나 메모에 보내 둔다.
import {titleOf} from './rules.js';

export const koDay = d => { const [y, m, n] = d.split('-').map(Number); return `${y}년 ${m}월 ${n}일`; };
export const memoText = (name, birth, url) => `[${titleOf(name)}]\n앱 주소: ${url}\n이름: ${name}\n생일: ${koDay(birth)}\n이름과 생일을 똑같이 적으면 하던 모험을 이어서 할 수 있어요.`;
// 공유 창을 열고, 없으면 복사한다. 보여 줄 말을 돌려준다. 공유 창을 그냥 닫으면 빈 글자
export async function sendMemo(name, birth) {
  const text = memoText(name, birth, location.origin + location.pathname.replace(/index\.html$/, ''));
  if (navigator.share) { try { await navigator.share({text}); return '보냈어요. 나중에 찾기 쉬운 곳에 두세요.'; } catch (e) { if (e.name === 'AbortError') return ''; } }
  try { await navigator.clipboard.writeText(text); return '복사했어요. 카카오톡 나에게 보내기나 메모에 붙여 넣어 주세요.'; }
  catch { return `이 내용을 적어 두세요. 이름: ${name}, 생일: ${koDay(birth)}`; }
}
