import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
    ShoppingCart,
    ChevronRight,
    ChevronLeft,
    X,
    Check,
    BookOpen,
    CheckCircle2,
    BarChart3,
    Target,
    ShieldCheck,
    Zap,
    Star,
    Play,
    Infinity as InfinityIcon,
    RefreshCw,
    Headphones,
    Award,
    Package,
    LogIn,
    ClipboardList,
    Heart,
    ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import CartOverlay from '@/components/store/CartOverlay';
import SocialProofToasts from '@/components/store/SocialProofToasts';
import GlobalPlusPassCallout from '@/components/store/GlobalPlusPassCallout';

import Layout from '@/components/Layout';
import StoreFooter from '@/components/store/StoreFooter';
import StoreHeader from '@/components/store/StoreHeader';
import StoreJournalStrip from '@/components/store/StoreJournalStrip';
import { BookCard } from '@/components/store/BookCard';
import { useCurrency } from '@/hooks/useCurrencyContext';
import SEOHead from '@/components/SEOHead';
import { StoreItemSkeleton, StoreMediaShimmer } from '@/components/SkeletonLoader';
import { optimizeStoreImage, buildCloudinarySrcSet } from '@/lib/imageOptimizer';

// ── Types ─────────────────────────────────────────────────
interface Product {
    id: string;
    title: string;
    slug: string;
    description: string | null;
    price: number;
    discount_price: number | null;
    type: 'digital' | 'physical';
    images: string[];
    category_id: string | null;
    is_active: boolean;
    stock_quantity: number;
    badge_label?: string | null;
    metadata?: Record<string, any> | null;
    avgRating?: number | null;
    reviewCount?: number;
}
interface Category { id: string; name: string; slug: string; }
interface Banner {
    id: string;
    title: string | null;
    subtitle: string | null;
    image_url: string;
    mobile_image_url?: string | null;
    link_url: string | null;
    badge_text: string | null;
    display_order: number;
}
interface HomeSection {
    id: string;
    title: string;
    subtitle: string | null;
    category_id: string | null;
    section_type: 'scroll' | 'grid' | 'hero_grid';
    display_order: number;
}

// ── Cart helpers ──────────────────────────────────────────
function getCart() {
    try { return JSON.parse(localStorage.getItem('italostudy_cart') || '[]'); } catch { return []; }
}

