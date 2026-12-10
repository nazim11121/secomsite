// VESTIA API (Node, zero dependencies). Products/reviews: SQLite (node:sqlite). Orders: JSON Lines in data/orders.txt.
const fs = require('fs'), os = require('os'), path = require('path');
const { DatabaseSync } = require('node:sqlite');

const ROOT = process.cwd(), PUB = path.join(ROOT, 'public');
// Vercel's project dir is read-only: use /tmp there (NOT persistent). Locally: ./data (persistent).
const DATA = process.env.VERCEL ? path.join(os.tmpdir(), 'vestia-data') : path.join(ROOT, 'data');
fs.mkdirSync(DATA, { recursive: true });
const ORDERS = path.join(DATA, 'orders.txt');
const readJson = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));

let _db;
function db() {
  if (_db) return _db;
  const file = path.join(DATA, 'vestia.db');
  _db = new DatabaseSync(file);
  _db.exec(`CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY, name TEXT, gender TEXT, type TEXT, price REAL, c1 TEXT, c2 TEXT, pattern TEXT, tag TEXT, img TEXT);
    CREATE TABLE IF NOT EXISTS reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL, name TEXT, rating INTEGER, body TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE INDEX IF NOT EXISTS rv_p ON reviews(product_id);
    CREATE TABLE IF NOT EXISTS types (key TEXT PRIMARY KEY, en TEXT NOT NULL, bn TEXT DEFAULT '', sizes TEXT DEFAULT '', sort INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS offers (id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT NOT NULL, text_bn TEXT DEFAULT '', active INTEGER DEFAULT 1, sort INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS tickets (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, name TEXT, phone TEXT, email TEXT, order_no TEXT, message TEXT, status TEXT DEFAULT 'new', created TEXT DEFAULT (datetime('now')));`);
  // migration: admin-managed columns
  const cols = _db.prepare('PRAGMA table_info(products)').all().map(c => c.name);
  const migrated = !cols.includes('name_bn');
  for (const [c, def] of [['name_bn', "TEXT DEFAULT ''"], ['active', 'INTEGER DEFAULT 1'], ['featured', 'INTEGER DEFAULT 0'], ['sort', 'INTEGER DEFAULT 0'], ['images', "TEXT DEFAULT ''"], ['description', "TEXT DEFAULT ''"], ['description_bn', "TEXT DEFAULT ''"]])
    if (!cols.includes(c)) _db.exec(`ALTER TABLE products ADD COLUMN ${c} ${def}`);
  // first run only: seed products from data/catalog.json. After that the database is the source of truth (admin panel).
  if (_db.prepare('SELECT COUNT(*) c FROM products').get().c === 0) {
    const ins = _db.prepare('INSERT INTO products (name,gender,type,price,c1,c2,pattern,tag,img) VALUES (?,?,?,?,?,?,?,?,?)');
    readJson('catalog.json').forEach(r => ins.run(...r));
  }
  let i18n = {}; try { const w = {}; require('vm').runInNewContext(fs.readFileSync(path.join(PUB, 'assets/js/i18n.js'), 'utf8'), { window: w }); i18n = w; } catch (e) { }
  if (migrated || _db.prepare('SELECT COUNT(*) c FROM products').get().c > 0 && _db.prepare("SELECT COUNT(*) c FROM products WHERE name_bn<>''").get().c === 0) {
    const up = _db.prepare("UPDATE products SET name_bn=? WHERE name=? AND (name_bn IS NULL OR name_bn='')");
    for (const [en, bn] of Object.entries(i18n.BN_NAMES || {})) up.run(bn, en);
  }
  if (_db.prepare('SELECT COUNT(*) c FROM types').get().c === 0) {
    const SZ = { burkha: '52,54,56,58,60', bag: 'Free', saree: 'Free' }, ins = _db.prepare('INSERT INTO types (key,en,bn,sizes,sort) VALUES (?,?,?,?,?)');
    Object.keys((i18n.I18N || { en: {} }).en).filter(k => k.startsWith('type.')).forEach((k, i) => ins.run(k.slice(5), i18n.I18N.en[k], i18n.I18N.bn[k] || '', SZ[k.slice(5)] || '', i));
    const used = _db.prepare('SELECT DISTINCT type FROM products').all().map(r => r.type), have = new Set(_db.prepare('SELECT key FROM types').all().map(r => r.key));
    used.filter(k => !have.has(k)).forEach((k, i) => ins.run(k, k[0].toUpperCase() + k.slice(1), '', SZ[k] || '', 100 + i));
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

// ---- orders: status tracking (status kept in its own file; orders.txt stays append-only) ----
const STATUSES = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];
const STATUS_FILE = path.join(DATA, 'order-status.json');
const readStatus = () => { try { return JSON.parse(fs.readFileSync(STATUS_FILE, 'utf8')); } catch { return {}; } };
const setStatus = (id, status) => { const m = readStatus(); m[id] = { status, updated: new Date().toISOString() }; fs.writeFileSync(STATUS_FILE, JSON.stringify(m)); };
const readOrders = () => { const out = []; if (!fs.existsSync(ORDERS)) return out; for (const l of fs.readFileSync(ORDERS, 'utf8').split('\n')) { if (!l.trim()) continue; try { out.push(JSON.parse(l)); } catch { } } return out; };
const escH = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const digitsOf = s => String(s ?? '').replace(/[^0-9]/g, '');
// Optional email through Resend. Needs RESEND_API_KEY and MAIL_FROM; silently skipped when not configured.
async function mail(to, subject, html) {
  if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM || !to) return false;
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, html }) });
    return r.ok;
  } catch { return false; }
}
const orderMail = (o, status) => mail(o.email, 'VESTIA order #' + o.id + ' — ' + status,
  '<p>Hi ' + escH(o.name) + ',</p><p>Your order <b>#' + o.id + '</b> is now <b>' + escH(status) + '</b>.</p><ul>' +
  o.items.map(i => '<li>' + i.qty + '× ' + escH(i.name) + (i.size ? ' (' + escH(i.size) + ')' : '') + '</li>').join('') + '</ul><p>Total: $' + o.total + '</p>' +
  '<p>Track it any time on our site (Track order) with your order number and this email.</p>');
