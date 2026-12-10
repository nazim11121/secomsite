const base = process.env.SITE_URL || 'https://secomsite-two.vercel.app';
export default function robots() {
  return { rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api'] }], sitemap: base + '/sitemap.xml' };
}
