import fs from 'node:fs';
import path from 'node:path';

export const readView = (name) => fs.readFileSync(path.join(process.cwd(), 'views', name), 'utf8');
export const htmlResponse = (html, headers = {}) =>
  new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', ...headers } });
