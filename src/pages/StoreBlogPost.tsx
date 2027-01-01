import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import StoreHeader from '@/components/store/StoreHeader';
import StoreFooter from '@/components/store/StoreFooter';
import Cover from '@/components/store/Cover';
import Faq from '@/components/store/Faq';
import SEOHead from '@/components/SEOHead';
import { articleHtml, canonicalUrl } from '@/lib/store-seo';
import { StoreBlogCTA, type StoreCTAConfig } from '@/components/store/StoreBlogCTA';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { optimizeStoreImage } from '@/lib/imageOptimizer';
import { format } from 'date-fns';
import { useCart, type StoreProduct } from '@/lib/cart';
import { slugOf } from '@/lib/store-books';

interface StoreBlogPost {
  id: string;
  slug: string;
  title: string;
  content: any;
  excerpt: string | null;
  featured_image: string | null;
  alt_text?: string | null;
  image_title?: string | null;
  author_name?: string | null;
  author_role?: string | null;
  published_at: string | null;
  created_at: string;
  updated_at?: string | null;
  last_updated_at?: string | null;
  views?: number;
  seo_title?: string | null;
  meta_description?: string | null;
  canonical_url?: string | null;
  focus_keyword?: string | null;
  faq_schema?: Array<{ id?: string; question: string; answer: string }>;
  cta_config?: StoreCTAConfig | StoreCTAConfig[] | null;
  cta_data?: { ad_product_ids?: string[]; ad_course_ids?: string[] } | null;
  store_blog_categories?: { id: string; name: string; slug: string } | null;
}

interface TocItem {
  id: string;
  text: string;
  level: 'h2' | 'h3';
}

function sanitizeHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

function unwrapBody(content: any): string {
  if (!content) return '';
  if (typeof content === 'object') {
    return content.body ? unwrapBody(content.body) : JSON.stringify(content);
  }
  if (typeof content === 'string') {
    try {
      const trimmed = content.trim();
      if (trimmed.startsWith('{') && trimmed.includes('"body"')) {
        return unwrapBody(JSON.parse(content));
      }
    } catch {}
    return content;
  }
  return String(content);
}

function detectCustomHtml(content: any): boolean {
  if (!content) return false;
  if (typeof content === 'object' && content.is_custom_html) return true;
  if (typeof content === 'string') {
    try {
      const parsed = JSON.parse(content);
      return !!parsed.is_custom_html;
    } catch {}
  }
  return false;
}

function getReadTime(html: string): number {
  if (!html) return 1;
  const words = html.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 230));
}

function prepareContentWithIds(html: string): { processedHtml: string; toc: TocItem[] } {
  if (!html) return { processedHtml: '', toc: [] };
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const toc: TocItem[] = [];
  let idx = 0;

  doc.querySelectorAll('h2, h3').forEach((el) => {
    const text = (el.textContent || '').trim();
    if (!text) return;
    const baseId = text
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || `section-${idx}`;
    const id = el.id || `${baseId}-${idx}`;
    el.id = id;
    toc.push({ id, text, level: el.tagName.toLowerCase() as 'h2' | 'h3' });
    idx += 1;
  });

  return { processedHtml: doc.body.innerHTML, toc };
}

function splitContentAtMidpoint(html: string): [string, string] {
  if (!html) return ['', ''];
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const children = Array.from(doc.body.children);
  if (children.length < 3) return [html, ''];
  const mid = Math.floor(children.length / 2);
  return [
    children.slice(0, mid).map((c) => c.outerHTML).join(''),
    children.slice(mid).map((c) => c.outerHTML).join('')
  ];
}

