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
    // re-translate on language switch
    new MutationObserver(() => { renderWish(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  };
  if (window.VESTIA && window.VESTIA.ready) init(); else document.addEventListener('vestia:ready', init, { once: true });
})();
