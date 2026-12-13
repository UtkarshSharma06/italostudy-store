import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import StoreHeader from '@/components/store/StoreHeader';
import StoreFooter from '@/components/store/StoreFooter';
import CartOverlay from '@/components/store/CartOverlay';
import SocialProofToasts from '@/components/store/SocialProofToasts';
import SEOHead from '@/components/SEOHead';
import { BookCard } from '@/components/store/BookCard';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { optimizeStoreImage } from '@/lib/imageOptimizer';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  Search,
  ArrowRight,
  BookOpen,
  Sparkles,
  Mail,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  Star,
  Calendar,
  Flame,
  LayoutGrid,
  Layers,
  Stethoscope,
  Globe,
  Target,
  GraduationCap,
  Building2,
  Coffee,
  ShoppingBag,
  FileText
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface StoreBlogCategory {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
}

interface StoreBlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: any;
  featured_image: string | null;
  alt_text?: string | null;
  author_name?: string | null;
  author_role?: string | null;
  is_featured?: boolean;
  published_at: string | null;
  created_at: string;
  views?: number;
  store_blog_categories?: StoreBlogCategory | null;
}

type SortOption = 'newest' | 'popular' | 'shortest' | 'oldest';

function getCart() {
  try { return JSON.parse(localStorage.getItem('italostudy_cart') || '[]'); } catch { return []; }
}

function estimateReadTime(content: any): number {
  let body = '';
  if (typeof content === 'string') body = content;
  else if (content && typeof content === 'object' && 'body' in content) body = String(content.body || '');
  const words = body.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 230));
}

function formatCompactViews(views?: number): string {
  const count = Number(views || 0);
  if (count >= 1000) return `${(count / 1000).toFixed(count >= 10000 ? 0 : 1)}K views`;
  if (count === 1) return '1 view';
  if (count > 1) return `${count} views`;
  return 'Trending';
}

function getCategoryMeta(slugOrName: string) {
  const key = slugOrName.toLowerCase();
  if (key.includes('imat') || key.includes('med')) {
    return { Icon: Stethoscope, color: 'text-indigo-600' };
  }
  if (key.includes('cent') || key.includes('guide')) {
    return { Icon: Layers, color: 'text-[#6D28D9]' };
  }
  if (key.includes('italy') || key.includes('study-in')) {
    return { Icon: Globe, color: 'text-emerald-600' };
  }
  if (key.includes('prep') || key.includes('strategy') || key.includes('exam')) {
    return { Icon: Target, color: 'text-rose-500' };
  }
  if (key.includes('scholar')) {
    return { Icon: GraduationCap, color: 'text-violet-600' };
  }
  if (key.includes('univ')) {
    return { Icon: Building2, color: 'text-blue-600' };
  }
  if (key.includes('stori') || key.includes('life')) {
    return { Icon: Coffee, color: 'text-amber-600' };
  }
  if (key.includes('release') || key.includes('note')) {
    return { Icon: Sparkles, color: 'text-purple-600' };
  }
  if (key.includes('book') || key.includes('resource') || key.includes('review')) {
    return { Icon: BookOpen, color: 'text-[#6D28D9]' };
  }
  return { Icon: FileText, color: 'text-[#6D28D9]' };
}

