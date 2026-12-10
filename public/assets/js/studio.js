// VESTIA try-on studio: pick a real model (or upload your own full-body photo), pick an outfit,
// the server asks an AI virtual-try-on service to dress the person (api?action=vton).
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const TX = {
  en: { title: 'Try-on Studio', share: '📤 Share', shareText: 'My look from VESTIA', shareSaved: 'Picture saved. Attach it in WhatsApp or Facebook.', looks: 'My looks', looks_note: 'Saved only in this browser (last 12). Tap one to view it.', looks_clear: 'Clear all', shop: '← Shop', male: 'Male', female: 'Female', kid: 'Kid', outfits: 'Outfits', all: 'All', compare: 'Compare', save: 'Save picture', you: 'You',
    s_real: 'Try on your own photo', real_help: 'Upload a full-body photo (front-facing, plain background) and the AI dresses you in the selected outfit.', up_body: 'Upload full-body photo',
    consent: 'I agree my photo is sent to a third-party AI service to make this picture. It is not stored on our server.', tips: 'Tip: the AI takes up to a minute for each new outfit. Results are kept while this page is open.',
    dressing: 'Dressing the model… up to a minute', pick_first: 'Pick an outfit below to try it on.', agree: 'Please tick the consent box.', badimg: 'Could not read that image.', none: 'No outfits for this model yet.', wearing: 'Wearing' },
  bn: { title: 'ট্রাই-অন স্টুডিও', share: '📤 শেয়ার', shareText: 'VESTIA থেকে আমার লুক', shareSaved: 'ছবি সেভ হয়েছে। WhatsApp বা Facebook-এ যুক্ত করে পাঠান।', looks: 'আমার লুক', looks_note: 'শুধু এই ব্রাউজারে সেভ থাকে (শেষ ১২টি)। ছবিতে ট্যাপ করে দেখুন।', looks_clear: 'সব মুছুন', shop: '← শপ', male: 'পুরুষ', female: 'নারী', kid: 'শিশু', outfits: 'পোশাক', all: 'সব', compare: 'তুলনা', save: 'ছবি সেভ করুন', you: 'আপনি',
    s_real: 'নিজের ছবিতে পরে দেখুন', real_help: 'পুরো শরীরের একটি ছবি দিন (সামনে তাকানো, সাদামাটা ব্যাকগ্রাউন্ড) — AI আপনাকে বাছাই করা পোশাক পরিয়ে দেবে।', up_body: 'পুরো শরীরের ছবি দিন',
    consent: 'আমি সম্মত — ছবিটি তৈরির জন্য একটি তৃতীয় পক্ষের AI সেবায় যাবে। আমাদের সার্ভারে রাখা হয় না।', tips: 'টিপস: প্রতিটি নতুন পোশাকে AI-র এক মিনিট পর্যন্ত লাগতে পারে। পেজ খোলা থাকা পর্যন্ত ফলাফল জমা থাকে।',
    dressing: 'মডেলকে পোশাক পরানো হচ্ছে… এক মিনিট পর্যন্ত লাগতে পারে', pick_first: 'পরে দেখতে নিচ থেকে একটি পোশাক বাছুন।', agree: 'সম্মতির বক্সে টিক দিন।', badimg: 'ছবিটি পড়া যায়নি।', none: 'এই মডেলের জন্য এখনো পোশাক নেই।', wearing: 'পরে আছে' }
};
let lang = document.documentElement.lang === 'bn' ? 'bn' : 'en';
const t = k => TX[lang][k] ?? TX.en[k] ?? k;
function toast(m) { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toast.i); toast.i = setTimeout(() => e.classList.remove('on'), 3000); }

const GENDER = { male: 'men', female: 'women', kid: 'kids' };
const st = { body: localStorage.getItem('studioBody') || 'female', products: [], types: {}, models: [], model: null, outfit: null, kind: 'all', you: null, youData: null, results: new Map(), shown: null, cmp: false };
if (!GENDER[st.body]) st.body = 'female';

