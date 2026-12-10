import { lib } from './server-lib';
export const dynamic = 'force-dynamic';
const base = (process.env.SITE_URL || 'https://secomsite-two.vercel.app').replace(/[/]+$/, '');
// every page is listed once per language, each pointing at its translation (hreflang)
const both = (path, rest) => [{ url: base + (path === '/' ? '/' : path), alternates: { languages: { en: base + (path === '/' ? '/' : path), bn: base + '/bn' + (path === '/' ? '' : path) } }, ...rest },
  { url: base + '/bn' + (path === '/' ? '' : path), alternates: { languages: { en: base + (path === '/' ? '/' : path), bn: base + '/bn' + (path === '/' ? '' : path) } }, ...rest }];
export default function sitemap() {
  let products = [], types = [];
  try { const L = lib(); products = L.products(); types = L.types(); } catch (e) { /* sitemap still lists the main pages */ }
  const out = [...both('/', { changeFrequency: 'daily', priority: 1 })];
  for (const g of ['women', 'men', 'kids']) {
    const inG = products.filter((p) => p.gender === g);
    if (!inG.length) continue;
    out.push(...both('/' + g, { changeFrequency: 'weekly', priority: 0.9 }));
    for (const t of types) if (inG.some((p) => p.type === t.key)) out.push(...both('/' + g + '/' + t.key, { changeFrequency: 'weekly', priority: 0.7 }));
  }
  out.push(...both('/about', { changeFrequency: 'monthly', priority: 0.5 }));
  out.push(...both('/contact', { changeFrequency: 'monthly', priority: 0.4 }));
  out.push({ url: base + '/studio.html', changeFrequency: 'weekly', priority: 0.6 });
  for (const p of products) out.push(...both('/p/' + p.id, { changeFrequency: 'weekly', priority: 0.8 }));
  return out;
}