function AutoInjectedCTAs({ ctas, rawContent }: { ctas: StoreCTAConfig[]; rawContent: string }) {
  const [targets, setTargets] = useState<{ top: HTMLElement | null; mid: HTMLElement | null; bottom: HTMLElement | null }>({
    top: null,
    mid: null,
    bottom: null
  });
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const wrapper = document.getElementById('store-custom-html-wrapper');
    if (!wrapper) return;

    let topTarget = document.getElementById('cta-top') || document.getElementById('auto-cta-top');
    let midTarget = document.getElementById('cta-mid') || document.getElementById('auto-cta-mid');
    let bottomTarget = document.getElementById('cta-bottom') || document.getElementById('auto-cta-bottom');

    const headings = Array.from(wrapper.querySelectorAll('h2'));
    if (!topTarget && headings.length > 0) {
      topTarget = document.createElement('div');
      topTarget.id = 'auto-cta-top';
      headings[0].parentNode?.insertBefore(topTarget, headings[0]);
    }
    if (!midTarget && headings.length >= 2) {
      midTarget = document.createElement('div');
      midTarget.id = 'auto-cta-mid';
      headings[Math.floor(headings.length / 2)].parentNode?.insertBefore(midTarget, headings[Math.floor(headings.length / 2)]);
    }
    if (!bottomTarget) {
      bottomTarget = document.createElement('div');
      bottomTarget.id = 'auto-cta-bottom';
      wrapper.appendChild(bottomTarget);
    }

    setTargets({ top: topTarget, mid: midTarget, bottom: bottomTarget });
    return () => {
      document.getElementById('auto-cta-top')?.remove();
      document.getElementById('auto-cta-mid')?.remove();
      document.getElementById('auto-cta-bottom')?.remove();
    };
  }, [rawContent, ctas]);

  if (!mounted) return null;

  const renderPosition = (pos: 'top' | 'mid' | 'bottom') =>
    ctas.filter((c) => c.position === pos && c.template !== 'side-widget').map((c, i) => <StoreBlogCTA key={c.id || i} config={c} />);

  return (
    <>
      {targets.top && createPortal(renderPosition('top'), targets.top)}
      {targets.mid && createPortal(renderPosition('mid'), targets.mid)}
      {targets.bottom && createPortal(renderPosition('bottom'), targets.bottom)}
    </>
  );
}

