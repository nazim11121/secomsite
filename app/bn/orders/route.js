import { ordersResponse } from '../../orders';
export const dynamic = 'force-dynamic';
export function GET(request) { return ordersResponse(request, 'bn'); }
