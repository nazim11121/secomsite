// GET /  (home page). Server-rendered: product cards + structured data are injected for search engines;
// assets/js/app.js replaces them with the interactive version on load.
import { readView, htmlResponse } from './views';
import { lib } from './server-lib';
import { imgAttrs } from './img';

export const dynamic = 'force-dynamic'; // products come from the database (admin edits show immediately)

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const card = (p) => '<article class="card"><div class="thumb">' + (p.img ? '<img ' + imgAttrs(p.img, '(max-width:520px) 50vw, 300px') + ' alt="' + esc(p.name) + '" loading="lazy">' : '') +
  '</div><div class="meta"><div><h3><a href="/p/' + p.id + '">' + esc(p.name) + '</a></h3></div><b>$' + Math.round(p.price) + '</b></div></article>';

const GN = { women: 'Women', men: 'Men', kids: 'Kids' };
function deptLinks(products) {
  let types = []; try { types = lib().types(); } catch (e) { return ''; }
  return Object.keys(GN).map((g) => {
    const inG = products.filter((p) => p.gender === g); if (!inG.length) return '';
    return '<div><a class="d" href="/' + g + '">' + GN[g] + '</a>' + types.filter((t) => inG.some((p) => p.type === t.key)).map((t) => '<a href="/' + g + '/' + t.key + '">' + esc(t.en) + '</a>').join('') + '</div>';
  }).join('');
}

export function GET(request) {
  let html = readView('index.html'), products = [];
  try { products = lib().products(); } catch (e) { /* page still works: app.js loads products from /api */ }
  const origin = (process.env.SITE_URL || new URL(request.url).origin).replace(/\/+$/, '');
  const gv = process.env.GOOGLE_SITE_VERIFICATION, bv = process.env.BING_SITE_VERIFICATION;
  const verify = (gv ? '<meta name="google-site-verification" content="' + esc(gv) + '">\n' : '') + (bv ? '<meta name="msvalidate.01" content="' + esc(bv) + '">\n' : '');
  html = html
    .replace('<div class="grid" id="grid"></div>', () => '<div class="grid" id="grid">' + products.map(card).join('') + '</div>')
    .replace('<div class="grid" id="featGrid"></div>', () => '<div class="grid" id="featGrid">' + products.filter((p) => p.featured).slice(0, 8).map(card).join('') + '</div>')
    .replace('<nav class="seo-links" id="seoLinks" aria-label="Departments"></nav>', () => '<nav class="seo-links" id="seoLinks" aria-label="Departments">' + deptLinks(products) + '</nav>')
    .replace('</head>', () => verify + '<link rel="canonical" href="' + origin + '/">\n<meta property="og:type" content="website">\n<meta property="og:title" content="VESTIA — Fashion for men, women &amp; kids">\n</head>');
  const ld = { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: products.slice(0, 50).map((p, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Product', name: p.name, image: origin + '/' + p.img, offers: { '@type': 'Offer', price: p.price, priceCurrency: 'USD' } } })) };
  const site = [{ '@context': 'https://schema.org', '@type': 'Organization', name: 'VESTIA', url: origin + '/', logo: origin + '/favicon.svg' }, { '@context': 'https://schema.org', '@type': 'WebSite', name: 'VESTIA', url: origin + '/' }];
  html = html.replace('</body>', () => site.map((o) => '<script type="application/ld+json">' + JSON.stringify(o) + '</script>').join('\n') + '\n<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\u003c') + '</script>\n</body>');
  return htmlResponse(html);
}
