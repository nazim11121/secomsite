// GET /  (home page). Server-rendered head, product cards and structured data; assets/js/app.js makes it interactive.
import { homeResponse } from './home';

export const dynamic = 'force-dynamic'; // products come from the database (admin edits show immediately)

export function GET(request) { return homeResponse(request, 'en'); }
