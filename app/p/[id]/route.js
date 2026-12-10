// GET /p/<id>  — indexable product page
import { productResponse } from '../../product';
export const dynamic = 'force-dynamic';
export async function GET(request, { params }) { const { id } = await params; return productResponse(request, id, 'en'); }
