// PC 에서 확인할 때 쓰는 작은 서버: npm start → http://localhost:8770
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join, extname, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('.', import.meta.url)), type = {'.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.webmanifest':'application/manifest+json', '.png':'image/png', '.mp3':'audio/mpeg'};
createServer(async (q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = normalize(join(root, p));
  try { if (!f.startsWith(root)) throw 0; const b = await readFile(f); r.writeHead(200, {'content-type': type[extname(f)] ?? 'application/octet-stream'}).end(b); } catch { r.writeHead(404).end(); }
}).listen(8770, '127.0.0.1', () => console.log('http://localhost:8770'));
