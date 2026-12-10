// Server-rendered category pages: /women, /men, /kids and /women/saree ...
// Real URLs with their own title, description, breadcrumbs and product links, so search engines can index each department.
import { htmlResponse } from './views';
import { lib } from './server-lib';
import { imgAttrs } from './img';

export const GENDERS = { women: 'Women', men: 'Men', kids: 'Kids' };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');

const CSS = `.cp{max-width:1200px;margin:0 auto;padding:clamp(16px,4vw,40px) clamp(14px,4vw,40px)}
.crumbs{font-size:.85rem;color:var(--mut);margin-bottom:10px}.crumbs a{color:inherit}
.cp h1{font-size:clamp(1.8rem,4.5vw,3rem);margin:4px 0 8px}.cp .intro{color:var(--mut);max-width:760px}
.cp .sib{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0 6px}.cp .sib a{padding:7px 14px;border-radius:99px;border:1px solid var(--line);background:var(--card);color:var(--ink);text-decoration:none;font-weight:600;font-size:.88rem}
.cp .sib a.on,.cp .sib a:hover{background:var(--grad);color:#fff;border-color:transparent}
.clink{display:block;color:inherit;text-decoration:none}.cp .cta{margin-top:26px}
.cp .more{margin-top:34px;color:var(--mut);font-size:.92rem}.cp .more a{color:var(--ink);font-weight:600;margin-right:12px}`;

// the data a category page needs, or null when there is nothing worth indexing
export function categoryData(gender, typeKey) {
  if (!GENDERS[gender]) return null;
  const L = lib(), all = L.products().filter((p) => p.gender === gender);
  const types = L.types(), byKey = Object.fromEntries(types.map((t) => [t.key, t]));
  const kinds = types.filter((t) => all.some((p) => p.type === t.key));
  if (typeKey) {
    const kind = byKey[typeKey]; const list = all.filter((p) => p.type === typeKey);
    if (!kind || !list.length) return null;
    return { gender, kind, list, kinds };
  }
  return all.length ? { gender, kind: null, list: all, kinds } : null;
}

const card = (p) => '<article class="card"><a class="clink" href="/p/' + p.id + '"><div class="thumb">' + (p.img ? '<img ' + imgAttrs(p.img, '(max-width:520px) 50vw, 280px') + ' alt="' + esc(p.name) + '" loading="lazy" width="480" height="600">' : '') +
  (p.tag ? '<i class="tag">' + esc(p.tag) + '</i>' : '') + '</div><div class="meta"><div><h2 class="cn">' + esc(p.name) + '</h2></div><b>$' + Math.round(p.price) + '</b></div>' +
  (p.rc > 0 ? '<div class="rate">★ ' + p.ra + ' <small>(' + p.rc + ')</small></div>' : '') + '</a></article>';

export function categoryResponse(request, gender, typeKey) {
  const d = categoryData(gender, typeKey);
  if (!d) {
    return new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Not found — VESTIA</title><p style="font-family:sans-serif;padding:32px">Nothing here. <a href="/">Back to the shop</a></p>', { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
  const origin = (process.env.SITE_URL || new URL(request.url).origin).replace(/[/]+$/, ''), G = GENDERS[gender], K = d.kind ? d.kind.en : '';
  const path = '/' + gender + (d.kind ? '/' + d.kind.key : ''), url = origin + path;
  const prices = d.list.map((p) => p.price), lo = Math.round(Math.min(...prices)), hi = Math.round(Math.max(...prices));
  const kindNames = d.kinds.map((k) => k.en);
  const h1 = d.kind ? G + ' ' + K : G + "'s fashion";
  const title = d.kind ? G + ' ' + K + ' — Buy Online | VESTIA' : G + ' — ' + kindNames.slice(0, 3).join(', ') + ' & more | VESTIA';
  const desc = d.kind
    ? 'Browse ' + d.list.length + ' ' + K + ' style' + (d.list.length > 1 ? 's' : '') + ' for ' + G.toLowerCase() + ', from $' + lo + (hi > lo ? ' to $' + hi : '') + '. Try any piece on with your own photo before you buy.'
    : 'Shop ' + d.list.length + ' styles for ' + G.toLowerCase() + ': ' + kindNames.join(', ') + '. Prices from $' + lo + '. Try any piece on with your own photo before you buy.';
  const crumbs = [{ n: 'Home', u: origin + '/' }, { n: G, u: origin + '/' + gender }];
  if (d.kind) crumbs.push({ n: K, u: url });
  const ld = [
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.n, item: c.u })) },
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: h1, url, description: desc, mainEntity: { '@type': 'ItemList', itemListElement: d.list.slice(0, 50).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: origin + '/p/' + p.id, name: p.name })) } }
  ];
  const sib = d.kinds.map((k) => '<a href="/' + gender + '/' + k.key + '"' + (d.kind && d.kind.key === k.key ? ' class="on"' : '') + '>' + esc(k.en) + '</a>').join('');
  const others = Object.keys(GENDERS).filter((g) => g !== gender).map((g) => '<a href="/' + g + '">' + GENDERS[g] + '</a>').join('');
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}">${d.list[0].img ? '<meta property="og:image" content="' + esc(origin + '/' + d.list[0].img) + '">' : ''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/css/style.css">
<script>(function(){var d=document.documentElement,t=localStorage.getItem('theme');d.dataset.theme=t||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');})();</script>
<style>${CSS}</style>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head><body>
<header class="nav"><a class="logo" href="/">VEST<span>IA</span></a><nav class="links"><a href="/women">Women</a><a href="/men">Men</a><a href="/kids">Kids</a><a href="/studio.html">Try-on Studio</a><a href="/track">Track order</a></nav></header>
<main class="cp">
  <nav class="crumbs" aria-label="Breadcrumb">${crumbs.map((c, i) => (i < crumbs.length - 1 ? '<a href="' + esc(c.u.replace(origin, '')) + '">' + esc(c.n) + '</a> › ' : esc(c.n))).join('')}</nav>
  <h1>${esc(h1)}</h1>
  <p class="intro">${esc(desc)}</p>
  <div class="sib">${d.kind ? '<a href="/' + gender + '">All ' + esc(G) + '</a>' : ''}${sib}</div>
  <div class="grid">${d.list.map(card).join('')}</div>
  <p class="cta"><a class="btn primary" href="/#shop">Filter, compare &amp; try on in the shop</a></p>
  <p class="more">More departments: ${others}</p>
</main></body></html>`;
  return htmlResponse(html);
}
