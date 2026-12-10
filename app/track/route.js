// GET /track  (order tracking page; data comes from /api?action=track). Not useful in search results, so noindex.
import { readView, htmlResponse } from '../views';
import { siteOrigin, applyHead } from '../seo';
export const dynamic = 'force-dynamic';
export function GET(request) {
  return htmlResponse(applyHead(readView('track.html'), { origin: siteOrigin(request), path: '/track', title: 'Track your order — VESTIA', desc: 'Check the status of your VESTIA order with your order number and email or phone.', noindex: true }));
}
