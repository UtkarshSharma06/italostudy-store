import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import {
    ShoppingCart,
    Check,
    ShieldCheck,
    CheckCircle2,
    ChevronRight,
    ChevronLeft,
    ChevronDown,
    Zap,
    Pencil,
    Share2,
    Download,
    Star,
    X,
    ZoomIn,
    ZoomOut,
    Users,
    Infinity as InfinityIcon,
    Gift,
    Target,
    BarChart3,
    BookOpen,
    RefreshCw,
    Home,
    Package,
    Truck,
    Gem,
    ExternalLink,
    Plus,
    Award,
    Clock,
    Crown,
    Flame,
    Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth';
import { optimizeStoreImage } from '@/lib/imageOptimizer';
import CartOverlay from '@/components/store/CartOverlay';
import SocialProofToasts from '@/components/store/SocialProofToasts';
import { StoreDetailSkeleton } from '@/components/SkeletonLoader';
import StoreFooter from '@/components/store/StoreFooter';
import StoreHeader from '@/components/store/StoreHeader';
import { BookCard } from '@/components/store/BookCard';
import { useCurrency } from '@/hooks/useCurrencyContext';
import SEOHead from '@/components/SEOHead';

const BADGE_STYLE_MAP: Record<string, { label: string; cls: string; iconCls?: string; icon: typeof Star }> = {
    most_popular: {
        label: 'Most Popular',
        cls: 'bg-[#6D28D9] text-white',
        iconCls: 'text-amber-300',
        icon: Crown,
    },
    best_value: {
        label: 'Best Value',
        cls: 'bg-[#1E1B4B] text-[#FDE68A]',
        iconCls: 'text-[#FBBF24]',
        icon: Gem,
    },
    most_rated: {
        label: 'Top Rated',
        cls: 'bg-[#047857] text-white',
        iconCls: 'text-amber-300 fill-amber-300',
        icon: Star,
    },
    bestseller: {
        label: 'Bestseller',
        cls: 'bg-[#B91C1C] text-white',
        iconCls: 'text-amber-200',
        icon: Flame,
    },
    new_release: {
        label: 'New Release',
        cls: 'bg-[#0F172A] text-white',
        iconCls: 'text-purple-300',
        icon: Sparkles,
    },
};

const JSONLDSchema = ({ product, reviews, avgRating }: { product: Product; reviews: any[]; avgRating: string | null }) => {
    const schema = {
        '@context': 'https://schema.org/',
        '@type': 'Product',
        name: product.title,
        image: product.images,
        description: product.seo_description || product.description?.replace(/<[^>]*>?/gm, '').slice(0, 160),
        sku: product.id,
        brand: {
            '@type': 'Brand',
            name: 'Italostudy',
        },
        ...(avgRating && {
            aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: avgRating,
                bestRating: '5',
                ratingCount: reviews.length || 1,
                reviewCount: reviews.length || 1,
            },
        }),
        ...(reviews.length > 0 && {
            review: reviews.slice(0, 10).map((r) => ({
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
        }),
        offers: {
            '@type': 'Offer',
            url: typeof window !== 'undefined' ? window.location.href : '',
            priceCurrency: 'EUR',
            price: product.price,
            availability: product.stock_quantity === 0 ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
        },
    };

    return <script type="application/ld+json">{JSON.stringify(schema)}</script>;
};

function sanitizeHtml(html: string): string {
    return html
        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
        .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
        .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

function renderInlineMarkdown(text: string) {
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
                <strong key={idx} className="font-semibold text-[#0F172A]">
                    {part.slice(2, -2)}
                </strong>
            );
        }
        return <span key={idx}>{part}</span>;
    });
}

function FormattedProductDescription({ raw, fallback }: { raw?: string | null; fallback: string }) {
    const source = (raw || '').trim();
    if (!source) {
        return <p className="text-sm text-slate-600 leading-relaxed">{fallback}</p>;
    }

    if (/<(p|div|ul|ol|li|h[1-6]|strong|b|em|br)\b/i.test(source)) {
        return (
            <div
                className="prose prose-sm prose-slate max-w-none text-slate-600 leading-relaxed prose-headings:text-[#0F172A] prose-headings:font-bold prose-headings:mt-4 prose-headings:mb-1.5 prose-p:my-2 prose-ul:my-2 prose-ol:my-2 prose-li:my-0.5 prose-strong:text-[#0F172A]"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(source) }}
            />
        );
    }

    const blocks = source.replace(/\r\n?/g, '\n').split(/\n\s*\n/);

    return (
        <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
            {blocks.map((block, bIdx) => {
                const lines = block
                    .split('\n')
                    .map((l) => l.trim())
                    .filter(Boolean);
                if (!lines.length) return null;

                const isBulletLine = (l: string) => /^([•\-*✓✅]|\d+[.)])\s+/.test(l);
                const allBullets = lines.every(isBulletLine);

                if (allBullets) {
                    return (
                        <ul key={bIdx} className="space-y-1.5 pl-1">
                            {lines.map((line, lIdx) => (
                                <li key={lIdx} className="flex items-start gap-2">
                                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#7C3AED] shrink-0" />
                                    <span>{renderInlineMarkdown(line.replace(/^([•\-*✓✅]|\d+[.)])\s+/, ''))}</span>
                                </li>
                            ))}
                        </ul>
                    );
                }

                if (lines.length === 1 && /^#{1,4}\s+/.test(lines[0])) {
                    return (
                        <h3 key={bIdx} className="text-sm font-bold text-[#0F172A] pt-1">
                            {lines[0].replace(/^#{1,4}\s+/, '')}
                        </h3>
                    );
                }

                const hasBullets = lines.some(isBulletLine);
                if (hasBullets) {
                    return (
                        <div key={bIdx} className="space-y-1.5">
                            {lines.map((line, lIdx) =>
                                isBulletLine(line) ? (
                                    <div key={lIdx} className="flex items-start gap-2 pl-1">
                                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#7C3AED] shrink-0" />
                                        <span>{renderInlineMarkdown(line.replace(/^([•\-*✓✅]|\d+[.)])\s+/, ''))}</span>
                                    </div>
                                ) : (
                                    <p key={lIdx} className={line.endsWith(':') && line.length < 70 ? 'font-bold text-[#0F172A]' : ''}>
                                        {renderInlineMarkdown(line)}
                                    </p>
                                )
                            )}
                        </div>
                    );
                }

                const singleHeadingLike = lines.length === 1 && lines[0].endsWith(':') && lines[0].length < 70;
                if (singleHeadingLike) {
                    return (
                        <h3 key={bIdx} className="text-sm font-bold text-[#0F172A] pt-1">
                            {lines[0]}
                        </h3>
                    );
                }

                return (
                    <p key={bIdx} className="leading-relaxed">
                        {renderInlineMarkdown(lines.join(' '))}
                    </p>
                );
            })}
        </div>
    );
}

interface Product {
    id: string;
    title: string;
    slug: string;
    description: string;
    price: number;
    discount_price: number | null;
    type: 'digital' | 'physical';
    images: string[];
    category_id: string | null;
    is_bundle?: boolean;
    bundle_items?: string[];
    whats_included?: string[];
    seo_title?: string;
    seo_description?: string;
    seo_keywords?: string[];
    faqs?: { question: string; answer: string }[];
    canonical_url?: string;
    sale_ends_at?: string | null;
    sample_url?: string | null;
    stock_quantity?: number;
    badge_label?: string | null;
    metadata?: Record<string, any> | null;
}

function getCart() {
    try {
        return JSON.parse(localStorage.getItem('italostudy_cart') || '[]');
    } catch {
        return [];
    }
}

type DetailTab = 'overview' | 'details' | 'reviews' | 'faqs';

