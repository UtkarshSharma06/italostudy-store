// The HTML of the store pages before React loads. It uses the same classes as the React
// pages (src/styles/store.css), so a visitor sees the real page at once and search engines
// read every book of every test. Prices are in euros here; the browser changes them to rupees in India.
import { STORE_FAQS, PAGE_META, SITE_URL, examOf } from '../src/lib/store-seo.js';
import {
  BOOKS, EXAMS, EXAM_ORDER, bookOf, examShelf, isMock, packOf, practiceText, productFaqs,
  productHeading, sampleUrl, separatePrice, setExamOf, slugOf,
} from '../src/lib/store-books.js';

const MAIN = 'https://italostudy.com';

export const esc = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const euro = (value) => {
  const n = Number(value || 0);
  return `€${Number.isInteger(n) ? n : n.toFixed(2)}`;
};
// Headings: "CEnT-S" never breaks at its hyphen.
const keep = (text) => esc(text).replace(/CEnT-S/g, '<span style="white-space:nowrap">CEnT-S</span>');
const titleOf = (p) => String(p.title || '').replace(/\s+/g, ' ').trim();
const urlOf = (p) => `${SITE_URL}/${esc(slugOf(p))}`;

// Cloudinary originals are full-size covers; ask for a small, compressed copy.
const small = (url, width) =>
  url.replace(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?=v\d+\/)/, `$1f_auto,q_auto:good,w_${width},c_limit/`);

function cover(product, { alt = '', eager = false, width = 480 } = {}) {
  const book = bookOf(product);
  const raw = book?.cover || (Array.isArray(product.images) && product.images[0]) || '/square.png';
  const square = !book && (product.is_bundle || isMock(product));
  const spine = book?.cover ? ` spine" style="--c:${book.color}` : '';
  return `<span class="s-cw cv${square ? ' sq' : ''}${spine}"><img class="s-bk" src="${esc(raw.startsWith('/') ? raw : small(raw, width))}" alt="${esc(alt)}" width="480" height="${square ? 480 : 687}" loading="${eager ? 'eager' : 'lazy'}" decoding="async"></span>`;
}

export function storeHeader() {
  return `<header class="s-hd"><div class="s-w row"><a href="${SITE_URL}/" aria-label="ItaloStudy Store, home"><img class="logo" src="/logo.webp" alt="ItaloStudy" width="140" height="40"></a><a class="desk" href="/#cent-s">CEnT-S</a><a class="desk" href="/#imat">IMAT</a><a class="desk" href="/#bocconi">Bocconi</a><a class="desk" href="/#mock-tests">Mock tests</a><a class="desk" href="/#free-samples">Free samples</a><div class="r"><a href="${SITE_URL}/products">Search</a><a class="desk" href="${SITE_URL}/orders">My books</a><a href="${SITE_URL}/checkout">Cart</a></div></div></header>`;
}

export function storeFooter() {
  const group = (title, links) =>
    `<div><h3>${title}</h3><ul>${links.map(([href, label]) => `<li><a href="${href}">${label}</a></li>`).join('')}</ul></div>`;
  return `<footer class="s-ft"><div class="s-w"><div class="cols"><div><img src="/logo.webp" alt="ItaloStudy"><p style="max-width:320px">Books and mock tests in English for the CEnT-S, the IMAT and the Bocconi test. We are an independent publisher, not CISIA, MUR or Bocconi.</p></div>${
    group('Store', [[`${SITE_URL}/products`, 'All books and tests'], [`${SITE_URL}/orders`, 'My books'], [`${SITE_URL}/wishlist`, 'Saved for later'], [`${SITE_URL}/blog`, 'Blog'], [`${SITE_URL}/guide`, 'Exam guides']])
  }${
    group('ItaloStudy', [[`${MAIN}/`, 'italostudy.com'], ['https://app.italostudy.com', 'Practice app'], [`${MAIN}/resources`, 'Free PDFs']])
  }${
    group('Help', [[`${MAIN}/contact`, 'Contact'], [`${MAIN}/refund`, 'Refund policy'], [`${MAIN}/privacy`, 'Privacy'], [`${MAIN}/terms`, 'Terms'], ['mailto:info@italostudy.com', 'info@italostudy.com']])
  }</div><p class="end">© ${new Date().getFullYear()} ITALOSTUDY PRIVATE LIMITED, owner of the ItaloStudy Store</p></div></footer>`;
}

export const page = (inner) =>
  `<div id="root"><div class="s">${storeHeader()}<main id="ssr-store-content">${inner}</main>${storeFooter()}</div></div>`;

