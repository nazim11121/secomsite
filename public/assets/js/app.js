(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  // Prices are stored in USD. Bangla mode shows BDT (৳) in Bangla digits using BDT_RATE.
  // Rate set by the store owner: 1 USD = 128 BDT (fixed, not a live rate).
  const BDT_RATE = 128;
  const money = n => document.documentElement.lang === 'bn' ? '৳' + Math.round(n * BDT_RATE).toLocaleString('bn-BD') : '$' + n.toFixed(0);
  const SIZE_BY_TYPE = { burkha: ['52', '54', '56', '58', '60'], bag: ['Free'] };
  const SIZES = { kids: ['2-3Y', '4-5Y', '6-7Y', '8-9Y'], men: ['S', 'M', 'L', 'XL', 'XXL'], women: ['XS', 'S', 'M', 'L', 'XL'] };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const st = { products: [], gender: 'all', q: '', sort: '', cart: JSON.parse(localStorage.getItem('cart') || '[]'), cur: null, list: [], idx: 0, size: null, face: sessionStorage.getItem('face') || null, result: null, busy: false, lang: document.documentElement.lang === 'bn' ? 'bn' : 'en', tried: false };

  // ---------- language ----------
  const t = (k, v) => { let s = (I18N[st.lang][k] ?? I18N.en[k] ?? k); if (v) for (const x in v) s = s.replace('{' + x + '}', v[x]); return s; };
  const TYPEKEY = ty => 'type.' + ty, gname = g => t('g.' + g), tname = ty => t(TYPEKEY(ty));
  const pname = p => (st.lang === 'bn' && BN_NAMES[p.name]) || p.name;
  const tag = x => t('tag.' + x);
  function applyLang() {
    document.documentElement.lang = st.lang; document.title = t('title');
    $$('[data-i18n]').forEach(e => e.textContent = t(e.dataset.i18n));
    $$('[data-i18n-html]').forEach(e => e.innerHTML = t(e.dataset.i18nHtml));
    $$('[data-i18n-ph]').forEach(e => e.placeholder = t(e.dataset.i18nPh));
    $$('[data-i18n-aria]').forEach(e => e.setAttribute('aria-label', t(e.dataset.i18nAria)));
    $$('#langBtn [data-l]').forEach(e => e.classList.toggle('on', e.dataset.l === st.lang));
    $$('.mq-track span[data-en]').forEach(e => e.textContent = (st.lang === 'bn' && e.dataset.bn) || e.dataset.en);
    if ($('#tryBtn')) $('#tryBtn').textContent = t(st.tried ? 'again' : 'try');
    if (st.products.length) { renderHome(); renderGrid(); renderCart(); loadHomeReviews(); if (!$('#studio').hidden && st.cur) fillStudioText(); }
  }
  $('#langBtn').onclick = () => { st.lang = st.lang === 'en' ? 'bn' : 'en'; localStorage.setItem('lang', st.lang); applyLang(); };

  // ---------- theme ----------
  $('#themeBtn').onclick = () => { const x = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = x; localStorage.setItem('theme', x); };
  $('#burger').onclick = () => $('#navlinks').classList.toggle('open');

  // floating back-to-top button
  const toTop = $('#toTop'); const onScroll = () => toTop.classList.toggle('show', scrollY > 500);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  toTop.onclick = () => scrollTo({ top: 0, behavior: 'smooth' });

  const toast = m => { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600); };
  const open = el => { el.hidden = false; document.body.classList.add('lock'); };
  const close = el => { el.hidden = true; if (el.id === 'studio' && location.hash.startsWith('#p=')) history.replaceState(null, '', location.pathname + location.search); if (!$$('.modal:not([hidden]), .drawer:not([hidden])').length) document.body.classList.remove('lock'); };
  // product photo, or a neutral placeholder (never fake art) until a real photo exists
  // resized WebP via the Next.js image optimizer; falls back to the original file if that fails
  const oimg = (src, w) => '/_next/image?url=' + encodeURIComponent('/' + src) + '&w=' + w + '&q=75';
  const imgSet = (src, big) => { const ws = big ? [640, 828, 1080] : [384, 640]; return 'src="' + oimg(src, big ? 828 : 384) + '" srcset="' + ws.map(w => oimg(src, w) + ' ' + w + 'w').join(', ') + '" sizes="' + (big ? '(max-width:860px) 100vw, 480px' : '(max-width:520px) 50vw, 300px') + '" ' + `onerror="this.onerror=null;this.removeAttribute('srcset');this.src='/${src}'"`; };
  const pic = (p, cls = '') => p.img
    ? '<img class="' + cls + '" ' + imgSet(p.img, cls === 'big') + ' alt="' + esc(pname(p) + ' – ' + tname(p.type)) + '" loading="lazy">'
    : '<div class="ph ' + cls + '"><span>' + esc(tname(p.type)) + '</span><small>' + esc(t('ph.soon')) + '</small></div>';
  // map the server's English error messages to the current language
  function errMsg(m) {
    m = String(m || '');
    if (/no clear face/i.test(m)) return t('err.noface');
    if (/quota/i.test(m)) return t('err.quota');
    if (/limit reached/i.test(m)) return t('err.limit');
    if (/unavailable|refused|timed out|unexpected|failed to fetch|networkerror|could not fetch/i.test(m)) return t('err.unavail');
    return m || t('err.generic');
  }

  // ---------- catalog ----------
  const firstOf = g => st.products.find(p => p.gender === g && p.img) || st.products.find(p => p.gender === g);
  function renderHome() {
    $('#heroTiles').innerHTML = ['women', 'men', 'kids'].map(g => { const p = firstOf(g); return '<a class="tile" href="#shop" data-g="' + g + '">' + pic(p).replace('loading="lazy"', 'loading="eager"') + '<span>' + gname(g) + '</span></a>'; }).join('');
    $('#cats').innerHTML = ['women', 'men', 'kids'].map(g => { const p = st.products.filter(x => x.gender === g)[1] || firstOf(g); return '<a class="cat" href="#shop" data-g="' + g + '">' + pic(p) + '<span>' + gname(g) + '</span></a>'; }).join('');
    $$('#heroTiles a[data-g], #cats a[data-g]').forEach(a => a.onclick = () => setGender(a.dataset.g));
  }
  function renderGrid(light) {
    const q = st.q;
    let l = st.products.filter(p => (st.gender === 'all' || p.gender === st.gender) && (!st.kind || p.type === st.kind) &&
      (p.name + ' ' + (BN_NAMES[p.name] || '') + ' ' + I18N.en[TYPEKEY(p.type)] + ' ' + I18N.bn[TYPEKEY(p.type)]).toLowerCase().includes(q));
    if (st.pass) l = l.filter(st.pass);
    if (st.sort) l = [...l].sort((a, b) => st.sort === 'lo' ? a.price - b.price : st.sort === 'hi' ? b.price - a.price : st.sort === 'new' ? b.id - a.id : (b.ra - a.ra) || (b.rc - a.rc));
    // show the first PAGE products; "Show more" reveals the next PAGE (reset whenever the filter / sort / search changes)
    const key = [st.gender, st.kind || '', st.q, st.sort, st.passV || 0].join('|'); if (key !== st.gridKey) { st.gridKey = key; st.shown = PAGE; }
    st.list = l; st.total = l.length; if (!st.shown) st.shown = PAGE;
    const g = $('#grid'); g.innerHTML = '';
    if (!l.length) g.innerHTML = '<p class="empty">' + esc(t('empty.nomatch')) + '</p>';
    l.slice(0, st.shown).forEach(p => g.append(mkCard(p)));
    paintMore();
    if (!light) { renderFeatured(); renderArrivals(); }
  }
  const PAGE = 12;
  function paintMore() {
    const box = $('#moreBox'); if (!box) return;
    const shown = Math.min(st.shown, st.total || 0);
    if (!st.total || shown >= st.total) { box.innerHTML = ''; return; }
    box.innerHTML = '<span class="more-n">' + esc(t('more.of').replace('{a}', shown).replace('{n}', st.total)) + '</span><button type="button" class="btn ghost" id="moreBtn">' + esc(t('more.btn')) + '</button>';
    $('#moreBtn').onclick = () => { const g = $('#grid'), next = st.list.slice(st.shown, st.shown + PAGE); next.forEach(p => g.append(mkCard(p))); st.shown += next.length; paintMore(); };
  }
  function renderFeatured() {
    const box = $('#featGrid'), sec = $('#featured'); if (!box) return;
    const l = st.products.filter(p => p.featured).slice(0, 8); sec.hidden = !l.length; box.innerHTML = ''; l.forEach(p => box.append(mkCard(p)));
  }
  // ---------- new arrivals: auto-rotating 3D carousel ----------
  const arr = { list: [], i: 0, timer: 0 };
  function renderArrivals() {
    const sec = $('#arrivals'); if (!sec) return;
    const pool = st.products.filter(p => p.img);
    const isNew = pool.filter(p => p.tag === 'New');
    const rest = [...pool].sort((a, b) => b.id - a.id).filter(p => !isNew.includes(p));
    arr.list = [...isNew, ...rest].slice(0, 7); arr.i = Math.min(arr.i, Math.max(0, arr.list.length - 1));
    sec.hidden = arr.list.length < 3;
    const box = $('#arrStage'); box.innerHTML = '';
    arr.list.forEach((p, k) => {
      const c = document.createElement('article'); c.className = 'arr-card';
      c.innerHTML = '<div class="thumb">' + pic(p) + (p.tag ? '<i class="tag">' + esc(tag(p.tag)) + '</i>' : '') + '</div>' +
        '<div class="meta"><div><h3>' + esc(pname(p)) + '</h3><span class="g">' + esc(gname(p.gender)) + ' · ' + esc(tname(p.type)) + '</span></div><b>' + money(p.price) + '</b></div>';
      c.onclick = () => { if (k === arr.i) openStudio(p); else arrGo(k); };
      box.append(c);
    });
    $('#arrDots').innerHTML = arr.list.map((_, k) => '<i data-k="' + k + '"></i>').join('');
    $$('#arrDots i').forEach(d => d.onclick = () => arrGo(+d.dataset.k));
    arrPlace(); arrAuto();
  }
  function arrPlace() {
    const n = arr.list.length;
    $$('#arrStage .arr-card').forEach((c, k) => {
      let o = ((k - arr.i) % n + n) % n; if (o > n / 2) o -= n;
      c.dataset.o = Math.abs(o) > 2 ? 'x' : o; c.style.setProperty('--o', o);
      c.classList.toggle('on', o === 0);
    });
    $$('#arrDots i').forEach((d, k) => d.classList.toggle('on', k === arr.i));
  }
  function arrGo(k) { const n = arr.list.length; arr.i = (k + n) % n; arrPlace(); arrAuto(); }
  function arrAuto() {
    clearInterval(arr.timer);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    arr.timer = setInterval(() => { if (!document.hidden && !$('#arrStage').matches(':hover')) arrGo(arr.i + 1); }, 3500);
  }
  $('#arrPrev').onclick = () => arrGo(arr.i - 1); $('#arrNext').onclick = () => arrGo(arr.i + 1);
  { let x0 = null; const s = $('#arrStage');
    s.addEventListener('pointerdown', e => { x0 = e.clientX; });
    s.addEventListener('pointerup', e => { if (x0 !== null && Math.abs(e.clientX - x0) > 40) arrGo(arr.i + (e.clientX < x0 ? 1 : -1)); x0 = null; }); }

  function mkCard(p) {
    {
      const a = document.createElement('article'); a.className = 'card';
      a.innerHTML = '<div class="thumb">' + pic(p) + (p.tag ? '<i class="tag">' + esc(tag(p.tag)) + '</i>' : '') + '<button type="button" class="heart" data-id="' + p.id + '" aria-label="Wishlist">♡</button><button type="button" class="cmpb" data-id="' + p.id + '" aria-label="Compare">⇄</button></div>' +
        '<div class="meta"><div><h3>' + esc(pname(p)) + '</h3><span class="g">' + esc(gname(p.gender)) + ' · ' + esc(tname(p.type)) + '</span></div><b>' + money(p.price) + '</b></div>' +
        (p.rc > 0 ? '<div class="rate"><span class="stars" style="--r:' + p.ra + '"></span> ' + p.ra.toFixed(1) + ' <small>(' + p.rc + ')</small></div>' : '');
      a.onclick = () => openStudio(p); return a;
    }
  }
  function setGender(g) { st.gender = g; st.kind = ''; $$('#pills button').forEach(x => x.classList.toggle('on', x.dataset.g === g)); renderGrid(); $('#navlinks').classList.remove('open'); }
  $$('#pills button').forEach(b => b.onclick = () => setGender(b.dataset.g));
  $$('#navlinks a[data-g]').forEach(a => a.addEventListener('click', () => setGender(a.dataset.g)));
  const setQ = v => { st.q = v.trim().toLowerCase(); $('#search').value = v; $('#hSearch').value = v; renderGrid(); };
  $('#search').oninput = e => setQ(e.target.value);

  // header search with live suggestions (matches English + Bangla names / types)
  const hay = p => (p.name + ' ' + (BN_NAMES[p.name] || '') + ' ' + I18N.en[TYPEKEY(p.type)] + ' ' + I18N.bn[TYPEKEY(p.type)]).toLowerCase();
  const sg = $('#suggest'), hs = $('#hSearch');
  function suggest() {
    const q = hs.value.trim().toLowerCase();
    if (!q) { sg.hidden = true; return; }
    const m = st.products.filter(p => hay(p).includes(q)).slice(0, 6);
    sg.innerHTML = m.length
      ? m.map(p => '<button type="button" data-id="' + p.id + '">' + pic(p) + '<span>' + esc(pname(p)) + '<small>' + esc(gname(p.gender)) + ' · ' + money(p.price) + '</small></span></button>').join('') + '<button type="button" class="all">' + esc(t('search.all')) + '</button>'
      : '<p>' + esc(t('search.none')) + '</p>';
    sg.hidden = false;
    $$('#suggest button[data-id]').forEach(b => b.onclick = () => { sg.hidden = true; openStudio(st.products.find(p => p.id == b.dataset.id)); });
    const all = $('#suggest .all'); if (all) all.onclick = goResults;
  }
  function goResults() { sg.hidden = true; st.gender = 'all'; $$('#pills button').forEach(x => x.classList.toggle('on', x.dataset.g === 'all')); setQ(hs.value); $('#shop').scrollIntoView({ behavior: 'smooth' }); }
  hs.oninput = suggest;
  hs.onkeydown = e => { if (e.key === 'Enter') goResults(); if (e.key === 'Escape') sg.hidden = true; };
  document.addEventListener('mousedown', e => { if (!e.target.closest('#hsearch')) sg.hidden = true; });
  $('#hsBtn').onclick = () => { const h = $('#hsearch'); h.classList.toggle('open'); if (h.classList.contains('open')) hs.focus(); };

  // typing animation with blinking caret inside the header search
  const WORDS = { en: ['saree', 'shirt', 'panjabi', 'burkha', 'bag'], bn: ['শাড়ি', 'শার্ট', 'পাঞ্জাবি', 'বোরকা', 'ব্যাগ'] };
  const ty = document.createElement('span'); ty.className = 'hs-type'; ty.setAttribute('aria-hidden', 'true'); hs.after(ty);
  let wi = 0, ci = 0, del = false;
  const syncTy = () => ty.classList.toggle('off', !!hs.value || document.activeElement === hs);
  ['input', 'focus', 'blur'].forEach(ev => hs.addEventListener(ev, () => setTimeout(syncTy, 0)));
  (function tick() {
    const w = WORDS[st.lang] || WORDS.en; wi %= w.length; const word = w[wi], pre = st.lang === 'bn' ? 'খুঁজুন: ' : 'Search ';
    ty.textContent = pre + word.slice(0, ci);
    let d = del ? 45 : 110;
    if (!del && ci === word.length) { d = 1300; del = true; }
    else if (del && ci === 0) { del = false; wi++; d = 350; }
    else ci += del ? -1 : 1;
    setTimeout(tick, d);
  })();
  syncTy();
  $('#sort').onchange = e => { st.sort = e.target.value; renderGrid(); };

  // ---------- product view + try-on ----------
  function openStudio(p) { st.list = st.products.filter(x => x.gender === p.gender); open($('#studio')); selectIdx(st.list.findIndex(x => x.id === p.id)); }
  function setFb(show) { const b = $('#fallbackBtn'); b.textContent = t('fallback'); b.hidden = !show; }
  function showProduct() {
    st.result = null; st.tried = false; $('#photoFrame').innerHTML = pic(st.cur, 'big');
    ['#stBack', '#stSave', '#stShare', '#stFace'].forEach(s => $(s).hidden = true); $('#tuneBox').hidden = true;
    $('#tryBtn').hidden = !st.cur.img || !st.cur.head;
    $('#tryErr').textContent = st.cur.img && !st.cur.head && !['bag', 'burkha'].includes(st.cur.type) ? t('err.nohead') : '';
    $('#tryBtn').textContent = t('try'); setFb(false);
  }
  function fillStudioText() {
    $('#spCat').textContent = gname(st.cur.gender) + ' · ' + tname(st.cur.type); $('#spName').textContent = pname(st.cur); $('#spPrice').textContent = money(st.cur.price); { const dd = (st.lang === 'bn' && st.cur.description_bn) || st.cur.description || ''; $('#spDesc').textContent = dd; $('#spDesc').hidden = !dd; }
    $('#spGender').textContent = gname(st.cur.gender); setJump(); $('#to3d').href = 'studio.html?p=' + st.cur.id;
    const img = $('#photoFrame img'); if (img && !st.result) img.alt = pname(st.cur);
    if (!st.result && st.cur.img && !st.cur.head && !['bag', 'burkha'].includes(st.cur.type)) $('#tryErr').textContent = t('err.nohead');
  }
  // ---------- WhatsApp / Messenger order + size guide ----------
  st.cfg = {};
  const waUrl = parts => 'https://wa.me/' + st.cfg.wa + '?text=' + parts.map(encodeURIComponent).join('%0A');
  const lineOf = (p, size, qty) => (qty > 1 ? qty + '× ' : '') + pname(p) + (size ? ' (' + (size === 'Free' ? t('size.free') : size) + ')' : '') + ' — ' + money(p.price * qty);
  function setOrderLinks() {
    if (!st.cur) return;
    $('#chatBox').hidden = !(st.cfg.wa || st.cfg.messenger);
    $('#waOrder').hidden = !st.cfg.wa; $('#msOrder').hidden = !st.cfg.messenger;
    if (st.cfg.wa) $('#waOrder').href = waUrl([t('wa.hi'), lineOf(st.cur, st.size, 1), location.origin + '/p/' + st.cur.id]);
    if (st.cfg.messenger) $('#msOrder').href = st.cfg.messenger;
  }
  $('#cartWa').onclick = () => {
    let total = 0; const lines = st.cart.map(it => { const p = st.products.find(x => x.id === it.id); if (!p) return ''; total += p.price * it.qty; return lineOf(p, it.size, it.qty); }).filter(Boolean);
    if (lines.length) window.open(waUrl([t('wa.hi'), ...lines, t('wa.total') + ': ' + money(total)]), '_blank', 'noopener');
  };
  let GUIDE = null;
  const guideFor = p => GUIDE ? ((GUIDE.types && p.type in GUIDE.types) ? GUIDE.types[p.type] : (GUIDE.gender && GUIDE.gender[p.gender])) || null : null;
  function setGuideBtn() { $('#sgBtn').hidden = !guideFor(st.cur); }
  $('#sgBtn').onclick = () => {
    const g = guideFor(st.cur); if (!g) return; const ix = st.lang === 'bn' ? 1 : 0;
    $('#sgBody').innerHTML = '<div class="sg-wrap"><table class="sg"><thead><tr>' + g.cols.map(c => '<th>' + esc(c[ix]) + '</th>').join('') + '</tr></thead><tbody>' +
      g.rows.map(r => '<tr>' + r.map((v, k) => '<td>' + esc(k === 0 && v === 'Free' ? t('size.free') : v) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' +
      (g.note ? '<p class="muted">' + esc(g.note[ix]) + '</p>' : '') + '<p class="muted">' + esc(GUIDE.how[ix]) + '</p><p class="hint">' + esc(t('sg.approx')) + '</p>';
    open($('#sizeGuide'));
  };

  function selectIdx(i) {
    if (st.busy) return;
    st.idx = (i + st.list.length) % st.list.length; st.cur = st.list[st.idx]; st.size = null;
    fillStudioText();
    const szs = SIZE_BY_TYPE[st.cur.type] || SIZES[st.cur.gender];
    $('#sizes').innerHTML = szs.map(s => '<button data-s="' + s + '">' + (s === 'Free' ? esc(t('size.free')) : s) + '</button>').join('');
    $$('#sizes button').forEach(b => b.onclick = () => { st.size = b.dataset.s; $$('#sizes button').forEach(x => x.classList.toggle('on', x === b)); setOrderLinks(); });
    if (szs.length === 1) $$('#sizes button')[0].click();
    history.replaceState(null, '', '#p=' + st.cur.id); setShare(); setOrderLinks(); setGuideBtn(); loadReviews();
    $('#strip').innerHTML = '';
    st.list.forEach((p, j) => { const b = document.createElement('button'); b.className = j === st.idx ? 'on' : ''; b.innerHTML = pic(p); b.onclick = () => selectIdx(j); $('#strip').append(b); });
    const on = $('#strip .on'); if (on) { const s_ = $('#strip'); s_.scrollLeft = on.offsetLeft - (s_.clientWidth - on.offsetWidth) / 2; }
    showProduct();
  }
  // ---------- share ----------
  const IC = { // inline SVG glyphs (currentColor), no external icon fonts
    fb: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z"/></svg>',
    ig: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>',
    yt: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15V9l5.2 3L10 15z"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 21l1.6-4.8A9 9 0 1 1 8 19.6L3 21z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.8-2-1-1 .8c-1-.4-2-1.4-2.4-2.4l.8-1-1-2L9 8.5z" fill="currentColor" stroke="none"/></svg>',
    tt: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 3c.3 2.4 1.8 4 4 4.2v3c-1.5 0-2.9-.5-4-1.3V15a6 6 0 1 1-6-6v3.1a3 3 0 1 0 3 2.9V3h3z"/></svg>',
    tg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.5 3.5 2.8 10.7c-.8.3-.8 1.4 0 1.7l4.6 1.5 1.8 5.6c.2.6 1 .8 1.4.3l2.6-2.5 4.7 3.5c.6.4 1.3.1 1.5-.6l3.2-15.2c.2-.8-.5-1.4-1.1-1.2z"/></svg>'
  };
  const SOCIAL = [ // TODO: replace with the store's real profile URLs (empty string hides a link)
    ['Facebook', 'fb', 'https://www.facebook.com/'], ['Instagram', 'ig', 'https://www.instagram.com/'], ['YouTube', 'yt', 'https://www.youtube.com/'],
    ['WhatsApp', 'wa', 'https://wa.me/'], ['TikTok', 'tt', 'https://www.tiktok.com/']
  ];
  $('#social').innerHTML = '<b data-i18n="foot.follow">' + esc(t('foot.follow')) + '</b>' + SOCIAL.filter(x => x[2])
    .map(([n, k, u]) => '<a class="' + k + '" href="' + esc(u) + '" target="_blank" rel="noopener" aria-label="' + n + '" title="' + n + '">' + IC[k] + '</a>').join('');
  [['#shFb', 'fb'], ['#shWa', 'wa'], ['#shTg', 'tg']].forEach(([s_, k]) => { $(s_).innerHTML = IC[k]; $(s_).classList.add(k); });
  function shareUrl() { return location.origin + '/p/' + st.cur.id; }
  function setShare() {
    const u = encodeURIComponent(shareUrl()), tx = encodeURIComponent(pname(st.cur));
    $('#shFb').href = 'https://www.facebook.com/sharer/sharer.php?u=' + u;
    $('#shWa').href = 'https://wa.me/?text=' + tx + '%20' + u;
    $('#shTg').href = 'https://t.me/share/url?url=' + u + '&text=' + tx;
  }
  $('#shCopy').onclick = async () => { try { await navigator.clipboard.writeText(shareUrl()); toast(t('share.copied')); } catch (e) { prompt(t('share.copy'), shareUrl()); } };

  // ---------- reviews ----------
  function setJump() {
    const p = st.cur, a = $('#revJump'); if (!p) return;
    a.innerHTML = (p.rc > 0 ? starRow(p.ra) + ' <b>' + p.ra.toFixed(1) + '</b> (' + p.rc + ') · ' : '☆ ') + esc(t('rev.jump'));
  }
  $('#revJump').onclick = e => { e.preventDefault(); $('#revH').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  let custs = null, sliderBound = false;
  const hue = s => [...s].reduce((x, c) => x + c.charCodeAt(0), 0) * 37 % 360;
  function bindSlider() {
    if (sliderBound) return; sliderBound = true;
    const tr = $('#revHome'), step = () => tr.clientWidth + parseFloat(getComputedStyle(tr).columnGap || 16);
    $('#reviews .alb-btn.l').onclick = () => tr.scrollBy({ left: -step(), behavior: 'smooth' });
    $('#reviews .alb-btn.r').onclick = () => tr.scrollBy({ left: step(), behavior: 'smooth' });
    let down = false, sx = 0, sl = 0;
    tr.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = true; tr.moved = false; sx = e.clientX; sl = tr.scrollLeft; });
    addEventListener('pointermove', e => { if (!down) return; const d = e.clientX - sx; if (Math.abs(d) > 5) { tr.moved = true; tr.classList.add('drag'); } if (tr.moved) tr.scrollLeft = sl - d; });
    addEventListener('pointerup', () => { down = false; tr.classList.remove('drag'); });
  }
  function avatar(name) {
    const c = (custs || []).find(x => x.name && name.toLowerCase().startsWith(x.name.split(' ')[0].toLowerCase()) && name.toLowerCase().includes((x.name.split(' ')[1] || '?')[0].toLowerCase()));
    return c && c.img ? '<img src="' + esc(c.img) + '" alt="" loading="lazy" draggable="false">' : '<span>' + esc(name.trim()[0] || '?') + '</span>';
  }
  async function loadHomeReviews() {
    const box = $('#revHome'); if (!box) return;
    try {
      if (!custs) custs = await fetch('assets/img/customers/customers.json').then(r => r.json()).catch(() => []);
      const j = await (await fetch('api?action=reviews&id=0')).json();
      const d = j.dist || {}, n = j.count || 0;
      $('#revSum').hidden = !n;
      $('#revSum').innerHTML = n ? '<div class="sum-score"><b>' + j.avg.toFixed(1) + '</b>' + starRow(j.avg) + '<small>' + n + ' ' + esc(t('rev.count')) + '</small></div><div class="sum-bars">' +
        [5, 4, 3, 2, 1].map(k => '<div><span>' + k + ' ★</span><i><u style="width:' + Math.round(100 * (d[k] || 0) / n) + '%"></u></i><em>' + (d[k] || 0) + '</em></div>').join('') + '</div>' : '';
      box.innerHTML = j.reviews.length ? j.reviews.map(r => '<figure class="rev-card" data-pid="' + r.pid + '"><div class="rev-top"><div class="rev-av" style="--h:' + hue(r.name) + '">' + avatar(r.name) + '</div><div><b>' + esc(r.name) + '</b><small>' + esc(t('rev.on')) + ' ' + esc((st.lang === 'bn' && BN_NAMES[r.pname]) || r.pname) + '</small></div></div>' + starRow(r.rating) + '<blockquote>' + esc(r.body) + '</blockquote></figure>').join('')
        : '<p class="muted">' + esc(t('rev.homenone')) + '</p>';
      $$('#revHome [data-pid]').forEach(f => f.onclick = () => { if (box.moved) { box.moved = false; return; } const p = st.products.find(x => x.id == f.dataset.pid); if (p) openStudio(p); });
      bindSlider();
    } catch (e) { }
  }
  let rating = 0;
  const starRow = r => '<span class="stars" style="--r:' + r + '"></span>';
  async function loadReviews() {
    const id = st.cur.id; $('#revList').innerHTML = ''; $('#revSum').textContent = '';
    try {
      const j = await (await fetch('api?action=reviews&id=' + id)).json();
      if (!st.cur || st.cur.id !== id) return;
      const p = st.products.find(x => x.id === id); if (p) { p.rc = j.count; p.ra = j.avg; setJump(); }
      $('#revSum').innerHTML = j.count ? starRow(j.avg) + ' <b>' + j.avg.toFixed(1) + '</b> · ' + esc(j.count === 1 ? t('rev.count1') : t('rev.count', { n: j.count })) : '';
      $('#revList').innerHTML = j.count ? j.reviews.map(r => '<div class="rev">' + starRow(r.rating) + ' <b>' + esc(r.name) + '</b> <small>' + esc(String(r.created).slice(0, 10)) + '</small><p>' + esc(r.body) + '</p></div>').join('')
        : '<p class="muted">' + esc(t('rev.none')) + '</p>';
    } catch (e) { }
  }
  $$('#starsIn button').forEach(b => b.onclick = () => { rating = +b.dataset.v; $$('#starsIn button').forEach(x => x.classList.toggle('on', +x.dataset.v <= rating)); });
  $('#revForm').onsubmit = async e => {
    e.preventDefault(); const err = $('#revErr'); err.textContent = '';
    if (!rating) { err.textContent = t('rev.pick'); return; }
    const f = Object.fromEntries(new FormData(e.target));
    try {
      const r = await fetch('api?action=review', { method: 'POST', body: JSON.stringify({ id: st.cur.id, rating, name: f.name, body: f.body }) }); const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      e.target.reset(); rating = 0; $$('#starsIn button').forEach(x => x.classList.remove('on')); toast(t('rev.thanks')); await loadReviews(); renderGrid(); loadHomeReviews();
    } catch (x) { err.textContent = x.message; }
  };

  $('#prevP').onclick = () => selectIdx(st.idx - 1); $('#nextP').onclick = () => selectIdx(st.idx + 1);
  document.addEventListener('keydown', e => {
    if ($('#studio').hidden || !$('#cropper').hidden) return;
    if (e.key === 'ArrowLeft') selectIdx(st.idx - 1); if (e.key === 'ArrowRight') selectIdx(st.idx + 1); if (e.key === 'Escape' && !st.busy) close($('#studio'));
  });
  $('#addCart').onclick = () => {
    if (!st.size) return toast(t('toast.size'));
    const k = st.cur.id + '|' + st.size, ex = st.cart.find(i => i.k === k);
    if (ex) ex.qty++; else st.cart.push({ k, id: st.cur.id, size: st.size, qty: 1 });
    saveCart(); toast(t('toast.added'));
  };

  // Quick on-device preview (fallback): the customer's face is blended onto the head of the real model in the product photo.
  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  function meanRGB(ctx, x, y, w, h) {
    const d = ctx.getImageData(Math.max(0, x | 0), Math.max(0, y | 0), Math.max(1, w | 0), Math.max(1, h | 0)).data; let r = 0, g = 0, b = 0, n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } return [r / n, g / n, b / n];
  }
  async function composite(p, faceSrc) {
    const [photo, face] = await Promise.all([loadImg(p.img), loadImg(faceSrc)]);
    const W = photo.naturalWidth, H = photo.naturalHeight, h = p.head;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(photo, 0, 0);
    const cx = h.cx * W, cy = h.cy * H, fw = h.fw * W, fh = h.fh * H;
    const w2 = Math.round(fw * 1.22), h2 = Math.round(fh * 1.32);
    // face layer scaled to the model's head, colour-shifted toward the model's skin tone
    const f = document.createElement('canvas'); f.width = w2; f.height = h2; const fx = f.getContext('2d', { willReadFrequently: true });
    fx.drawImage(face, face.naturalWidth * .17, face.naturalHeight * .13, face.naturalWidth * .66, face.naturalHeight * .74, 0, 0, w2, h2); // central part of the oval only (less background)
    const tgt = meanRGB(ctx, cx - fw * .2, cy + fh * .08, fw * .4, fh * .22), src = meanRGB(fx, w2 * .3, h2 * .5, w2 * .4, h2 * .2);
    const id = fx.getImageData(0, 0, w2, h2), px = id.data, k = .85;
    for (let i = 0; i < px.length; i += 4) for (let j = 0; j < 3; j++) px[i + j] = Math.max(0, Math.min(255, px[i + j] + (tgt[j] - src[j]) * k));
    fx.putImageData(id, 0, 0);
    // soft elliptical edge
    fx.globalCompositeOperation = 'destination-in'; fx.save(); fx.translate(w2 / 2, h2 / 2); fx.scale(1, h2 / w2);
    const gr = fx.createRadialGradient(0, 0, 0, 0, 0, w2 / 2); gr.addColorStop(0, '#000'); gr.addColorStop(.84, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    fx.fillStyle = gr; fx.fillRect(-w2, -w2, w2 * 2, w2 * 2); fx.restore();
    ctx.drawImage(f, cx - w2 / 2, cy - h2 / 2 + fh * .02);
    return cv.toDataURL('image/jpeg', .9);
  }
  const showResult = src => {
    st.result = src; st.tried = true; document.dispatchEvent(new CustomEvent('vestia:look', { detail: { src, id: st.cur && st.cur.id } })); $('#photoFrame').innerHTML = '<img class="big" alt="" src="' + src + '">';
    ['#stBack', '#stSave', '#stShare', '#stFace'].forEach(s => $(s).hidden = false);
    $('#tryBtn').textContent = t('again');
  };
  const setBusy = b => { st.busy = b; $('#busy').hidden = !b; $('#tryBtn').disabled = b; $('#fallbackBtn').disabled = b; };
  async function runLocal() {
    if (st.busy) return;
    if (!st.cur.img || !st.cur.head) { $('#tryErr').textContent = t('err.nohead'); return; }
    if (!st.face) return openCropper();
    setBusy(true); $('#tryErr').textContent = ''; $('#fallbackBtn').hidden = true;
    try { showResult(await composite(st.cur, st.face)); }
    catch (e) { $('#tryErr').textContent = t('err.prefail'); }
    setBusy(false);
  }
  // AI try-on (free, face only): the customer's face is swapped onto the model in this product's photo (tryon_swap.php)
  async function runTryOn() {
    if (st.busy) return;
    if (!st.face) return openCropper();
    setBusy(true); $('#tryErr').textContent = '';
    try {
      const r = await fetch('api?action=tryon', { method: 'POST', body: JSON.stringify({ id: st.cur.id, face: st.face }) });
      const j = await r.json().catch(() => ({ error: 'Unexpected response from the server.' }));
      if (!r.ok || !j.image) throw new Error(j.error || '');
      st.mode = 'ai'; st.ai = j.image; showResult(j.image); if (st.cur.local) showTune();
    } catch (e) { $('#tryErr').textContent = errMsg(e.message); setFb(!!st.cur.head); }
    setBusy(false);
  }
  // Full-face on-device try-on (products with a segmentation mask): face replaced, skin tone matched, garment colour
  const CL = [{ k: 'orig', c: null, css: 'linear-gradient(135deg,#fff 50%,#bbb 50%)' }, { k: 'red', c: [0, .72, .42, .85], css: '#d63a3a' }, { k: 'blue', c: [220, .65, .42, .85], css: '#3b63d6' },
    { k: 'green', c: [140, .5, .34, .85], css: '#2f9d57' }, { k: 'pink', c: [335, .7, .62, .85], css: '#ee6fa0' }, { k: 'yellow', c: [48, .9, .55, .85], css: '#f2c230' },
    { k: 'black', c: [0, .04, .13, .5], css: '#17171c' }, { k: 'white', c: [0, .03, .9, .5], css: '#f5f5f5' }];
  st.cl = 0;
  const drawSw = () => { $('#clSw').innerHTML = CL.map((c, i) => '<button type="button" data-i="' + i + '" title="' + esc(t('cl.' + c.k)) + '" aria-label="' + esc(t('cl.' + c.k)) + '" style="background:' + c.css + '"></button>').join(''); syncSw(); };
  const syncSw = () => $$('#clSw button').forEach(b => b.classList.toggle('on', +b.dataset.i === st.cl));
  function showTune() { $('#tuneBox').hidden = false; $('#tuneCl').hidden = !st.cur.cloth; drawSw(); }
  async function retune() { // re-apply skin tone / garment colour on top of the AI result (face untouched)
    if (st.mode !== 'ai' || !st.ai) return runFull(false);
    if (st.busy) return;
    try {
      const VT = window.VT || (await import('./tryon-local.js'), window.VT);
      showResult(await VT.render(st.cur, st.face, { skin: $('#tuneSkin').checked, cloth: CL[st.cl].c, base: st.ai, noFace: true })); showTune();
    } catch (e) { console.error(e); $('#tryErr').textContent = t('err.prefail'); }
  }
  async function runFull(first) {
    if (st.busy) return;
    if (!st.face) return openCropper();
    if (first) setBusy(true);
    $('#tryErr').textContent = '';
    try {
      const VT = window.VT || (await import('./tryon-local.js'), window.VT);
      st.mode = 'full'; showResult(await VT.render(st.cur, st.face, { skin: $('#tuneSkin').checked, cloth: CL[st.cl].c }));
      showTune();
    } catch (e) { console.error(e); $('#tryErr').textContent = t('err.prefail'); }
    setBusy(false);
  }
  $('#clSw').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.cl = +b.dataset.i; syncSw(); retune(); };
  $('#tuneSkin').onchange = () => retune();
  $('#tryBtn').onclick = runTryOn;
  $('#fallbackBtn').onclick = runLocal;
  $('#stBack').onclick = showProduct;
  $('#stFace').onclick = () => openCropper();
  $('#stSave').onclick = () => { const a = document.createElement('a'); a.download = 'my-look.jpg'; a.href = st.result; a.click(); };

  // ---------- cart ----------
  function saveCart() { localStorage.setItem('cart', JSON.stringify(st.cart)); renderCart(); }
  function renderCart() {
    $('#cartCount').textContent = st.cart.reduce((a, i) => a + i.qty, 0);
    const box = $('#cartItems'); box.innerHTML = ''; let total = 0;
    if (!st.cart.length) box.innerHTML = '<p class="empty">' + esc(t('cart.empty')) + '</p>';
    st.cart.forEach(it => {
      const p = st.products.find(x => x.id === it.id); if (!p) return; total += p.price * it.qty;
      const r = document.createElement('div'); r.className = 'line';
      r.innerHTML = '<div class="lt">' + pic(p) + '</div><div class="li"><b>' + esc(pname(p)) + '</b><small>' + esc(t('cart.size')) + ' ' + esc(it.size) + '</small>' +
        '<div class="qty"><button data-d="-1">−</button><span>' + it.qty + '</span><button data-d="1">+</button></div></div><b>' + money(p.price * it.qty) + '</b>';
      r.querySelectorAll('.qty button').forEach(b => b.onclick = () => { it.qty += +b.dataset.d; if (it.qty < 1) st.cart = st.cart.filter(x => x !== it); saveCart(); });
      box.append(r);
    });
    $('#cartTotal').textContent = money(total); $('#cartWa').hidden = !(st.cfg.wa && st.cart.length);
  }
  $('#cartBtn').onclick = () => { open($('#cart')); renderCart(); };
  $('#checkoutBtn').onclick = () => { if (!st.cart.length) return toast(t('toast.empty')); close($('#cart')); open($('#checkout')); };
  $('#coForm').onsubmit = async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); $('#coErr').textContent = '';
    try {
      const r = await fetch('api?action=order', { method: 'POST', body: JSON.stringify({ ...f, items: st.cart }) }); const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      st.cart = []; saveCart(); close($('#checkout')); e.target.reset(); toast(t('toast.order', { n: j.order, total: money(j.total) }));
    } catch (err) { $('#coErr').textContent = err.message; }
  };
  const closeEl = m => { if (m.id === 'studio' && st.busy) return; if (m.id === 'cropper') stopCam(); close(m); };
  $$('[data-close]').forEach(b => b.onclick = () => closeEl(b.closest('.modal, .drawer')));
  $$('.modal, .drawer').forEach(m => m.addEventListener('mousedown', e => { if (e.target === m) closeEl(m); }));

  // ---------- face cropper ----------
  const cc = $('#cropCanvas'), cx = cc.getContext('2d');
  const BOX = { x: 38, y: 40, w: 224, h: 280 };
  let img = null, sc_ = 1, ox = 0, oy = 0, stream = null;
  function cropDraw() {
    cx.clearRect(0, 0, 300, 360); cx.fillStyle = '#111'; cx.fillRect(0, 0, 300, 360);
    if (img) { const w = img.width * sc_, h = img.height * sc_; cx.drawImage(img, ox - w / 2 + 150, oy - h / 2 + 180, w, h); }
    cx.save(); cx.fillStyle = 'rgba(0,0,0,.55)'; cx.beginPath(); cx.rect(0, 0, 300, 360);
    cx.ellipse(150, 180, BOX.w / 2, BOX.h / 2, 0, 0, Math.PI * 2, true); cx.fill('evenodd'); cx.restore();
    cx.strokeStyle = '#fff'; cx.setLineDash([6, 5]); cx.lineWidth = 2; cx.beginPath(); cx.ellipse(150, 180, BOX.w / 2, BOX.h / 2, 0, 0, 7); cx.stroke(); cx.setLineDash([]);
  }
  function setImage(src) {
    const i = new Image();
    i.onload = async () => {
      img = i; sc_ = Math.max(BOX.w / i.width, BOX.h / i.height) * 1.1; ox = oy = 0;
      if ('FaceDetector' in window) {
        try {
          const f = (await new FaceDetector().detect(i))[0];
          if (f) { const b = f.boundingBox; sc_ = BOX.w / (b.width * 1.7); ox = -(b.x + b.width / 2 - i.width / 2) * sc_; oy = -(b.y + b.height / 2 - i.height / 2) * sc_ + 6; }
        } catch (e) { }
      }
      $('#zoom').value = Math.min(4, Math.max(.2, sc_)); cropDraw();
    };
    i.src = src;
  }
  $('#zoom').oninput = e => { sc_ = +e.target.value; cropDraw(); };
  let drag = null;
  cc.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, ox, oy]; cc.setPointerCapture(e.pointerId); });
  cc.addEventListener('pointermove', e => { if (!drag) return; const k = 300 / cc.clientWidth; ox = drag[2] + (e.clientX - drag[0]) * k; oy = drag[3] + (e.clientY - drag[1]) * k; cropDraw(); });
  cc.addEventListener('pointerup', () => drag = null);
  cc.addEventListener('wheel', e => { e.preventDefault(); sc_ = Math.min(4, Math.max(.2, sc_ * (e.deltaY < 0 ? 1.06 : .94))); $('#zoom').value = sc_; cropDraw(); }, { passive: false });
  $('#file').onchange = e => { const f = e.target.files[0]; if (!f) return; stopCam(); setImage(URL.createObjectURL(f)); };
  function openCropper() { img = null; open($('#cropper')); cropDraw(); }
  async function startCam() {
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } }); const v = $('#video'); v.srcObject = stream; await v.play(); $('#camBox').hidden = false; }
    catch (e) { toast(t('toast.nocam')); }
  }
  function stopCam() { if (stream) stream.getTracks().forEach(x => x.stop()); stream = null; $('#camBox').hidden = true; }
  $('#camBtn').onclick = startCam;
  $('#snap').onclick = () => {
    const v = $('#video'), c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
    const x = c.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(v, 0, 0); stopCam(); setImage(c.toDataURL());
  };
  $('#applyFace').onclick = () => {
    if (!img) return toast(t('toast.photo'));
    const out = document.createElement('canvas'); out.width = 512; out.height = 640; const o = out.getContext('2d');
    const k = 512 / BOX.w, w = img.width * sc_, h = img.height * sc_;
    o.fillStyle = '#fff'; o.fillRect(0, 0, 512, 640);
    o.drawImage(img, (ox - w / 2 + 150 - BOX.x) * k, (oy - h / 2 + 180 - BOX.y) * k, w * k, h * k);
    st.face = out.toDataURL('image/jpeg', .88); try { sessionStorage.setItem('face', st.face); } catch (e) { }
    stopCam(); close($('#cropper'));
    if (!$('#studio').hidden) $('#tryBtn').onclick();
  };

  // small public API for assets/js/extras.js (wishlist, compare, quiz, filters ...)
  window.VESTIA = { st, $, $$, esc, t, pname, gname, tname, tag, money, pic, oimg, mkCard, openStudio, toast, renderGrid: () => renderGrid(true), open, close, selectIdx, sizesOf: p => SIZE_BY_TYPE[p.type] || SIZES[p.gender] };

  // ---------- boot ----------
  applyLang();
  (async () => {
    try { st.products = await (await fetch('api?action=products')).json(); if (!Array.isArray(st.products)) throw 0; }
    catch (e) { $('#grid').innerHTML = '<p class="empty">' + esc(t('empty.load')) + '</p>'; return; }
    try {
      (await (await fetch('api?action=types')).json()).forEach(x => { I18N.en['type.' + x.key] = x.en; I18N.bn['type.' + x.key] = x.bn || x.en; if (x.sizes.length) SIZE_BY_TYPE[x.key] = x.sizes; else delete SIZE_BY_TYPE[x.key]; });
    } catch (e) { }
    st.products.forEach(p => { if (p.bn) BN_NAMES[p.name] = p.bn; });
    try { st.cfg = await (await fetch('api?action=config')).json(); } catch (e) { st.cfg = {}; }
    try { GUIDE = await (await fetch('api?action=sizeguide')).json(); } catch (e) { }
    if (st.cfg.wa) { const w = $('#social .wa'); if (w) w.href = 'https://wa.me/' + st.cfg.wa; }
    renderHome(); renderGrid(); renderCart(); loadHomeReviews();
    { const qp = new URLSearchParams(location.search).get('q'); if (qp) { setQ(qp); setTimeout(() => $('#shop').scrollIntoView(), 80); } }
    { const pr = window.VESTIA_PRESET; if (pr) { st.gender = pr.g; $$('#pills button').forEach(x => x.classList.toggle('on', x.dataset.g === pr.g)); renderGrid(); if (!/^#p=/.test(location.hash)) { const go = () => setTimeout(() => $('#shop').scrollIntoView(), 80); document.readyState === 'complete' ? go() : addEventListener('load', go); }; } }
    const m = location.hash.match(/^#p=(\d+)$/); const dp = m && st.products.find(p => p.id === +m[1]); if (dp) openStudio(dp);
    window.VESTIA.ready = true; document.dispatchEvent(new Event('vestia:ready'));
  })();
})();