const adminApi = require('./admin')({ fs, path, PUB, DATA, ORDERS, readBody, limited, clean, STATUSES, readStatus, setStatus, readOrders, orderMail });

function products() {
  const heads = readJson('heads.json'), tryon = readJson('tryon.json');
  const rows = db().prepare(`SELECT p.*, COALESCE(r.c,0) rc, COALESCE(r.a,0) ra FROM products p
    LEFT JOIN (SELECT product_id, COUNT(*) c, ROUND(AVG(rating),1) a FROM reviews GROUP BY product_id) r ON r.product_id=p.id WHERE p.active=1 ORDER BY p.sort, p.id`).all();
  return rows.map(({ name_bn, active, sort, images, ...r }) => { const k = path.basename(r.img), t = tryon[k]; return { ...r, imgs: images ? images.split('|').filter(Boolean) : [], bn: name_bn || '', featured: !!r.featured, head: heads[k] ?? null, local: !!t?.ok, cloth: !!t?.cloth, mask: t?.ok ? 'assets/img/masks/' + k.replace(/.[^.]+$/, '') + '.png' : '' }; });
}

async function handle(req, res) {
  const send = (code, obj) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); };
  const url = new URL(req.url, 'http://x'), action = url.searchParams.get('action') || '';
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  try {
    const d = db();
    if (action === 'products' && req.method === 'GET') return send(200, products());
    if (action === 'config' && req.method === 'GET') { // public storefront settings from environment variables
      const ms = String(process.env.MESSENGER_LINK || '').trim();
      return send(200, { wa: digitsOf(process.env.WHATSAPP_NUMBER), messenger: ms.startsWith('https://') ? ms : '', freeOver: Math.max(0, Number(process.env.FREE_DELIVERY_OVER) || 0) });
    }
    if (action === 'sizeguide' && req.method === 'GET') return send(200, readJson('sizeguide.json'));
    if (action === 'track' && req.method === 'GET') {
      if (limited('trk' + ip, 20, 600e3)) return send(429, { error: 'Too many tries. Please wait a few minutes.' });
      const id = +url.searchParams.get('id'), c = String(url.searchParams.get('contact') || '').trim().toLowerCase(), dg = digitsOf(c);
      const o = readOrders().find(x => x.id === id);
      const ok = o && c && (String(o.email).toLowerCase() === c || (dg.length >= 7 && digitsOf(o.phone).slice(-10) === dg.slice(-10)));
      if (!ok) return send(404, { error: 'Order not found. Check the order number and the email or phone you used.' });
      const st = readStatus()[id];
      return send(200, { id: o.id, created: o.created, status: st?.status || 'Pending', updated: st?.updated || o.created, items: o.items, total: o.total });
    }
    if (action === 'types' && req.method === 'GET') {
      return send(200, d.prepare('SELECT key,en,bn,sizes FROM types ORDER BY sort,key').all().map(t => ({ ...t, sizes: t.sizes ? t.sizes.split(',').map(x => x.trim()).filter(Boolean) : [] })));
    }
    if (action.startsWith('admin_')) return await adminApi(action, req, res, send, d, ip);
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
    if (action === 'contact' && req.method === 'POST') { // complaint / support request from the Contact page
      const i = await readBody(req, 2e4), kind = ['complaint', 'support', 'other'].includes(i.kind) ? i.kind : 'support', name = clean(i.name, 80), phone = String(i.phone || '').replace(/D/g, ''), email = clean(i.email, 120), order_no = clean(i.order_no, 40), message = clean(i.message, 2000);
      if (clean(i.website, 50)) return send(200, { ok: true }); // honeypot: bots fill this hidden field
      if (!name) return send(422, { error: 'name' });
      if (phone.length !== 11) return send(422, { error: 'phone' });
      if (email && !/^[^s@]+@[^s@]+.[^s@]+$/.test(email)) return send(422, { error: 'email' });
      if (message.length < 10) return send(422, { error: 'message' });
      if (limited('ct' + ip, 5, 3600e3)) return send(429, { error: 'limit' });
      const r = d.prepare('INSERT INTO tickets (kind,name,phone,email,order_no,message) VALUES (?,?,?,?,?,?)').run(kind, name, phone, email, order_no, message);
      return send(200, { ok: true, ref: 'T-' + (1000 + Number(r.lastInsertRowid)) });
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
      const i = await readBody(req), name = clean(i.name, 120), email = clean(i.email, 160), addr = clean(i.address, 500), phone = clean(i.phone, 30);
      if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || digitsOf(phone).length < 7 || !addr || !Array.isArray(i.items) || !i.items.length) return send(422, { error: 'Please complete all fields.' });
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
      const order = { id: n + 1, created: new Date().toISOString(), name, email, phone, address: addr, items: lines, total };
      fs.appendFileSync(ORDERS, JSON.stringify(order) + '\n');
      setStatus(order.id, 'Pending'); await orderMail(order, 'Pending');
      return send(200, { ok: true, order: order.id, total });
    }
    if (action === 'tryon' && req.method === 'POST') return await tryon(req, send, d, ip);
    if (action === 'vton' && req.method === 'POST') return await vton(req, send, d, ip);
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