const faqList = (faqs) =>
  `<div class="s-faq">${faqs.map((f) => `<details><summary>${esc(f.question)}</summary><div>${esc(f.answer)}</div></details>`).join('')}</div>`;

const listRow = (p, name, text, price = true) =>
  `<li>${cover(p, { width: 160 })}<div class="mid"><a class="nm" href="${urlOf(p)}">${esc(name)}</a>${text ? `<p class="s-sm s-m">${esc(text)}</p>` : ''}</div>${price ? `<div class="end"><b class="s-n">${euro(p.price)}</b></div>` : ''}</li>`;

const GUIDES = [
  ['cent-s-preparation-guide-2027', 'CEnT-S preparation guide 2027'],
  ['imat-preparation-guide-2027', 'IMAT preparation guide 2027'],
  ['bocconi-entrance-exam-guide-2027', 'Bocconi entrance exam guide 2027'],
  ['til-i-exam-preparation-guide-2027', 'TIL-I preparation guide 2027'],
  ['cent-s-vs-imat-comparison-2027', 'CEnT-S or IMAT: how they differ'],
];

function moreLinks() {
  const items = (links) => links.map(([href, label]) => `<li><a class="nm" href="${href}">${label}</a></li>`).join('');
  return `<section class="s-w s-two"><div><h2 class="s-h3">Exam guides</h2><ul class="s-list">${items(GUIDES.map(([slug, label]) => [`${SITE_URL}/guide/${slug}`, label]))}</ul></div><div><h2 class="s-h3">More from ItaloStudy</h2><ul class="s-list">${items([
    [`${MAIN}/best-books-for-cent-s-2027`, 'Best books for the CEnT-S 2027'],
    [`${MAIN}/imat-preparation-books`, 'Best books for the IMAT 2027'],
    [`${MAIN}/bocconi`, 'Bocconi entrance exam 2027'],
    [`${MAIN}/`, 'Free mock tests on italostudy.com'],
    [`${SITE_URL}/blog`, 'Store blog'],
  ])}</ul></div></section>`;
}

function examCard(key, products) {
  const facts = EXAMS[key];
  const { books, set, mocks } = examShelf(key, products, examOf);
  const gap = books.length > 1 ? Math.min(61, 186 / (books.length - 1)) : 0;
  const prices = books.map((b) => Number(b.price));
  const same = prices.length > 0 && prices.every((p) => p === prices[0]);
  return `<a class="s-ex" href="/#${key}"${key === 'cent-s' ? ' aria-selected="true"' : ''}><span class="s-shelf" aria-hidden="true">${books
    .map((b, i) => `<span style="left:${i * gap}px;width:142px;z-index:${bookOf(b).cover ? i : 9 - i};--i:${i}">${cover(b, { eager: true })}</span>`)
    .join('')}</span><span class="bd"><span class="nm">${facts.name}</span><span class="a s-sm">${facts.total} questions in ${facts.minutes} minutes<span class="b s-m">${facts.when}</span></span><span class="pr s-sm"><b class="b more">${books.length} ${facts.kind}${mocks.length ? `, ${mocks.length} mock test packs` : ''}</b>${
    prices.length ? `Books ${same ? `${euro(prices[0])} each` : `from ${euro(Math.min(...prices))}`}` : ''
  }${set ? `<span>, set of ${facts.count} ${euro(set.price)}</span>` : ''}</span></span></a>`;
}

function examShelfHtml(key, products) {
  const facts = EXAMS[key];
  const { books, set, others } = examShelf(key, products, examOf);
  if (!books.length) return '';
  const apart = separatePrice(set, products);
  const saving = set ? apart - Number(set.price) : 0;
  return `<div id="${key}" style="margin-bottom:84px"><div class="top"><h2 class="s-h2">The ${facts.name} has ${facts.total} questions. There is a book for each part.</h2></div><div class="s-cols" style="grid-template-columns:repeat(${books.length},1fr)">${books
    .map((b) => {
      const info = bookOf(b);
      return `<div class="s-col"><a class="cv" href="${urlOf(b)}">${cover(b, { alt: titleOf(b) })}</a><h3><a href="${urlOf(b)}">${facts.name} ${esc(info.name)}</a></h3><p class="s-sm s-m s-n">${info.inTest} of ${facts.total} questions<br>${info.pages} pages, ${esc(practiceText(info))}</p><p class="s-bp"><b class="s-n">${euro(b.price)}</b></p></div>`;
    })
    .join('')}</div>${
    set
      ? `<div class="s-set"><div class="big s-n">${euro(set.price)}</div><div><a class="nm" href="${urlOf(set)}">${facts.setName}</a><p>${saving > 0 ? `${euro(apart)} if you buy them one at a time. You save ${euro(saving)}.` : 'One book for each part of the test.'}</p></div></div>`
      : ''
  }${others.length ? `<ul class="s-list" style="margin-top:48px">${others.map((p) => listRow(p, titleOf(p))).join('')}</ul>` : ''}<p class="s-note">Want to try the test first? <a class="s-ln" href="${facts.free.href}">${facts.free.text}</a>. You don’t have to buy anything.</p></div>`;
}

