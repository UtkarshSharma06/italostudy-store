import fs from 'fs';
import path from 'path';
import GUIDE_PAGES from './guide-pages.js';

const SITE_URL = 'https://store.italostudy.com';
const MAIN_SITE_URL = 'https://italostudy.com';
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://jyjhpqtqbwtxxgijxetq.supabase.co';
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp5amhwcXRxYnd0eHhnaWp4ZXRxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MTgyNjUsImV4cCI6MjA4MzE5NDI2NX0.5HaHhfgPQbIRKmHZE61ggrtj-lKi5JlBU9tsOfQ_d3c';

const STORE_HOME_FAQS = [
  {
    question: 'What study materials are available in the ItaloStudy Store?',
    answer:
      'ItaloStudy Store offers official English-language CEnT-S 2027 Theory Textbooks across all 6 CISIA subjects (Reading & Comprehension, Reasoning on Texts & Data, Mathematics, Biology, Chemistry, Physics), 20-mock Pulse + International test series, and IMAT 2027 preparation books.',
  },
  {
    question: 'How do I receive digital books and mock test packs after purchase?',
    answer:
      'Digital books and mock bundles unlock immediately in My Orders on store.italostudy.com, where you can read online in the protected viewer or download your personally licensed watermarked PDF.',
  },
  {
    question: 'What currencies and payment methods does ItaloStudy Store accept?',
    answer:
      'You can pay securely in EUR, INR, or USD using major credit/debit cards, UPI, PayPal, Apple Pay, and Google Pay.',
  },
  {
    question: 'Do ItaloStudy CEnT-S mock test books include step-by-step solutions?',
    answer:
      'Yes. Every CEnT-S Pulse and International mock book includes complete answer keys plus QR-linked step-by-step worked solutions.',
  },
];

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripHtml(str) {
  return String(str || '')
    .replace(/<[^>]*>?/gm, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function safeJsonLd(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c');
}

async function fetchSupabase(endpoint) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${endpoint}`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function buildShippingDetails(type) {
  return {
    '@type': 'OfferShippingDetails',
    shippingRate: {
      '@type': 'MonetaryAmount',
      value: '0',
      currency: 'EUR',
    },
    shippingDestination: {
      '@type': 'DefinedRegion',
      addressCountry: ['IT', 'DE', 'FR', 'ES', 'GB', 'IN', 'TR', 'US'],
    },
    deliveryTime: {
      '@type': 'ShippingDeliveryTime',
      handlingTime: {
        '@type': 'QuantitativeValue',
        minValue: 0,
        maxValue: type === 'physical' ? 2 : 0,
        unitCode: 'DAY',
      },
      transitTime: {
        '@type': 'QuantitativeValue',
        minValue: 0,
        maxValue: type === 'physical' ? 7 : 0,
        unitCode: 'DAY',
      },
    },
  };
}

function buildReturnPolicy(productType) {
  if (productType === 'physical') {
    return {
      '@type': 'MerchantReturnPolicy',
      applicableCountry: ['IT', 'IN', 'DE', 'FR', 'ES', 'GB', 'US'],
      returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
      merchantReturnDays: 14,
      returnMethod: 'https://schema.org/ReturnByMail',
      returnFees: 'https://schema.org/FreeReturn',
      url: `${MAIN_SITE_URL}/refund`,
    };
  }
  return {
    '@type': 'MerchantReturnPolicy',
    applicableCountry: ['IT', 'IN', 'DE', 'FR', 'ES', 'GB', 'US'],
    returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
    url: `${MAIN_SITE_URL}/refund`,
  };
}

function renderStoreSsrFooter() {
  return `
  <footer class="ssr-related-pages" style="margin-top:40px;padding-top:20px;border-top:1px solid #e2e8f0;font-size:0.875rem;color:#475569;">
    <p><strong>ItaloStudy Store</strong> — Owned and operated by <strong>ITALOSTUDY PRIVATE LIMITED</strong> · Support: <a href="mailto:info@italostudy.com">info@italostudy.com</a></p>
    <p>
      <a href="${MAIN_SITE_URL}/refund">Refund &amp; Return Policy</a> ·
      <a href="${MAIN_SITE_URL}/privacy">Privacy Policy</a> ·
      <a href="${MAIN_SITE_URL}/terms">Terms of Service</a> ·
      <a href="${MAIN_SITE_URL}/contact">Contact Support</a> ·
      <a href="${SITE_URL}/products">All Products</a> ·
      <a href="${SITE_URL}/guide">Study Guides</a>
    </p>
  </footer>`;
}

function buildProductOffer(product, canonicalUrl) {
  const sellingPrice = Number(product.price || 0);
  const listPrice =
    product.discount_price && Number(product.discount_price) > sellingPrice
      ? Number(product.discount_price)
      : null;

  const validUntil = product.sale_ends_at
    ? new Date(product.sale_ends_at).toISOString().split('T')[0]
    : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const offer = {
    '@type': 'Offer',
    url: canonicalUrl,
    priceCurrency: 'EUR',
    price: sellingPrice.toFixed(2),
    priceValidUntil: validUntil,
    availability:
      product.stock_quantity === 0 ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
    itemCondition: 'https://schema.org/NewCondition',
    seller: {
      '@type': 'Organization',
      name: 'ItaloStudy Store',
      url: SITE_URL,
    },
    shippingDetails: buildShippingDetails(product.type || 'digital'),
    hasMerchantReturnPolicy: buildReturnPolicy(product.type || 'digital'),
  };

  if (listPrice) {
    offer.priceSpecification = [
      {
        '@type': 'UnitPriceSpecification',
        priceType: 'https://schema.org/SalePrice',
        price: sellingPrice.toFixed(2),
        priceCurrency: 'EUR',
      },
      {
        '@type': 'UnitPriceSpecification',
        priceType: 'https://schema.org/ListPrice',
        price: listPrice.toFixed(2),
        priceCurrency: 'EUR',
      },
    ];
  }

  return offer;
}

function injectHeadTags(html, { title, description, canonical, ogType = 'website', image, robots, jsonLdList = [] }) {
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeCanonical = escapeHtml(canonical);
  const safeImage = escapeHtml(image || `${SITE_URL}/square.png`);
  const safeRobots = robots || 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

  let out = html;
  out = out.replace(/<title>[\s\S]*?<\/title>/, `<title>${safeTitle}</title>`);
  out = out.replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${safeDesc}" />`);
  out = out.replace(/<meta name="robots" content="[^"]*"\s*\/?>/, `<meta name="robots" content="${safeRobots}" />`);
  out = out.replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${safeCanonical}" />`);
  out = out.replace(/<meta property="og:type" content="[^"]*"\s*\/?>/, `<meta property="og:type" content="${escapeHtml(ogType)}" />`);
  out = out.replace(/<meta property="og:url" content="[^"]*"\s*\/?>/, `<meta property="og:url" content="${safeCanonical}" />`);
  out = out.replace(/<meta property="og:title" content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${safeTitle}" />`);
  out = out.replace(/<meta property="og:description" content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${safeDesc}" />`);
  out = out.replace(/<meta property="og:image" content="[^"]*"\s*\/?>/, `<meta property="og:image" content="${safeImage}" />`);
  out = out.replace(/<meta name="twitter:title" content="[^"]*"\s*\/?>/, `<meta name="twitter:title" content="${safeTitle}" />`);
  out = out.replace(/<meta name="twitter:description" content="[^"]*"\s*\/?>/, `<meta name="twitter:description" content="${safeDesc}" />`);
  out = out.replace(/<meta name="twitter:image" content="[^"]*"\s*\/?>/, `<meta name="twitter:image" content="${safeImage}" />`);

  if (jsonLdList.length > 0) {
    const scripts = jsonLdList
      .map(({ key, data }) => `  <script data-ssr-schema="${escapeHtml(key)}" type="application/ld+json">${safeJsonLd(data)}</script>`)
      .join('\n');
    out = out.replace('</head>', `${scripts}\n</head>`);
  }
  return out;
}

function getTemplateHtml() {
  try {
    return fs.readFileSync(path.join(process.cwd(), 'dist', 'app.html'), 'utf8');
  } catch {
    return `<!doctype html><html lang="en"><head><meta charset="UTF-8" /><title>ItaloStudy Store</title><meta name="description" content="ItaloStudy Store" /><meta name="robots" content="index, follow" /><link rel="canonical" href="${SITE_URL}/" /><meta property="og:type" content="website" /><meta property="og:url" content="${SITE_URL}/" /><meta property="og:title" content="ItaloStudy Store" /><meta property="og:description" content="ItaloStudy Store" /><meta property="og:image" content="${SITE_URL}/square.png" /><meta name="twitter:title" content="ItaloStudy Store" /><meta name="twitter:description" content="ItaloStudy Store" /><meta name="twitter:image" content="${SITE_URL}/square.png" /></head><body><div id="root"></div></body></html>`;
  }
}

export default async function handler(req, res) {
  try {
    const reqUrl = new URL(req.url, SITE_URL);
    const cleanPath = reqUrl.pathname.replace(/\/+$/, '') || '/';
    const segments = cleanPath.split('/').filter(Boolean);
    const effectiveSegments = segments[0] === 'store' ? segments.slice(1) : segments;
    const template = getTemplateHtml();

    // 0. Private / transactional routes — noindex, nofollow
    const noIndexRoutes = ['auth', 'checkout', 'orders', 'wishlist', 'payment', 'reset-password'];
    if (noIndexRoutes.includes(effectiveSegments[0])) {
      const html = injectHeadTags(template, {
        title: 'ItaloStudy Store',
        description: '',
        canonical: `${SITE_URL}/${effectiveSegments[0]}`,
        robots: 'noindex, nofollow',
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(200).send(html);
    }

    // 0b. Static authority guide pages (/guide and /guide/<slug>)
    if (effectiveSegments[0] === 'guide' && !effectiveSegments[1]) {
      const guideList = Object.entries(GUIDE_PAGES);
      const listHtml = guideList
        .map(([slug, g]) => `<a href="${SITE_URL}/guide/${escapeHtml(slug)}" style="display:block;background:#1e1b4b;border:1px solid #312e81;border-radius:16px;padding:20px;text-decoration:none;transition:border-color 0.2s,transform 0.2s"><strong style="color:#e2e8f0;font-size:1rem;display:block;margin-bottom:6px">${escapeHtml(g.h1)}</strong><span style="color:#94a3b8;font-size:0.85rem;line-height:1.5;display:block">${escapeHtml(g.description)}</span><span style="color:#818cf8;font-size:0.75rem;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;margin-top:10px;display:inline-block">Read Guide</span></a>`)
        .join('');
      const shell = `<div id="root"><div id="ssr-store-content" style="max-width:720px;margin:0 auto;padding:48px 24px">
  <p style="font-size:0.75rem;color:#a5b4fc;margin-bottom:16px"><a href="${SITE_URL}/" style="color:#a5b4fc;text-decoration:none">Store</a></p>
  <h1 style="font-size:clamp(1.5rem,4vw,2rem);font-weight:800;color:#e2e8f0;margin:0 0 12px;letter-spacing:-0.02em">Italian University Entrance Exam Guides</h1>
  <p style="color:#94a3b8;font-size:0.9375rem;line-height:1.6;margin-bottom:28px">Research-backed preparation guides with real exam data, university-specific cutoffs, and honest book recommendations. No fluff.</p>
  <div style="display:flex;flex-direction:column;gap:12px">${listHtml}</div>
  ${renderStoreSsrFooter()}
</div></div>`;
      let html = injectHeadTags(template, {
        title: 'Study Guides for Italian University Entrance Exams | ItaloStudy Store',
        description: 'Comprehensive preparation guides for CEnT-S, IMAT, Bocconi entrance exam, and TIL-I. Expert study strategies, subject breakdowns, and recommended books.',
        canonical: `${SITE_URL}/guide`,
      });
      html = html.replace('<div id="root"></div>', shell);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800');
      return res.status(200).send(html);
    }

    if (effectiveSegments[0] === 'guide' && effectiveSegments[1]) {
      const guideSlug = effectiveSegments[1];
      const guide = GUIDE_PAGES[guideSlug];
      if (guide) {
        const canonical = guide.canonical;
        const jsonLdList = [
          {
            key: 'article',
            data: {
              '@context': 'https://schema.org',
              '@type': 'Article',
              headline: guide.h1,
              description: guide.description,
              image: [`${SITE_URL}/square.png`],
              datePublished: '2026-12-25',
              dateModified: '2026-12-25',
              author: {
                '@type': 'Person',
                name: 'ItaloStudy Editorial Team',
                url: `${MAIN_SITE_URL}/about`,
                jobTitle: 'Medical Entrance Exam Preparation Specialist',
                worksFor: { '@type': 'Organization', name: 'ItaloStudy', url: MAIN_SITE_URL },
              },
              publisher: { '@type': 'Organization', name: 'ItaloStudy', url: MAIN_SITE_URL },
              mainEntityOfPage: canonical,
            },
          },
          {
            key: 'breadcrumb',
            data: {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'ItaloStudy Store', item: SITE_URL },
                { '@type': 'ListItem', position: 2, name: 'Guides', item: `${SITE_URL}/guide` },
                { '@type': 'ListItem', position: 3, name: guide.h1 },
              ],
            },
          },
        ];
        if (guide.faqs && guide.faqs.length > 0) {
          jsonLdList.push({
            key: 'faq',
            data: {
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              mainEntity: guide.faqs.map((f) => ({
                '@type': 'Question',
                name: f.question,
                acceptedAnswer: { '@type': 'Answer', text: f.answer },
              })),
            },
          });
        }

        const sectionsHtml = guide.sections
          .map((s, i) => {
            const isEven = i % 2 === 0;
            return `<section class="g-section ${isEven ? 'g-section--light' : 'g-section--dark'}">
  <div class="g-section__inner">
    <h2 id="section-${i}" class="g-section__heading">${escapeHtml(s.heading)}</h2>
    <div class="g-section__body">${s.content}</div>
  </div>
</section>`;
          })
          .join('\n');

        const statsHtml = guide.stats && guide.stats.length > 0
          ? `<div class="g-stats">${guide.stats.map((s) =>
              `<div class="g-stat"><span class="g-stat__value">${escapeHtml(s.value)}</span><span class="g-stat__label">${escapeHtml(s.label)}</span></div>`
            ).join('')}</div>`
          : '';

        const productLinksHtml = guide.productLinks && guide.productLinks.length > 0
          ? `<section class="g-products"><h2 class="g-products__title">Recommended Study Materials</h2><div class="g-products__grid">${guide.productLinks
              .map((p) => `<a href="${SITE_URL}/${escapeHtml(p.slug)}" class="g-product-card"><span class="g-product-card__name">${escapeHtml(p.label)}</span>${p.price ? `<span class="g-product-card__price">${escapeHtml(p.price)}</span>` : ''}<span class="g-product-card__cta">View Book</span></a>`)
              .join('')}</div></section>`
          : '';

        const faqsHtml = guide.faqs && guide.faqs.length > 0
          ? `<section class="g-faq"><h2 class="g-faq__title">Frequently Asked Questions</h2>${guide.faqs
              .map((f, i) => `<details class="g-faq__item" ${i === 0 ? 'open' : ''}><summary class="g-faq__q">${escapeHtml(f.question)}</summary><div class="g-faq__a">${escapeHtml(f.answer)}</div></details>`)
              .join('')}</section>`
          : '';

        const tocHtml = guide.sections.length > 3
          ? `<nav class="g-toc" aria-label="Table of Contents"><p class="g-toc__title">In This Guide</p><ol class="g-toc__list">${guide.sections.map((s, i) => `<li><a href="#section-${i}">${escapeHtml(s.heading)}</a></li>`).join('')}</ol></nav>`
          : '';

        const guideCss = `<style>
.g-hero{background:linear-gradient(135deg,#0f172a 0%,#1e1b4b 50%,#312e81 100%);color:#fff;padding:48px 24px 36px;border-radius:0 0 32px 32px}
.g-hero__crumb{font-size:0.75rem;color:#a5b4fc;margin-bottom:16px}
.g-hero__crumb a{color:#a5b4fc;text-decoration:none}
.g-hero__crumb a:hover{text-decoration:underline}
.g-hero h1{font-size:clamp(1.5rem,4vw,2.25rem);font-weight:800;line-height:1.2;margin:0 0 12px;letter-spacing:-0.02em}
.g-hero__sub{font-size:0.875rem;color:#c7d2fe;line-height:1.6;max-width:640px}
.g-hero__meta{display:flex;gap:16px;align-items:center;margin-top:16px;font-size:0.75rem;color:#818cf8}
.g-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:12px;padding:0 24px;margin:-24px auto 24px;max-width:720px;position:relative;z-index:2}
.g-stat{background:#1e1b4b;border:1px solid #312e81;border-radius:16px;padding:16px 12px;text-align:center;display:flex;flex-direction:column;gap:4px}
.g-stat__value{font-size:1.25rem;font-weight:800;color:#a5b4fc}
.g-stat__label{font-size:0.7rem;color:#94a3b8;text-transform:uppercase;letter-spacing:0.08em}
.g-wrap{max-width:720px;margin:0 auto;padding:0 24px}
.g-toc{background:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:20px 24px;margin:24px auto;max-width:720px}
.g-toc__title{font-size:0.7rem;text-transform:uppercase;letter-spacing:0.12em;color:#64748b;margin:0 0 12px;font-weight:700}
.g-toc__list{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px}
.g-toc__list a{color:#a5b4fc;text-decoration:none;font-size:0.875rem;line-height:1.4}
.g-toc__list a:hover{color:#c7d2fe;text-decoration:underline}
.g-section{padding:32px 0}
.g-section--light .g-section__inner{max-width:720px;margin:0 auto;padding:0 24px}
.g-section--dark{background:#0f172a}
.g-section--dark .g-section__inner{max-width:720px;margin:0 auto;padding:0 24px}
.g-section__heading{font-size:1.35rem;font-weight:700;color:#e2e8f0;margin:0 0 16px;padding-left:16px;border-left:3px solid #6366f1;line-height:1.3}
.g-section__body{color:#cbd5e1;font-size:0.9375rem;line-height:1.75}
.g-section__body p{margin:0 0 14px}
.g-section__body ul,.g-section__body ol{margin:0 0 14px;padding-left:20px}
.g-section__body li{margin-bottom:6px}
.g-section__body strong{color:#e2e8f0}
.g-section__body a{color:#818cf8;text-decoration:underline;text-underline-offset:2px}
.g-section__body table{width:100%;border-collapse:collapse;margin:16px 0;font-size:0.85rem}
.g-section__body th{background:#1e1b4b;color:#c7d2fe;padding:10px 12px;text-align:left;font-weight:600;border:1px solid #312e81}
.g-section__body td{padding:10px 12px;border:1px solid #1e293b;color:#cbd5e1}
.g-section__body tr:nth-child(even) td{background:#0f172a}
.g-section__body .g-callout{background:#1e1b4b;border-left:3px solid #f59e0b;border-radius:0 12px 12px 0;padding:14px 18px;margin:16px 0;font-size:0.875rem;color:#fde68a}
.g-section__body .g-callout strong{color:#fbbf24}
.g-section__body .g-warning{background:#1c1917;border-left:3px solid #ef4444;border-radius:0 12px 12px 0;padding:14px 18px;margin:16px 0;font-size:0.875rem;color:#fca5a5}
.g-products{max-width:720px;margin:24px auto;padding:0 24px}
.g-products__title{font-size:1.1rem;font-weight:700;color:#e2e8f0;margin:0 0 16px}
.g-products__grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px}
.g-product-card{background:#1e1b4b;border:1px solid #312e81;border-radius:14px;padding:16px;text-decoration:none;display:flex;flex-direction:column;gap:8px;transition:border-color 0.2s,transform 0.2s}
.g-product-card:hover{border-color:#6366f1;transform:translateY(-2px)}
.g-product-card__name{color:#e2e8f0;font-size:0.85rem;font-weight:600;line-height:1.3}
.g-product-card__price{color:#a5b4fc;font-size:0.8rem;font-weight:700}
.g-product-card__cta{color:#818cf8;font-size:0.75rem;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;margin-top:auto}
.g-faq{max-width:720px;margin:24px auto;padding:0 24px}
.g-faq__title{font-size:1.1rem;font-weight:700;color:#e2e8f0;margin:0 0 16px}
.g-faq__item{background:#0f172a;border:1px solid #1e293b;border-radius:12px;margin-bottom:8px;overflow:hidden}
.g-faq__q{padding:14px 18px;cursor:pointer;color:#e2e8f0;font-size:0.9rem;font-weight:600;list-style:none;display:flex;justify-content:space-between;align-items:center}
.g-faq__q::after{content:'+';font-size:1.2rem;color:#6366f1;font-weight:300}
details[open] .g-faq__q::after{content:'-'}
.g-faq__q::-webkit-details-marker{display:none}
.g-faq__a{padding:0 18px 14px;color:#94a3b8;font-size:0.875rem;line-height:1.6}
.g-footer-links{max-width:720px;margin:24px auto;padding:0 24px}
.g-footer-links h3{font-size:0.9rem;font-weight:700;color:#e2e8f0;margin:0 0 10px}
.g-footer-links ul{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:8px}
.g-footer-links a{display:inline-block;background:#1e1b4b;color:#a5b4fc;font-size:0.8rem;padding:6px 14px;border-radius:999px;text-decoration:none;border:1px solid #312e81}
.g-footer-links a:hover{background:#312e81;color:#c7d2fe}
@media(max-width:640px){.g-hero{padding:32px 16px 28px}.g-stats{grid-template-columns:repeat(2,1fr);padding:0 16px}.g-toc,.g-products,.g-faq,.g-footer-links{padding:0 16px}.g-section--light .g-section__inner,.g-section--dark .g-section__inner{padding:0 16px}.g-products__grid{grid-template-columns:1fr}}
</style>`;

        const otherGuides = Object.entries(GUIDE_PAGES)
          .filter(([slug]) => slug !== guideSlug)
          .map(([slug, g]) => `<a href="${SITE_URL}/guide/${escapeHtml(slug)}">${escapeHtml(g.h1.replace(/2027.*/, '').trim())}</a>`)
          .join('');

        const guideShell = `<div id="root">
${guideCss}
<article id="ssr-store-content">
  <header class="g-hero">
    <p class="g-hero__crumb"><a href="${SITE_URL}/">Store</a> / <a href="${SITE_URL}/guide">Guides</a></p>
    <h1>${escapeHtml(guide.h1)}</h1>
    <p class="g-hero__sub">${escapeHtml(guide.description)}</p>
    <div class="g-hero__meta"><span>Updated December 2026</span><span>${guide.sections.length} chapters</span><span>${guide.readTime || '15'} min read</span></div>
  </header>
  ${statsHtml}
  ${tocHtml}
  <div class="g-intro g-wrap"><div class="g-section__body">${guide.intro}</div></div>
  ${sectionsHtml}
  ${productLinksHtml}
  ${faqsHtml}
  <div class="g-footer-links"><h3>More Guides</h3><ul>${otherGuides}</ul></div>
  ${renderStoreSsrFooter()}
</article>
</div>`;

        let html = injectHeadTags(template, {
          title: guide.title,
          description: guide.description,
          canonical,
          ogType: 'article',
          jsonLdList,
        });
        html = html.replace('<div id="root"></div>', guideShell);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800');
        return res.status(200).send(html);
      }
    }

    // 1. Store Homepage (/) or All Products (/products)
    if (effectiveSegments.length === 0 || effectiveSegments[0] === 'products') {
      const isCatalogue = effectiveSegments[0] === 'products';
      const [products, categories] = await Promise.all([
        fetchSupabase('store_products?is_active=eq.true&select=id,title,slug,description,price,discount_price,type,images,category_id,stock_quantity&order=created_at.desc&limit=50'),
        fetchSupabase('store_categories?select=id,name,slug&order=name.asc'),
      ]);
      const productList = Array.isArray(products) ? products : [];
      const catList = Array.isArray(categories) ? categories : [];

      const canonical = isCatalogue ? `${SITE_URL}/products` : `${SITE_URL}/`;
      const title = isCatalogue
        ? 'All CEnT-S & IMAT 2027 Books, PDFs & Mock Test Bundles | ItaloStudy Store'
        : 'ItaloStudy Store | Official CEnT-S & IMAT 2027 Books, PDFs & Mock Tests';
      const description = isCatalogue
        ? 'Browse the complete ItaloStudy Store catalog of CEnT-S 2027 Theory Textbooks, Pulse & International mock test bundles, and IMAT preparation guides.'
        : 'Official ItaloStudy Store for CEnT-S 2027 Theory Textbooks (6 subjects, 707 pages), 20-mock Pulse & International test bundles, and IMAT study kits with instant digital access.';

      const itemListSchema = {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: isCatalogue ? 'ItaloStudy Store Full Catalog' : 'ItaloStudy Store Featured Study Resources',
        numberOfItems: productList.length,
        itemListElement: productList.slice(0, 30).map((p, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: `${SITE_URL}/${String(p.slug || '').trim()}`,
          name: p.title,
        })),
      };

      const breadcrumbSchema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'ItaloStudy', item: `${MAIN_SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'ItaloStudy Store', item: `${SITE_URL}/` },
          ...(isCatalogue ? [{ '@type': 'ListItem', position: 3, name: 'All Products', item: `${SITE_URL}/products` }] : []),
        ],
      };

      const faqSchema = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: STORE_HOME_FAQS.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: { '@type': 'Answer', text: f.answer },
        })),
      };

      const cardsHtml = productList
        .slice(0, 24)
        .map((p) => {
          const sell = Number(p.price || 0).toFixed(2);
          const mrp = p.discount_price && Number(p.discount_price) > Number(p.price)
            ? ` <span style="text-decoration:line-through;color:#94a3b8;">€${Number(p.discount_price).toFixed(2)}</span>`
            : '';
          const desc = escapeHtml(stripHtml(p.description).slice(0, 140));
          return `<li><a href="${SITE_URL}/${escapeHtml(String(p.slug || '').trim())}"><strong>${escapeHtml(p.title)}</strong> — €${sell}${mrp}</a>${desc ? `<p>${desc}</p>` : ''}</li>`;
        })
        .join('\n        ');

      const catsHtml = catList.length > 0
        ? `<section class="ssr-section"><h2>Categories</h2><ul class="ssr-inline-links">${catList
            .map((c) => `<li><a href="${SITE_URL}/products?cat=${escapeHtml(c.id)}">${escapeHtml(c.name)}</a></li>`)
            .join('')}</ul></section>`
        : '';

      const faqsHtml = `<section class="ssr-faq-list"><h2>Frequently Asked Questions</h2><dl>${STORE_HOME_FAQS.map(
        (f) => `<dt>${escapeHtml(f.question)}</dt><dd>${escapeHtml(f.answer)}</dd>`
      ).join('')}</dl></section>`;

      const ssrShell = `<div id="root">
  <main id="ssr-store-content" class="ssr-page-shell">
    <h1>${escapeHtml(isCatalogue ? 'All CEnT-S & IMAT 2027 Preparation Books & Mock Packs' : 'ItaloStudy Store — Official CEnT-S & IMAT 2027 Study Materials')}</h1>
    <p>${escapeHtml(description)}</p>
    ${catsHtml}
    <section class="ssr-related-pages">
      <h2>Available Books & Mock Test Bundles (${productList.length})</h2>
      <ul>
        ${cardsHtml}
      </ul>
    </section>
    ${faqsHtml}
    <nav class="ssr-related-pages" aria-label="Study Guides">
      <h2>Free Study Guides</h2>
      <ul>
        <li><a href="${SITE_URL}/guide/cent-s-preparation-guide-2027">CEnT-S 2027 Complete Preparation Guide</a></li>
        <li><a href="${SITE_URL}/guide/imat-preparation-guide-2027">IMAT 2027 Preparation Guide</a></li>
        <li><a href="${SITE_URL}/guide/bocconi-entrance-exam-guide-2027">Bocconi Entrance Exam Guide 2027</a></li>
        <li><a href="${SITE_URL}/guide/til-i-exam-preparation-guide-2027">TIL-I Exam Preparation Guide 2027</a></li>
        <li><a href="${SITE_URL}/guide/cent-s-vs-imat-comparison-2027">CEnT-S vs IMAT: What Changed in 2027</a></li>
      </ul>
    </nav>
    <nav class="ssr-related-pages" aria-label="ItaloStudy Ecosystem">
      <h2>Official ItaloStudy Platform</h2>
      <ul>
        <li><a href="${MAIN_SITE_URL}/">ItaloStudy Free Mock Simulator</a></li>
        <li><a href="${MAIN_SITE_URL}/best-books-for-cent-s-2027">Best Books for CEnT-S 2027 Guide</a></li>
        <li><a href="${SITE_URL}/blog">ItaloStudy Store Blog</a></li>
      </ul>
    </nav>
    ${renderStoreSsrFooter()}
  </main>
</div>`;

      let html = injectHeadTags(template, {
        title,
        description,
        canonical,
        ogType: 'website',
        image: `${SITE_URL}/square.png`,
        jsonLdList: [
          { key: 'breadcrumb', data: breadcrumbSchema },
          { key: 'itemlist', data: itemListSchema },
          { key: 'faq', data: faqSchema },
        ],
      });
      html = html.replace('<div id="root"></div>', ssrShell);

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=1800, stale-while-revalidate=86400');
      return res.status(200).send(html);
    }

    // 2. Store Blog (/blog and /blog/:slug)
    if (effectiveSegments[0] === 'blog') {
      const blogSlug = effectiveSegments[1];
      if (!blogSlug) {
        const posts = await fetchSupabase('store_blog_posts?status=eq.published&select=title,slug,excerpt,published_at&order=published_at.desc&limit=30');
        const list = Array.isArray(posts) ? posts : [];
        const title = 'ItaloStudy Store Blog | CEnT-S & IMAT Book Guides 2027';
        const description = 'Guides, syllabus breakdowns, and book preparation strategies from the ItaloStudy Store editorial team.';
        const listHtml = list
          .map((p) => `<li><a href="${SITE_URL}/blog/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a></li>`)
          .join('');
        let html = injectHeadTags(template, {
          title,
          description,
          canonical: `${SITE_URL}/blog`,
          ogType: 'website',
          jsonLdList: [
            {
              key: 'breadcrumb',
              data: {
                '@context': 'https://schema.org',
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'ItaloStudy Store', item: `${SITE_URL}/` },
                  { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_URL}/blog` },
                ],
              },
            },
          ],
        });
        html = html.replace(
          '<div id="root"></div>',
          `<div id="root"><main id="ssr-store-content" class="ssr-page-shell"><h1>ItaloStudy Store Journal</h1><p>${escapeHtml(description)}</p><ul class="ssr-related-pages">${listHtml}</ul>${renderStoreSsrFooter()}</main></div>`
        );
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=1800, stale-while-revalidate=86400');
        return res.status(200).send(html);
      }

      const posts = await fetchSupabase(
        `store_blog_posts?slug=eq.${encodeURIComponent(blogSlug)}&status=eq.published&select=*&limit=1`
      );
      const post = Array.isArray(posts) ? posts[0] : null;
      if (!post) {
        let html404 = injectHeadTags(template, {
          title: 'Article Not Found | ItaloStudy Store',
          description: 'The requested article was not found.',
          canonical: `${SITE_URL}/blog/${blogSlug}`,
          robots: 'noindex, nofollow',
        });
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.status(404).send(html404);
      }

      const canonical = post.canonical_url || `${SITE_URL}/blog/${post.slug}`;
      const title = post.seo_title || `${post.title} | ItaloStudy Store`;
      const description = stripHtml(post.meta_description || post.excerpt || post.title).slice(0, 160);
      const image = post.featured_image || `${SITE_URL}/square.png`;
      const jsonLdList = [
        {
          key: 'article',
          data: {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: post.title,
            description,
            image: [image],
            datePublished: post.published_at || post.created_at,
            dateModified: post.last_updated_at || post.updated_at || post.published_at,
            author: {
              '@type': 'Person',
              name: post.author_name || 'ItaloStudy Editorial Team',
              url: `${MAIN_SITE_URL}/about`,
              jobTitle: 'Medical Entrance Exam Preparation Specialist',
              worksFor: { '@type': 'Organization', name: 'ItaloStudy', url: MAIN_SITE_URL },
            },
            publisher: { '@type': 'Organization', name: 'ItaloStudy', url: MAIN_SITE_URL },
            mainEntityOfPage: canonical,
          },
        },
        {
          key: 'breadcrumb',
          data: {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'ItaloStudy Store', item: `${SITE_URL}/` },
              { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_URL}/blog` },
              { '@type': 'ListItem', position: 3, name: post.title, item: canonical },
            ],
          },
        },
      ];
      if (Array.isArray(post.faq_schema) && post.faq_schema.length > 0) {
        jsonLdList.push({
          key: 'faq',
          data: {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: post.faq_schema.map((f) => ({
              '@type': 'Question',
              name: f.question,
              acceptedAnswer: { '@type': 'Answer', text: f.answer },
            })),
          },
        });
      }

      let html = injectHeadTags(template, {
        title,
        description,
        canonical,
        ogType: 'article',
        image,
        jsonLdList,
      });
      html = html.replace(
        '<div id="root"></div>',
        `<div id="root"><article id="ssr-store-content" class="ssr-page-shell"><h1>${escapeHtml(post.title)}</h1><p style="font-size:0.875rem;color:#64748b;">By ${escapeHtml(post.author_name || 'ItaloStudy Editorial Team')} · ${post.published_at ? new Date(post.published_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : ''}</p><p>${escapeHtml(description)}</p><div>${typeof post.content === 'object' ? (post.content?.body || post.content?.html || '') : (post.content || '')}</div>${renderStoreSsrFooter()}</article></div>`
      );
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
      return res.status(200).send(html);
    }

    // 3. Product Detail Page (/:slug)
    const rawSlug = decodeURIComponent(effectiveSegments[0] || '');
    const slug = rawSlug.trim();
    if (!slug) {
      return res.redirect(301, `${SITE_URL}/`);
    }
    if (rawSlug !== slug) {
      return res.redirect(301, `${SITE_URL}/${encodeURIComponent(slug)}`);
    }
    const products = await fetchSupabase(
      `store_products?or=(slug.eq.${encodeURIComponent(slug)},slug.eq.${encodeURIComponent(' ' + slug)})&select=*,store_categories(name)&limit=1`
    );
    const product = Array.isArray(products) ? products[0] : null;

    if (!product) {
      const html404 = injectHeadTags(template, {
        title: 'Product Not Found | ItaloStudy Store',
        description: 'The requested study material could not be found.',
        canonical: `${SITE_URL}/${slug}`,
        robots: 'noindex, nofollow',
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(404).send(html404);
    }

    const [reviewsRaw, relatedRaw] = await Promise.all([
      fetchSupabase(
        `store_reviews?product_id=eq.${encodeURIComponent(product.id)}&is_approved=eq.true&select=rating,user_name,body,created_at&order=created_at.desc&limit=10`
      ),
      fetchSupabase(
        `store_products?is_active=eq.true&id=neq.${encodeURIComponent(product.id)}&select=title,slug,price,type&order=created_at.desc&limit=4`
      ),
    ]);
    const reviews = Array.isArray(reviewsRaw) ? reviewsRaw : [];
    const relatedProducts = Array.isArray(relatedRaw) ? relatedRaw : [];
    const avgRating =
      reviews.length > 0
        ? (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length).toFixed(1)
        : null;

    const cleanProductSlug = String(product.slug || slug).trim();
    const canonical = product.canonical_url || `${SITE_URL}/${cleanProductSlug}`;
    const images = Array.isArray(product.images) && product.images.length > 0 ? product.images : [`${SITE_URL}/square.png`];
    const cleanDesc = stripHtml(product.description);
    const seoTitle = product.seo_title || `${product.title} | ItaloStudy Store`;
    const seoDesc = (product.seo_description || cleanDesc || `Buy ${product.title} on ItaloStudy Store.`).slice(0, 160);
    const categoryName = product.store_categories?.name || 'Exam Preparation Books';

    const productSchema = {
      '@context': 'https://schema.org/',
      '@type': 'Product',
      name: product.title,
      image: images,
      description: seoDesc,
      sku: product.id,
      mpn: cleanProductSlug,
      category: categoryName,
      brand: {
        '@type': 'Brand',
        name: 'ItaloStudy',
      },
      offers: buildProductOffer(product, canonical),
    };

    if (avgRating && reviews.length > 0) {
      productSchema.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: avgRating,
        bestRating: '5',
        worstRating: '1',
        ratingCount: reviews.length,
        reviewCount: reviews.length,
      };
      productSchema.review = reviews.map((r) => ({
        '@type': 'Review',
        reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: '5' },
        author: { '@type': 'Person', name: r.user_name || 'Verified Student' },
        reviewBody: r.body,
        datePublished: r.created_at,
      }));
    }

    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'ItaloStudy Store', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'All Products', item: `${SITE_URL}/products` },
        { '@type': 'ListItem', position: 3, name: product.title, item: canonical },
      ],
    };

    const productFaqs =
      Array.isArray(product.faqs) && product.faqs.length > 0
        ? product.faqs
        : [
            {
              question: `Is ${product.title} updated for the 2027 exam cycle?`,
              answer:
                'Yes. All ItaloStudy books and practice materials are aligned with the latest official CISIA and MUR exam syllabi.',
            },
            {
              question: 'How do I access my digital book or mock pack after purchase?',
              answer:
                'Digital editions unlock immediately inside My Orders on store.italostudy.com with online viewing and personally licensed PDF download.',
            },
          ];

    const faqSchema = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: productFaqs.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer },
      })),
    };

    const selling = Number(product.price || 0).toFixed(2);
    const listPriceHtml =
      product.discount_price && Number(product.discount_price) > Number(product.price)
        ? ` <span style="text-decoration:line-through;color:#94a3b8;">€${Number(product.discount_price).toFixed(2)}</span>`
        : '';
    const includedHtml =
      Array.isArray(product.whats_included) && product.whats_included.length > 0
        ? `<section class="ssr-keypoints"><h2>What's Included</h2><ul>${product.whats_included
            .map((item) => `<li>${escapeHtml(item)}</li>`)
            .join('')}</ul></section>`
        : '';
    const faqsHtml = `<section class="ssr-faq-list"><h2>Frequently Asked Questions</h2><dl>${productFaqs
      .map((f) => `<dt>${escapeHtml(f.question)}</dt><dd>${escapeHtml(f.answer)}</dd>`)
      .join('')}</dl></section>`;

    const relatedHtml = relatedProducts.length > 0
      ? `<section class="ssr-related-pages"><h2>Related Study Materials</h2><ul>${relatedProducts
          .map((rp) => `<li><a href="${SITE_URL}/${escapeHtml(String(rp.slug || '').trim())}"><strong>${escapeHtml(rp.title)}</strong> — €${Number(rp.price || 0).toFixed(2)}</a></li>`)
          .join('')}</ul></section>`
      : '';

    const ssrProductShell = `<div id="root">
  <article id="ssr-store-content" class="ssr-page-shell">
    <p><a href="${SITE_URL}/">ItaloStudy Store</a> / <a href="${SITE_URL}/products">${escapeHtml(categoryName)}</a></p>
    <h1>${escapeHtml(product.title)}</h1>
    <p><strong>€${selling}</strong>${listPriceHtml} · ${product.stock_quantity === 0 ? 'Out of Stock' : 'In Stock'} · ${product.type === 'physical' ? 'Printed Edition' : 'Instant Digital Edition'}</p>
    <p><a href="${SITE_URL}/${escapeHtml(cleanProductSlug)}" style="display:inline-block;padding:12px 28px;background:#6D28D9;color:#fff;border-radius:12px;font-weight:700;text-decoration:none;margin:8px 0;">${product.stock_quantity === 0 ? 'Notify Me When Available' : 'Buy Now'}</a></p>
    <img src="${escapeHtml(images[0])}" alt="${escapeHtml(product.title)}" style="max-width:420px;border-radius:12px;margin:12px 0;" />
    <p>${escapeHtml(cleanDesc)}</p>
    ${includedHtml}
    ${faqsHtml}
    ${relatedHtml}
    ${renderStoreSsrFooter()}
  </article>
</div>`;

    let html = injectHeadTags(template, {
      title: seoTitle,
      description: seoDesc,
      canonical,
      ogType: 'product',
      image: images[0],
      jsonLdList: [
        { key: 'product', data: productSchema },
        { key: 'breadcrumb', data: breadcrumbSchema },
        { key: 'faq', data: faqSchema },
      ],
    });
    html = html.replace('<div id="root"></div>', ssrProductShell);

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).send(html);
  } catch (err) {
    console.error('Store SSR error:', err);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(getTemplateHtml());
  }
}