// Full-body virtual try-on (garment on the customer's own photo) via a public Hugging Face Space (default yisol/IDM-VTON, non-commercial).
async function vton(req, send, d, ip) {
  const space = (process.env.VTON_SPACE || 'https://yisol-idm-vton.hf.space').replace(/\/+$/, '');
  const hdr = process.env.HF_TOKEN ? { Authorization: 'Bearer ' + process.env.HF_TOKEN } : {};
  const limit = +process.env.VTON_LIMIT || 4;
  if (recent('vton' + ip, 3600e3) >= limit) return send(429, { error: 'Realistic try-on limit reached. Please try again later.' });
  const i = await readBody(req), m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(i.person || '');
  if (!m || i.person.length > 4e6) return send(422, { error: 'Invalid photo.' });
  const p = d.prepare('SELECT name, img FROM products WHERE id=? AND active=1').get(+i.id || 0);
  if (!p || !p.img || p.img.includes('..') || !fs.existsSync(path.join(PUB, p.img))) return send(404, { error: 'Unknown product.' });
  try {
    const ver = (await (await fetch(space + '/config', { headers: hdr })).json().catch(() => ({}))).version || '4';
    const api = +String(ver).split('.')[0] >= 5 ? space + '/gradio_api' : space;
    const up = async (buf, name) => {
      const fd = new FormData(); fd.append('files', new Blob([buf], { type: 'image/jpeg' }), name);
      const r = await fetch(api + '/upload', { method: 'POST', body: fd, headers: hdr }); const j = await r.json().catch(() => null);
      if (!r.ok || !j?.[0]) throw Object.assign(new Error('The try-on service is unavailable right now (' + r.status + ').'), { code: 502 });
      return { path: j[0], meta: { _type: 'gradio.FileData' } };
    };
    const person = await up(Buffer.from(m[1], 'base64'), 'person.jpg'), garm = await up(fs.readFileSync(path.join(PUB, p.img)), 'garment.jpg');
    const r = await fetch(api + '/call/tryon', { method: 'POST', headers: { ...hdr, 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: [{ background: person, layers: [], composite: null }, garm, String(p.name).slice(0, 80), true, false, 30, 42] }) });
    const ev = (await r.json().catch(() => ({}))).event_id;
    if (!r.ok || !ev) return send(502, { error: 'The try-on service refused the request (' + r.status + ').' });
    const stream = await (await fetch(api + '/call/tryon/' + ev, { headers: hdr })).text();
    const mm = /event: complete\s+data: (\[.*\])/s.exec(stream);
    if (!mm) return send(503, { error: /quota|GPU/i.test(stream) ? 'The free AI quota is used up right now. Please try again later.' : 'The AI could not dress this photo. Use a bright, front-facing, full-body photo with a plain background.' });
    const url = JSON.parse(mm[1])[0]?.url;
    if (!url || !url.startsWith(space)) return send(502, { error: 'Unexpected result from the try-on service.' });
    const img = await fetch(url, { headers: hdr });
    if (!img.ok) return send(502, { error: 'Could not fetch the generated image.' });
    record('vton' + ip);
    return send(200, { image: 'data:image/png;base64,' + Buffer.from(await img.arrayBuffer()).toString('base64') });
  } catch (e) { return send(e.code || 504, { error: e.message }); }
}

const types = () => db().prepare('SELECT key,en,bn,sizes FROM types ORDER BY sort,key').all();
const offers = () => db().prepare('SELECT id,text,text_bn,active,sort FROM offers ORDER BY sort,id').all();
module.exports = { handle, products, types, offers, PUB };