export function homeHtml(products) {
  const mocks = products.filter(isMock);
  const loose = products.filter((p) => !examOf(p) && !isMock(p));
  const samples = EXAM_ORDER.flatMap((key) => examShelf(key, products, examOf).books.filter(sampleUrl));
  return page(`<section class="s-hero"><div class="s-w"><h1>${esc(PAGE_META.home.h1)}</h1><h2 class="q">Which test are you taking?</h2><p class="l">Pick one. You’ll see the books for that test and nothing else.</p><div class="s-g3">${EXAM_ORDER.map((key) => examCard(key, products)).join('')}</div></div></section>
<section class="s-test" id="books"><div class="s-w">${EXAM_ORDER.map((key) => examShelfHtml(key, products)).join('\n')}</div></section>
${samples.length ? `<section class="s-look"><div class="s-w"><div class="t"><h2 class="s-h2">Look inside before you pay</h2><p>${samples.length} books have free pages you can read now. No email, no account.</p></div><div class="pics" aria-hidden="true"><img class="s-pg p1" src="/images/store/pages/cents-reading.webp" alt="" width="470" height="665" loading="lazy"><img class="s-pg p2" src="/images/store/pages/cents-maths.webp" alt="" width="470" height="665" loading="lazy"></div></div></section>` : ''}
${mocks.length ? `<section class="s-w" id="mock-tests" style="padding-top:84px"><h2 class="s-h3" style="margin-bottom:20px">Mock tests with worked answers</h2><p class="s-m" style="margin-bottom:16px">The Mock Ladder follows the new CEnT-S with 65 questions. The Pulse and International packs follow the test as it was until October 2026: five sections and 55 questions.</p><ul class="s-list">${mocks.map((p) => listRow(p, packOf(p) ? `CEnT-S ${packOf(p).name}` : titleOf(p), packOf(p)?.text)).join('')}</ul></section>` : ''}
${loose.length ? `<section class="s-w" style="padding-top:84px"><h2 class="s-h3" style="margin-bottom:20px">Also in the store</h2><ul class="s-list">${loose.map((p) => listRow(p, titleOf(p), '', false)).join('')}</ul></section>` : ''}
<section class="s-w s-two"><div><h2 class="s-h3">What happens after you pay</h2><dl class="s-dl"><div><dt>Opens right away</dt><dd>Your book is in My books as soon as the payment goes through.</dd></div><div><dt>You pay once</dt><dd>No subscription. Nothing renews.</dd></div><div><dt>Read it anywhere</dt><dd>Read online, or download a PDF with your name on it.</dd></div><div><dt>Refunds</dt><dd>A digital book can’t be refunded once you’ve opened or downloaded it, so read the free pages first. <a class="s-ln q" href="${MAIN}/refund">Refund policy</a></dd></div></dl></div><div><h2 class="s-h3">Questions people ask</h2>${faqList(STORE_FAQS)}</div></section>
${moreLinks()}`);
}

function card(product, eager) {
  const book = bookOf(product);
  const set = setExamOf(product);
  const text = book
    ? `${book.pages} pages, ${practiceText(book)}`
    : set ? `${set.count[0].toUpperCase()}${set.count.slice(1)} books in one set` : packOf(product)?.text || (product.type === 'physical' ? 'Printed book' : 'PDF');
  return `<article class="s-card"><a class="pic" href="${urlOf(product)}" tabindex="-1" aria-hidden="true">${cover(product, { eager })}</a><h3><a href="${urlOf(product)}">${keep(titleOf(product))}</a></h3><p class="s-sm s-m s-n" style="margin-top:4px">${esc(text)}</p><p class="ft"><b class="s-n">${euro(product.price)}</b></p></article>`;
}

