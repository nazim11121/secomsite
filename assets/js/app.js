(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const money = n => '$' + n.toFixed(0);
  const SIZES = { kids: ['2-3Y', '4-5Y', '6-7Y', '8-9Y'], men: ['S', 'M', 'L', 'XL', 'XXL'], women: ['XS', 'S', 'M', 'L', 'XL'] };
  const TYPE = { saree: 'Saree', threepiece: 'Three-piece', dress: 'Dress', tshirt: 'T-shirt', shirt: 'Shirt', panjabi: 'Panjabi', suit: 'Suit', frock: 'Frock' };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const st = { products: [], gender: 'all', q: '', sort: '', cart: JSON.parse(localStorage.getItem('cart') || '[]'), cur: null, list: [], idx: 0, size: null, face: sessionStorage.getItem('face') || null, person: sessionStorage.getItem('person') || null, result: null, busy: false };

  const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };
  const open = el => { el.hidden = false; document.body.classList.add('lock'); };
  const close = el => { el.hidden = true; if (!$$('.modal:not([hidden]), .drawer:not([hidden])').length) document.body.classList.remove('lock'); };
  // product photo, or a neutral placeholder (never fake art) until a real photo exists
  const pic = (p, cls = '') => p.img
    ? '<img class="' + cls + '" src="' + esc(p.img) + '" alt="' + esc(p.name) + '" loading="lazy">'
    : '<div class="ph ' + cls + '"><span>' + esc(TYPE[p.type] || p.type) + '</span><small>Photo coming soon</small></div>';

  // ---------- theme / nav ----------
  document.documentElement.dataset.theme = localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  $('#themeBtn').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('theme', t); };
  $('#burger').onclick = () => $('#navlinks').classList.toggle('open');

  // ---------- catalog ----------
  const firstOf = g => st.products.find(p => p.gender === g && p.img) || st.products.find(p => p.gender === g);
  function renderHome() {
    $('#heroTiles').innerHTML = ['women', 'men', 'kids'].map(g => { const p = firstOf(g); return '<a class="tile" href="#shop" data-g="' + g + '">' + pic(p) + '<span>' + g + '</span></a>'; }).join('');
    $('#cats').innerHTML = ['women', 'men', 'kids'].map(g => { const p = st.products.filter(x => x.gender === g)[1] || firstOf(g); return '<a class="cat" href="#shop" data-g="' + g + '">' + pic(p) + '<span>' + g + '</span></a>'; }).join('');
    $$('a[data-g]').forEach(a => a.onclick = () => { setGender(a.dataset.g); $('#navlinks').classList.remove('open'); });
  }
  function renderGrid() {
    let l = st.products.filter(p => (st.gender === 'all' || p.gender === st.gender) && (p.name + ' ' + (TYPE[p.type] || '')).toLowerCase().includes(st.q));
    if (st.sort) l = [...l].sort((a, b) => st.sort === 'lo' ? a.price - b.price : b.price - a.price);
    const g = $('#grid'); g.innerHTML = '';
    if (!l.length) g.innerHTML = '<p class="empty">No products match.</p>';
    l.forEach(p => {
      const a = document.createElement('article'); a.className = 'card';
      a.innerHTML = '<div class="thumb">' + pic(p) + (p.tag ? '<i class="tag">' + esc(p.tag) + '</i>' : '') + '</div>' +
        '<div class="meta"><div><h3>' + esc(p.name) + '</h3><span class="g">' + p.gender + ' · ' + esc(TYPE[p.type] || p.type) + '</span></div><b>' + money(p.price) + '</b></div>';
      a.onclick = () => openStudio(p); g.append(a);
    });
  }
  function setGender(g) { st.gender = g; $$('#pills button').forEach(x => x.classList.toggle('on', x.dataset.g === g)); renderGrid(); }
  $$('#pills button').forEach(b => b.onclick = () => setGender(b.dataset.g));
  $('#search').oninput = e => { st.q = e.target.value.toLowerCase(); renderGrid(); };
  $('#sort').onchange = e => { st.sort = e.target.value; renderGrid(); };

  // ---------- product view + try-on ----------
  function openStudio(p) { st.list = st.products.filter(x => x.gender === p.gender); open($('#studio')); selectIdx(st.list.findIndex(x => x.id === p.id)); }
  function showProduct() {
    st.result = null; $('#photoFrame').innerHTML = pic(st.cur, 'big');
    ['#stBack', '#stSave', '#stFace'].forEach(s => $(s).hidden = true);
    $('#tryBtn').hidden = !st.cur.img; $('#tryBtn').textContent = '✨ Try on with my face'; $('#fallbackBtn').hidden = true;
  }
  function selectIdx(i) {
    if (st.busy) return;
    st.idx = (i + st.list.length) % st.list.length; st.cur = st.list[st.idx]; st.size = null; $('#tryErr').textContent = '';
    $('#spCat').textContent = st.cur.gender + ' · ' + (TYPE[st.cur.type] || st.cur.type); $('#spName').textContent = st.cur.name; $('#spPrice').textContent = money(st.cur.price);
    $('#spGender').textContent = st.cur.gender;
    $('#sizes').innerHTML = SIZES[st.cur.gender].map(s => '<button data-s="' + s + '">' + s + '</button>').join('');
    $$('#sizes button').forEach(b => b.onclick = () => { st.size = b.dataset.s; $$('#sizes button').forEach(x => x.classList.toggle('on', x === b)); });
    $('#strip').innerHTML = '';
    st.list.forEach((p, j) => { const b = document.createElement('button'); b.className = j === st.idx ? 'on' : ''; b.innerHTML = pic(p); b.onclick = () => selectIdx(j); $('#strip').append(b); });
    const on = $('#strip .on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
    showProduct();
  }
  $('#prevP').onclick = () => selectIdx(st.idx - 1); $('#nextP').onclick = () => selectIdx(st.idx + 1);
  document.addEventListener('keydown', e => {
    if ($('#studio').hidden || !$('#cropper').hidden) return;
    if (e.key === 'ArrowLeft') selectIdx(st.idx - 1); if (e.key === 'ArrowRight') selectIdx(st.idx + 1); if (e.key === 'Escape' && !st.busy) close($('#studio'));
  });
  $('#addCart').onclick = () => {
    if (!st.size) return toast('Pick a size first');
    const k = st.cur.id + '|' + st.size, ex = st.cart.find(i => i.k === k);
    if (ex) ex.qty++; else st.cart.push({ k, id: st.cur.id, size: st.size, qty: 1 });
    saveCart(); toast('Added to cart');
  };

  // Free on-device try-on: the customer's face is blended onto the head of the real model in the product photo.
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
    st.result = src; $('#photoFrame').innerHTML = '<img class="big" alt="Your try-on" src="' + src + '">';
    ['#stBack', '#stSave', '#stFace'].forEach(s => $(s).hidden = false);
    $('#tryBtn').textContent = '✨ Try again';
  };
  const setBusy = b => { st.busy = b; $('#busy').hidden = !b; $('#tryBtn').disabled = b; $('#fallbackBtn').disabled = b; };
  // Quick on-device preview: face pasted on the model photo (fallback)
  async function runLocal() {
    if (st.busy) return;
    if (!st.cur.img || !st.cur.head) { $('#tryErr').textContent = 'Quick preview is not available for this photo (face not visible).'; return; }
    if (!st.face) return openCropper();
    setBusy(true); $('#tryErr').textContent = ''; $('#fallbackBtn').hidden = true;
    try { showResult(await composite(st.cur, st.face)); }
    catch (e) { $('#tryErr').textContent = 'Could not create the preview. Please try another photo of your face.'; }
    setBusy(false);
  }
  // AI try-on (free Hugging Face IDM-VTON through tryon_hf.php): full-body photo + this product
  async function runTryOn() {
    if (st.busy) return;
    if (!st.person) return openPhoto();
    setBusy(true); $('#tryErr').textContent = ''; $('#fallbackBtn').hidden = true;
    try {
      const r = await fetch('tryon_hf.php', { method: 'POST', body: JSON.stringify({ id: st.cur.id, person: st.person }) });
      const j = await r.json().catch(() => ({ error: 'Unexpected response from the server.' }));
      if (!r.ok || !j.image) throw new Error(j.error || 'Try-on failed.');
      showResult(j.image);
    } catch (e) { $('#tryErr').textContent = e.message; $('#fallbackBtn').hidden = !st.cur.head; }
    setBusy(false);
  }
  $('#tryBtn').onclick = runTryOn;
  $('#fallbackBtn').onclick = runLocal;
  $('#stBack').onclick = showProduct;
  $('#stFace').onclick = () => openPhoto();

  // ---------- full-body photo ----------
  function openPhoto() { open($('#photoModal')); $('#photoPrev').innerHTML = st.person ? '<img src="' + st.person + '" alt="Your photo">' : '<span>No photo yet</span>'; $('#personGo').disabled = !st.person; }
  function loadPerson(file) {
    if (!file) return;
    const url = URL.createObjectURL(file), i = new Image();
    i.onload = () => {
      const s = Math.min(1, 1024 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * s); c.height = Math.round(i.height * s);
      c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      st.person = c.toDataURL('image/jpeg', .88); try { sessionStorage.setItem('person', st.person); } catch (e) { }
      openPhoto();
    };
    i.onerror = () => toast('Could not read that photo');
    i.src = url;
  }
  $('#personFile').onchange = e => loadPerson(e.target.files[0]);
  $('#personCam').onchange = e => loadPerson(e.target.files[0]);
  $('#personGo').onclick = () => { close($('#photoModal')); runTryOn(); };
  $('#stSave').onclick = () => { const a = document.createElement('a'); a.download = 'my-look.jpg'; a.href = st.result; a.click(); };

  // ---------- cart ----------
  function saveCart() { localStorage.setItem('cart', JSON.stringify(st.cart)); renderCart(); }
  function renderCart() {
    $('#cartCount').textContent = st.cart.reduce((a, i) => a + i.qty, 0);
    const box = $('#cartItems'); box.innerHTML = ''; let total = 0;
    if (!st.cart.length) box.innerHTML = '<p class="empty">Your cart is empty.</p>';
    st.cart.forEach(it => {
      const p = st.products.find(x => x.id === it.id); if (!p) return; total += p.price * it.qty;
      const r = document.createElement('div'); r.className = 'line';
      r.innerHTML = '<div class="lt">' + pic(p) + '</div><div class="li"><b>' + esc(p.name) + '</b><small>Size ' + esc(it.size) + '</small>' +
        '<div class="qty"><button data-d="-1">−</button><span>' + it.qty + '</span><button data-d="1">+</button></div></div><b>' + money(p.price * it.qty) + '</b>';
      r.querySelectorAll('.qty button').forEach(b => b.onclick = () => { it.qty += +b.dataset.d; if (it.qty < 1) st.cart = st.cart.filter(x => x !== it); saveCart(); });
      box.append(r);
    });
    $('#cartTotal').textContent = money(total);
  }
  $('#cartBtn').onclick = () => { open($('#cart')); renderCart(); };
  $('#checkoutBtn').onclick = () => { if (!st.cart.length) return toast('Cart is empty'); close($('#cart')); open($('#checkout')); };
  $('#coForm').onsubmit = async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); $('#coErr').textContent = '';
    try {
      const r = await fetch('api.php?action=order', { method: 'POST', body: JSON.stringify({ ...f, items: st.cart }) }); const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      st.cart = []; saveCart(); close($('#checkout')); e.target.reset(); toast('Order #' + j.order + ' placed — total ' + money(j.total));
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
    catch (e) { toast('Camera unavailable — upload a photo instead'); }
  }
  function stopCam() { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; $('#camBox').hidden = true; }
  $('#camBtn').onclick = startCam;
  $('#snap').onclick = () => {
    const v = $('#video'), c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
    const x = c.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(v, 0, 0); stopCam(); setImage(c.toDataURL());
  };
  $('#applyFace').onclick = () => {
    if (!img) return toast('Choose a photo first');
    const out = document.createElement('canvas'); out.width = 512; out.height = 640; const o = out.getContext('2d');
    const k = 512 / BOX.w, w = img.width * sc_, h = img.height * sc_;
    o.fillStyle = '#fff'; o.fillRect(0, 0, 512, 640);
    o.drawImage(img, (ox - w / 2 + 150 - BOX.x) * k, (oy - h / 2 + 180 - BOX.y) * k, w * k, h * k);
    st.face = out.toDataURL('image/jpeg', .88); try { sessionStorage.setItem('face', st.face); } catch (e) { }
    stopCam(); close($('#cropper'));
    if (!$('#studio').hidden) runLocal();
  };

  // ---------- boot ----------
  (async () => {
    try { st.products = await (await fetch('api.php?action=products')).json(); if (!Array.isArray(st.products)) throw 0; }
    catch (e) { $('#grid').innerHTML = '<p class="empty">Could not load products. Make sure WAMP (Apache + MySQL) is running.</p>'; return; }
    renderHome(); renderGrid(); renderCart();
  })();
})();
