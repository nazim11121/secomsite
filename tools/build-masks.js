// Build-time tool: runs Google MediaPipe "selfie_multiclass" in headless Chrome over every product photo and writes
//   public/assets/img/masks/<photo>.png  (category*50 in the red channel: 0 bg, 1 hair, 2 body-skin, 3 face-skin, 4 clothes, 5 other)
//   data/tryon.json                      (which products support the full-face try-on)
// Usage: node server.js (other terminal), then: node tools/build-masks.js "<path to chrome.exe>"
// Needs: npm i --no-save puppeteer-core   (internet access for the MediaPipe CDN / model)
const fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.join(__dirname, '..');
(async () => {
  const b = await puppeteer.launch({ executablePath: process.argv[2] || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const pg = await b.newPage(); pg.on('pageerror', e => console.log('ERR', e.message));
  await pg.goto('http://localhost:3000/', { waitUntil: 'networkidle0' });
  const prods = await pg.evaluate(async () => (await (await fetch('api?action=products')).json()).map(p => ({ id: p.id, img: p.img, head: p.head })));
  const res = await pg.evaluate(async prods => {
    const V = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
    const { FilesetResolver, ImageSegmenter } = await import(V + '/vision_bundle.mjs');
    const seg = await ImageSegmenter.createFromOptions(await FilesetResolver.forVisionTasks(V + '/wasm'), {
      baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite', delegate: 'CPU' },
      runningMode: 'IMAGE', outputCategoryMask: true, outputConfidenceMasks: false });
    const out = {};
    for (const p of prods) {
      if (!p.head) continue;
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = p.img; });
      const r = seg.segment(img), m = r.categoryMask, w = m.width, h = m.height, cat = m.getAsUint8Array();
      const c = [0, 0, 0, 0, 0, 0]; let sx = 0, sy = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
      for (let i = 0; i < w * h; i++) { c[cat[i]]++; if (cat[i] === 3) { const x = i % w, y = (i / w) | 0; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      const n = w * h, fc = c[3];
      const cx = fc ? sx / fc / w : -1, cy = fc ? sy / fc / h : -1, bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      const ok = fc / n >= .005 && Math.hypot(cx - p.head.cx, cy - p.head.cy) <= .1 && bw >= 40 && bw / bh > .55 && bw / bh < 1.5;
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'), id = x.createImageData(w, h);
      for (let i = 0; i < n; i++) { id.data[i * 4] = cat[i] * 50; id.data[i * 4 + 3] = 255; } x.putImageData(id, 0, 0);
      out[p.img.split('/').pop()] = { ok, cloth: c[4] / n >= .05, skin: c[2] > 400, face: +(fc / n * 100).toFixed(2), dist: +Math.hypot(cx - p.head.cx, cy - p.head.cy).toFixed(3), png: cv.toDataURL('image/png') };
      r.close();
    }
    return out;
  }, prods);
  const tryon = {};
  for (const [k, v] of Object.entries(res)) {
    fs.writeFileSync(path.join(ROOT, 'public/assets/img/masks', k.replace(/\.[^.]+$/, '') + '.png'), Buffer.from(v.png.split(',')[1], 'base64'));
    const { png, ...rest } = v; tryon[k] = rest; console.log(k, JSON.stringify(rest));
  }
  fs.writeFileSync(path.join(ROOT, 'data/tryon.json'), JSON.stringify(tryon, null, 1));
  await b.close();
})();
