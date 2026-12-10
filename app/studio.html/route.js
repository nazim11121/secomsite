// GET /studio.html
import { readView, htmlResponse } from '../views';
export const dynamic = 'force-static';
export function GET() { return htmlResponse(readView('studio.html')); }
