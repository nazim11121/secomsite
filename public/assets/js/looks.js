// Try-on looks: share (Web Share API with the picture, download fallback) and a small history kept only in this browser.
(function () {
  const KEY = 'vlooks', MAX = 12;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const write = l => { while (l.length) { try { localStorage.setItem(KEY, JSON.stringify(l)); return true; } catch (e) { l.pop(); } } try { localStorage.removeItem(KEY); } catch (e) { } return false; };
  const changed = () => document.dispatchEvent(new Event('vlooks:change'));
  const thumb = (src, max) => new Promise(res => {
    const im = new Image();
    im.onload = () => { const s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.82)); };
    im.onerror = () => res(null); im.src = src;
  });
  async function add(id, src) {
    const img = await thumb(src, 640); if (!img) return;
    const l = read().filter(x => x.img !== img); l.unshift({ id: +id || 0, t: Date.now(), img }); l.length = Math.min(l.length, MAX); write(l); changed();
  }
  const remove = t => { write(read().filter(x => x.t !== t)); changed(); };
  const clear = () => { try { localStorage.removeItem(KEY); } catch (e) { } changed(); };
  async function share(src, text) {
    try {
      const b = await (await fetch(src)).blob(), f = new File([b], 'my-vestia-look.jpg', { type: b.type || 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'My VESTIA look', text: text || '' }); return 'shared'; }
    } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
    const a = document.createElement('a'); a.href = src; a.download = 'my-vestia-look.jpg'; document.body.append(a); a.click(); a.remove(); return 'downloaded';
  }
  window.VLooks = { read, add, remove, clear, share };
})();
