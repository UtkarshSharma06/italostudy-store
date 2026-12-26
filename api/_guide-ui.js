const ICON_PATHS = {
  home: '<path d="m3 10.5 9-7.5 9 7.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  cap: '<path d="M22 9.5 12 5 2 9.5 12 14z"/><path d="M6 11.5V16c0 1.4 2.7 3 6 3s6-1.6 6-3v-4.5"/><path d="M22 9.5V15"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/>',
  book: '<path d="M12 6.5C10.2 5 7.6 4.5 3 4.5v14c4.6 0 7.2.5 9 2 1.8-1.5 4.4-2 9-2v-14c-4.6 0-7.2.5-9 2z"/><path d="M12 6.5v14"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  clipboard: '<rect x="4.5" y="4.5" width="15" height="17" rx="2.5"/><rect x="8.5" y="2.5" width="7" height="4" rx="1.2"/>',
  coins: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13"/><path d="M4 10c0 1.7 3.6 3 8 3s8-1.3 8-3M4 14.3c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  layers: '<path d="m12 2.5 10 5-10 5-10-5z"/><path d="m2 12 10 5 10-5"/><path d="m2 16.5 10 5 10-5"/>',
  chart: '<path d="M5 20v-6M12 20V9M19 20V4" stroke-width="4" stroke-linecap="butt"/>',
  repeat: '<path d="m17 2.5 4 4-4 4"/><path d="M3 11.5v-1a4 4 0 0 1 4-4h14"/><path d="m7 21.5-4-4 4-4"/><path d="M21 12.5v1a4 4 0 0 1-4 4H3"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="3"/>',
  target: '<circle cx="11.5" cy="12.5" r="9"/><circle cx="11.5" cy="12.5" r="5"/><circle cx="11.5" cy="12.5" r="1"/><path d="m11.5 12.5 7-7M18 2.5V6h3.5"/>',
  shield: '<path d="M12 2.5 4 5.5v6c0 5 3.4 8.5 8 10 4.6-1.5 8-5 8-10v-6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  landmark: '<path d="M3 21h18M4.5 18h15M6 18v-7M10 18v-7M14 18v-7M18 18v-7"/><path d="m12 3 8.5 5h-17z"/>',
  check: '<path d="m4.5 12.5 5 5L20 7"/>',
  download: '<path d="M12 3v12M7 10.5l5 5 5-5"/><path d="M3.5 16v4a1 1 0 0 0 1 1h15a1 1 0 0 0 1-1v-4"/>',
  arrow: '<path d="M4 12h16M13.5 5.5 20 12l-6.5 6.5"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9.3a3 3 0 0 1 5.9.9c0 2-2.9 2.5-2.9 4.3"/><path d="M12 17.5h.01"/>',
  search: '<circle cx="11" cy="11" r="7.5"/><path d="m21 21-4.7-4.7"/>',
  cart: '<circle cx="9" cy="20.5" r="1.2"/><circle cx="18" cy="20.5" r="1.2"/><path d="M2 3h3l2.7 12.5h11L21 7H6"/>',
  heart: '<path d="M20.4 5.1a5.3 5.3 0 0 0-7.5 0L12 6l-.9-.9a5.3 5.3 0 1 0-7.5 7.5L12 21l8.4-8.4a5.3 5.3 0 0 0 0-7.5z"/>',
  external: '<path d="M15 3h6v6M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  user: '<circle cx="12" cy="7.5" r="4.5"/><path d="M4 21.5c0-4 3.5-6.5 8-6.5s8 2.5 8 6.5"/>',
};

