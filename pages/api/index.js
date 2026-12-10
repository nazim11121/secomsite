// /api?action=...  Same Node handler as before (lib.js), served through Next.js on the Node runtime.
import { lib } from '../../app/server-lib';
export const config = { api: { bodyParser: false, responseLimit: false }, maxDuration: 60 };
export default function handler(req, res) { return lib().handle(req, res); }