// ══════════════════════════════════════════════════════════
// STORE PAGE  (no Layout wrapper – fully self-contained)
// ══════════════════════════════════════════════════════════
export default function Store({ isMobileView: _isMobileView = false }: { isMobileView?: boolean }) {
    const navigate = useNavigate();
    const { user, session, syncCart } = useAuth() as any;

    const [products,   setProducts]   = useState<Product[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [banners,    setBanners]    = useState<Banner[]>([]);
    const [sections,   setSections]   = useState<HomeSection[]>([]);
    const [isLoading,  setIsLoading]  = useState(true);

    const [isCartOpen,           setIsCartOpen]           = useState(false);
    const [cartCount,            setCartCount]            = useState(0);
    const [addedId,              setAddedId]              = useState<string | null>(null);
    const [searchQuery,          setSearchQuery]          = useState('');
    const [activeCategoryFilter, setActiveCategoryFilter] = useState<string | null>(null);
    const [currentBanner,        setCurrentBanner]        = useState(0);
    const [isMobileMenuOpen,     setIsMobileMenuOpen]     = useState(false);
    const [recentlyViewed,       setRecentlyViewed]       = useState<Product[]>([]);
    const [isBannerPaused,       setIsBannerPaused]       = useState(false);
    const [loadedSlides,         setLoadedSlides]         = useState<Record<string, boolean>>({});
    const bannerDraggedRef = useRef(false);
    const touchStartRef = useRef<{ x: number; y: number } | null>(null);
    const sliderTrackRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const track = sliderTrackRef.current;
        if (!track || banners.length === 0) return;
        const imgs = track.querySelectorAll<HTMLImageElement>('img[data-slide-key]');
        const updates: Record<string, boolean> = {};
        imgs.forEach((img) => {
            const key = img.dataset.slideKey;
            if (key && img.complete && img.naturalWidth > 0) {
                updates[key] = true;
            }
        });
        if (Object.keys(updates).length > 0) {
            setLoadedSlides((prev) => ({ ...prev, ...updates }));
        }
    }, [banners, currentBanner]);



    // ── Auto-scroll announcement ticker (Not used but kept for logic)
    /*
    useEffect(() => {
        const t = setInterval(() => setAnnouncementOffset(o => o - 1), 30);
        return () => clearInterval(t);
    }, []);
    */

    // Auto-advance banner (pauses on hover/touch)
    useEffect(() => {
        if (banners.length < 2 || isBannerPaused) return;
        const t = setInterval(() => setCurrentBanner(c => (c + 1) % banners.length), 5000);
        return () => clearInterval(t);
    }, [banners.length, isBannerPaused]);

    // Cart count
    const refreshCartCount = useCallback(() => {
        setCartCount(getCart().reduce((s: number, i: any) => s + i.quantity, 0));
    }, []);
    useEffect(() => {
        refreshCartCount();
        window.addEventListener('cart-updated', refreshCartCount);
        return () => window.removeEventListener('cart-updated', refreshCartCount);
    }, [refreshCartCount]);

    useEffect(() => { fetchAll(); }, []);

    const fetchAll = async () => {
        setIsLoading(true);
        const [pR, cR, bR, sR, rR] = await Promise.all([
            (supabase.from('store_products' as any)     as any).select('*').eq('is_active', true).order('created_at', { ascending: false }),
            (supabase.from('store_categories' as any)   as any).select('*').order('name'),
            (supabase.from('store_banners' as any)      as any).select('*').eq('is_active', true).order('display_order'),
            (supabase.from('store_home_sections' as any)as any).select('*').eq('is_active', true).order('display_order'),
            (supabase.from('store_reviews' as any)      as any).select('product_id, rating').eq('is_approved', true)
        ]);

        const reviewData = (rR.data as any) || [];
        const productData = (pR.data as any) || [];
        
        const productsWithRatings = productData.map((p: any) => {
            const pReviews = reviewData.filter((r: any) => r.product_id === p.id);
            const avgRating = pReviews.length > 0 
                ? (pReviews.reduce((sum: number, r: any) => sum + r.rating, 0) / pReviews.length)
                : null;
            return { ...p, avgRating, reviewCount: pReviews.length };
        });

        const freshBanners = ((bR.data as any) || []) as Banner[];
        setProducts   (productsWithRatings);
        setCategories ((cR.data as any) || []);
        setBanners    (freshBanners);
        setCurrentBanner(c => (freshBanners.length > 0 ? c % freshBanners.length : 0));
        setSections   ((sR.data as any) || []);
        setIsLoading(false);
        
        // Fetch recently viewed
        const viewedIds = JSON.parse(localStorage.getItem('italostudy_recently_viewed') || '[]');
        if (viewedIds.length > 0) {
            const { data: rvData } = await (supabase.from('store_products' as any) as any)
                .select('*')
                .in('id', viewedIds)
                .eq('is_active', true);
            if (rvData) {
                const sorted = rvData.sort((a: any, b: any) => viewedIds.indexOf(a.id) - viewedIds.indexOf(b.id));
                setRecentlyViewed(sorted as any);
            }
        }
    };

    const handleAddToCart = (product: Product, e: React.MouseEvent) => {
        e.stopPropagation();
        
        const maxStock = (!product.stock_quantity && product.stock_quantity !== 0) ? 999 : Number(product.stock_quantity);
        if (maxStock < 1) {
            toast.error('Product is out of stock');
            return;
        }
        
        const cart = getCart();
        const existing = cart.find((i: any) => i.id === product.id);
        const updated = [...cart];
        
        if (existing) {
            const idx = updated.findIndex((i: any) => i.id === product.id);
            if (updated[idx].quantity >= maxStock) {
                toast.error(`Only ${maxStock} in stock available`);
                return;
            }
            updated[idx].quantity += 1;
        } else {
            updated.push({ 
                id: product.id, 
                title: product.title, 
                price: product.price, 
                image: product.images?.[0] || '', 
                quantity: 1, 
                type: product.type 
            });
        }

        if (user) {
            syncCart(updated);
        } else {
            localStorage.setItem('italostudy_cart', JSON.stringify(updated));
            window.dispatchEvent(new Event('cart-updated'));
        }

        setAddedId(product.id);
        setTimeout(() => setAddedId(null), 1500);
    };

    const filteredProducts = products.filter(p => {
        const q = searchQuery.toLowerCase();
        return (!q || p.title.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q))
            && (!activeCategoryFilter || p.category_id === activeCategoryFilter);
    });
    const isSearching = !!searchQuery || !!activeCategoryFilter;
    const productsForSection = (s: HomeSection) =>
        s.category_id ? products.filter(p => p.category_id === s.category_id) : products;

    const categoryNameMap = categories.reduce<Record<string, string>>((acc, c) => {
        acc[c.id] = c.name;
        return acc;
    }, {});

    const scrollToCatalogue = () => {
        document.getElementById('store-catalogue')?.scrollIntoView({ behavior: 'smooth' });
    };

    const previewTargetSlug = products[0]?.slug ? `/${products[0].slug}` : '/products';

    const handleBannerNavigate = (url: string | null) => {
        if (!url) return;
        const trimmed = url.trim();
        if (!trimmed) return;
        if (/^https?:\/\//i.test(trimmed)) {
            window.open(trimmed, '_blank', 'noopener,noreferrer');
        } else {
            navigate(trimmed.startsWith('/') ? trimmed : `/${trimmed}`);
        }
    };

    return (
        <Layout showHeader={false} showFooter={false} showAnnouncement={false}>
            <SEOHead 
                title="ItaloStudy Store | Official CEnT-S & IMAT 2027 Books, PDFs & Mock Tests"
                description="Official ItaloStudy Store for CEnT-S 2027 Theory Textbooks (6 subjects, 707 pages), 20-mock Pulse & International test bundles, and IMAT study kits with instant digital access."
                canonicalUrl="https://store.italostudy.com/"
                keywords={['cent-s 2027 books', 'cent-s mock test book', 'imat 2027 preparation books', 'cisia english test science books', 'italostudy store']}
                faqs={[
                    {
                        question: 'What study materials are available in the ItaloStudy Store?',
                        answer: 'ItaloStudy Store offers official English-language CEnT-S 2027 Theory Textbooks across all 6 CISIA subjects, 20-mock Pulse & International test series, and IMAT 2027 preparation books.'
                    },
                    {
                        question: 'How do I receive digital books and mock packs after purchase?',
                        answer: 'Digital editions unlock immediately inside My Orders on store.italostudy.com with online reading and personally licensed watermarked PDF download.'
                    }
                ]}
                schemas={products.length > 0 ? [{
                    '@context': 'https://schema.org',
                    '@type': 'ItemList',
                    name: 'ItaloStudy Store Featured Study Resources',
                    numberOfItems: products.length,
                    itemListElement: products.slice(0, 20).map((p, idx) => ({
                        '@type': 'ListItem',
                        position: idx + 1,
                        url: `https://store.italostudy.com/${String(p.slug || '').trim()}`,
                        name: p.title,
                    }))
                }] : []}
            />
            <div className="min-h-screen bg-[#F8F7FC] text-[#0F172A] font-sans flex flex-col overflow-x-clip">

                        <StoreHeader 
                            user={user} 
                            session={session} 
                            cartCount={cartCount} 
                            isCartOpen={isCartOpen} 
                            setIsCartOpen={setIsCartOpen} 
                            navigate={navigate} 
                            searchQuery={searchQuery}
                            setSearchQuery={setSearchQuery}
                            setIsMobileMenuOpen={setIsMobileMenuOpen}
                        />

                        {/* ── Hero Slider / Loading Placeholder / Default Mock Showcase ── */}
                        {!isSearching && (
                            banners.length > 0 ? (
                                <section
                                    className="relative w-full overflow-hidden bg-[#150A36] select-none group/slider"
                                    onMouseEnter={() => setIsBannerPaused(true)}
                                    onMouseLeave={() => setIsBannerPaused(false)}
                                    onTouchStart={(e) => {
                                        setIsBannerPaused(true);
                                        bannerDraggedRef.current = false;
                                        const t = e.touches[0];
                                        touchStartRef.current = { x: t.clientX, y: t.clientY };
                                    }}
                                    onTouchEnd={(e) => {
                                        setIsBannerPaused(false);
                                        const start = touchStartRef.current;
                                        touchStartRef.current = null;
                                        if (!start || banners.length < 2) return;
                                        const t = e.changedTouches[0];
                                        const dx = t.clientX - start.x;
                                        const dy = t.clientY - start.y;
                                        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
                                            bannerDraggedRef.current = true;
                                            if (dx < 0) {
                                                setCurrentBanner(c => (c + 1) % banners.length);
                                            } else {
                                                setCurrentBanner(c => (c - 1 + banners.length) % banners.length);
                                            }
                                            window.setTimeout(() => {
                                                bannerDraggedRef.current = false;
                                            }, 120);
                                        }
                                    }}
                                >
                                    {/* Locked aspect stage prevents height jump / flash / collapse during slide transitions */}
                                    <div
                                        ref={sliderTrackRef}
                                        className={cn(
                                            'flex w-full touch-pan-y transition-transform duration-500 ease-out will-change-transform',
                                            banners.some(b => !!b.mobile_image_url)
                                                ? 'aspect-[4/3] sm:aspect-[16/8] md:aspect-[16/5]'
                                                : 'aspect-[16/7] sm:aspect-[16/6] md:aspect-[16/5]'
                                        )}
                                        style={{ transform: `translateX(-${currentBanner * 100}%)` }}
                                    >
                                        {banners.map((banner, idx) => {
                                            const slideKey = banner.id || String(idx);
                                            const isSlideLoaded = !!loadedSlides[slideKey];
                                            return (
                                                <div
                                                    key={slideKey}
                                                    onClick={() => {
                                                        if (bannerDraggedRef.current) return;
                                                        handleBannerNavigate(banner.link_url);
                                                    }}
                                                    className={cn(
                                                        'relative w-full h-full shrink-0 bg-[#FAF8FF]',
                                                        banner.link_url && 'cursor-pointer'
                                                    )}
                                                >
                                                    {!isSlideLoaded && (
                                                        <StoreMediaShimmer
                                                            className="absolute inset-0 h-full z-[1]"
                                                            logoClassName="w-20 h-20 sm:w-28 sm:h-28"
                                                        />
                                                    )}
                                                    <picture className="block w-full h-full">
                                                        {banner.mobile_image_url && (
                                                            <source
                                                                media="(max-width: 767px)"
                                                                srcSet={
                                                                    buildCloudinarySrcSet(banner.mobile_image_url, [1080, 1600], 'auto:best') ||
                                                                    optimizeStoreImage(banner.mobile_image_url, 1440, 'auto:best')
                                                                }
                                                                sizes="100vw"
                                                            />
                                                        )}
                                                        <img
                                                            data-slide-key={slideKey}
                                                            src={optimizeStoreImage(banner.image_url, 2400, 'auto:best')}
                                                            srcSet={buildCloudinarySrcSet(banner.image_url, [1280, 1920, 2560], 'auto:best')}
                                                            sizes="100vw"
                                                            alt={banner.title || 'Featured Store Banner'}
                                                            loading={idx === currentBanner ? 'eager' : 'lazy'}
                                                            decoding="async"
                                                            draggable={false}
                                                            onLoad={() => setLoadedSlides((prev) => (prev[slideKey] ? prev : { ...prev, [slideKey]: true }))}
                                                            onError={() => setLoadedSlides((prev) => (prev[slideKey] ? prev : { ...prev, [slideKey]: true }))}
                                                            className={cn(
                                                                'w-full h-full object-cover object-center block transition-opacity duration-300',
                                                                isSlideLoaded ? 'opacity-100' : 'opacity-0'
                                                            )}
                                                        />
                                                    </picture>

                                                    {(banner.title || banner.subtitle || banner.badge_text) && (
                                                        <div className="absolute inset-0 z-[2] bg-gradient-to-t from-[#120C2C]/90 via-[#120C2C]/35 to-transparent flex flex-col justify-end pb-11 sm:pb-14 pt-6 px-4 sm:px-6 lg:px-8 xl:px-10 pointer-events-none">
                                                            <div className="max-w-[92rem] mx-auto w-full space-y-2">
                                                                {banner.badge_text && (
                                                                    <span className="inline-block px-3 py-1 rounded-full bg-white/15 border border-white/25 backdrop-blur-md text-[10px] font-bold uppercase tracking-widest text-white">
                                                                        {banner.badge_text}
                                                                    </span>
                                                                )}
                                                                {banner.title && (
                                                                    <h1 className="text-xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight max-w-2xl drop-shadow-lg">
                                                                        {banner.title}
                                                                    </h1>
                                                                )}
                                                                {banner.subtitle && (
                                                                    <p className="text-xs sm:text-base text-purple-100/95 max-w-xl">
                                                                        {banner.subtitle}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {banners.length > 1 && (
                                        <>
                                            <button
                                                type="button"
                                                aria-label="Previous banner"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setCurrentBanner(c => (c - 1 + banners.length) % banners.length);
                                                }}
                                                className="hidden sm:flex absolute left-3 lg:left-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-lg items-center justify-center opacity-0 group-hover/slider:opacity-100 transition-opacity"
                                            >
                                                <ChevronLeft className="w-5 h-5" />
                                            </button>
                                            <button
                                                type="button"
                                                aria-label="Next banner"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setCurrentBanner(c => (c + 1) % banners.length);
                                                }}
                                                className="hidden sm:flex absolute right-3 lg:right-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-lg items-center justify-center opacity-0 group-hover/slider:opacity-100 transition-opacity"
                                            >
                                                <ChevronRight className="w-5 h-5" />
                                            </button>
                                            <div className="absolute bottom-8 sm:bottom-11 left-1/2 -translate-x-1/2 flex gap-2 z-10">
                                                {banners.map((b, i) => (
                                                    <button
                                                        type="button"
                                                        aria-label={`Slide ${i + 1}`}
                                                        key={b.id || i}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setCurrentBanner(i);
                                                        }}
                                                        className={cn(
                                                            'h-2 rounded-full transition-all shadow-sm',
                                                            i === currentBanner ? 'bg-white w-7' : 'bg-white/45 w-2 hover:bg-white/75'
                                                        )}
                                                    />
                                                ))}
                                            </div>
                                        </>
                                    )}
                                </section>
                            ) : isLoading ? (
                                <section aria-label="Loading featured banners" className="w-full aspect-[4/3] sm:aspect-[16/8] md:aspect-[16/5] overflow-hidden">
                                    <StoreMediaShimmer className="h-full" logoClassName="w-20 h-20 sm:w-28 sm:h-28" />
                                </section>
                            ) : (
                                <section className="relative overflow-hidden bg-gradient-to-br from-[#120C2C] via-[#271856] to-[#5627B0] text-white">
                                    {/* Ambient violet glow & subtle ring */}
                                    <div className="pointer-events-none absolute -top-24 right-[12%] w-[460px] h-[460px] rounded-full bg-[#8B5CF6]/30 blur-3xl" />
                                    <div className="pointer-events-none absolute bottom-0 left-[5%] w-[340px] h-[340px] rounded-full bg-[#4C1D95]/30 blur-3xl" />
                                    <div className="pointer-events-none hidden lg:block absolute top-1/2 right-[20%] -translate-y-1/2 w-[360px] h-[160px] rounded-[100%] border border-purple-200/20 -rotate-12" />

                                    <div className="max-w-[92rem] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 pt-8 pb-16 sm:pt-12 sm:pb-20 relative z-10">
                                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
                                            {/* Left Column */}
                                            <div className="lg:col-span-6 space-y-5">
                                                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 backdrop-blur-md text-xs font-medium text-white/95">
                                                    <BookOpen className="w-3.5 h-3.5 text-purple-200" />
                                                    <span>italostudy Book Store</span>
                                                </div>

                                                <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08]">
                                                    CEnT-S <span className="text-[#FBBF24]">Mock</span> Test Series
                                                </h1>

                                                <p className="text-sm sm:text-base text-purple-100/90 leading-relaxed max-w-lg">
                                                    Exam-like practice, detailed solutions, and real CEnT-S level questions — all in one place.
                                                </p>

                                                {/* 3 Feature Icons */}
                                                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1 text-xs sm:text-[13px] font-medium text-white/95">
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-7 h-7 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center">
                                                            <CheckCircle2 className="w-3.5 h-3.5 text-purple-200" />
                                                        </span>
                                                        <span className="leading-tight">Full-Length<br className="hidden sm:inline" /> Mock Tests</span>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-7 h-7 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center">
                                                            <BarChart3 className="w-3.5 h-3.5 text-purple-200" />
                                                        </span>
                                                        <span className="leading-tight">Detailed<br className="hidden sm:inline" /> Solutions</span>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-7 h-7 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center">
                                                            <Target className="w-3.5 h-3.5 text-purple-200" />
                                                        </span>
                                                        <span className="leading-tight">CEnT-S<br className="hidden sm:inline" /> Aligned</span>
                                                    </div>
                                                </div>

                                                {/* CTA Buttons */}
                                                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                                                    <button
                                                        type="button"
                                                        onClick={scrollToCatalogue}
                                                        className="h-11 px-6 rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] hover:brightness-110 text-white text-sm font-semibold shadow-[0_12px_28px_-6px_rgba(139,92,246,0.75)] flex items-center gap-2 transition-all active:scale-[0.98]"
                                                    >
                                                        <ShoppingCart className="w-4 h-4" />
                                                        <span>Explore Mock Series</span>
                                                        <ArrowRight className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => navigate(previewTargetSlug)}
                                                        className="h-11 px-6 rounded-full bg-white/10 hover:bg-white/15 border border-white/25 text-white text-sm font-semibold backdrop-blur-md flex items-center gap-2 transition-all"
                                                    >
                                                        <Play className="w-3.5 h-3.5 fill-white" />
                                                        <span>Preview Sample</span>
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Right Column: Overlapping 3D Book Mockup Display */}
                                            <div className="lg:col-span-6 flex items-center justify-center lg:justify-end relative pt-2 lg:pt-0">
                                                <div className="relative flex items-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => navigate(products[0]?.slug ? `/${products[0].slug}` : '/products')}
                                                        className="group relative z-20 w-44 sm:w-52 aspect-[3/4.05] rounded-xl bg-gradient-to-br from-[#6D28D9] via-[#5B21B6] to-[#3B0764] p-4 text-left shadow-[0_28px_60px_-10px_rgba(0,0,0,0.65)] border-r-[8px] border-r-slate-100 ring-1 ring-white/25 -rotate-3 hover:rotate-0 hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between overflow-hidden"
                                                    >
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="text-xs font-extrabold tracking-tight text-white">italostudy</span>
                                                            <span className="px-1.5 py-0.5 rounded bg-white/15 border border-white/25 text-[8px] font-bold uppercase tracking-wider text-white">
                                                                Official Mock
                                                            </span>
                                                        </div>

                                                        <div className="space-y-1 my-auto">
                                                            <span className="text-[9px] font-bold uppercase tracking-widest text-pink-300 block">
                                                                Pulse Mock
                                                            </span>
                                                            <div className="text-5xl font-black tracking-tighter text-white leading-none">
                                                                01
                                                            </div>
                                                            <svg viewBox="0 0 140 24" className="w-full h-5 text-pink-400" fill="none">
                                                                <path
                                                                    d="M0 12 H45 L53 4 L62 21 L71 7 L78 15 L85 12 H140"
                                                                    stroke="currentColor"
                                                                    strokeWidth="2.2"
                                                                    strokeLinecap="round"
                                                                    strokeLinejoin="round"
                                                                />
                                                            </svg>
                                                            <p className="text-sm font-bold text-white leading-tight pt-1">
                                                                {products[0]?.title ? products[0].title.slice(0, 26) : 'Warm-Up Test'}
                                                            </p>
                                                            <p className="text-[8.5px] text-purple-200/85">
                                                                55 questions · Answer key · Step-by-step solutions
                                                            </p>
                                                        </div>

                                                        <div className="pt-2 border-t border-white/15 flex items-center justify-between text-[7.5px] uppercase tracking-wider text-purple-200/90">
                                                            <span>CEnT-S Pulse Series</span>
                                                            <span>italostudy.com</span>
                                                        </div>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => navigate(products[1]?.slug ? `/${products[1].slug}` : '/products')}
                                                        className="group relative z-10 -ml-8 mt-6 w-40 sm:w-48 aspect-[3/4.05] rounded-xl bg-gradient-to-br from-[#0D9488] via-[#115E59] to-[#134E4A] p-4 text-left shadow-[0_24px_50px_-12px_rgba(0,0,0,0.65)] border-r-[7px] border-r-slate-100 ring-1 ring-white/20 rotate-3 hover:rotate-0 hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between overflow-hidden"
                                                    >
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="text-xs font-extrabold tracking-tight text-white">italostudy</span>
                                                            <span className="px-1.5 py-0.5 rounded bg-white/15 border border-white/25 text-[7.5px] font-bold uppercase tracking-wider text-white">
                                                                Official Mock
                                                            </span>
                                                        </div>

                                                        <div className="space-y-1 my-auto">
                                                            <span className="text-[8.5px] font-bold uppercase tracking-widest text-teal-200 block">
                                                                International Mock
                                                            </span>
                                                            <div className="text-4xl sm:text-5xl font-black tracking-tighter text-white leading-none">
                                                                01
                                                            </div>
                                                            <p className="text-xs sm:text-sm font-bold text-white leading-tight pt-2">
                                                                {products[1]?.title ? products[1].title.slice(0, 26) : 'Mock Test 1'}
                                                            </p>
                                                            <p className="text-[8px] text-teal-100/80">
                                                                55 questions · Answer key · Detailed solutions
                                                            </p>
                                                        </div>

                                                        <div className="pt-2 border-t border-white/15 text-[7px] uppercase tracking-wider text-teal-100/85">
                                                            CEnT-S International Series
                                                        </div>
                                                    </button>

                                                    <div className="hidden xl:flex flex-col items-center ml-4 text-purple-200/90 select-none">
                                                        <span className="font-serif italic text-sm leading-snug text-center -rotate-6">
                                                            Practice<br />Smarter for<br />CEnT-S
                                                        </span>
                                                        <svg width="36" height="28" viewBox="0 0 36 28" fill="none" className="mt-1 text-purple-200/80">
                                                            <path d="M28 4C24 16 14 22 4 21" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                                                            <path d="M9 17L4 21L9 25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                                        </svg>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </section>
                            )
                        )}

                        {/* ── Floating Proof Strip Overlapping Bottom of Hero ── */}
                        {!isSearching && (
                            <div className="max-w-[82rem] mx-auto w-full px-4 sm:px-6 lg:px-8 -mt-6 sm:-mt-8 relative z-20">
                                <div className="bg-white rounded-2xl shadow-[0_18px_45px_-14px_rgba(30,27,75,0.16)] border border-purple-100/90 px-4 sm:px-6 py-3.5 sm:py-4 grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-0 lg:divide-x lg:divide-slate-200/80">
                                    {/* Item 1: Students */}
                                    <div className="flex items-center gap-2.5 sm:gap-3 lg:pr-4">
                                        <div className="flex -space-x-2 shrink-0">
                                            {['bg-purple-600', 'bg-indigo-600', 'bg-teal-600', 'bg-amber-500'].map((bg, idx) => (
                                                <span
                                                    key={idx}
                                                    className={cn(
                                                        'w-6 h-6 sm:w-7 sm:h-7 rounded-full border-2 border-white flex items-center justify-center text-[9.5px] sm:text-[10px] font-bold text-white shadow-sm',
                                                        bg
                                                    )}
                                                >
                                                    {['A', 'S', 'M', 'L'][idx]}
                                                </span>
                                            ))}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-[#0F172A] leading-tight">12,000+ students</p>
                                            <p className="text-[11px] text-slate-500 leading-tight truncate">preparing with italostudy</p>
                                        </div>
                                    </div>

                                    {/* Item 2: Trustpilot Rating */}
                                    <div className="flex items-center gap-3 lg:px-6">
                                        <div className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                                            <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-[#0F172A] leading-tight">4.8/5</p>
                                            <p className="text-[11px] text-slate-500 leading-tight">on Trustpilot</p>
                                        </div>
                                    </div>

                                    {/* Item 3: Secure Payment */}
                                    <div className="flex items-center gap-3 lg:px-6">
                                        <div className="w-8 h-8 rounded-xl bg-purple-50 flex items-center justify-center shrink-0">
                                            <ShieldCheck className="w-4 h-4 text-[#6D28D9]" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-[#0F172A] leading-tight">Secure Payment</p>
                                            <p className="text-[11px] text-slate-500 leading-tight">INR · EUR · USD</p>
                                        </div>
                                    </div>

                                    {/* Item 4: Instant Access */}
                                    <div className="flex items-center gap-3 lg:pl-6">
                                        <div className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                                            <Zap className="w-4 h-4 text-amber-500 fill-amber-500" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-[#0F172A] leading-tight">Instant Access</p>
                                            <p className="text-[11px] text-slate-500 leading-tight">Start practising in seconds</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ─── Page Body ───────────────────────────────────── */}
                        <main id="store-catalogue" className="flex-1 max-w-[92rem] mx-auto w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-8 sm:py-10 space-y-12">
                            {!isSearching && (
                                <GlobalPlusPassCallout
                                    variant="banner"
                                    subtitle="Need multiple books? Get all Store books, video courses, and 1-year Pro mocks in one pass."
                                />
                            )}

                            {/* ── Search / Category Filter View ─────────────── */}
                            {isSearching && (
                                <section className="space-y-6">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-200/80">
                                        <div className="flex items-center gap-3 flex-wrap">
                                            <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
                                                {activeCategoryFilter
                                                    ? categoryNameMap[activeCategoryFilter] || 'Filtered Series'
                                                    : 'Search Results'}
                                            </h2>
                                            <span className="text-xs font-semibold text-slate-500">
                                                ({filteredProducts.length} items)
                                            </span>
                                            {searchQuery && (
                                                <span className="text-sm text-slate-500">
                                                    for &ldquo;<span className="text-[#6D28D9] font-semibold">{searchQuery}</span>&rdquo;
                                                </span>
                                            )}
                                        </div>

                                        {/* Quick category pills even while filtering */}
                                        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                                            <button
                                                type="button"
                                                onClick={() => { setSearchQuery(''); setActiveCategoryFilter(null); }}
                                                className="shrink-0 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 hover:border-purple-300 text-xs font-semibold text-slate-700 transition-colors"
                                            >
                                                All Products
                                            </button>
                                            {categories.map(cat => (
                                                <button
                                                    type="button"
                                                    key={cat.id}
                                                    onClick={() => setActiveCategoryFilter(cat.id === activeCategoryFilter ? null : cat.id)}
                                                    className={cn(
                                                        "shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all",
                                                        activeCategoryFilter === cat.id
                                                            ? "bg-[#7C3AED] text-white shadow-sm"
                                                            : "bg-white border border-slate-200 text-slate-600 hover:border-purple-300"
                                                    )}
                                                >
                                                    {cat.name}
                                                </button>
                                            ))}
                                            <button
                                                type="button"
                                                onClick={() => { setSearchQuery(''); setActiveCategoryFilter(null); }}
                                                className="shrink-0 text-xs font-semibold text-rose-500 hover:text-rose-600 flex items-center gap-1 ml-1"
                                            >
                                                <X className="w-3.5 h-3.5" /> Clear
                                            </button>
                                        </div>
                                    </div>
                                    <ProductGrid
                                        products={filteredProducts}
                                        isLoading={isLoading}
                                        navigate={navigate}
                                        addedId={addedId}
                                        onAddToCart={handleAddToCart}
                                        categoryNameMap={categoryNameMap}
                                    />
                                </section>
                            )}

                            {/* ── Main Storefront Showcase with Pill Filter Header ── */}
                            {!isSearching && (
                                <>
                                    {/* Primary Section Header with Right-Aligned Filter Pills */}
                                    <section className="space-y-6">
                                        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                                            <div>
                                                <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight">
                                                    Latest Study Books &amp; Mock Packs
                                                </h2>
                                                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                                                    Exam-aligned textbooks, complete bundles &amp; practice series — newest releases first
                                                </p>
                                            </div>

                                            {/* Category Pill Bar */}
                                            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 md:pb-0">
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveCategoryFilter(null)}
                                                    className={cn(
                                                        "shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold transition-all",
                                                        !activeCategoryFilter
                                                            ? "bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white shadow-sm shadow-purple-500/25"
                                                            : "bg-white border border-slate-200 text-slate-600 hover:border-purple-300"
                                                    )}
                                                >
                                                    All Products
                                                </button>
                                                {categories.map(cat => (
                                                    <button
                                                        type="button"
                                                        key={cat.id}
                                                        onClick={() => setActiveCategoryFilter(cat.id === activeCategoryFilter ? null : cat.id)}
                                                        className={cn(
                                                            "shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap",
                                                            activeCategoryFilter === cat.id
                                                                ? "bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white shadow-sm shadow-purple-500/25"
                                                                : "bg-white border border-slate-200 text-slate-600 hover:border-purple-300"
                                                        )}
                                                    >
                                                        {cat.name}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <ProductGrid
                                            products={products.slice(0, 10)}
                                            isLoading={isLoading}
                                            navigate={navigate}
                                            addedId={addedId}
                                            onAddToCart={handleAddToCart}
                                            categoryNameMap={categoryNameMap}
                                        />

                                        {!isLoading && products.length > 10 && (
                                            <div className="pt-2 flex justify-center">
                                                <Link
                                                    to="/products"
                                                    className="group relative inline-flex items-center gap-3 px-7 py-3.5 rounded-full bg-white border border-purple-200/90 hover:border-[#7C3AED] text-sm font-bold text-[#0F172A] shadow-[0_8px_24px_-10px_rgba(109,40,217,0.22)] hover:shadow-[0_14px_32px_-10px_rgba(109,40,217,0.34)] transition-all duration-300"
                                                >
                                                    <span className="w-7 h-7 rounded-full bg-[#F3EEFF] text-[#6D28D9] flex items-center justify-center group-hover:bg-[#6D28D9] group-hover:text-white transition-colors">
                                                        <BookOpen className="w-3.5 h-3.5" />
                                                    </span>
                                                    <span>View More Books &amp; Mocks</span>
                                                    <span className="px-2 py-0.5 rounded-full bg-[#F3EEFF] text-[#6D28D9] text-[11px] font-bold tabular-nums">
                                                        +{products.length - 10}
                                                    </span>
                                                    <ArrowRight className="w-4 h-4 text-[#6D28D9] group-hover:translate-x-1 transition-transform" />
                                                </Link>
                                            </div>
                                        )}
                                    </section>

                                    {/* Additional Dynamic Admin Sections (if configured beyond All Products) */}
                                    {sections.length > 0 && sections.map(section => {
                                        const sectionProds = productsForSection(section);
                                        if (!sectionProds.length && !isLoading) return null;
                                        return (
                                            <section key={section.id} className="space-y-5">
                                                <SectionHeader
                                                    title={section.title}
                                                    subtitle={section.subtitle || undefined}
                                                    onViewAll={() =>
                                                        section.category_id
                                                            ? setActiveCategoryFilter(section.category_id)
                                                            : navigate('/products')
                                                    }
                                                />
                                                {section.section_type === 'scroll' && (
                                                    <HorizontalScrollRow
                                                        products={sectionProds}
                                                        isLoading={isLoading}
                                                        navigate={navigate}
                                                        addedId={addedId}
                                                        onAddToCart={handleAddToCart}
                                                        categoryNameMap={categoryNameMap}
                                                    />
                                                )}
                                                {section.section_type === 'grid' && (
                                                    <ProductGrid
                                                        products={sectionProds}
                                                        isLoading={isLoading}
                                                        navigate={navigate}
                                                        addedId={addedId}
                                                        onAddToCart={handleAddToCart}
                                                        categoryNameMap={categoryNameMap}
                                                    />
                                                )}
                                                {section.section_type === 'hero_grid' && (
                                                    <HeroGrid
                                                        products={sectionProds}
                                                        isLoading={isLoading}
                                                        navigate={navigate}
                                                        addedId={addedId}
                                                        onAddToCart={handleAddToCart}
                                                        categoryNameMap={categoryNameMap}
                                                    />
                                                )}
                                            </section>
                                        );
                                    })}
                                </>
                            )}

                            {/* ── Recently Viewed ───────────────────────────── */}
                            {!isSearching && recentlyViewed.length > 0 && (
                                <section className="space-y-5 pt-4 border-t border-slate-200/70">
                                    <SectionHeader title="Recently Viewed" />
                                    <HorizontalScrollRow
                                        products={recentlyViewed}
                                        navigate={navigate}
                                        addedId={addedId}
                                        onAddToCart={handleAddToCart}
                                        categoryNameMap={categoryNameMap}
                                    />
                                </section>
                            )}

                            {/* ── Bottom 5-Item Guarantee Bar (matching mockup) ── */}
                            {!isSearching && (
                                <section className="bg-white border border-purple-100 rounded-2xl shadow-sm px-5 py-4 sm:py-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                                    {[
                                        { icon: InfinityIcon, title: 'One-Time Purchase', desc: 'No recurring charges' },
                                        { icon: ShieldCheck, title: 'Lifetime Access', desc: 'Access anytime, anywhere' },
                                        { icon: RefreshCw, title: 'Regular Updates', desc: 'New mocks & improvements' },
                                        { icon: Headphones, title: 'Student Support', desc: 'Get help whenever you need' },
                                        { icon: Award, title: 'Trusted by', desc: '12,000+ aspirants' },
                                    ].map((item, i) => (
                                        <div key={i} className="flex items-center gap-3">
                                            <div className="w-9 h-9 rounded-full bg-purple-50 border border-purple-100 flex items-center justify-center text-[#6D28D9] shrink-0">
                                                <item.icon className="w-4 h-4" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-xs font-bold text-[#0F172A] leading-tight">{item.title}</p>
                                                <p className="text-[11px] text-slate-500 leading-tight mt-0.5 truncate">{item.desc}</p>
                                            </div>
                                        </div>
                                    ))}
                                </section>
                            )}

                            {/* ── Editorial Store Journal Teaser ───────────── */}
                            {!isSearching && <StoreJournalStrip />}
                        </main>

                        {/* ─── Footer ──────────────────────────────────────── */}
                        <StoreFooter />

                        {/* ─── Mobile menu ─────────────────────────────────── */}
                        <AnimatePresence>
                            {isMobileMenuOpen && (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    className="fixed inset-0 z-[10000] bg-slate-900/50 backdrop-blur-sm"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                >
                                    <motion.div
                                        initial={{ x: '100%' }}
                                        animate={{ x: 0 }}
                                        exit={{ x: '100%' }}
                                        transition={{ type: 'spring', damping: 28, stiffness: 260 }}
                                        className="absolute right-0 top-0 bottom-0 w-72 bg-white shadow-2xl p-6 space-y-5 overflow-y-auto"
                                        onClick={e => e.stopPropagation()}
                                    >
                                        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                                            <span className="font-bold text-base text-[#0F172A]">Book Store</span>
                                            <button
                                                type="button"
                                                onClick={() => setIsMobileMenuOpen(false)}
                                                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        </div>

                                        <div className="space-y-1">
                                            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 px-2 mb-2">
                                                Book Store
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => { navigate('/'); setIsMobileMenuOpen(false); }}
                                                className="w-full text-left px-3 py-2.5 rounded-xl font-semibold text-sm text-slate-700 hover:bg-purple-50 hover:text-[#6D28D9] transition-colors flex items-center gap-3"
                                            >
                                                <BookOpen className="w-4 h-4 text-[#6D28D9]" /> Book Store
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => { navigate('/products'); setIsMobileMenuOpen(false); }}
                                                className="w-full text-left px-3 py-2.5 rounded-xl font-semibold text-sm text-slate-700 hover:bg-purple-50 hover:text-[#6D28D9] transition-colors flex items-center gap-3"
                                            >
                                                <Package className="w-4 h-4 text-[#6D28D9]" /> All Products
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => { navigate('/wishlist'); setIsMobileMenuOpen(false); }}
                                                className="w-full text-left px-3 py-2.5 rounded-xl font-semibold text-sm text-slate-700 hover:bg-purple-50 hover:text-rose-600 transition-colors flex items-center gap-3"
                                            >
                                                <Heart className="w-4 h-4 text-rose-500" /> Wishlist
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => { navigate('/orders'); setIsMobileMenuOpen(false); }}
                                                className="w-full text-left px-3 py-2.5 rounded-xl font-semibold text-sm text-slate-700 hover:bg-purple-50 hover:text-[#6D28D9] transition-colors flex items-center gap-3"
                                            >
                                                <ClipboardList className="w-4 h-4 text-[#6D28D9]" /> My Orders
                                            </button>
                                        </div>

                                        <div className="space-y-1 pt-3 border-t border-slate-100">
                                            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 px-2 mb-2">
                                                Study Portal
                                            </p>
                                            <a
                                                href={
                                                    user && session
                                                        ? `https://app.italostudy.com/#access_token=${session.access_token}&refresh_token=${session.refresh_token}&type=signup`
                                                        : 'https://app.italostudy.com'
                                                }
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="w-full px-3 py-2.5 rounded-xl font-semibold text-sm text-slate-700 hover:bg-purple-50 hover:text-[#6D28D9] transition-colors flex items-center gap-3"
                                            >
                                                <Zap className="w-4 h-4 text-[#6D28D9]" /> ItaloStudy Prep
                                            </a>
                                            <a
                                                href="https://italostudy.com/resources"
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="w-full px-3 py-2.5 rounded-xl font-semibold text-sm text-slate-700 hover:bg-purple-50 hover:text-[#6D28D9] transition-colors flex items-center gap-3"
                                            >
                                                <BookOpen className="w-4 h-4 text-[#6D28D9]" /> Free Resources
                                            </a>
                                        </div>

                                        {!isLoading && categories.length > 0 && (
                                            <div className="space-y-1 pt-3 border-t border-slate-100">
                                                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 px-2 mb-2">
                                                    Categories
                                                </p>
                                                {categories.map(cat => (
                                                    <button
                                                        type="button"
                                                        key={cat.id}
                                                        onClick={() => { setActiveCategoryFilter(cat.id); setIsMobileMenuOpen(false); }}
                                                        className="w-full text-left px-3 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-purple-50 hover:text-[#6D28D9] transition-colors flex items-center justify-between"
                                                    >
                                                        {cat.name}
                                                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                                                    </button>
                                                ))}
                                            </div>
                                        )}

                                        <div className="border-t border-slate-100 pt-4">
                                            {user ? (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const url = session
                                                            ? `https://app.italostudy.com/#access_token=${session.access_token}&refresh_token=${session.refresh_token}&type=signup`
                                                            : 'https://app.italostudy.com';
                                                        window.open(url, '_blank', 'noopener,noreferrer');
                                                    }}
                                                    className="w-full h-11 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white font-semibold text-xs uppercase tracking-wider"
                                                >
                                                    Go to Dashboard
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => navigate('/auth')}
                                                    className="w-full h-11 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                                                >
                                                    <LogIn className="w-4 h-4" /> Sign In
                                                </button>
                                            )}
                                        </div>
                                    </motion.div>
                                </motion.div>
                            )}
                        </AnimatePresence>

                <CartOverlay isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
                <SocialProofToasts products={products} />
            </div>
        </Layout>
    );
}

