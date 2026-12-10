(function () {
  const $ = s => document.querySelector(s), lang = document.documentElement.lang === 'bn' ? 'bn' : 'en';
  const TX = {
    en: { title: 'Track your order', help: 'Enter your order number and the email or phone number you used at checkout.', id: 'Order number', contact: 'Email or phone', go: 'Track', shop: 'Shop', back: '← Back to shop', total: 'Total', placed: 'Placed', updated: 'Updated', err: 'Something went wrong. Please try again.',
      st: { Pending: 'Order placed', Confirmed: 'Confirmed', Shipped: 'Shipped', Delivered: 'Delivered', Cancelled: 'Cancelled' }, order: 'Order' },
    bn: { title: 'অর্ডার ট্র্যাক করুন', help: 'চেকআউটে দেওয়া অর্ডার নম্বর এবং ইমেইল বা ফোন নম্বর লিখুন।', id: 'অর্ডার নম্বর', contact: 'ইমেইল বা ফোন', go: 'ট্র্যাক করুন', shop: 'শপ', back: '← শপে ফিরুন', total: 'মোট', placed: 'অর্ডার করা হয়েছে', updated: 'আপডেট', err: 'কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।',
      st: { Pending: 'অর্ডার হয়েছে', Confirmed: 'নিশ্চিত', Shipped: 'পাঠানো হয়েছে', Delivered: 'পৌঁছেছে', Cancelled: 'বাতিল' }, order: 'অর্ডার' }
  }[lang];
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  $('#tkTitle').textContent = TX.title; $('#tkHelp').textContent = TX.help; $('#tkId').placeholder = TX.id; $('#tkContact').placeholder = TX.contact;
  $('#tkBtn').textContent = TX.go; if ($('#tkShop')) $('#tkShop').textContent = TX.shop; $('#tkBack').textContent = TX.back; document.title = TX.title + ' — VESTIA';
  const FLOW = ['Pending', 'Confirmed', 'Shipped', 'Delivered'];
  const fmt = d => new Date(d).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  const q = new URLSearchParams(location.search); if (q.get('id')) $('#tkId').value = q.get('id');
  $('#tkForm').onsubmit = async e => {
    e.preventDefault(); $('#tkErr').textContent = ''; $('#tkRes').hidden = true; $('#tkBtn').disabled = true;
    try {
      const r = await fetch('/api?action=track&id=' + encodeURIComponent($('#tkId').value.trim().replace(/^#/, '')) + '&contact=' + encodeURIComponent($('#tkContact').value.trim()));
      const j = await r.json(); if (!r.ok) throw new Error(j.error || TX.err);
      const idx = FLOW.indexOf(j.status);
      $('#tkRes').innerHTML = '<b>' + TX.order + ' #' + esc(j.id) + '</b> · <span class="muted">' + TX.placed + ' ' + esc(fmt(j.created)) + '</span>' +
        (j.status === 'Cancelled' ? '<p class="cancel">' + esc(TX.st.Cancelled) + '</p>' :
          '<ol class="steps">' + FLOW.map((s, k) => '<li class="' + (k <= idx ? 'done' : '') + '">' + esc(TX.st[s]) + '</li>').join('') + '</ol>') +
        '<ul class="it">' + (j.items || []).map(i => '<li>' + esc(i.qty) + '× ' + esc(i.name) + (i.size ? ' (' + esc(i.size) + ')' : '') + '</li>').join('') + '</ul>' +
        '<p><b>' + TX.total + ':</b> $' + esc(j.total) + '</p><p class="muted">' + TX.updated + ': ' + esc(fmt(j.updated)) + '</p>';
      $('#tkRes').hidden = false;
    } catch (err) { $('#tkErr').textContent = err.message || TX.err; }
    $('#tkBtn').disabled = false;
  };
})();
