import { lib } from './server-lib';
export const dynamic = 'force-dynamic';
const base = process.env.SITE_URL || 'https://secomsite-two.vercel.app';
export default function sitemap() {
  let products = [];
  try { products = lib().products(); } catch (e) { /* sitemap still lists the main pages */ }
  return [
    { url: base + '/', changeFrequency: 'daily', priority: 1 },
    { url: base + '/studio.html', changeFrequency: 'weekly', priority: 0.6 },
    { url: base + '/track', changeFrequency: 'yearly', priority: 0.2 },
    ...products.map((p) => ({ url: base + '/p/' + p.id, changeFrequency: 'weekly', priority: 0.8 }))
  ];
}
