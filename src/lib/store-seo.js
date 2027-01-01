// Titles, descriptions, canonicals and related books for the store.
// Used by the server pages (api/store-ssr.js) and by the React app, so the HTML that
// search engines fetch and the page after loading always say the same thing.

export const SITE_URL = 'https://store.italostudy.com';

const MAX_TITLE = 70;
const MAX_DESCRIPTION = 160;

export const PAGE_META = {
  home: {
    title: 'CEnT-S & IMAT 2027 Books (PDF) and Mock Tests | ItaloStudy Store',
    description:
      'PDF books and full mock tests in English for the CEnT-S, IMAT and Bocconi 2027 exams, with practice questions and worked answers. Read online right away.',
    h1: 'CEnT-S, IMAT and Bocconi 2027 books and mock tests',
  },
  catalogue: {
    title: 'All CEnT-S, IMAT & Bocconi 2027 Books and Mock Tests | ItaloStudy',
    description:
      'Every ItaloStudy book and mock test pack on one page: CEnT-S theory books and mocks, IMAT subject books and Bocconi Online Test books, all in English as PDFs.',
    h1: 'All CEnT-S, IMAT and Bocconi 2027 books and mock tests',
  },
  blog: {
    title: 'CEnT-S & IMAT Book Guides and Sample Questions | ItaloStudy Store',
    description:
      'Articles from the ItaloStudy Store: what is inside each CEnT-S and IMAT book, which ones you need for your exam, and sample questions you can try first.',
    h1: 'ItaloStudy Store blog: CEnT-S and IMAT books explained',
  },
};

export const STORE_FAQS = [
  {
    question: 'What can I buy in the ItaloStudy Store?',
    answer:
      'PDF books and mock test packs in English. For the CEnT-S there are six theory books (Reading & Comprehension, Reasoning on Texts & Data, Mathematics, Biology, Chemistry, Physics) and several packs of full mock tests. For the IMAT there are five books that cover every section. For the Bocconi Online Test there is one book for each of its four sections.',
  },
  {
    question: 'How do I get my books and mock tests after I pay?',
    answer:
      'They are in My books on store.italostudy.com as soon as the payment goes through. You can read them online or download a PDF with your name on it.',
  },
  {
    question: 'Which currencies and payment methods can I use?',
    answer: 'In euros by card, Apple Pay or Google Pay. In India you pay in rupees by UPI, card or net banking.',
  },
  {
    question: 'Do the CEnT-S mock tests come with solutions?',
    answer: 'Yes. Each CEnT-S Pulse and International mock book has a full answer key and QR codes that open the worked solutions.',
  },
];

const clean = (value) =>
  String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** One brand name at the end, never two, and short enough for a search result. */
export function pageTitle(raw) {
  const text = clean(raw);
  if (!text) return PAGE_META.home.title;
  if (text.length <= MAX_TITLE && /\| ItaloStudy( Store)?$/.test(text)) return text;

  const bare = text.replace(/\s*[|–—-]\s*italostudy( store)?$/i, '');
  const brand = /italostudy/i.test(bare) ? '' : ' | ItaloStudy';
  if (bare.length + brand.length <= MAX_TITLE) return bare + brand;
  if (bare.length <= MAX_TITLE) return bare;

  // Too long: keep the part before the first "|", which carries the name of the book.
  const head = bare.split(' | ')[0];
  if (head.length > MAX_TITLE || head === bare) return bare;
  return head.length + brand.length <= MAX_TITLE ? head + brand : head;
}

/** At most 160 characters, ending on a full sentence or at least a full word. */
export function metaDescription(raw) {
  const text = clean(raw);
  if (text.length <= MAX_DESCRIPTION) return text;
  const cut = text.slice(0, MAX_DESCRIPTION - 1);
  const sentence = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
  if (sentence >= 90) return cut.slice(0, sentence + 1);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:–—-]+$/, '')}…`;
}

/**
 * The canonical typed in the admin panel counts only if it is a store address.
 * Anything else (another site, a mistyped address) falls back to the page's own URL,
 * because a wrong canonical keeps the page out of Google.
 */
export function canonicalUrl(custom, path) {
  const own = `${SITE_URL}${path}`;
  try {
    const url = new URL(String(custom || '').trim());
    if (url.protocol !== 'https:' || url.host !== 'store.italostudy.com') return own;
    const pathname = url.pathname.replace(/\/{2,}/g, '/').replace(/(.)\/$/, '$1');
    return pathname === '/' ? own : SITE_URL + pathname;
  } catch {
    return own;
  }
}

/** 'cent-s', 'imat', 'bocconi' or null. */
export function examOf(product) {
  const text = `${product?.slug || ''} ${product?.title || ''}`.toLowerCase();
  // Whole words only: "ultimate" contains "imat".
  return text.match(/\b(bocconi|imat|cent-s)\b/)?.[1] || null;
}

/** Books for the same exam: a bundle with this book first, then its own category, then the rest. */
export function relatedProducts(product, all, limit = 6) {
  const exam = examOf(product);
  const inside = new Set(Array.isArray(product.bundle_items) ? product.bundle_items : []);
  const rank = (other) => {
    if (inside.has(other.id)) return 0;
    if (Array.isArray(other.bundle_items) && other.bundle_items.includes(product.id)) return 0;
    if (other.category_id && other.category_id === product.category_id) return 1;
    return other.is_bundle ? 2 : 3;
  };
  return (Array.isArray(all) ? all : [])
    .filter((other) => other.id !== product.id && (!exam || examOf(other) === exam))
    .map((other, index) => ({ other, index, order: rank(other) }))
    .sort((a, b) => a.order - b.order || a.index - b.index)
    .slice(0, limit)
    .map(({ other }) => other);
}

/**
 * Articles are sometimes saved as a whole HTML page. Keep what belongs inside an article:
 * its own <title>, canonical, meta tags and scripts would clash with the page's.
 */
export function articleHtml(html) {
  return String(html || '')
    .replace(/<!doctype[^>]*>/gi, '')
    .replace(/<title[^>]*>[\s\S]*?<\/title>/gi, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<link\b(?![^>]*\brel=["']?stylesheet)[^>]*>/gi, '')
    .replace(/<meta\b[^>]*>/gi, '')
    .replace(/<\/?(?:html|head|body)\b[^>]*>/gi, '');
}