const nameOf = p => (lang === 'bn' && p.bn) || p.name;
const kindName = k => (lang === 'bn' ? st.types[k]?.bn : st.types[k]?.en) || st.types[k]?.en || k[0].toUpperCase() + k.slice(1);
const outfits = () => st.products.filter(p => p.gender === GENDER[st.body] && p.type !== 'bag'); // bags can't be tried on in a photo
const models = () => st.models.filter(m => m.gender === GENDER[st.body]).concat(st.you && st.you.gender === GENDER[st.body] ? [st.you] : []);
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

function applyLang() {
  document.documentElement.lang = lang;
  $$('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  renderModels(); renderKinds(); renderStrip(); renderNow();
}

/* ---------------------------------------------------------------- rendering */
function renderModels() {
  const l = models(); if (!l.includes(st.model)) st.model = l[0] || null;
  $('#models').innerHTML = l.map(m => `<button data-id="${m.id}" class="${st.model === m ? 'on' : ''}"><img src="${esc(m.img)}" alt="">${esc(m.id === 'you' ? t('you') : m.name || '')}</button>`).join('');
}
function renderKinds() {
  const kinds = [...new Set(outfits().map(p => p.type))];
  $('#kindChips').innerHTML = [`<button data-k="all" class="${st.kind === 'all' ? 'on' : ''}">${t('all')}</button>`].concat(kinds.map(k => `<button data-k="${k}" class="${st.kind === k ? 'on' : ''}">${esc(kindName(k))}</button>`)).join('');
}
function renderStrip() {
  const l = outfits().filter(p => st.kind === 'all' || p.type === st.kind);
  $('#strip').innerHTML = l.length ? l.map(p => `<button class="oc ${st.outfit?.id === p.id ? 'on' : ''}" data-id="${p.id}" role="option" aria-selected="${st.outfit?.id === p.id}">
    <img src="/_next/image?url=${encodeURIComponent('/' + p.img)}&w=256&q=75" alt="" loading="lazy" decoding="async"><i>${esc(kindName(p.type))}</i><div><b>${esc(nameOf(p))}</b><span>$${(+p.price).toFixed(0)}</span></div></button>`).join('') : `<p class="none-msg">${t('none')}</p>`;
}
function renderNow() {
  const el = $('#now'), o = st.outfit; el.hidden = !o; if (o) el.innerHTML = `<small>${t('wearing')}</small><b>${esc(nameOf(o))}</b><small>$${(+o.price).toFixed(0)}</small>`;
}

/* ---------------------------------------------------------------- photo + dressing */
const dataCache = new Map();
async function toJpegData(src) {
  if (dataCache.has(src)) return dataCache.get(src);
  const im = await loadImg(src), s = Math.min(1, 1024 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const d = c.toDataURL('image/jpeg', 0.9); dataCache.set(src, d); return d;
}
function show(src, isResult) { st.shown = src; st.cmp = false; $('#phImg').src = src; $('#phCmp').hidden = !isResult; const sv = $('#phSave'); $('#phShare').hidden = !isResult; sv.hidden = !isResult; if (isResult) sv.href = src; }
function busy(on, msg) { $('#phBusy').hidden = !on; $('#phMsg').textContent = msg || ''; }
async function update() {
  const m = st.model; if (!m) return;
  const o = st.outfit; if (!o) { show(m.img, false); return; }
  const hit = st.results.get(m.id + ':' + o.id); if (hit) return show(hit, true);
  if (m.id === 'you' && !$('#consent').checked) { show(m.img, false); $('#secReal').open = true; $('#realErr').textContent = t('agree'); return; }
  $('#realErr').textContent = ''; show(m.img, false); busy(true, t('dressing'));
  try {
    const person = m.id === 'you' ? st.youData : await toJpegData(m.img);
    const r = await fetch('api?action=vton', { method: 'POST', body: JSON.stringify({ id: o.id, person }) }), j = await r.json().catch(() => ({}));
    if (!r.ok || !j.image) throw new Error(j.error || 'Try-on failed (' + r.status + ')');
    st.results.set(m.id + ':' + o.id, j.image); if (window.VLooks) VLooks.add(o.id, j.image);
    if (st.model === m && st.outfit === o) show(j.image, true);
  } catch (e) { toast(e.message); }
  busy(false);
}

/* ---------------------------------------------------------------- events */
function setBody(b) {
  st.body = b; localStorage.setItem('studioBody', b); $$('#bodySeg button').forEach(x => x.classList.toggle('on', x.dataset.b === b));
  if (st.outfit && (st.outfit.gender !== GENDER[b] || st.outfit.type === 'bag')) st.outfit = null;
  st.kind = 'all'; st.model = null; renderModels(); renderKinds(); renderStrip(); renderNow(); update();
}
$('#bodySeg').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.b !== st.body) setBody(b.dataset.b); };
$('#models').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.model = models().find(m => m.id === b.dataset.id) || st.model; renderModels(); update(); };
$('#kindChips').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.kind = b.dataset.k; renderKinds(); renderStrip(); };
$('#strip').onclick = e => {
  const b = e.target.closest('.oc'); if (!b) return; const p = st.products.find(x => x.id == b.dataset.id); if (!p) return;
  st.outfit = st.outfit?.id === p.id ? null : p; renderStrip(); renderNow(); update();
};
$('#phShare').onclick = async () => { const r = await VLooks.share(st.shown, t('shareText') + (st.outfit ? ' ' + location.origin + '/p/' + st.outfit.id : '')); if (r === 'downloaded') toast(t('shareSaved')); };
function renderLooks() {
  const l = window.VLooks ? VLooks.read() : [];
  $('#lookGrid').innerHTML = l.map(x => '<button type="button" data-t0="' + x.t + '"><img src="' + x.img + '" alt=""></button>').join(''); $('#lookClear').hidden = !l.length;
}
$('#lookGrid').onclick = e => { const b = e.target.closest('button'); if (!b) return; const x = VLooks.read().find(v => String(v.t) === b.dataset.t0); if (x) show(x.img, true); };
$('#lookClear').onclick = () => VLooks.clear();
document.addEventListener('vlooks:change', renderLooks); renderLooks();
$('#phCmp').onclick = () => { st.cmp = !st.cmp; $('#phImg').src = st.cmp ? st.model.img : st.shown; };
$('#consent').onchange = () => { if ($('#consent').checked) { $('#realErr').textContent = ''; if (st.model?.id === 'you') update(); } };