export default function ProductDetail({ isMobileView: _isMobileView = false }: { isMobileView?: boolean }) {
    const { slug } = useParams();
    const navigate = useNavigate();
    const { user, session, syncCart } = useAuth() as any;
    const { formatPrice, currency } = useCurrency();

    const [product, setProduct] = useState<Product | null>(null);
    const [categoryName, setCategoryName] = useState<string>('');
    const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
    const [addonProducts, setAddonProducts] = useState<Product[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [activeImage, setActiveImage] = useState(0);
    const [isLightboxOpen, setIsLightboxOpen] = useState(false);
    const [addedToCart, setAddedToCart] = useState(false);
    const [cartCount, setCartCount] = useState(0);
    const [visibleReviews, setVisibleReviews] = useState(6);
    const [timeLeft, setTimeLeft] = useState<{ d: number; h: number; m: number; s: number } | null>(null);
    const [reviews, setReviews] = useState<any[]>([]);
    const [isSubmittingReview, setIsSubmittingReview] = useState(false);
    const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', body: '' });
    const [showReviewForm, setShowReviewForm] = useState(false);
    const [openFaq, setOpenFaq] = useState<number | null>(0);
    const [activeTab, setActiveTab] = useState<DetailTab>('overview');
    const [isHovering, setIsHovering] = useState(false);
    const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
    const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
    const [matchingBundles, setMatchingBundles] = useState<Product[]>([]);
    const [bundleChildProducts, setBundleChildProducts] = useState<Product[]>([]);
    const [lightboxZoom, setLightboxZoom] = useState(1);

    useEffect(() => {
        if (!isLightboxOpen) {
            setLightboxZoom(1);
            return;
        }
        const totalImages = Math.max(1, product?.images?.length || 1);
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsLightboxOpen(false);
            } else if (e.key === 'ArrowLeft') {
                setActiveImage((prev) => (prev > 0 ? prev - 1 : totalImages - 1));
            } else if (e.key === 'ArrowRight') {
                setActiveImage((prev) => (prev < totalImages - 1 ? prev + 1 : 0));
            } else if (e.key === '+' || e.key === '=') {
                setLightboxZoom((z) => Math.min(2.5, Number((z + 0.5).toFixed(1))));
            } else if (e.key === '-') {
                setLightboxZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))));
            }
        };
        window.addEventListener('keydown', onKeyDown);
        document.body.style.overflow = 'hidden';
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            document.body.style.overflow = '';
        };
    }, [isLightboxOpen, product?.images?.length]);

    useEffect(() => {
        if (!product?.images || product.images.length <= 1) return;
        const preloaded: HTMLImageElement[] = [];
        const timer = window.setTimeout(() => {
            product.images.slice(1, 6).forEach((rawUrl) => {
                const optimized = optimizeStoreImage(rawUrl, 960, 'auto:best');
                if (!optimized) return;
                const img = new Image();
                img.src = optimized;
                preloaded.push(img);
            });
        }, 250);
        return () => {
            window.clearTimeout(timer);
            preloaded.length = 0;
        };
    }, [product?.id]);

    useEffect(() => {
        if (!product || !product.sale_ends_at) {
            setTimeLeft(null);
            return;
        }
        const endTime = new Date(product.sale_ends_at).getTime();

        const updateTimer = () => {
            const now = Date.now();
            const distance = endTime - now;
            if (distance < 0) {
                setTimeLeft(null);
            } else {
                setTimeLeft({
                    d: Math.floor(distance / (1000 * 60 * 60 * 24)),
                    h: Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
                    m: Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60)),
                    s: Math.floor((distance % (1000 * 60)) / 1000),
                });
            }
        };

        updateTimer();
        const timer = setInterval(updateTimer, 1000);
        return () => clearInterval(timer);
    }, [product]);

    const refreshCartCount = useCallback(() => {
        setCartCount(getCart().reduce((s: number, i: any) => s + i.quantity, 0));
    }, []);

    useEffect(() => {
        refreshCartCount();
        window.addEventListener('cart-updated', refreshCartCount);
        return () => window.removeEventListener('cart-updated', refreshCartCount);
    }, [refreshCartCount]);

    useEffect(() => {
        fetchProduct();
    }, [slug]);

    const fetchProduct = async () => {
        setIsLoading(true);
        setActiveImage(0);
        setActiveTab('overview');
        setSelectedAddonIds([]);
        setMatchingBundles([]);
        setBundleChildProducts([]);
        setAddonProducts([]);
        const { data, error } = await (supabase.from('store_products' as any) as any)
            .select('*, store_categories(name)')
            .eq('slug', slug)
            .single();

        if (error) {
            navigate('/');
        } else {
            setProduct(data as any);
            setCategoryName(data.store_categories?.name || '');

            // Fetch related / sibling items (same category first, fallback to active store products)
            let relatedList: Product[] = [];
            if (data.category_id) {
                const { data: related } = await (supabase.from('store_products' as any) as any)
                    .select('*')
                    .eq('category_id', data.category_id)
                    .neq('id', data.id)
                    .eq('is_active', true)
                    .eq('is_bundle', false)
                    .limit(6);
                if (related) relatedList = related as any;
            }
            if (relatedList.length === 0) {
                const { data: fallbackRelated } = await (supabase.from('store_products' as any) as any)
                    .select('*')
                    .neq('id', data.id)
                    .eq('is_active', true)
                    .eq('is_bundle', false)
                    .limit(6);
                if (fallbackRelated) relatedList = fallbackRelated as any;
            }
            setRelatedProducts(relatedList);

            // Resolve Admin-Controlled "Build Your Study Bundle" add-on items
            const meta = (data.metadata && typeof data.metadata === 'object') ? data.metadata : {};
            const addonsMode = meta.show_bundle_addons || 'auto';
            const customUpsellIds: string[] = Array.isArray(meta.upsell_product_ids) ? meta.upsell_product_ids : [];
            const bundledIds = new Set<string>(Array.isArray(data.bundle_items) ? data.bundle_items : []);

            if (addonsMode === 'disabled') {
                setAddonProducts([]);
            } else if (customUpsellIds.length > 0) {
                const { data: customAddons } = await (supabase.from('store_products' as any) as any)
                    .select('*')
                    .in('id', customUpsellIds)
                    .eq('is_active', true);
                if (customAddons) {
                    const ordered = customUpsellIds
                        .map((cid) => (customAddons as Product[]).find((item) => item.id === cid))
                        .filter((item): item is Product => !!item && item.id !== data.id);
                    setAddonProducts(ordered);
                }
            } else {
                // Auto mode: never suggest books already included inside this bundle
                const filteredAuto = relatedList
                    .filter((item) => !bundledIds.has(item.id))
                    .slice(0, 4);
                setAddonProducts(filteredAuto);
            }

            // Fetch admin-created bundles that include this product (for 1-click Best Value upsell)
            if (!data.is_bundle) {
                const { data: bundles } = await (supabase.from('store_products' as any) as any)
                    .select('*')
                    .eq('is_active', true)
                    .eq('is_bundle', true)
                    .contains('bundle_items', [data.id])
                    .limit(2);
                if (bundles) setMatchingBundles(bundles as any);
            } else if (Array.isArray(data.bundle_items) && data.bundle_items.length > 0) {
                const { data: children } = await (supabase.from('store_products' as any) as any)
                    .select('*')
                    .in('id', data.bundle_items)
                    .eq('is_active', true);
                if (children) setBundleChildProducts(children as any);
            }

            try {
                const viewed = JSON.parse(localStorage.getItem('italostudy_recently_viewed') || '[]');
                const updatedViewed = [data.id, ...viewed.filter((id: string) => id !== data.id)].slice(0, 6);
                localStorage.setItem('italostudy_recently_viewed', JSON.stringify(updatedViewed));
            } catch {
                // ignore storage errors
            }
        }
        setIsLoading(false);
        window.scrollTo(0, 0);
        fetchReviews();
    };

    const fetchReviews = async () => {
        if (!slug) return;
        const { data: p } = await (supabase.from('store_products' as any) as any)
            .select('id')
            .eq('slug', slug)
            .single();
        if (!p) return;

        const { data } = await (supabase.from('store_reviews' as any) as any)
            .select('*')
            .eq('product_id', p.id)
            .eq('is_approved', true)
            .order('created_at', { ascending: false });

        if (data) setReviews(data);
    };

    const handleSubmitReview = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !product) return;

        setIsSubmittingReview(true);
        try {
            const { error } = await (supabase.from('store_reviews' as any) as any).insert({
                product_id: product.id,
                user_id: user.id,
                user_name: user.user_metadata?.full_name || 'Student',
                rating: reviewForm.rating,
                title: reviewForm.title,
                body: reviewForm.body,
                is_approved: false,
            });

            if (error) throw error;
            toast.success('Review submitted! It will appear once approved by an admin.');
            setShowReviewForm(false);
            setReviewForm({ rating: 5, title: '', body: '' });
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setIsSubmittingReview(false);
        }
    };

    const avgRating =
        reviews.length > 0
            ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
            : null;

    const handleShare = async () => {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: product?.title,
                    text: product?.seo_description || product?.description,
                    url: window.location.href,
                });
            } catch {
                // cancelled
            }
        } else {
            navigator.clipboard.writeText(window.location.href);
            toast.success('Link copied to clipboard!');
        }
    };

    const pushItemsToCart = (targets: Product[], openCart = false) => {
        const cart = getCart();
        const updated = [...cart];
        let addedCount = 0;

        for (const target of targets) {
            const maxStock =
                !target.stock_quantity && target.stock_quantity !== 0 ? 999 : Number(target.stock_quantity);
            if (maxStock < 1) {
                toast.error(`${target.title} is out of stock`);
                continue;
            }
            const existingIdx = updated.findIndex((i: any) => i.id === target.id);
            if (existingIdx !== -1) {
                if (updated[existingIdx].quantity >= maxStock) {
                    toast.error(`Only ${maxStock} in stock available for ${target.title}`);
                    continue;
                }
                updated[existingIdx].quantity += 1;
            } else {
                updated.push({
                    id: target.id,
                    title: target.title,
                    price: target.price,
                    image: target.images?.[0] || '',
                    quantity: 1,
                    type: target.type,
                });
            }
            addedCount += 1;
        }

        if (addedCount === 0) return false;

        if (user) {
            syncCart(updated);
        } else {
            localStorage.setItem('italostudy_cart', JSON.stringify(updated));
            window.dispatchEvent(new Event('cart-updated'));
        }

        setAddedToCart(true);
        setTimeout(() => setAddedToCart(false), 2000);
        if (!openCart && targets.length > 1) {
            toast.success(`${targets.length} books bundled into your cart!`);
        } else if (!openCart && targets.length === 1 && targets[0].id !== product?.id) {
            toast.success(`${targets[0].title} added to cart`);
        }

        if (openCart) setIsCartOpen(true);
        return true;
    };

    const pushItemToCart = (target: Product, openCart = false) => pushItemsToCart([target], openCart);

    const toggleAddon = (id: string) => {
        setSelectedAddonIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const selectableAddons = addonProducts.filter((r) => r.stock_quantity !== 0);
    const customBundleTitle = product?.metadata?.bundle_section_title || 'Build Your Study Bundle';
    const allAddonsSelected =
        selectableAddons.length > 0 && selectableAddons.every((r) => selectedAddonIds.includes(r.id));

    const toggleAllAddons = () => {
        if (allAddonsSelected) {
            setSelectedAddonIds([]);
        } else {
            setSelectedAddonIds(selectableAddons.map((r) => r.id));
        }
    };

    const selectedAddonsList = selectableAddons.filter((r) => selectedAddonIds.includes(r.id));
    const selectedBundleTargets = product ? [product, ...selectedAddonsList] : [];
    const bundleItemsCount = selectedBundleTargets.length;
    const bundleTotalPrice = selectedBundleTargets.reduce((sum, item) => sum + Number(item.price || 0), 0);
    const bundleAnchorTotal = selectedBundleTargets.reduce(
        (sum, item) => sum + Number(item.discount_price && item.discount_price > item.price ? item.discount_price : item.price || 0),
        0
    );
    const bundleSavePct =
        bundleAnchorTotal > bundleTotalPrice
            ? Math.round((1 - bundleTotalPrice / bundleAnchorTotal) * 100)
            : null;
    const bundleTotalCompanion =
        bundleTotalPrice > 0
            ? currency.code === 'EUR'
                ? formatPrice(bundleTotalPrice, 'EUR', 'INR')
                : formatPrice(bundleTotalPrice, 'EUR', 'EUR')
            : null;

    const handleAddToCart = () => {
        if (!product) return;
        pushItemsToCart(selectedBundleTargets, false);
    };

    const handleCardAddToCart = (p: Product, e: React.MouseEvent) => {
        e.stopPropagation();
        pushItemToCart(p, false);
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-[#F8F7FC] flex flex-col">
                <StoreHeader
                    user={user}
                    session={session}
                    cartCount={cartCount}
                    isCartOpen={isCartOpen}
                    setIsCartOpen={setIsCartOpen}
                    navigate={navigate}
                />
                <StoreDetailSkeleton />
                <StoreFooter />
            </div>
        );
    }

    if (!product) return null;

    const discountPct =
        product.discount_price && product.price < product.discount_price
            ? Math.round((1 - product.price / product.discount_price) * 100)
            : null;
    const isSoldOut = product.stock_quantity === 0;
    const isLowStock =
        product.stock_quantity !== undefined && product.stock_quantity > 0 && product.stock_quantity <= 5;
    const badgeKey = product.badge_label || product.metadata?.badge_label || '';
    const highlightBadge = badgeKey ? BADGE_STYLE_MAP[badgeKey] : null;
    const images = Array.isArray(product.images) && product.images.length > 0
        ? product.images
        : [`https://placehold.co/640x480/F3EEFF/6D28D9?text=${encodeURIComponent(product.title.slice(0, 14))}`];
    const cleanDescription = (product.description || '').replace(/<[^>]*>?/gm, '').trim();

    const companionPrice =
        product.price > 0
            ? currency.code === 'EUR'
                ? formatPrice(product.price, 'EUR', 'INR')
                : formatPrice(product.price, 'EUR', 'EUR')
            : null;
    const companionDiscountPrice =
        product.discount_price && product.discount_price > 0
            ? currency.code === 'EUR'
                ? formatPrice(product.discount_price, 'EUR', 'INR')
                : formatPrice(product.discount_price, 'EUR', 'EUR')
            : null;

    const includedItems =
        product.whats_included && product.whats_included.length > 0
            ? product.whats_included
            : product.type === 'digital'
                ? [
                      'Instant digital library access after purchase',
                      'Complete syllabus-aligned exam preparation',
                      'Clear step-by-step explanations & solutions',
                      'Personally licensed watermarked PDF reader',
                      'Compatible across desktop, tablet & mobile',
                      'Free future edition updates',
                  ]
                : [
                      'Professionally printed & bound study volume',
                      'Complete syllabus-aligned curriculum',
                      'Worked examples & practice exercises',
                      'Tracked European & international dispatch',
                      'Protective packaging for safe delivery',
                  ];

    const faqsList =
        product.faqs && product.faqs.length > 0
            ? product.faqs
            : [
                  {
                      question: `Is ${product.title} updated for the current syllabus?`,
                      answer: 'Yes. All ItaloStudy books and practice materials are continuously reviewed and updated to match the latest official exam guidelines.',
                  },
                  {
                      question: 'How do I access a digital book or study guide after purchase?',
                      answer: 'Digital editions unlock immediately inside My Orders, where you can read online in the protected viewer or download your personally licensed watermarked PDF.',
                  },
                  {
                      question: 'Which payment methods and currencies are supported?',
                      answer: 'You can pay securely in EUR, INR, or USD via cards, UPI, PayPal, Apple Pay, Google Pay, and international checkout partners.',
                  },
              ];

    return (
        <div className="min-h-screen bg-[#F8F7FC] text-[#0F172A] flex flex-col font-sans pb-20 lg:pb-0 overflow-x-clip">
            <SEOHead
                title={
                    product.seo_title ||
                    (product.title.includes('CENT-S') || product.title.includes('IMAT')
                        ? `${product.title} | Prep Book & Mock Tests`
                        : product.title)
                }
                description={
                    product.seo_description ||
                    cleanDescription.slice(0, 160) ||
                    `Buy ${product.title} at Italostudy Book Store. Instant access and syllabus-aligned study resources.`
                }
                image={images[0]}
                type="product"
                canonicalUrl={product.canonical_url}
                keywords={[
                    ...(product.seo_keywords || []),
                    product.title,
                    'italostudy store',
                    'study guide pdf',
                ]}
                faqs={faqsList}
                productData={{
                    name: product.title,
                    description: product.seo_description || cleanDescription || product.title,
                    image: images[0],
                    price: product.price,
                    currency: 'EUR',
                    availability: isSoldOut ? 'out_of_stock' : 'in_stock',
                }}
            />
            <JSONLDSchema product={product} reviews={reviews} avgRating={avgRating} />

            <StoreHeader
                user={user}
                session={session}
                cartCount={cartCount}
                isCartOpen={isCartOpen}
                setIsCartOpen={setIsCartOpen}
                navigate={navigate}
            />

            {/* Breadcrumb Bar */}
            <div className="bg-[#F8F7FC] border-b border-purple-100/70">
                <div className="max-w-[92rem] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 flex items-center justify-between h-11 text-xs font-medium">
                    <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-slate-500 overflow-hidden">
                        <Link to="/" className="hover:text-[#6D28D9] transition-colors shrink-0" aria-label="Home">
                            <Home className="w-3.5 h-3.5" />
                        </Link>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                        <Link to="/" className="hover:text-[#6D28D9] transition-colors whitespace-nowrap shrink-0">
                            Book Store
                        </Link>
                        {categoryName && (
                            <>
                                <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0 hidden sm:block" />
                                <Link
                                    to={`/products?cat=${product.category_id}`}
                                    className="hover:text-[#6D28D9] transition-colors whitespace-nowrap hidden sm:block truncate max-w-[160px]"
                                >
                                    {categoryName}
                                </Link>
                            </>
                        )}
                        <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                        <span className="text-[#0F172A] font-semibold truncate max-w-[160px] sm:max-w-[260px]">
                            {product.title}
                        </span>
                    </nav>

                    <button
                        type="button"
                        onClick={handleShare}
                        className="flex items-center gap-1.5 text-slate-600 font-semibold hover:text-[#6D28D9] transition-colors shrink-0 pl-3"
                    >
                        <Share2 className="w-3.5 h-3.5" />
                        <span className="hidden xs:inline">Share</span>
                    </button>
                </div>
            </div>

            {/* ── Main 3-Column Product Hero Area ──────────────────── */}
            <main className="flex-1 max-w-[92rem] mx-auto w-full px-4 sm:px-6 lg:px-8 xl:px-10 pt-5 pb-10 sm:py-8 space-y-10">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-start">
                    {/* ── LEFT COLUMN (5/12): Showcase Image + Bottom Thumbnails ── */}
                    <div className="lg:col-span-5 space-y-3 lg:sticky lg:top-24 lg:self-start min-w-0">
                        <div
                            onClick={() => setIsLightboxOpen(true)}
                            onMouseMove={(e) => {
                                const rect = e.currentTarget.getBoundingClientRect();
                                const x = ((e.clientX - rect.left) / rect.width) * 100;
                                const y = ((e.clientY - rect.top) / rect.height) * 100;
                                setZoomPos({ x, y });
                            }}
                            onMouseEnter={() => setIsHovering(true)}
                            onMouseLeave={() => setIsHovering(false)}
                            className="relative cursor-zoom-in rounded-2xl overflow-hidden bg-gradient-to-br from-[#19113C] via-[#2F1D68] to-[#5627B0] border border-purple-200/60 shadow-[0_18px_45px_-16px_rgba(30,27,75,0.3)] aspect-[4/3.3] sm:aspect-[4/3.1] flex items-center justify-center p-4 sm:p-6"
                        >
                            {/* Top-Left Flush Editorial Ribbon */}
                            {highlightBadge ? (() => {
                                const BadgeIcon = highlightBadge.icon;
                                return (
                                    <span
                                        className={cn(
                                            'is-badge-sheen absolute top-0 left-0 z-20 whitespace-nowrap inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-br-xl text-[11px] font-bold uppercase tracking-wider shadow-md',
                                            highlightBadge.cls
                                        )}
                                    >
                                        <BadgeIcon className={cn('w-3.5 h-3.5 shrink-0', highlightBadge.iconCls)} />
                                        <span>{highlightBadge.label}</span>
                                    </span>
                                );
                            })() : discountPct ? (
                                <span className="is-badge-sheen absolute top-0 left-0 z-20 whitespace-nowrap px-3.5 py-1.5 rounded-br-xl bg-[#B91C1C] text-white text-[11px] font-bold uppercase tracking-wider shadow-md">
                                    Save {discountPct}%
                                </span>
                            ) : null}

                            {/* Image Counter on Mobile */}
                            {images.length > 1 && (
                                <span className="lg:hidden absolute top-3.5 right-3.5 z-20 px-2.5 py-0.5 rounded-full bg-black/50 backdrop-blur-md text-white text-[10px] font-semibold">
                                    {activeImage + 1} / {images.length}
                                </span>
                            )}

                            <img
                                src={optimizeStoreImage(images[activeImage], 960, 'auto:best')}
                                alt={product.title}
                                loading="eager"
                                decoding="sync"
                                className="max-h-full max-w-full w-auto h-auto object-contain rounded-lg drop-shadow-[0_18px_36px_rgba(0,0,0,0.45)] transition-transform duration-300"
                                style={{
                                    transform: isHovering ? 'scale(1.22)' : 'scale(1)',
                                    transformOrigin: `${zoomPos.x}% ${zoomPos.y}%`,
                                }}
                            />

                            {/* Bottom Info Overlay Bar */}
                            <div className="pointer-events-none absolute bottom-3 inset-x-3 flex items-center justify-between gap-2">
                                <div className="px-3 py-1.5 rounded-xl bg-black/35 border border-white/15 backdrop-blur-md text-[10.5px] sm:text-[11px] font-medium text-white/95 flex items-center gap-2 sm:gap-3 truncate">
                                    <span>{product.type === 'digital' ? 'Digital PDF' : 'Print Volume'}</span>
                                    <span className="text-white/40">|</span>
                                    <span>Syllabus Aligned</span>
                                    <span className="hidden xs:inline text-white/40">|</span>
                                    <span className="hidden xs:inline">
                                        {isSoldOut ? 'Out of Stock' : product.type === 'digital' ? 'Instant Access' : 'Global Dispatch'}
                                    </span>
                                </div>

                                {product.sample_url && (
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            window.open(product.sample_url!, '_blank', 'noopener,noreferrer');
                                        }}
                                        className="pointer-events-auto shrink-0 px-3 py-1.5 rounded-xl bg-white hover:bg-purple-50 text-[#6D28D9] text-[10.5px] font-bold flex items-center gap-1.5 shadow-md transition-colors"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        <span>Sample</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Horizontal Scrollable Thumbnail Strip Below Main Image */}
                        {images.length > 1 && (
                            <div className="flex gap-2.5 overflow-x-auto scrollbar-none pb-1">
                                {images.map((img, idx) => (
                                    <button
                                        type="button"
                                        key={idx}
                                        onClick={() => setActiveImage(idx)}
                                        className={cn(
                                            'w-16 sm:w-[70px] aspect-[4/3.2] shrink-0 rounded-xl bg-white p-1.5 border-2 overflow-hidden transition-all flex items-center justify-center',
                                            activeImage === idx
                                                ? 'border-[#7C3AED] shadow-md shadow-purple-500/15'
                                                : 'border-slate-200/80 opacity-75 hover:opacity-100 hover:border-purple-200'
                                        )}
                                    >
                                        <img src={optimizeStoreImage(img, 200)} alt="" loading="lazy" decoding="async" className="max-h-full max-w-full object-contain" />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* ── CENTER COLUMN (4/12): Title, Options, Pricing & CTAs ── */}
                    <div className="lg:col-span-4 space-y-5 min-w-0">
                        {/* Flash Sale Banner if active */}
                        {timeLeft && (
                            <div className="bg-gradient-to-r from-[#F5F2FF] to-rose-50 border border-purple-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5">
                                    <span className="w-8 h-8 rounded-xl bg-[#7C3AED] text-white flex items-center justify-center shrink-0">
                                        <Zap className="w-4 h-4 fill-white" />
                                    </span>
                                    <div>
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#6D28D9]">
                                            Limited Offer
                                        </p>
                                        <p className="text-xs font-bold text-[#0F172A]">Ends Soon</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1.5 tabular-nums">
                                    {[
                                        { l: 'd', v: timeLeft.d },
                                        { l: 'h', v: timeLeft.h },
                                        { l: 'm', v: timeLeft.m },
                                        { l: 's', v: timeLeft.s },
                                    ].map((u) => (
                                        <span
                                            key={u.l}
                                            className="px-2 py-1 rounded-lg bg-white border border-purple-200 text-xs font-bold text-[#6D28D9]"
                                        >
                                            {String(u.v).padStart(2, '0')}
                                            {u.l}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="px-3 py-1 rounded-full bg-[#F3EEFF] text-[#6D28D9] text-xs font-semibold">
                                    {categoryName || (product.type === 'digital' ? 'Digital Study Edition' : 'Printed Study Book')}
                                </span>
                                {isLowStock && (
                                    <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                                        Only {product.stock_quantity} left
                                    </span>
                                )}
                                {isSoldOut && (
                                    <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[11px] font-semibold">
                                        Out of Stock
                                    </span>
                                )}
                            </div>

                            <h1 className="text-2xl sm:text-[28px] font-extrabold text-[#0F172A] tracking-tight leading-[1.16]">
                                {product.title}
                            </h1>

                            <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                                {cleanDescription ||
                                    'Official ItaloStudy resource designed for focused, exam-ready preparation.'}
                            </p>

                            {/* Rating & Student Proof Row */}
                            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-medium text-slate-600">
                                {avgRating ? (
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('reviews')}
                                        className="flex items-center gap-1.5 hover:text-[#6D28D9] transition-colors"
                                    >
                                        <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                                        <span className="font-bold text-[#0F172A]">{avgRating}/5</span>
                                        <span className="text-slate-400">({reviews.length} reviews)</span>
                                    </button>
                                ) : (
                                    <span className="flex items-center gap-1.5">
                                        <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                                        <span className="font-bold text-[#0F172A]">Verified Edition</span>
                                    </span>
                                )}
                                <span className="text-slate-300">|</span>
                                <span className="flex items-center gap-1.5">
                                    <Users className="w-3.5 h-3.5 text-[#6D28D9]" />
                                    <strong className="text-[#0F172A]">12,000+</strong> students
                                </span>
                            </div>
                        </div>

                        {/* Official Pre-made Bundle Upsell (if admin configured a bundle containing this book) */}
                        {matchingBundles.length > 0 && (
                            <div
                                onClick={() => navigate(`/${matchingBundles[0].slug}`)}
                                className="cursor-pointer rounded-2xl border-2 border-amber-300/90 bg-gradient-to-r from-amber-50 via-[#FFFBF0] to-purple-50 p-3.5 shadow-sm hover:shadow-md transition-all space-y-2"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-200/80 text-amber-900 text-[10px] font-bold">
                                        <Gem className="w-3 h-3" /> Complete Bundle · Best Value
                                    </span>
                                    <span className="text-xs font-extrabold text-[#6D28D9] tabular-nums">
                                        {formatPrice(matchingBundles[0].price)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-xs sm:text-[13px] font-bold text-[#0F172A] truncate">
                                            {matchingBundles[0].title}
                                        </p>
                                        <p className="text-[11px] text-slate-600 truncate">
                                            Includes this book + companion volumes at a bundle discount
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            if (pushItemToCart(matchingBundles[0], false)) navigate('/checkout');
                                        }}
                                        className="shrink-0 h-8 px-3 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-[11px] font-semibold transition-colors"
                                    >
                                        Get Bundle
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Interactive Build-Your-Bundle Selector Stack */}
                        <div className="space-y-2">
                            {selectableAddons.length > 0 && (
                                <div className="flex items-center justify-between gap-2 px-0.5">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                        {selectedAddonIds.length > 0
                                            ? `Your Bundle (${bundleItemsCount} Selected)`
                                            : customBundleTitle}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={toggleAllAddons}
                                        className={cn(
                                            'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all',
                                            allAddonsSelected
                                                ? 'bg-[#7C3AED] text-white shadow-sm'
                                                : 'bg-[#F3EEFF] hover:bg-purple-100 text-[#6D28D9]'
                                        )}
                                    >
                                        {allAddonsSelected ? (
                                            <>
                                                <Check className="w-3 h-3" /> All {1 + selectableAddons.length} Selected
                                            </>
                                        ) : (
                                            <>
                                                <Plus className="w-3 h-3" /> Bundle All {1 + selectableAddons.length}
                                            </>
                                        )}
                                    </button>
                                </div>
                            )}

                            {/* Current Selected Primary Product */}
                            <div className="rounded-2xl border-2 border-[#7C3AED] bg-white p-3.5 shadow-[0_6px_22px_-8px_rgba(124,58,237,0.22)] flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    <span className="w-5 h-5 rounded-md bg-[#7C3AED] text-white flex items-center justify-center shrink-0">
                                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                                    </span>
                                    <div className="min-w-0">
                                        <p className="text-sm font-bold text-[#0F172A] truncate">{product.title}</p>
                                        <p className="text-[11px] text-slate-500 truncate">
                                            {product.type === 'digital' ? 'Digital Edition · Instant PDF Access' : 'Physical Edition · Tracked Delivery'}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2.5 shrink-0">
                                    {discountPct && (
                                        <span className="hidden xs:inline-block px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                                            Save {discountPct}%
                                        </span>
                                    )}
                                    <div className="text-right tabular-nums">
                                        <div className="flex items-baseline justify-end gap-1.5">
                                            <span className="text-base font-extrabold text-[#0F172A]">
                                                {formatPrice(product.price)}
                                            </span>
                                            {product.discount_price && (
                                                <span className="text-[11px] text-slate-400 line-through">
                                                    {formatPrice(product.discount_price)}
                                                </span>
                                            )}
                                        </div>
                                        {companionPrice && (
                                            <div className="flex items-baseline justify-end gap-1 text-[11px] text-slate-500">
                                                <span>{companionPrice}</span>
                                                {companionDiscountPrice && (
                                                    <span className="text-[10px] text-slate-400 line-through">
                                                        {companionDiscountPrice}
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Multi-Select Companion Add-on Cards */}
                            {addonProducts.map((rp) => {
                                const isChecked = selectedAddonIds.includes(rp.id);
                                const rpDisabled = rp.stock_quantity === 0;
                                const rpCompanion =
                                    rp.price > 0
                                        ? currency.code === 'EUR'
                                            ? formatPrice(rp.price, 'EUR', 'INR')
                                            : formatPrice(rp.price, 'EUR', 'EUR')
                                        : null;
                                return (
                                    <div
                                        key={rp.id}
                                        onClick={() => !rpDisabled && toggleAddon(rp.id)}
                                        className={cn(
                                            'w-full rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2.5 transition-all select-none',
                                            rpDisabled
                                                ? 'border-slate-100 bg-slate-50 opacity-60 cursor-not-allowed'
                                                : isChecked
                                                    ? 'border-2 border-[#7C3AED] bg-[#FAF8FF] cursor-pointer shadow-sm'
                                                    : 'border-slate-200/90 hover:border-purple-300 bg-white cursor-pointer hover:bg-purple-50/20'
                                        )}
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <span
                                                className={cn(
                                                    'w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors',
                                                    isChecked
                                                        ? 'bg-[#7C3AED] border-[#7C3AED] text-white'
                                                        : 'bg-white border-slate-300'
                                                )}
                                            >
                                                {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                            </span>
                                            <div className="min-w-0">
                                                <p className="text-xs sm:text-[13px] font-bold text-[#0F172A] truncate">
                                                    + {rp.title}
                                                </p>
                                                <p className="text-[11px] text-slate-500 truncate">
                                                    {rp.type === 'digital' ? 'Digital Edition' : 'Printed Volume'}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <div className="text-right tabular-nums">
                                                <p className="text-sm font-extrabold text-[#0F172A]">
                                                    +{formatPrice(rp.price)}
                                                </p>
                                                {rpCompanion && (
                                                    <p className="text-[10.5px] text-slate-400">{rpCompanion}</p>
                                                )}
                                            </div>
                                            <button
                                                type="button"
                                                title={`Open ${rp.title}`}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    navigate(`/${rp.slug}`);
                                                }}
                                                className="p-1.5 rounded-lg text-slate-400 hover:text-[#6D28D9] hover:bg-purple-50 transition-colors"
                                            >
                                                <ExternalLink className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}

                            {/* Live Bundle Total Summary Strip when 2+ items selected */}
                            {selectedAddonIds.length > 0 && (
                                <div className="rounded-xl bg-[#F3EEFF] border border-purple-200 px-3.5 py-2.5 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-[#4C1D95]">
                                            Bundle Total ({bundleItemsCount} Items)
                                        </p>
                                        {bundleTotalCompanion && (
                                            <p className="text-[11px] text-[#6D28D9]/80 tabular-nums">
                                                Approx. {bundleTotalCompanion}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                                        {bundleSavePct && (
                                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                                                Save {bundleSavePct}%
                                            </span>
                                        )}
                                        <div className="text-right">
                                            <span className="text-base font-extrabold text-[#0F172A]">
                                                {formatPrice(bundleTotalPrice)}
                                            </span>
                                            {bundleAnchorTotal > bundleTotalPrice && (
                                                <span className="ml-1.5 text-xs text-slate-400 line-through">
                                                    {formatPrice(bundleAnchorTotal)}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Primary Actions */}
                        <div className="space-y-3 pt-1">
                            <div className="grid grid-cols-2 gap-3">
                                <button
                                    type="button"
                                    onClick={handleAddToCart}
                                    disabled={isSoldOut}
                                    className={cn(
                                        'h-11 px-3 rounded-xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all active:scale-[0.98]',
                                        isSoldOut
                                            ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                            : addedToCart
                                                ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                                                : 'bg-[#7C3AED] hover:bg-[#1E1B4B] text-white shadow-lg shadow-purple-500/20 hover:shadow-indigo-950/20 transition-colors duration-200'
                                    )}
                                >
                                    {isSoldOut ? (
                                        'Sold Out'
                                    ) : addedToCart ? (
                                        <>
                                            <Check className="w-4 h-4 shrink-0" /> Added!
                                        </>
                                    ) : selectedAddonIds.length > 0 ? (
                                        <>
                                            <ShoppingCart className="w-4 h-4 shrink-0" />
                                            <span className="truncate">Add Bundle ({bundleItemsCount})</span>
                                        </>
                                    ) : (
                                        <>
                                            <ShoppingCart className="w-4 h-4 shrink-0" /> Add to Cart
                                        </>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        if (pushItemsToCart(selectedBundleTargets, false)) navigate('/checkout');
                                    }}
                                    disabled={isSoldOut}
                                    className={cn(
                                        'h-11 px-3 rounded-xl font-semibold text-xs sm:text-sm border flex items-center justify-center gap-1.5 transition-all active:scale-[0.98]',
                                        isSoldOut
                                            ? 'border-slate-200 text-slate-300 cursor-not-allowed'
                                            : 'border-purple-200 bg-white hover:bg-purple-50 text-[#1E1B4B]'
                                    )}
                                >
                                    <Zap className="w-4 h-4 text-[#7C3AED] fill-[#7C3AED] shrink-0" />
                                    <span className="truncate">
                                        {selectedAddonIds.length > 0 ? `Buy ${bundleItemsCount} Books` : 'Buy Now'}
                                    </span>
                                </button>
                            </div>

                            {product.sample_url && (
                                <button
                                    type="button"
                                    onClick={() => window.open(product.sample_url!, '_blank', 'noopener,noreferrer')}
                                    className="w-full h-10 rounded-xl border border-purple-200 bg-purple-50/50 hover:bg-purple-50 text-[#6D28D9] text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                                >
                                    <Download className="w-3.5 h-3.5" /> Download / Preview Free Sample
                                </button>
                            )}

                            {/* Micro-Trust Row */}
                            <div className="pt-2 grid grid-cols-3 gap-2 border-t border-slate-200/70">
                                <div className="flex items-start gap-1.5">
                                    <ShieldCheck className="w-4 h-4 text-[#6D28D9] shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-[11px] font-bold text-[#0F172A] leading-tight">Secure Payment</p>
                                        <p className="text-[10px] text-slate-400 leading-tight">INR · EUR · USD</p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-1.5">
                                    {product.type === 'digital' ? (
                                        <Zap className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                                    ) : (
                                        <Truck className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                                    )}
                                    <div>
                                        <p className="text-[11px] font-bold text-[#0F172A] leading-tight">
                                            {product.type === 'digital' ? 'Instant Access' : 'Fast Dispatch'}
                                        </p>
                                        <p className="text-[10px] text-slate-400 leading-tight">
                                            {product.type === 'digital' ? 'Unlocked immediately' : 'Tracked courier'}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-1.5">
                                    <InfinityIcon className="w-4 h-4 text-[#6D28D9] shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-[11px] font-bold text-[#0F172A] leading-tight">One-Time Buy</p>
                                        <p className="text-[10px] text-slate-400 leading-tight">No recurring fees</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ── RIGHT SIDEBAR COLUMN (3/12): What's Included + Bundle Items + Offer Box ── */}
                    <aside className="lg:col-span-3 space-y-4 lg:sticky lg:top-24 lg:self-start lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto scrollbar-none min-w-0">
                        {product.is_bundle && bundleChildProducts.length > 0 && (
                            <div className="bg-white rounded-2xl border border-purple-200/80 p-5 shadow-sm space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <h2 className="text-sm font-bold text-[#0F172A]">Bundle Contents</h2>
                                    <span className="px-2 py-0.5 rounded-full bg-[#F3EEFF] text-[#6D28D9] text-[10px] font-bold">
                                        {bundleChildProducts.length} Books
                                    </span>
                                </div>
                                <ul className="space-y-2">
                                    {bundleChildProducts.map((child) => (
                                        <li key={child.id}>
                                            <Link
                                                to={`/${child.slug}`}
                                                className="flex items-center gap-2.5 text-xs text-slate-700 hover:text-[#6D28D9] transition-colors"
                                            >
                                                <span className="w-4 h-4 rounded-full bg-purple-100 text-[#6D28D9] flex items-center justify-center shrink-0">
                                                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                                                </span>
                                                <span className="truncate font-medium">{child.title}</span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* What's Included Card */}
                        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-3.5">
                            <h2 className="text-sm font-bold text-[#0F172A]">What&apos;s Included?</h2>
                            <ul className="space-y-2.5">
                                {includedItems.map((item, i) => (
                                    <li key={i} className="flex items-start gap-2.5 text-xs text-slate-600 leading-snug">
                                        <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                                        </span>
                                        <span>{item}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* Special Offer / Coupon Callout */}
                        <div className="bg-[#F3EEFF] border border-purple-200/80 rounded-2xl p-5 space-y-2.5">
                            <div className="flex items-center justify-between gap-2 text-[#6D28D9]">
                                <div className="flex items-center gap-2">
                                    <Gift className="w-4 h-4" />
                                    <h3 className="text-sm font-bold">Launch Offer · 20% OFF</h3>
                                </div>
                                <span className="px-2 py-0.5 rounded-full bg-amber-300/90 text-[#0E0A2B] text-[10px] font-extrabold uppercase tracking-wider">
                                    Storewide
                                </span>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">
                                {discountPct ? (
                                    <>
                                        Save <strong className="text-[#0F172A]">{discountPct}%</strong> on{' '}
                                        <strong className="text-[#0F172A]">{product.title}</strong>, plus get an extra{' '}
                                        <strong className="text-[#6D28D9]">20% OFF</strong> at checkout with coupon code:
                                    </>
                                ) : (
                                    <>
                                        Get an extra <strong className="text-[#6D28D9]">20% OFF</strong> on{' '}
                                        <strong className="text-[#0F172A]">{product.title}</strong> for a limited time using code:
                                    </>
                                )}
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    navigator.clipboard?.writeText('LAUNCH20');
                                    toast.success('LAUNCH20 copied! Paste it at checkout for 20% OFF.');
                                }}
                                className="w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-white border border-purple-200 hover:border-[#6D28D9] transition-colors group"
                            >
                                <span className="font-mono font-extrabold text-sm tracking-widest text-[#0E0A2B]">
                                    LAUNCH20
                                </span>
                                <span className="px-2.5 py-1 rounded-lg bg-[#6D28D9] group-hover:bg-[#1E1B4B] text-white text-[10.5px] font-bold uppercase tracking-wider transition-colors">
                                    Copy Code
                                </span>
                            </button>
                        </div>
                    </aside>
                </div>

                {/* ── Tabbed Information Bar ───────────────────────────── */}
                <section className="pt-2 space-y-6">
                    <div className="border-b border-slate-200 flex items-center gap-6 sm:gap-8 overflow-x-auto scrollbar-none">
                        {(
                            [
                                { id: 'overview', label: 'Overview' },
                                { id: 'details', label: 'Specs & Delivery' },
                                { id: 'reviews', label: `Reviews (${reviews.length})` },
                                { id: 'faqs', label: `FAQs (${faqsList.length})` },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={cn(
                                    'pb-3 text-sm whitespace-nowrap border-b-2 transition-colors',
                                    activeTab === tab.id
                                        ? 'border-[#7C3AED] text-[#6D28D9] font-bold'
                                        : 'border-transparent text-slate-500 hover:text-[#0F172A] font-medium'
                                )}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* TAB 1: Overview */}
                    {activeTab === 'overview' && (
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                            <div className="lg:col-span-5 space-y-3 min-w-0">
                                <h2 className="text-lg font-bold text-[#0F172A]">About This Product</h2>
                                <FormattedProductDescription
                                    raw={product.description}
                                    fallback={`${product.title} is an official ItaloStudy resource crafted to help students master key concepts and succeed with confidence.`}
                                />
                            </div>

                            <div className="lg:col-span-7 lg:sticky lg:top-24 lg:self-start min-w-0 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                                {[
                                    { icon: Target, label: 'Exam-Aligned Content', sub: 'Real syllabus match' },
                                    { icon: BarChart3, label: 'Structured Practice', sub: 'Progressive mastery' },
                                    { icon: BookOpen, label: 'Detailed Solutions', sub: 'Step-by-step keys' },
                                    { icon: RefreshCw, label: 'Regular Updates', sub: 'Latest revisions' },
                                    product.type === 'digital'
                                        ? { icon: Zap, label: 'Instant Access', sub: 'Start immediately' }
                                        : { icon: Truck, label: 'Tracked Delivery', sub: 'Fast EU & global post' },
                                    { icon: ShieldCheck, label: 'Licensed Edition', sub: 'Account-linked copy' },
                                    { icon: Clock, label: 'Exam Pacing', sub: 'Build speed & timing' },
                                    { icon: Award, label: '12,000+ Students', sub: 'Trusted prep series' },
                                ].map((tile, i) => (
                                    <div
                                        key={i}
                                        className="bg-[#F5F2FF] border border-purple-100/90 hover:border-purple-200 rounded-2xl p-3.5 sm:p-4 flex flex-col items-center justify-center text-center gap-2 min-h-[118px] transition-colors"
                                    >
                                        <div className="w-10 h-10 rounded-xl bg-white border border-purple-100 flex items-center justify-center text-[#6D28D9] shadow-sm">
                                            <tile.icon className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-[#1E1B4B] leading-snug">{tile.label}</p>
                                            <p className="text-[10.5px] text-slate-500 mt-0.5 leading-tight">{tile.sub}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* TAB 2: Specs & Delivery */}
                    {activeTab === 'details' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
                                <div className="flex items-center gap-2.5">
                                    <Package className="w-5 h-5 text-[#6D28D9]" />
                                    <h3 className="text-base font-bold text-[#0F172A]">Edition Specifications</h3>
                                </div>
                                <dl className="divide-y divide-slate-100 text-sm">
                                    <div className="py-2.5 flex justify-between gap-4">
                                        <dt className="text-slate-500">Format</dt>
                                        <dd className="font-semibold text-[#0F172A]">
                                            {product.type === 'digital' ? 'Digital PDF & Online Reader' : 'Printed Volume'}
                                        </dd>
                                    </div>
                                    {categoryName && (
                                        <div className="py-2.5 flex justify-between gap-4">
                                            <dt className="text-slate-500">Series / Category</dt>
                                            <dd className="font-semibold text-[#0F172A]">{categoryName}</dd>
                                        </div>
                                    )}
                                    <div className="py-2.5 flex justify-between gap-4">
                                        <dt className="text-slate-500">Availability</dt>
                                        <dd className="font-semibold text-emerald-600">
                                            {isSoldOut ? 'Out of Stock' : 'In Stock'}
                                        </dd>
                                    </div>
                                    <div className="py-2.5 flex justify-between gap-4">
                                        <dt className="text-slate-500">Bundle</dt>
                                        <dd className="font-semibold text-[#0F172A]">
                                            {product.is_bundle ? 'Multi-Item Bundle' : 'Single Edition'}
                                        </dd>
                                    </div>
                                </dl>
                            </div>

                            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
                                <div className="flex items-center gap-2.5">
                                    <ShieldCheck className="w-5 h-5 text-[#6D28D9]" />
                                    <h3 className="text-base font-bold text-[#0F172A]">
                                        {product.type === 'digital' ? 'Instant Digital Delivery' : 'Shipping & Dispatch'}
                                    </h3>
                                </div>
                                <p className="text-sm text-slate-600 leading-relaxed">
                                    {product.type === 'digital'
                                        ? 'Your purchase is unlocked immediately in My Orders. Read directly inside our protected viewer or download a watermarked personal PDF copy licensed to your account.'
                                        : 'Printed orders are packed carefully and dispatched via tracked courier across Europe and worldwide. Tracking numbers appear directly in My Orders.'}
                                </p>
                                {product.type === 'digital' && (
                                    <p className="text-xs text-slate-400 italic">
                                        Note: Digital products are non-refundable once accessed or downloaded.
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    {/* TAB 3: Reviews */}
                    {activeTab === 'reviews' && (
                        <div className="space-y-6">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6">
                                <div className="flex items-center gap-4">
                                    <div className="text-center px-3">
                                        <div className="text-3xl font-extrabold text-[#0F172A]">
                                            {avgRating || '5.0'}
                                        </div>
                                        <div className="text-[11px] font-semibold text-slate-400">out of 5</div>
                                    </div>
                                    <div className="h-10 w-px bg-slate-200" />
                                    <div>
                                        <div className="flex gap-0.5 mb-1">
                                            {[1, 2, 3, 4, 5].map((s) => (
                                                <Star
                                                    key={s}
                                                    className={cn(
                                                        'w-4 h-4',
                                                        s <= Math.round(Number(avgRating || 5))
                                                            ? 'text-amber-400 fill-amber-400'
                                                            : 'text-slate-200'
                                                    )}
                                                />
                                            ))}
                                        </div>
                                        <p className="text-xs font-medium text-slate-500">
                                            {reviews.length === 0
                                                ? 'Be the first verified student to review'
                                                : `Based on ${reviews.length} verified reviews`}
                                        </p>
                                    </div>
                                </div>

                                {!showReviewForm && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (!user) navigate('/auth');
                                            else setShowReviewForm(true);
                                        }}
                                        className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white text-xs font-semibold flex items-center gap-2 self-start sm:self-center shadow-md shadow-purple-500/20"
                                    >
                                        <Pencil className="w-3.5 h-3.5" /> Write Review
                                    </button>
                                )}
                            </div>

                            <AnimatePresence>
                                {showReviewForm && (
                                    <motion.form
                                        onSubmit={handleSubmitReview}
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        exit={{ opacity: 0, height: 0 }}
                                        className="bg-white rounded-2xl border-2 border-purple-300 p-6 space-y-4 overflow-hidden"
                                    >
                                        <div className="flex items-center justify-between">
                                            <h3 className="font-bold text-base text-[#0F172A]">Share Your Experience</h3>
                                            <button
                                                type="button"
                                                onClick={() => setShowReviewForm(false)}
                                                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            {[1, 2, 3, 4, 5].map((star) => (
                                                <button
                                                    key={star}
                                                    type="button"
                                                    onClick={() => setReviewForm({ ...reviewForm, rating: star })}
                                                >
                                                    <Star
                                                        className={cn(
                                                            'w-7 h-7',
                                                            star <= reviewForm.rating
                                                                ? 'text-amber-400 fill-amber-400'
                                                                : 'text-slate-200'
                                                        )}
                                                    />
                                                </button>
                                            ))}
                                        </div>
                                        <input
                                            required
                                            placeholder="Review headline"
                                            value={reviewForm.title}
                                            onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
                                            className="w-full h-11 px-4 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-[#7C3AED]"
                                        />
                                        <textarea
                                            required
                                            placeholder="How did this book or resource help your preparation?"
                                            value={reviewForm.body}
                                            onChange={(e) => setReviewForm({ ...reviewForm, body: e.target.value })}
                                            className="w-full h-28 p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-[#7C3AED] resize-none"
                                        />
                                        <div className="flex justify-end">
                                            <button
                                                type="submit"
                                                disabled={isSubmittingReview}
                                                className="h-10 px-6 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold disabled:opacity-50"
                                            >
                                                {isSubmittingReview ? 'Submitting...' : 'Submit Review'}
                                            </button>
                                        </div>
                                    </motion.form>
                                )}
                            </AnimatePresence>

                            {reviews.length === 0 ? (
                                <div className="py-16 text-center bg-white rounded-2xl border border-slate-200/80">
                                    <Star className="w-10 h-10 mx-auto mb-2 text-slate-200" />
                                    <p className="text-sm font-semibold text-slate-500">No reviews yet.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {reviews.slice(0, visibleReviews).map((r, i) => (
                                        <div
                                            key={r.id || i}
                                            className="bg-white rounded-2xl p-5 border border-slate-200/80 space-y-3"
                                        >
                                            <div className="flex items-center justify-between gap-3">
                                                <div className="flex gap-0.5">
                                                    {[...Array(5)].map((_, idx) => (
                                                        <Star
                                                            key={idx}
                                                            className={cn(
                                                                'w-3.5 h-3.5',
                                                                idx < r.rating
                                                                    ? 'text-amber-400 fill-amber-400'
                                                                    : 'text-slate-200'
                                                            )}
                                                        />
                                                    ))}
                                                </div>
                                                <span className="text-[11px] text-slate-400">
                                                    {new Date(r.created_at).toLocaleDateString()}
                                                </span>
                                            </div>
                                            <h4 className="font-bold text-sm text-[#0F172A]">{r.title}</h4>
                                            <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                                                {r.body}
                                            </p>
                                            <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-xs">
                                                <span className="font-semibold text-[#0F172A]">{r.user_name}</span>
                                                <span className="text-emerald-600 font-medium flex items-center gap-1 text-[11px]">
                                                    <CheckCircle2 className="w-3 h-3" /> Verified Student
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {visibleReviews < reviews.length && (
                                <button
                                    type="button"
                                    onClick={() => setVisibleReviews((v) => v + 6)}
                                    className="w-full py-3 rounded-xl border border-dashed border-purple-200 text-[#6D28D9] text-xs font-semibold hover:bg-purple-50 transition-colors"
                                >
                                    Load More Reviews ({reviews.length - visibleReviews} remaining)
                                </button>
                            )}
                        </div>
                    )}

                    {/* TAB 4: FAQs */}
                    {activeTab === 'faqs' && (
                        <div className="space-y-3">
                            {faqsList.map((faq, idx) => (
                                <div key={idx} className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                                    <button
                                        type="button"
                                        onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                                        className="w-full px-5 py-4 flex items-center justify-between text-left gap-4"
                                    >
                                        <span className="text-sm font-bold text-[#0F172A]">{faq.question}</span>
                                        <ChevronDown
                                            className={cn(
                                                'w-4 h-4 text-slate-400 transition-transform shrink-0',
                                                openFaq === idx && 'rotate-180 text-[#6D28D9]'
                                            )}
                                        />
                                    </button>
                                    <AnimatePresence>
                                        {openFaq === idx && (
                                            <motion.div
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: 'auto', opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                className="overflow-hidden"
                                            >
                                                <div className="px-5 pb-4 pt-2 border-t border-slate-100 text-sm text-slate-600 leading-relaxed">
                                                    {faq.answer}
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                {/* ── Related Products ───────────────────────────────── */}
                {relatedProducts.length > 0 && (
                    <section className="pt-4 border-t border-slate-200/70 space-y-5">
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight">
                                You Might Also Like
                            </h2>
                            <Link
                                to="/products"
                                className="text-xs font-semibold text-[#6D28D9] hover:text-[#4C1D95] flex items-center gap-1"
                            >
                                View Catalogue <ChevronRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 pt-2">
                            {relatedProducts.map((rp) => (
                                <BookCard
                                    key={rp.id}
                                    product={rp}
                                    navigate={navigate}
                                    addedId={null}
                                    onAddToCart={handleCardAddToCart}
                                    categoryName={categoryName}
                                />
                            ))}
                        </div>
                    </section>
                )}
            </main>

            {/* ── Sticky Mobile Bottom Action Bar ───────────────────── */}
            <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-purple-100 px-4 py-3 shadow-[0_-8px_24px_-8px_rgba(30,27,75,0.12)]">
                <div className="flex items-center justify-between gap-3 max-w-xl mx-auto">
                    <div className="min-w-0 tabular-nums">
                        <div className="flex items-baseline gap-1.5">
                            <span className="text-lg font-extrabold text-[#0F172A]">
                                {formatPrice(bundleTotalPrice)}
                            </span>
                            {bundleAnchorTotal > bundleTotalPrice && (
                                <span className="text-xs text-slate-400 line-through">
                                    {formatPrice(bundleAnchorTotal)}
                                </span>
                            )}
                        </div>
                        <p className="text-[10.5px] text-slate-500 truncate">
                            {selectedAddonIds.length > 0
                                ? `Bundle · ${bundleItemsCount} Books Selected`
                                : product.title}
                        </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={handleAddToCart}
                            disabled={isSoldOut}
                            className="h-10 px-4 rounded-xl bg-[#7C3AED] hover:bg-[#1E1B4B] text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-purple-500/20 transition-colors duration-200 disabled:bg-slate-200 disabled:text-slate-400"
                        >
                            {isSoldOut ? (
                                'Sold Out'
                            ) : addedToCart ? (
                                <>
                                    <Check className="w-3.5 h-3.5" /> Added
                                </>
                            ) : selectedAddonIds.length > 0 ? (
                                <>
                                    <ShoppingCart className="w-3.5 h-3.5" /> Add ({bundleItemsCount})
                                </>
                            ) : (
                                <>
                                    <ShoppingCart className="w-3.5 h-3.5" /> Add
                                </>
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                if (pushItemsToCart(selectedBundleTargets, false)) navigate('/checkout');
                            }}
                            disabled={isSoldOut}
                            className="h-10 px-3.5 rounded-xl border border-purple-200 bg-white text-[#1E1B4B] text-xs font-semibold disabled:opacity-40"
                        >
                            {selectedAddonIds.length > 0 ? 'Buy Bundle' : 'Buy Now'}
                        </button>
                    </div>
                </div>
            </div>

            {/* ── Studio Gallery Lightbox ───────────────────────────── */}
            <AnimatePresence>
                {isLightboxOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.18 }}
                        className="fixed inset-0 z-[200] bg-[#0B0D14]/95 backdrop-blur-md text-white flex flex-col select-none"
                    >
                        {/* Minimal Studio Top Bar */}
                        <div className="h-14 px-4 sm:px-6 border-b border-white/10 bg-[#0F121B]/90 flex items-center justify-between gap-4 shrink-0">
                            <div className="flex items-center gap-3 min-w-0">
                                <span className="text-xs font-medium tabular-nums px-2 py-0.5 rounded bg-white/10 text-white/90 shrink-0">
                                    {activeImage + 1} / {images.length}
                                </span>
                                <h4 className="text-xs sm:text-sm font-semibold text-white/90 truncate">
                                    {product.title}
                                </h4>
                            </div>

                            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                                {/* Zoom Controls */}
                                <div className="flex items-center bg-white/[0.07] border border-white/10 rounded-lg p-0.5">
                                    <button
                                        type="button"
                                        aria-label="Zoom out"
                                        disabled={lightboxZoom <= 1}
                                        onClick={() => setLightboxZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
                                        className="w-7 h-7 rounded-md flex items-center justify-center text-white/80 hover:bg-white/10 disabled:opacity-30 transition-colors"
                                    >
                                        <ZoomOut className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="px-2 text-[11px] font-medium tabular-nums text-white/80 min-w-[44px] text-center">
                                        {Math.round(lightboxZoom * 100)}%
                                    </span>
                                    <button
                                        type="button"
                                        aria-label="Zoom in"
                                        disabled={lightboxZoom >= 2.5}
                                        onClick={() => setLightboxZoom((z) => Math.min(2.5, Number((z + 0.5).toFixed(1))))}
                                        className="w-7 h-7 rounded-md flex items-center justify-center text-white/80 hover:bg-white/10 disabled:opacity-30 transition-colors"
                                    >
                                        <ZoomIn className="w-3.5 h-3.5" />
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    aria-label="Close gallery"
                                    onClick={() => setIsLightboxOpen(false)}
                                    className="h-8 px-2.5 sm:px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center gap-1.5 text-xs font-medium transition-colors"
                                >
                                    <X className="w-4 h-4" />
                                    <span className="hidden sm:inline">Close</span>
                                </button>
                            </div>
                        </div>

                        {/* Stage Area (Click backdrop to close, swipe/keys to navigate) */}
                        <div
                            onClick={(e) => {
                                if (e.target === e.currentTarget) setIsLightboxOpen(false);
                            }}
                            className="flex-1 relative flex items-center justify-center p-4 sm:p-8 overflow-auto"
                        >
                            {images.length > 1 && (
                                <>
                                    <button
                                        type="button"
                                        aria-label="Previous image"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setLightboxZoom(1);
                                            setActiveImage((prev) => (prev > 0 ? prev - 1 : images.length - 1));
                                        }}
                                        className="hidden sm:flex fixed left-4 md:left-7 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-[#181C28]/90 hover:bg-[#23293A] border border-white/15 text-white items-center justify-center shadow-xl transition-all"
                                    >
                                        <ChevronLeft className="w-5 h-5" />
                                    </button>
                                    <button
                                        type="button"
                                        aria-label="Next image"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setLightboxZoom(1);
                                            setActiveImage((prev) => (prev < images.length - 1 ? prev + 1 : 0));
                                        }}
                                        className="hidden sm:flex fixed right-4 md:right-7 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-[#181C28]/90 hover:bg-[#23293A] border border-white/15 text-white items-center justify-center shadow-xl transition-all"
                                    >
                                        <ChevronRight className="w-5 h-5" />
                                    </button>
                                </>
                            )}

                            <motion.div
                                key={activeImage}
                                initial={{ opacity: 0, scale: 0.98 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ duration: 0.16 }}
                                drag={images.length > 1 && lightboxZoom === 1 ? 'x' : false}
                                dragConstraints={{ left: 0, right: 0 }}
                                onDragEnd={(_, info) => {
                                    if (info.offset.x < -50) {
                                        setActiveImage((prev) => (prev < images.length - 1 ? prev + 1 : 0));
                                    } else if (info.offset.x > 50) {
                                        setActiveImage((prev) => (prev > 0 ? prev - 1 : images.length - 1));
                                    }
                                }}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setLightboxZoom((z) => (z === 1 ? 1.5 : 1));
                                }}
                                className={cn(
                                    'relative flex items-center justify-center transition-transform duration-200',
                                    lightboxZoom === 1 ? 'cursor-zoom-in max-h-full max-w-full' : 'cursor-zoom-out'
                                )}
                                style={{
                                    transform: `scale(${lightboxZoom})`,
                                    transformOrigin: 'center center',
                                }}
                            >
                                <img
                                    src={optimizeStoreImage(images[activeImage], 1600, 'auto:best')}
                                    alt={product.title}
                                    loading="eager"
                                    decoding="async"
                                    className="max-h-[calc(100vh-180px)] max-w-[92vw] sm:max-w-[82vw] w-auto h-auto object-contain rounded-lg shadow-[0_24px_70px_rgba(0,0,0,0.75)] ring-1 ring-white/10 bg-white"
                                />
                            </motion.div>
                        </div>

                        {/* Dark Studio Filmstrip Dock */}
                        {images.length > 1 && (
                            <div className="py-3 px-4 border-t border-white/10 bg-[#0F121B]/95 shrink-0">
                                <div className="flex items-center justify-center gap-2 overflow-x-auto scrollbar-none max-w-4xl mx-auto">
                                    {images.map((img, idx) => (
                                        <button
                                            type="button"
                                            key={idx}
                                            onClick={() => {
                                                setLightboxZoom(1);
                                                setActiveImage(idx);
                                            }}
                                            className={cn(
                                                'w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden transition-all shrink-0 bg-white p-0.5',
                                                activeImage === idx
                                                    ? 'ring-2 ring-[#8B5CF6] opacity-100 scale-105'
                                                    : 'opacity-45 hover:opacity-85 ring-1 ring-white/15'
                                            )}
                                        >
                                            <img src={optimizeStoreImage(img, 200)} alt="" loading="lazy" decoding="async" className="w-full h-full object-contain rounded-[4px]" />
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>

            <StoreFooter />
            <CartOverlay isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
            <SocialProofToasts products={[product]} />
        </div>
    );
}
