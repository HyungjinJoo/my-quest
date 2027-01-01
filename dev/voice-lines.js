// 개발용: 앱이 하는 말을 모두 모은다. node dev/voice-lines.js 40 > lines.json (40회차까지)
// 아이 이름이 들어가는 말은 넣지 않는다. 저장소가 공개라서 이름이 든 소리 파일을 만들면 안 된다
import {readFileSync} from 'node:fs';
import {buildSession, joinMonths, PLACE} from '../js/lesson.js';
import {fresh} from '../js/store.js';
import {ANIMALS, GEAR} from '../js/art.js';
import {josa, PACKS} from '../js/rules.js';
const last = +(process.argv[2] ?? 40), out = new Map();
const add = p => { const {t, lang = 'ko-KR', slow = false} = typeof p === 'string' ? {t: p} : p; if (!out.has(t) || slow) out.set(t, {t, lang, slow}); };
const data = joinMonths(Array.from({length: PACKS}, (_, i) => JSON.parse(readFileSync(new URL(`../data/month${i + 1}.json`, import.meta.url)))));

['같이 해 볼까?', '다시 해 볼까?', '동그란 점에서 시작해 볼까?', '어느 상자에 넣을까?', '괜찮아. 큰 소리로 말해 볼까?', '딩동댕!', '우아, 맞았어!', '정말 잘했어!', '최고야!', '바로 그거야!', '한 번만 더!',
  '친구야, 나 좀 도와줘!', '내가 바로 대장 도깨비다!', '문제를 다 맞히면 친구가 되어 줄게!', '고마워! 역시 내 친구야!', '반짝이는 친구를 눌러 봐.', '한 번 더 놀자! 반짝이는 도깨비를 눌러 봐!', '친구가 된 도깨비들이 잔치를 연대!',
  '오늘은 대장 도깨비도 기다리고 있어!', '반짝이는 도깨비를 눌러 봐!', '다음 도깨비를 만나러 가자!', '오늘도 정말 멋진 모험이었어!', '오늘은 어디로 갈까?', '집에서 하는 모험도 있어!', '오늘 모험은 끝!', '더 놀고 싶으면 골라 봐. 쉬어도 좋아!',
  '여기 모험은 오늘 끝! 이제 집에서 하는 모험을 해 볼까?', '무엇을 입어 볼까?', '이 집 창문이 모두 환해졌어!', '우리 집 창문에 불이 켜졌어!', '우리 집 창문이 모두 환해!', '다음 집 모험은 숫자 동굴에서 더 놀면 열려!', '다 했으면 부모님이 꾹 눌러 주세요!'].forEach(add);
for (const s in PLACE) { add(`${PLACE[s].name} 도깨비가 같이 놀고 싶대!`); add(`여기는 ${josa(PLACE[s].name, '이야', '야')}.`); }
add('여기는 구름성이야.');
ANIMALS.forEach(a => add(`${a.cry} 나는 ${josa(a.n, '이야', '야')}.`));
GEAR.slice(0, last / 2 + 10).forEach(g => { add(`${g.name}!`); add(`${josa(g.name, '을', '를')} 받았어!`); });
data.homes.slice(0, Math.max(4, last / 20 + 3)).forEach(h => { add(h.say); h.steps.forEach(x => add(x.say)); });
// 보기와 순서가 달라져도 빠지는 말이 없게, 같은 회차를 여러 번 만들어 본다
for (const s in PLACE) { const st = fresh();
  for (let n = 0; n < last; n++) { st.quests[s].done = n; for (const k in st.weeks) st.weeks[k] = Math.floor(n / 5) + 1;
    for (let again = 0; again < 40; again++) for (const room of buildSession(data, st, s, false, again).rooms) {
      room.story?.pages.forEach(p => add(p[1]));
      for (const q of room.questions) [q.say, q.ask, q.tell, q.cards?.map(c => c.sound)].flat(2).filter(Boolean).forEach(add);
    } } }
console.log(JSON.stringify([...out.values()]));
