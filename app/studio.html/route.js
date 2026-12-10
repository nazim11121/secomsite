// GET /studio.html
import { readView, htmlResponse } from '../views';
import { siteOrigin, applyHead } from '../seo';
export const dynamic = 'force-dynamic';
export function GET(request) {
  return htmlResponse(applyHead(readView('studio.html'), { origin: siteOrigin(request), path: '/studio.html', title: 'Virtual Try-on Studio — VESTIA', desc: 'Pick a model or upload your photo, choose any outfit and see it on a real person before you buy.' }));
}
