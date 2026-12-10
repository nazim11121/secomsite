// DEMO login: mobile number -> 6 digit OTP -> home page. No SMS is sent and nothing is verified on a server;
// any 6 digits are accepted. The "logged in" state is only a note in this browser (localStorage), not real authentication.
(function () {
  const init = () => {
    const V = window.VESTIA, { $, $$, t, open, close, toast } = V;
    const modal = $('#loginModal'), btn = $('#loginBtn'); if (!modal || !btn) return;
    const KEY = 'vestia_user', bn = () => document.documentElement.lang === 'bn';
    const get = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
    const mask = p => (p.length > 6 ? p.slice(0, 3) + '•••' + p.slice(-3) : p);
    const home = () => (bn() ? '/bn' : '/'), ordersUrl = () => (bn() ? '/bn/orders' : '/orders');
    const steps = { phone: $('#lgPhone'), otp: $('#lgOtp'), acct: $('#lgAcct') };
    const show = k => { Object.entries(steps).forEach(([n, el]) => { el.hidden = n !== k; }); };
    const boxes = () => $$('#lgBoxes input');
    let phone = '', tick = 0;

    function paintBtn() {
      const u = get(); btn.classList.toggle('in', !!u);
      $('#loginLbl').textContent = u ? mask(u.phone) : t('login.btn'); const nl = $('#navLogin'); if (nl) nl.textContent = '👤 ' + (u ? mask(u.phone) : t('login.btn'));
      btn.setAttribute('aria-label', u ? t('login.hi').replace('{p}', mask(u.phone)) : t('login.btn'));
    }
    function openModal() {
      const u = get(); $('#lgErr1').textContent = ''; $('#lgErr2').textContent = '';
      if (u) { $('#lgWho').textContent = t('login.hi').replace('{p}', u.phone); $('#lgOrders').href = ordersUrl(); show('acct'); }
      else { show('phone'); $('#lgNum').value = ''; }
      open(modal); setTimeout(() => { const f = u ? $('#lgOut') : $('#lgNum'); if (f) f.focus(); }, 50);
    }
    btn.onclick = openModal;
    const nl = $('#navLogin'); if (nl) nl.onclick = e => { e.preventDefault(); $('#navlinks').classList.remove('open'); openModal(); };

    // step 1: mobile number
    $('#lgPhoneForm').onsubmit = e => {
      e.preventDefault(); const d = $('#lgNum').value.replace(/\D/g, '');
      if (d.length !== 11) { $('#lgErr1').textContent = t('login.bad'); return; }
      phone = d; $('#lgErr1').textContent = ''; $('#lgSent').textContent = t('login.otpS').replace('{p}', mask(phone));
      boxes().forEach(b => { b.value = ''; }); show('otp'); startTimer(); setTimeout(() => boxes()[0].focus(), 50);
    };
    $('#lgNum').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 11); });

    // step 2: six OTP boxes (auto-advance, paste, backspace)
    const bx = boxes();
    bx.forEach((b, i) => {
      b.addEventListener('input', () => { b.value = b.value.replace(/\D/g, '').slice(-1); if (b.value && bx[i + 1]) bx[i + 1].focus(); if (bx.every(x => x.value)) $('#lgVerify').focus(); });
      b.addEventListener('keydown', e => { if (e.key === 'Backspace' && !b.value && bx[i - 1]) { bx[i - 1].focus(); bx[i - 1].value = ''; } if (e.key === 'ArrowLeft' && bx[i - 1]) bx[i - 1].focus(); if (e.key === 'ArrowRight' && bx[i + 1]) bx[i + 1].focus(); });
      b.addEventListener('paste', e => { const d = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (!d) return; e.preventDefault(); d.split('').forEach((c, k) => { if (bx[k]) bx[k].value = c; }); (bx[Math.min(d.length, 5)]).focus(); });
    });
    $('#lgOtpForm').onsubmit = e => {
      e.preventDefault(); const code = bx.map(x => x.value).join('');
      if (code.length < 6) { $('#lgErr2').textContent = t('login.badotp'); return; }
      try { localStorage.setItem(KEY, JSON.stringify({ phone, demo: true, at: Date.now() })); } catch (er) { }
      clearInterval(tick); paintBtn(); close(modal); toast(t('login.ok')); location.href = ordersUrl();
    };
    $('#lgChange').onclick = () => { clearInterval(tick); show('phone'); $('#lgNum').focus(); };
    function startTimer() {
      let s = 30; const a = $('#lgResend'); a.disabled = true; clearInterval(tick);
      const paint = () => { a.textContent = s > 0 ? t('login.wait').replace('{s}', s) : t('login.resend'); a.disabled = s > 0; };
      paint(); tick = setInterval(() => { s--; paint(); if (s <= 0) clearInterval(tick); }, 1000);
    }
    $('#lgResend').onclick = () => { toast(t('login.sent')); startTimer(); boxes().forEach(b => { b.value = ''; }); boxes()[0].focus(); };

    // logged-in view
    $('#lgOut').onclick = () => { try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch (e) { } clearInterval(tick); paintBtn(); close(modal); location.replace(home()); };
    window.addEventListener('storage', e => { if (e.key === KEY && !e.newValue) { paintBtn(); if (location.pathname.replace(/\/$/, '').endsWith('/orders')) location.replace(home()); } });

    paintBtn(); document.addEventListener('vestia:lang', paintBtn);
    const lb = $('#langBtn'); if (lb) lb.addEventListener('click', () => setTimeout(paintBtn, 0));
  };
  if (window.VESTIA && window.VESTIA.ready) init(); else document.addEventListener('vestia:ready', init);
})();
