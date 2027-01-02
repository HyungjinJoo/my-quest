// 캐릭터, 장비, 배경. 모두 코드로 그린 SVG 다.
import {isSolid, hero3d, gear3d, goblin3d, house3d, scene3d, ROAD} from './solid.js'; // 입체 그림을 켜면 아래 선 그림 대신 쓴다
const INK = '#33244d';
/* ---------- 그림 도구 ---------- */
const el = (x, y, rx, ry, f, m = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${m}/>`;
const pa = (d, f, m = '') => `<path d="${d}" fill="${f}" ${m}/>`;
const ln = (d, c, w) => pa(d, 'none', `stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`);
const both = s => s + `<g transform="matrix(-1 0 0 1 300 0)">${s}</g>`; // 왼쪽 그림을 오른쪽에도 뒤집어 그린다
let uid = 0;
// 말랑한 느낌을 내는 입체 색. t = [밝은 색, 기본색, 그늘색]
function soft(t) {
  const id = 'g' + uid++;
  return [`url(#${id})`, `<radialGradient id="${id}" cx=".38" cy=".24" r=".85"><stop offset="0" stop-color="${t[0]}"/><stop offset=".5" stop-color="${t[1]}"/><stop offset="1" stop-color="${t[2]}"/></radialGradient>`];
}
const eyes = (iris, y = 142) => both(el(97, y, 20, 25, INK) + el(97, y + 8, 14, 14, iris))
  + [97, 203].map(x => el(x - 6, y - 10, 8, 9, '#fff') + el(x + 7, y + 10, 4, 4, '#fff')).join('');
const mouth = (y, w = 14) => ln(`M${150 - w} ${y}q${w / 2} 9 ${w} 0q${w / 2} 9 ${w} 0`, INK, 4.5);
const nose = (y, c, z = 1) => pa(`M${150 - 10 * z} ${y}Q150 ${y - 6 * z} ${150 + 10 * z} ${y}Q${150 + 7 * z} ${y + 11 * z} 150 ${y + 12 * z}Q${150 - 7 * z} ${y + 11 * z} ${150 - 10 * z} ${y}Z`, c);
const PINK = '#ff9dbb', CREAM = '#fff6e6';

// k: 털 색, iris: 눈동자, back(f): 머리 뒤, tail(f): 꼬리, face: 얼굴 무늬, top: 눈 위에 얹는 것
export const ANIMALS = [
  {n:'쥐', cry:'찍찍!', c:'#9fb2e0', k:['#f4f7ff','#c0cdee','#8a9ccb'], iris:'#5b8cff',
   back: f => both(el(62,66,50,48,f) + el(64,69,32,30,PINK)), tail: () => ln('M202 292q56 6 50-38q-6-26-26-12', '#ff9dbb', 10),
   face: el(150,178,30,20,'#fff') + nose(161,'#ff6f98') + mouth(178,11) + pa('M144 182h12v8q-6 5-12 0Z','#fff') + both(ln('M78 178l-30-5M78 188l-28 6','#8a9ccb',4))},
  {n:'소', cry:'음매!', c:'#c78a63', k:['#ffffff','#fff8f0','#e6cdb9'], iris:'#8b5a3a',
   back: f => both(pa('M96 62C76 56 62 36 66 8C84 28 106 30 124 46Z','#ffdf9e') + pa('M62 92C36 66 12 72 4 90C12 114 42 118 60 110Z',f) + pa('M54 94C38 82 24 82 18 91C24 104 42 106 54 104Z',PINK)), tail: () => ln('M202 290q44 0 44-42','#fff1e4',10) + el(247,238,13,18,'#a5673f'),
   face: pa('M170 43C222 50 258 86 260 134C240 166 192 172 176 134C168 108 162 76 170 43Z','#b87a52') + el(150,182,50,29,'#ffc4cf') + both(el(130,176,5,7,'#d4748b')) + ln('M136 193q14 10 28 0',INK,4.5) + pa('M150 40q-22 12-14 34q8-12 14-10q8 0 16 8q4-24-16-32Z','#b87a52')},
  {n:'호랑이', cry:'어흥!', c:'#ffab33', k:['#ffe0a0','#ffb840','#f28422'], iris:'#d9731a',
   back: f => both(el(68,66,34,33,f) + el(70,69,19,18,CREAM)), tail: () => ln('M200 290q56-2 46-58','#ffb23a',24) + ln('M228 276l12 12M236 256l19 3',INK,7),
   face: both(el(128,177,27,21,CREAM)) + ln('M150 47v29M127 51l5 21M173 51l-5 21',INK,9) + both(ln('M44 120l22 6M43 146l20 0',INK,8)) + nose(158,INK) + mouth(174) + pa('M163 181l5 10l6-12Z','#fff')},
  {n:'토끼', cry:'깡충깡충!', c:'#ff9dbb', k:['#ffffff','#fff3f6','#f5c3d6'], iris:'#7d8bff',
   back: f => pa('M112 66C74 44 66-52 100-58C136-62 146 10 138 60Z',f) + pa('M112 48C92 26 88-32 102-36C120-38 126 14 124 46Z',PINK) + pa('M166 58C168 14 186-40 218-34C240-28 236 0 258 6C284 14 270 44 240 40C222 38 214 58 196 70Z',f) + pa('M184 50C188 18 200-14 216-14C226-12 224 12 238 20C218 20 204 34 196 54Z',PINK),
   tail: f => el(212,286,21,20,f), face: nose(160,'#ff5f8f') + mouth(176)},
  {n:'용', cry:'크아앙!', c:'#3fc994', k:['#c4f8da','#66dfa9','#27ad89'], iris:'#ffab1f',
   back: f => both(pa('M94 60C78 40 80 16 66 2C98 2 118 26 122 54Z','#ffd24a') + pa('M54 104Q34 92 14 84Q12 104 22 122Q8 128 0 144Q14 154 30 154Q24 168 26 182Q44 180 62 168Z','#ff8a66')),
   tail: () => both(pa('M108 232C70 190 40 196 22 218C40 220 40 236 38 250C56 240 64 252 66 266C80 252 92 256 106 262Z','#ff8a66')), belly:'#fff0b0',
   face: el(150,182,42,26,'#defff0') + both(el(136,172,4,5,INK)) + ln('M130 186q20 16 40 0',INK,5) + both(pa('M132 189l5 9l6-6Z','#fff')) + el(150,56,12,10,'#ffd24a') + both(el(125,64,7,6,'#ffd24a'))},
  {n:'뱀', cry:'스르륵!', c:'#98cf3c', k:['#f0ffc0','#bfe95c','#7fbd33'], iris:'#9b5cff',
   back: () => '', tail: f => ln('M196 296q66 14 66-26q-2-32-34-26','#a9dc4b',24), belly:'#fffbd0',
   face: pa('M150 178v18l-9 12M150 196l9 12','none','stroke="#ff5c7d" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"') + ln('M118 172Q150 194 182 172',INK,5) + both(el(141,163,3,4,'#5c8a22')) + pa('M150 48l17 19l-17 19l-17-19Z','#ff9d4a') + both(pa('M104 62l12 13l-12 13l-12-13Z','#ffd24a'))},
  {n:'말', cry:'히히힝!', c:'#c07a4c', k:['#f8cfa8','#d8925e','#a35f38'], iris:'#7b4a2c',
   back: f => both(pa('M78 74C62 44 64 12 78-6C104 8 120 30 122 54Z',f) + pa('M88 62C78 42 78 24 84 14C98 24 106 38 108 54Z',PINK)) + pa('M150 14C226 6 282 74 262 176C252 196 236 190 234 168L200 60Z','#5b3a3a'),
   tail: () => pa('M196 284C250 262 274 282 262 324C244 332 214 322 196 300Z','#5b3a3a'),
   face: el(150,184,48,29,'#ffe9d2') + both(el(132,178,5,7,'#a35f38')) + ln('M136 194q14 10 28 0',INK,4.5) + pa('M106 42C112 8 168-6 198 26C204 60 186 84 172 92C174 76 166 66 158 62C156 80 144 90 130 92C134 74 122 56 106 42Z','#5b3a3a')},
  {n:'양', cry:'메에에!', c:'#e7c9a9', k:['#fff6ea','#ffe4cb','#efbf9b'], iris:'#e08a4a', wool:true,
   back: () => [[60,84],[78,48],[114,26],[150,18],[186,26],[222,48],[240,84],[250,130],[50,130],[62,176],[238,176]].map(p => el(...p,36,34,'#fffdfb')).join(''), tail: () => el(212,284,22,20,'#fff'),
   face: nose(162,'#e58a7a') + mouth(178,12), top: both(ln('M58 98C18 92 12 148 44 154C68 154 66 122 46 126','#e2a95c',17)) + [[92,62],[122,46],[150,42],[178,46],[208,62]].map(p => el(...p,26,24,'#fff')).join('')},
  {n:'원숭이', cry:'우끼끼!', c:'#b9764a', k:['#e9b084','#bd7a4b','#8a4f2e'], iris:'#a05a2c',
   back: f => both(el(36,132,32,34,f) + el(38,133,18,20,'#ffd9b0')), tail: () => ln('M200 292q66 0 54-54q-12-26-32-8q-8 16 8 20','#b57346',13), belly:'#ffe2c0',
   face: both(el(110,128,46,44,'#ffe2c0')) + el(150,174,68,36,'#ffe2c0') + both(el(143,161,3,4,'#a05a2c')) + ln('M122 176Q150 200 178 176',INK,5) + pa('M150 14q-20 8-16 34h34q-2-12 12-18q-20-4-30-16Z','#bd7a4b')},
  {n:'닭', cry:'꼬끼오!', c:'#ff6b5e', k:['#ffffff','#fff9dc','#f6d98a'], iris:'#ff8a2a',
   back: () => [[122,34],[150,20],[178,34]].map(p => el(...p,21,28,'#ff5f57')).join(''), tail: () => ln('M196 286q44-10 40-56','#ff5f57',20) + ln('M198 292q62-4 66-42','#ffb22e',20) + ln('M198 300q60 8 76-14','#4fb4ff',18),
   face: both(el(141,190,11,16,'#ff5f57')) + pa('M118 164Q150 140 182 164Q170 186 150 190Q130 186 118 164Z','#ffa62e') + ln('M122 165Q150 174 178 165','#d97713',4)},
  {n:'개', cry:'멍멍!', c:'#efb25e', k:['#fff0d2','#ffcf8a','#e5a04c'], iris:'#7a4a26',
   back: () => '', tail: () => ln('M200 290q52-4 42-48q-8-18-24-8','#ffcf8a',22),
   face: pa('M150 41C172 60 170 110 178 140C190 160 190 206 150 208S110 160 122 140C130 110 128 60 150 41Z','#fffaf0') + pa('M138 182h24v13q-12 17-24 0Z','#ff7d95') + nose(158,INK,1.3) + mouth(177), top: both(pa('M88 50C48 42 18 82 24 142C32 172 62 170 70 138C74 108 90 90 104 66Z','#a8683a'))},
  {n:'돼지', cry:'꿀꿀!', c:'#ff8fb0', k:['#ffe3ec','#ffb6cb','#f083a5'], iris:'#e0447a',
   back: f => both(pa('M66 88C50 54 54 24 70 14C96 18 120 34 126 54Z',f) + pa('M76 74C66 54 68 38 76 32C92 36 104 46 108 58Z','#f083a5')), tail: () => ln('M200 288q34 0 32-20t-20-8t8 18t34-8','#f083a5',9),
   face: el(150,170,31,22,'#ff8fb0') + both(el(139,170,5,9,'#c94874')) + ln('M138 199q12 8 24 0',INK,4.5)}
];
export const CAT = {k:['#e8e6ff','#aaa6e0','#7470b8'], iris:'#4fc98f',
  back: f => both(pa('M56 100C46 60 50 24 64 8C92 20 122 40 128 60Z',f) + pa('M70 76C64 54 66 38 72 30C88 38 102 48 106 60Z',PINK)), tail: () => ln('M200 290q58 0 48-62','#9d99d6',20),
  face: both(el(130,176,26,19,'#fff') + ln('M74 176l-32-6M74 187l-30 6','#fff',4)) + nose(158,'#ff6f98') + mouth(174),
  top: pa('M62 70C58 8 104-22 150-22S242 8 238 70Z','#3f6fe8') + pa('M58 72Q150 40 242 72L246 92Q150 60 54 92Z','#ffd24a') + pa('M150-4l9 17 19 3-14 14 4 19-18-9-18 9 4-19-14-14 19-3Z','#fff')};

const STAR = (x, y, z, m = '') => `<path d="M0-20L6-7L20-5L10 5L13 19L0 12L-13 19L-10 5L-20-5L-6-7Z" fill="#ffd24a" stroke="#ffd24a" stroke-width="7" stroke-linejoin="round" transform="translate(${x} ${y}) scale(${z})" ${m}/>`;

/* ---------- 장비: 회차 순서대로 하나씩 받는다 ---------- */
const cape = (a, b) => pa('M106 208C52 240 34 286 42 318Q74 302 98 318Q126 302 150 318Q174 302 202 318Q226 302 258 318C266 286 248 240 194 208Z', a) + ln('M92 236Q66 268 66 300M208 236Q234 268 234 300', b, 6);
const dots = (list, r, c) => list.map(([x, y]) => el(x, y, r, r, c)).join('');
const held = s => `<g transform="translate(214 256)">${s}</g>`;
const heart = (x, y, z, c) => pa('M0 14C-26-4-16-22-4-18Q0-16 0-11Q0-16 4-18C16-22 26-4 0 14Z', c, `transform="translate(${x} ${y}) scale(${z})"`);
const petals = (x, y, c) => [0,72,144,216,288].map(a => `<ellipse cx="${x}" cy="${y - 13}" rx="8" ry="12" fill="${c}" transform="rotate(${a} ${x} ${y})"/>`).join('') + el(x, y, 7, 7, '#fff');
export const GEAR = [
  {id:'cape1', slot:'cape', name:'빨간 망토', art: cape('#ff4f6d','#e2304f')},
  {id:'hat1', slot:'hat', name:'고깔모자', art: pa('M104 54L150-52L196 54Q150 38 104 54Z','#8b7bff') + dots([[136,24],[164,34],[150,2]],7,'#ffd24a') + el(150,-54,15,15,'#ff7fa6')},
  {id:'badge1', slot:'badge', name:'별 배지', art: STAR(150,230,.8)},
  {id:'hand1', slot:'hand', name:'요술봉', art: held(ln('M0 20L16-40','#ff9dbb',9) + STAR(20,-56,1.3))},
  {id:'hat2', slot:'hat', name:'탐험 모자', art: el(150,56,96,17,'#c98d4e') + pa('M92 54C92-2 118-18 150-12S208-2 208 54Q150 68 92 54Z','#e0a866') + pa('M92 42Q150 56 208 42V55Q150 68 92 55Z','#ff6b5e')},
  {id:'cape2', slot:'cape', name:'파란 망토', art: cape('#4f8dff','#2f6be0')},
  {id:'hand2', slot:'hand', name:'풍선', art: held(ln('M0 14Q-8-30 14-66','#8aa0c8',4) + el(16,-104,34,40,'#ff5f7e') + el(4,-118,8,11,'#fff','opacity=".6"'))},
  {id:'badge2', slot:'badge', name:'하트 배지', art: heart(150,230,1.2,'#ff4f7e')},
  {id:'hat3', slot:'hat', name:'꽃 화관', art: ln('M70 80Q150 26 230 80','#58c06a',10) + petals(82,74,'#ff8fb4') + petals(116,55,'#ffd24a') + petals(150,48,'#ff8fb4') + petals(184,55,'#8ec5ff') + petals(218,74,'#ff8fb4')},
  {id:'hand3', slot:'hand', name:'방패', art: held(pa('M-34-36Q0-26 34-50Q42 20 0 42Q-40 26-34-36Z','#ffd24a') + pa('M-24-26Q0-18 24-36Q30 16 0 30Q-28 18-24-26Z','#4fa8ff') + heart(0,2,.9,'#fff'))},
  {id:'cape3', slot:'cape', name:'노란 망토', art: cape('#ffc93c','#eba51c')},
  {id:'hat4', slot:'hat', name:'용사 투구', art: pa('M56 92C54 22 100-10 150-10S246 22 244 92Q150 50 56 92Z','#b9c7e6') + pa('M56 92Q150 50 244 92L246 76Q150 32 54 76Z','#ffd24a') + pa('M150-10Q140-58 176-60Q168-38 164-8Z','#ff5f57') + el(150,54,10,10,'#4fc9ff')},
  {id:'badge3', slot:'badge', name:'달 배지', art: el(150,230,17,17,'#3f4fa8') + pa('M154 217A14 14 0 1 0 162 238A12 12 0 0 1 154 217Z','#ffe48a')},
  {id:'hand4', slot:'hand', name:'등불', art: held(ln('M0-30q0-18 14-18t14 18','#8a5a3c',5) + el(14,2,40,44,'#ffe066','opacity=".35"') + pa('M-8-30H36L32 32H-4Z','#ffb347') + el(14,2,11,16,'#fff6c2'))},
  {id:'cape4', slot:'cape', name:'초록 망토', art: cape('#3fcf8a','#22a869')},
  {id:'hat5', slot:'hat', name:'마법사 모자', art: el(150,54,98,17,'#4b49b8') + pa('M96 52Q120-10 168-60Q174-34 200-32Q180-14 204 52Q150 68 96 52Z','#6361dd') + STAR(150,18,.9)},
  {id:'hand5', slot:'hand', name:'막대사탕', art: held(ln('M0 24L14-34','#fff',8) + el(20,-60,32,32,'#ff7fa6') + ln('M20-60q10-10 14 2t-16 16t-22-18t26-24','#fff',6))},
  {id:'badge4', slot:'badge', name:'해 배지', art: [0,45,90,135].map(r => `<rect x="131" y="226" width="38" height="8" rx="4" fill="#ff9d3c" transform="rotate(${r} 150 230)"/>`).join('') + el(150,230,13,13,'#ffd24a')},
  {id:'cape5', slot:'cape', name:'보라 망토', art: cape('#a06bff','#7f49e0')},
  {id:'hat6', slot:'hat', name:'왕관', art: pa('M98 58L90-4L122 22L150-20L178 22L210-4L202 58Q150 42 98 58Z','#ffd24a','stroke="#ffd24a" stroke-width="8" stroke-linejoin="round"') + dots([[150,26],[116,34],[184,34]],8,'#ff5f7e')}
];
/* 21번째부터는 모양과 색을 짝지어 만든다. 망토, 모자, 손에 드는 것, 배지가 번갈아 나온다. 차례를 바꾸면 받아 둔 장비가 달라지므로 뒤에만 더한다 */
const DYE = [['분홍','#ff8fb4','#e0628f'],['하늘','#6cc8ff','#3a9fe0'],['주황','#ff9d4a','#e07a22'],['연두','#a9dc4b','#7fb52a'],['남색','#4b5fc4','#33439a']];
const spread = (x, f) => [[92,262],[124,286],[150,300],[176,286],[208,262],[70,294],[230,294]].map(([a, b]) => f(a, b)).join('') + (x || '');
const fur = c => pa('M104 214Q150 246 196 214L202 230Q150 262 98 230Z', c);
const star = (x, y, z, c) => STAR(x, y, z).replaceAll('#ffd24a', c), pin = s => el(150,230,19,19,'#fff') + s;
const MORE = {
  cape: [['별무늬 망토', (a, b) => cape(a, b) + spread('', (x, y) => STAR(x, y, .36))], ['물방울 망토', (a, b) => cape(a, b) + spread('', (x, y) => el(x, y, 6, 6, '#fff'))], ['하트 망토', (a, b) => cape(a, b) + spread('', (x, y) => heart(x, y, .42, '#fff'))], ['임금님 망토', (a, b) => cape(a, b) + ln('M44 314Q74 300 98 314Q126 300 150 314Q174 300 202 314Q226 300 256 314', '#fff', 11) + fur('#fff')]],
  hat: [['털모자', (a, b) => pa('M62 82C62 14 104-10 150-10S238 14 238 82Q150 44 62 82Z', a) + pa('M56 88Q150 44 244 88L242 66Q150 24 58 66Z', b) + el(150,-20,20,20,'#fff')], ['리본', (a, b) => pa('M150 24C120-10 84-6 88 26S122 58 150 34C178 58 208 54 212 26S180-10 150 24Z', a) + el(150,28,13,15,b)], ['꼬마 모자', (a, b) => el(150,46,84,14,b) + pa('M108 44V-18Q150-30 192-18V44Q150 56 108 44Z', a) + pa('M108 28Q150 40 192 28V44Q150 56 108 44Z','#fff')], ['나뭇잎 모자', (a, b) => pa('M150 46C96 40 78 4 92-30C132-26 156-2 150 46Z', a) + pa('M150 46C204 40 222 4 208-30C168-26 144-2 150 46Z', b) + el(150,46,12,10,'#ffd24a')]],
  hand: [['깃발', (a, b) => held(ln('M0 26V-84','#c98d4e',8) + pa('M4-84Q34-98 64-82V-38Q34-54 4-40Z', a) + star(34,-64,.5,'#fff'))], ['꽃다발', (a, b) => held(ln('M0 24L4-30M0 24L-14-24M0 24L24-24','#58c06a',6) + petals(4,-42,a) + petals(-20,-28,b) + petals(28,-28,'#ffd24a'))], ['바람개비', (a, b) => held(ln('M0 26L10-52','#c98d4e',7) + [0,90,180,270].map(r => pa('M0 0L0-38Q24-32 22-8Z', r % 180 ? a : b, `transform="translate(10 -56) rotate(${r})"`)).join('') + el(10,-56,6,6,'#fff'))], ['보석 지팡이', (a, b) => held(ln('M0 30L12-46','#8b7bff',9) + pa('M14-96L40-70L14-40L-12-70Z', a) + pa('M14-96L24-70L14-40L4-70Z', '#fff', 'opacity=".45"'))]],
  badge: [['꽃 배지', (a, b) => petals(150,230,a)], ['보석 배지', (a, b) => pin(pa('M150 217L163 229L150 245L137 229Z', a) + pa('M150 217L155 229L150 245L145 229Z','#fff','opacity=".5"'))], ['발자국 배지', (a, b) => pin(el(150,235,8,7,a) + dots([[140,226],[150,221],[160,226]],4,a))], ['메달', (a, b) => pa('M138 206H162L156 226H144Z', a) + el(150,236,14,14,'#ffd24a') + star(150,236,.42,'#fff')]]
};
for (let i = 0; i < 20; i++) for (const slot of ['cape', 'hat', 'hand', 'badge']) {
  const [name, make] = MORE[slot][i % 4], [dye, a, b] = DYE[(i % 4 + Math.floor(i / 4)) % 5];
  GEAR.push({id: `${slot}-${i + 1}`, slot, name: `${dye}색 ${name}`.replace('남색색', '남색'), art: make(a, b)});
}
export const gear = id => GEAR.find(g => g.id === id);
// 장비 목록에 보여줄 작은 그림
export const gearIcon = g => isSolid() ? gear3d(g.id) : `<svg viewBox="${{hat:'40 -72 220 170', cape:'30 196 240 136', badge:'118 198 64 64', hand:'160 100 120 210'}[g.slot]}" aria-hidden="true">${g.art}</svg>`;

// 아이 얼굴 사진. 동물 모자를 쓴 것처럼 귀와 털은 남기고 머리 가운데에 동그랗게 넣는다
let photo = '';
export const setFace = src => { photo = src || ''; };
function faceIn(a, src) {
  const id = 'p' + uid++, [rim, def] = soft(['#ffffff','#fff6e6','#f0cfa8']);
  return `<defs>${def}<clipPath id="${id}"><circle cx="150" cy="134" r="72"/></clipPath></defs>${el(150,138,85,85,INK,'opacity=".16"')}${el(150,134,83,83,rim)}<image class="face" href="${src}" x="78" y="62" width="144" height="144" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/><circle cx="150" cy="134" r="72" fill="none" stroke="${a.c}" stroke-width="5"/>`;
}
// 아이가 고른 영웅. 사진이 있으면 아이 얼굴로 그린다
export const drawHero = (a, wear, src = photo) => draw(a, wear, src);

// 몸은 모두 같아서 장비를 어느 동물에게나 입힐 수 있다. wear = {hat, cape, hand, badge}
export function draw(a, wear = {}, src = '') {
  if (isSolid()) return hero3d(a === CAT ? 12 : ANIMALS.indexOf(a), wear, src);
  const [f, def] = soft(a.k), [w, wdef] = a.wool ? soft(['#fff','#fffaf6','#ecd9d2']) : [f, ''];
  const put = slot => wear[slot] ? gear(wear[slot])?.art ?? '' : '';
  return `<svg viewBox="-10 -72 320 406" aria-hidden="true"><defs>${def}${wdef}</defs>${el(150,321,86,12,'#1f5e55','opacity=".28"')}
  ${put('cape')}${a.tail(f)}${a.back(f)}
  ${both(el(122,312,25,15,f))}${pa('M150 196C190 196 208 236 206 272C204 304 182 314 150 314S96 304 94 272C92 236 110 196 150 196Z',w)}${el(150,270,34,35,a.belly || '#fff','opacity=".85"')}
  ${both(pa('M150 204C116 204 96 212 98 224S120 244 150 244Z','#4fa8ff'))}${pa('M168 234q30 10 24 44q-14 7-26 0q4-22-14-38Z','#358be6')}${put('badge') || el(150,227,11,11,'#ffd24a')}
  ${put('hand')}${both(el(92,254,17,27,f,'transform="rotate(30 92 254)"'))}
  ${pa('M150 40C214 40 258 80 260 136C262 192 212 216 150 216S38 192 40 136C42 80 86 40 150 40Z',f)}${el(104,76,36,14,'#fff','opacity=".55" transform="rotate(-26 104 76)"')}
  ${src ? faceIn(a, src) : a.face + both(el(66,178,19,12,'#ff86a8','opacity=".6"')) + eyes(a.iris)}${a.top || ''}${put('hat')}</svg>`;
}

/* ---------- 도깨비: 맞힐 때마다 mood 가 0 → 1 로 풀리고, 1 이면 친구 ---------- */
export const GOBLINS = {han:['#ffd9b0','#ffa04d','#e8702a'], num:['#e0ccff','#ab87f7','#7450cf'], think:['#bdf3ff','#4ec9e6','#1f93bd'], eng:['#ffd0e0','#ff86ae','#dd4f82'], story:['#d8f7b0','#9bd84e','#5fa62c'], say:['#fff0a8','#ffd23f','#e0a015'], boss:['#ffc2c2','#f7605f','#b92f45']};
export function goblin(key, mood = 0) {
  if (isSolid()) return goblin3d(key, mood);
  const [f, def] = soft(GOBLINS[key]), happy = mood >= 1, soften = Math.round(mood * 14);
  return `<svg class="who" viewBox="-20 -66 340 396" aria-hidden="true"><defs>${def}</defs>${el(150,314,110,14,'#1f5e55','opacity=".28"')}
  ${both(pa('M96 58C70 34 72 0 90-26C110-14 128 16 130 48Z','#ffd24a') + el(106,306,30,17,f) + pa('M44 132L-4 104Q0 160 44 170Z',f))}
  ${pa('M150 34C226 34 270 92 270 178C270 262 222 310 150 310S30 262 30 178C30 92 74 34 150 34Z',f)}${pa('M34 214Q92 236 150 236T266 214C258 276 214 310 150 310S42 276 34 214Z','#ffc94d')}${ln('M76 246l14 20M128 254l8 24M186 252l-6 26M232 240l-12 24',INK,9)}
  ${el(98,82,40,17,'#fff','opacity=".45" transform="rotate(-28 98 82)"')}${both(el(62,170,18,11,'#ff86a8','opacity=".8"'))}
  ${happy ? both(ln('M76 134q21-30 42 0',INK,10)) : eyes('#ffb52e',128) + both(ln(`M76 ${92 + soften / 2}Q96 84 116 ${98 - soften}`,INK,8))}
  ${pa(happy ? 'M108 156H192Q190 216 150 216T108 156Z' : 'M106 166Q150 182 194 166Q190 214 150 214T106 166Z','#7a1f4a')}${el(150,205,22,9,'#ff6b86')}${both(pa(happy ? 'M122 156l8 16l10-16Z' : 'M122 170l8 18l10-14Z','#fff'))}
  ${key === 'boss' ? pa('M112 44L106-2L130 16L150-14L170 16L194-2L188 44Q150 32 112 44Z','#ffe27a','stroke="#e8a31c" stroke-width="5" stroke-linejoin="round"') : ''}${happy ? STAR(150, key === 'boss' ? -36 : -24, 1.4) : ''}</svg>`;
}

/* ---------- 놀이에 쓰는 도형 ---------- */
const HUE = {red:'#ff5a5f', blue:'#3f8cff', yellow:'#ffc928', green:'#3cc47c', gray:'#b9bfd0'};
export const shape = ({s, c}) => `<svg class="shape" viewBox="0 0 100 100" aria-hidden="true">${{circle: el(50,50,42,42,HUE[c]), square: `<rect x="11" y="11" width="78" height="78" rx="14" fill="${HUE[c]}"/>`,
  triangle: pa('M50 16L86 80H14Z',HUE[c],`stroke="${HUE[c]}" stroke-width="14" stroke-linejoin="round"`), star: STAR(50,52,2).replaceAll('#ffd24a',HUE[c])}[s]}</svg>`;

/* ---------- 셈과 생각 놀이의 그림. 문제의 show 나 보기에 들어 있는 것을 그린다 ---------- */
const svg = (w, h, s, cls = '') => `<svg class="look ${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${s}</svg>`;
const txt = (x, y, size, t, c = INK) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" dominant-baseline="central" fill="${c}" font-weight="800" font-family="'Apple SD Gothic Neo','Malgun Gothic',sans-serif">${t}</text>`;
// 열 개 묶음은 막대로, 낱개는 네모로
function blocks(n, name) {
  const t = Math.floor(n / 10), o = n % 10, cell = (x, y, c) => `<rect x="${x + 1}" y="${y + 1}" width="16" height="16" rx="4" fill="${c}"/>`, per = 10;
  const rows = Math.max(1, Math.ceil(t / per)), left = t ? Math.min(t, per) * 26 : 0, w = Math.max(left + (o ? 46 : 0), 46), h = rows * 188 - 8;
  let s = ''; for (let i = 0; i < t; i++) for (let k = 0; k < 10; k++) s += cell(i % per * 26, Math.floor(i / per) * 188 + k * 18, i % 2 ? '#3f8cff' : '#5fa8ff');
  for (let k = 0; k < o; k++) s += cell(left + 6 + (k % 2) * 20, h - 18 - Math.floor(k / 2) * 20, '#ff9d3c');
  return svg(w, h, s, 'tall') + (name ? `<span class="word">${n}</span>` : '');
}
function clock(h, half) {
  const at = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return [100 + r * Math.cos(a), 100 + r * Math.sin(a)].map(v => v.toFixed(1)); };
  const hand = (deg, r, c, w) => ln(`M100 100L${at(deg, r).join(' ')}`, c, w);
  return svg(200, 200, `<circle cx="100" cy="100" r="92" fill="#fff" stroke="#3f6fe8" stroke-width="12"/>${Array.from({length: 12}, (_, i) => { const [x, y] = at((i + 1) * 30, 70); return txt(x, y, 24, i + 1); }).join('')}${hand((h % 12) * 30 + (half ? 15 : 0), 38, '#ff5388', 11)}${hand(half ? 180 : 0, 56, '#3f6fe8', 7)}${el(100,100,8,8,INK)}`, 'square');
}
// 전체를 두 쪽으로 가른 그림. 한쪽은 아직 모른다
function split(n, part) {
  const dots = (x, y, k, c) => Array.from({length: k}, (_, i) => el(x + (i % 5 - (Math.min(k, 5) - 1) / 2) * 17, y + Math.floor(i / 5) * 17, 7, 7, c)).join('');
  return svg(300, 210, ln('M150 60L76 140M150 60L224 140', '#a9c5e6', 8) + `<rect x="96" y="2" width="108" height="86" rx="26" fill="#ffe89a"/><rect x="18" y="122" width="108" height="86" rx="26" fill="#d9ecff"/><rect x="174" y="122" width="108" height="86" rx="26" fill="#fff" stroke="#a9c5e6" stroke-width="5" stroke-dasharray="11 9"/>${txt(150, 28, 36, n)}${txt(72, 148, 36, part)}${txt(228, 166, 50, '?', '#7b93bd')}${dots(150, 58, n, '#ff9d3c')}${dots(72, 178, part, '#3f8cff')}`, 'wide');
}
const SOLIDS = {
  box: pa('M100 20L176 58V140L100 180L24 140V58Z','#ffb347') + pa('M100 98L176 58V140L100 180Z','#e88d2a') + pa('M100 20L176 58L100 98L24 58Z','#ffd08a'),
  ball: el(100,100,80,80,'#3f8cff') + el(74,70,26,18,'#fff','opacity=".55" transform="rotate(-35 74 70)"'),
  can: pa('M34 48V152A66 24 0 0 0 166 152V48Z','#3cc47c') + el(100,48,66,24,'#9be8bf')
};
const emo = v => v[0] === '-' && v.length > 1 ? `<span class="emo off">${v.slice(1)}</span>` : `<span class="emo">${v}</span>`;
export function look(v) {
  if (v.s) return shape(v);
  if (v.blocks !== undefined) return blocks(v.blocks, v.name);
  if (v.clock) return clock(v.clock, v.half);
  if (v.whole) return split(v.whole, v.part);
  if (v.solid) return svg(200, 200, SOLIDS[v.solid], 'square');
  if (v.bar) return svg(150, 40, `<rect x="4" y="8" width="${v.bar * 23}" height="24" rx="12" fill="${HUE[v.c]}"/>`, 'stick');
  if (v.hole) return `<span class="seq">${v.hole.map(x => x === '?' ? '<span class="blank">?</span>' : /\d/.test(x) ? `<span class="word">${x}</span>` : emo(x)).join('')}</span>`;
  if (v.mixes) return `${v.target ? `<span class="target">${emo(v.target)}</span>` : ''}<span class="mixes">${v.mixes.map(m => `<span class="mix">${m.map(emo).join('')}</span>`).join('')}</span>`;
  return `<span class="read">${v.read.replaceAll('\n', '<br>')}</span>`;
}