export default function StoreBlogPost() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { formatPrice } = useCurrency();

  const [post, setPost] = useState<StoreBlogPost | null>(null);
  const [adProducts, setAdProducts] = useState<any[]>([]);
  const [adCourses, setAdCourses] = useState<any[]>([]);
  const [relatedPosts, setRelatedPosts] = useState<StoreBlogPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeHeading, setActiveHeading] = useState<string>('');

  useEffect(() => {
    const fetchPost = async () => {
      if (!slug) {
        navigate('/blog');
        return;
      }
      setIsLoading(true);
      setAdProducts([]);
      setAdCourses([]);

      const { data, error } = await (supabase.from('store_blog_posts' as any) as any)
        .select('*, store_blog_categories ( id, name, slug )')
        .eq('slug', slug)
        .maybeSingle();

      if (error || !data) {
        navigate('/blog');
        return;
      }

      setPost(data);
      setIsLoading(false);

      // Load Store Ads & Course Ads (supports both new cta_data and legacy cta_config object)
      const legacyCfg = data.cta_config && !Array.isArray(data.cta_config) && typeof data.cta_config === 'object' ? data.cta_config : {};
      const productIds: string[] = data.cta_data?.ad_product_ids || legacyCfg.ad_product_ids || [];
      const courseIds: string[] = data.cta_data?.ad_course_ids || legacyCfg.ad_course_ids || [];

      if (productIds.length > 0) {
        const { data: prods } = await (supabase.from('store_products' as any) as any)
          .select('id, title, price, images, slug, type, stock_quantity, is_bundle, bundle_items, gst_percentage')
          .in('id', productIds);
        if (prods) setAdProducts(prods);
      }

      if (courseIds.length > 0) {
        const { data: courses } = await (supabase.from('courses' as any) as any)
          .select('id, title, price_eur, discount_price_eur, banner_url, slug')
          .in('id', courseIds);
        if (courses) setAdCourses(courses);
      }

      // Related Store Blog articles
      const { data: related } = await (supabase.from('store_blog_posts' as any) as any)
        .select('id, title, slug, excerpt, featured_image, published_at, created_at, content, store_blog_categories ( id, name, slug )')
        .eq('status', 'published')
        .neq('id', data.id)
        .order('published_at', { ascending: false, nullsFirst: false })
        .limit(3);
      if (related) setRelatedPosts(related);

      // Increment view counter safely
      try {
        await (supabase as any).rpc('increment_store_blog_view', { post_id: data.id });
      } catch {}
    };

    fetchPost();
    window.scrollTo(0, 0);
  }, [slug, navigate]);

  const rawBody = useMemo(() => {
    const body = articleHtml(unwrapBody(post?.content));
    return body.includes('<') ? body : body.replace(/\n/g, '<br />');
  }, [post?.content]);

  const isCustomHtml = useMemo(() => detectCustomHtml(post?.content), [post?.content]);

  const { processedHtml, toc } = useMemo(() => {
    if (isCustomHtml) return { processedHtml: rawBody, toc: [] };
    return prepareContentWithIds(sanitizeHtml(rawBody));
  }, [rawBody, isCustomHtml]);

  useEffect(() => {
    if (toc.length === 0) return;
    const onScroll = () => {
      const y = window.scrollY + 140;
      let current = toc[0].id;
      for (const item of toc) {
        const el = document.getElementById(item.id);
        if (el && el.offsetTop <= y) current = item.id;
      }
      setActiveHeading(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [toc]);

  if (isLoading) {
    return (
      <div className="s">
        <StoreHeader />
        <main><div className="s-w s-empty" aria-busy="true"><p className="s-m">Loading the article…</p></div></main>
        <StoreFooter />
      </div>
    );
  }

  if (!post) return null;

  const readTime = getReadTime(rawBody);
  const ctas: StoreCTAConfig[] = Array.isArray(post.cta_config)
    ? post.cta_config
    : (post.cta_config && typeof post.cta_config === 'object' && 'template' in post.cta_config ? [post.cta_config] : []);

  const hasMidCta = ctas.some((c) => c.position === 'mid' && c.template !== 'side-widget');
  const [contentFirst, contentSecond] = hasMidCta ? splitContentAtMidpoint(processedHtml) : [processedHtml, ''];

  const publishedDate = post.published_at || post.created_at;
  const postUrl = canonicalUrl(post.canonical_url, `/blog/${post.slug}`);

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.seo_title || post.title,
    description: post.meta_description || post.excerpt || '',
    image: post.featured_image || 'https://store.italostudy.com/square.png',
    author: {
      '@type': 'Organization',
      name: post.author_name || 'ItaloStudy Editorial',
      url: 'https://store.italostudy.com'
    },
    publisher: {
      '@type': 'Organization',
      name: 'ItaloStudy Store',
      logo: {
        '@type': 'ImageObject',
        url: 'https://store.italostudy.com/logo.webp'
      }
    },
    datePublished: publishedDate,
    dateModified: post.last_updated_at || post.updated_at || publishedDate,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': postUrl
    },
    wordCount: rawBody.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length,
    timeRequired: `PT${readTime}M`
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Book Store', item: 'https://store.italostudy.com/' },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: 'https://store.italostudy.com/blog' },
      { '@type': 'ListItem', position: 3, name: post.title, item: postUrl }
    ]
  };

  const productSchemas = adProducts.map((p) => ({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.title,
    image: p.images?.[0] || 'https://store.italostudy.com/square.png',
    offers: {
      '@type': 'Offer',
      url: `https://store.italostudy.com/${p.slug}`,
      priceCurrency: 'EUR',
      price: p.price,
      availability: 'https://schema.org/InStock'
    }
  }));

  const renderInlineCtas = (pos: 'top' | 'mid' | 'bottom') =>
    ctas.filter((c) => c.position === pos && c.template !== 'side-widget').map((c, i) => <StoreBlogCTA key={c.id || i} config={c} />);

  const overlayCtas = ctas.filter((c) => c.position === 'sticky' || c.template === 'side-widget');
  const hasSidebarAds = adProducts.length > 0 || adCourses.length > 0;

  return (
    <div className="s">
      <SEOHead
        title={post.seo_title || post.title}
        description={post.meta_description || post.excerpt || ''}
        keywords={post.focus_keyword ? [post.focus_keyword] : []}
        image={post.featured_image || undefined}
        url={postUrl}
        type="article"
        publishedTime={publishedDate}
        modifiedTime={post.last_updated_at || post.updated_at || publishedDate}
        faqs={post.faq_schema}
        schemas={[articleSchema, breadcrumbSchema, ...productSchemas]}
      />

      <StoreHeader />

      {overlayCtas.map((c, i) => <StoreBlogCTA key={c.id || i} config={c} />)}

      <main>
        {isCustomHtml ? (
          <div className="s-w" style={{ padding: '32px 0 72px' }}>
            <div className="flex flex-col lg:flex-row gap-10 items-start">
              <div className="flex-1 min-w-0 w-full relative" id="store-custom-html-wrapper">
                <div dangerouslySetInnerHTML={{ __html: rawBody }} />
                <AutoInjectedCTAs ctas={ctas} rawContent={rawBody} />
              </div>
              {hasSidebarAds && (
                <aside className="w-full lg:w-[280px] shrink-0 lg:sticky lg:top-24">
                  <FeaturedAdsRail adProducts={adProducts} adCourses={adCourses} formatPrice={formatPrice} />
                </aside>
              )}
            </div>
          </div>
        ) : (
          <div className="s-w" style={{ paddingBottom: 72 }}>
            <nav className="s-crumb" aria-label="Breadcrumb">
              <Link to="/">Store</Link><span>/</span><Link to="/blog">Blog</Link>
            </nav>
            <header style={{ maxWidth: 820, padding: '28px 0 32px' }}>
              <h1 style={{ fontSize: 'clamp(36px, 5vw, 58px)', letterSpacing: '-.042em', marginBottom: 18 }}>{post.title}</h1>
              {post.excerpt && <p className="s-m" style={{ fontSize: 20 }}>{post.excerpt}</p>}
              <p className="s-sm s-m" style={{ marginTop: 18 }}>
                {post.author_name || 'ItaloStudy'}, {format(new Date(publishedDate), 'd MMMM yyyy')}, {readTime} min read
              </p>
            </header>
            {post.featured_image && (
              <img
                src={optimizeStoreImage(post.featured_image, 1400)}
                alt={post.alt_text || post.title}
                title={post.image_title || post.title}
                style={{ width: '100%', maxHeight: 560, objectFit: 'cover', borderRadius: 22, marginBottom: 44 }}
              />
            )}
            <div className="flex flex-col lg:flex-row gap-14 items-start">
              {toc.length > 1 && (
                <nav className="hidden xl:block w-56 shrink-0 sticky top-24 s-sm" aria-label="On this page">
                  {toc.filter((item) => item.level === 'h2').map((item) => (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      style={{ display: 'block', padding: '6px 0', fontWeight: activeHeading === item.id ? 600 : 400, color: activeHeading === item.id ? 'var(--s-ink)' : 'var(--s-mut)' }}
                      onClick={(e) => {
                        e.preventDefault();
                        document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                    >{item.text}</a>
                  ))}
                </nav>
              )}
              <article className="flex-1 min-w-0 w-full">
                {renderInlineCtas('top')}
                <div className="s-txt" dangerouslySetInnerHTML={{ __html: hasMidCta ? contentFirst : processedHtml }} />
                {renderInlineCtas('mid')}
                {hasMidCta && contentSecond && <div className="s-txt" dangerouslySetInnerHTML={{ __html: contentSecond }} />}
                {renderInlineCtas('bottom')}
                {post.faq_schema && post.faq_schema.length > 0 && (
                  <section style={{ marginTop: 56 }}>
                    <h2 className="s-h3" style={{ marginBottom: 20 }}>Questions people ask</h2>
                    <Faq items={post.faq_schema} />
                  </section>
                )}
              </article>
              {hasSidebarAds && (
                <aside className="w-full lg:w-[280px] shrink-0 lg:sticky lg:top-24">
                  <FeaturedAdsRail adProducts={adProducts} adCourses={adCourses} formatPrice={formatPrice} />
                </aside>
              )}
            </div>
          </div>
        )}
        {relatedPosts.length > 0 && (
          <section className="s-w" style={{ paddingBottom: 96 }}>
            <h2 className="s-h3" style={{ marginBottom: 20 }}>Read next</h2>
            <ul className="s-list">
              {relatedPosts.map((rp) => (
                <li key={rp.id}>
                  <div className="mid">
                    <Link className="nm" to={`/blog/${rp.slug}`}>{rp.title}</Link>
                    {rp.excerpt && <p className="s-sm s-m">{rp.excerpt}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <StoreFooter />
    </div>
  );
}

function FeaturedAdsRail({ adProducts, adCourses, formatPrice }: {
  adProducts: StoreProduct[];
  adCourses: any[];
  formatPrice: (n: number) => string;
}) {
  const { add, cart } = useCart();
  const openCart = () => window.dispatchEvent(new Event('open-cart'));
  return (
    <section>
      <h2 style={{ fontSize: 19, marginBottom: 8 }}>Books in this article</h2>
      <ul className="s-list">
        {adProducts.map((p) => {
          const inCart = cart.some((item) => item.id === p.id);
          return (
            <li key={p.id}>
              <Cover product={p} sizes="62px" alt="" />
              <div className="mid">
                <Link className="nm s-sm" to={`/${slugOf(p)}`}>{p.title.trim()}</Link>
                <p className="s-sm" style={{ display: 'flex', gap: 14, marginTop: 4 }}>
                  <b className="s-n">{formatPrice(p.price)}</b>
                  <button type="button" className="s-ln" aria-label={`Add ${p.title.trim()}`} onClick={() => (inCart || add([p])) && openCart()}>{inCart ? 'In cart' : 'Add'}</button>
                </p>
              </div>
            </li>
          );
        })}
        {adCourses.map((c) => (
          <li key={c.id}>
            <div className="mid">
              <a className="nm s-sm" href={`https://italostudy.com/courses/${c.slug || c.id}`} target="_blank" rel="noopener noreferrer">{c.title}</a>
              <p className="s-sm">Video course{c.price_eur ? `, ${formatPrice(c.discount_price_eur || c.price_eur)}` : ''}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
