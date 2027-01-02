// PC 에서 확인할 때 쓰는 작은 서버: npm start → http://localhost:8770
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join, extname, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('.', import.meta.url)), type = {'.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.webmanifest':'application/manifest+json', '.png':'image/png', '.webp':'image/webp', '.mp3':'audio/mpeg'};
createServer(async (q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = normalize(join(root, p));
  try { if (!f.startsWith(root)) throw 0; const b = await readFile(f); r.writeHead(200, {'content-type': type[extname(f)] ?? 'application/octet-stream'}).end(b); } catch { r.writeHead(404).end(); }
}).listen(8770, '127.0.0.1', () => console.log('http://localhost:8770'));

// 가짜 인터넷 저장소: 진짜와 같은 규칙으로 답하고, 서버를 끄면 비워진다
const rows = new Map();
createServer(async (q, r) => {
  const id = q.url.match(/^\/records\/([0-9a-f]{64})\.json$/)?.[1], send = (status, value) => r.writeHead(status, {'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, PUT, DELETE'}).end(JSON.stringify(value));
  if (q.method === 'OPTIONS') return send(200, null);
  if (!id) return send(401, {error: 'Permission denied'});
  if (q.method === 'DELETE') { rows.delete(id); return send(200, null); }
  if (q.method === 'PUT') {
    let text = ''; for await (const part of q) text += part; const row = JSON.parse(text);
    if (row.rev !== (rows.get(id)?.rev ?? 0) + 1) return send(401, {error: 'Permission denied'});
    rows.set(id, row);
  }
  send(200, rows.get(id) ?? null);
}).listen(8771, '127.0.0.1');
