// GET /women, /men, /kids
import { categoryResponse } from '../category';
export const dynamic = 'force-dynamic';
export async function GET(request, { params }) {
  const { gender } = await params;
  return categoryResponse(request, gender, '');
}
