// 사용 방법: 부모님이 읽는 안내. 지금 앱을 연 곳(기기와 브라우저)에 맞는 설명을 먼저 보여 준다.

/* 앱을 연 곳: app 홈 화면 앱 | inapp 카카오톡 같은 앱 안 | ios 아이패드·아이폰 브라우저 | android | pc
   아이패드 사파리는 자기를 맥이라고 알리므로 손가락 터치가 되는지도 본다 */
export function placeOf({ua, touch = 0, installed = false}) {
  if (installed) return 'app';
  if (/KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|\bLine\//i.test(ua)) return 'inapp';
  if (/iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && touch > 1) return 'ios';
  return /Android/.test(ua) ? 'android' : 'pc';
}
export const placeNow = () => placeOf({ua: navigator.userAgent, touch: navigator.maxTouchPoints, installed: navigator.standalone === true || matchMedia('(display-mode: standalone)').matches});

const NOW = {
  app: ['홈 화면 앱으로 쓰고 있어요', '좋아요! 앞으로도 이 아이콘으로만 열어 주세요.'],
  inapp: ['다른 앱 안에서 열었어요', '카카오톡 같은 앱 안에서는 소리가 안 나거나 기록이 이어지지 않을 수 있어요. 메뉴에서 ‘다른 브라우저로 열기’를 눌러 사파리나 크롬으로 열어 주세요.'],
  ios: ['브라우저로 쓰고 있어요', '닫았다 열어도 기록은 남아요. 하지만 오래 쉬면 이름을 다시 적어야 할 수 있으니 아래 방법으로 홈 화면에 추가해 주세요.'],
  android: ['브라우저로 쓰고 있어요', '닫았다 열어도 기록은 남아요. 홈 화면에 추가하면 앱처럼 바로 열 수 있어요.'],
  pc: ['컴퓨터 브라우저로 쓰고 있어요', '닫았다 열어도 기록은 남아요. 아이패드나 휴대폰에서도 이름과 생일을 똑같이 적으면 이어져요.']
};
const LOGIN = where => `${where} <b>시작!</b>을 누르고 이름과 생일을 똑같이 적어요. 하던 모험이 이어져요.`;
const list = steps => `<ol>${steps.map(s => `<li>${s}</li>`).join('')}</ol>`;
const card = (title, body, cls = '') => `<section class="card ${cls}"><h2>${title}</h2>${body}</section>`;

// 홈 화면에 추가하는 방법. 아이패드는 브라우저와 홈 화면 앱의 기록이 따로라서 이름과 생일을 한 번 더 적어야 이어진다
const IOS_ADD = [
  '사파리에서 <b>공유 버튼</b>(네모에서 화살표가 위로 나온 모양)을 눌러요. 안 보이면 <b>점 세 개(⋯)</b> 안에 있어요.',
  '<b>홈 화면에 추가</b>를 누르고 <b>추가</b>를 눌러요. ‘웹 앱으로 열기’가 보이면 켜 두세요.'
];
const IOS = list([
  ...IOS_ADD,
  LOGIN('홈 화면에 생긴 아이콘으로 열어'),
  '이제부터는 <b>홈 화면 아이콘으로</b> 열어요.'
]) + '<p>아이 사진을 아이콘으로 쓰려면, 추가하기 전에 사파리에서 <b>부모 → 영웅 얼굴</b>에 사진을 먼저 넣어 주세요.</p>';
const ANDROID = list([
  '크롬 오른쪽 위 <b>점 세 개(⋮)</b>를 눌러요.', '<b>홈 화면에 추가</b>나 <b>앱 설치</b>를 눌러요.', '홈 화면에 생긴 아이콘으로 열어요. 크롬에서 하던 기록이 그대로 이어져요.'
]);

// 영웅 얼굴 사진을 홈 화면 아이콘으로 쓰는 방법. 아이콘은 추가하는 순간에 정해지고, 새로 추가한 앱은 기록과 사진이 비어 있다
export function iconHtml(place, face) {
  if (place === 'pc' || place === 'android') return '<p class="note">아이패드나 아이폰의 사파리에서 사진을 넣으면 홈 화면 아이콘도 그 사진으로 만들 수 있어요.</p>';
  const first = '쓰던 아이콘이 있으면 그 앱의 <b>부모 → 다른 기기에서 이어 하기</b>가 켜져 있는지 먼저 봐 주세요. 켜져 있어야 기록이 이어져요.';
  const steps = place === 'ios' ? [first, ...IOS_ADD] : [first, '<b>사파리</b>로 이 앱의 주소를 열고, 거기서도 <b>부모 → 영웅 얼굴</b>에 사진을 넣어요.', ...IOS_ADD];
  return `<div class="ph-icon"><img src="${face}" alt="홈 화면 아이콘 미리 보기"><div><p><b>${place === 'ios' ? '홈 화면 아이콘도 이 사진으로 나와요' : '홈 화면 아이콘도 이 사진으로 바꾸려면'}</b></p><p>이미 추가한 아이콘은 안 바뀌어서 새로 추가해야 해요.</p></div></div>
  ${list([...steps, LOGIN('새 아이콘으로 열어'), '영웅 얼굴 사진은 새 앱에서 한 번 더 넣어요.'])}
  <p class="note">새 앱에서 기록이 이어진 것을 본 다음에 쓰던 아이콘을 지워 주세요. 가족 목소리 녹음은 새 앱으로 옮겨지지 않아요.</p>`;
}

export function helpHtml(place) {
  const [title, text] = NOW[place];
  const install = place === 'app' ? ''
    : place === 'android' ? card('홈 화면에 추가하기', ANDROID)
    : place === 'ios' ? card('홈 화면에 추가하기', IOS)
    : card('아이패드·아이폰 홈 화면에 추가하기', IOS) + card('안드로이드 홈 화면에 추가하기', ANDROID);
  return `<header><h1>사용 방법</h1><button class="small" id="h-close">돌아가기</button></header>
  ${card(title, `<p>${text}</p>`, 'home')}
  ${install}
  <div class="cards">${card('하던 모험을 이어서 하려면', `<p>이름과 생일을 <b>처음과 똑같이</b> 적으면 어느 기기에서든 이어서 할 수 있어요. 한 번 적은 기기에서는 다시 묻지 않아요.</p><p>처음부터 이 기기에서만 하던 기록은 <b>부모 → 다른 기기에서 이어 하기</b>에서 켜 주세요.</p>`)}
  ${card('이름과 생일이 생각나지 않으면', `<p>하던 기기에서 <b>부모 → 다른 기기에서 이어 하기</b>를 열면 적은 그대로 나와요.</p><p>같은 곳의 <b>이름과 생일 보내 두기</b>로 카카오톡이나 메모에 미리 남겨 두세요.</p>`)}
  ${card('기록은 어떻게 저장되나요?', `<p>문제를 풀 때마다 기기에 저장되고, 방을 마치면 인터넷 저장소에도 올라가요. 인터넷이 없을 때 한 것은 다시 연결되면 올라가요.</p><p>이름과 생일을 아는 사람은 기록을 볼 수 있으니 가족끼리만 써 주세요. 사진과 가족 목소리는 그 기기에만 있어요.</p>`)}
  ${card('두 기기에서 함께 해도 되나요?', '<p>돼요. 다만 같은 과목을 인터넷 없이 두 기기에서 따로 하면, 더 많이 한 쪽의 기록이 남아요.</p>')}
  ${card('하루에 얼마나 하나요?', `<p>한글, 숫자, 영어를 <b>하루에 한 번씩</b> 새로 배워요. 하나만 해도 괜찮아요.</p><p>더 배우거나 다른 곳부터 하고 싶으면 마을의 <b>진도 고르기</b> 버튼을 눌러 과목마다 주차와 모험을 직접 골라요.</p><p>한 번 마친 과목에는 <b>다음 진도</b> 버튼이 나와요. 아이가 누르면 같은 날에도 다음 모험을 이어서 해요. 건너뛰는 내용은 없고, 장비와 레벨은 하루에 한 번만 올라요.</p><p>끝낸 과목도 다시 누르면 같은 모험을 몇 번이든 할 수 있어요. 다시 한 것은 연습이라 진도와 기록, 장비는 그대로예요.</p><p>다 배우면 새 묶음이 열릴 때까지 복습하는 잔치가 이어져요.</p>`)}
  ${card('부모 화면은 어떻게 여나요?', `<p>마을 오른쪽 아래 <b>부모</b> 버튼을 눌러요. 모두 지우기처럼 되돌릴 수 없는 버튼은 아이가 실수로 누르지 않게 <b>3초 동안</b> 꾹 눌러야 해요.</p><p>진도와 헷갈린 문제를 보고, 가족 목소리와 아이 얼굴 사진도 넣을 수 있어요.</p>`)}
  ${card('소리가 안 나요', `<ul><li>음량을 올리고 무음 모드를 꺼 주세요.</li><li>블루투스 이어폰이나 스피커가 연결돼 있는지 봐 주세요.</li><li>앱을 완전히 닫았다가 다시 열어 주세요.</li></ul><p><b>부모 → 소리 확인</b>에서 바로 들어 볼 수 있어요.</p><p>읽어 주는 목소리는 <b>인공지능으로 만든 소리</b>예요. 아이 이름이 들어간 말과 아직 만들지 않은 말은 기기의 음성으로 들려요.</p>`)}
  ${card('인터넷이 없어도 되나요?', '<p>인터넷이 되는 곳에서 한 번 열어 두면, 그 뒤에는 없어도 열려요.</p>')}</div>`;
}
export function helpView(root, close) {
  root.innerHTML = helpHtml(placeNow()); root.scrollTop = 0;
  root.querySelector('#h-close').onclick = close;
}
