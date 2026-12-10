// GET /track  (order tracking page; data comes from /api?action=track)
import { readView, htmlResponse } from '../views';
export const dynamic = 'force-static';
export function GET() { return htmlResponse(readView('track.html')); }
