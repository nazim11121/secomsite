// About page (/about and /bn/about): server-rendered, live numbers from the catalogue, scroll animations in a tiny inline script.
import { htmlResponse } from './views';
import { lib } from './server-lib';
import { imgAttrs } from './img';
import { siteOrigin, esc, GN, headMeta } from './seo';

const TX = {
  en: {
    title: 'About VESTIA — fashion you can try on before you buy', desc: 'VESTIA is an online fashion store for women, men and kids with a virtual try-on: add your face to the product you like and see it before you buy.',
    home: 'Home', shop: 'Shop now', studio: 'Try-on Studio', studio2: 'Open the studio', track: 'Track order', lang: 'বাংলা',
    eyebrow: 'About us', h1a: 'Fashion you can', h1b: 'try on', h1c: 'before you buy.',
    lead: 'VESTIA is an online fashion store for women, men and kids. Pick a piece, add your face, and see how it looks on you in about ten seconds.',
    stStyles: 'styles in the store', stKinds: 'categories', stDeps: 'departments', stFrom: 'prices from $',
    howH: 'How the try-on works', how: [['Open a product', 'Browse like any store and open the piece you like.'], ['Add your face', 'Tap “Try on with my face” and add a clear selfie. No full-body photo needed.'], ['See yourself in it', 'AI puts your face on the model wearing that exact garment. Takes about 10 seconds.']],
    note: 'The try-on puts your face on the product model, so body, pose and fit are the model’s. Your selfie is sent to a free AI service only to create the preview, and this store does not keep it.',
    depH: 'Shop by department', items: 'styles',
    whyH: 'Made for easy shopping', why: [['👗', 'Try before you buy', 'See the exact garment with your face on it, right from the product page.'], ['📏', 'Size guide', 'Size charts for each kind of garment, so you can pick with more confidence.'], ['🧾', 'Order your way', 'Checkout in the shop, or message us to order. Then follow your order with its number.'], ['🌐', 'English & বাংলা', 'The whole store works in both languages, with one tap to switch.'], ['⚖️', 'Compare & save', 'Save favourites and compare up to three products side by side.'], ['📱', 'Works on any phone', 'Fast, light pages that fit small screens as well as large ones.']],
    ctaH: 'Ready to find your look?', cta1: 'Browse the collection', cta2: 'Try it on in the studio', chat: 'Questions? Message us on', wa: 'WhatsApp', ms: 'Messenger', foot: '© 2026 VESTIA · N&N Co.',
  },
  bn: {
    title: 'VESTIA সম্পর্কে — কেনার আগে ট্রাই-অন করে দেখুন', desc: 'VESTIA মহিলা, পুরুষ ও শিশুদের অনলাইন ফ্যাশন স্টোর, যেখানে ভার্চুয়াল ট্রাই-অন আছে: পছন্দের পোশাকে নিজের মুখ বসিয়ে কেনার আগে দেখে নিন।',
    home: 'হোম', shop: 'কেনাকাটা করুন', studio: 'ট্রাই-অন স্টুডিও', studio2: 'স্টুডিও খুলুন', track: 'অর্ডার ট্র্যাক', lang: 'English',
    eyebrow: 'আমাদের সম্পর্কে', h1a: 'কেনার আগেই', h1b: 'ট্রাই-অন', h1c: 'করে দেখুন।',
    lead: 'VESTIA মহিলা, পুরুষ ও শিশুদের অনলাইন ফ্যাশন স্টোর। পছন্দের পোশাক বেছে নিজের মুখ যোগ করুন, প্রায় ১০ সেকেন্ডে দেখে নিন আপনাকে কেমন লাগছে।',
    stStyles: 'টি স্টাইল স্টোরে', stKinds: 'টি ক্যাটাগরি', stDeps: 'টি বিভাগ', stFrom: 'দাম শুরু $',
    howH: 'ট্রাই-অন কীভাবে কাজ করে', how: [['পোশাক খুলুন', 'যেকোনো দোকানের মতো ঘুরে দেখুন। যেটা ভালো লাগে সেটা খুলুন।'], ['মুখ যোগ করুন', '“নিজের মুখে ট্রাই করুন” চাপুন আর একটি পরিষ্কার সেলফি দিন। পুরো শরীরের ছবি লাগবে না।'], ['নিজেকে দেখুন', 'এআই মডেলের ওই পোশাকের ওপর আপনার মুখ বসিয়ে দেয়। সময় লাগে প্রায় ১০ সেকেন্ড।']],
    note: 'ট্রাই-অনে পণ্যের মডেলের শরীরে আপনার মুখ বসানো হয়, তাই শরীর, ভঙ্গি আর ফিট মডেলের। আপনার সেলফি শুধু প্রিভিউ বানাতে একটি ফ্রি এআই সার্ভিসে পাঠানো হয়, এই স্টোর তা রাখে না।',
    depH: 'বিভাগ অনুযায়ী কিনুন', items: 'টি স্টাইল',
    whyH: 'সহজে কেনাকাটার জন্য', why: [['👗', 'কেনার আগে ট্রাই-অন', 'পণ্যের পেজ থেকেই ওই পোশাকে নিজের মুখ বসিয়ে দেখুন।'], ['📏', 'সাইজ গাইড', 'প্রতিটি ধরনের পোশাকের সাইজ চার্ট, যাতে আত্মবিশ্বাসের সাথে বেছে নিতে পারেন।'], ['🧾', 'নিজের মতো অর্ডার', 'দোকানেই চেকআউট করুন, বা মেসেজ করে অর্ডার দিন। অর্ডার নম্বর দিয়ে ট্র্যাক করুন।'], ['🌐', 'English ও বাংলা', 'পুরো স্টোর দুই ভাষায় চলে, এক ট্যাপে বদলানো যায়।'], ['⚖️', 'তুলনা ও সেভ', 'পছন্দ সেভ করুন আর তিনটি পর্যন্ত পণ্য পাশাপাশি তুলনা করুন।'], ['📱', 'যেকোনো ফোনে', 'হালকা, দ্রুত পেজ, ছোট ও বড় দুই স্ক্রিনেই মানানসই।']],
    ctaH: 'আপনার লুক খুঁজে নিতে প্রস্তুত?', cta1: 'কালেকশন দেখুন', cta2: 'স্টুডিওতে ট্রাই-অন করুন', chat: 'প্রশ্ন আছে? মেসেজ করুন', wa: 'WhatsApp-এ', ms: 'Messenger-এ', foot: '© 2026 VESTIA · N&N Co.',
  },
};

