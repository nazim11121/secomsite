// footer department links (shared by the home and category pages); lang 'bn' links to the /bn pages
import { lib } from './server-lib';
import { GN, esc } from './seo';

export function deptLinks(products, lang = 'en') {
  let types = []; try { types = lib().types(); } catch (e) { return ''; }
  const pre = lang === 'bn' ? '/bn' : '', N = GN[lang] || GN.en;
  return Object.keys(N).map((g) => {
    const inG = products.filter((p) => p.gender === g); if (!inG.length) return '';
    return '<div><a class="d" href="' + pre + '/' + g + '">' + N[g] + '</a>' + types.filter((t) => inG.some((p) => p.type === t.key)).map((t) => '<a href="' + pre + '/' + g + '/' + t.key + '">' + esc(lang === 'bn' && t.bn ? t.bn : t.en) + '</a>').join('') + '</div>';
  }).join('');
}
