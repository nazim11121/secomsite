// Local server: node server.js  ->  http://localhost:3000
const http = require('http'), fs = require('fs'), path = require('path');
// tiny .env loader (git-ignored): KEY=VALUE per line; real environment variables win
try { for (const l of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) { const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(l); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2'); } } catch (e) { }
const { handle, PUB } = require('./lib');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.tflite': 'application/octet-stream' };
http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/api' || p.startsWith('/api/')) return handle(req, res);
  if (p === '/admin') { res.statusCode = 302; res.setHeader('Location', '/admin/'); return res.end(); }
  let f = path.join(PUB, p === '/' ? 'index.html' : p);
  if (f.startsWith(PUB) && fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(PUB) || !fs.existsSync(f)) { res.statusCode = 404; return res.end('Not found'); }
  res.setHeader('Content-Type', MIME[path.extname(f).toLowerCase()] || 'application/octet-stream'); fs.createReadStream(f).pipe(res);
}).listen(process.env.PORT || 3000, () => console.log('VESTIA on http://localhost:' + (process.env.PORT || 3000)));
