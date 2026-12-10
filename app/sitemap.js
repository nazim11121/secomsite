import { lib } from './server-lib';
export const dynamic = 'force-dynamic';
const base = (process.env.SITE_URL || 'https://secomsite-two.vercel.app').replace(/[/]+$/, '');
export default function sitemap() {
  let products = [], types = [];
  try { const L = lib(); products = L.products(); types = L.types(); } catch (e) { /* sitemap still lists the main pages */ }
  const cats = [];
  for (const g of ['women', 'men', 'kids']) {
    const inG = products.filter((p) => p.gender === g);
    if (!inG.length) continue;
    cats.push({ url: base + '/' + g, changeFrequency: 'weekly', priority: 0.9 });
    for (const t of types) if (inG.some((p) => p.type === t.key)) cats.push({ url: base + '/' + g + '/' + t.key, changeFrequency: 'weekly', priority: 0.7 });
  }
  return [
    { url: base + '/', changeFrequency: 'daily', priority: 1 },
    ...cats,
    { url: base + '/studio.html', changeFrequency: 'weekly', priority: 0.6 },
    { url: base + '/track', changeFrequency: 'yearly', priority: 0.2 },
    ...products.map((p) => ({ url: base + '/p/' + p.id, changeFrequency: 'weekly', priority: 0.8 }))
  ];
}
