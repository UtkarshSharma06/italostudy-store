import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
    X, Check, ChevronDown,
    BookOpen, Grid3X3, List, ChevronRight, Filter
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { toast } from 'sonner';
import CartOverlay from '@/components/store/CartOverlay';
import SocialProofToasts from '@/components/store/SocialProofToasts';
import { StoreGridSkeleton, CategorySidebarSkeleton } from '@/components/SkeletonLoader';
import StoreHeader from '@/components/store/StoreHeader';
import StoreFooter from '@/components/store/StoreFooter';
import { BookCard } from '@/components/store/BookCard';
import SEOHead from '@/components/SEOHead';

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
    stock_quantity: number;
    badge_label?: string | null;
    metadata?: Record<string, any> | null;
    avgRating?: number | null;
    reviewCount?: number;
}
interface Category { id: string; name: string; slug: string; }

function getCart() {
    try { return JSON.parse(localStorage.getItem('italostudy_cart') || '[]'); } catch { return []; }
}
function addToCart(product: Product, user?: any, syncCart?: (c: any[]) => void) {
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
    }
    else cart.push({ id: product.id, title: product.title, price: product.price, image: product.images?.[0] || '', quantity: 1, type: product.type });
    localStorage.setItem('italostudy_cart', JSON.stringify(cart));
    if (user && syncCart) {
        syncCart(cart);
    } else {
        window.dispatchEvent(new Event('cart-updated'));
    }
}

type SortKey = 'default' | 'price_asc' | 'price_desc' | 'name_asc';
type ViewMode = 'grid' | 'list';

