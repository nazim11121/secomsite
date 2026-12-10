// Builds the interactive shop page (home + every category page, English and Bangla) from views/index.html,
// with server-rendered head, product cards, footer links and an "about" paragraph for search engines.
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
.clink{display:block;color:inherit;text-decoration:none}
.seo-about{max-width:900px;margin:0 auto;padding:30px clamp(14px,4vw,40px);color:var(--mut);line-height:1.65}.seo-about h2{color:var(--ink);font-size:1.2rem}.seo-about a{color:var(--ink);font-weight:600}`;

// server-rendered product card (the page script replaces it with the interactive one)
export function card(p, lang, kinds) {
  const kn = kinds[p.type] || p.type, nm = (lang === 'bn' && p.bn) || p.name;
  return '<article class="card"><a class="clink" href="' + (lang === 'bn' ? '/bn' : '') + '/p/' + p.id + '"><div class="thumb">' + (p.img ? '<img ' + imgAttrs(p.img, '(max-width:520px) 50vw, 280px') + ' alt="' + esc(nm + ' – ' + kn) + '" loading="lazy">' : '') +
    (p.tag ? '<i class="tag">' + esc(p.tag) + '</i>' : '') + '</div><div class="meta"><div><h3 class="cn">' + esc(nm) + '</h3></div><b>$' + Math.round(p.price) + '</b></div>' +
    (p.rc > 0 ? '<div class="rate">★ ' + p.ra + ' <small>(' + p.rc + ')</small></div>' : '') + '</a></article>';
}

export const kindMap = (lang) => { try { return Object.fromEntries(lib().types().map((t) => [t.key, lang === 'bn' && t.bn ? t.bn : t.en])); } catch (e) { return {}; } };

const TXT = {
  en: { about: (kinds, lo) => 'VESTIA is an online fashion store for women, men and kids. Browse ' + kinds + (lo ? ' with prices from $' + lo : '') + '. Every product can be tried on virtually with your own photo before you buy.', h: 'About VESTIA', dep: 'Shop by department' },
  bn: { about: (kinds, lo) => 'VESTIA মহিলা, পুরুষ ও শিশুদের জন্য একটি অনলাইন ফ্যাশন স্টোর। ' + kinds + (lo ? ' দেখুন, দাম শুরু $' + lo + ' থেকে' : ' দেখুন') + '। কেনার আগে প্রতিটি পণ্য নিজের ছবিতে ভার্চুয়ালি ট্রাই-অন করে দেখতে পারবেন।', h: 'VESTIA সম্পর্কে', dep: 'বিভাগ অনুযায়ী কিনুন' },
};

const CLICK_FIX = '<script>document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a");var h=a&&a.getAttribute("href");if(h&&h.length>1&&h[0]==="#"&&h.slice(0,3)!=="#p="){var t=document.querySelector(h);if(t){e.preventDefault();t.scrollIntoView({behavior:"smooth"});}}},true);</script>';

// o: { request-derived origin, lang, path, alt, title, desc, image, headHtml, list, preset, ld[], verify, home }
export function shopPage(o) {
  const lang = o.lang || 'en', all = (() => { try { return lib().products(); } catch (e) { return []; } })(), kinds = kindMap(lang);
  let html = readView('index.html');
  const base = lang === 'bn' ? '<base href="/">' : o.preset ? '<base href="/">' : '';
  const feat = all.filter((p) => p.featured).slice(0, 8);
  const lo = all.length ? Math.round(Math.min(...all.map((p) => p.price))) : 0;
  const usedKinds = (() => { try { return lib().types().filter((t) => all.some((p) => p.type === t.key)).map((t) => (lang === 'bn' && t.bn ? t.bn : t.en)); } catch (e) { return []; } })();
  const T = TXT[lang];
  const about = o.home ? '<section class="seo-about"><h2>' + T.h + '</h2><p>' + esc(T.about(usedKinds.join(lang === 'bn' ? ', ' : ', '), lo)) + '</p></section>' : '';
  const headTail = (o.verify || '') + (o.preset ? '<style>' + CSS + '</style>\n<script>window.VESTIA_PRESET=' + JSON.stringify(o.preset) + ';</script>\n' : '<style>' + CSS + '</style>\n') +
    (o.ld || []).map((x) => '<script type="application/ld+json">' + JSON.stringify(x).split('<').join('\\u003c') + '</script>').join('\n') + '\n';
  html = html
    .replace('<html lang="en">', () => '<html lang="' + lang + '">')
    .replace('<head>', () => '<head>' + (base ? '\n' + base : '') + (lang === 'bn' ? '\n<script>try{localStorage.setItem("lang","bn")}catch(e){}</script>' : ''))
    .replace('<div class="grid" id="grid"></div>', () => '<div class="grid" id="grid">' + o.list.map((p) => card(p, lang, kinds)).join('') + '</div>')
    .replace('<div class="hero-tiles" id="heroTiles"></div>', () => '<div class="hero-tiles" id="heroTiles">' + ['women', 'men', 'kids'].map((g, i) => {
      const hp = all.find((p) => p.gender === g && p.img); if (!hp) return '';
      return '<a class="tile" href="#shop" data-g="' + g + '"><img class="ld" ' + imgAttrs(hp.img, '(max-width:520px) 45vw, 260px', [384, 640]) + ' alt="' + esc(GN[lang][g] + ' – ' + (kinds[hp.type] || hp.type)) + '"' + (i === 0 ? ' fetchpriority="high"' : ' loading="lazy"') + '><span>' + GN[lang][g] + '</span></a>';
    }).join('') + '</div>')
    .replace('<div class="grid" id="featGrid"></div>', () => '<div class="grid" id="featGrid">' + feat.map((p) => card(p, lang, kinds)).join('') + '</div>')
    .replace('<nav class="seo-links" id="seoLinks" aria-label="Departments"></nav>', () => '<nav class="seo-links" id="seoLinks" aria-label="Departments">' + deptLinks(all, lang) + '</nav>')
    .replace('<footer>', () => about + '<footer>')
    .replace('href="/about"', () => 'href="' + (lang === 'bn' ? '/bn' : '') + '/about"');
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
