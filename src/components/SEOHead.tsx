import { useEffect } from 'react';
import { Helmet } from 'react-helmet-async';

interface ProductReviewData {
  rating: number;
  user_name?: string;
  body?: string;
  created_at?: string;
}

interface BreadcrumbItem {
  name: string;
  item: string;
}

interface SEOProps {
  title?: string;
  description?: string;
  keywords?: string[];
  image?: string;
  url?: string;
  canonicalUrl?: string;
  type?: 'website' | 'product' | 'article';
  publishedTime?: string;
  modifiedTime?: string;
  noIndex?: boolean;
  schemas?: any[];
  breadcrumbs?: BreadcrumbItem[];
  productData?: {
    name: string;
    description: string;
    image: string | string[];
    price: number;
    discountPrice?: number | null;
    currency: string;
    availability: string;
    sku?: string;
    mpn?: string;
    category?: string;
    productType?: 'digital' | 'physical';
    saleEndsAt?: string | null;
    avgRating?: string | null;
    reviews?: ProductReviewData[];
  };
  faqs?: { question: string; answer: string }[];
}

const SEOHead = ({
  title,
  description,
  keywords = [],
  image = 'https://store.italostudy.com/square.png',
  url = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : 'https://store.italostudy.com/',
  canonicalUrl,
  type = 'website',
  publishedTime,
  modifiedTime,
  noIndex = false,
  schemas = [],
  breadcrumbs,
  productData,
  faqs,
}: SEOProps) => {
  const siteName = 'ItaloStudy Store';
  const resolvedCanonical = canonicalUrl || url;
  const fullTitle = title
    ? title.includes(siteName) || title.includes('Italostudy')
      ? title
      : `${title} | ${siteName}`
    : 'ItaloStudy Store | Official CEnT-S & IMAT 2027 Books, PDFs & Mock Tests';
  const metaDescription =
    description ||
    'Official ItaloStudy Store for CEnT-S 2027 Theory Textbooks, Pulse & International mock test bundles, and IMAT preparation study kits.';

  const defaultKeywords = [
    'cent-s exam preparation book pdf',
    'cent-s 2027 theory books',
    'cent-s mock test book 2027',
    'imat preparation books 2027',
    'italostudy store',
    'cisia english test science books',
    'study in italy exam preparation',
  ];
  const combinedKeywords = [...new Set([...defaultKeywords, ...keywords.filter(Boolean)])].join(', ');

  const sellingPrice = productData ? Number(productData.price || 0) : 0;
  const listPrice =
    productData?.discountPrice && Number(productData.discountPrice) > sellingPrice
      ? Number(productData.discountPrice)
      : null;

  const validUntil = productData?.saleEndsAt
    ? new Date(productData.saleEndsAt).toISOString().split('T')[0]
    : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const productImages = productData
    ? Array.isArray(productData.image)
      ? productData.image
      : [productData.image]
    : [];

  const productSchema = productData
    ? {
        '@context': 'https://schema.org/',
        '@type': 'Product',
        name: productData.name,
        image: productImages,
        description: productData.description,
        sku: productData.sku || productData.name.toLowerCase().replace(/\s+/g, '-'),
        mpn: productData.mpn || productData.sku,
        category: productData.category || 'Exam Preparation Books',
        brand: {
          '@type': 'Brand',
          name: 'ItaloStudy',
        },
        ...(productData.avgRating && productData.reviews && productData.reviews.length > 0
          ? {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: productData.avgRating,
                bestRating: '5',
                worstRating: '1',
                ratingCount: productData.reviews.length,
                reviewCount: productData.reviews.length,
              },
              review: productData.reviews.slice(0, 10).map((r) => ({
                '@type': 'Review',
                reviewRating: {
                  '@type': 'Rating',
                  ratingValue: r.rating,
                  bestRating: '5',
                },
                author: {
                  '@type': 'Person',
                  name: r.user_name || 'Verified Student',
                },
                reviewBody: r.body,
                datePublished: r.created_at,
              })),
            }
          : {}),
        offers: {
          '@type': 'Offer',
          url: resolvedCanonical,
          priceCurrency: productData.currency || 'EUR',
          price: sellingPrice.toFixed(2),
          priceValidUntil: validUntil,
          availability:
            productData.availability === 'in_stock'
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
          itemCondition: 'https://schema.org/NewCondition',
          seller: {
            '@type': 'Organization',
            name: 'ItaloStudy Store',
            url: 'https://store.italostudy.com',
          },
          ...(listPrice
            ? {
                priceSpecification: [
                  {
                    '@type': 'UnitPriceSpecification',
                    priceType: 'https://schema.org/SalePrice',
                    price: sellingPrice.toFixed(2),
                    priceCurrency: productData.currency || 'EUR',
                  },
                  {
                    '@type': 'UnitPriceSpecification',
                    priceType: 'https://schema.org/ListPrice',
                    price: listPrice.toFixed(2),
                    priceCurrency: productData.currency || 'EUR',
                  },
                ],
              }
            : {}),
          shippingDetails: {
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
                maxValue: productData.productType === 'physical' ? 2 : 0,
                unitCode: 'DAY',
              },
              transitTime: {
                '@type': 'QuantitativeValue',
                minValue: 0,
                maxValue: productData.productType === 'physical' ? 7 : 0,
                unitCode: 'DAY',
              },
            },
          },
          hasMerchantReturnPolicy: productData.productType === 'physical'
            ? {
                '@type': 'MerchantReturnPolicy',
                applicableCountry: ['IT', 'IN', 'DE', 'FR', 'ES', 'GB', 'US'],
                returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
                merchantReturnDays: 14,
                returnMethod: 'https://schema.org/ReturnByMail',
                returnFees: 'https://schema.org/FreeReturn',
                url: 'https://italostudy.com/refund',
              }
            : {
                '@type': 'MerchantReturnPolicy',
                applicableCountry: ['IT', 'IN', 'DE', 'FR', 'ES', 'GB', 'US'],
                returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
                url: 'https://italostudy.com/refund',
              },
        },
      }
    : null;

  const faqSchema =
    faqs && faqs.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faqs.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: faq.answer,
            },
          })),
        }
      : null;

  const breadcrumbSchema =
    breadcrumbs && breadcrumbs.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: breadcrumbs.map((b, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: b.name,
            item: b.item.startsWith('http') ? b.item : `https://store.italostudy.com${b.item}`,
          })),
        }
      : null;

  useEffect(() => {
    if (productSchema) {
      document.querySelectorAll('script[data-ssr-schema="product"]').forEach((el) => el.remove());
    }
    if (faqSchema || schemas.some((s) => s?.['@type'] === 'FAQPage')) {
      document.querySelectorAll('script[data-ssr-schema="faq"]').forEach((el) => el.remove());
    }
    if (breadcrumbSchema || schemas.some((s) => s?.['@type'] === 'BreadcrumbList')) {
      document.querySelectorAll('script[data-ssr-schema="breadcrumb"]').forEach((el) => el.remove());
    }
    if (schemas.some((s) => s?.['@type'] === 'ItemList')) {
      document.querySelectorAll('script[data-ssr-schema="itemlist"]').forEach((el) => el.remove());
    }
    if (schemas.some((s) => s?.['@type'] === 'Article' || s?.['@type'] === 'BlogPosting')) {
      document.querySelectorAll('script[data-ssr-schema="article"]').forEach((el) => el.remove());
    }
  }, [Boolean(productSchema), Boolean(faqSchema), Boolean(breadcrumbSchema), schemas.length]);

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={metaDescription} />
      <meta name="keywords" content={combinedKeywords} />
      <meta
        name="robots"
        content={noIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'}
      />
      <link rel="canonical" href={resolvedCanonical} />

      <meta property="og:site_name" content={siteName} />
      <meta property="og:type" content={type} />
      <meta property="og:url" content={resolvedCanonical} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={metaDescription} />
      <meta property="og:image" content={image} />
      {publishedTime && <meta property="article:published_time" content={publishedTime} />}
      {modifiedTime && <meta property="article:modified_time" content={modifiedTime} />}

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:site" content="@italostudy" />
      <meta name="twitter:url" content={resolvedCanonical} />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={metaDescription} />
      <meta name="twitter:image" content={image} />

      {productSchema && <script type="application/ld+json">{JSON.stringify(productSchema)}</script>}
      {breadcrumbSchema && <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>}
      {faqSchema && <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>}
      {schemas.map((schema, idx) => (
        <script key={idx} type="application/ld+json">
          {JSON.stringify(schema)}
        </script>
      ))}
    </Helmet>
  );
};

export default SEOHead;
