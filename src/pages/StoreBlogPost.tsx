import { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import StoreHeader from '@/components/store/StoreHeader';
import StoreFooter from '@/components/store/StoreFooter';
import CartOverlay from '@/components/store/CartOverlay';
import SEOHead from '@/components/SEOHead';
import { articleHtml, canonicalUrl } from '@/lib/store-seo';
import { StoreBlogCTA, type StoreCTAConfig } from '@/components/store/StoreBlogCTA';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { optimizeStoreImage } from '@/lib/imageOptimizer';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Calendar,
  Eye,
  ShoppingBag,
  ShoppingCart,
  BookOpen,
  MessageCircle,
  Twitter,
  Facebook,
  Link as LinkIcon,
  ListTree,
  ArrowRight
} from 'lucide-react';
import { cn } from '@/lib/utils';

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

function getCart() {
  try { return JSON.parse(localStorage.getItem('italostudy_cart') || '[]'); } catch { return []; }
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
  const { user, session, syncCart } = useAuth() as any;
  const { formatPrice } = useCurrency();

  const [post, setPost] = useState<StoreBlogPost | null>(null);
  const [adProducts, setAdProducts] = useState<any[]>([]);
  const [adCourses, setAdCourses] = useState<any[]>([]);
  const [relatedPosts, setRelatedPosts] = useState<StoreBlogPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeHeading, setActiveHeading] = useState<string>('');

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  const refreshCartCount = useCallback(() => {
    setCartCount(getCart().reduce((s: number, i: any) => s + i.quantity, 0));
  }, []);

  useEffect(() => {
    refreshCartCount();
    window.addEventListener('cart-updated', refreshCartCount);
    return () => window.removeEventListener('cart-updated', refreshCartCount);
  }, [refreshCartCount]);

  useEffect(() => {
    const handleScroll = () => {
      const top = document.documentElement.scrollTop;
      const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      setScrollProgress(height > 0 ? Math.min(1, top / height) : 0);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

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
          .select('id, title, price, discount_price, images, slug, type, stock_quantity')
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

  const handleQuickAdd = (product: any) => {
    const cart = getCart();
    const existing = cart.find((i: any) => i.id === product.id);
    if (existing) existing.quantity += 1;
    else cart.push({ id: product.id, title: product.title, price: product.price, image: product.images?.[0] || '', quantity: 1, type: product.type });
    localStorage.setItem('italostudy_cart', JSON.stringify(cart));
    if (user && syncCart) syncCart(cart);
    else window.dispatchEvent(new Event('cart-updated'));
    toast.success(`${product.title} added to cart`);
    setIsCartOpen(true);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAFAFA]">
        <StoreHeader user={user} session={session} cartCount={cartCount} isCartOpen={isCartOpen} setIsCartOpen={setIsCartOpen} navigate={navigate} />
        <div className="flex-1 max-w-4xl mx-auto w-full px-4 py-14 animate-pulse space-y-6">
          <div className="h-4 w-32 bg-slate-200 rounded-full" />
          <div className="h-12 w-full bg-slate-200 rounded-2xl" />
          <div className="h-12 w-3/4 bg-slate-200 rounded-2xl" />
          <div className="aspect-video w-full bg-slate-200 rounded-3xl" />
        </div>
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
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#0F172A]">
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

      {/* Reading Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-[3px] z-50 bg-transparent pointer-events-none">
        <div
          className="h-full bg-gradient-to-r from-[#6D28D9] to-[#A855F7] transition-[width] duration-75"
          style={{ width: `${scrollProgress * 100}%` }}
        />
      </div>

      <StoreHeader user={user} session={session} cartCount={cartCount} isCartOpen={isCartOpen} setIsCartOpen={setIsCartOpen} navigate={navigate} />

      {overlayCtas.map((c, i) => <StoreBlogCTA key={c.id || i} config={c} />)}

      <main className="flex-1">
        {isCustomHtml ? (
          <div className="max-w-[92rem] mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="flex flex-col lg:flex-row gap-8 items-start">
              <div className="flex-1 min-w-0 w-full relative" id="store-custom-html-wrapper">
                <div dangerouslySetInnerHTML={{ __html: rawBody }} />
                <AutoInjectedCTAs ctas={ctas} rawContent={rawBody} />
              </div>
              {hasSidebarAds && (
                <aside className="w-full lg:w-[280px] shrink-0 lg:sticky lg:top-24 space-y-4">
                  <FeaturedAdsRail adProducts={adProducts} adCourses={adCourses} formatPrice={formatPrice} onQuickAdd={handleQuickAdd} />
                </aside>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Editorial Article Header */}
            <header className="bg-white border-b border-slate-200/80">
              <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-10 md:pt-12 md:pb-12">
                <nav className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-6 flex-wrap">
                  <Link to="/" className="hover:text-[#6D28D9]">Book Store</Link>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                  <Link to="/blog" className="hover:text-[#6D28D9]">Blog</Link>
                  {post.store_blog_categories && (
                    <>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                      <span className="text-[#6D28D9]">{post.store_blog_categories.name}</span>
                    </>
                  )}
                </nav>

                {post.store_blog_categories && (
                  <span className="inline-block px-3 py-1 rounded-full bg-[#F3EEFF] text-[#6D28D9] text-[11px] font-bold uppercase tracking-wider mb-4">
                    {post.store_blog_categories.name}
                  </span>
                )}

                <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight text-[#0F172A] leading-[1.12] mb-5">
                  {post.title}
                </h1>

                {post.excerpt && (
                  <p className="text-lg sm:text-xl text-slate-600 leading-relaxed max-w-3xl mb-7">
                    {post.excerpt}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-full bg-[#6D28D9] text-white font-bold text-xs flex items-center justify-center">
                        {(post.author_name || 'IS').slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-bold text-[#0F172A] leading-tight">{post.author_name || 'ItaloStudy Editorial'}</p>
                        <p className="text-[11px] text-slate-400">{post.author_role || 'Academic Publishing Team'}</p>
                      </div>
                    </div>
                    <span className="text-slate-300 hidden sm:inline">|</span>
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {format(new Date(publishedDate), 'MMMM d, yyyy')}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {readTime} min read
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Eye className="w-3.5 h-3.5 text-slate-400" />
                      {(post.views || 0).toLocaleString()} views
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(window.location.href);
                      toast.success('Article link copied!');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-purple-50 hover:border-purple-200 text-xs font-bold text-slate-700 hover:text-[#6D28D9] transition-colors"
                  >
                    <LinkIcon className="w-3.5 h-3.5" /> Share Link
                  </button>
                </div>
              </div>
            </header>

            {/* Hero Cover Image */}
            {post.featured_image && (
              <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 -mt-4 md:mt-8">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="aspect-[16/9] max-h-[500px] w-full rounded-3xl overflow-hidden bg-slate-100 border border-slate-200/80 shadow-lg"
                >
                  <img
                    src={optimizeStoreImage(post.featured_image, 1400)}
                    alt={post.alt_text || post.title}
                    title={post.image_title || post.title}
                    className="w-full h-full object-cover"
                  />
                </motion.div>
              </div>
            )}

            {/* 3-Zone Reading Grid: Left TOC | Center Prose | Right Featured Store Rail */}
            <div className="max-w-[92rem] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-10 md:py-14">
              <div className="flex flex-col lg:flex-row gap-10 items-start justify-center">
                {/* Left Table of Contents */}
                {toc.length > 0 && (
                  <aside className="hidden xl:block w-60 shrink-0 sticky top-24">
                    <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
                      <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-3 flex items-center gap-2">
                        <ListTree className="w-3.5 h-3.5 text-[#6D28D9]" />
                        On this page
                      </p>
                      <nav className="space-y-1.5">
                        {toc.map((item) => (
                          <a
                            key={item.id}
                            href={`#${item.id}`}
                            onClick={(e) => {
                              e.preventDefault();
                              document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }}
                            className={cn(
                              'block text-xs leading-snug py-1 transition-colors border-l-2 pl-3',
                              item.level === 'h3' ? 'ml-2 text-[11px]' : '',
                              activeHeading === item.id
                                ? 'border-[#6D28D9] text-[#6D28D9] font-bold'
                                : 'border-transparent text-slate-500 hover:text-[#0F172A]'
                            )}
                          >
                            {item.text}
                          </a>
                        ))}
                      </nav>
                    </div>
                  </aside>
                )}

                {/* Center Editorial Column */}
                <article className="flex-1 min-w-0 max-w-3xl w-full bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-10 md:p-12 shadow-xs">
                  {renderInlineCtas('top')}

                  <div
                    className="prose prose-lg max-w-none prose-headings:font-extrabold prose-headings:tracking-tight prose-headings:text-[#0F172A] prose-h2:mt-10 prose-h2:mb-4 prose-p:text-slate-700 prose-p:leading-[1.8] prose-li:text-slate-700 prose-a:text-[#6D28D9] prose-a:font-semibold hover:prose-a:text-[#5B21B6] prose-img:rounded-2xl prose-img:shadow-md prose-blockquote:border-l-[#6D28D9] prose-blockquote:bg-[#FAF8FF] prose-blockquote:py-2 prose-blockquote:px-5 prose-blockquote:rounded-r-xl"
                    dangerouslySetInnerHTML={{ __html: hasMidCta ? contentFirst : processedHtml }}
                  />

                  {renderInlineCtas('mid')}

                  {hasMidCta && contentSecond && (
                    <div
                      className="prose prose-lg max-w-none mt-8 prose-headings:font-extrabold prose-headings:tracking-tight prose-headings:text-[#0F172A] prose-p:text-slate-700 prose-p:leading-[1.8] prose-li:text-slate-700 prose-a:text-[#6D28D9] prose-a:font-semibold prose-img:rounded-2xl prose-img:shadow-md"
                      dangerouslySetInnerHTML={{ __html: contentSecond }}
                    />
                  )}

                  {renderInlineCtas('bottom')}

                  {/* Interactive FAQs */}
                  {post.faq_schema && post.faq_schema.length > 0 && (
                    <section className="mt-14 pt-10 border-t border-slate-100">
                      <h2 className="text-2xl font-extrabold text-[#0F172A] tracking-tight mb-6">
                        Frequently Asked Questions
                      </h2>
                      <div className="space-y-3">
                        {post.faq_schema.map((faq, i) => (
                          <details
                            key={faq.id || i}
                            className="group bg-slate-50 border border-slate-200/80 rounded-2xl overflow-hidden open:bg-white open:border-purple-200 transition-colors"
                          >
                            <summary className="cursor-pointer p-5 font-bold text-base text-[#0F172A] flex items-center justify-between list-none">
                              <span className="pr-4">{faq.question}</span>
                              <ChevronRight className="w-4 h-4 text-slate-400 group-open:rotate-90 transition-transform shrink-0" />
                            </summary>
                            <div className="px-5 pb-5 text-sm text-slate-600 leading-relaxed">
                              {faq.answer}
                            </div>
                          </details>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Share Box */}
                  <div className="mt-12 p-6 sm:p-8 rounded-2xl bg-[#FAF8FF] border border-[#EDE9FE] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="text-base font-bold text-[#0F172A]">Share this guide</h3>
                      <p className="text-xs text-slate-500">Help fellow students preparing for 2027 exams.</p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      {[
                        {
                          name: 'WhatsApp',
                          icon: MessageCircle,
                          url: `https://api.whatsapp.com/send?text=${encodeURIComponent(post.title + ' ' + window.location.href)}`
                        },
                        {
                          name: 'Twitter',
                          icon: Twitter,
                          url: `https://twitter.com/intent/tweet?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(post.title)}`
                        },
                        {
                          name: 'Facebook',
                          icon: Facebook,
                          url: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`
                        }
                      ].map((item) => (
                        <a
                          key={item.name}
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Share on ${item.name}`}
                          className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:text-[#6D28D9] hover:border-purple-300 transition-colors"
                        >
                          <item.icon className="w-4 h-4" />
                        </a>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(window.location.href);
                          toast.success('Link copied!');
                        }}
                        aria-label="Copy link"
                        className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:text-[#6D28D9] hover:border-purple-300 transition-colors"
                      >
                        <LinkIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>

                {/* Right Sticky Commerce & Course Rail */}
                {hasSidebarAds && (
                  <aside className="w-full lg:w-[290px] shrink-0 lg:sticky lg:top-24 space-y-6">
                    <FeaturedAdsRail adProducts={adProducts} adCourses={adCourses} formatPrice={formatPrice} onQuickAdd={handleQuickAdd} />
                  </aside>
                )}
              </div>

              {/* Related Store Blog Posts */}
              {relatedPosts.length > 0 && (
                <section className="mt-16 pt-12 border-t border-slate-200/80 max-w-6xl mx-auto">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-2xl font-extrabold tracking-tight text-[#0F172A]">Continue Reading</h2>
                    <Link to="/blog" className="text-xs font-bold text-[#6D28D9] inline-flex items-center gap-1 hover:text-[#5B21B6]">
                      All Articles <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {relatedPosts.map((rp) => (
                      <Link
                        key={rp.id}
                        to={`/blog/${rp.slug}`}
                        className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden hover:shadow-md hover:border-purple-200 transition-all flex flex-col"
                      >
                        <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                          {rp.featured_image ? (
                            <img src={optimizeStoreImage(rp.featured_image, 700)} alt={rp.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#6D28D9]/30 bg-[#FAF8FF]"><BookOpen className="w-8 h-8" /></div>
                          )}
                        </div>
                        <div className="p-5 flex-1 flex flex-col">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#6D28D9] mb-2">
                            {rp.store_blog_categories?.name || 'Editorial'}
                          </span>
                          <h3 className="font-bold text-base text-[#0F172A] group-hover:text-[#6D28D9] line-clamp-2 mb-2">
                            {rp.title}
                          </h3>
                          <p className="text-xs text-slate-400 mt-auto">
                            {format(new Date(rp.published_at || rp.created_at), 'MMM d, yyyy')}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              <div className="mt-10 text-center">
                <Link
                  to="/blog"
                  className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-[#6D28D9] px-4 py-2 rounded-full bg-white border border-slate-200"
                >
                  <ChevronLeft className="w-4 h-4" /> Back to Store Journal
                </Link>
              </div>
            </div>
          </>
        )}
      </main>

      <StoreFooter />

      <CartOverlay isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} user={user} syncCart={syncCart} navigate={navigate} />
    </div>
  );
}

function FeaturedAdsRail({
  adProducts,
  adCourses,
  formatPrice,
  onQuickAdd
}: {
  adProducts: any[];
  adCourses: any[];
  formatPrice: (n: number) => string;
  onQuickAdd: (p: any) => void;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-5">
      <div className="flex items-center gap-2">
        <ShoppingBag className="w-4 h-4 text-[#6D28D9]" />
        <h3 className="text-xs font-bold uppercase tracking-widest text-[#0F172A]">Recommended in Store</h3>
      </div>

      <div className="space-y-4">
        {adProducts.map((p) => {
          const finalPrice = p.price;
          const hasCompareAt = Boolean(p.discount_price && Number(p.discount_price) > Number(p.price));
          return (
            <div key={p.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 space-y-3 hover:border-purple-200 transition-colors">
              <Link to={`/${p.slug}`} className="flex gap-3 items-start group">
                <div className="w-16 h-20 rounded-lg bg-white border border-slate-200/70 overflow-hidden shrink-0 flex items-center justify-center p-1">
                  {p.images?.[0] ? (
                    <img src={optimizeStoreImage(p.images[0], 240)} alt={p.title} className="w-full h-full object-contain group-hover:scale-105 transition-transform" />
                  ) : (
                    <BookOpen className="w-5 h-5 text-slate-300" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-bold text-[#0F172A] group-hover:text-[#6D28D9] line-clamp-2 leading-snug mb-1">
                    {p.title}
                  </h4>
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-extrabold text-[#6D28D9]">{formatPrice(finalPrice)}</span>
                    {hasCompareAt && (
                      <span className="text-xs text-slate-400 line-through">{formatPrice(p.discount_price)}</span>
                    )}
                  </div>
                </div>
              </Link>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onQuickAdd(p)}
                  className="flex-1 h-8 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ShoppingCart className="w-3.5 h-3.5" /> Add to Cart
                </button>
                <Link
                  to={`/${p.slug}`}
                  className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:border-purple-300 text-[11px] font-bold text-slate-700 inline-flex items-center justify-center"
                >
                  View
                </Link>
              </div>
            </div>
          );
        })}

        {adCourses.map((c) => (
          <a
            key={c.id}
            href={`https://italostudy.com/courses/${c.slug || c.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 hover:border-purple-200 transition-colors group"
          >
            <div className="aspect-video rounded-lg bg-slate-900 mb-2.5 overflow-hidden relative flex items-center justify-center">
              {c.banner_url ? (
                <img src={c.banner_url} alt={c.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
              ) : (
                <span className="text-white text-xs font-bold px-2 text-center">{c.title}</span>
              )}
              <span className="absolute top-2 right-2 bg-[#6D28D9] text-white text-[9px] font-bold uppercase px-2 py-0.5 rounded-full">
                Course
              </span>
            </div>
            <h4 className="text-sm font-bold text-[#0F172A] group-hover:text-[#6D28D9] line-clamp-2 mb-1">{c.title}</h4>
            <span className="text-xs font-extrabold text-[#6D28D9]">
              {c.price_eur ? formatPrice(c.discount_price_eur || c.price_eur) : 'Explore Course →'}
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
