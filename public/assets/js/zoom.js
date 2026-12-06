// Zoom + pan for the product photo (wheel, drag, double-click/tap, pinch, +/- buttons). Resets whenever the photo changes.
(function () {
  const fr = document.getElementById('photoFrame'); if (!fr) return;
  const MAX = 4; let s = 1, x = 0, y = 0, drag = null, pinch = null, lastTap = 0;
  const img = () => fr.querySelector('img.big');
  const clamp = () => { const w = fr.clientWidth, h = fr.clientHeight, mx = (s - 1) * w / 2, my = (s - 1) * h / 2; x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y)); };
  const apply = () => { const i = img(); if (!i) return; if (s <= 1.001) { s = 1; x = y = 0; } clamp(); i.style.transform = s === 1 ? '' : 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')'; fr.classList.toggle('zoomed', s > 1); };
  const reset = () => { s = 1; x = y = 0; apply(); };
  // zoom to scale ns keeping the point (px,py) (relative to frame centre) fixed
  const zoomAt = (ns, px, py) => { ns = Math.max(1, Math.min(MAX, ns)); const k = ns / s; x = px - (px - x) * k; y = py - (py - y) * k; s = ns; apply(); };
  const rel = (cx, cy) => { const r = fr.getBoundingClientRect(); return [cx - r.left - r.width / 2, cy - r.top - r.height / 2]; };
  new MutationObserver(() => { s = 1; x = y = 0; fr.classList.remove('zoomed'); }).observe(fr, { childList: true });

  fr.addEventListener('wheel', e => { if (!img()) return; e.preventDefault(); const [px, py] = rel(e.clientX, e.clientY); zoomAt(s * (e.deltaY < 0 ? 1.15 : 1 / 1.15), px, py); }, { passive: false });
  fr.addEventListener('dblclick', e => { if (!img()) return; const [px, py] = rel(e.clientX, e.clientY); s > 1 ? reset() : zoomAt(2.5, px, py); });
  // mouse drag
  fr.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || s <= 1) return; drag = { cx: e.clientX, cy: e.clientY, x, y }; fr.classList.add('dragging'); fr.setPointerCapture(e.pointerId); });
  fr.addEventListener('pointermove', e => { if (!drag) return; x = drag.x + e.clientX - drag.cx; y = drag.y + e.clientY - drag.cy; apply(); });
  const end = () => { drag = null; fr.classList.remove('dragging'); };
  fr.addEventListener('pointerup', end); fr.addEventListener('pointercancel', end);
  // touch: pinch, pan when zoomed, double-tap
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  fr.addEventListener('touchstart', e => {
    if (!img()) return;
    if (e.touches.length === 2) { e.preventDefault(); const m = rel((e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2); pinch = { d: dist(e.touches), s, m }; drag = null; }
    else if (e.touches.length === 1) {
      const t = e.touches[0], now = Date.now();
      if (now - lastTap < 300) { e.preventDefault(); const [px, py] = rel(t.clientX, t.clientY); s > 1 ? reset() : zoomAt(2.5, px, py); lastTap = 0; return; }
      lastTap = now; if (s > 1) drag = { cx: t.clientX, cy: t.clientY, x, y };
    }
  }, { passive: false });
  fr.addEventListener('touchmove', e => {
    if (pinch && e.touches.length === 2) { e.preventDefault(); zoomAt(pinch.s * dist(e.touches) / pinch.d, pinch.m[0], pinch.m[1]); }
    else if (drag && e.touches.length === 1 && s > 1) { e.preventDefault(); x = drag.x + e.touches[0].clientX - drag.cx; y = drag.y + e.touches[0].clientY - drag.cy; apply(); }
  }, { passive: false });
  fr.addEventListener('touchend', e => { if (e.touches.length < 2) pinch = null; if (!e.touches.length) drag = null; });
  const bind = (id, f) => { const b = document.getElementById(id); if (b) b.onclick = f; };
  bind('zIn', () => zoomAt(s * 1.5, 0, 0)); bind('zOut', () => zoomAt(s / 1.5, 0, 0)); bind('zReset', reset);
  addEventListener('resize', apply);
})();
