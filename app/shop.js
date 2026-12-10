// Builds the interactive shop page (home + every category page, English and Bangla) from views/index.html,
// with server-rendered head, product cards, footer links for search engines.
import { readView, htmlResponse } from './views';
import { lib } from './server-lib';
import { imgAttrs } from './img';
import { deptLinks } from './dept';
import { applyHead, esc, GN } from './seo';

export const CSS = `.cat-head{margin-bottom:14px}.crumbs{font-size:.85rem;color:var(--mut);margin-bottom:10px}.crumbs a{color:inherit}
.cat-head h1{font-size:clamp(1.8rem,4.5vw,3rem);margin:4px 0 8px}.cat-head .intro{color:var(--mut);max-width:760px}
.cat-head .sib{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0 6px}.cat-head .sib a{padding:7px 14px;border-radius:99px;border:1px solid var(--line);background:var(--card);color:var(--ink);text-decoration:none;font-size:.9rem}
.cat-head .sib a.on,.cat-head .sib a:hover{background:var(--grad);color:#fff;border-color:transparent}
.hero p.h1{font-family:Georgia,"Times New Roman",serif;font-weight:700;letter-spacing:-.02em;font-size:clamp(2.6rem,6.5vw,5.2rem);line-height:1.02;margin:0 0 .4em}
.hero p.h1 em{font-style:italic;background:var(--grad);-webkit-background-clip:text;background-clip:text;color:transparent}
.clink{display:block;color:inherit;text-decoration:none}`;

// server-rendered product card (the page script replaces it with the interactive one)
export function card(p, lang, kinds) {
  const kn = kinds[p.type] || p.type, nm = (lang === 'bn' && p.bn) || p.name;
  return '<article class="card"><a class="clink" href="' + (lang === 'bn' ? '/bn' : '') + '/p/' + p.id + '"><div class="thumb">' + (p.img ? '<img ' + imgAttrs(p.img, '(max-width:520px) 50vw, 280px') + ' alt="' + esc(nm + ' – ' + kn) + '" loading="lazy">' : '') +
    (p.tag ? '<i class="tag">' + esc(p.tag) + '</i>' : '') + '</div><div class="meta"><div><h3 class="cn">' + esc(nm) + '</h3></div><b>$' + Math.round(p.price) + '</b></div>' +
    (p.rc > 0 ? '<div class="rate">★ ' + p.ra + ' <small>(' + p.rc + ')</small></div>' : '') + '</a></article>';
}

export const kindMap = (lang) => { try { return Object.fromEntries(lib().types().map((t) => [t.key, lang === 'bn' && t.bn ? t.bn : t.en])); } catch (e) { return {}; } };


const CLICK_FIX = '<script>document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a");var h=a&&a.getAttribute("href");if(h&&h.length>1&&h[0]==="#"&&h.slice(0,3)!=="#p="){var t=document.querySelector(h);if(t){e.preventDefault();t.scrollIntoView({behavior:"smooth"});}}},true);</script>';

// Strip under the hero. Offers are managed in the admin panel (Offers tab): only active ones show; if every offer is off the strip is hidden.
// With no offers saved at all, it falls back to real facts from the catalogue (Sale/New tags, lowest price) and settings (free delivery, WhatsApp).
function offers(all) {
  let rows = []; try { rows = lib().offers(); } catch (e) { /* table missing: fall back to automatic facts */ }
  if (rows.length) return rows.filter((r) => r.active).map((r) => ({ en: r.text, bn: r.text_bn || r.text }));
  const out = [], sale = all.filter((p) => p.tag === 'Sale').length, fresh = all.filter((p) => p.tag === 'New').length, free = Math.max(0, Number(process.env.FREE_DELIVERY_OVER) || 0);
  const lo = all.length ? Math.round(Math.min(...all.map((p) => p.price))) : 0;
  if (free) out.push({ en: 'Free delivery over $' + free, bn: '$' + free + '-এর বেশি কিনলে ফ্রি ডেলিভারি' });
  if (sale) out.push({ en: sale + ' style' + (sale > 1 ? 's' : '') + ' on Sale', bn: sale + 'টি স্টাইল সেলে' });
  if (fresh) out.push({ en: fresh + ' new style' + (fresh > 1 ? 's' : ''), bn: fresh + 'টি নতুন স্টাইল' });
  if (lo) out.push({ en: 'Prices from $' + lo, bn: 'দাম শুরু $' + lo + ' থেকে' });
  out.push({ en: 'Try on with your own face before you buy', bn: 'কেনার আগে নিজের মুখে ট্রাই-অন' });
  if (String(process.env.WHATSAPP_NUMBER || '').replace(/[^0-9]/g, '')) out.push({ en: 'Order on WhatsApp', bn: 'WhatsApp-এ অর্ডার করুন' });
  return out;
}

