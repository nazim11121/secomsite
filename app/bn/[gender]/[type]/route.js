// GET /bn/women/saree ...
import { categoryResponse } from '../../../category';
export const dynamic = 'force-dynamic';
export async function GET(request, { params }) { const { gender, type } = await params; return categoryResponse(request, gender, type, 'bn'); }
