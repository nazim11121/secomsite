(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '$' + (+n).toFixed(2).replace(/\.00$/, '');
  const st = { products: [], kinds: [], g: 'all', orders: [] }, STATUSES = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];
  // ---- pagination (client side): key p = products, o = orders, r = reviews
  const PS = { p: +localStorage.getItem('adm_psz') || 20, o: 10, r: 10 }, PG = { p: 1, o: 1, r: 1 };
  function pager(key, total, el, rerender) {
    const size = PS[key], pages = Math.max(1, Math.ceil(total / size)); PG[key] = Math.min(Math.max(1, PG[key]), pages); const cur = PG[key];
    const nums = []; for (let n = 1; n <= pages; n++) if (n === 1 || n === pages || Math.abs(n - cur) <= 1) nums.push(n); else if (nums[nums.length - 1] !== '…') nums.push('…');
    el.hidden = total === 0;
    el.innerHTML = `<span class="muted">${total ? (cur - 1) * size + 1 : 0}–${Math.min(total, cur * size)} of ${total}</span>
      <div class="pgs"><button data-pg="prev" aria-label="Previous page" ${cur === 1 ? 'disabled' : ''}>‹</button>${nums.map(n => n === '…' ? '<span class="dots">…</span>' : `<button data-pg="${n}" class="${n === cur ? 'on' : ''}">${n}</button>`).join('')}<button data-pg="next" aria-label="Next page" ${cur === pages ? 'disabled' : ''}>›</button></div>
      <label class="psz">Rows <select>${[10, 20, 50, 100].map(n => `<option ${n === size ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
    el.onclick = e => { const b = e.target.closest('button[data-pg]'); if (!b || b.disabled) return; const v = b.dataset.pg; PG[key] = v === 'prev' ? cur - 1 : v === 'next' ? cur + 1 : +v; rerender(); el.previousElementSibling && el.previousElementSibling.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
    el.onchange = e => { PS[key] = +e.target.value; PG[key] = 1; if (key === 'p') localStorage.setItem('adm_psz', PS.p); rerender(); };
    return [(cur - 1) * size, cur * size];
  }
  let tt; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2200); };

  async function api(action, body) {
    const r = await fetch('/api?action=' + action, body === undefined ? { credentials: 'same-origin' } : { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({ error: 'Unexpected response.' }));
    if (r.status === 401 && action !== 'admin_login') { showLogin(); throw new Error('Please log in.'); }
    if (!r.ok) throw new Error(j.error || 'Request failed.');
    return j;
  }
  const showLogin = () => { $('#app').hidden = true; $('#login').hidden = false; };
  const showApp = email => { $('#login').hidden = true; $('#app').hidden = false; $('#me').textContent = email || ''; loadAll(); };

  // ---- auth
  $('#loginForm').onsubmit = async e => {
    e.preventDefault(); $('#loginErr').textContent = ''; const f = e.target;
    try { const j = await api('admin_login', { email: f.email.value, password: f.password.value }); f.password.value = ''; showApp(j.email); }
    catch (er) { $('#loginErr').textContent = er.message; }
  };
  $('#logout').onclick = async () => { await api('admin_logout', {}).catch(() => { }); showLogin(); };
  api('admin_me').then(j => showApp(j.email)).catch(() => showLogin());

  // ---- tabs
  $('#tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; $$('#tabs button').forEach(x => x.classList.toggle('on', x === b)); $$('.pane').forEach(p => p.hidden = p.id !== 'pane-' + b.dataset.tab); if (b.dataset.tab === 'offers') loadOffers(); if (b.dataset.tab === 'orders') loadOrders(); if (b.dataset.tab === 'reviews') loadReviews(); if (b.dataset.tab === 'tickets') loadTickets(); };
  async function loadAll() { await loadKinds(); await loadProducts(); }

  // ---- products
  async function loadProducts() { st.products = await api('admin_products'); renderProducts(); }
  const kindName = k => (st.kinds.find(x => x.key === k) || {}).en || k;
  function renderProducts() {
    const P = st.products, q = $('#pq').value.trim().toLowerCase(), kind = $('#pkind').value, status = $('#pstatus').value;
    $('#cAll').textContent = P.length; $('#cWomen').textContent = P.filter(p => p.gender === 'women').length; $('#cMen').textContent = P.filter(p => p.gender === 'men').length;
    $('#cKids').textContent = P.filter(p => p.gender === 'kids').length; $('#cFeat').textContent = P.filter(p => p.featured).length;
    const l = P.filter(p => (st.g === 'all' || (st.g === 'featured' ? p.featured : p.gender === st.g)) && (!kind || p.type === kind) && (status === '' || String(p.active) === status) &&
      ((p.name + ' ' + p.name_bn).toLowerCase().includes(q)));
    $('#pempty').hidden = !!l.length;
    const [pa, pz] = pager('p', l.length, $('#ppager'), renderProducts);
    $('#ptable tbody').innerHTML = l.slice(pa, pz).map(p => `<tr class="${p.active ? '' : 'off'}" data-id="${p.id}">
      <td>${p.img ? `<img class="thumb" src="/${esc(p.img)}" alt="" loading="lazy">` : '<div class="thumb"></div>'}</td>
      <td><b>${esc(p.name)}</b>${p.name_bn ? `<br><small class="muted">${esc(p.name_bn)}</small>` : ''}${p.reviews ? `<br><small class="muted">${p.reviews} review(s)</small>` : ''}</td>
      <td><span class="pill">${esc(p.gender)}</span></td><td>${esc(kindName(p.type))}</td><td class="num">${money(p.price)}</td><td>${esc(p.tag)}</td>
      <td class="c"><button class="star ${p.featured ? 'on' : ''}" data-act="feat" title="Toggle featured" aria-label="Toggle featured">★</button></td>
      <td class="c act"><button data-act="vis" aria-label="Toggle visible" title="${p.active ? 'Visible' : 'Hidden'}"><span class="sw ${p.active ? 'on' : ''}"></span></button></td>
      <td class="act"><button data-act="edit">Edit</button><button class="del" data-act="del">Delete</button></td></tr>`).join('');
  }
  $('#gtabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.g = b.dataset.g; PG.p = 1; $$('#gtabs button').forEach(x => x.classList.toggle('on', x === b)); renderProducts(); };
  ['pq', 'pkind', 'pstatus'].forEach(id => $('#' + id).oninput = () => { PG.p = 1; renderProducts(); });
  const save = async (p, patch) => api('admin_product_save', { id: p.id, name: p.name, name_bn: p.name_bn, gender: p.gender, type: p.type, price: p.price, tag: p.tag, img: p.img, images: p.images ? p.images.split('|').filter(Boolean) : [], description: p.description || '', description_bn: p.description_bn || '', featured: !!p.featured, active: !!p.active, sort: p.sort, ...patch });
  $('#ptable').onclick = async e => {
    const b = e.target.closest('button[data-act]'); if (!b) return; const p = st.products.find(x => x.id === +b.closest('tr').dataset.id), act = b.dataset.act;
    try {
      if (act === 'feat') { await save(p, { featured: !p.featured }); toast(p.featured ? 'Removed from featured' : 'Marked featured'); await loadProducts(); }
      else if (act === 'vis') { await save(p, { active: !p.active }); toast(p.active ? 'Hidden from shop' : 'Visible in shop'); await loadProducts(); }
      else if (act === 'edit') openProduct(p);
      else if (act === 'del' && confirm(`Delete "${p.name}"${p.reviews ? ` and its ${p.reviews} review(s)` : ''}? This cannot be undone.\n\n(Tip: use the Visible switch to hide it instead.)`)) { await api('admin_product_delete', { id: p.id }); toast('Deleted'); await loadProducts(); }
    } catch (er) { toast(er.message); }
  };
  const fill = () => { $('#ptype').innerHTML = st.kinds.map(k => `<option value="${esc(k.key)}">${esc(k.en)}</option>`).join(''); $('#pkind').innerHTML = '<option value="">All kinds</option>' + st.kinds.map(k => `<option value="${esc(k.key)}">${esc(k.en)}</option>`).join(''); };
  const prev = () => { const v = $('#iimg').value.trim(); $('#iprev').innerHTML = v ? `<img src="/${esc(v)}" alt="" onerror="this.parentNode.innerHTML='<span>Not found</span>'">` : '<span>No image</span>'; };
  $('#iimg').oninput = prev;
  // extra gallery photos (up to 4)
  let gal = [];
  function renderGal() {
    $('#gal').innerHTML = gal.map((g, k) => '<div class="gi"><img src="/' + esc(g) + '" alt=""><button type="button" data-gdel="' + k + '" aria-label="Remove">✕</button></div>').join('');
    $('#gadd').hidden = gal.length >= 4;
  }
  $('#gal').onclick = e => { const b = e.target.closest('[data-gdel]'); if (b) { gal.splice(+b.dataset.gdel, 1); renderGal(); } };
  $('#gfile').onchange = e => {
    const file = e.target.files[0]; if (!file) return; if (file.size > 5e6) { $('#perr').textContent = 'Image is larger than 5 MB.'; return; }
    const r = new FileReader(); r.onload = async () => {
      try { $('#perr').textContent = 'Uploading…'; const j = await api('admin_upload', { name: file.name, data: r.result }); gal.push(j.path); renderGal(); $('#perr').textContent = ''; }
      catch (er) { $('#perr').textContent = er.message; }
    }; r.readAsDataURL(file); e.target.value = '';
  };
  function openProduct(p) {
    const f = $('#pform'); f.reset(); $('#perr').textContent = ''; $('#pttl').textContent = p ? 'Edit product' : 'Add product'; f.dataset.id = p ? p.id : '';
    if (p) { for (const k of ['name', 'name_bn', 'description', 'description_bn', 'gender', 'type', 'price', 'tag', 'sort', 'img']) f[k].value = p[k] ?? ''; f.featured.checked = !!p.featured; f.active.checked = !!p.active; }
    else { f.gender.value = ['women', 'men', 'kids'].includes(st.g) ? st.g : 'women'; f.active.checked = true; }
    gal = p && p.images ? p.images.split('|').filter(Boolean) : []; renderGal(); prev(); $('#pdlg').showModal();
  }
  $('#addProduct').onclick = () => openProduct(null);
  $('#pcancel').onclick = () => $('#pdlg').close();
  $('#ifile').onchange = e => {
    const file = e.target.files[0]; if (!file) return; if (file.size > 5e6) { $('#perr').textContent = 'Image is larger than 5 MB.'; return; }
    const r = new FileReader(); r.onload = async () => {
      try { $('#perr').textContent = 'Uploading…'; const j = await api('admin_upload', { name: file.name, data: r.result }); $('#iimg').value = j.path; prev(); $('#perr').textContent = ''; }
      catch (er) { $('#perr').textContent = er.message; }
    }; r.readAsDataURL(file); e.target.value = '';
  };
  $('#pform').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    try {
      await api('admin_product_save', { id: +f.dataset.id || 0, name: f.name.value, name_bn: f.name_bn.value, gender: f.gender.value, type: f.type.value, price: f.price.value, tag: f.tag.value, sort: f.sort.value, img: f.img.value.trim(), images: gal, description: f.description.value, description_bn: f.description_bn.value, featured: f.featured.checked, active: f.active.checked });
      $('#pdlg').close(); toast('Saved'); await loadProducts();
    } catch (er) { $('#perr').textContent = er.message; }
  };

  // ---- kinds
  async function loadKinds() { st.kinds = await api('admin_types'); fill(); renderKinds(); }
  function renderKinds() {
    $('#ktable tbody').innerHTML = st.kinds.map(k => `<tr data-k="${esc(k.key)}"><td><code>${esc(k.key)}</code></td><td>${esc(k.en)}</td><td>${esc(k.bn)}</td><td>${esc(k.sizes) || '<span class="muted">default</span>'}</td><td class="num">${k.sort}</td><td class="num">${k.products}</td>
      <td class="act"><button data-act="edit">Edit</button><button class="del" data-act="del">Delete</button></td></tr>`).join('');
  }
  $('#ktable').onclick = async e => {
    const b = e.target.closest('button[data-act]'); if (!b) return; const k = st.kinds.find(x => x.key === b.closest('tr').dataset.k);
    if (b.dataset.act === 'edit') openKind(k);
    else if (confirm(`Delete kind "${k.en}"?`)) { try { await api('admin_type_delete', { key: k.key }); toast('Deleted'); await loadKinds(); } catch (er) { toast(er.message); } }
  };
  function openKind(k) { const f = $('#kform'); f.reset(); $('#kerr').textContent = ''; $('#kttl').textContent = k ? 'Edit kind' : 'Add kind'; $('#kkey').readOnly = !!k; if (k) for (const x of ['key', 'en', 'bn', 'sizes', 'sort']) f[x].value = k[x] ?? ''; else f.sort.value = (st.kinds.reduce((m, x) => Math.max(m, x.sort), 0) + 1); $('#kdlg').showModal(); }
  $('#addKind').onclick = () => openKind(null); $('#kcancel').onclick = () => $('#kdlg').close();
  $('#kform').onsubmit = async e => { e.preventDefault(); const f = e.target; try { await api('admin_type_save', { key: f.key.value, en: f.en.value, bn: f.bn.value, sizes: f.sizes.value, sort: f.sort.value }); $('#kdlg').close(); toast('Saved'); await loadKinds(); } catch (er) { $('#kerr').textContent = er.message; } };

  // ---- support messages (Contact page)
  async function loadTickets() {
    const l = await api('admin_tickets'); st.tickets = l; $('#tempty').hidden = l.length > 0;
    $('#ttable tbody').innerHTML = l.map(t => `<tr data-t="${t.id}"><td><label class="chk"><input type="checkbox" data-act="done" ${t.status === 'done' ? 'checked' : ''}> <span>${t.status === 'done' ? 'Resolved' : 'New'}</span></label></td><td>${esc(t.kind)}</td><td><b>${esc(t.name)}</b><br><a href="tel:${esc(t.phone)}">${esc(t.phone)}</a>${t.email ? '<br><a href="mailto:' + esc(t.email) + '">' + esc(t.email) + '</a>' : ''}${t.order_no ? '<br><small class="muted">Order ' + esc(t.order_no) + '</small>' : ''}</td><td style="white-space:pre-wrap;max-width:360px">${esc(t.message)}</td><td><small>${esc(t.created)}</small></td><td class="act"><button class="del" data-act="del">Delete</button></td></tr>`).join('');
  }
  $('#ttable').onclick = async e => {
    const b = e.target.closest('[data-act]'); if (!b) return; const id = +b.closest('tr').dataset.t;
    try { if (b.dataset.act === 'done') await api('admin_ticket_status', { id, status: b.checked ? 'done' : 'new' }); else if (b.dataset.act === 'del' && confirm('Delete this message?')) await api('admin_ticket_delete', { id }); else return; await loadTickets(); } catch (er) { toast(er.message); }
  };

  // ---- offers (scrolling strip on the home page)
  async function loadOffers() { st.offers = await api('admin_offers'); renderOffers(); }
  function renderOffers() {
    $('#oempty').hidden = st.offers.length > 0;
    $('#otable tbody').innerHTML = st.offers.map(o => `<tr data-o="${o.id}"><td><label class="chk"><input type="checkbox" data-act="tog" ${o.active ? 'checked' : ''}> <span>${o.active ? 'Active' : 'Inactive'}</span></label></td><td>${esc(o.text)}</td><td>${esc(o.text_bn) || '<span class="muted">—</span>'}</td><td class="num">${o.sort}</td><td class="act"><button data-act="edit">Edit</button><button class="del" data-act="del">Delete</button></td></tr>`).join('');
  }
  $('#otable').onclick = async e => {
    const b = e.target.closest('[data-act]'); if (!b) return; const o = st.offers.find(x => x.id === +b.closest('tr').dataset.o);
    if (b.dataset.act === 'tog') { try { await api('admin_offer_save', { ...o, active: b.checked }); toast(b.checked ? 'Offer is live' : 'Offer hidden'); } catch (er) { toast(er.message); } await loadOffers(); }
    else if (b.dataset.act === 'edit') openOffer(o);
    else if (b.dataset.act === 'del' && confirm('Delete this offer?')) { try { await api('admin_offer_delete', { id: o.id }); toast('Deleted'); await loadOffers(); } catch (er) { toast(er.message); } }
  };
  function openOffer(o) { const f = $('#oform'); f.reset(); $('#oerr').textContent = ''; $('#ottl').textContent = o ? 'Edit offer' : 'Add offer'; f.id.value = o ? o.id : ''; if (o) { f.text.value = o.text; f.text_bn.value = o.text_bn || ''; f.sort.value = o.sort; f.active.checked = !!o.active; } else { f.sort.value = (st.offers || []).reduce((m, x) => Math.max(m, x.sort), 0) + 1; f.active.checked = true; } $('#odlg').showModal(); }
  $('#addOffer').onclick = () => openOffer(null); $('#ocancel').onclick = () => $('#odlg').close();
  $('#oform').onsubmit = async e => { e.preventDefault(); const f = e.target; try { await api('admin_offer_save', { id: f.id.value, text: f.text.value, text_bn: f.text_bn.value, sort: f.sort.value, active: f.active.checked }); $('#odlg').close(); toast('Saved'); await loadOffers(); } catch (er) { $('#oerr').textContent = er.message; } };

  // ---- orders
  async function loadOrders() { try { st.orders = await api('admin_orders'); } catch (e) { return; } renderOrders(); }
  function renderOrders() {
    const [a, z] = pager('o', st.orders.length, $('#opager'), renderOrders);
    $('#orders').innerHTML = st.orders.length ? '<div class="card-list">' + st.orders.slice(a, z).map(o => `<article class="rcard"><header><b>#${o.id} · ${esc(o.name)}</b><span class="muted">${esc((o.created || '').replace('T', ' ').slice(0, 16))}</span></header>
      <div>${esc(o.email)}${o.phone ? ' · ' + esc(o.phone) : ''}</div><div class="muted">${esc(o.address)}</div>
      <div class="items">${(o.items || []).map(i => `${esc(i.qty)}× ${esc(i.name)} (${esc(i.size)})`).join(' · ')}</div><div class="ostat"><b>${money(o.total)}</b><select class="ost" data-id="${o.id}">${STATUSES.map(s => `<option${s === (o.status || 'Pending') ? ' selected' : ''}>${s}</option>`).join('')}</select></div></article>`).join('') + '</div>' : '<p class="muted">No orders yet.</p>';
    $$('#orders .ost').forEach(sel => sel.onchange = async () => {
      try { const j = await api('admin_order_status', { id: +sel.dataset.id, status: sel.value }); const o = st.orders.find(x => x.id === +sel.dataset.id); if (o) o.status = sel.value; toast('Order #' + sel.dataset.id + ' → ' + sel.value + (j.mailed ? ' (email sent)' : '')); }
      catch (e) { toast(e.message || 'Could not update'); loadOrders(); }
    });
  }
  $('#exportOrders').onclick = () => {
    const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"', rows = [['id', 'created', 'name', 'email', 'phone', 'address', 'items', 'total', 'status'].join(',')];
    st.orders.forEach(o => rows.push([o.id, o.created, o.name, o.email, o.phone, o.address, (o.items || []).map(i => `${i.qty}x ${i.name} (${i.size})`).join('; '), o.total, o.status].map(q).join(',')));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' })); a.download = 'orders.csv'; a.click();
  };

  // ---- reviews
  async function loadReviews() { try { st.reviews = await api('admin_reviews'); } catch (e) { return; } renderReviews(); }
  function renderReviews() {
    const l = st.reviews || [], [a, z] = pager('r', l.length, $('#rpager'), renderReviews);
    $('#reviews').innerHTML = l.length ? '<div class="card-list">' + l.slice(a, z).map(r => `<article class="rcard" data-id="${r.id}"><header><span><b>${esc(r.name)}</b> <span class="stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span></span><span class="muted">${esc(r.created)} · ${esc(r.pname || 'deleted product')}</span></header>
      <div>${esc(r.body)}</div><div class="act"><button class="del" data-act="rdel">Delete</button></div></article>`).join('') + '</div>' : '<p class="muted">No reviews.</p>';
  }
  $('#reviews').onclick = async e => { const b = e.target.closest('[data-act=rdel]'); if (!b || !confirm('Delete this review?')) return; try { await api('admin_review_delete', { id: +b.closest('.rcard').dataset.id }); toast('Deleted'); loadReviews(); } catch (er) { toast(er.message); } };
})();