// o: { request-derived origin, lang, path, alt, title, desc, image, headHtml, list, preset, ld[], verify, home }
export function shopPage(o) {
  const lang = o.lang || 'en', all = (() => { try { return lib().products(); } catch (e) { return []; } })(), kinds = kindMap(lang);
  let html = readView('index.html');
  const base = lang === 'bn' ? '<base href="/">' : o.preset ? '<base href="/">' : '';
  const feat = all.filter((p) => p.featured).slice(0, 8);
  const headTail = (o.verify || '') + (o.preset ? '<style>' + CSS + '</style>\n<script>window.VESTIA_PRESET=' + JSON.stringify(o.preset) + ';</script>\n' : '<style>' + CSS + '</style>\n') +
    (o.ld || []).map((x) => '<script type="application/ld+json">' + JSON.stringify(x).split('<').join('\\u003c') + '</script>').join('\n') + '\n';
  html = html
    .replace('<html lang="en">', () => '<html lang="' + lang + '">')
    .replace('<head>', () => '<head>' + (base ? '\n' + base : '') + (lang === 'bn' ? '\n<script>try{localStorage.setItem("lang","bn")}catch(e){}</script>' : ''))
    .replace('<div class="grid" id="grid"></div>', () => '<div class="grid" id="grid">' + o.list.slice(0, 12).map((p) => card(p, lang, kinds)).join('') + (o.list.length > 12 ? '<noscript>' + o.list.slice(12).map((p) => card(p, lang, kinds)).join('') + '</noscript>' : '') + '</div>')
    .replace('<div class="hero-tiles" id="heroTiles"></div>', () => '<div class="hero-tiles" id="heroTiles">' + ['women', 'men', 'kids'].map((g, i) => {
      const hp = all.find((p) => p.gender === g && p.img); if (!hp) return '';
      return '<a class="tile" href="#shop" data-g="' + g + '"><img class="ld" ' + imgAttrs(hp.img, '(max-width:520px) 45vw, 260px', [384, 640]) + ' alt="' + esc(GN[lang][g] + ' – ' + (kinds[hp.type] || hp.type)) + '"' + (i === 0 ? ' fetchpriority="high"' : ' loading="lazy"') + '><span>' + GN[lang][g] + '</span></a>';
    }).join('') + '</div>')
    .replace('<div class="marquee" id="marquee" aria-hidden="true"></div>', () => {
      const items = offers(all), row = items.map((n) => '<span data-en="' + esc(n.en) + '" data-bn="' + esc(n.bn) + '">' + esc(lang === 'bn' ? n.bn : n.en) + '</span>').join('');
      return items.length ? '<div class="marquee" aria-label="' + (lang === 'bn' ? 'অফার' : 'Offers') + '"><div class="mq-track">' + row + row + '</div></div>' : '';
    })
    .replace('<div class="grid" id="featGrid"></div>', () => '<div class="grid" id="featGrid">' + feat.map((p) => card(p, lang, kinds)).join('') + '</div>')
    .replace('<nav class="seo-links" id="seoLinks" aria-label="Departments"></nav>', () => '<nav class="seo-links" id="seoLinks" aria-label="Departments">' + deptLinks(all, lang) + '</nav>')
    .replace('href="/about"', () => 'href="' + (lang === 'bn' ? '/bn' : '') + '/about"').replace('href="/contact"', () => 'href="' + (lang === 'bn' ? '/bn' : '') + '/contact"').replace('href="/orders"', () => 'href="' + (lang === 'bn' ? '/bn' : '') + '/orders"').replace('id="sfHome" href="/"', () => 'id="sfHome" href="' + (lang === 'bn' ? '/bn' : '/') + '"');
  if (o.headHtml) {
    html = html.replace('<h1 data-i18n-html="hero.h1">', () => '<p class="h1" data-i18n-html="hero.h1">').replace('first.</h1>', () => 'first.</p>')
      .replace('<h2 data-i18n="shop.title">The collection</h2>', () => o.headHtml);
  }
  html = applyHead(html, { origin: o.origin, path: o.path, title: o.title, desc: o.desc, image: o.image, lang, alt: o.alt, type: 'website' });
  html = html.replace('</head>', () => headTail + '</head>');
  if (base) html = html.replace('</body>', () => CLICK_FIX + '</body>');
  return htmlResponse(html);
}

