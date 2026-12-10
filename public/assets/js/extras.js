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
    function updateCount() { $('#fCount').textContent = X('fShow').replace('{n}', $$('#grid .card').length); }
    function applyFilter() {
      st.pass = p => (!F.kind || p.type === F.kind) && (!F.tag || p.tag === F.tag) && p.price <= F.max && (!F.saved || inWish(p.id));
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

    // ================= 3. Product photo gallery =================
    $('#photoFrame').insertAdjacentHTML('afterend', '<div class="pgal" id="pgal" hidden></div>');
    let gIdx = 0;
    const gList = () => (st.cur ? [st.cur.img, ...(st.cur.imgs || [])].filter(Boolean) : []);
    function paintGal() {
      const l = gList(), box = $('#pgal'); box.hidden = l.length < 2;
      box.innerHTML = l.length < 2 ? '' : l.map((src, k) => '<button type="button" class="gt' + (k === gIdx ? ' on' : '') + '" data-k="' + k + '"><img src="/' + esc(src) + '" alt=""></button>').join('');
    }
    function showGal(i) {
      const l = gList(); if (l.length < 2) return; gIdx = (i + l.length) % l.length;
      if (st.result) $('#stBack').click();
      const im = $('#photoFrame img.big'); if (im) im.src = l[gIdx];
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
  };
  if (window.VESTIA && window.VESTIA.ready) init(); else document.addEventListener('vestia:ready', init, { once: true });
})();