$('#bodyFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const url = URL.createObjectURL(f), im = await loadImg(url), s = Math.min(1, 1024 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
    st.youData = c.toDataURL('image/jpeg', 0.88); $('#bodyPrev img').src = st.youData; $('#bodyPrev').hidden = false;
    for (const k of [...st.results.keys()]) if (k.startsWith('you:')) st.results.delete(k);
    st.you = { id: 'you', gender: GENDER[st.body], img: st.youData }; st.model = st.you; renderModels(); update();
  } catch (er) { toast(t('badimg')); }
};
$('#bodyClear').onclick = () => { st.you = st.youData = null; st.model = null; $('#bodyPrev').hidden = true; renderModels(); update(); };

$('#langBtn').onclick = () => { lang = lang === 'en' ? 'bn' : 'en'; localStorage.setItem('lang', lang); applyLang(); };
$('#themeBtn').onclick = () => { const x = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = x; localStorage.setItem('theme', x); };

/* ---------------------------------------------------------------- boot */
(async function boot() {
  try { st.models = await fetch('assets/img/models/models.json').then(r => r.json()); } catch (e) { st.models = []; }
  try {
    const [p, ty] = await Promise.all([fetch('api?action=products').then(r => r.json()), fetch('api?action=types').then(r => r.json()).catch(() => [])]);
    st.products = Array.isArray(p) ? p : []; ty.forEach(x => { st.types[x.key] = x; });
  } catch (e) { st.products = []; }
  const pre = +new URLSearchParams(location.search).get('p'), p = pre && st.products.find(x => x.id === pre);
  if (p && p.type !== 'bag') { st.body = { men: 'male', women: 'female', kids: 'kid' }[p.gender]; st.outfit = p; }
  $$('#bodySeg button').forEach(x => x.classList.toggle('on', x.dataset.b === st.body));
  applyLang(); update();
})();
