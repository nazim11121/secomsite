// Shared SEO helpers: one place for canonical / Open Graph / Twitter / hreflang so no page misses them.
export const siteOrigin = (request) => (process.env.SITE_URL || new URL(request.url).origin).replace(/[/]+$/, '');
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const GN = { en: { women: 'Women', men: 'Men', kids: 'Kids' }, bn: { women: 'মহিলা', men: 'পুরুষ', kids: 'শিশু' } };
export const DEFAULT_IMAGE = '/og-default.png';
// Product ratings in structured data are only emitted when the store owner confirms the reviews are real.
export const ratingMarkupOn = () => /^(1|true|yes|on)$/i.test(String(process.env.RATING_MARKUP || ''));
const clip = (s, n) => { s = String(s || '').split(/\s+/).join(' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };

// opts: { origin, path, title, desc, image (path or absolute), type, lang, alt: { en: path, bn: path }, noindex }
export function headMeta(o) {
  const url = o.origin + o.path, lang = o.lang || 'en', desc = clip(o.desc, 160);
  const image = o.image ? (/^https?:/.test(o.image) ? o.image : o.origin + '/' + String(o.image).replace(/^[/]+/, '')) : o.origin + DEFAULT_IMAGE;
  const out = [];
  out.push('<meta name="description" content="' + esc(desc) + '">');
  if (o.noindex) out.push('<meta name="robots" content="noindex,follow">'); else out.push('<link rel="canonical" href="' + esc(url) + '">');
  out.push('<meta property="og:site_name" content="VESTIA"><meta property="og:type" content="' + (o.type || 'website') + '"><meta property="og:title" content="' + esc(o.title) + '"><meta property="og:description" content="' + esc(desc) + '"><meta property="og:url" content="' + esc(url) + '"><meta property="og:image" content="' + esc(image) + '"><meta property="og:locale" content="' + (lang === 'bn' ? 'bn_BD' : 'en_US') + '">');
  out.push('<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="' + esc(o.title) + '"><meta name="twitter:description" content="' + esc(desc) + '"><meta name="twitter:image" content="' + esc(image) + '">');
  if (o.alt && !o.noindex) {
    out.push('<link rel="alternate" hreflang="en" href="' + esc(o.origin + o.alt.en) + '"><link rel="alternate" hreflang="bn" href="' + esc(o.origin + o.alt.bn) + '"><link rel="alternate" hreflang="x-default" href="' + esc(o.origin + o.alt.en) + '">');
  }
  out.push('<link rel="icon" href="/favicon.svg" type="image/svg+xml">');
  return out.join('\n');
}

// swap the template's own <title>/description for the page's and add the shared tags
export function applyHead(html, o) {
  html = html.replace(/<title>[^<]*<\/title>/, () => '<title>' + esc(o.title) + '</title>').replace(/<meta name="description" content="[^"]*">\s*/, '').replace(/<link rel="icon"[^>]*>\s*/g, '');
  return html.replace('</head>', () => headMeta(o) + '\n</head>');
}