export function catalogueHtml(products) {
  const groups = EXAM_ORDER.map((key) => {
    const { books, set, mocks, others } = examShelf(key, products, examOf);
    return { name: EXAMS[key].name, items: [...(set ? [set] : []), ...books, ...others, ...mocks] };
  });
  groups.push({ name: 'More', items: products.filter((p) => !examOf(p)) });
  return page(`<div class="s-w" style="padding:48px 0 96px"><h1 style="font-size:clamp(34px,4.6vw,56px);letter-spacing:-.042em;margin-bottom:26px;max-width:900px">${keep(PAGE_META.catalogue.h1)}</h1>${groups
    .filter((g) => g.items.length)
    .map((g, n) => `<section style="margin-bottom:72px"><h2 class="s-h3" style="margin-bottom:26px">${g.name}</h2><div class="s-grid">${g.items.map((p, i) => card(p, n === 0 && i < 4)).join('')}</div></section>`)
    .join('')}</div>${moreLinks()}`);
}

export function blogHtml(posts) {
  return page(`<div class="s-w" style="padding:48px 0 96px"><h1 style="font-size:clamp(36px,5vw,60px);letter-spacing:-.042em;max-width:820px;margin-bottom:16px">${keep(PAGE_META.blog.h1)}</h1><p class="s-m" style="font-size:19px;max-width:640px;margin-bottom:36px">What is in each book, which ones you need for your test, and questions you can try before you buy.</p><div class="s-posts">${posts
    .map((p) => `<article>${p.featured_image ? `<a href="${SITE_URL}/blog/${esc(p.slug)}" tabindex="-1" aria-hidden="true"><img src="${esc(small(p.featured_image, 900))}" alt="" width="900" height="506"></a>` : ''}<h2><a href="${SITE_URL}/blog/${esc(p.slug)}">${esc(p.title)}</a></h2>${p.excerpt ? `<p class="s-m">${esc(p.excerpt)}</p>` : ''}</article>`)
    .join('')}</div></div>${moreLinks()}`);
}

const BULLET = /^([•\-*✓✅]|\d+[.)])\s+/;
const bold = (text) => esc(text).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

