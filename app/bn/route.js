// GET /bn  (Bangla home page)
import { homeResponse } from '../home';
export const dynamic = 'force-dynamic';
export function GET(request) { return homeResponse(request, 'bn'); }
