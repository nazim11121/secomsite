// GET /track  (order tracking page; data comes from /api?action=track). Same header/footer as every page; noindex.
import { readView } from '../views';
import { siteOrigin } from '../seo';
import { contentPage } from '../shop';
export const dynamic = 'force-dynamic';
export function GET(request) {
  const v = readView('track.html'), pick = (a, b) => v.slice(v.indexOf(a) + a.length, v.indexOf(b, v.indexOf(a)));
  const css = pick('<style>', '</style>'), body = pick('<main class="tk">', '</main>');
  return contentPage({ origin: siteOrigin(request), lang: 'auto', langMode: 'reload', path: '/track', title: 'Track your order — VESTIA', desc: 'Check the status of your VESTIA order with your order number and email or phone.', noindex: true, css, body, mainClass: 'tk', scripts: '<script src="/assets/js/track.js"></script>' });
}
