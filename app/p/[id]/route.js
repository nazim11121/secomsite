// GET /p/<id>  — a real, indexable page per product (server-rendered, with Open Graph + JSON-LD)
import { htmlResponse } from '../../views';
import { lib } from '../../server-lib';
import { imgAttrs } from '../../img';

export const dynamic = 'force-dynamic';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
const GENDER = { women: 'Women', men: 'Men', kids: 'Kids' };

const CSS = `.pp{max-width:1000px;margin:0 auto;padding:clamp(16px,4vw,40px) 16px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(20px,4vw,48px);align-items:start}
.pp .pic{border-radius:18px;overflow:hidden;background:var(--bg2);aspect-ratio:3/4}.pp .pic img{width:100%;height:100%;object-fit:cover;object-position:50% 12%;display:block}
.pp h1{font-size:clamp(1.6rem,4vw,2.4rem);margin:4px 0}.pp .price{font-size:1.6rem;font-weight:800;margin:8px 0}.pp .cta{display:grid;gap:10px;margin:18px 0}
.pp .rel{grid-column:1/-1}.pp .rel h2{font-size:1.2rem}.rel .row{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
.rel a{display:block;color:inherit;text-decoration:none}.rel img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:12px}.rel span{display:block;font-size:.85rem;margin-top:6px}
@media(max-width:720px){.pp{grid-template-columns:1fr}}`;

export async function GET(request, { params }) {
  const { id } = await params;
  const L = lib();
  const all = L.products();
  const p = all.find((x) => String(x.id) === String(id));
  if (!p) {
    return new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Not found — VESTIA</title><p style="font-family:sans-serif;padding:32px">Product not found. <a href="/">Back to the shop</a></p>', { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
  const origin = new URL(request.url).origin, url = origin + '/p/' + p.id, img = p.img ? origin + '/' + p.img : '';
  const gender = GENDER[p.gender] || cap(p.gender), kind = cap(p.type);
  const title = p.name + ' — ' + gender + ' ' + kind + ' | VESTIA';
  const desc = 'Buy ' + p.name + ' (' + gender + ' ' + kind + ') for $' + Math.round(p.price) + '. Try it on with your own photo before you buy.';
  const crumbs = [{ n: 'Home', u: origin + '/' }, { n: gender, u: origin + '/' + p.gender }, { n: kind, u: origin + '/' + p.gender + '/' + p.type }, { n: p.name, u: url }];
  const bc = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.n, item: c.u })) };
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, image: img ? [img] : undefined, category: gender + ' ' + kind, description: desc, offers: { '@type': 'Offer', url, price: p.price, priceCurrency: 'USD', availability: 'https://schema.org/InStock' } };
  if (p.rc > 0) ld.aggregateRating = { '@type': 'AggregateRating', ratingValue: p.ra, reviewCount: p.rc };
  const wa = String(process.env.WHATSAPP_NUMBER || '').replace(/[^0-9]/g, '');
  const waText = encodeURIComponent('Hello VESTIA, I would like to order: ' + p.name + ' — $' + Math.round(p.price)) + '%0A' + encodeURIComponent(url);
  const rel = all.filter((x) => x.gender === p.gender && x.id !== p.id && x.img).slice(0, 4);
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="product"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}">${img ? '<meta property="og:image" content="' + esc(img) + '">' : ''}
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/assets/css/style.css">
<script>(function(){var d=document.documentElement,t=localStorage.getItem('theme');d.dataset.theme=t||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');})();</script>
<style>${CSS}</style>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<script type="application/ld+json">${JSON.stringify([ld, bc]).replace(/</g, '\u003c')}</script>
</head><body>
<header class="nav"><a class="logo" href="/">VEST<span>IA</span></a><nav class="links"><a href="/women">Women</a><a href="/men">Men</a><a href="/kids">Kids</a><a href="/studio.html">Try-on Studio</a><a href="/track">Track order</a></nav></header>
<main class="pp">
  <nav class="crumbs" aria-label="Breadcrumb" style="grid-column:1/-1;font-size:.85rem;color:var(--mut)"><a href="/">Home</a> › <a href="/${p.gender}">${esc(gender)}</a> › <a href="/${p.gender}/${esc(p.type)}">${esc(kind)}</a> › ${esc(p.name)}</nav>
  <div class="pic">${img ? '<img ' + imgAttrs(p.img, '(max-width:720px) 100vw, 480px', [640, 828, 1080]) + ' alt="' + esc(p.name) + '" fetchpriority="high">' : ''}</div>
  <div>
    <p class="eyebrow">${esc(gender)} · ${esc(kind)}</p>
    <h1>${esc(p.name)}</h1>${p.bn ? '<p class="muted">' + esc(p.bn) + '</p>' : ''}
    <p class="price">$${Math.round(p.price)}</p>${p.rc > 0 ? '<p class="muted">★ ' + p.ra + ' (' + p.rc + ' reviews)</p>' : ''}
    <div class="cta">
      <a class="btn primary wide" href="/#p=${p.id}">Choose size &amp; add to cart</a>
      <a class="btn ghost wide" href="/#p=${p.id}">✨ Try it on with my face</a>
      ${wa ? '<a class="btn wa wide" target="_blank" rel="noopener" href="https://wa.me/' + wa + '?text=' + waText + '">💬 Order on WhatsApp</a>' : ''}
    </div>
  </div>
  ${rel.length ? '<section class="rel"><h2>More in ' + esc(gender) + '</h2><div class="row">' + rel.map((r) => '<a href="/p/' + r.id + '"><img ' + imgAttrs(r.img, '(max-width:520px) 45vw, 200px', [256, 384]) + ' alt="' + esc(r.name) + '" loading="lazy"><span>' + esc(r.name) + ' · $' + Math.round(r.price) + '</span></a>').join('') + '</div></section>' : ''}
</main></body></html>`;
  return htmlResponse(html);
}