export default function AllProducts() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { user, session, syncCart } = useAuth() as any;

    const [products,    setProducts]    = useState<Product[]>([]);
    const [categories,  setCategories]  = useState<Category[]>([]);
    const [isLoading,   setIsLoading]   = useState(true);
    const [isCartOpen,  setIsCartOpen]  = useState(false);
    const [cartCount,   setCartCount]   = useState(0);
    const [addedId,     setAddedId]     = useState<string | null>(null);
    const [viewMode,    setViewMode]    = useState<ViewMode>('grid');
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    const [searchQuery,  setSearchQuery]  = useState(searchParams.get('q') || '');
    const [activeCategory, setActiveCategory] = useState(searchParams.get('cat') || '');
    const [activeType,   setActiveType]   = useState<'' | 'digital' | 'physical'>('' as '' | 'digital' | 'physical');
    const [sortKey,      setSortKey]      = useState<SortKey>('default');
    const [priceRange,   setPriceRange]   = useState<[number, number]>([0, 1000]);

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
        const [pR, cR, rR] = await Promise.all([
            (supabase.from('store_products' as any) as any).select('*').eq('is_active', true).order('created_at', { ascending: false }),
            (supabase.from('store_categories' as any) as any).select('*').order('name'),
            (supabase.from('store_reviews' as any) as any).select('product_id, rating').eq('is_approved', true)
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

        setProducts(productsWithRatings);
        setCategories((cR.data as any) || []);
        setIsLoading(false);
    };

    const handleAddToCart = (product: Product, e: React.MouseEvent) => {
        e.stopPropagation();
        addToCart(product, user, syncCart);
        setAddedId(product.id);
        setTimeout(() => setAddedId(null), 1500);
    };

    // Apply filters + sort
    const filtered = products
        .filter(p => {
            const q = searchQuery.toLowerCase();
            const matchSearch = !q || p.title.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q);
            const matchCat = !activeCategory || p.category_id === activeCategory;
            const matchType = !activeType || p.type === activeType;
            const matchPrice = p.price >= priceRange[0] && p.price <= priceRange[1];
            return matchSearch && matchCat && matchType && matchPrice;
        })
        .sort((a, b) => {
            if (sortKey === 'price_asc')  return a.price - b.price;
            if (sortKey === 'price_desc') return b.price - a.price;
            if (sortKey === 'name_asc')   return a.title.localeCompare(b.title);
            return 0;
        });

    const activeFilterCount =
        (activeCategory ? 1 : 0) + (activeType ? 1 : 0) +
        (searchQuery ? 1 : 0) + (priceRange[0] > 0 || priceRange[1] < 1000 ? 1 : 0);

    const clearAll = () => {
        setSearchQuery(''); setActiveCategory(''); setActiveType(''); setPriceRange([0, 1000]);
    };

    const categoryNameMap = categories.reduce<Record<string, string>>((acc, c) => {
        acc[c.id] = c.name;
        return acc;
    }, {});

    return (
        <div className="min-h-screen bg-[#F8F7FC] text-[#0F172A] font-sans flex flex-col overflow-x-clip">
            <SEOHead 
                title={activeCategory ? `${categories.find(c => c.id === activeCategory)?.name} Resources` : "All Products"}
                description={activeCategory 
                    ? `Browse our complete collection of ${categories.find(c => c.id === activeCategory)?.name} study materials and exam kits.`
                    : "Complete catalogue of ItaloStudy Store books, CEnT-S 2027 theory textbooks, mock test series, and IMAT study kits."}
                canonicalUrl="https://store.italostudy.com/products"
                keywords={[activeCategory ? categories.find(c => c.id === activeCategory)?.name || '' : '', 'italostudy catalogue', 'all products', 'cent-s 2027 books']}
                breadcrumbs={[
                    { name: 'ItaloStudy Store', item: '/' },
                    { name: 'All Products', item: '/products' },
                ]}
                schemas={products.length > 0 ? [{
                    '@context': 'https://schema.org',
                    '@type': 'ItemList',
                    name: 'ItaloStudy Store Full Catalog',
                    numberOfItems: products.length,
                    itemListElement: products.slice(0, 30).map((p, idx) => ({
                        '@type': 'ListItem',
                        position: idx + 1,
                        url: `https://store.italostudy.com/${String(p.slug || '').trim()}`,
                        name: p.title,
                    }))
                }] : []}
            />

            <StoreHeader
                user={user}
                session={session}
                cartCount={cartCount}
                isCartOpen={isCartOpen}
                setIsCartOpen={setIsCartOpen}
                navigate={navigate}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
            />

            {/* Breadcrumb bar */}
            <div className="bg-white border-b border-slate-100">
                <div className="max-w-[92rem] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 flex items-center gap-2 h-10 text-xs font-medium text-slate-400">
                    <Link to="/" className="hover:text-[#6D28D9] transition-colors">Book Store</Link>
                    <ChevronRight className="w-3 h-3 text-slate-300" />
                    <span className="text-[#0F172A] font-semibold">All Products</span>
                    {activeCategory && (
                        <>
                            <ChevronRight className="w-3 h-3 text-slate-300" />
                            <span className="text-[#6D28D9] font-semibold">
                                {categories.find(c => c.id === activeCategory)?.name}
                            </span>
                        </>
                    )}
                </div>
            </div>

            <div className="flex-1 max-w-[92rem] mx-auto w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-7 sm:py-9">
                <div className="flex gap-6 items-start">

                    {/* ── Desktop Sidebar Filter ─────────────────── */}
                    <aside className="hidden lg:flex flex-col gap-5 w-60 shrink-0 sticky top-24">
                        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                                <span className="font-bold text-xs uppercase tracking-wider text-[#0F172A]">Filters</span>
                                {activeFilterCount > 0 && (
                                    <button
                                        type="button"
                                        onClick={clearAll}
                                        className="text-[11px] font-semibold text-rose-500 hover:underline"
                                    >
                                        Clear all
                                    </button>
                                )}
                            </div>

                            {/* Categories */}
                            <div className="px-5 py-4 border-b border-slate-100">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">Series</p>
                                <div className="space-y-1">
                                    {isLoading ? (
                                        <CategorySidebarSkeleton />
                                    ) : (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => setActiveCategory('')}
                                                className={cn(
                                                    "w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition-all",
                                                    !activeCategory
                                                        ? "bg-[#7C3AED] text-white shadow-sm"
                                                        : "text-slate-600 hover:bg-purple-50"
                                                )}
                                            >
                                                All Products
                                            </button>
                                            {categories.map(cat => (
                                                <button
                                                    type="button"
                                                    key={cat.id}
                                                    onClick={() => setActiveCategory(cat.id === activeCategory ? '' : cat.id)}
                                                    className={cn(
                                                        "w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-between",
                                                        activeCategory === cat.id
                                                            ? "bg-[#7C3AED] text-white shadow-sm"
                                                            : "text-slate-600 hover:bg-purple-50"
                                                    )}
                                                >
                                                    {cat.name}
                                                    {activeCategory === cat.id && <Check className="w-3 h-3" />}
                                                </button>
                                            ))}
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Type */}
                            <div className="px-5 py-4 border-b border-slate-100">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">Format</p>
                                <div className="space-y-1">
                                    {([
                                        { value: '', label: 'All Formats' },
                                        { value: 'digital', label: 'Digital Editions' },
                                        { value: 'physical', label: 'Printed Books' },
                                    ] as const).map(opt => (
                                        <button
                                            type="button"
                                            key={opt.value}
                                            onClick={() => setActiveType(opt.value)}
                                            className={cn(
                                                "w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-between",
                                                activeType === opt.value
                                                    ? "bg-[#7C3AED] text-white shadow-sm"
                                                    : "text-slate-600 hover:bg-purple-50"
                                            )}
                                        >
                                            {opt.label}
                                            {activeType === opt.value && <Check className="w-3 h-3" />}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Price range */}
                            <div className="px-5 py-4">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                                    Max Price — <span className="text-[#0F172A]">€{priceRange[0]} – €{priceRange[1]}</span>
                                </p>
                                <input
                                    type="range" min={0} max={1000} step={10}
                                    value={priceRange[1]}
                                    onChange={e => setPriceRange([priceRange[0], Number(e.target.value)])}
                                    className="w-full accent-[#7C3AED]"
                                />
                            </div>
                        </div>
                    </aside>

                    {/* ── Main Content ───────────────────────────── */}
                    <div className="flex-1 min-w-0 space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-baseline gap-2.5 flex-wrap">
                                <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight truncate">
                                    {activeCategory
                                        ? categories.find(c => c.id === activeCategory)?.name
                                        : 'All Mock Series & Books'}
                                </h1>
                                <span className="text-xs font-semibold text-slate-400 tabular-nums">
                                    ({isLoading ? '…' : filtered.length} items)
                                </span>
                                {activeFilterCount > 0 && (
                                    <button
                                        type="button"
                                        onClick={clearAll}
                                        className="flex items-center gap-1 text-xs font-semibold text-rose-500 hover:underline"
                                    >
                                        <X className="w-3 h-3" /> Clear
                                    </button>
                                )}
                            </div>

                            <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                                <div className="flex items-center gap-2 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setIsSidebarOpen(true)}
                                        className="lg:hidden flex items-center gap-2 h-9 px-3.5 rounded-full border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                                    >
                                        <Filter className="w-3.5 h-3.5" />
                                        <span>Filters</span>
                                        {activeFilterCount > 0 && (
                                            <span className="w-4 h-4 rounded-full bg-[#7C3AED] text-white text-[9px] font-bold flex items-center justify-center">
                                                {activeFilterCount}
                                            </span>
                                        )}
                                    </button>

                                    <div className="relative">
                                        <select
                                            value={sortKey}
                                            onChange={e => setSortKey(e.target.value as SortKey)}
                                            className="h-9 pl-3.5 pr-8 rounded-full border border-slate-200 bg-white text-xs font-semibold text-slate-700 appearance-none focus:outline-none focus:border-[#7C3AED]"
                                        >
                                            <option value="default">Sort: Featured</option>
                                            <option value="price_asc">Price: Low to High</option>
                                            <option value="price_desc">Price: High to Low</option>
                                            <option value="name_asc">Name: A to Z</option>
                                        </select>
                                        <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                                    </div>
                                </div>

                                <div className="flex bg-white border border-slate-200 rounded-full overflow-hidden shrink-0">
                                    {(['grid', 'list'] as const).map(v => (
                                        <button
                                            type="button"
                                            aria-label={`${v} view`}
                                            key={v}
                                            onClick={() => setViewMode(v)}
                                            className={cn(
                                                "w-9 h-9 flex items-center justify-center transition-colors",
                                                viewMode === v ? "bg-[#7C3AED] text-white" : "text-slate-400 hover:text-slate-700"
                                            )}
                                        >
                                            {v === 'grid' ? <Grid3X3 className="w-4 h-4" /> : <List className="w-4 h-4" />}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {activeFilterCount > 0 && (
                            <div className="flex flex-wrap gap-2">
                                {activeCategory && (
                                    <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7C3AED] text-white text-xs font-semibold">
                                        {categories.find(c => c.id === activeCategory)?.name}
                                        <button type="button" onClick={() => setActiveCategory('')}><X className="w-3 h-3" /></button>
                                    </span>
                                )}
                                {activeType && (
                                    <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7C3AED] text-white text-xs font-semibold">
                                        {activeType}
                                        <button type="button" onClick={() => setActiveType('')}><X className="w-3 h-3" /></button>
                                    </span>
                                )}
                                {searchQuery && (
                                    <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-[#6D28D9] border border-purple-200 text-xs font-semibold">
                                        &ldquo;{searchQuery}&rdquo;
                                        <button type="button" onClick={() => setSearchQuery('')}><X className="w-3 h-3" /></button>
                                    </span>
                                )}
                            </div>
                        )}

                        {isLoading ? (
                            <StoreGridSkeleton />
                        ) : filtered.length === 0 ? (
                            <div className="py-24 text-center bg-white border border-slate-200/80 rounded-2xl px-6">
                                <BookOpen className="w-12 h-12 mx-auto mb-3 text-purple-200" />
                                <h2 className="text-xl font-bold text-[#0F172A] mb-1.5">No items found</h2>
                                <p className="text-slate-500 text-sm mb-6">Try adjusting your filters or search query.</p>
                                <button
                                    type="button"
                                    onClick={clearAll}
                                    className="h-10 px-6 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white text-xs font-semibold"
                                >
                                    Clear All Filters
                                </button>
                            </div>
                        ) : viewMode === 'grid' ? (
                            <motion.div
                                layout
                                className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5 pt-2"
                            >
                                <AnimatePresence>
                                    {filtered.map((p, idx) => (
                                        <motion.div
                                            key={p.id}
                                            layout
                                            initial={{ opacity: 0, scale: 0.97 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0, scale: 0.97 }}
                                        >
                                            <BookCard
                                                product={p}
                                                navigate={navigate}
                                                addedId={addedId}
                                                onAddToCart={handleAddToCart}
                                                categoryName={p.category_id ? categoryNameMap[p.category_id] : undefined}
                                                priority={idx < 8}
                                            />
                                        </motion.div>
                                    ))}
                                </AnimatePresence>
                            </motion.div>
                        ) : (
                            <div className="space-y-4">
                                {filtered.map((p, idx) => (
                                    <BookCard
                                        key={p.id}
                                        product={p}
                                        navigate={navigate}
                                        addedId={addedId}
                                        onAddToCart={handleAddToCart}
                                        variant="list"
                                        categoryName={p.category_id ? categoryNameMap[p.category_id] : undefined}
                                        priority={idx < 6}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <StoreFooter />

            <AnimatePresence>
                {isSidebarOpen && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm"
                        onClick={() => setIsSidebarOpen(false)}>
                        <motion.div initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
                            transition={{ type: 'spring', damping: 28, stiffness: 260 }}
                            className="absolute left-0 top-0 bottom-0 w-72 bg-white shadow-2xl overflow-y-auto"
                            onClick={e => e.stopPropagation()}>
                            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
                                <span className="font-bold text-sm text-[#0F172A]">Filters</span>
                                <button type="button" onClick={() => setIsSidebarOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                                    <X className="w-4 h-4 text-slate-500" />
                                </button>
                            </div>
                            <div className="px-5 py-4 border-b border-slate-100">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">Series</p>
                                <div className="space-y-1">
                                    {[{ id: '', name: 'All Products' }, ...categories].map(cat => (
                                        <button type="button" key={cat.id}
                                            onClick={() => { setActiveCategory(cat.id); setIsSidebarOpen(false); }}
                                            className={cn(
                                                "w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition-all flex items-center justify-between",
                                                activeCategory === cat.id ? "bg-[#7C3AED] text-white" : "text-slate-700 hover:bg-purple-50"
                                            )}>
                                            {cat.name}
                                            {activeCategory === cat.id && <Check className="w-3.5 h-3.5" />}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="px-5 py-4 border-b border-slate-100">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">Format</p>
                                <div className="space-y-1">
                                    {([{ value: '', label: 'All Formats' }, { value: 'digital', label: 'Digital Editions' }, { value: 'physical', label: 'Printed Books' }] as const).map(opt => (
                                        <button type="button" key={opt.value}
                                            onClick={() => { setActiveType(opt.value); setIsSidebarOpen(false); }}
                                            className={cn(
                                                "w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition-all",
                                                activeType === opt.value ? "bg-[#7C3AED] text-white" : "text-slate-700 hover:bg-purple-50"
                                            )}>
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="px-5 py-4">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                                    Max Price — <span className="text-[#0F172A]">€{priceRange[0]} – €{priceRange[1]}</span>
                                </p>
                                <input
                                    type="range" min={0} max={1000} step={10}
                                    value={priceRange[1]}
                                    onChange={e => setPriceRange([priceRange[0], Number(e.target.value)])}
                                    className="w-full accent-[#7C3AED]"
                                />
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            <CartOverlay isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
            <SocialProofToasts products={products} />
        </div>
    );
}
