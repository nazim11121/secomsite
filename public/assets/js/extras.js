// VESTIA storefront extras: wishlist, compare, filters, quiz, recently viewed, sticky bar, looks history.
// Works on top of the public API that app.js exposes as window.VESTIA.
(function () {
  const init = () => {
    const V = window.VESTIA, { st, $, $$, esc, t, pname, gname, tname, money, pic, openStudio, toast, open, close } = V;
    const lang = () => (document.documentElement.lang === 'bn' ? 'bn' : 'en');
    const TXE = {
      en: {
        wish: 'Wishlist', wishEmpty: 'Nothing saved yet. Tap the ♡ on any product.', view: 'View', del: 'Remove', added: 'Saved to wishlist', removed: 'Removed from wishlist'
      },
      bn: {
        wish: 'পছন্দের তালিকা', wishEmpty: 'এখনও কিছু সেভ করা হয়নি। যেকোনো পণ্যের ♡ চাপুন।', view: 'দেখুন', del: 'বাদ দিন', added: 'পছন্দের তালিকায় সেভ হয়েছে', removed: 'তালিকা থেকে সরানো হয়েছে'
      }
    };
    const X = k => TXE[lang()][k] || TXE.en[k] || k;
    const store = {
      get: (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null || v === undefined ? d : v; } catch (e) { return d; } },
      set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
    };
    const byId = id => st.products.find(p => p.id === +id);
    const on = (el, ev, fn) => el && el.addEventListener(ev, fn);
    const langHooks = []; const onLang = fn => langHooks.push(fn);
    new MutationObserver(() => langHooks.forEach(f => f())).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

    // ================= 1. Wishlist =================
    let wish = store.get('wish', []).filter(id => byId(id));
    const inWish = id => wish.includes(+id);
    function paintHearts() {
      $$('.heart').forEach(h => { const w = inWish(h.dataset.id); h.classList.toggle('on', w); h.textContent = w ? '♥' : '♡'; });
      const c = $('#wishCount'); if (c) { c.textContent = wish.length; c.hidden = !wish.length; }
    }
    function toggleWish(id) {
      id = +id; const had = inWish(id);
      wish = had ? wish.filter(x => x !== id) : [id, ...wish]; store.set('wish', wish);
      toast(had ? X('removed') : X('added')); paintHearts(); renderWish();
    }
    // nav button + drawer
    $('#cartBtn').insertAdjacentHTML('beforebegin', '<button class="icon wish-btn" id="wishBtn" aria-label="Wishlist">♡<b id="wishCount" hidden>0</b></button>');
    document.body.insertAdjacentHTML('beforeend',
      '<aside class="drawer" id="wishDrawer" hidden><div class="drawer-box"><div class="drawer-head"><h3 id="wishTitle"></h3><button class="close static" data-wclose>✕</button></div><div id="wishItems"></div></div></aside>');
    function renderWish() {
      $('#wishTitle').textContent = X('wish'); $('#wishBtn').setAttribute('aria-label', X('wish'));
      const box = $('#wishItems'); const items = wish.map(byId).filter(Boolean);
      box.innerHTML = items.length ? items.map(p => '<div class="wi" data-id="' + p.id + '">' + pic(p) +
        '<div class="wi-t"><b>' + esc(pname(p)) + '</b><span class="muted">' + esc(gname(p.gender)) + ' · ' + esc(tname(p.type)) + '</span><b>' + money(p.price) + '</b></div>' +
        '<div class="wi-a"><button class="btn mini" data-wview>' + esc(X('view')) + '</button><button class="icon sm" data-wdel aria-label="' + esc(X('del')) + '">✕</button></div></div>').join('') :
        '<p class="muted">' + esc(X('wishEmpty')) + '</p>';
    }
    on($('#wishBtn'), 'click', () => { renderWish(); open($('#wishDrawer')); });
    on($('#wishDrawer'), 'click', e => {
      if (e.target.id === 'wishDrawer' || e.target.closest('[data-wclose]')) return close($('#wishDrawer'));
      const row = e.target.closest('.wi'); if (!row) return;
      if (e.target.closest('[data-wdel]')) return toggleWish(row.dataset.id);
      if (e.target.closest('[data-wview]')) { close($('#wishDrawer')); openStudio(byId(row.dataset.id)); }
    });
    // product modal heart (next to the price)
    $('#spPrice').insertAdjacentHTML('afterend', '<button type="button" class="heart mheart" id="mHeart" aria-label="Wishlist">♡</button>');
    function syncModalHeart() { const h = $('#mHeart'); if (!h || !st.cur) return; h.dataset.id = st.cur.id; paintHearts(); }
    new MutationObserver(syncModalHeart).observe($('#spName'), { childList: true, characterData: true, subtree: true });
    // click on any heart (capture phase so the card's own click handler does not also open the product)
    document.addEventListener('click', e => {
      const h = e.target.closest('.heart'); if (!h) return;
      e.preventDefault(); e.stopPropagation(); toggleWish(h.dataset.id);
    }, true);
    // keep hearts in sync whenever cards are re-rendered
    ['#grid', '#featGrid'].forEach(s => { const el = $(s); if (el) new MutationObserver(paintHearts).observe(el, { childList: true }); });
    paintHearts(); renderWish();
    onLang(renderWish);

    // ================= 2. Filters & sort =================
    Object.assign(TXE.en, { fKind: 'Kind', fAll: 'All', fPrice: 'Up to', fTag: 'Tag', fSaved: '♡ Saved only', fClear: 'Clear filters', fShow: '{n} products' });
    Object.assign(TXE.bn, { fKind: 'ধরন', fAll: 'সব', fPrice: 'সর্বোচ্চ দাম', fTag: 'ট্যাগ', fSaved: '♡ শুধু পছন্দের', fClear: 'ফিল্টার মুছুন', fShow: '{n}টি পণ্য' });
    const maxP = Math.max(10, Math.ceil(Math.max(...st.products.map(p => p.price)) / 10) * 10);
    const F = { kind: '', tag: '', saved: false, max: maxP };
    $('.shop-head').insertAdjacentHTML('afterend',
      '<div class="filters" id="filters"><div class="fgroup"><span class="fl" id="flKind"></span><div class="chips" id="fKinds"></div></div>' +
      '<div class="fgroup"><span class="fl" id="flTag"></span><div class="chips" id="fTags"></div></div>' +
      '<div class="fgroup"><label class="fl" for="fPrice" id="flPrice"></label><input type="range" id="fPrice" min="10" max="' + maxP + '" step="5" value="' + maxP + '"><b id="fPriceV"></b></div>' +
      '<div class="fgroup"><button class="chip" id="fSaved"></button><button class="chip clear" id="fClear"></button><span class="muted" id="fCount"></span></div></div>');
    const kinds = [...new Set(st.products.map(p => p.type))], tags = ['New', 'Bestseller', 'Premium', 'Sale'].filter(x => st.products.some(p => p.tag === x));
    const chip = (v, label, active, attr) => '<button class="chip' + (active ? ' on' : '') + '" data-' + attr + '="' + esc(v) + '">' + esc(label) + '</button>';
    function paintFilters() {
      $('#flKind').textContent = X('fKind'); $('#flTag').textContent = X('fTag'); $('#flPrice').textContent = X('fPrice');
      $('#fKinds').innerHTML = chip('', X('fAll'), !F.kind, 'k') + kinds.map(k => chip(k, tname(k), F.kind === k, 'k')).join('');
      $('#fTags').innerHTML = chip('', X('fAll'), !F.tag, 'g') + tags.map(g => chip(g, V.tag(g), F.tag === g, 'g')).join('');
      $('#fPriceV').textContent = money(F.max); $('#fSaved').textContent = X('fSaved'); $('#fSaved').classList.toggle('on', F.saved); $('#fClear').textContent = X('fClear');
      const dirty = F.kind || F.tag || F.saved || F.max < maxP; $('#fClear').hidden = !dirty;
      updateCount();
    }
    function updateCount() { $('#fCount').textContent = X('fShow').replace('{n}', st.total != null ? st.total : $$('#grid .card').length); }
    function applyFilter() {
      st.pass = p => (!F.kind || p.type === F.kind) && (!F.tag || p.tag === F.tag) && p.price <= F.max && (!F.saved || inWish(p.id)); st.passV = (st.passV || 0) + 1;
      V.renderGrid(); paintFilters();
    }
    on($('#filters'), 'click', e => {
      const k = e.target.closest('[data-k]'), g = e.target.closest('[data-g]');
      if (k) { F.kind = k.dataset.k; applyFilter(); }
      else if (g) { F.tag = g.dataset.g; applyFilter(); }
      else if (e.target.closest('#fSaved')) { F.saved = !F.saved; applyFilter(); }
      else if (e.target.closest('#fClear')) { F.kind = ''; F.tag = ''; F.saved = false; F.max = maxP; $('#fPrice').value = maxP; applyFilter(); }
    });
    on($('#fPrice'), 'input', e => { F.max = +e.target.value; applyFilter(); });
    new MutationObserver(updateCount).observe($('#grid'), { childList: true });
    onLang(paintFilters); paintFilters();
    // footer department links filter in place (no page change), exactly like the top menu; real hrefs stay for search engines
    on($('#seoLinks'), 'click', e => {
      const a = e.target.closest('a'); if (!a || !$('#shop').offsetParent) return; const m = (a.getAttribute('href') || '').match(/^[/](?:bn[/])?(women|men|kids)(?:[/]([a-z0-9_-]+))?$/); if (!m) return;
      e.preventDefault(); const pb = $('#pills button[data-g="' + m[1] + '"]'); if (pb) pb.click(); F.kind = m[2] && kinds.includes(m[2]) ? m[2] : ''; applyFilter();
      $('#shop').scrollIntoView({ behavior: 'smooth' });
    });
    { const pk = window.VESTIA_PRESET && window.VESTIA_PRESET.t; if (pk && kinds.includes(pk)) { F.kind = pk; applyFilter(); } } // /women/saree opens with that kind chip selected

    // ================= 3. Product photo gallery =================
    $('#photoFrame').insertAdjacentHTML('afterend', '<div class="pgal" id="pgal" hidden></div>');
    let gIdx = 0;
    const gList = () => (st.cur ? [st.cur.img, ...(st.cur.imgs || [])].filter(Boolean) : []);
    function paintGal() {
      const l = gList(), box = $('#pgal'); box.hidden = l.length < 2;
      box.innerHTML = l.length < 2 ? '' : l.map((src, k) => '<button type="button" class="gt' + (k === gIdx ? ' on' : '') + '" data-k="' + k + '"><img src="' + V.oimg(src, 256) + '" alt=""></button>').join('');
    }
    function showGal(i) {
      const l = gList(); if (l.length < 2) return; gIdx = (i + l.length) % l.length;
      if (st.result) $('#stBack').click();
      const im = $('#photoFrame img.big'); if (im) { im.removeAttribute('srcset'); im.src = V.oimg(l[gIdx], 828); }
      paintGal();
    }
    on($('#pgal'), 'click', e => { const b = e.target.closest('.gt'); if (b) showGal(+b.dataset.k); });
    new MutationObserver(() => { gIdx = 0; paintGal(); }).observe($('#spName'), { childList: true, characterData: true, subtree: true });
    if (st.cur) { paintGal(); syncModalHeart(); } // product already open from a #p=ID link
    { // swipe left/right on the photo (only when not zoomed in)
      let x0 = null, y0 = 0; const fr = $('#photoFrame');
      fr.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
      fr.addEventListener('touchend', e => {
        if (x0 === null || gList().length < 2) return; const im = $('#photoFrame img.big'); if (im && im.style.transform) { x0 = null; return; }
        const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
        if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) showGal(gIdx + (dx < 0 ? 1 : -1)); x0 = null;
      });
    }

    // ================= 4. Style quiz =================
    Object.assign(TXE.en, {
      quizBtn: '✨ Find my style', qTitle: 'Find my style', qWho: 'Who is it for?', qOcc: 'What is the occasion?', qBud: 'Your budget?',
      women: 'Women', men: 'Men', kids: 'Kids', everyday: 'Everyday', office: 'Office', party: 'Party', wedding: 'Wedding', eid: 'Eid / Festive',
      b1: 'Under $50', b2: '$50 – $100', b3: '$100 and up', b0: 'Any budget', qBack: '← Back', qRes: 'Picked for you', qNear: 'No exact match in that budget, so these are the closest picks.',
      qAgain: 'Start over', qShop: 'See the whole collection', qNone: 'Nothing to show for this choice yet.', step: 'Step {n} of 3'
    });
    Object.assign(TXE.bn, {
      quizBtn: '✨ আমার স্টাইল খুঁজুন', qTitle: 'আমার স্টাইল খুঁজুন', qWho: 'কার জন্য?', qOcc: 'কোন উপলক্ষে?', qBud: 'বাজেট কত?',
      women: 'মহিলা', men: 'পুরুষ', kids: 'শিশু', everyday: 'প্রতিদিনের', office: 'অফিস', party: 'পার্টি', wedding: 'বিয়ে', eid: 'ঈদ / উৎসব',
      b1: '$৫০ এর নিচে', b2: '$৫০ – $১০০', b3: '$১০০ এর বেশি', b0: 'যেকোনো বাজেট', qBack: '← পিছনে', qRes: 'আপনার জন্য বাছাই', qNear: 'এই বাজেটে হুবহু মিল নেই, তাই সবচেয়ে কাছের পণ্যগুলো দেখানো হলো।',
      qAgain: 'আবার শুরু করুন', qShop: 'পুরো কালেকশন দেখুন', qNone: 'এই পছন্দে এখনও কিছু নেই।', step: 'ধাপ {n} / ৩'
    });
    // how well each kind of product suits each occasion (0 = not at all). Heuristic, edit freely.
    const OCC = {
      everyday: { tshirt: 3, shirt: 2, frock: 2, dress: 1 },
      office: { shirt: 3, suit: 3, threepiece: 2, dress: 2 },
      party: { dress: 3, frock: 3, saree: 2, suit: 2, threepiece: 1, bag: 1 },
      wedding: { saree: 3, threepiece: 3, suit: 3, panjabi: 3, frock: 2, dress: 1, bag: 1 },
      eid: { panjabi: 3, threepiece: 3, burkha: 3, saree: 2, frock: 2, shirt: 1 }
    };
    const BUD = { b1: [0, 50], b2: [50, 100], b3: [100, 1e9], b0: [0, 1e9] };
    const Q = { who: '', occ: '', bud: '' };
    $('.hero .cta').insertAdjacentHTML('beforeend', '<button type="button" class="btn ghost" id="quizBtn"></button>');
    $('#studio').insertAdjacentHTML('beforebegin', '<div class="modal" id="quiz" hidden><div class="crop-box quiz-box"><button type="button" class="close" data-qclose>✕</button><div id="quizBody"></div></div></div>');
    const opt = (key, label, group) => '<button type="button" class="qopt" data-q="' + group + '" data-v="' + key + '">' + esc(label) + '</button>';
    function quizStep() {
      const b = $('#quizBody'), step = !Q.who ? 1 : !Q.occ ? 2 : !Q.bud ? 3 : 4;
      const dots = n => '<div class="qdots">' + [1, 2, 3].map(i => '<i class="' + (i <= n ? 'on' : '') + '"></i>').join('') + '</div>';
      if (step === 1) b.innerHTML = '<h3>' + esc(X('qTitle')) + '</h3>' + dots(1) + '<p class="muted">' + esc(X('step').replace('{n}', 1)) + '</p><h4>' + esc(X('qWho')) + '</h4><div class="qopts">' + ['women', 'men', 'kids'].map(k => opt(k, X(k), 'who')).join('') + '</div>';
      else if (step === 2) b.innerHTML = '<h3>' + esc(X('qTitle')) + '</h3>' + dots(2) + '<p class="muted">' + esc(X('step').replace('{n}', 2)) + '</p><h4>' + esc(X('qOcc')) + '</h4><div class="qopts">' + Object.keys(OCC).map(k => opt(k, X(k), 'occ')).join('') + '</div><button type="button" class="linkbtn" data-qback>' + esc(X('qBack')) + '</button>';
      else if (step === 3) b.innerHTML = '<h3>' + esc(X('qTitle')) + '</h3>' + dots(3) + '<p class="muted">' + esc(X('step').replace('{n}', 3)) + '</p><h4>' + esc(X('qBud')) + '</h4><div class="qopts">' + ['b1', 'b2', 'b3', 'b0'].map(k => opt(k, X(k), 'bud')).join('') + '</div><button type="button" class="linkbtn" data-qback>' + esc(X('qBack')) + '</button>';
      else quizResult(b);
      $('#quizBtn').textContent = X('quizBtn');
    }
    function quizResult(b) {
      const aff = OCC[Q.occ] || {}, [lo, hi] = BUD[Q.bud] || BUD.b0;
      const pool = st.products.filter(p => p.gender === Q.who && p.img);
      let inBud = pool.filter(p => p.price >= lo && p.price < hi), near = false;
      let list = inBud.filter(p => (aff[p.type] || 0) > 0);
      if (list.length < 3) { // relax: keep the occasion, take the closest prices
        near = true; const mid = (lo + Math.min(hi, lo + 100)) / 2;
        list = pool.filter(p => (aff[p.type] || 0) > 0).sort((x, y) => Math.abs(x.price - mid) - Math.abs(y.price - mid)).slice(0, 6);
      }
      const score = p => (aff[p.type] || 0) + (p.tag === 'Bestseller' ? 1 : p.tag === 'New' ? .5 : 0) + (p.ra || 0) / 5;
      list = [...list].sort((x, y) => score(y) - score(x)).slice(0, 6);
      b.innerHTML = '<h3>' + esc(X('qRes')) + '</h3><p class="muted">' + esc(X(Q.who)) + ' · ' + esc(X(Q.occ)) + ' · ' + esc(X(Q.bud)) + '</p>' +
        (near && list.length ? '<p class="hint">' + esc(X('qNear')) + '</p>' : '') +
        (list.length ? '<div class="grid qgrid" id="qGrid"></div>' : '<p class="muted">' + esc(X('qNone')) + '</p>') +
        '<div class="qfoot"><button type="button" class="btn ghost" data-qagain>' + esc(X('qAgain')) + '</button><button type="button" class="btn primary" data-qshop>' + esc(X('qShop')) + '</button></div>';
      const g = $('#qGrid'); if (g) list.forEach(p => g.append(V.mkCard(p)));
      paintHearts();
    }
    on($('#quizBtn'), 'click', () => { Q.who = Q.occ = Q.bud = ''; quizStep(); open($('#quiz')); });
    on($('#quiz'), 'click', e => {
      if (e.target.id === 'quiz' || e.target.closest('[data-qclose]')) return close($('#quiz'));
      const o = e.target.closest('.qopt'); if (o) { Q[o.dataset.q] = o.dataset.v; return quizStep(); }
      if (e.target.closest('[data-qback]')) { if (Q.occ) Q.occ = ''; else Q.who = ''; Q.bud = ''; return quizStep(); }
      if (e.target.closest('[data-qagain]')) { Q.who = Q.occ = Q.bud = ''; return quizStep(); }
      if (e.target.closest('[data-qshop]')) { close($('#quiz')); const sec = $('#shop'); sec && sec.scrollIntoView({ behavior: 'smooth' }); }
    });
    onLang(() => { $('#quizBtn').textContent = X('quizBtn'); if (!$('#quiz').hidden) quizStep(); });
    $('#quizBtn').textContent = X('quizBtn');

    // ================= 5. Motion: image skeleton + scroll reveal =================
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.documentElement.classList.add('js-fx');
      const done = i => i.classList.add('ld');
      document.addEventListener('load', e => { if (e.target.tagName === 'IMG') done(e.target); }, true);
      document.addEventListener('error', e => { if (e.target.tagName === 'IMG') done(e.target); }, true);
      const sweep = () => document.querySelectorAll('img:not(.ld)').forEach(i => { if (i.complete) done(i); });
      const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -6% 0px', threshold: 0.05 }) : null;
      const SEL = '#grid .card, #featGrid .card, .cat, .how .steps > div, .shop > h2, .arrivals > h2, .how > h2, .filters';
      let n = 0;
      const arm = () => {
        sweep(); if (!io) return;
        document.querySelectorAll(SEL).forEach(el => { if (el.dataset.rv) return; el.dataset.rv = '1'; el.classList.add('rv'); el.style.setProperty('--d', (n++ % 8) * 45 + 'ms'); io.observe(el); });
      };
      let raf = 0; const soon = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(arm); };
      ['#grid', '#featGrid', '#arrStage', '#quizBody', '#wishItems', '#cats'].forEach(q => { const el = $(q); if (el) new MutationObserver(soon).observe(el, { childList: true, subtree: true }); });
      arm();
    }

    // ================= 6. Sticky add-to-cart bar (mobile) + free-delivery progress =================
    Object.assign(TXE.en, { sbAdd: 'Add to cart', fdMore: 'Add {x} more for free delivery', fdDone: '🎉 You get free delivery!' });
    Object.assign(TXE.bn, { sbAdd: 'কার্টে যোগ করুন', fdMore: 'ফ্রি ডেলিভারির জন্য আর {x} যোগ করুন', fdDone: '🎉 আপনি ফ্রি ডেলিভারি পাচ্ছেন!' });
    $('#studio .studio-panel').insertAdjacentHTML('beforeend', '<div class="stickybar" id="stickyBar" hidden><b id="sbPrice"></b><button type="button" class="btn primary" id="sbAdd"></button></div>');
    function syncSticky() { if (st.cur) $('#sbPrice').textContent = money(st.cur.price); $('#sbAdd').textContent = X('sbAdd'); }
    on($('#sbAdd'), 'click', () => { if (!st.size) $('#sizes').scrollIntoView({ block: 'center', behavior: 'smooth' }); $('#addCart').click(); });
    new MutationObserver(syncSticky).observe($('#spName'), { childList: true, characterData: true, subtree: true });
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { $('#stickyBar').hidden = es[0].isIntersecting || $('#studio').hidden; }).observe($('#addCart'));
    new MutationObserver(() => { if ($('#studio').hidden) $('#stickyBar').hidden = true; }).observe($('#studio'), { attributes: true, attributeFilter: ['hidden'] });
    onLang(syncSticky); syncSticky();
    // free delivery progress in the cart drawer (only when FREE_DELIVERY_OVER is set on the server)
    if (st.cfg && st.cfg.freeOver > 0) {
      $('#cart .drawer-foot').insertAdjacentHTML('afterbegin', '<div class="fd" id="freeBar"><span id="fdTxt"></span><div class="fdbar"><i id="fdFill"></i></div></div>');
      const paintFree = () => {
        const total = st.cart.reduce((a, it) => { const p = byId(it.id); return a + (p ? p.price * it.qty : 0); }, 0), over = st.cfg.freeOver;
        $('#freeBar').hidden = !st.cart.length; $('#fdFill').style.width = Math.min(100, (total / over) * 100) + '%';
        $('#fdTxt').textContent = total >= over ? X('fdDone') : X('fdMore').replace('{x}', money(over - total));
      };
      new MutationObserver(paintFree).observe($('#cartTotal'), { childList: true, characterData: true, subtree: true });
      onLang(paintFree); paintFree();
    }

    // ================= 7. Recently viewed + "goes well with" =================
    Object.assign(TXE.en, { recent: 'Recently viewed', pairWith: 'Goes well with', pairLike: 'You may also like' });
    Object.assign(TXE.bn, { recent: 'সম্প্রতি দেখেছেন', pairWith: 'এর সাথে মানানসই', pairLike: 'আপনার আরও ভালো লাগতে পারে' });
    const pcard = p => '<button type="button" class="pc" data-id="' + p.id + '">' + pic(p) + '<span>' + esc(pname(p)) + '</span><b>' + money(p.price) + '</b></button>';
    // recently viewed row on the home page
    $('#how').insertAdjacentHTML('beforebegin', '<section class="shop recent" id="recent" hidden><h2 id="recentH"></h2><div class="prow" id="rRow"></div></section>');
    let recent = store.get('recent', []).filter(id => byId(id));
    function renderRecent() {
      const l = recent.map(byId).filter(Boolean); $('#recent').hidden = !l.length;
      $('#recentH').textContent = X('recent'); $('#rRow').innerHTML = l.map(pcard).join('');
    }
    function pushRecent() { if (!st.cur) return; recent = [st.cur.id, ...recent.filter(x => x !== st.cur.id)].slice(0, 12); store.set('recent', recent); renderRecent(); }
    // complementary product kinds (heuristic, edit freely)
    const COMP = { saree: ['bag'], threepiece: ['bag'], dress: ['bag'], burkha: ['bag'], suit: ['bag', 'shirt'], frock: [], bag: ['saree', 'threepiece', 'dress', 'burkha'], shirt: ['suit', 'tshirt'], tshirt: ['shirt'], panjabi: ['shirt'] };
    $('#revH').insertAdjacentHTML('beforebegin', '<div id="pair" hidden><h4 id="pairH"></h4><div class="prow" id="pairRow"></div></div>');
    function renderPair() {
      const c = st.cur; if (!c) return;
      const rank = (a, b) => (b.ra - a.ra) || (b.rc - a.rc);
      let list = st.products.filter(p => p.id !== c.id && p.gender === c.gender && p.img && (COMP[c.type] || []).includes(p.type)).sort(rank).slice(0, 4), comp = true;
      if (list.length < 2) { comp = false; list = st.products.filter(p => p.id !== c.id && p.gender === c.gender && p.type === c.type && p.img).sort((a, b) => Math.abs(a.price - c.price) - Math.abs(b.price - c.price)).slice(0, 4); }
      $('#pair').hidden = !list.length; $('#pairH').textContent = X(comp ? 'pairWith' : 'pairLike'); $('#pairRow').innerHTML = list.map(pcard).join('');
    }
    on($('#pairRow'), 'click', e => { const b = e.target.closest('.pc'); if (b) { openStudio(byId(b.dataset.id)); $('#studio .studio-box').scrollTo({ top: 0 }); } });
    on($('#rRow'), 'click', e => { const b = e.target.closest('.pc'); if (b) openStudio(byId(b.dataset.id)); });
    new MutationObserver(() => { pushRecent(); renderPair(); }).observe($('#spName'), { childList: true, characterData: true, subtree: true });
    if (st.cur) { pushRecent(); renderPair(); }
    onLang(() => { renderRecent(); renderPair(); });
    renderRecent();

    // ================= 8. Compare (up to 3 products) =================
    Object.assign(TXE.en, {
      cmp: 'Compare', cmpMax: 'You can compare up to 3 products', cmpClear: 'Clear', cmpTitle: 'Compare products', cmpNeed: 'Pick at least 2 products to compare.',
      rPrice: 'Price', rFor: 'For', rKind: 'Kind', rTag: 'Tag', rRating: 'Rating', rSizes: 'Sizes', rOpen: 'View', noRating: 'No reviews yet'
    });
    Object.assign(TXE.bn, {
      cmp: 'তুলনা', cmpMax: 'সর্বোচ্চ ৩টি পণ্য তুলনা করা যায়', cmpClear: 'মুছুন', cmpTitle: 'পণ্য তুলনা', cmpNeed: 'তুলনার জন্য অন্তত ২টি পণ্য বাছুন।',
      rPrice: 'দাম', rFor: 'কাদের জন্য', rKind: 'ধরন', rTag: 'ট্যাগ', rRating: 'রেটিং', rSizes: 'সাইজ', rOpen: 'দেখুন', noRating: 'এখনও রিভিউ নেই'
    });
    let cmp = store.get('cmp', []).filter(id => byId(id)).slice(0, 3);
    document.body.insertAdjacentHTML('beforeend', '<div class="cmpbar" id="cmpBar" hidden><div class="cmpth" id="cmpTh"></div><button type="button" class="btn primary mini" id="cmpGo"></button><button type="button" class="btn ghost mini" id="cmpClr"></button></div>');
    $('#studio').insertAdjacentHTML('beforebegin', '<div class="modal" id="cmpModal" hidden><div class="crop-box cmp-box"><button type="button" class="close" data-cclose>✕</button><h3 id="cmpH"></h3><div class="cmpwrap" id="cmpBody"></div></div></div>');
    function paintCmp() {
      $$('.cmpb').forEach(b => { const o = cmp.includes(+b.dataset.id); b.classList.toggle('on', o); b.setAttribute('aria-pressed', o); });
      const items = cmp.map(byId).filter(Boolean); $('#cmpBar').hidden = !items.length;
      $('#cmpTh').innerHTML = items.map(p => '<img src="' + V.oimg(p.img, 256) + '" alt="' + esc(pname(p)) + '">').join('');
      $('#cmpGo').textContent = X('cmp') + ' (' + items.length + ')'; $('#cmpClr').textContent = X('cmpClear');
    }
    function toggleCmp(id) {
      id = +id;
      if (cmp.includes(id)) cmp = cmp.filter(x => x !== id);
      else if (cmp.length >= 3) return toast(X('cmpMax'));
      else cmp = [...cmp, id];
      store.set('cmp', cmp); paintCmp();
    }
    document.addEventListener('click', e => { const b = e.target.closest('.cmpb'); if (!b) return; e.preventDefault(); e.stopPropagation(); toggleCmp(b.dataset.id); }, true);
    ['#grid', '#featGrid', '#quizBody'].forEach(q => { const el = $(q); if (el) new MutationObserver(paintCmp).observe(el, { childList: true, subtree: true }); });
    function showCmp() {
      const items = cmp.map(byId).filter(Boolean);
      $('#cmpH').textContent = X('cmpTitle');
      if (items.length < 2) { $('#cmpBody').innerHTML = '<p class="muted">' + esc(X('cmpNeed')) + '</p>'; return open($('#cmpModal')); }
      const minP = Math.min(...items.map(p => p.price)), maxR = Math.max(...items.map(p => p.ra || 0));
      const row = (label, fn) => '<tr><th>' + esc(X(label)) + '</th>' + items.map(p => '<td>' + fn(p) + '</td>').join('') + '</tr>';
      $('#cmpBody').innerHTML = '<table class="cmpt"><tbody>' +
        '<tr><th></th>' + items.map(p => '<td class="cmph" data-id="' + p.id + '">' + pic(p) + '<b>' + esc(pname(p)) + '</b><button type="button" class="btn mini" data-cview="' + p.id + '">' + esc(X('rOpen')) + '</button> <button type="button" class="linkbtn" data-cdrop="' + p.id + '">✕</button></td>').join('') + '</tr>' +
        row('rPrice', p => '<b class="' + (p.price === minP ? 'best' : '') + '">' + money(p.price) + '</b>') +
        row('rFor', p => esc(gname(p.gender))) + row('rKind', p => esc(tname(p.type))) +
        row('rTag', p => (p.tag ? esc(V.tag(p.tag)) : '—')) +
        row('rRating', p => (p.rc > 0 ? '<span class="' + (p.ra === maxR && maxR > 0 ? 'best' : '') + '">★ ' + p.ra + ' (' + p.rc + ')</span>' : '<span class="muted">' + esc(X('noRating')) + '</span>')) +
        row('rSizes', p => esc((V.sizesOf(p) || []).map(z => (z === 'Free' ? t('size.free') : z)).join(', '))) +
        '</tbody></table>';
      open($('#cmpModal'));
    }
    on($('#cmpGo'), 'click', showCmp);
    on($('#cmpClr'), 'click', () => { cmp = []; store.set('cmp', cmp); paintCmp(); });
    on($('#cmpModal'), 'click', e => {
      if (e.target.id === 'cmpModal' || e.target.closest('[data-cclose]')) return close($('#cmpModal'));
      const v = e.target.closest('[data-cview]'); if (v) { close($('#cmpModal')); return openStudio(byId(v.dataset.cview)); }
      const d = e.target.closest('[data-cdrop]'); if (d) { toggleCmp(d.dataset.cdrop); if (cmp.length < 2) close($('#cmpModal')); else showCmp(); }
    });
    onLang(() => { paintCmp(); if (!$('#cmpModal').hidden) showCmp(); });
    paintCmp();

    // ================= 9. Share try-on look + 10. My looks (history in this browser) =================
    Object.assign(TXE.en, {
      shareText: 'My look from VESTIA', shareSaved: 'Picture saved. Attach it in WhatsApp or Facebook.', looks: 'My looks',
      looksNote: 'Your try-on pictures are saved only in this browser (last 12).', looksEmpty: 'No looks yet. Try an outfit on with your face.', looksClear: 'Clear all',
      lkDl: '⬇ Download', lkShare: '📤 Share', lkDel: 'Delete', lkProd: 'View product'
    });
    Object.assign(TXE.bn, {
      shareText: 'VESTIA থেকে আমার লুক', shareSaved: 'ছবি সেভ হয়েছে। WhatsApp বা Facebook-এ যুক্ত করে পাঠান।', looks: 'আমার লুক',
      looksNote: 'আপনার ট্রাই-অন ছবি শুধু এই ব্রাউজারে সেভ থাকে (শেষ ১২টি)।', looksEmpty: 'এখনও কোনো লুক নেই। নিজের মুখ দিয়ে কোনো পোশাক পরে দেখুন।', looksClear: 'সব মুছুন',
      lkDl: '⬇ ডাউনলোড', lkShare: '📤 শেয়ার', lkDel: 'মুছুন', lkProd: 'পণ্য দেখুন'
    });
    const L = window.VLooks, prodUrl = id => location.origin + '/p/' + id;
    on($('#stShare'), 'click', async () => { if (!st.result || !st.cur) return; const r = await L.share(st.result, X('shareText') + ' ' + prodUrl(st.cur.id)); if (r === 'downloaded') toast(X('shareSaved')); });
    document.addEventListener('vestia:look', e => { if (e.detail && e.detail.src) L.add(e.detail.id, e.detail.src); });
    $('#wishBtn').insertAdjacentHTML('beforebegin', '<button class="icon looks-btn" id="looksBtn" aria-label="My looks">🖼<b id="looksCount" hidden>0</b></button>');
    document.body.insertAdjacentHTML('beforeend', '<aside class="drawer" id="looksDrawer" hidden><div class="drawer-box"><div class="drawer-head"><h3 id="looksTitle"></h3><button class="close static" data-lclose>✕</button></div><p class="muted" id="looksNote"></p><div class="lookgrid" id="lookGrid"></div><button class="btn ghost sm" id="looksClr" hidden></button></div></aside>');
    $('#studio').insertAdjacentHTML('beforebegin', '<div class="modal" id="lookView" hidden><div class="crop-box lv-box"><button type="button" class="close" data-vclose>✕</button><img id="lvImg" alt=""><div class="lv-btns"><a class="btn ghost sm" id="lvDl" download="my-vestia-look.jpg"></a><button type="button" class="btn ghost sm" id="lvShare"></button><button type="button" class="btn ghost sm" id="lvProd"></button><button type="button" class="btn ghost sm" id="lvDel"></button></div></div></div>');
    let curLook = null;
    function renderLooks() {
      const l = L.read(); const c = $('#looksCount'); c.textContent = l.length; c.hidden = !l.length;
      $('#looksTitle').textContent = X('looks'); $('#looksNote').textContent = l.length ? X('looksNote') : X('looksEmpty'); $('#looksClr').textContent = X('looksClear'); $('#looksClr').hidden = !l.length;
      $('#lookGrid').innerHTML = l.map(x => '<button type="button" data-t0="' + x.t + '"><img src="' + x.img + '" alt=""></button>').join('');
      $('#looksBtn').setAttribute('aria-label', X('looks')); $('#looksLink').textContent = '🖼 ' + X('looks');
    }
    function openLook(x) {
      curLook = x; $('#lvImg').src = x.img; $('#lvDl').href = x.img; $('#lvDl').textContent = X('lkDl'); $('#lvShare').textContent = X('lkShare');
      $('#lvProd').textContent = X('lkProd'); $('#lvProd').hidden = !byId(x.id); $('#lvDel').textContent = X('lkDel');
      close($('#looksDrawer')); open($('#lookView'));
    }
    $('#navlinks').insertAdjacentHTML('beforeend', '<a href="#" id="looksLink" class="only-m"></a>'); // phones: My looks lives in the menu
    const openLooks = () => { renderLooks(); open($('#looksDrawer')); };
    on($('#looksBtn'), 'click', openLooks);
    on($('#looksLink'), 'click', e => { e.preventDefault(); $('#navlinks').classList.remove('open'); openLooks(); });
    on($('#looksDrawer'), 'click', e => {
      if (e.target.id === 'looksDrawer' || e.target.closest('[data-lclose]')) return close($('#looksDrawer'));
      if (e.target.closest('#looksClr')) return L.clear();
      const b = e.target.closest('[data-t0]'); if (b) { const x = L.read().find(v => String(v.t) === b.dataset.t0); if (x) openLook(x); }
    });
    on($('#lookView'), 'click', async e => {
      if (e.target.id === 'lookView' || e.target.closest('[data-vclose]')) return close($('#lookView'));
      if (!curLook) return;
      if (e.target.closest('#lvShare')) { const r = await L.share(curLook.img, X('shareText') + (curLook.id ? ' ' + prodUrl(curLook.id) : '')); if (r === 'downloaded') toast(X('shareSaved')); }
      else if (e.target.closest('#lvProd')) { close($('#lookView')); openStudio(byId(curLook.id)); }
      else if (e.target.closest('#lvDel')) { L.remove(curLook.t); close($('#lookView')); }
    });
    document.addEventListener('vlooks:change', renderLooks);
    onLang(renderLooks); renderLooks();
  };
  if (window.VESTIA && window.VESTIA.ready) init(); else document.addEventListener('vestia:ready', init, { once: true });
})();
