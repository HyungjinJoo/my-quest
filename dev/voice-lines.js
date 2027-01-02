// 개발용: 앱이 하는 말을 모두 모은다. node dev/voice-lines.js 40 > lines.json (40회차까지)
// 이어서 하는 말은 한 번에 읽어야 자연스러우므로, 마디를 이어 붙인 말도 함께 낸다. 앱은 가장 길게 이어진 소리부터 찾는다 (js/voice.js 의 plan)
// 이름을 주면 이름이 든 말만 낸다: node dev/voice-lines.js 0 이름. 저장소가 공개라서 이 결과는 절대 올리지 않는다
import {readFileSync} from 'node:fs';
import {buildSession, joinMonths, PLACE} from '../js/lesson.js';
import {fresh} from '../js/store.js';
import {ANIMALS, GEAR} from '../js/art.js';
import {josa, call, PACKS, gearCount, homeOpen} from '../js/rules.js';
const last = +(process.argv[2] ?? 40), name = process.argv[3], out = new Map();
let pack = 2; // 지금 모으는 말이 처음 나오는 묶음. 1, 2묶음은 함께 둔다. 앱은 열린 묶음의 소리만 미리 받는다
const one = parts => { const t = parts.map(p => p.t).join(' '), old = out.get(t); out.set(t, {t, lang: parts[0].lang ?? 'ko-KR', slow: parts.some(p => p.slow) || !!old?.slow, parts: parts.map(p => p.t), pack: Math.min(old?.pack ?? 99, pack)}); };
// '가. 가.'처럼 글자만 되풀이하는 말은 하나씩 들려주는 것이 또렷해서 붙이지 않는다
// 마디 하나하나와, 영어가 끼지 않고 이어지는 한국어 마디를 붙인 것
function add(say) {
  const parts = [say].flat().filter(Boolean).map(p => typeof p === 'string' ? {t: p} : p); let run = [];
  for (const p of [...parts, null]) { if (p && !p.lang && !(p.slow && p.t.length < 3)) { run.push(p); continue; } if (run.length > 1) one(run); run = []; } // 글자 하나는 힘 있게 따로 만든 소리를 쓰려고 잇지 않는다
  parts.forEach(p => one([p]));
}
const data = joinMonths(Array.from({length: PACKS}, (_, i) => JSON.parse(readFileSync(new URL(`../data/month${i + 1}.json`, import.meta.url)))));
const GO = [['오늘은 어디로 갈까?'], ['오늘은 어디로 갈까?', '집에서 하는 모험도 있어!'], ['더 놀고 싶으면 골라 봐. 쉬어도 좋아!'], ['오늘 모험은 끝!', '더 놀고 싶으면 골라 봐. 쉬어도 좋아!'], ['여기 모험은 오늘 끝! 이제 집에서 하는 모험을 해 볼까?'], ...Object.values(PLACE).map(p => [`${p.name} 도깨비가 같이 놀고 싶대!`])];
// 장비와 집 모험이 처음 나오는 묶음. 장비는 세 과목을 모두 했을 때가 가장 이르다
const first = ok => { let n = 1; while (n < last && !ok(n)) n++; return Math.max(2, Math.ceil(n / 20)); }, gearAt = GEAR.map((_, i) => first(n => gearCount(n * 3, GEAR.length) > i)), homeAt = data.homes.map((_, i) => first(n => { const st = fresh(); st.quests.num.done = n; return homeOpen(st) > i; }));
const gears = GEAR.slice(0, name ? GEAR.length : last / 2 + 10).map(g => `${josa(g.name, '을', '를')} 받았어!`), homes = data.homes.slice(0, name ? data.homes.length : Math.max(4, last / 20 + 3));

