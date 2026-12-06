// VESTIA API (Node, zero dependencies). Products/reviews: SQLite (node:sqlite). Orders: JSON Lines in data/orders.txt.
const fs = require('fs'), os = require('os'), path = require('path');
const { DatabaseSync } = require('node:sqlite');

const ROOT = __dirname, PUB = path.join(ROOT, 'public');
// Vercel's project dir is read-only: use /tmp there (NOT persistent). Locally: ./data (persistent).
const DATA = process.env.VERCEL ? path.join(os.tmpdir(), 'vestia-data') : path.join(ROOT, 'data');
fs.mkdirSync(DATA, { recursive: true });
const ORDERS = path.join(DATA, 'orders.txt');
const readJson = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));

let _db;
function db() {
  if (_db) return _db;
  const file = path.join(DATA, 'vestia.db'), fresh = !fs.existsSync(file);
  _db = new DatabaseSync(file);
  _db.exec(`CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY, name TEXT, gender TEXT, type TEXT, price REAL, c1 TEXT, c2 TEXT, pattern TEXT, tag TEXT, img TEXT);
    CREATE TABLE IF NOT EXISTS reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL, name TEXT, rating INTEGER, body TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE INDEX IF NOT EXISTS rv_p ON reviews(product_id);`);
  const rows = readJson('catalog.json');
  if (fresh || _db.prepare('SELECT COUNT(*) c FROM products').get().c !== rows.length) {
    _db.exec('DELETE FROM products');
    const ins = _db.prepare('INSERT INTO products (name,gender,type,price,c1,c2,pattern,tag,img) VALUES (?,?,?,?,?,?,?,?,?)');
    rows.forEach(r => ins.run(...r));
  }
  if (_db.prepare('SELECT COUNT(*) c FROM reviews').get().c === 0) { // DEMO reviews, only on an empty table
    const ids = Object.fromEntries(_db.prepare('SELECT name,id FROM products').all().map(p => [p.name, p.id]));
    const seed = readJson('reviews_seed.json'), ins = _db.prepare("INSERT INTO reviews (product_id,name,rating,body,created) VALUES (?,?,?,?,datetime('now', ?))");
    seed.forEach((r, i) => { if (ids[r[1]]) ins.run(ids[r[1]], r[0], r[2], r[3], `-${seed.length - i} days`); });
  }
  return _db;
}

const hits = new Map(); // simple per-IP rate limit (best effort, in memory)
function limited(key, max, windowMs) {
  const now = Date.now(), a = (hits.get(key) || []).filter(t => t > now - windowMs);
  if (a.length >= max) { hits.set(key, a); return true; }
  a.push(now); hits.set(key, a); return false;
}
const recent = (key, windowMs) => { const now = Date.now(), a = (hits.get(key) || []).filter(t => t > now - windowMs); hits.set(key, a); return a.length; };
const record = key => hits.set(key, [...(hits.get(key) || []), Date.now()]);
const clean = (s, n) => String(s ?? '').replace(/<[^>]*>/g, '').trim().slice(0, n);
const readBody = (req, max = 6e6) => new Promise((ok, no) => {
  if (req.body !== undefined) return ok(typeof req.body === 'string' ? safe(req.body) : req.body || {});
  let b = '', n = 0; req.on('data', c => { n += c.length; if (n > max) { no(new Error('too large')); req.destroy(); } else b += c; });
  req.on('end', () => ok(safe(b))); req.on('error', no);
});
const safe = s => { try { return JSON.parse(s) || {}; } catch { return {}; } };

