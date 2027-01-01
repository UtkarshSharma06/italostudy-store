import fs from 'fs';
import path from 'path';
import GUIDE_PAGES from './guide-pages.js';
import { GUIDE_HEAD, renderGuide, renderGuideIndex } from './_guide-ui.js';
import { blogHtml, catalogueHtml, homeHtml, page, productHtml } from './_store-html.js';
import { productFaqs as faqsFor } from '../src/lib/store-books.js';
import {
  PAGE_META,
  SITE_URL,
  STORE_FAQS,
  articleHtml,
  canonicalUrl,
  metaDescription,
  pageTitle,
  relatedProducts as sameExamProducts,
} from '../src/lib/store-seo.js';

const MAIN_SITE_URL = 'https://italostudy.com';
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://jyjhpqtqbwtxxgijxetq.supabase.co';
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp5amhwcXRxYnd0eHhnaWp4ZXRxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MTgyNjUsImV4cCI6MjA4MzE5NDI2NX0.5HaHhfgPQbIRKmHZE61ggrtj-lKi5JlBU9tsOfQ_d3c';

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

async function fetchSupabase(endpoint, timeoutMs = 5000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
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

// Current price and cover per product slug, or null when the store data can't be reached.
async function fetchLiveProducts() {
  const products = await fetchSupabase('store_products?is_active=eq.true&select=slug,price,images', 2000);
  if (!Array.isArray(products) || products.length === 0) return null;
  return new Map(
    products.map((p) => {
      const cover = Array.isArray(p.images) ? String(p.images[0] || '').trim() : '';
      return [String(p.slug || '').trim(), { price: Number(p.price), image: cover.startsWith('https://') ? cover : '' }];
    })
  );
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

function buildProductOffer(product, canonicalUrl) {
  const sellingPrice = Number(product.price || 0);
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

  return offer;
}

function injectHeadTags(html, { title, description, canonical, ogType = 'website', image, robots, jsonLdList = [] }) {
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeCanonical = escapeHtml(canonical);
  const safeImage = escapeHtml(image || `${SITE_URL}/square.png`);
  const safeRobots = robots || 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

  // data-rh hands these tags to react-helmet, which then updates them instead of adding a second set.
  const metaTags = [
    ['name', 'description', safeDesc],
    ['name', 'robots', safeRobots],
    ['property', 'og:type', escapeHtml(ogType)],
    ['property', 'og:url', safeCanonical],
    ['property', 'og:title', safeTitle],
    ['property', 'og:description', safeDesc],
    ['property', 'og:image', safeImage],
    ['name', 'twitter:title', safeTitle],
    ['name', 'twitter:description', safeDesc],
    ['name', 'twitter:image', safeImage],
  ];
  let out = html
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${safeTitle}</title>`)
    .replace(/<link rel="canonical"[^>]*>/, () => `<link rel="canonical" href="${safeCanonical}" data-rh="true" />`);
  for (const [attr, name, content] of metaTags) {
    out = out.replace(
      new RegExp(`<meta ${attr}="${name}"[^>]*>`),
      () => `<meta ${attr}="${name}" content="${content}" data-rh="true" />`
    );
  }

  if (jsonLdList.length > 0) {
    const scripts = jsonLdList
      .map(({ key, data }) => `  <script data-ssr-schema="${escapeHtml(key)}" type="application/ld+json">${safeJsonLd(data)}</script>`)
      .join('\n');
    out = out.replace('</head>', () => `${scripts}\n</head>`);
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
      let html = injectHeadTags(template, {
        title: 'Study Guides for Italian University Entrance Exams | ItaloStudy Store',
        description: 'Comprehensive preparation guides for CEnT-S, IMAT, Bocconi entrance exam, and TIL-I. Expert study strategies, subject breakdowns, and recommended books.',
        canonical: `${SITE_URL}/guide`,
      });
      html = html
        .replace('</head>', () => `${GUIDE_HEAD}\n</head>`)
        .replace('<div id="root"></div>', () => renderGuideIndex(GUIDE_PAGES, SITE_URL));
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800');
      return res.status(200).send(html);
    }

    if (effectiveSegments[0] === 'guide' && effectiveSegments[1]) {
      const guideSlug = effectiveSegments[1];
      const guide = GUIDE_PAGES[guideSlug];
      if (guide) {
        const liveProducts = await fetchLiveProducts();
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

        let html = injectHeadTags(template, {
          title: guide.title,
          description: guide.description,
          canonical,
          ogType: 'article',
          jsonLdList,
        });
        html = html
          .replace('</head>', () => `${GUIDE_HEAD}\n</head>`)
          .replace('<div id="root"></div>', () => renderGuide(guideSlug, GUIDE_PAGES, SITE_URL, liveProducts));
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        // Hourly like the product pages, so price changes show up; retry sooner if the lookup failed.
        res.setHeader(
          'Cache-Control',
          `public, max-age=0, s-maxage=${liveProducts ? 3600 : 300}, stale-while-revalidate=86400`
        );
        return res.status(200).send(html);
      }
    }

    // 1. Store Homepage (/) or All Products (/products)
    if (effectiveSegments.length === 0 || effectiveSegments[0] === 'products') {
      const isCatalogue = effectiveSegments[0] === 'products';
      const products = await fetchSupabase('store_products?is_active=eq.true&select=id,title,slug,price,type,images,category_id,stock_quantity,is_bundle,bundle_items,sample_url&order=created_at.desc&limit=100');
      const productList = Array.isArray(products) ? products : [];

      const canonical = isCatalogue ? `${SITE_URL}/products` : `${SITE_URL}/`;
      const { title, description } = isCatalogue ? PAGE_META.catalogue : PAGE_META.home;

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
        mainEntity: STORE_FAQS.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: { '@type': 'Answer', text: f.answer },
        })),
      };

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
      html = html.replace('<div id="root"></div>', () => (isCatalogue ? catalogueHtml(productList) : homeHtml(productList)));

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=1800, stale-while-revalidate=86400');
      return res.status(200).send(html);
    }

    // 2. Store Blog (/blog and /blog/:slug)
    if (effectiveSegments[0] === 'blog') {
      const blogSlug = effectiveSegments[1];
      if (!blogSlug) {
        const posts = await fetchSupabase('store_blog_posts?status=eq.published&select=title,slug,excerpt,featured_image,published_at&order=published_at.desc&limit=30');
        const list = Array.isArray(posts) ? posts : [];
        const { title, description } = PAGE_META.blog;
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
          () => blogHtml(list)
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

      const canonical = canonicalUrl(post.canonical_url, `/blog/${post.slug}`);
      const title = pageTitle(post.seo_title || post.title);
      const description = metaDescription(post.meta_description || post.excerpt || post.title);
      const body = articleHtml(typeof post.content === 'object' ? post.content?.body || post.content?.html : post.content);
      const isWholePage = Boolean(post.content?.is_custom_html);
      const heading = /<h1\b/i.test(body) ? '' : `<h1>${escapeHtml(post.title)}</h1>`;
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
        () => page(`<article class="s-w" style="padding:32px 0 72px">${heading}<p class="s-sm s-m">By ${escapeHtml(post.author_name || 'ItaloStudy')}${post.published_at ? `, ${new Date(post.published_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}</p><div${isWholePage ? '' : ' class="s-txt"'}>${body}</div></article>`)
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
        'store_products?is_active=eq.true&select=id,title,slug,price,type,images,category_id,stock_quantity,is_bundle,bundle_items,sample_url&order=created_at.desc&limit=100'
      ),
    ]);
    const reviews = Array.isArray(reviewsRaw) ? reviewsRaw : [];
    const relatedProducts = sameExamProducts(product, relatedRaw);
    const avgRating =
      reviews.length > 0
        ? (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length).toFixed(1)
        : null;

    const cleanProductSlug = String(product.slug || slug).trim();
    const canonical = canonicalUrl(product.canonical_url, `/${cleanProductSlug}`);
    const images = Array.isArray(product.images) && product.images.length > 0 ? product.images : [`${SITE_URL}/square.png`];
    const cleanDesc = stripHtml(product.description);
    const seoTitle = pageTitle(product.seo_title || product.title);
    const seoDesc = metaDescription(product.seo_description || cleanDesc || `Buy ${product.title} on ItaloStudy Store.`);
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
        author: { '@type': 'Person', name: r.user_name || 'Student' },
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

    const faqSchema = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqsFor(product).map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer },
      })),
    };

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
    html = html.replace('<div id="root"></div>', () => productHtml(product, Array.isArray(relatedRaw) ? relatedRaw : [product], relatedProducts, reviews));

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).send(html);
  } catch (err) {
    console.error('Store SSR error:', err);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(getTemplateHtml());
  }
}