export function aboutResponse(request, lang = 'en') {
  const bn = lang === 'bn', t = TX[lang], pre = bn ? '/bn' : '', origin = siteOrigin(request), path = pre + '/about';
  let products = [], types = [];
  try { const L = lib(); products = L.products(); types = L.types(); } catch (e) { /* page still renders without live numbers */ }
  const deps = ['women', 'men', 'kids'].map((g) => { const l = products.filter((p) => p.gender === g); return { g, n: l.length, p: l.find((p) => p.img) }; }).filter((d) => d.n);
  const kinds = types.filter((k) => products.some((p) => p.type === k.key)).length;
  const lo = products.length ? Math.round(Math.min(...products.map((p) => p.price))) : 0;
  const stats = [[products.length, bn ? t.stStyles : ' ' + t.stStyles], [kinds, bn ? t.stKinds : ' ' + t.stKinds], [deps.length, bn ? t.stDeps : ' ' + t.stDeps]].filter((s) => s[0] > 0);
  const wa = String(process.env.WHATSAPP_NUMBER || '').replace(/[^0-9]/g, ''), ms = String(process.env.MESSENGER_LINK || '').trim();
  const chat = (wa || ms.startsWith('https://')) ? '<p class="ab-chat">' + t.chat + ' ' + [wa ? '<a target="_blank" rel="noopener" href="https://wa.me/' + wa + '">' + t.wa + '</a>' : '', ms.startsWith('https://') ? '<a target="_blank" rel="noopener" href="' + esc(ms) + '">' + t.ms + '</a>' : ''].filter(Boolean).join(bn ? ' · ' : ' · ') + '</p>' : '';
  const ld = [{ '@context': 'https://schema.org', '@type': 'AboutPage', name: t.title, url: origin + path, inLanguage: lang, isPartOf: { '@type': 'WebSite', name: 'VESTIA', url: origin + '/' } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: t.home, item: origin + (bn ? '/bn' : '/') }, { '@type': 'ListItem', position: 2, name: bn ? 'আমাদের সম্পর্কে' : 'About us', item: origin + path }] }];
  const meta = headMeta({ origin, path, title: t.title, desc: t.desc, image: deps[0] && deps[0].p ? deps[0].p.img : undefined, lang, alt: { en: '/about', bn: '/bn/about' } });
  const html = `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.title)}</title>
${meta}
<link rel="stylesheet" href="/assets/css/style.css"><link rel="stylesheet" href="/assets/css/logo.css"><link rel="stylesheet" href="/assets/css/about.css">
<script>(function(){var d=document.documentElement,t=localStorage.getItem('theme');d.dataset.theme=t||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');${bn ? 'try{localStorage.setItem("lang","bn")}catch(e){}' : ''}})();</script>
<script type="application/ld+json">${JSON.stringify(ld).split('<').join('\\u003c')}</script>
</head><body class="about">
<header class="nav"><a class="logo" href="${bn ? '/bn' : '/'}">VEST<span>IA</span></a><nav class="links"><a href="${pre}/women">${GN[lang].women}</a><a href="${pre}/men">${GN[lang].men}</a><a href="${pre}/kids">${GN[lang].kids}</a><a href="/studio.html">${t.studio}</a><a href="/track">${t.track}</a><a class="langsw" hreflang="${bn ? 'en' : 'bn'}" href="${bn ? '' : '/bn'}/about">${t.lang}</a></nav></header>
<main>
<section class="ab-hero"><i class="blob b1"></i><i class="blob b2"></i><i class="blob b3"></i>
  <div class="ab-wrap"><p class="eyebrow rv">${t.eyebrow}</p>
  <h1 class="rv">${esc(t.h1a)} <em>${esc(t.h1b)}</em> ${esc(t.h1c)}</h1>
  <p class="ab-lead rv">${esc(t.lead)}</p>
  <div class="ab-btns rv"><a class="btn primary" href="${bn ? '/bn' : '/'}">${t.shop}</a><a class="btn ghost" href="/studio.html">${t.studio2}</a></div></div>
</section>
<section class="ab-stats ab-wrap">${stats.map((s) => '<div class="ab-stat rv"><b data-n="' + s[0] + '">0</b><span>' + esc(s[1].trim()) + '</span></div>').join('')}${lo ? '<div class="ab-stat rv"><b>$<span data-n="' + lo + '">0</span>+</b><span>' + esc(bn ? 'দাম শুরু' : 'prices start') + '</span></div>' : ''}</section>
<section class="ab-wrap ab-how"><h2 class="rv">${t.howH}</h2><ol class="ab-steps">${t.how.map((s, i) => '<li class="rv" style="--d:' + i * 90 + 'ms"><span class="num">' + (i + 1) + '</span><h3>' + esc(s[0]) + '</h3><p>' + esc(s[1]) + '</p></li>').join('')}</ol><p class="ab-note rv">${esc(t.note)}</p></section>
<section class="ab-wrap"><h2 class="rv">${t.depH}</h2><div class="ab-deps">${deps.map((d, i) => '<a class="ab-dep rv" style="--d:' + i * 90 + 'ms" href="' + pre + '/' + d.g + '">' + (d.p ? '<img ' + imgAttrs(d.p.img, '(max-width:700px) 90vw, 360px', [384, 640]) + ' alt="' + esc(GN[lang][d.g] + ' – ' + d.p.name) + '" loading="lazy">' : '') + '<span class="cap"><b>' + GN[lang][d.g] + '</b><small>' + d.n + ' ' + t.items + ' →</small></span></a>').join('')}</div></section>
<section class="ab-wrap"><h2 class="rv">${t.whyH}</h2><div class="ab-why">${t.why.map((w, i) => '<div class="ab-card rv" style="--d:' + (i % 3) * 80 + 'ms"><span class="ic">' + w[0] + '</span><h3>' + esc(w[1]) + '</h3><p>' + esc(w[2]) + '</p></div>').join('')}</div></section>
<section class="ab-cta ab-wrap rv"><h2>${t.ctaH}</h2><div class="ab-btns"><a class="btn primary" href="${bn ? '/bn' : '/'}">${t.cta1}</a><a class="btn ghost" href="/studio.html">${t.cta2}</a></div>${chat}</section>
</main>
<footer class="ab-foot"><a href="${bn ? '/bn' : '/'}">${t.home}</a> · <a href="${pre}/women">${GN[lang].women}</a> · <a href="${pre}/men">${GN[lang].men}</a> · <a href="${pre}/kids">${GN[lang].kids}</a> · <span>${t.foot}</span></footer>
<script>(function(){var rm=matchMedia('(prefers-reduced-motion: reduce)').matches;var els=[].slice.call(document.querySelectorAll('.rv'));
function num(e){var n=+e.dataset.n,s=Date.now(),d=1100;if(rm){e.textContent=n;return}(function f(){var p=Math.min(1,(Date.now()-s)/d);e.textContent=Math.round(n*(1-Math.pow(1-p,3)));if(p<1)requestAnimationFrame(f)})()}
function show(el){el.classList.add('in');[].forEach.call(el.querySelectorAll('[data-n]'),num)}
if(!('IntersectionObserver' in window)||rm){els.forEach(show);return}
var io=new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){show(x.target);io.unobserve(x.target)}})},{threshold:.15});els.forEach(function(e){io.observe(e)});
document.querySelector('.ab-hero').addEventListener('pointermove',function(e){var r=this.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;this.style.setProperty('--mx',x.toFixed(3));this.style.setProperty('--my',y.toFixed(3))});})();</script>
</body></html>`;
  return htmlResponse(html);
}
