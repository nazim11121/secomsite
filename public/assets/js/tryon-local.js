// Full-face on-device try-on. Uses pre-built segmentation masks (tools/build-masks.js):
// 0 bg, 1 hair, 2 body-skin, 3 face-skin, 4 clothes, 5 other.
// The customer's face REPLACES the model's whole face area; optionally the visible body skin is re-toned to the
// customer's skin colour and the garment can be re-coloured. Nothing leaves the device.
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

function boxBlur(a, w, h, r) { // separable box blur, 2 passes (~gaussian)
  if (r < 1) return a;
  const t = new Float32Array(a.length); r = Math.round(r);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) { const o = y * w; let s = 0; for (let x = -r; x <= r; x++) s += a[o + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) { t[o + x] = s / (2 * r + 1); s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) { a[y * w + x] = s / (2 * r + 1); s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } }
  }
  return a;
}
function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; }
function hsl2rgb(h, s, l) { const f = n => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; }

const cache = new Map();
async function prep(p) {
  if (cache.has(p.img)) return cache.get(p.img);
  const [photo, mimg] = await Promise.all([loadImg(p.img), loadImg(p.mask)]);
  const W = photo.naturalWidth, H = photo.naturalHeight, N = W * H;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(photo, 0, 0);
  const mc = document.createElement('canvas'); mc.width = W; mc.height = H; const mx = mc.getContext('2d', { willReadFrequently: true }); mx.imageSmoothingEnabled = false; mx.drawImage(mimg, 0, 0, W, H);
  const md = mx.getImageData(0, 0, W, H).data, cat = new Uint8Array(N);
  for (let i = 0; i < N; i++) cat[i] = Math.round(md[i * 4] / 50);
  // face: bounding box + row-span fill (covers eyes, glasses, beard gaps), soft edge
  let x0 = W, x1 = 0, y0 = H, y1 = 0; const rowMin = new Int32Array(H).fill(W), rowMax = new Int32Array(H).fill(-1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (cat[y * W + x] === 3) { if (x < rowMin[y]) rowMin[y] = x; if (x > rowMax[y]) rowMax[y] = x; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const face = new Float32Array(N);
  for (let y = y0; y <= y1; y++) if (rowMax[y] >= 0) for (let x = rowMin[y]; x <= rowMax[y]; x++) if (cat[y * W + x] !== 1 || cat[y * W + x] === 3) face[y * W + x] = 1;
  const bw = x1 - x0 + 1; boxBlur(face, W, H, Math.max(2, bw * .035)); for (let i = 0; i < N; i++) face[i] = Math.min(1, face[i] * 1.5);
  const skin = new Float32Array(N), cloth = new Float32Array(N); let nSkin = 0, nCloth = 0;
  for (let i = 0; i < N; i++) { if (cat[i] === 2) { skin[i] = 1; nSkin++; } else if (cat[i] === 4) { cloth[i] = 1; nCloth++; } }
  boxBlur(skin, W, H, 1.5); boxBlur(cloth, W, H, 1.2);
  const base = cx.getImageData(0, 0, W, H);
  // model's mean tones
  let sr = 0, sg = 0, sb = 0, n = 0, fr = 0, fg = 0, fb = 0, fn = 0, lsum = 0, ln = 0;
  for (let i = 0; i < N; i++) { const o = i * 4;
    if (cat[i] === 2) { sr += base.data[o]; sg += base.data[o + 1]; sb += base.data[o + 2]; n++; }
    if (cat[i] === 3) { fr += base.data[o]; fg += base.data[o + 1]; fb += base.data[o + 2]; fn++; }
    if (cat[i] === 4) { lsum += rgb2hsl(base.data[o], base.data[o + 1], base.data[o + 2])[2]; ln++; } }
  const o = { W, H, N, cat, base, face, skin, cloth, bbox: [x0, y0, x1 - x0 + 1, y1 - y0 + 1], bodyMean: n ? [sr / n, sg / n, sb / n] : null,
    faceMean: fn ? [fr / fn, fg / fn, fb / fn] : [128, 128, 128], clothL: ln ? lsum / ln : .5 };
  cache.set(p.img, o); return o;
}

const faceCache = new Map();
async function prepFace(src) {
  if (faceCache.has(src)) return faceCache.get(src);
  const img = await loadImg(src), w = img.naturalWidth, h = img.naturalHeight;
  const sx = w * .17, sy = h * .13, sw = w * .66, sh = h * .74; // central part of the oval (little background)
  const c = document.createElement('canvas'); c.width = Math.round(sw); c.height = Math.round(sh); const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const d = x.getImageData(c.width * .3 | 0, c.height * .42 | 0, c.width * .4 | 0, c.height * .3 | 0).data; let r = 0, g = 0, b = 0, n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
  const o = { canvas: c, mean: [r / n, g / n, b / n] }; faceCache.set(src, o); return o;
}

// opts: { skin: bool, cloth: null | [h, s, l, k] }
export async function render(p, faceSrc, opts = {}) {
  const [m, f] = await Promise.all([prep(p), prepFace(faceSrc)]);
  const { W, H, N } = m; let base = m.base;
  if (opts.base) { // start from another render of the same photo (e.g. the AI face-swap result)
    const bi = await loadImg(opts.base), bc = document.createElement('canvas'); bc.width = W; bc.height = H; const bx = bc.getContext('2d', { willReadFrequently: true });
    bx.drawImage(bi, 0, 0, W, H); base = bx.getImageData(0, 0, W, H);
  }
  const out = new ImageData(new Uint8ClampedArray(base.data), W, H), d = out.data;
  // 1) body skin -> customer's tone (shading kept: per-channel ratio)
  if (opts.skin && m.bodyMean) {
    const k = f.mean.map((v, i) => Math.max(.5, Math.min(1.9, v / m.bodyMean[i])));
    for (let i = 0; i < N; i++) { const a = m.skin[i] * .92; if (a < .01) continue; const o = i * 4;
      for (let j = 0; j < 3; j++) d[o + j] = d[o + j] * (1 - a) + Math.min(255, d[o + j] * k[j]) * a; }
  }
  // 2) garment colour
  if (opts.cloth) {
    const [th, ts, tl, kk] = opts.cloth;
    for (let i = 0; i < N; i++) { const a = m.cloth[i]; if (a < .01) continue; const o = i * 4;
      const [, , l] = rgb2hsl(d[o], d[o + 1], d[o + 2]), nl = Math.max(.03, Math.min(.97, tl + (l - m.clothL) * kk)), c = hsl2rgb(th, ts, nl);
      for (let j = 0; j < 3; j++) d[o + j] = d[o + j] * (1 - a) + c[j] * a; }
  }
  // 3) the customer's face replaces the model's face area
  if (!opts.noFace) {
  const [bx, by, bw, bh] = m.bbox, pad = Math.round(Math.max(bw, bh) * .06), fw = bw + pad * 2, fh = bh + pad * 2, fx0 = bx - pad, fy0 = by - pad;
  const lc = document.createElement('canvas'); lc.width = fw; lc.height = fh; const lx = lc.getContext('2d', { willReadFrequently: true });
  const fcv = f.canvas, sc = Math.max(fw / fcv.width, fh / fcv.height), dw = fcv.width * sc, dh = fcv.height * sc;
  lx.drawImage(fcv, (fw - dw) / 2, (fh - dh) * .35, dw, dh); // cover, biased to keep forehead/eyes
  { // keep only an oval of the selfie; fade the rim into the customer's own skin colour (no backdrop / model leakage)
    const im = lx.getImageData(0, 0, fw, fh), q = im.data, mc = f.mean;
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) { const e = Math.hypot((x / fw - .5) / .5, (y / fh - .5) / .5), t = Math.max(0, Math.min(1, (e - .78) / .22)), u = t * t * (3 - 2 * t), o = (y * fw + x) * 4;
      for (let j = 0; j < 3; j++) q[o + j] = q[o + j] * (1 - u) + mc[j] * u; }
    lx.putImageData(im, 0, 0);
  }
  const fd = lx.getImageData(0, 0, fw, fh).data, ratio = Math.max(.7, Math.min(1.3, 1 + .4 * (lum(m.faceMean) / lum(f.mean) - 1)));
  for (let y = 0; y < fh; y++) { const py = fy0 + y; if (py < 0 || py >= H) continue;
    for (let x = 0; x < fw; x++) { const px = fx0 + x; if (px < 0 || px >= W) continue; const a = m.face[py * W + px]; if (a < .01) continue;
      const o = (py * W + px) * 4, q = (y * fw + x) * 4; for (let j = 0; j < 3; j++) d[o + j] = d[o + j] * (1 - a) + Math.min(255, fd[q + j] * ratio) * a; } }
  }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').putImageData(out, 0, 0);
  return cv.toDataURL('image/jpeg', .92);
}
const lum = c => .299 * c[0] + .587 * c[1] + .114 * c[2];
window.VT = { render };