// ══════════════════════════════════════════════════════════
// Sub-components
// ══════════════════════════════════════════════════════════

function SectionHeader({ title, subtitle, onViewAll }: { title: string; subtitle?: string; onViewAll?: (() => void) | null }) {
    return (
        <div className="flex items-center justify-between gap-4">
            <div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight">
                    {title}
                </h2>
                {subtitle && (
                    <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{subtitle}</p>
                )}
            </div>
            {onViewAll && (
                <button
                    type="button"
                    onClick={onViewAll}
                    className="shrink-0 flex items-center gap-1 text-xs font-semibold text-[#6D28D9] hover:text-[#4C1D95] transition-colors"
                >
                    View All <ChevronRight className="w-3.5 h-3.5" />
                </button>
            )}
        </div>
    );
}

function HorizontalScrollRow({ products, isLoading, navigate, addedId, onAddToCart, categoryNameMap }: {
    products: Product[];
    isLoading?: boolean;
    navigate: ReturnType<typeof useNavigate>;
    addedId: string | null;
    onAddToCart: (p: Product, e: React.MouseEvent) => void;
    categoryNameMap: Record<string, string>;
}) {
    const rowRef = useRef<HTMLDivElement>(null);
    const scroll = (dir: -1 | 1) => rowRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });

    if (isLoading) {
        return (
            <div className="flex gap-5 overflow-hidden pt-2">
                {[...Array(5)].map((_, i) => (
                    <div key={i} className="w-52 sm:w-56 shrink-0">
                        <StoreItemSkeleton />
                    </div>
                ))}
            </div>
        );
    }
    return (
        <div className="relative group/row">
            <button
                type="button"
                aria-label="Scroll left"
                onClick={() => scroll(-1)}
                className="hidden sm:flex absolute left-1 lg:left-0 top-1/2 -translate-y-1/2 lg:-translate-x-3 z-10 w-9 h-9 rounded-full bg-white shadow-lg border border-slate-200 items-center justify-center opacity-0 group-hover/row:opacity-100 transition-opacity hover:border-purple-300"
            >
                <ChevronLeft className="w-4 h-4 text-slate-700" />
            </button>
            <div ref={rowRef} className="flex gap-3.5 sm:gap-5 overflow-x-auto no-scrollbar pb-2 pt-3 scroll-smooth touch-pan-x">
                {products.map((p) => (
                    <BookCard
                        key={p.id}
                        product={p}
                        navigate={navigate}
                        addedId={addedId}
                        onAddToCart={onAddToCart}
                        variant="compact"
                        categoryName={p.category_id ? categoryNameMap[p.category_id] : undefined}
                        badgeLabel={p.badge_label || p.metadata?.badge_label}
                    />
                ))}
            </div>
            <button
                type="button"
                aria-label="Scroll right"
                onClick={() => scroll(1)}
                className="hidden sm:flex absolute right-1 lg:right-0 top-1/2 -translate-y-1/2 lg:translate-x-3 z-10 w-9 h-9 rounded-full bg-white shadow-lg border border-slate-200 items-center justify-center opacity-0 group-hover/row:opacity-100 transition-opacity hover:border-purple-300"
            >
                <ChevronRight className="w-4 h-4 text-slate-700" />
            </button>
        </div>
    );
}

