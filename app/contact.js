// Contact page (/contact, /bn/contact). Contact details are read from env vars (SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_HOURS, WHATSAPP_NUMBER, MESSENGER_LINK)
// and a card is shown only when its value is set, so no invented details ever appear.
import { siteOrigin, esc } from './seo';
import { contentPage } from './shop';

const TX = {
  en: { title: 'Contact us — VESTIA', desc: 'Contact VESTIA customer service: order help, sizing questions and try-on support.', home: 'Home', eyebrow: 'Customer service', h1a: 'We’re here to', h1b: 'help', lead: 'Questions about an order, a size or the try-on? Reach us the way that suits you.', email: 'Email', phone: 'Phone', hours: 'Opening hours', wa: 'WhatsApp', ms: 'Messenger', chatWa: 'Chat on WhatsApp', chatMs: 'Open Messenger', none: 'Our contact details will be added here soon. Meanwhile you can check an order yourself below.', selfH: 'Quick help', self: [['📦', 'Track your order', 'Enter your order number and email or phone.', '/track', 'Track order'], ['🧾', 'My orders', 'See your orders after logging in.', '/orders', 'My orders'], ['✨', 'Try-on Studio', 'See a piece on your face before you buy.', '/studio.html', 'Open the studio']] },
  bn: { title: 'যোগাযোগ — VESTIA', desc: 'VESTIA কাস্টমার সার্ভিসে যোগাযোগ করুন: অর্ডার, সাইজ ও ট্রাই-অন সহায়তা।', home: 'হোম', eyebrow: 'কাস্টমার সার্ভিস', h1a: 'আমরা আছি', h1b: 'সাহায্যে', lead: 'অর্ডার, সাইজ বা ট্রাই-অন নিয়ে প্রশ্ন? আপনার সুবিধামতো উপায়ে যোগাযোগ করুন।', email: 'ইমেইল', phone: 'ফোন', hours: 'খোলা থাকার সময়', wa: 'হোয়াটসঅ্যাপ', ms: 'মেসেঞ্জার', chatWa: 'হোয়াটসঅ্যাপে চ্যাট করুন', chatMs: 'মেসেঞ্জার খুলুন', none: 'আমাদের যোগাযোগের তথ্য শীঘ্রই এখানে যুক্ত করা হবে। ততক্ষণ নিচ থেকে নিজেই অর্ডার দেখতে পারেন।', selfH: 'দ্রুত সহায়তা', self: [['📦', 'অর্ডার ট্র্যাক করুন', 'অর্ডার নম্বর এবং ইমেইল বা ফোন দিন।', '/track', 'অর্ডার ট্র্যাক'], ['🧾', 'আমার অর্ডার', 'লগইন করে আপনার অর্ডার দেখুন।', '/orders', 'আমার অর্ডার'], ['✨', 'ট্রাই-অন স্টুডিও', 'কেনার আগে নিজের মুখে পোশাকটি দেখুন।', '/studio.html', 'স্টুডিও খুলুন']] },
};

export function contactResponse(request, lang = 'en') {
  const bn = lang === 'bn', t = TX[lang], pre = bn ? '/bn' : '', origin = siteOrigin(request), path = pre + '/contact';
  const E = process.env, clean = (v) => String(v || '').trim();
  const email = clean(E.SUPPORT_EMAIL), phone = clean(E.SUPPORT_PHONE), hrs = clean(E.SUPPORT_HOURS), ms = clean(E.MESSENGER_LINK), wa = clean(E.WHATSAPP_NUMBER).replace(/[^0-9]/g, '');
  const cards = [];
  if (/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email)) cards.push(['✉️', t.email, '<a href="mailto:' + esc(email) + '">' + esc(email) + '</a>']);
  if (/^[0-9+()\-\s]{6,20}$/.test(phone)) cards.push(['📞', t.phone, '<a href="tel:' + esc(phone.replace(/[^0-9+]/g, '')) + '">' + esc(phone) + '</a>']);
  if (wa) cards.push(['💬', t.wa, '<a target="_blank" rel="noopener" href="https://wa.me/' + wa + '">' + t.chatWa + '</a>']);
  if (ms.startsWith('https://')) cards.push(['🗨️', t.ms, '<a target="_blank" rel="noopener" href="' + esc(ms) + '">' + t.chatMs + '</a>']);
  if (hrs) cards.push(['🕒', t.hours, '<span>' + esc(hrs) + '</span>']);
  const card = (c, i) => '<div class="ab-card ct-card"><span class="ic">' + c[0] + '</span><h3>' + esc(c[1]) + '</h3><p>' + c[2] + '</p></div>';
  const body = '<section class="ab-hero ct-hero"><i class="blob b1"></i><i class="blob b2"></i><div class="ab-wrap"><p class="eyebrow">' + t.eyebrow + '</p><h1>' + esc(t.h1a) + ' <em>' + esc(t.h1b) + '</em></h1><p class="ab-lead">' + esc(t.lead) + '</p></div></section>' +
    '<section class="ab-wrap ct-sec">' + (cards.length ? '<div class="ab-why">' + cards.map(card).join('') + '</div>' : '<p class="ct-none">' + esc(t.none) + '</p>') + '</section>' +
    '<section class="ab-wrap ct-sec"><h2>' + t.selfH + '</h2><div class="ab-why">' + t.self.map((s) => '<div class="ab-card ct-card"><span class="ic">' + s[0] + '</span><h3>' + esc(s[1]) + '</h3><p>' + esc(s[2]) + '</p><a class="btn ghost" href="' + (s[3] === '/orders' ? pre : '') + s[3] + '">' + esc(s[4]) + '</a></div>').join('') + '</div></section>';
  const ld = [{ '@context': 'https://schema.org', '@type': 'ContactPage', name: t.title, url: origin + path, inLanguage: lang, isPartOf: { '@type': 'WebSite', name: 'VESTIA', url: origin + '/' } }];
  return contentPage({ origin, lang, path, alt: { en: '/contact', bn: '/bn/contact' }, title: t.title, desc: t.desc, body, ld, links: ['/assets/css/about.css', '/assets/css/contact.css'], mainClass: 'about contact' });
}
