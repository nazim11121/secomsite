// footer department links (shared by the home and category pages)
import { lib } from './server-lib';
const GN = { women: 'Women', men: 'Men', kids: 'Kids' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function deptLinks(products) {
  let types = []; try { types = lib().types(); } catch (e) { return ''; }
  return Object.keys(GN).map((g) => {
    const inG = products.filter((p) => p.gender === g); if (!inG.length) return '';
    return '<div><a class="d" href="/' + g + '">' + GN[g] + '</a>' + types.filter((t) => inG.some((p) => p.type === t.key)).map((t) => '<a href="/' + g + '/' + t.key + '">' + esc(t.en) + '</a>').join('') + '</div>';
  }).join('');
}