export default function StoreBlog() {
  const navigate = useNavigate();
  const { user, session, syncCart } = useAuth() as any;
  const { formatPrice } = useCurrency();

  const [posts, setPosts] = useState<StoreBlogPost[]>([]);
  const [categories, setCategories] = useState<StoreBlogCategory[]>([]);
  const [featuredBooks, setFeaturedBooks] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [searchDraft, setSearchDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [currentPage, setCurrentPage] = useState(1);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [addedId, setAddedId] = useState<string | null>(null);

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [isSubscribing, setIsSubscribing] = useState(false);

  const POSTS_PER_PAGE = 9;

  const refreshCartCount = useCallback(() => {
    setCartCount(getCart().reduce((s: number, i: any) => s + i.quantity, 0));
  }, []);

  useEffect(() => {
    refreshCartCount();
    window.addEventListener('cart-updated', refreshCartCount);
    return () => window.removeEventListener('cart-updated', refreshCartCount);
  }, [refreshCartCount]);

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        const [postsRes, catsRes, booksRes] = await Promise.all([
          (supabase.from('store_blog_posts' as any) as any)
            .select(`
              id, title, slug, excerpt, content, featured_image, alt_text,
              author_name, author_role, is_featured, published_at, created_at, views,
              store_blog_categories ( id, name, slug )
            `)
            .eq('status', 'published')
            .order('published_at', { ascending: false, nullsFirst: false })
            .order('created_at', { ascending: false }),
          (supabase.from('store_blog_categories' as any) as any)
            .select('id, name, slug, description')
            .order('name', { ascending: true }),
          (supabase.from('store_products' as any) as any)
            .select('id, title, slug, description, price, discount_price, type, images, stock_quantity, badge_label, metadata')
            .eq('is_active', true)
            .order('created_at', { ascending: false })
            .limit(4)
        ]);

        if (!postsRes.error && postsRes.data) setPosts(postsRes.data);
        if (!catsRes.error && catsRes.data) setCategories(catsRes.data);
        if (!booksRes.error && booksRes.data) setFeaturedBooks(booksRes.data);
      } catch (err) {
        console.error('Failed to load store blog:', err);
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCategory, sortBy]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchDraft);
  };

  const handleAddToCart = (product: any) => {
    const maxStock = (!product.stock_quantity && product.stock_quantity !== 0) ? 999 : Number(product.stock_quantity);
    if (maxStock < 1) {
      toast.error('Product is out of stock');
      return;
    }
    const cart = getCart();
    const existing = cart.find((i: any) => i.id === product.id);
    if (existing) {
      if (existing.quantity >= maxStock) {
        toast.error(`Only ${maxStock} in stock available`);
        return;
      }
      existing.quantity += 1;
    } else {
      cart.push({ id: product.id, title: product.title, price: product.price, image: product.images?.[0] || '', quantity: 1, type: product.type });
    }
    localStorage.setItem('italostudy_cart', JSON.stringify(cart));
    if (user && syncCart) syncCart(cart);
    else window.dispatchEvent(new Event('cart-updated'));
    setAddedId(product.id);
    setTimeout(() => setAddedId(null), 1500);
    toast.success(`${product.title} added to cart`);
  };

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim() || !newsletterEmail.includes('@')) {
      toast.error('Please enter a valid email address');
      return;
    }
    setIsSubscribing(true);
    try {
      await (supabase as any).from('marketing_leads').insert({
        email: newsletterEmail.trim(),
        source: 'store_blog_newsletter'
      });
      toast.success("Subscribed! You'll receive new 2027 edition updates and exclusive offers.");
      setNewsletterEmail('');
    } catch {
      toast.error('Could not subscribe right now. Please try again.');
    } finally {
      setIsSubscribing(false);
    }
  };

  // Hero spotlight always shows the featured post (or latest published post)
  const featuredHeroPost = useMemo(() => {
    if (posts.length === 0) return null;
    return posts.find((p) => p.is_featured) || posts[0];
  }, [posts]);

  // Popular Reads sidebar sorted by view count descending
  const popularReads = useMemo(() => {
    return [...posts]
      .sort((a, b) => (b.views || 0) - (a.views || 0))
      .slice(0, 4);
  }, [posts]);

  const filteredAndSortedPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = posts.filter((post) => {
      const matchesSearch =
        !q ||
        (post.title || '').toLowerCase().includes(q) ||
        (post.excerpt || '').toLowerCase().includes(q) ||
        (post.store_blog_categories?.name || '').toLowerCase().includes(q);
      const matchesCategory =
        selectedCategory === 'all' ||
        post.store_blog_categories?.slug === selectedCategory;
      return matchesSearch && matchesCategory;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortBy === 'popular') return (b.views || 0) - (a.views || 0);
      if (sortBy === 'shortest') return estimateReadTime(a.content) - estimateReadTime(b.content);
      const da = new Date(a.published_at || a.created_at).getTime();
      const db = new Date(b.published_at || b.created_at).getTime();
      return sortBy === 'oldest' ? da - db : db - da;
    });

    return sorted;
  }, [posts, searchQuery, selectedCategory, sortBy]);

  // Exclude featured hero card from first page of unfiltered Newest view so it doesn't duplicate right underneath
  const gridPool = useMemo(() => {
    if (
      featuredHeroPost &&
      !searchQuery.trim() &&
      selectedCategory === 'all' &&
      sortBy === 'newest' &&
      filteredAndSortedPosts.length > 1
    ) {
      return filteredAndSortedPosts.filter((p) => p.id !== featuredHeroPost.id);
    }
    return filteredAndSortedPosts;
  }, [filteredAndSortedPosts, featuredHeroPost, searchQuery, selectedCategory, sortBy]);

  const totalPages = Math.max(1, Math.ceil(gridPool.length / POSTS_PER_PAGE));
  const paginatedPosts = gridPool.slice((currentPage - 1) * POSTS_PER_PAGE, currentPage * POSTS_PER_PAGE);
  const activeCategoryObj = categories.find((c) => c.slug === selectedCategory);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FC] text-[#0F172A]">
      <SEOHead
        title="Italostudy Store Blog — CEnT-S, IMAT, Study Guides & Book Resources"
        description="Official guides, 2027 exam book breakdowns, preparation strategies, and study resources from the ItaloStudy Store editorial team."
        url="https://store.italostudy.com/blog"
      />

      <StoreHeader
        user={user}
        session={session}
        cartCount={cartCount}
        isCartOpen={isCartOpen}
        setIsCartOpen={setIsCartOpen}
        navigate={navigate}
      />

      <main className="flex-1">
        {/* ── Hero Banner with Lavender Backdrop & Featured Article Card ── */}
        <section className="relative overflow-hidden bg-gradient-to-br from-[#F4EEFF] via-[#EDE5FF] to-[#F9F7FF] border-b border-purple-200/50">
          {/* Decorative Soft Architectural Colosseum Watermark */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none hidden md:block absolute left-1/2 -translate-x-1/4 bottom-0 w-[380px] h-[240px] opacity-35 text-[#8B5CF6]"
          >
            <svg viewBox="0 0 360 220" fill="none" className="w-full h-full">
              <path
                d="M40 205 H320 M55 205 V110 C55 80 120 65 180 65 C220 65 255 72 280 86 V205"
                stroke="currentColor"
                strokeWidth="2"
                strokeOpacity="0.45"
              />
              <path
                d="M55 155 H280 M55 122 H280 M75 95 H260"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeOpacity="0.35"
              />
              {[75, 108, 141, 174, 207, 240].map((x) => (
                <g key={x}>
                  <path
                    d={`M${x} 205 V172 A11 11 0 0 1 ${x + 22} 172 V205`}
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeOpacity="0.4"
                  />
                  <path
                    d={`M${x} 155 V132 A11 11 0 0 1 ${x + 22} 132 V155`}
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeOpacity="0.35"
                  />
                </g>
              ))}
              <path
                d="M15 208 Q105 185 190 202 T350 198"
                stroke="currentColor"
                strokeWidth="2"
                strokeOpacity="0.25"
              />
            </svg>
          </div>

          <div className="max-w-[92rem] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-10 lg:py-14 relative z-10">
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Left Column: Eyebrow + Big Bold Title + Search Pill */}
              <div className="lg:col-span-7 space-y-5">
                <p className="text-xs font-black uppercase tracking-[0.18em] text-[#6D28D9]">
                  ITALOSTUDY STORE BLOG
                </p>

                <h1 className="text-3xl sm:text-4xl xl:text-[42px] font-black tracking-tight text-[#0F172A] leading-[1.15]">
                  Study in Italy <span className="text-[#6D28D9]">•</span> CEnT-S{' '}
                  <span className="text-[#6D28D9]">•</span> IMAT{' '}
                  <span className="text-[#6D28D9]">•</span> Exam Prep{' '}
                  <span className="text-[#6D28D9]">•</span> Study Resources
                </h1>

                <p className="text-sm sm:text-base text-slate-600 max-w-xl leading-relaxed">
                  {activeCategoryObj?.description ||
                    'Guides, strategies, book breakdowns and expert tips to help you prepare for CEnT-S, IMAT and build your study abroad journey in Italy.'}
                </p>

                {/* Crisp White Search Pill */}
                <form
                  onSubmit={handleSearchSubmit}
                  className="bg-white rounded-2xl p-1.5 shadow-[0_12px_32px_-12px_rgba(109,40,217,0.22)] border border-purple-100 flex items-center gap-2 max-w-xl"
                >
                  <div className="pl-3 text-slate-400 shrink-0">
                    <Search className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={searchDraft}
                    onChange={(e) => {
                      setSearchDraft(e.target.value);
                      setSearchQuery(e.target.value);
                    }}
                    placeholder="Search articles, guides, exam tips..."
                    className="flex-1 min-w-0 bg-transparent text-sm font-medium text-[#0F172A] placeholder:text-slate-400 focus:outline-none py-2"
                  />
                  {searchDraft && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchDraft('');
                        setSearchQuery('');
                      }}
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400"
                      aria-label="Clear search"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="submit"
                    className="px-5 sm:px-6 h-10 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs sm:text-sm font-bold transition-colors shrink-0 shadow-sm"
                  >
                    Search
                  </button>
                </form>
              </div>

              {/* Right Column: Featured Dark-Overlay Spotlight Card */}
              <div className="lg:col-span-5">
                {isLoading ? (
                  <div className="rounded-3xl bg-slate-900/15 animate-pulse min-h-[270px]" />
                ) : featuredHeroPost ? (
                  <Link
                    to={`/blog/${featuredHeroPost.slug}`}
                    className="group relative flex flex-col justify-between rounded-3xl overflow-hidden shadow-[0_22px_50px_-14px_rgba(15,23,42,0.45)] min-h-[265px] sm:min-h-[285px] p-6 sm:p-7 bg-[#0F172A]"
                  >
                    {featuredHeroPost.featured_image ? (
                      <img
                        src={optimizeStoreImage(featuredHeroPost.featured_image, 1000)}
                        alt={featuredHeroPost.alt_text || featuredHeroPost.title}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      />
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-br from-[#1E1B4B] via-[#312E81] to-[#6D28D9]" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-r from-[#090D1F]/95 via-[#0F172A]/80 to-[#0F172A]/35" />

                    <div className="relative z-10">
                      <span className="inline-flex items-center gap-1.5 bg-white/95 text-[#6D28D9] text-[11px] font-bold px-3 py-1 rounded-full shadow-sm">
                        <Star className="w-3 h-3 fill-[#6D28D9]" />
                        Featured
                      </span>
                    </div>

                    <div className="relative z-10 space-y-2.5 pt-8">
                      <h2 className="text-xl sm:text-2xl font-black text-white leading-snug line-clamp-2 group-hover:text-purple-200 transition-colors">
                        {featuredHeroPost.title}
                      </h2>
                      {featuredHeroPost.excerpt && (
                        <p className="text-xs sm:text-sm text-slate-200/90 line-clamp-2 leading-relaxed max-w-md">
                          {featuredHeroPost.excerpt}
                        </p>
                      )}

                      <div className="pt-2 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                          <Calendar className="w-3.5 h-3.5 text-purple-300" />
                          <span>
                            {format(new Date(featuredHeroPost.published_at || featuredHeroPost.created_at), 'MMM d, yyyy')}
                          </span>
                          <span>•</span>
                          <span>{estimateReadTime(featuredHeroPost.content)} min read</span>
                        </div>
                        <span className="w-10 h-10 rounded-full bg-white text-[#6D28D9] flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform shrink-0">
                          <ArrowRight className="w-4 h-4" />
                        </span>
                      </div>
                    </div>
                  </Link>
                ) : (
                  <Link
                    to="/products"
                    className="group relative flex flex-col justify-between rounded-3xl overflow-hidden shadow-[0_22px_50px_-14px_rgba(15,23,42,0.4)] min-h-[265px] p-7 bg-gradient-to-br from-[#0F172A] via-[#1E1B4B] to-[#6D28D9]"
                  >
                    <div className="relative z-10">
                      <span className="inline-flex items-center gap-1.5 bg-white/95 text-[#6D28D9] text-[11px] font-bold px-3 py-1 rounded-full shadow-sm">
                        <Star className="w-3 h-3 fill-[#6D28D9]" />
                        Featured Store Editions
                      </span>
                    </div>
                    <div className="relative z-10 space-y-2 pt-8">
                      <h2 className="text-2xl font-black text-white leading-snug">
                        2027 CEnT-S &amp; IMAT Complete Prep Books
                      </h2>
                      <p className="text-sm text-slate-200 line-clamp-2">
                        Explore full-length solved question banks, flashcards, and university admission guides in the Store.
                      </p>
                      <div className="pt-2 flex items-center justify-between">
                        <span className="text-xs font-semibold text-purple-200">Official 2027 Editions</span>
                        <span className="w-10 h-10 rounded-full bg-white text-[#6D28D9] flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                          <ArrowRight className="w-4 h-4" />
                        </span>
                      </div>
                    </div>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ── Icon-Rich Horizontal Category Strip ── */}
        <section className="bg-white border-b border-slate-200/80 sticky top-0 z-20 shadow-[0_2px_12px_-6px_rgba(15,23,42,0.06)]">
          <div className="max-w-[92rem] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-3.5">
            <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-0.5">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={cn(
                  'inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs sm:text-[13px] font-bold whitespace-nowrap transition-all shrink-0',
                  selectedCategory === 'all'
                    ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9] shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-purple-200 hover:bg-slate-50'
                )}
              >
                <LayoutGrid className="w-4 h-4 text-[#6D28D9]" />
                All Posts
              </button>

              {categories.map((cat) => {
                const { Icon, color } = getCategoryMeta(cat.slug || cat.name);
                const isSelected = selectedCategory === cat.slug;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.slug)}
                    className={cn(
                      'inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs sm:text-[13px] font-bold whitespace-nowrap transition-all shrink-0',
                      isSelected
                        ? 'border-[#7C3AED] bg-[#F5F3FF] text-[#6D28D9] shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-purple-200 hover:bg-slate-50'
                    )}
                  >
                    <Icon className={cn('w-4 h-4 shrink-0', isSelected ? 'text-[#6D28D9]' : color)} />
                    <span>{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── Main Two-Column Content Grid (Latest Articles + Popular Reads Sidebar) ── */}
        <section className="max-w-[92rem] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-8 lg:py-12 space-y-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT COLUMN: Latest Articles Grid */}
            <div className="lg:col-span-8 space-y-6">
              {/* Header + Sort Dropdown */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-black tracking-tight text-[#0F172A]">
                    {searchQuery.trim()
                      ? `Search: "${searchQuery}"`
                      : selectedCategory === 'all'
                        ? 'Latest Articles'
                        : activeCategoryObj?.name || 'Articles'}
                  </h2>
                </div>

                <div className="flex items-center gap-2 text-xs sm:text-sm">
                  <span className="text-slate-500 font-medium">Sort by:</span>
                  <div className="relative">
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOption)}
                      aria-label="Sort articles"
                      className="appearance-none bg-white border border-slate-200 hover:border-purple-300 rounded-xl pl-3.5 pr-8 py-1.5 text-xs sm:text-sm font-bold text-[#0F172A] focus:outline-none focus:border-[#6D28D9] cursor-pointer shadow-xs"
                    >
                      <option value="newest">Newest</option>
                      <option value="popular">Most Popular</option>
                      <option value="shortest">Quickest Reads</option>
                      <option value="oldest">Oldest</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              </div>

              {isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div key={i} className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3 animate-pulse">
                      <div className="aspect-[16/10] bg-slate-100 rounded-xl" />
                      <div className="h-4 w-3/4 bg-slate-100 rounded-lg" />
                      <div className="h-4 w-1/2 bg-slate-100 rounded-lg" />
                      <div className="h-10 w-full bg-slate-100 rounded-lg" />
                    </div>
                  ))}
                </div>
              ) : gridPool.length === 0 ? (
                <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center shadow-xs">
                  <div className="w-14 h-14 rounded-2xl bg-[#F3EEFF] text-[#6D28D9] flex items-center justify-center mx-auto mb-4">
                    <BookOpen className="w-7 h-7" />
                  </div>
                  <h3 className="text-xl font-black text-[#0F172A] mb-2">
                    {searchQuery || selectedCategory !== 'all'
                      ? 'No matching articles found'
                      : 'Our First Store Editions Are Coming Soon'}
                  </h3>
                  <p className="text-sm text-slate-500 max-w-md mx-auto mb-6">
                    {searchQuery || selectedCategory !== 'all'
                      ? 'Try clearing your search or choosing another category tab.'
                      : 'We publish in-depth book breakdowns, mock paper walkthroughs, and exam prep playbooks here.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    {(searchQuery || selectedCategory !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchDraft('');
                          setSearchQuery('');
                          setSelectedCategory('all');
                        }}
                        className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
                      >
                        Reset Filters
                      </button>
                    )}
                    <Link
                      to="/products"
                      className="px-5 py-2.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold inline-flex items-center gap-2"
                    >
                      Browse Book Store <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                    {paginatedPosts.map((post, idx) => {
                      const catName = post.store_blog_categories?.name || 'Study Guide';
                      const { Icon: CatIcon, color: catColor } = getCategoryMeta(post.store_blog_categories?.slug || catName);

                      return (
                        <motion.article
                          key={post.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.03 }}
                          className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs hover:shadow-xl hover:border-purple-200 hover:-translate-y-0.5 transition-all duration-300 flex flex-col"
                        >
                          <Link to={`/blog/${post.slug}`} className="flex flex-col flex-1">
                            <div className="aspect-[16/10] bg-slate-100 relative overflow-hidden">
                              {post.featured_image ? (
                                <img
                                  src={optimizeStoreImage(post.featured_image, 720)}
                                  alt={post.alt_text || post.title}
                                  loading="lazy"
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F3EEFF] to-slate-50 text-[#6D28D9]">
                                  <BookOpen className="w-10 h-10 opacity-30" />
                                </div>
                              )}

                              {/* Overlay Frosted Pill Tag Matching Mockup */}
                              <span className="absolute top-3 left-3 bg-white/95 backdrop-blur-sm text-[#0F172A] text-[11px] font-bold px-2.5 py-1 rounded-full shadow-sm inline-flex items-center gap-1.5 max-w-[85%] truncate">
                                <CatIcon className={cn('w-3 h-3 shrink-0', catColor)} />
                                <span className="truncate">{catName}</span>
                              </span>
                            </div>

                            <div className="p-4 sm:p-5 flex-1 flex flex-col">
                              <h3 className="text-[15px] font-extrabold text-[#0F172A] leading-snug group-hover:text-[#6D28D9] transition-colors line-clamp-2">
                                {post.title}
                              </h3>

                              {post.excerpt && (
                                <p className="text-xs text-slate-500 leading-relaxed line-clamp-2 mt-2 mb-4">
                                  {post.excerpt}
                                </p>
                              )}

                              <div className="mt-auto pt-3 border-t border-slate-100 flex items-center gap-2 text-[11px] font-semibold text-slate-400">
                                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span>{format(new Date(post.published_at || post.created_at), 'MMM d, yyyy')}</span>
                                <span>•</span>
                                <span>{estimateReadTime(post.content)} min read</span>
                              </div>
                            </div>
                          </Link>
                        </motion.article>
                      );
                    })}
                  </div>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="pt-4 flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="h-10 px-4 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 inline-flex items-center gap-1 hover:border-[#6D28D9]"
                      >
                        <ChevronLeft className="w-4 h-4" /> Prev
                      </button>
                      <span className="text-xs font-bold text-slate-500 px-3">
                        Page {currentPage} of {totalPages}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="h-10 px-4 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 inline-flex items-center gap-1 hover:border-[#6D28D9]"
                      >
                        Next <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* RIGHT SIDEBAR: Popular Reads + Newsletter Card + Store Picks */}
            <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-20">
              {/* Popular Reads Card */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-7 h-7 rounded-lg bg-[#F3EEFF] flex items-center justify-center text-[#6D28D9]">
                    <Flame className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-black text-[#0F172A]">Popular Reads</h3>
                </div>

                {popularReads.length > 0 ? (
                  <div className="divide-y divide-slate-100">
                    {popularReads.map((post) => (
                      <Link
                        key={post.id}
                        to={`/blog/${post.slug}`}
                        className="group flex items-center gap-3.5 py-3 first:pt-1 last:pb-1"
                      >
                        <div className="w-16 h-14 rounded-xl bg-slate-100 overflow-hidden shrink-0 border border-slate-100">
                          {post.featured_image ? (
                            <img
                              src={optimizeStoreImage(post.featured_image, 220)}
                              alt={post.alt_text || post.title}
                              loading="lazy"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-[#F3EEFF] text-[#6D28D9]">
                              <BookOpen className="w-5 h-5 opacity-40" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <h4 className="text-[13px] font-extrabold text-[#0F172A] group-hover:text-[#6D28D9] transition-colors line-clamp-2 leading-snug">
                            {post.title}
                          </h4>
                          <p className="text-[11px] font-semibold text-slate-400">
                            {estimateReadTime(post.content)} min read • {formatCompactViews(post.views)}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Top trending CEnT-S and IMAT articles will appear here once published.
                  </p>
                )}
              </div>

              {/* Get Study Updates in Your Inbox Card */}
              <div className="bg-gradient-to-br from-[#F3EEFF] via-[#EFE9FF] to-[#E8E0FF] border border-purple-200/80 rounded-2xl p-5 shadow-xs space-y-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white text-[#6D28D9] flex items-center justify-center shadow-xs shrink-0 mt-0.5">
                    <Mail className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-black text-[#0F172A] leading-snug">
                    Get Study Updates in Your Inbox
                  </h3>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  CEnT-S &amp; IMAT study tips, new 2027 books, mock releases and launch code{' '}
                  <span className="font-bold text-[#6D28D9]">LAUNCH20</span> straight to your email.
                </p>

                <form onSubmit={handleNewsletter} className="flex items-center gap-2 pt-1">
                  <input
                    type="email"
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="Enter your email address"
                    className="flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-white border border-purple-100 text-xs font-medium text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#6D28D9]"
                  />
                  <button
                    type="submit"
                    disabled={isSubscribing}
                    className="h-10 px-4 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-bold transition-colors shrink-0 disabled:opacity-50 shadow-sm"
                  >
                    {isSubscribing ? 'Saving...' : 'Subscribe'}
                  </button>
                </form>
              </div>

              {/* Compact Store Editions Quick Widget */}
              {featuredBooks.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ShoppingBag className="w-4 h-4 text-[#6D28D9]" />
                      <h3 className="text-sm font-black text-[#0F172A]">Top Store Editions</h3>
                    </div>
                    <Link to="/products" className="text-[11px] font-bold text-[#6D28D9] hover:underline">
                      View Store →
                    </Link>
                  </div>
                  <div className="space-y-2.5">
                    {featuredBooks.slice(0, 2).map((book) => (
                      <div
                        key={book.id}
                        className="flex items-center gap-3 p-2 rounded-xl border border-slate-100 hover:border-purple-200 transition-colors"
                      >
                        <Link to={`/${book.slug}`} className="w-11 h-14 rounded-lg bg-slate-100 overflow-hidden shrink-0">
                          {book.images?.[0] && (
                            <img
                              src={optimizeStoreImage(book.images[0], 160)}
                              alt={book.title}
                              className="w-full h-full object-cover"
                            />
                          )}
                        </Link>
                        <div className="min-w-0 flex-1">
                          <Link
                            to={`/${book.slug}`}
                            className="text-xs font-bold text-[#0F172A] hover:text-[#6D28D9] line-clamp-2 leading-snug"
                          >
                            {book.title}
                          </Link>
                          <div className="mt-1 flex items-center justify-between gap-2">
                            <span className="text-xs font-black text-[#6D28D9]">{formatPrice(book.price)}</span>
                            <button
                              type="button"
                              onClick={() => handleAddToCart(book)}
                              className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#F3EEFF] hover:bg-[#6D28D9] text-[#6D28D9] hover:text-white transition-colors"
                            >
                              + Add
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </aside>
          </div>

          {/* ── Connected Store Editions Shelf ── */}
          {featuredBooks.length > 0 && (
            <div className="pt-8 border-t border-slate-200/80 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-[#6D28D9] mb-1">
                    From the Book Store
                  </p>
                  <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#0F172A]">
                    Featured 2027 Study Editions &amp; Mock Packs
                  </h2>
                </div>
                <Link
                  to="/products"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6D28D9] hover:text-[#5B21B6]"
                >
                  View All Products <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
                {featuredBooks.map((p) => (
                  <BookCard
                    key={p.id}
                    product={p}
                    navigate={navigate}
                    addedId={addedId}
                    onAddToCart={handleAddToCart}
                  />
                ))}
              </div>
            </div>
          )}
        </section>
      </main>

      <StoreFooter />

      <CartOverlay
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        user={user}
        syncCart={syncCart}
        navigate={navigate}
      />
      <SocialProofToasts products={featuredBooks} />
    </div>
  );
}