// Same reading of the admin text as src/components/store/Description.tsx.
function descriptionHtml(raw) {
  const source = String(raw || '').trim();
  if (/<(p|div|ul|ol|li|h[1-6]|strong|b|em|br)\b/i.test(source)) {
    return source
      .replace(/<(script|style|iframe)[\s\S]*?<\/\1>/gi, '')
      .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  }
  return source
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((block) => {
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      if (!lines.length) return '';
      if (lines.length === 1 && (/^#{1,4}\s+/.test(lines[0]) || (lines[0].endsWith(':') && lines[0].length < 70))) {
        return `<h3>${esc(lines[0].replace(/^#{1,4}\s+/, ''))}</h3>`;
      }
      if (!lines.some((l) => BULLET.test(l))) return `<p>${bold(lines.join(' '))}</p>`;
      return lines
        .map((l) => (BULLET.test(l) ? `<li>${bold(l.replace(BULLET, ''))}</li>` : `<p>${bold(l)}</p>`))
        .join('')
        .replace(/(?:<li>.*?<\/li>)+/g, (items) => `<ul>${items}</ul>`);
    })
    .join('');
}

export function productHtml(product, all, related, reviews) {
  const key = examOf(product);
  const exam = key ? EXAMS[key] : null;
  const book = bookOf(product);
  const setExam = setExamOf(product);
  const heading = productHeading(product);
  const title = titleOf(product);
  const sample = sampleUrl(product);
  const soldOut = product.stock_quantity === 0;
  const order = Object.keys(BOOKS);
  const inside = (Array.isArray(product.bundle_items) ? product.bundle_items : [])
    .map((id) => all.find((p) => p.id === id))
    .filter(Boolean)
    .sort((a, b) => order.indexOf(slugOf(a)) - order.indexOf(slugOf(b)));
  const apart = separatePrice(product, all);
  const saving = apart - Number(product.price);
  const lead = setExam
    ? setExam.setText
    : book && exam
      ? `${book.inTest} of the ${exam.total} questions in the ${exam.name} are on this part. ${book.pages} pages, ${practiceText(book)}, every answer explained.`
      : packOf(product) ? `${packOf(product).text}, with answers and explanations.` : '';
  const paper = book?.page || (inside.length ? bookOf(inside[0])?.page : '');
  const front = book ? product : inside.find((p) => bookOf(p));
  const pic = paper && front
    ? `<img class="s-pg pg" src="${paper}" alt="A page from ${esc(heading)}" width="900" height="1273">${cover(front, { alt: titleOf(front), eager: true })}`
    : `<img class="one" src="${esc(small((product.images || [])[0] || '/square.png', 1200))}" alt="${esc(title)}">`;
  const bullets = Array.isArray(product.whats_included) ? product.whats_included.map((i) => String(i).replace(/^[•✓✅\-*]\s*/, '')) : [];

  const table = setExam && inside.length
    ? `<section><h2 class="s-h3" style="margin-bottom:22px">What’s in the set</h2><table class="s-tbl"><thead><tr><td>Book</td><td>In the test</td><td class="hide">Pages</td><td class="hide">Practice</td><td>Price</td></tr></thead><tbody>${inside
        .map((p) => {
          const facts = bookOf(p);
          return `<tr><th scope="row"><a class="nm" href="${urlOf(p)}">${exam.name} ${esc(facts?.name || titleOf(p))}</a></th><td>${facts ? `${facts.inTest} of ${setExam.total}` : ''}</td><td class="hide">${facts?.pages ?? ''}</td><td class="hide">${facts ? esc(practiceText(facts).replace(' practice questions', '')) : ''}</td><td>${euro(p.price)}</td></tr>`;
        })
        .join('')}</tbody></table></section>`
    : inside.length
      ? `<section><h2 class="s-h3" style="margin-bottom:22px">What’s in it</h2><ul class="s-list">${inside.map((p) => listRow(p, packOf(p) ? `CEnT-S ${packOf(p).name}` : titleOf(p), packOf(p)?.text)).join('')}</ul></section>`
      : '';
  const included = bullets.length && !setExam
    ? `<section class="s-sec"><h2 class="s-h3" style="margin-bottom:22px">${isMock(product) ? 'What’s in the pack' : 'What’s in the book'}</h2><ul class="s-list">${bullets.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></section>`
    : '';

  return page(`<div class="s-w"><nav class="s-crumb" aria-label="Breadcrumb"><a href="${SITE_URL}/">Store</a><span>/</span><a href="${exam ? `/#${exam.key}` : `${SITE_URL}/products`}">${exam ? `${exam.name} books` : 'All books'}</a><span class="last">/</span><span class="last">${esc(title)}</span></nav>
<div class="s-p"><div><div class="s-gal">${pic}</div></div><div>${exam ? `<p class="s-sm s-m">${exam.name} 2027</p>` : ''}<h1>${keep(heading)}</h1>${lead ? `<p class="lead">${esc(lead)}</p>` : ''}<p class="s-price s-n" style="margin-bottom:14px">${euro(product.price)}${saving > 0 ? `<span class="s-sm s-m" style="display:block;font-weight:400;letter-spacing:0;margin-top:4px">${euro(apart)} one at a time. You save ${euro(saving)}.</span>` : ''}</p><p class="s-btn big full">${soldOut ? 'Sold out' : `Buy now for ${euro(product.price)}`}</p>${sample ? `<a class="s-btn two full" style="margin-top:10px" rel="nofollow" href="${esc(sample)}">Read free pages first</a>` : ''}<p class="s-sm s-m" style="margin-top:18px">${product.type === 'physical' ? 'A printed book, sent by post with a tracking number.' : 'You pay once and it opens right away in My books. Digital books can’t be refunded after you open or download them.'}</p></div></div>
${table}${included}
<section class="s-sec"><h2 class="s-h3">${setExam ? 'About the books' : isMock(product) ? 'About the tests' : 'About the book'}</h2>${heading !== title ? `<p style="font-weight:600;margin-bottom:6px">${esc(title)}</p>` : ''}<div class="s-txt">${descriptionHtml(product.description)}</div></section>
${reviews.length ? `<section class="s-sec"><h2 class="s-h3">Reviews</h2>${reviews.map((r) => `<p><b>${esc(r.user_name || 'Student')}</b>, ${esc(r.rating)} of 5<br>${esc(r.body)}</p>`).join('')}</section>` : ''}
<section class="s-sec"><h2 class="s-h3" style="margin-bottom:22px">Questions people ask</h2>${faqList(productFaqs(product))}</section>
${related.length ? `<section class="s-sec"><h2 class="s-h3" style="margin-bottom:22px">${exam ? `More for the ${exam.name}` : 'More books and mock tests'}</h2><ul class="s-list">${related.map((p) => listRow(p, titleOf(p), bookOf(p) ? `${bookOf(p).pages} pages, ${practiceText(bookOf(p))}` : packOf(p)?.text)).join('')}</ul></section>` : ''}</div>`);
}
