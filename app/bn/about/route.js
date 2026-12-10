// GET /bn/about
import { aboutResponse } from '../../about';
export const dynamic = 'force-dynamic';
export function GET(request) { return aboutResponse(request, 'bn'); }
