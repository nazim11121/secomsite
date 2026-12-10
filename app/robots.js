const base = (process.env.SITE_URL || 'https://secomsite-two.vercel.app').replace(/[/]+$/, '');
export const dynamic = "force-dynamic";
export default function robots() {
  return { rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api'] }], sitemap: base + '/sitemap.xml' };
}