/* ---------- 배경 ---------- */
const grad = (id, [a, b]) => `<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const cloud = (x, y, z, o = .95) => `<g transform="translate(${x} ${y}) scale(${z})" fill="#fff" opacity="${o}"><circle r="42"/><circle cx="50" cy="-22" r="54"/><circle cx="108" r="42"/><rect x="0" width="108" height="42"/></g>`;
const house = (x, y, z, c) => `<g transform="translate(${x} ${y}) scale(${z})">${pa('M-42 0Q-50-70-34-96H34Q50-70 42 0Z','#fff4e2')}${pa('M-15 0V-32a15 15 0 0 1 30 0V0Z','#a56a4a')}${pa('M-98-82C-92-160-46-190 0-190S92-160 98-82Q0-58-98-82Z',c)}${el(-42,-122,15,12,'#fff')}${el(22,-150,17,13,'#fff')}${el(56,-106,11,9,'#fff')}</g>`;
// 집 모험을 하나 마칠 때마다 창문이 하나씩 켜진다. done = 마친 집 모험 수
const ROOF = ['#ff7043','#4f8dff','#3cc47c','#a06bff'];
// 네 개를 켤 때마다 지붕 색이 다른 다음 집으로 넘어간다
export const homeHouse = done => { if (isSolid()) return house3d(done); const lit = done ? (done - 1) % 4 + 1 : 0, roof = ROOF[Math.floor(Math.max(0, done - 1) / 4) % 4]; return `<svg viewBox="0 0 200 200" aria-hidden="true">${el(100,188,70,9,'#1f5e55','opacity=".28"')}${pa('M44 186Q36 120 46 84H154Q164 120 156 186Z','#fff4e2')}${pa('M8 92C14 28 54 6 100 6S186 28 192 92Q100 112 8 92Z',roof)}${el(62,56,16,12,'#fff')}${el(120,36,17,12,'#fff')}${el(152,70,11,8,'#fff')}
  ${[[60,112],[110,112],[60,148],[110,148]].map(([x, y], i) => (i < lit ? `<rect x="${x - 5}" y="${y - 5}" width="40" height="38" rx="12" fill="#ffe066" opacity=".45"/>` : '') + `<rect x="${x}" y="${y}" width="30" height="28" rx="8" fill="${i < lit ? '#ffd24a' : '#b9c7e6'}"/>`).join('')}</svg>`; };
const at = (x, y, z, s) => `<g transform="translate(${x} ${y}) scale(${z})">${s}</g>`;
const shade = el(0,0,40,8,'#1f3a5e','opacity=".18"');
const tree = c => shade + pa('M-9 0L-7-70H7L9 0Z','#b27a55') + `<circle cy="-104" r="52" fill="${c}"/>` + el(-18,-126,16,9,'#fff','opacity=".5" transform="rotate(-30 -18 -126)"');
const palm = () => shade + ln('M0 0Q-14-60 8-116','#c08a55',15) + [[-60,-30],[-50,-74],[8,-86],[62,-70],[66,-26]].map(([x, y]) => pa(`M8-118Q${8 + x / 2} ${-118 + y} ${8 + x} ${-104 + y / 3}Q${8 + x / 2} ${-112 + y / 3} 8-108Z`,'#3cc47c')).join('') + el(2,-106,9,9,'#a5673f') + el(16,-104,9,9,'#a5673f');
const gem = c => shade + pa('M-34 0L-44-52L-24-92L-6-48L4-122L30-134L44-70L36 0Z',c) + pa('M4-122L30-134L22-60L10 0H-4Z','#fff','opacity=".35"');
const puff = c => cloud(-54,-20,.8,1) + at(10,-46,.9,STAR(0,0,1.2).replaceAll('#ffd24a',c));
// 주차마다 던전이 바뀐다: 숲, 바닷가, 동굴, 구름성
const PLACES = [
  {sky:['#5cbcff','#d9f5ff'], hill:['#ffc8dc','#ff9dbf'], far:['#b4f084','#6fd676'], near:['#8ae58c','#43b974'], path:'#fff0c2', deco:[tree('#ff9dc0'), tree('#58cf8a'), tree('#ffc65c')]},
  {sky:['#45b4ff','#d6f7ff'], hill:['#5fd6e8','#2fa9d6'], far:['#fff0bd','#ffdc8c'], near:['#ffe19a','#f7c264'], path:'#fffaf0', deco:[palm(), palm(), at(0,0,1,shade + pa('M-34 0Q-44-44 0-58Q44-44 34 0Z','#ff9dbb') + ln('M-18-6L-10-46M0-4V-52M18-6L10-46','#fff',5))]},
  {sky:['#4a3a96','#9a7be0'], hill:['#7a62cf','#5a45a8'], far:['#8f7ae6','#6a55c4'], near:['#7a66d6','#4f3ea3'], path:'#d9ccff', deco:[gem('#ff7fc0'), gem('#5fe0e8'), gem('#ffd24a')]},
  {sky:['#8fb4ff','#ffe3f1'], hill:['#ffd3ea','#f7b0d8'], far:['#ffffff','#e6eeff'], near:['#f7faff','#cfdcff'], path:'#ffe59a', deco:[puff('#ffd24a'), puff('#ff9dbb'), puff('#8ec5ff')], castle:true}
];
const castle = () => pa('M470 330V170H510V210H560V120H640V210H690V170H730V330Z','#c9b8ff') + [[490,170,30],[600,120,52],[710,170,30]].map(([x, y, r]) => pa(`M${x - r} ${y}L${x} ${y - r * 2}L${x + r} ${y}Z`,'#ff8fb4')).join('') + pa('M576 330V280a24 24 0 0 1 48 0V330Z','#7d63d6') + el(600,170,14,18,'#fff3b0');
// kind: sky(무지개), town(마을), map(던전 지도), room(놀이 방)
export function scene(kind, week = 1) {
  if (isSolid()) return scene3d(kind, week);
  const inside = kind === 'map' || kind === 'room', P = PLACES[inside ? week - 1 : 0], top = inside ? 300 : 580;
  const arcs = ['#ff8fae','#ffc25c','#fff08a','#8fe6a8','#8ac6ff'].map((c, i) => `<circle cx="600" cy="720" r="${560 - i * 30}" fill="none" stroke="${c}" stroke-width="31" opacity=".75"/>`).join('');
  const spots = [[70,390,.7],[330,350,.6],[770,360,.65],[1130,370,.7],[70,770,1],[640,775,.9],[1120,785,1.1]];
  return `<defs>${grad('t1',P.sky)}${grad('t2',P.far)}${grad('t3',P.near)}${grad('t4',P.hill)}</defs><rect y="-1200" width="1200" height="1220" fill="${P.sky[0]}"/><rect width="1200" height="820" fill="url(#t1)"/>${kind === 'sky' ? arcs : ''}
    ${inside && week === 3 ? '' : cloud(60,230,.9) + cloud(1000,210,1)}${pa(`M-60 ${top + 70}Q160 ${top - 230} 420 ${top + 70}Z`,'url(#t4)')}${pa(`M760 ${top + 70}Q1010 ${top - 260} 1290 ${top + 70}Z`,'url(#t4)')}${inside && P.castle ? castle() : ''}
    ${pa(`M0 ${top + 10}Q330 ${top - 60} 680 ${top}T1200 ${top - 20}V830H0Z`,'url(#t2)')}${kind === 'town' ? house(470,622,.85,'#ff7043') + house(660,612,.7,'#4fb4ff') + house(1010,622,1,'#ffb300') : ''}
    ${pa('M0 700Q400 620 780 690T1200 670V830H0Z','url(#t3)')}${inside ? spots.map(([x, y, z], i) => at(x, y, z, P.deco[i % 3])).join('') : petals(70,775,'#ff7fa6') + petals(450,785,'#ffd24a') + petals(1040,770,'#ff7fa6')}`;
}
export const pathColor = week => isSolid() ? ROAD[week - 1][0] : PLACES[week - 1].path;
export const pathSide = week => ROAD[week - 1][1];
