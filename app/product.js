// Product page for both languages: /p/<id> and /bn/p/<id> (server-rendered, Open Graph + JSON-LD)
import { htmlResponse } from './views';
import { lib } from './server-lib';
import { imgAttrs } from './img';
import { siteOrigin, esc, GN, headMeta, ratingMarkupOn } from './seo';

const CSS = `.pp{max-width:1000px;margin:0 auto;padding:clamp(16px,4vw,40px) 16px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(20px,4vw,48px);align-items:start}
.pp .pic{border-radius:18px;overflow:hidden;background:var(--bg2);aspect-ratio:3/4}.pp .pic img{width:100%;height:100%;object-fit:cover;object-position:50% 12%;display:block}
.pp h1{font-size:clamp(1.6rem,4vw,2.4rem);margin:4px 0}.pp .price{font-size:1.6rem;font-weight:800;margin:8px 0}.pp .cta{display:grid;gap:10px;margin:18px 0}
.about{margin-top:8px}.about h2{font-size:1.1rem}.about p{color:var(--mut);line-height:1.6}.spec{display:grid;grid-template-columns:auto 1fr;gap:6px 16px;margin:14px 0}.spec dt{color:var(--mut);font-size:.85rem}.spec dd{margin:0;font-weight:600}
.pp .rel{grid-column:1/-1}.pp .rel h2{font-size:1.2rem}.rel .row{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
.rel a{display:block;color:inherit;text-decoration:none}.rel img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:12px}.rel span{display:block;font-size:.85rem;margin-top:6px}
.langsw{margin-left:auto;font-size:.85rem;color:var(--mut)}
@media(max-width:720px){.pp{grid-template-columns:1fr}}`;

const T = {
  en: { buy: 'Buy', home: 'Home', about: (k) => 'About this ' + k, avail: 'available in sizes', tryTxt: 'Not sure how it will look on you? Use the virtual try-on to see it on your own photo before you buy.', for: 'For', kind: 'Kind', sizes: 'Sizes', price: 'Price', rating: 'Rating', reviews: 'reviews', size: 'Choose size & add to cart', tryBtn: '✨ Try it on with my face', more: 'More in', studio: 'Try-on Studio', track: 'Track order', wa: '💬 Order on WhatsApp', lang: 'বাংলা', waHi: 'Hello VESTIA, I would like to order: ', nf: 'Product not found.', back: 'Back to the shop', fallback: (n, k, g, s) => n + ' is a ' + k + ' for ' + g + ' at VESTIA, available in sizes ' + s + '. Not sure how it will look on you? Use the virtual try-on to see it on your own photo before you buy.' },
  bn: { buy: 'কিনুন', home: 'হোম', about: (k) => k + ' সম্পর্কে', avail: 'সাইজ', tryTxt: 'আপনাকে কেমন লাগবে নিশ্চিত নন? কেনার আগে ভার্চুয়াল ট্রাই-অন দিয়ে নিজের ছবিতে দেখে নিন।', for: 'কাদের জন্য', kind: 'ধরন', sizes: 'সাইজ', price: 'দাম', rating: 'রেটিং', reviews: 'রিভিউ', size: 'সাইজ বেছে কার্টে যোগ করুন', tryBtn: '✨ নিজের ছবিতে ট্রাই-অন করুন', more: 'আরও', studio: 'ট্রাই-অন স্টুডিও', track: 'অর্ডার ট্র্যাক', wa: '💬 WhatsApp-এ অর্ডার করুন', lang: 'English', waHi: 'হ্যালো VESTIA, আমি অর্ডার করতে চাই: ', nf: 'পণ্যটি পাওয়া যায়নি।', back: 'দোকানে ফিরুন', fallback: (n, k, g, s) => n + ' — ' + g + ' জন্য ' + k + ', VESTIA-তে সাইজ: ' + s + '। কেনার আগে ভার্চুয়াল ট্রাই-অন দিয়ে নিজের ছবিতে দেখে নিন।' },
};