const icon = (name, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;

export const GUIDE_UI = {
  'cent-s-preparation-guide-2027': {
    key: 'cent-s',
    exam: 'CEnT-S 2027',
    thumb: ['CEnT-S'],
    pill: 'CEnT-S Guide',
    accent: 'Replaced English TOLC',
    crumb: 'CEnT-S 2027: The Exam That Replaced English TOLC',
    badge: 'Italian University Entrance Exam',
    overview: [
      'Complete CEnT-S 2027 exam format',
      'Real university cutoff scores',
      'Section-by-section breakdown',
      'Scoring method & result calculation',
      'Macro-period system and key dates',
      'Evidence-based study timeline',
    ],
  },
  'imat-preparation-guide-2027': {
    key: 'imat',
    exam: 'IMAT 2027',
    thumb: ['IMAT'],
    pill: 'IMAT Guide',
    accent: 'Still Use It',
    crumb: 'IMAT 2027: Which Universities Still Use It',
    badge: 'Medicine in English Entrance Exam',
    overview: [
      'Universities and seat numbers',
      'Full 60-question exam format',
      'Scoring math with worked examples',
      'Subject-by-subject breakdown',
      'Which past papers to use',
      '5-month study plan',
    ],
  },
  'bocconi-entrance-exam-guide-2027': {
    key: 'bocconi',
    exam: 'Bocconi Test 2027',
    thumb: ['Bocconi', 'Entrance Test'],
    pill: 'Bocconi Guide',
    accent: 'No Going Back',
    crumb: 'Bocconi Entrance Test 2027',
    badge: 'Bocconi Online Entrance Test',
    overview: [
      'All 4 test sections explained',
      'Penalty math and when to guess',
      'Test vs. school grades: the 55/45 split',
      'SAT vs. Bocconi test comparison',
      'Every 2027 deadline that matters',
      'Attempt and preparation strategy',
    ],
  },
  'til-i-exam-preparation-guide-2027': {
    key: 'til-i',
    exam: 'TIL-I 2027/28',
    thumb: ['TIL-I'],
    pill: 'TIL-I Guide',
    accent: 'PoliTo Is Changing',
    crumb: 'TIL-I Exam Guide 2027/28',
    badge: 'Politecnico di Torino Entrance Test',
    overview: [
      'What is changing for 2027/28',
      'Last confirmed TIL-I format',
      'TIL-I vs CEnT-S vs TOLC-I',
      'Maths and physics breakdown',
      '"Prepare for the overlap" strategy',
      '12-week preparation plan',
    ],
  },
  'cent-s-vs-imat-comparison-2027': {
    key: 'comparison',
    exam: 'CEnT-S vs IMAT',
    thumb: ['CEnT-S', 'vs IMAT'],
    pill: 'Exam Comparison',
    accent: 'Not the Same Exam',
    crumb: 'CEnT-S vs IMAT 2027',
    badge: 'Which Exam Do You Need?',
    overview: [
      'What each exam is actually for',
      'Side-by-side comparison table',
      'Worked scoring examples',
      'Universities using each exam',
      'Decision framework',
      'Subject overlap between both',
    ],
  },
};

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function accentHeading(text, accent) {
  const safe = esc(text);
  const safeAccent = esc(accent);
  return safe.replace(safeAccent, () => `<span class="gx-accent">${safeAccent}</span>`);
}

function chapterPreview(content) {
  const firstParagraph = content.match(/<p[^>]*>([\s\S]*?)<\/p>/);
  const text = (firstParagraph ? firstParagraph[1] : content).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (text.length <= 230) return text;
  return `${text.slice(0, text.lastIndexOf(' ', 230))}…`;
}

function statIcon(label) {
  if (/question/i.test(label)) return 'clipboard';
  if (/duration|minute|time/i.test(label)) return 'clock';
  if (/fee/i.test(label)) return 'coins';
  if (/attempt|sitting/i.test(label)) return 'repeat';
  if (/section|format/i.test(label)) return 'layers';
  if (/seat/i.test(label)) return 'cap';
  return 'chart';
}

const scrollableTables = (html) =>
  html.replace(/<table/g, '<div class="gx-table"><table').replace(/<\/table>/g, '</table></div>');

// Shown until React mounts StoreHeader; uses the same classes, so nothing moves when it does.
function staticHeader(siteUrl) {
  const link = (href, label, active) =>
    `<a href="${href}" class="px-3.5 py-1.5 rounded-full transition-colors ${active ? 'bg-[#F3EEFF] text-[#6D28D9] font-semibold' : 'hover:text-[#6D28D9]'}">${label}</a>`;
  const external = (href, label) =>
    `<a href="${href}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 hover:text-[#6D28D9] transition-colors">${label} <span class="text-slate-400">${icon('external', 14)}</span></a>`;
  const round = 'w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-700 transition-colors';
  return `<header class="font-sans bg-white/95 backdrop-blur-md border-b border-slate-100 sticky top-0 z-40 shrink-0" data-guide-static-header>
  <div class="max-w-[92rem] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 h-16 flex items-center justify-between gap-4">
    <a href="${siteUrl}/" class="flex items-center shrink-0"><img src="/logo.webp" alt="italostudy" class="h-7 sm:h-8 w-auto object-contain" width="140" height="40"></a>
    <nav class="hidden lg:flex items-center gap-3 xl:gap-5 text-[13px] xl:text-[13.5px] font-medium text-slate-700 whitespace-nowrap" aria-label="Store">
      ${link(`${siteUrl}/`, 'Book Store')}${link(`${siteUrl}/products`, 'All Products')}${link(`${siteUrl}/blog`, 'Blog')}${link(`${siteUrl}/guide`, 'Guides', true)}${link(`${siteUrl}/orders`, 'My Orders')}${external('https://app.italostudy.com', 'ItaloStudy Prep')}${external('https://italostudy.com/resources', 'Free Resources')}
    </nav>
    <div class="flex items-center gap-1.5 sm:gap-3 shrink-0"><span class="${round}">${icon('search', 18)}</span><a href="${siteUrl}/wishlist" aria-label="Wishlist" class="hidden sm:flex w-9 h-9 rounded-full hover:bg-slate-100 items-center justify-center text-slate-700 hover:text-rose-500 transition-colors">${icon('heart', 18)}</a><span class="${round}">${icon('cart', 18)}</span><a href="${siteUrl}/auth" aria-label="Sign in" class="w-9 h-9 rounded-full bg-[#2E294E] hover:bg-[#4C1D95] text-white flex items-center justify-center transition-colors shadow-sm">${icon('user', 16)}</a><span class="lg:hidden p-2 rounded-xl hover:bg-slate-100 text-slate-700">${icon('menu', 20)}</span></div>
  </div>
</header>`;
}

export const GUIDE_HEAD = `<link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/guides/guide.css">`;

function wrap(siteUrl, inner, footer) {
  return `<div id="root">${staticHeader(siteUrl)}<div id="ssr-store-content" class="gx">${inner}</div>${footer}</div>`;
}

export function renderGuideIndex(guides, siteUrl, footer) {
  const cards = Object.entries(guides)
    .map(([slug, g]) => {
      const ui = GUIDE_UI[slug];
      return `<a class="gx-card" href="${siteUrl}/guide/${esc(slug)}">
  <span class="gx-thumb gx-thumb--${ui.key}"><img src="/guides/${ui.key}-thumb.webp" alt="" width="606" height="298"><span class="gx-thumb__t">${ui.thumb.map((t, i) => `<b${i ? ' class="is-sub"' : ''}>${esc(t)}</b>`).join('')}<i>2027</i></span></span>
  <span class="gx-card__body">
    <span class="gx-tag">${icon('book', 15)}Exam Guide</span>
    <strong class="gx-card__title">${esc(g.h1)}</strong>
    <span class="gx-card__desc">${esc(g.description)}</span>
  </span>
  <span class="gx-card__meta">
    <span>${icon('layers', 18)}${esc(ui.exam)}</span>
    <span>${icon('clock', 18)}Reading time: ~${esc(g.readTime)} min</span>
    <span>${icon('calendar', 18)}Updated Dec 2026</span>
  </span>
  <span class="gx-go">${icon('arrow', 22)}</span>
</a>`;
    })
    .join('\n');

  const feature = (name, title, text) =>
    `<li><span class="gx-feature__i">${icon(name, 32)}</span><span><b>${title}</b>${text}</span></li>`;

  return wrap(
    siteUrl,
    `<main class="gx-index">
  <span class="gx-pill gx-pill--ring">${icon('shield', 21)}Authority Guides</span>
  <h1>Italian University Entrance <span class="gx-accent">Exam Guides</span></h1>
  <p class="gx-index__sub">Research-backed preparation guides with real exam data, university-specific cutoffs, and honest book recommendations. No fluff.</p>
  <ul class="gx-features">
    ${feature('chart', 'Real Exam Data', 'Cutoffs, patterns &amp; scoring')}
    ${feature('cap', 'University Focused', 'Italy-specific and up to date')}
    ${feature('book', 'Honest Recommendations', 'Books, resources &amp; study plans')}
  </ul>
  <div class="gx-cards">${cards}</div>
</main>`,
    footer,
  );
}

// Falls back to the price written in guide-pages.js when there is no live one.
function productPrice(product, live) {
  return live?.price > 0 ? `€${live.price.toFixed(2)}` : product.price.replace(/^EUR\s*/, '€');
}

// Cloudinary originals are full-size covers; ask for a small, compressed copy.
const coverUrl = (url) =>
  url.replace(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?=v\d+\/)/, '$1f_auto,q_auto:good,w_200,c_limit/');

