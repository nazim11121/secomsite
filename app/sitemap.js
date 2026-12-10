const base = process.env.SITE_URL || 'https://secomsite-two.vercel.app';
export default function sitemap() {
  return [{ url: base + '/', changeFrequency: 'daily', priority: 1 }, { url: base + '/studio.html', changeFrequency: 'weekly', priority: 0.6 }];
}