export function productResponse(request, id, lang = 'en') {
  const bn = lang === 'bn', t = T[lang], pre = bn ? '/bn' : '';
  const L = lib(), all = L.products();
  const p = all.find((x) => String(x.id) === String(id));
  if (!p) return new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="robots" content="noindex"><title>' + t.nf + ' — VESTIA</title><p style="font-family:sans-serif;padding:32px">' + t.nf + ' <a href="' + (bn ? '/bn' : '/') + '">' + t.back + '</a></p>', { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  const origin = siteOrigin(request), path = pre + '/p/' + p.id, url = origin + path, img = p.img ? origin + '/' + p.img : '';
  const types = L.types(), tRow = types.find((x) => x.key === p.type);
  const gender = GN[lang][p.gender] || p.gender, kindEn = tRow ? tRow.en : p.type, kind = bn && tRow && tRow.bn ? tRow.bn : kindEn;
  const name = (bn && p.bn) || p.name;
  const title = bn ? name + ' — ' + gender + ' ' + kind + ' | VESTIA' : name + ' — ' + gender + ' ' + kind + ' | VESTIA';
  const text = (bn && p.description_bn) || p.description || '';
  const real = String(text).split(/\s+/).join(' ').trim();
  const desc = real ? real : bn ? name + ' (' + gender + ' ' + kind + ') — $' + Math.round(p.price) + '। কেনার আগে নিজের ছবিতে ট্রাই-অন করে দেখুন।' : 'Buy ' + p.name + ' (' + gender + ' ' + kind + ') for $' + Math.round(p.price) + '. Try it on with your own photo before you buy.';
  const DEF = { women: 'XS, S, M, L, XL', men: 'S, M, L, XL, XXL', kids: '2-3Y, 4-5Y, 6-7Y, 8-9Y' };
  const sizes = tRow && tRow.sizes ? tRow.sizes.split(',').map((x) => x.trim()).join(', ') : DEF[p.gender] || '';
  const paras = (txt) => String(txt || '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean).map((x) => '<p>' + esc(x).split(String.fromCharCode(10)).join('<br>') + '</p>').join('');
  const about = '<section class="about"><h2>' + esc(t.about(kind.toLowerCase ? kind.toLowerCase() : kind)) + '</h2>' +
    (real ? paras(text) : '<p>' + esc(t.fallback(name, kind.toLowerCase(), gender.toLowerCase(), sizes)) + '</p>') +
    '<dl class="spec"><dt>' + t.for + '</dt><dd>' + esc(gender) + '</dd><dt>' + t.kind + '</dt><dd>' + esc(kind) + '</dd><dt>' + t.sizes + '</dt><dd>' + esc(sizes) + '</dd><dt>' + t.price + '</dt><dd>$' + Math.round(p.price) + '</dd>' +
    (p.rc > 0 ? '<dt>' + t.rating + '</dt><dd>★ ' + p.ra + ' (' + p.rc + ' ' + t.reviews + ')</dd>' : '') + '</dl></section>';
  const crumbs = [{ n: t.home, u: origin + (bn ? '/bn' : '/') }, { n: gender, u: origin + pre + '/' + p.gender }, { n: kind, u: origin + pre + '/' + p.gender + '/' + p.type }, { n: name, u: url }];
  const bc = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.n, item: c.u })) };
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name, inLanguage: lang, image: img ? [img] : undefined, category: gender + ' ' + kind, description: desc, sku: 'VESTIA-' + p.id, brand: { '@type': 'Brand', name: 'VESTIA' }, offers: { '@type': 'Offer', url, price: p.price, priceCurrency: 'USD', availability: 'https://schema.org/InStock' } };
  if (p.rc > 0 && ratingMarkupOn()) ld.aggregateRating = { '@type': 'AggregateRating', ratingValue: p.ra, reviewCount: p.rc };
  const wa = String(process.env.WHATSAPP_NUMBER || '').replace(/[^0-9]/g, '');
  const waText = encodeURIComponent(t.waHi + name + ' — $' + Math.round(p.price)) + '%0A' + encodeURIComponent(url);
  const rel = all.filter((x) => x.gender === p.gender && x.id !== p.id && x.img).slice(0, 4);
  const meta = headMeta({ origin, path, title, desc, image: p.img || undefined, type: 'product', lang, alt: { en: '/p/' + p.id, bn: '/bn/p/' + p.id } });
  const html = `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${meta}
<link rel="stylesheet" href="/assets/css/style.css">
<script>(function(){var d=document.documentElement,t=localStorage.getItem('theme');d.dataset.theme=t||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');${bn ? 'try{localStorage.setItem("lang","bn")}catch(e){}' : ''}})();</script>
<link rel="stylesheet" href="/assets/css/logo.css">
<style>${CSS}</style>
<script type="application/ld+json">${JSON.stringify([ld, bc]).split('<').join('\\u003c')}</script>
</head><body>
<header class="nav"><a class="logo" href="${bn ? '/bn' : '/'}">VEST<span>IA</span></a><nav class="links"><a href="${pre}/women">${GN[lang].women}</a><a href="${pre}/men">${GN[lang].men}</a><a href="${pre}/kids">${GN[lang].kids}</a><a href="/studio.html">${t.studio}</a><a href="/track">${t.track}</a><a class="langsw" hreflang="${bn ? 'en' : 'bn'}" href="${bn ? '' : '/bn'}/p/${p.id}">${t.lang}</a></nav></header>
<main class="pp">
  <nav class="crumbs" aria-label="Breadcrumb" style="grid-column:1/-1;font-size:.85rem;color:var(--mut)"><a href="${bn ? '/bn' : '/'}">${t.home}</a> › <a href="${pre}/${p.gender}">${esc(gender)}</a> › <a href="${pre}/${p.gender}/${esc(p.type)}">${esc(kind)}</a> › ${esc(name)}</nav>
  <div class="pic">${img ? '<img ' + imgAttrs(p.img, '(max-width:720px) 100vw, 480px', [640, 828, 1080]) + ' alt="' + esc(name + ' – ' + kind + ' (' + gender + ')') + '" fetchpriority="high">' : ''}</div>
  <div>
    <p class="eyebrow">${esc(gender)} · ${esc(kind)}</p>
    <h1>${esc(name)}</h1>${!bn && p.bn ? '<p class="muted" lang="bn">' + esc(p.bn) + '</p>' : ''}
    <p class="price">$${Math.round(p.price)}</p>${p.rc > 0 ? '<p class="muted">★ ' + p.ra + ' (' + p.rc + ' ' + t.reviews + ')</p>' : ''}
    <div class="cta">
      <a class="btn primary wide" href="/#p=${p.id}">${esc(t.size)}</a>
      <a class="btn ghost wide" href="/#p=${p.id}">${t.tryBtn}</a>
      ${wa ? '<a class="btn wa wide" target="_blank" rel="noopener" href="https://wa.me/' + wa + '?text=' + waText + '">' + t.wa + '</a>' : ''}
    </div>
    ${about}
  </div>
  ${rel.length ? '<section class="rel"><h2>' + t.more + ' ' + esc(gender) + '</h2><div class="row">' + rel.map((r) => '<a href="' + pre + '/p/' + r.id + '"><img ' + imgAttrs(r.img, '(max-width:520px) 45vw, 200px', [256, 384]) + ' alt="' + esc(((bn && r.bn) || r.name) + ' – ' + ((types.find((x) => x.key === r.type) || {}).en || r.type)) + '" loading="lazy"><span>' + esc((bn && r.bn) || r.name) + ' · $' + Math.round(r.price) + '</span></a>').join('') + '</div></section>' : ''}
</main></body></html>`;
  return htmlResponse(html);
}