function productCover(live) {
  return live?.image
    ? `<span class="gx-book__i"><img src="${esc(coverUrl(live.image))}" alt="" loading="lazy" decoding="async"></span>`
    : `<span class="gx-book__i is-empty">${icon('book', 28)}</span>`;
}

export function renderGuide(slug, guides, siteUrl, footer, liveProducts) {
  const guide = guides[slug];
  const ui = GUIDE_UI[slug];

  const stats = guide.stats
    .map((s) => `<li>${icon(statIcon(s.label), 38)}<span><b>${esc(s.value)}</b>${esc(s.label)}</span></li>`)
    .join('');

  const toc = guide.sections
    .map(
      (s, i) => `<details class="gx-row"><summary><span class="gx-num">${i + 1}</span><span class="gx-row__t">${esc(s.heading)}</span>${icon('down', 20)}</summary><div class="gx-row__b"><p>${chapterPreview(s.content)}</p><a href="#section-${i}">Read chapter ${i + 1} ${icon('arrow', 16)}</a></div></details>`,
    )
    .join('');

  const chapters = guide.sections
    .map(
      (s, i) => `<section class="gx-chapter" id="section-${i}"><h2><span class="gx-num">${i + 1}</span>${esc(s.heading)}</h2><div class="gx-prose">${scrollableTables(s.content)}</div></section>`,
    )
    .join('\n');

  const books = guide.productLinks
    .map(
      (p) => {
        const live = liveProducts?.get(p.slug);
        return `<li><a href="${siteUrl}/${esc(p.slug)}">${productCover(live)}<span class="gx-book__t">${esc(p.label)}<b>${esc(productPrice(p, live))}</b></span>${icon('right', 16)}</a></li>`;
      },
    )
    .join('');

  const faqs = guide.faqs
    .map(
      (f) => `<details class="gx-row"><summary><span class="gx-row__t">${esc(f.question)}</span>${icon('down', 20)}</summary><div class="gx-row__b"><p>${esc(f.answer)}</p></div></details>`,
    )
    .join('');

  const others = Object.keys(guides)
    .filter((s) => s !== slug)
    .map((s) => {
      const o = GUIDE_UI[s];
      return `<a href="${siteUrl}/guide/${s}"><span class="gx-thumb gx-thumb--${o.key}"><img src="/guides/${o.key}-thumb.webp" alt="" width="606" height="298" loading="lazy"><span class="gx-thumb__t">${o.thumb.map((t, i) => `<b${i ? ' class="is-sub"' : ''}>${esc(t)}</b>`).join('')}<i>2027</i></span></span><strong>${esc(o.crumb)}</strong></a>`;
    })
    .join('');

  return wrap(
    siteUrl,
    `<article>
  <header class="gx-hero">
    <div class="gx-hero__pic gx-hero__pic--${ui.key}"><img src="/guides/${ui.key}-hero.webp" alt="" width="1660" height="790" fetchpriority="high"><span class="gx-badge"><span>${icon('landmark', 32)}</span><span><b>${esc(ui.exam)}</b>${esc(ui.badge)}</span></span></div>
    <div class="gx-wrap">
      <nav class="gx-crumb" aria-label="Breadcrumb"><a href="${siteUrl}/" aria-label="Store home">${icon('home', 18)}</a><i>›</i><a href="${siteUrl}/">Store</a><i>/</i><a href="${siteUrl}/guide">Guides</a><i>/</i><span>${esc(ui.crumb)}</span></nav>
      <div class="gx-hero__text">
        <span class="gx-pill">${icon('cap', 21)}${esc(ui.pill)}</span>
        <h1>${accentHeading(guide.h1, ui.accent)}</h1>
        <p>${esc(guide.description)}</p>
        <ul class="gx-meta"><li>${icon('calendar', 20)}Updated Dec 2026</li><li>${icon('book', 20)}${guide.sections.length} chapters</li><li>${icon('clock', 20)}${esc(guide.readTime)} min read</li></ul>
      </div>
    </div>
  </header>
  <div class="gx-wrap">
    <ul class="gx-stats">${stats}</ul>
    <div class="gx-grid">
      <section class="gx-panel gx-toc" data-guide-toc aria-label="In this guide">
        <div class="gx-panel__h"><span class="gx-panel__i">${icon('list', 24)}</span><h2>In This Guide</h2><button type="button" data-guide-expand><span>Expand All</span>${icon('right', 16)}</button></div>
        ${toc}
      </section>
      <aside class="gx-panel gx-overview">
        <h2>${icon('target', 30)}Guide Overview</h2>
        <ul>${ui.overview.map((o) => `<li>${icon('check', 18)}${esc(o)}</li>`).join('')}</ul>
        <a class="gx-pdf" href="/guides/${esc(slug)}.pdf" download>${icon('book', 24)}<span>Download Guide (PDF)</span>${icon('download', 22)}</a>
      </aside>
    </div>
    <div class="gx-grid gx-grid--read">
      <div class="gx-chapters">
        <div class="gx-chapter gx-prose gx-intro">${scrollableTables(guide.intro)}</div>
        ${chapters}
        <section class="gx-panel gx-faq"><div class="gx-panel__h"><span class="gx-panel__i">${icon('help', 24)}</span><h2>Frequently Asked Questions</h2></div>${faqs}</section>
      </div>
      <aside class="gx-panel gx-books"><h2>${icon('book', 28)}Recommended Books</h2><ul>${books}</ul></aside>
    </div>
    <section class="gx-more"><h2>More Guides</h2><div>${others}</div></section>
  </div>
</article>`,
    footer,
  );
}