// 아이를 부르는 말. 이름 목소리를 넣지 않은 기기에서는 부르는 말을 뺀 나머지를 읽으므로(js/voice.js 의 plan) 뺀 것도 만든다
function calls(me, add) {
  pack = 2;
  for (const go of GO) { add([`${me}!`, ...go]); add([`${me}, 생일 축하해!`, ...go]); }
  for (const t of [[`${me}, 친구 도깨비가 길에서 기다리고 있어!`, '반짝이는 친구를 눌러 봐.'], [`${me}, 또 왔구나!`, '한 번 더 놀자! 반짝이는 도깨비를 눌러 봐!'], [`${me}, 잘했어! 친구가 생겼어.`, '다음 도깨비를 만나러 가자!'], `${me}, 같이 해 볼까?`, `${me}, 누구랑 모험을 떠날까?`, `${me}, 이제 우리 친구야!`, `${me}, 안녕!`, `${me}, 다시 만나서 반가워! 하던 모험을 이어서 하자.`]) add(t);
  for (const t of ['이 집 창문이 모두 환해졌어!', '우리 집 창문에 불이 켜졌어!', '오늘도 정말 멋진 모험이었어!', ...gears]) { pack = gearAt[gears.indexOf(t)] ?? 2; add([`${me}, 해냈어!`, t]); }
  homes.forEach((h, i) => { pack = homeAt[i]; add([`${me}, 집에서 하는 모험이야!`, h.say]); }); pack = 2;
}
if (name) {
  const me = call(name); calls(me, add);
  for (const t of out.keys()) if (!t.includes(me)) out.delete(t); // 이름이 없는 말은 공개된 파일에 이미 있다
} else {
['다시 해 볼까?', '동그란 점에서 시작해 볼까?', '어느 상자에 넣을까?', '괜찮아. 큰 소리로 말해 볼까?', '잘 듣고 따라 말해 봐.', '딩동댕!', '우아, 맞았어!', '정말 잘했어!', '최고야!', '바로 그거야!', '한 번만 더!',
  '친구야, 나 좀 도와줘!', '내가 바로 대장 도깨비다!', '문제를 다 맞히면 친구가 되어 줄게!', '고마워! 역시 내 친구야!', '반짝이는 친구를 눌러 봐.', '한 번 더 놀자! 반짝이는 도깨비를 눌러 봐!', '친구가 된 도깨비들이 잔치를 연대!',
  '오늘은 대장 도깨비도 기다리고 있어!', '반짝이는 도깨비를 눌러 봐!', '다음 도깨비를 만나러 가자!', '오늘도 정말 멋진 모험이었어!', '오늘은 어디로 갈까?', '집에서 하는 모험도 있어!', '오늘 모험은 끝!', '더 놀고 싶으면 골라 봐. 쉬어도 좋아!',
  '무엇을 입어 볼까?', '여기 모험은 오늘 끝! 이제 집에서 하는 모험을 해 볼까?', '이 집 창문이 모두 환해졌어!', '우리 집 창문에 불이 켜졌어!', '우리 집 창문이 모두 환해!', '다음 집 모험은 숫자 동굴에서 더 놀면 열려!', '다 했으면 부모님이 꾹 눌러 주세요!'].forEach(t => add(t));
  GO.forEach(add); add(['내가 바로 대장 도깨비다!', '문제를 다 맞히면 친구가 되어 줄게!']);
  for (const here of [...Object.values(PLACE).map(p => `여기는 ${josa(p.name, '이야', '야')}.`), '여기는 구름성이야.', '친구가 된 도깨비들이 잔치를 연대!']) for (const t of ['오늘은 대장 도깨비도 기다리고 있어!', '반짝이는 도깨비를 눌러 봐!']) add([here, t]);
  ['한', '두', '세', '네', '다섯'].forEach(n => add(['무엇을 입어 볼까?', `${n} 번 더 모험하면 새 장비를 받아!`]));
ANIMALS.forEach(a => add(`${a.cry} 나는 ${josa(a.n, '이야', '야')}.`));
GEAR.slice(0, last / 2 + 10).forEach((g, i) => { pack = gearAt[i]; add(`${g.name}!`); add(gears[i]); });
calls('', say => add([say].flat().map(t => t.replace(/^[!,] ?/, '')).filter(t => t && t !== '안녕!')));
homes.forEach((h, i) => { pack = homeAt[i]; add(h.say); h.steps.forEach(x => add(x.say)); });
// 보기와 순서가 달라져도 빠지는 말이 없게, 같은 회차를 여러 번 만들어 본다
for (const s in PLACE) { const st = fresh();
  for (let n = 0; n < last; n++) { pack = Math.max(2, Math.floor(n / 20) + 1); st.quests[s].done = n; for (const k in st.weeks) st.weeks[k] = Math.floor(n / 5) + 1;
    for (let again = 0; again < 40; again++) for (const room of buildSession(data, st, s, false, again).rooms) {
      room.story?.pages.forEach(p => add(p[1]));
      for (const q of room.questions) [q.say, q.ask, q.tell, ...(q.cards ?? []).map(c => c.sound)].filter(Boolean).forEach(add);
    } } }
}
console.log(JSON.stringify([...out.values()]));
