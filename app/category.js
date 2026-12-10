// Category pages: /women, /men, /kids, /women/saree ... and the Bangla /bn/... versions.
// They serve the real shop (filters, compare, try-on) preset to the department, plus server-rendered head, breadcrumbs and links.
import { lib } from './server-lib';
import { shopPage, kindMap } from './shop';
import { siteOrigin, esc, GN } from './seo';

export const GENDERS = { women: 'Women', men: 'Men', kids: 'Kids' };

// the data a category page needs, or null when there is nothing worth indexing
export function categoryData(gender, typeKey) {
  if (!GENDERS[gender]) return null;
  const L = lib(), all = L.products().filter((p) => p.gender === gender);
  const types = L.types(), byKey = Object.fromEntries(types.map((t) => [t.key, t]));
  const kinds = types.filter((t) => all.some((p) => p.type === t.key));
  if (typeKey) {
    const kind = byKey[typeKey]; const list = all.filter((p) => p.type === typeKey);
    if (!kind || !list.length) return null;
    return { gender, kind, list, kinds };
  }
  return all.length ? { gender, kind: null, list: all, kinds } : null;
}

const notFound = (lang) => new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="robots" content="noindex"><title>' + (lang === 'bn' ? 'পাওয়া যায়নি' : 'Not found') + ' — VESTIA</title><p style="font-family:sans-serif;padding:32px">' + (lang === 'bn' ? 'এখানে কিছু নেই।' : 'Nothing here.') + ' <a href="' + (lang === 'bn' ? '/bn' : '/') + '">' + (lang === 'bn' ? 'দোকানে ফিরুন' : 'Back to the shop') + '</a></p>', { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } });

export function categoryResponse(request, gender, typeKey, lang = 'en') {
  let d; try { d = categoryData(gender, typeKey); } catch (e) { d = null; }
  if (!d) return notFound(lang);
  const bn = lang === 'bn', pre = bn ? '/bn' : '', origin = siteOrigin(request), G = GN[lang][gender];
  const K = d.kind ? (bn && d.kind.bn ? d.kind.bn : d.kind.en) : '';
  const path = pre + '/' + gender + (d.kind ? '/' + d.kind.key : ''), url = origin + path;
  const prices = d.list.map((p) => p.price), lo = Math.round(Math.min(...prices)), hi = Math.round(Math.max(...prices));
  const kindNames = d.kinds.map((k) => (bn && k.bn ? k.bn : k.en)), n = d.list.length;
  const h1 = bn ? (d.kind ? G + ' ' + K : G + 'দের ফ্যাশন') : (d.kind ? G + ' ' + K : gender === 'kids' ? "Kids' fashion" : G + "'s fashion");
  const title = bn
    ? (d.kind ? G + ' ' + K + ' — অনলাইনে কিনুন | VESTIA' : G + ' — ' + kindNames.slice(0, 3).join(', ') + ' ও আরও | VESTIA')
    : (d.kind ? G + ' ' + K + ' — Buy Online | VESTIA' : G + ' — ' + kindNames.slice(0, 3).join(', ') + ' & more | VESTIA');
  const range = bn ? '$' + lo + (hi > lo ? ' থেকে $' + hi : '') : '$' + lo + (hi > lo ? ' to $' + hi : '');
  const desc = bn
    ? (d.kind ? n + 'টি ' + K + ' স্টাইল (' + G + '), দাম ' + range + '। কেনার আগে নিজের ছবিতে ট্রাই-অন করে দেখুন।' : G + 'দের জন্য ' + n + 'টি স্টাইল: ' + kindNames.join(', ') + '। দাম শুরু $' + lo + ' থেকে। কেনার আগে নিজের ছবিতে ট্রাই-অন করে দেখুন।')
    : (d.kind ? 'Browse ' + n + ' ' + K + ' style' + (n > 1 ? 's' : '') + ' for ' + G.toLowerCase() + ', from $' + lo + (hi > lo ? ' to $' + hi : '') + '. Try any piece on with your own photo before you buy.' : 'Shop ' + n + ' styles for ' + G.toLowerCase() + ': ' + kindNames.join(', ') + '. Prices from $' + lo + '. Try any piece on with your own photo before you buy.');
  const home = bn ? 'হোম' : 'Home';
  const crumbs = [{ n: home, u: origin + (bn ? '/bn' : '/') }, { n: G, u: origin + pre + '/' + gender }];
  if (d.kind) crumbs.push({ n: K, u: url });
  const ld = [
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.n, item: c.u })) },
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: h1, url, inLanguage: lang, description: desc, mainEntity: { '@type': 'ItemList', itemListElement: d.list.slice(0, 50).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: origin + pre + '/p/' + p.id, name: (bn && p.bn) || p.name })) } },
  ];
  const sib = d.kinds.map((k) => '<a href="' + pre + '/' + gender + '/' + k.key + '"' + (d.kind && d.kind.key === k.key ? ' class="on"' : '') + '>' + esc(bn && k.bn ? k.bn : k.en) + '</a>').join('');
  const headHtml = '<div class="cat-head"><nav class="crumbs" aria-label="Breadcrumb">' + crumbs.map((c, i) => (i < crumbs.length - 1 ? '<a href="' + esc(c.u.replace(origin, '') || '/') + '">' + esc(c.n) + '</a> › ' : esc(c.n))).join('') + '</nav>' +
    '<h1>' + esc(h1) + '</h1><p class="intro">' + esc(desc) + '</p><div class="sib">' + (d.kind ? '<a href="' + pre + '/' + gender + '">' + (bn ? 'সব ' : 'All ') + esc(G) + '</a>' : '') + sib + '</div></div>';
  const lead = d.list.find((p) => p.img);
  return shopPage({ origin, lang, path, alt: { en: '/' + gender + (d.kind ? '/' + d.kind.key : ''), bn: '/bn/' + gender + (d.kind ? '/' + d.kind.key : '') }, title, desc, image: lead ? lead.img : undefined, headHtml, list: d.list, preset: { g: gender, t: d.kind ? d.kind.key : '' }, ld });
}
