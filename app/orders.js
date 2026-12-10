// "My orders" page (/orders, /bn/orders) shown after the DEMO login. It shows ONE SAMPLE order built from a catalogue product,
// clearly labelled as a demo. Real orders are NOT looked up by phone number: the demo login verifies nothing, so doing that
// would let anyone read other people's orders. Real orders stay behind the Track-order page (order number + email/phone).
import { lib } from './server-lib';
import { imgAttrs } from './img';
import { siteOrigin, esc, GN } from './seo';
import { contentPage } from './shop';

const TX = {
  en: { title: 'My orders — VESTIA', h: 'My orders', hi: 'Logged in as', demo: 'Demo preview: this is a sample order so you can see how your orders will look. Real orders appear here once real login is connected. To follow a real order, use Track order.', order: 'Order', placed: 'Placed on', qty: 'Qty', size: 'Size', total: 'Total', track: 'Track order', view: 'View product', guestH: 'Please log in', guestP: 'Log in with your mobile number to see your orders.', login: 'Login', steps: ['Pending', 'Confirmed', 'Shipped', 'Delivered'], status: 'Status', est: 'On its way to you' },
  bn: { title: 'আমার অর্ডার — VESTIA', h: 'আমার অর্ডার', hi: 'লগইন করা আছে:', demo: 'ডেমো প্রিভিউ: এটি একটি নমুনা অর্ডার, যাতে আপনার অর্ডার দেখতে কেমন হবে বোঝা যায়। আসল লগইন যুক্ত হলে আসল অর্ডার এখানে আসবে। আসল অর্ডার অনুসরণ করতে “অর্ডার ট্র্যাক” ব্যবহার করুন।', order: 'অর্ডার', placed: 'অর্ডারের তারিখ', qty: 'পরিমাণ', size: 'সাইজ', total: 'মোট', track: 'অর্ডার ট্র্যাক', view: 'পণ্য দেখুন', guestH: 'অনুগ্রহ করে লগইন করুন', guestP: 'আপনার অর্ডার দেখতে মোবাইল নম্বর দিয়ে লগইন করুন।', login: 'লগইন', steps: ['অপেক্ষমান', 'নিশ্চিত', 'পাঠানো হয়েছে', 'পৌঁছেছে'], status: 'স্ট্যাটাস', est: 'আপনার কাছে আসছে' },
};

export function ordersResponse(request, lang = 'en') {
  const bn = lang === 'bn', t = TX[lang], pre = bn ? '/bn' : '', origin = siteOrigin(request);
  let all = [], types = []; try { const L = lib(); all = L.products(); types = L.types(); } catch (e) { /* page still renders without a sample product */ }
  const p = all.find((x) => x.featured && x.img) || all.find((x) => x.img) || all[0];
  const tRow = p && types.find((x) => x.key === p.type), DEF = { women: 'M', men: 'M', kids: '4-5Y' };
  const size = p ? (tRow && tRow.sizes ? tRow.sizes.split(',')[0].trim() : DEF[p.gender] || '') : '';
  const money = (v) => (bn ? '৳' + Math.round(v * 128).toLocaleString('bn-BD') : '$' + Math.round(v)); // same USD→BDT rate as app.js
  const name = p ? ((bn && p.bn) || p.name) : '';
  const stepsHtml = t.steps.map((s, i) => '<li class="' + (i < 2 ? 'done' : i === 2 ? 'done now' : '') + '"><i></i><span>' + esc(s) + '</span></li>').join('');
  const item = p ? '<div class="od-item"><a class="od-pic" href="' + pre + '/p/' + p.id + '">' + (p.img ? '<img ' + imgAttrs(p.img, '96px', [256]) + ' alt="' + esc(name) + '">' : '') + '</a><div class="od-info"><h3><a href="' + pre + '/p/' + p.id + '">' + esc(name) + '</a></h3><p>' + esc((GN[lang][p.gender] || p.gender) + ' · ' + (tRow ? (bn && tRow.bn ? tRow.bn : tRow.en) : p.type)) + (size ? ' · ' + t.size + ': ' + esc(size) : '') + ' · ' + t.qty + ': ' + (bn ? '১' : '1') + '</p></div><b class="od-price">' + money(p.price) + '</b></div>' : '';
  const body = '<section class="od-wrap">' +
    '<div id="odGuest" hidden><h1>' + t.guestH + '</h1><p class="od-sub">' + t.guestP + '</p><button type="button" class="btn primary" id="odLogin">' + t.login + '</button></div>' +
    '<div id="odUser" hidden><p class="eyebrow" id="odHi" data-hi="' + esc(t.hi) + '"></p><h1>' + t.h + '</h1>' +
    (p ? '<article class="od-card"><header><div><span class="od-no">' + t.order + ' <b id="odNo">#</b></span><span class="od-date">' + t.placed + ' <span id="odDate"></span></span></div><span class="od-badge">' + esc(t.steps[2]) + '</span></header>' +
      '<ol class="od-steps">' + stepsHtml + '</ol><p class="od-est">' + esc(t.est) + '</p>' + item +
      '<footer><div class="od-total">' + t.total + ' <b>' + money(p.price) + '</b></div><div class="od-btns"><a class="btn primary" href="/track">' + t.track + '</a><a class="btn ghost" href="' + pre + '/p/' + p.id + '">' + t.view + '</a></div></footer></article>' : '') +
    '</div></section>';
  const scripts = '<script>(function(){var u=null;try{u=JSON.parse(localStorage.getItem("vestia_user"))}catch(e){}var g=document.getElementById("odGuest"),m=document.getElementById("odUser");' +
    'if(!u||!u.phone){g.hidden=false;document.getElementById("odLogin").onclick=function(){var b=document.getElementById("loginBtn");if(b)b.click()};return}' +
    'm.hidden=false;var h=document.getElementById("odHi");h.textContent=h.dataset.hi+" "+u.phone.slice(0,3)+"•••"+u.phone.slice(-3);' +
    'var d=new Date(Date.now()-2*864e5);document.getElementById("odDate").textContent=d.toLocaleDateString("' + (bn ? 'bn-BD' : 'en-GB') + '",{day:"numeric",month:"short",year:"numeric"});' +
    'document.getElementById("odNo").textContent="#DEMO-"+(u.phone.slice(-4)||"1001");})();window.addEventListener("pageshow",function(e){if(e.persisted&&!localStorage.getItem("vestia_user"))location.reload()});</script>';
  return contentPage({ origin, lang, path: pre + '/orders', alt: { en: '/orders', bn: '/bn/orders' }, title: t.title, desc: t.h, noindex: true, body, scripts, links: ['/assets/css/orders.css'], mainClass: 'orders' });
}
