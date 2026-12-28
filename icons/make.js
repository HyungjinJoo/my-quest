// 토끼 얼굴 아이콘 PNG 를 만든다: node icons/make.js
import {deflateSync, crc32} from 'node:zlib';
import {writeFileSync} from 'node:fs';
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// [x, y, 가로 반지름, 세로 반지름, 색, 기울기(도)] 100×100 칸
const E = [[50,112,70,36,'#7fdd80'],[36,28,9,23,'#fff3f6',-8],[36,29,4.5,16,'#ff9dbb',-8],[64,28,9,23,'#fff3f6',8],[64,29,4.5,16,'#ff9dbb',8],[50,62,32,27,'#fff8fa'],[26,70,6,4,'#ffb3c8'],[74,70,6,4,'#ffb3c8'],[37,61,6,8,'#33244d'],[63,61,6,8,'#33244d'],[37,64,4,4.5,'#7d8bff'],[63,64,4,4.5,'#7d8bff'],[35,57.500,2.6,3,'#ffffff'],[61,57.500,2.6,3,'#ffffff'],[50,69,3.4,2.4,'#ff5f8f']].map(([x, y, a, b, c, r = 0]) => [x, y, a, b, hex(c), r * Math.PI / 180]);
const color = (x, y) => { let c = [92 + y * .9, 188 + y * .4, 255]; for (const [cx, cy, a, b, k, r] of E) { const dx = x - cx, dy = y - cy, u = dx * Math.cos(r) + dy * Math.sin(r), v = dy * Math.cos(r) - dx * Math.sin(r); if ((u / a) ** 2 + (v / b) ** 2 <= 1) c = k; } return c; };
const chunk = (t, d) => { const h = Buffer.alloc(8), c = Buffer.alloc(4), body = Buffer.concat([Buffer.from(t), d]); h.writeUInt32BE(d.length); h.write(t, 4); c.writeUInt32BE(crc32(body)); return Buffer.concat([h, d, c]); };
for (const n of [180, 192, 512]) {
  const raw = Buffer.alloc(n * (n * 3 + 1)), S = 3;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const t = [0, 0, 0]; for (let i = 0; i < S * S; i++) color((x + (i % S + .5) / S) * 100 / n, (y + (Math.floor(i / S) + .5) / S) * 100 / n).forEach((v, k) => { t[k] += v; }); t.forEach((v, k) => { raw[y * (n * 3 + 1) + 1 + x * 3 + k] = Math.min(255, v / S / S); }); }
  const head = Buffer.alloc(13); head.writeUInt32BE(n); head.writeUInt32BE(n, 4); head.set([8, 2, 0, 0, 0], 8);
  writeFileSync(new URL(`icon-${n}.png`, import.meta.url), Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