async function handle(req, res) {
  const send = (code, obj) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); };
  const url = new URL(req.url, 'http://x'), action = url.searchParams.get('action') || '';
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  try {
    const d = db();
    if (action === 'products' && req.method === 'GET') {
      const heads = readJson('heads.json'), tryon = readJson('tryon.json');
      const rows = d.prepare(`SELECT p.*, COALESCE(r.c,0) rc, COALESCE(r.a,0) ra FROM products p
        LEFT JOIN (SELECT product_id, COUNT(*) c, ROUND(AVG(rating),1) a FROM reviews GROUP BY product_id) r ON r.product_id=p.id ORDER BY p.id`).all();
      return send(200, rows.map(r => { const k = path.basename(r.img), t = tryon[k]; return { ...r, head: heads[k] ?? null, local: !!t?.ok, cloth: !!t?.cloth, mask: t?.ok ? 'assets/img/masks/' + k.replace(/.[^.]+$/, '') + '.png' : '' }; }));
    }
    if (action === 'reviews' && req.method === 'GET') {
      const id = +url.searchParams.get('id') || 0;
      if (id === 0) {
        const list = d.prepare('SELECT r.name,r.rating,r.body,r.created,r.product_id pid,p.name pname FROM reviews r JOIN products p ON p.id=r.product_id ORDER BY r.id DESC LIMIT 12').all();
        const dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        d.prepare('SELECT rating,COUNT(*) c FROM reviews GROUP BY rating').all().forEach(x => { if (dist[x.rating] !== undefined) dist[x.rating] = x.c; });
        const n = Object.values(dist).reduce((a, b) => a + b, 0), avg = n ? Math.round(Object.entries(dist).reduce((a, [k, v]) => a + k * v, 0) / n * 10) / 10 : 0;
        return send(200, { reviews: list, count: n, avg, dist });
      }
      const list = d.prepare('SELECT name,rating,body,created FROM reviews WHERE product_id=? ORDER BY id DESC LIMIT 50').all(id);
      const s = d.prepare('SELECT COUNT(*) c, COALESCE(ROUND(AVG(rating),1),0) a FROM reviews WHERE product_id=?').get(id);
      return send(200, { reviews: list, count: s.c, avg: s.a });
    }
    if (action === 'review' && req.method === 'POST') {
      const i = await readBody(req), pid = +i.id || 0, rate = +i.rating || 0, name = clean(i.name, 60), body = clean(i.body, 800);
      if (!d.prepare('SELECT 1 FROM products WHERE id=?').get(pid)) return send(404, { error: 'Unknown product.' });
      if (rate < 1 || rate > 5 || !name || body.length < 5) return send(422, { error: 'Please give a rating, your name and a short review.' });
      if (limited('rv' + ip, 5, 3600e3)) return send(429, { error: 'Too many reviews. Please try later.' });
      d.prepare('INSERT INTO reviews (product_id,name,rating,body) VALUES (?,?,?,?)').run(pid, name, rate, body);
      return send(200, { ok: true });
    }
    if (action === 'order' && req.method === 'POST') {
      const i = await readBody(req), name = clean(i.name, 120), email = clean(i.email, 160), addr = clean(i.address, 500);
      if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !addr || !Array.isArray(i.items) || !i.items.length) return send(422, { error: 'Please complete all fields.' });
      if (limited('ord' + ip, 10, 3600e3)) return send(429, { error: 'Too many orders. Please try later.' });
      let total = 0; const lines = [], q = d.prepare('SELECT name,price FROM products WHERE id=?');
      for (const it of i.items) { // price always from the DB
        const p = q.get(+it.id); if (!p) continue;
        const qty = Math.max(1, Math.min(20, +it.qty || 1)); total += p.price * qty;
        lines.push({ name: p.name, size: String(it.size ?? '').slice(0, 8), qty, price: p.price });
      }
      if (!lines.length) return send(422, { error: 'Cart is empty.' });
      total = Math.round(total * 100) / 100;
      const n = fs.existsSync(ORDERS) ? fs.readFileSync(ORDERS, 'utf8').split('\n').filter(Boolean).length : 0;
      const order = { id: n + 1, created: new Date().toISOString(), name, email, address: addr, items: lines, total };
      fs.appendFileSync(ORDERS, JSON.stringify(order) + '\n');
      return send(200, { ok: true, order: order.id, total });
    }
    if (action === 'tryon' && req.method === 'POST') return await tryon(req, send, d, ip);
    return send(400, { error: 'Bad request' });
  } catch (e) { return send(500, { error: 'Server error: ' + e.message }); }
}

// Face-only try-on via a public Hugging Face Space (default tonyassi/face-swap). Research / non-commercial models.
async function tryon(req, send, d, ip) {
  const space = (process.env.SWAP_SPACE || 'https://tonyassi-face-swap.hf.space').replace(/\/+$/, ''), api = space + '/gradio_api';
  const hdr = process.env.HF_TOKEN ? { Authorization: 'Bearer ' + process.env.HF_TOKEN } : {};
  const limit = +process.env.TRYON_LIMIT || 8;
  if (recent('swap' + ip, 3600e3) >= limit) return send(429, { error: 'Try-on limit reached. Please try again later.' });
  const i = await readBody(req), m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(i.face || '');
  if (!m || i.face.length > 4e6) return send(422, { error: 'Invalid face photo.' });
  const p = d.prepare('SELECT img FROM products WHERE id=?').get(+i.id || 0);
  if (!p) return send(404, { error: 'Unknown product.' });
  const imgPath = path.join(PUB, p.img);
  if (!p.img || p.img.includes('..') || !fs.existsSync(imgPath)) return send(422, { error: 'This product has no photo.' });
  const up = async (buf, name) => {
    const fd = new FormData(); fd.append('files', new Blob([buf], { type: 'image/jpeg' }), name);
    const r = await fetch(api + '/upload', { method: 'POST', body: fd, headers: hdr }); const j = await r.json().catch(() => null);
    if (!r.ok || !j?.[0]) throw Object.assign(new Error('The try-on service is unavailable right now (' + r.status + ').'), { code: 502 });
    return j[0];
  };
  try {
    const f = await up(Buffer.from(m[1], 'base64'), 'face.jpg'), t = await up(fs.readFileSync(imgPath), 'target.jpg');
    const fdata = x => ({ path: x, meta: { _type: 'gradio.FileData' } });
    const r = await fetch(api + '/call/swap_faces', { method: 'POST', headers: { ...hdr, 'Content-Type': 'application/json' }, body: JSON.stringify({ data: [fdata(f), fdata(t)] }) });
    const ev = (await r.json().catch(() => ({}))).event_id;
    if (!r.ok || !ev) return send(502, { error: 'The try-on service refused the request (' + r.status + ').' });
    const stream = await (await fetch(api + '/call/swap_faces/' + ev, { headers: hdr })).text();
    const mm = /event: complete\s+data: (\[.*\])/s.exec(stream);
    if (!mm) { const quota = /quota|GPU/i.test(stream); return send(503, { error: quota ? 'The free AI quota is used up right now. Please try again later.' : "No clear face was found. Use a bright, front-facing photo of your face. (Some product photos hide the model's face.)" }); }
    const url = JSON.parse(mm[1])[0]?.url;
    if (!url || !url.startsWith(space)) return send(502, { error: 'Unexpected result from the try-on service.' });
    const png = await fetch(url, { headers: hdr });
    if (!png.ok) return send(502, { error: 'Could not fetch the generated image.' });
    record('swap' + ip);
    return send(200, { image: 'data:image/png;base64,' + Buffer.from(await png.arrayBuffer()).toString('base64') });
  } catch (e) { return send(e.code || 504, { error: e.message }); }
}

module.exports = { handle, PUB };
