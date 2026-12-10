// GET /admin and /admin/  (static login + panel; all data goes through /api?action=admin_*)
import { readView, htmlResponse } from '../views';
export const dynamic = 'force-dynamic';
export function GET() { return htmlResponse(readView('admin.html'), { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }); }
