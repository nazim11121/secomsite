// Home page for both languages (/ and /bn)
import { lib } from './server-lib';
import { siteOrigin, esc } from './seo';
import { shopPage } from './shop';

const T = {
  en: { title: 'VESTIA — Fashion for women, men & kids', desc: 'Shop sarees, three-piece, shirts, tees, panjabi and kids wear. Try any outfit on virtually with your own photo before you buy.' },
  bn: { title: 'VESTIA — মহিলা, পুরুষ ও শিশুদের ফ্যাশন', desc: 'শাড়ি, থ্রি-পিস, শার্ট, টি-শার্ট, পাঞ্জাবি ও শিশুদের পোশাক। কেনার আগে নিজের ছবিতে ট্রাই-অন করে দেখুন।' },
};

export function homeResponse(request, lang = 'en') {
  let products = []; try { products = lib().products(); } catch (e) { /* page still works: app.js loads products from /api */ }
  const origin = siteOrigin(request), path = lang === 'bn' ? '/bn' : '/', gv = process.env.GOOGLE_SITE_VERIFICATION, bv = process.env.BING_SITE_VERIFICATION;
  const verify = (gv ? '<meta name="google-site-verification" content="' + esc(gv) + '">\n' : '') + (bv ? '<meta name="msvalidate.01" content="' + esc(bv) + '">\n' : '');
  const ld = [
    { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: products.slice(0, 50).map((p, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Product', name: p.name, url: origin + '/p/' + p.id, image: p.img ? origin + '/' + p.img : undefined, offers: { '@type': 'Offer', price: p.price, priceCurrency: 'USD' } } })) },
    { '@context': 'https://schema.org', '@type': 'Organization', name: 'VESTIA', url: origin + '/', logo: origin + '/favicon.svg' },
    { '@context': 'https://schema.org', '@type': 'WebSite', name: 'VESTIA', url: origin + '/', inLanguage: ['en', 'bn'] },
  ];
  const first = products.find((p) => p.img);
  return shopPage({ origin, lang, path, alt: { en: '/', bn: '/bn' }, title: T[lang].title, desc: T[lang].desc, image: undefined, list: products, home: true, ld, verify });
}
