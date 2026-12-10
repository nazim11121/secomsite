// GET /bn/contact
import { contactResponse } from '../../contact';
export const dynamic = 'force-dynamic';
export function GET(request) { return contactResponse(request, 'bn'); }