export { GN };

// Non-shop pages (About, product, track) are built on the SAME template, so header, footer, cart, search and
// language switch are identical everywhere. The shop sections stay in the DOM (hidden) so the page script runs unchanged.
// o: { origin, lang ('en'|'bn'|'auto'), path, alt, title, desc, image, type, noindex, ld[], css, links[], body, mainClass, scripts, langMode }
export function contentPage(o) {
  const lang = o.lang === 'bn' ? 'bn' : 'en', bn = lang === 'bn', pre = bn ? '/bn' : '';
  const all = (() => { try { return lib().products(); } catch (e) { return []; } })();
  let html = readView('index.html');
  const switcher = o.langMode === 'reload'
    ? 'try{localStorage.setItem("lang",(localStorage.getItem("lang")==="bn")?"en":"bn")}catch(x){}location.reload()'
    : 'try{localStorage.setItem("lang","' + (bn ? 'en' : 'bn') + '")}catch(x){}location.href="' + (o.alt ? (bn ? o.alt.en : o.alt.bn) : '/') + '"';
  const lq = pre + '/?q=';
  const guard = '<script>(function(){var d=document;d.addEventListener("click",function(e){var t=e.target;if(t.closest&&t.closest("#langBtn")){e.stopImmediatePropagation();e.preventDefault();' + switcher + '}' +
    'var al=t.closest&&t.closest("#suggest .all");if(al){e.stopImmediatePropagation();e.preventDefault();var h=d.getElementById("hSearch");location.href="' + (bn ? '/bn?q=' : '/?q=') + '"+encodeURIComponent(h&&h.value||"")}},true);' +
    'd.addEventListener("keydown",function(e){if(e.key==="Enter"&&e.target&&e.target.id==="hSearch"){e.stopImmediatePropagation();e.preventDefault();location.href="' + (bn ? '/bn?q=' : '/?q=') + '"+encodeURIComponent(e.target.value||"")}},true)})();</script>';
  const stored = o.lang === 'auto' ? '' : '<script>try{localStorage.setItem("lang","' + lang + '")}catch(e){}</script>';
  html = html
    .replace('<html lang="en">', () => '<html lang="' + lang + '">')
    .replace('<head>', () => '<head>\n<base href="/">' + stored)
    .replace('<a class="logo" href="#top">', () => '<a class="logo" href="' + (bn ? '/bn' : '/') + '">')
    .replace('href="#shop" data-g="women"', () => 'href="' + pre + '/women" data-g="women"')
    .replace('href="#shop" data-g="men"', () => 'href="' + pre + '/men" data-g="men"')
    .replace('href="#shop" data-g="kids"', () => 'href="' + pre + '/kids" data-g="kids"')
    .replace('href="#how"', () => 'href="' + (bn ? '/bn' : '/') + '#how"')
    .replace('<main id="top">', () => '<main id="top" hidden style="display:none">')
    .replace('</main>', () => '</main>\n<main class="page ' + (o.mainClass || '') + '">' + o.body + '</main>')
    .replace('<nav class="seo-links" id="seoLinks" aria-label="Departments"></nav>', () => '<nav class="seo-links" id="seoLinks" aria-label="Departments">' + deptLinks(all, lang) + '</nav>')
    .replace('href="/about"', () => 'href="' + pre + '/about"').replace('href="/contact"', () => 'href="' + pre + '/contact"').replace('href="/orders"', () => 'href="' + pre + '/orders"').replace('id="sfHome" href="/"', () => 'id="sfHome" href="' + (bn ? '/bn' : '/') + '"')
    .replace('</body>', () => guard + (o.scripts || '') + '</body>');
  html = applyHead(html, { origin: o.origin, path: o.path, title: o.title, desc: o.desc, image: o.image, lang, alt: o.alt, type: o.type || 'website', noindex: o.noindex });
  const links = (o.links || []).map((h) => '<link rel="stylesheet" href="' + h + '">').join('');
  html = html.replace('</head>', () => links + (o.css ? '<style>' + o.css + '</style>' : '') + (o.ld || []).map((x) => '<script type="application/ld+json">' + JSON.stringify(x).split('<').join('\u003c') + '</script>').join('\n') + '\n</head>');
  return htmlResponse(html);
}
