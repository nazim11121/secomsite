// Admin API (single admin from ADMIN_EMAIL / ADMIN_PASSWORD environment variables). Never hard-code credentials here.
const crypto = require('crypto');
const GENDERS = ['women', 'men', 'kids'], TAGS = ['', 'New', 'Bestseller', 'Premium', 'Sale'];
// Session signing key. Must be identical on every server instance (serverless!), so it is derived from ADMIN_SECRET,
// or else from the admin credentials themselves (changing the password logs everyone out). Never random per process.
const secret = () => process.env.ADMIN_SECRET || crypto.createHash('sha256').update(`${process.env.ADMIN_EMAIL}
${process.env.ADMIN_PASSWORD}
vestia-admin-session`).digest('hex');
const sha = x => crypto.createHash('sha256').update(String(x)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
const sign = exp => exp + '.' + crypto.createHmac('sha256', secret()).update(String(exp)).digest('hex');
const COOKIE = 'vadmin', TTL = 8 * 3600;

module.exports = ({ fs, path, PUB, DATA, ORDERS, readBody, limited, clean, STATUSES, readStatus, setStatus, readOrders, orderMail }) => async function adminApi(action, req, res, send, d, ip) {
  const cookie = n => (/(?:^|;\s*)([^=;]+)=([^;]*)/g, (req.headers.cookie || '').split(/;\s*/).map(c => c.split('=')).find(c => c[0] === n)?.[1] || '');
  const authed = () => { if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) return false; const [exp, sig] = cookie(COOKIE).split('.'); return !!exp && +exp > Date.now() / 1000 && sig && sig.length === 64 && same(sign(exp), exp + '.' + sig); };
  const setCookie = (val, age) => res.setHeader('Set-Cookie', `${COOKIE}=${val}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}` + (req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''));
  if (req.method === 'POST') { // CSRF belt-and-braces on top of SameSite=Strict
    const o = req.headers.origin; if (o) { try { if (new URL(o).host !== req.headers.host) return send(403, { error: 'Bad origin.' }); } catch { return send(403, { error: 'Bad origin.' }); } }
  }
  if (action === 'admin_login' && req.method === 'POST') {
    const E = process.env.ADMIN_EMAIL, P = process.env.ADMIN_PASSWORD;
    if (!E || !P) return send(503, { error: 'Admin login is not configured. Set ADMIN_EMAIL and ADMIN_PASSWORD.' });
    if (limited('login' + ip, 6, 600e3)) return send(429, { error: 'Too many attempts. Try again in a few minutes.' });
    const i = await readBody(req, 1e4);
    const ok = same(String(i.email || '').trim().toLowerCase(), E.trim().toLowerCase()) & same(i.password || '', P);
    if (!ok) { await new Promise(r => setTimeout(r, 600)); return send(401, { error: 'Wrong email or password.' }); }
    setCookie(sign(Math.floor(Date.now() / 1000) + TTL), TTL); return send(200, { ok: true, email: E });
  }
  if (action === 'admin_logout') { setCookie('', 0); return send(200, { ok: true }); }
  if (!authed()) return send(401, { error: 'Please log in.' });
  if (action === 'admin_me') return send(200, { ok: true, email: process.env.ADMIN_EMAIL });

  const typeKeys = () => new Set(d.prepare('SELECT key FROM types').all().map(t => t.key));
  if (action === 'admin_products' && req.method === 'GET')
    return send(200, d.prepare(`SELECT p.id,p.name,p.name_bn,p.gender,p.type,p.price,p.tag,p.img,p.images,p.description,p.description_bn,p.active,p.featured,p.sort, COALESCE(r.c,0) reviews
      FROM products p LEFT JOIN (SELECT product_id, COUNT(*) c FROM reviews GROUP BY product_id) r ON r.product_id=p.id ORDER BY p.sort, p.id`).all());

  if (action === 'admin_product_save' && req.method === 'POST') {
    const i = await readBody(req, 1e5), id = +i.id || 0;
    const name = clean(i.name, 120), bn = clean(i.name_bn, 160), price = Math.round(+i.price * 100) / 100, tag = String(i.tag || ''), img = String(i.img || '').trim();
    if (!name) return send(422, { error: 'Name is required.' });
    if (!GENDERS.includes(i.gender)) return send(422, { error: 'Choose women, men or kids.' });
    if (!typeKeys().has(i.type)) return send(422, { error: 'Unknown type.' });
    if (!(price >= 0 && price <= 1e6)) return send(422, { error: 'Enter a valid price.' });
    if (!TAGS.includes(tag)) return send(422, { error: 'Unknown tag.' });
    if (img && (!/^assets\/img\/[\w\-./ ]+$/.test(img) || img.includes('..') || !fs.existsSync(path.join(PUB, img)))) return send(422, { error: 'Image not found. Upload one or use an existing assets/img/... path.' });
    const extra = (Array.isArray(i.images) ? i.images : []).map(x => String(x || '').trim()).filter(Boolean).slice(0, 4);
    for (const x of extra) if (!x.startsWith('assets/img/') || x.includes('..') || x.includes('|') || !fs.existsSync(path.join(PUB, x))) return send(422, { error: 'Extra photo not found: ' + x });
    const f = [name, bn, i.gender, i.type, price, tag, img, i.featured ? 1 : 0, i.active === false || i.active === 0 ? 0 : 1, Math.round(+i.sort) || 0, extra.join('|'), clean(i.description, 1500), clean(i.description_bn, 1500)];
    if (id) {
      if (!d.prepare('SELECT 1 FROM products WHERE id=?').get(id)) return send(404, { error: 'Product not found.' });
      d.prepare('UPDATE products SET name=?,name_bn=?,gender=?,type=?,price=?,tag=?,img=?,featured=?,active=?,sort=?,images=?,description=?,description_bn=? WHERE id=?').run(...f, id);
      return send(200, { ok: true, id });
    }
    const r = d.prepare("INSERT INTO products (name,name_bn,gender,type,price,tag,img,featured,active,sort,images,description,description_bn,c1,c2,pattern) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'#000000','#000000','none')").run(...f);
    return send(200, { ok: true, id: Number(r.lastInsertRowid) });
  }
  if (action === 'admin_product_delete' && req.method === 'POST') {
    const id = +(await readBody(req, 1e4)).id || 0;
    d.prepare('DELETE FROM reviews WHERE product_id=?').run(id); const r = d.prepare('DELETE FROM products WHERE id=?').run(id);
    return send(r.changes ? 200 : 404, r.changes ? { ok: true } : { error: 'Product not found.' });
  }

  if (action === 'admin_types' && req.method === 'GET')
    return send(200, d.prepare('SELECT t.key,t.en,t.bn,t.sizes,t.sort, (SELECT COUNT(*) FROM products p WHERE p.type=t.key) products FROM types t ORDER BY t.sort,t.key').all());
  if (action === 'admin_type_save' && req.method === 'POST') {
    const i = await readBody(req, 1e4), key = String(i.key || '').trim().toLowerCase(), en = clean(i.en, 60), bn = clean(i.bn, 60);
    const sizes = String(i.sizes || '').split(',').map(x => clean(x, 12)).filter(Boolean).join(',');
    if (!/^[a-z0-9-]{1,30}$/.test(key)) return send(422, { error: 'Key: lowercase letters, numbers and dashes only.' });
    if (!en) return send(422, { error: 'English name is required.' });
    const has = d.prepare('SELECT 1 FROM types WHERE key=?').get(key), sort = Math.round(+i.sort) || 0;
    if (has) d.prepare('UPDATE types SET en=?,bn=?,sizes=?,sort=? WHERE key=?').run(en, bn, sizes, sort, key);
    else d.prepare('INSERT INTO types (key,en,bn,sizes,sort) VALUES (?,?,?,?,?)').run(key, en, bn, sizes, sort);
    return send(200, { ok: true });
  }
  if (action === 'admin_type_delete' && req.method === 'POST') {
    const key = String((await readBody(req, 1e4)).key || '');
    const n = d.prepare('SELECT COUNT(*) c FROM products WHERE type=?').get(key).c;
    if (n) return send(409, { error: `${n} product(s) still use this type. Move or delete them first.` });
    d.prepare('DELETE FROM types WHERE key=?').run(key); return send(200, { ok: true });
  }

  if (action === 'admin_offers' && req.method === 'GET')
    return send(200, d.prepare('SELECT id,text,text_bn,active,sort FROM offers ORDER BY sort,id').all());
  if (action === 'admin_offer_save' && req.method === 'POST') {
    const i = await readBody(req, 1e4), text = clean(i.text, 120), text_bn = clean(i.text_bn, 120), active = i.active ? 1 : 0, sort = Math.round(+i.sort) || 0, id = Math.round(+i.id) || 0;
    if (!text) return send(422, { error: 'Offer text is required.' });
    if (id) { const r = d.prepare('UPDATE offers SET text=?,text_bn=?,active=?,sort=? WHERE id=?').run(text, text_bn, active, sort, id); if (!r.changes) return send(404, { error: 'Offer not found.' }); return send(200, { ok: true, id }); }
    const r = d.prepare('INSERT INTO offers (text,text_bn,active,sort) VALUES (?,?,?,?)').run(text, text_bn, active, sort);
    return send(200, { ok: true, id: Number(r.lastInsertRowid) });
  }
  if (action === 'admin_offer_delete' && req.method === 'POST') {
    const id = Math.round(+(await readBody(req, 1e4)).id) || 0; const r = d.prepare('DELETE FROM offers WHERE id=?').run(id);
    return send(r.changes ? 200 : 404, r.changes ? { ok: true } : { error: 'Offer not found.' });
  }

  if (action === 'admin_tickets' && req.method === 'GET')
    return send(200, d.prepare("SELECT id,kind,name,phone,email,order_no,message,status,created FROM tickets ORDER BY (status='new') DESC, id DESC LIMIT 500").all());
  if (action === 'admin_ticket_status' && req.method === 'POST') {
    const i = await readBody(req, 1e4), st = ['new', 'done'].includes(i.status) ? i.status : 'new', r = d.prepare('UPDATE tickets SET status=? WHERE id=?').run(st, Math.round(+i.id) || 0);
    return send(r.changes ? 200 : 404, r.changes ? { ok: true } : { error: 'Message not found.' });
  }
  if (action === 'admin_ticket_delete' && req.method === 'POST') {
    const r = d.prepare('DELETE FROM tickets WHERE id=?').run(Math.round(+(await readBody(req, 1e4)).id) || 0);
    return send(r.changes ? 200 : 404, r.changes ? { ok: true } : { error: 'Message not found.' });
  }

  if (action === 'admin_upload' && req.method === 'POST') {
    const i = await readBody(req, 8e6), m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(i.data || '');
    if (!m) return send(422, { error: 'Only JPG, PNG or WebP images.' });
    const buf = Buffer.from(m[2], 'base64'), ext = m[1] === 'jpeg' ? 'jpg' : m[1];
    const magic = ext === 'jpg' ? buf[0] === 0xff && buf[1] === 0xd8 : ext === 'png' ? buf.slice(0, 4).toString('hex') === '89504e47' : buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP';
    if (!magic || buf.length > 5e6) return send(422, { error: 'Not a valid image (max 5 MB).' });
    const base = String(i.name || 'photo').replace(/\.[^.]*$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'photo';
    const dir = path.join(PUB, 'assets/img/uploads'), file = `${Date.now()}-${base}.${ext}`;
    try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, file), buf); }
    catch (e) { return send(500, { error: 'Uploads need a writable disk (not available on this host).' }); }
    return send(200, { path: 'assets/img/uploads/' + file });
  }

  if (action === 'admin_orders' && req.method === 'GET') {
    const sm = readStatus();
    return send(200, readOrders().map(o => ({ ...o, status: sm[o.id]?.status || 'Pending' })).reverse().slice(0, 500));
  }
  if (action === 'admin_order_status' && req.method === 'POST') {
    const i = await readBody(req, 1e4), id = +i.id, status = String(i.status || '');
    const o = readOrders().find(x => x.id === id);
    if (!o) return send(404, { error: 'Order not found.' });
    if (!STATUSES.includes(status)) return send(422, { error: 'Unknown status.' });
    const before = readStatus()[id]?.status || 'Pending';
    setStatus(id, status);
    const mailed = status !== before ? await orderMail(o, status) : false;
    return send(200, { ok: true, status, mailed });
  }
  if (action === 'admin_reviews' && req.method === 'GET')
    return send(200, d.prepare('SELECT r.id,r.name,r.rating,r.body,r.created,r.product_id,p.name pname FROM reviews r LEFT JOIN products p ON p.id=r.product_id ORDER BY r.id DESC LIMIT 300').all());
  if (action === 'admin_review_delete' && req.method === 'POST') {
    const r = d.prepare('DELETE FROM reviews WHERE id=?').run(+(await readBody(req, 1e4)).id || 0);
    return send(r.changes ? 200 : 404, r.changes ? { ok: true } : { error: 'Review not found.' });
  }
  return send(400, { error: 'Bad request' });
};