function ProductGrid({ products, isLoading, navigate, addedId, onAddToCart, categoryNameMap }: {
    products: Product[];
    isLoading: boolean;
    navigate: ReturnType<typeof useNavigate>;
    addedId: string | null;
    onAddToCart: (p: Product, e: React.MouseEvent) => void;
    categoryNameMap: Record<string, string>;
}) {
    if (isLoading) {
        return (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5 pt-2">
                {[...Array(5)].map((_, i) => (
                    <StoreItemSkeleton key={i} />
                ))}
            </div>
        );
    }
    if (!products.length) return (
        <div className="py-20 text-center text-slate-400">
            <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-semibold text-slate-600">No items found in this collection.</p>
        </div>
    );
    return (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-5 pt-3">
            {products.map((p, idx) => (
                <BookCard
                    key={p.id}
                    product={p}
                    navigate={navigate}
                    addedId={addedId}
                    onAddToCart={onAddToCart}
                    priority={idx < 5}
                    categoryName={p.category_id ? categoryNameMap[p.category_id] : undefined}
                    badgeLabel={p.badge_label || p.metadata?.badge_label}
                />
            ))}
        </div>
    );
}

function HeroGrid({ products, isLoading, navigate, addedId, onAddToCart, categoryNameMap }: {
    products: Product[];
    isLoading?: boolean;
    navigate: ReturnType<typeof useNavigate>;
    addedId: string | null;
    onAddToCart: (p: Product, e: React.MouseEvent) => void;
    categoryNameMap: Record<string, string>;
}) {
    const { formatPrice } = useCurrency();
    if (isLoading) {
        return (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                <div className="md:col-span-5">
                    <StoreItemSkeleton />
                </div>
                <div className="md:col-span-7 grid grid-cols-2 gap-4 sm:gap-5">
                    {[...Array(4)].map((_, i) => (
                        <StoreItemSkeleton key={i} />
                    ))}
                </div>
            </div>
        );
    }
    if (!products.length) return null;
    const [hero, ...rest] = products;
    const heroImage = (Array.isArray(hero.images) && hero.images.length > 0)
        ? hero.images[0]
        : `https://placehold.co/480x480/F3EEFF/6D28D9?text=${encodeURIComponent(hero.title.slice(0, 12))}`;

    return (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-2">
            <article
                onClick={() => navigate(`/${hero.slug}`)}
                className="group md:col-span-5 bg-white rounded-2xl border border-purple-200/80 hover:border-purple-300 shadow-[0_8px_28px_-10px_rgba(124,58,237,0.16)] overflow-hidden cursor-pointer transition-all duration-300 flex flex-col"
            >
                <div className="relative bg-gradient-to-b from-[#FAF8FF] to-white flex items-center justify-center p-6 min-h-[240px]">
                    <span className="absolute top-3.5 left-3.5 px-3 py-0.5 rounded-full bg-[#F3EEFF] border border-purple-200 text-[#6D28D9] text-[10px] font-bold">
                        Featured Release
                    </span>
                    <img
                        src={optimizeStoreImage(heroImage, 640)}
                        alt={hero.title}
                        decoding="async"
                        className="max-h-52 w-auto object-contain drop-shadow-[0_12px_20px_rgba(30,27,75,0.18)] group-hover:scale-105 transition-transform duration-300"
                    />
                </div>
                <div className="p-5 flex flex-col gap-2.5 flex-1">
                    <h3 className="text-lg font-bold text-[#0F172A] leading-snug group-hover:text-[#6D28D9] transition-colors">
                        {hero.title}
                    </h3>
                    {hero.description && (
                        <p className="text-xs text-slate-500 leading-relaxed line-clamp-3">
                            {hero.description.replace(/<[^>]*>?/gm, '')}
                        </p>
                    )}
                    <div className="mt-auto pt-3 flex items-center justify-between gap-3">
                        <span className="text-xl font-extrabold text-[#0F172A] tabular-nums">{formatPrice(hero.price)}</span>
                        <button
                            type="button"
                            onClick={e => onAddToCart(hero, e)}
                            disabled={hero.stock_quantity === 0}
                            className={cn(
                                "h-9 px-5 rounded-xl font-semibold text-xs transition-all flex items-center gap-1.5",
                                hero.stock_quantity === 0
                                    ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                                    : addedId === hero.id
                                        ? "bg-emerald-500 text-white"
                                        : "bg-[#7C3AED] hover:bg-[#1E1B4B] text-white shadow-sm shadow-purple-500/20 hover:shadow-md hover:shadow-indigo-950/20 transition-colors duration-200"
                            )}
                        >
                            {hero.stock_quantity === 0 ? 'Sold Out' : addedId === hero.id ? <><Check className="w-3.5 h-3.5" /> Added</> : 'Add to Cart'}
                        </button>
                    </div>
                </div>
            </article>

            <div className="md:col-span-7 grid grid-cols-2 gap-4 sm:gap-5">
                {rest.slice(0, 4).map(p => (
                    <BookCard
                        key={p.id}
                        product={p}
                        navigate={navigate}
                        addedId={addedId}
                        onAddToCart={onAddToCart}
                        categoryName={p.category_id ? categoryNameMap[p.category_id] : undefined}
                    />
                ))}
            </div>
        </div>
    );
}
