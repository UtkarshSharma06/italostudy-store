import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Star, ShoppingCart, Check, Crown, Gem, Flame, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { optimizeStoreImage, buildCloudinarySrcSet } from '@/lib/imageOptimizer';

export interface StoreBookProduct {
    id: string;
    title: string;
    slug: string;
    description?: string | null;
    price: number;
    discount_price: number | null;
    type: 'digital' | 'physical';
    images: string[];
    category_id?: string | null;
    stock_quantity?: number | null;
    badge_label?: string | null;
    metadata?: Record<string, any> | null;
    avgRating?: number | null;
    reviewCount?: number;
}

const CARD_BADGE_MAP: Record<
    string,
    { label: string; cls: string; iconCls?: string; icon: typeof Crown; solidCta?: boolean }
> = {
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
        solidCta: true,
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
        solidCta: true,
    },
    new_release: {
        label: 'New Release',
        cls: 'bg-[#0F172A] text-white',
        iconCls: 'text-purple-300',
        icon: Sparkles,
    },
};

interface BookCardProps {
    product: StoreBookProduct;
    navigate: ReturnType<typeof useNavigate>;
    addedId: string | null;
    onAddToCart: (p: any, e: React.MouseEvent) => void;
    variant?: 'default' | 'compact' | 'list';
    categoryName?: string;
    badgeLabel?: string | null;
    priority?: boolean;
}

export function BookCard({
    product,
    navigate,
    addedId,
    onAddToCart,
    variant = 'default',
    categoryName,
    badgeLabel,
    priority = false,
}: BookCardProps) {
    const isAdded = addedId === product.id;
    const { formatPrice, currency } = useCurrency();
    const discountPct =
        product.discount_price && product.price < product.discount_price
            ? Math.round((1 - product.price / product.discount_price) * 100)
            : null;
    const resolvedBadgeKey = badgeLabel ?? product.badge_label ?? product.metadata?.badge_label ?? '';
    const resolvedBadge = resolvedBadgeKey ? CARD_BADGE_MAP[resolvedBadgeKey] : null;
    const emphasizeCta = !!resolvedBadge?.solidCta;

    const [isWishlisted, setIsWishlisted] = useState(false);

    useEffect(() => {
        const readWishlist = () => {
            try {
                const wishlist = JSON.parse(localStorage.getItem('italostudy_wishlist') || '[]');
                setIsWishlisted(wishlist.some((item: any) => item.id === product.id));
            } catch {
                setIsWishlisted(false);
            }
        };
        readWishlist();
        window.addEventListener('wishlist-updated', readWishlist);
        return () => window.removeEventListener('wishlist-updated', readWishlist);
    }, [product.id]);

    const toggleWishlist = (e: React.MouseEvent) => {
        e.stopPropagation();
        try {
            const wishlist = JSON.parse(localStorage.getItem('italostudy_wishlist') || '[]');
            if (isWishlisted) {
                const updated = wishlist.filter((item: any) => item.id !== product.id);
                localStorage.setItem('italostudy_wishlist', JSON.stringify(updated));
                setIsWishlisted(false);
            } else {
                wishlist.push({
                    id: product.id,
                    title: product.title,
                    price: product.price,
                    image: product.images?.[0] || '',
                    slug: String(product.slug || '').trim(),
                    type: product.type,
                });
                localStorage.setItem('italostudy_wishlist', JSON.stringify(wishlist));
                setIsWishlisted(true);
            }
            window.dispatchEvent(new Event('wishlist-updated'));
        } catch {
            // ignore storage errors
        }
    };

    const rawCoverSrc =
        Array.isArray(product.images) && product.images.length > 0
            ? product.images[0]
            : `https://placehold.co/400x400/F3EEFF/6D28D9?text=${encodeURIComponent(product.title.slice(0, 12))}`;
    const coverSrc = optimizeStoreImage(rawCoverSrc, 480);
    const coverSrcSet = buildCloudinarySrcSet(rawCoverSrc, [320, 480, 640]);

    const stockQty = product.stock_quantity ?? -1;
    const isLowStock = stockQty > 0 && stockQty <= 10;
    const isSoldOut = stockQty === 0;
    const cleanDescription = product.description
        ? product.description.replace(/<[^>]*>?/gm, '').trim()
        : '';

    const primaryPrice = formatPrice(product.price);
    const companionPrice =
        product.price > 0
            ? currency.code === 'EUR'
                ? formatPrice(product.price, 'EUR', 'INR')
                : formatPrice(product.price, 'EUR', 'EUR')
            : null;

    const pillLabel = categoryName || (product.type === 'digital' ? 'Digital Series' : 'Print Edition');
    const isTealTag =
        pillLabel.toLowerCase().includes('international') ||
        pillLabel.toLowerCase().includes('print') ||
        product.type === 'physical';

    if (variant === 'list') {
        return (
            <article
                onClick={() => navigate(`/${String(product.slug || '').trim()}`)}
                className="group bg-white rounded-2xl border border-slate-200/80 hover:border-purple-300 transition-all duration-300 hover:shadow-[0_14px_32px_-12px_rgba(109,40,217,0.16)] cursor-pointer flex gap-5 p-4 sm:p-5 relative"
            >
                <div className="w-28 sm:w-36 h-28 sm:h-36 rounded-xl bg-gradient-to-b from-[#F8F6FF] to-white border border-purple-100/70 flex items-center justify-center p-2.5 shrink-0 relative overflow-hidden">
                    <img
                        src={optimizeStoreImage(rawCoverSrc, 320)}
                        alt={product.title}
                        className="max-h-full max-w-full w-auto h-auto object-contain group-hover:scale-105 transition-transform duration-300"
                        loading={priority ? 'eager' : 'lazy'}
                        decoding="async"
                    />
                </div>

                <div className="flex flex-1 flex-col min-w-0">
                    <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1.5 min-w-0">
                            <div className="flex items-center flex-wrap gap-2">
                                <span
                                    className={cn(
                                        'px-2.5 py-0.5 rounded-full text-[10px] font-semibold',
                                        isTealTag
                                            ? 'bg-teal-50 text-teal-700'
                                            : 'bg-purple-50 text-[#7C3AED]'
                                    )}
                                >
                                    {pillLabel}
                                </span>
                                {resolvedBadge && (() => {
                                    const BadgeIcon = resolvedBadge.icon;
                                    return (
                                        <span className={cn('relative is-badge-sheen whitespace-nowrap inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider', resolvedBadge.cls)}>
                                            <BadgeIcon className={cn('w-3 h-3 shrink-0', resolvedBadge.iconCls)} /> {resolvedBadge.label}
                                        </span>
                                    );
                                })()}
                                {discountPct && (
                                    <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[10px] font-bold">
                                        -{discountPct}% OFF
                                    </span>
                                )}
                                {isLowStock && (
                                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-semibold">
                                        Only {product.stock_quantity} left
                                    </span>
                                )}
                            </div>
                            <h3 className="text-base sm:text-lg font-bold text-[#0F172A] leading-snug group-hover:text-[#6D28D9] transition-colors line-clamp-2">
                                {product.title}
                            </h3>
                        </div>

                        <button
                            type="button"
                            aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                            onClick={toggleWishlist}
                            className="w-8 h-8 rounded-full border border-slate-200 bg-white flex items-center justify-center text-slate-400 hover:text-rose-500 hover:border-rose-200 transition-colors shrink-0"
                        >
                            <Heart className={cn('w-3.5 h-3.5', isWishlisted && 'fill-rose-500 text-rose-500')} />
                        </button>
                    </div>

                    {cleanDescription && (
                        <p className="text-xs text-slate-500 leading-relaxed line-clamp-2 mt-1.5 hidden sm:block">
                            {cleanDescription}
                        </p>
                    )}

                    <div className="mt-auto pt-3 flex items-center justify-between gap-4 border-t border-slate-100">
                        <div className="flex items-baseline gap-2 tabular-nums">
                            <span className="text-lg font-extrabold text-[#0F172A]">{primaryPrice}</span>
                            {product.discount_price ? (
                                <span className="text-xs text-slate-400 line-through">
                                    {formatPrice(product.discount_price)}
                                </span>
                            ) : (
                                companionPrice && (
                                    <span className="text-xs text-slate-400 font-medium">{companionPrice}</span>
                                )
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={(e) => onAddToCart(product, e)}
                            disabled={isSoldOut}
                            className={cn(
                                'h-9 px-5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 shrink-0',
                                isSoldOut
                                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                    : isAdded
                                        ? 'bg-emerald-500 text-white'
                                        : 'bg-[#7C3AED] hover:bg-[#1E1B4B] text-white shadow-sm shadow-purple-500/20 hover:shadow-md hover:shadow-indigo-950/20'
                            )}
                        >
                            {isSoldOut ? (
                                'Sold Out'
                            ) : isAdded ? (
                                <>
                                    <Check className="w-3.5 h-3.5" /> Added
                                </>
                            ) : (
                                <>
                                    <ShoppingCart className="w-3.5 h-3.5" /> Add to Cart
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </article>
        );
    }

    return (
        <article
            role="link"
            tabIndex={0}
            onClick={() => navigate(`/${String(product.slug || '').trim()}`)}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/${String(product.slug || '').trim()}`);
                }
            }}
            className={cn(
                'group bg-white rounded-2xl border transition-all duration-300 cursor-pointer flex flex-col relative',
                resolvedBadge || emphasizeCta
                    ? 'border-purple-200/90 shadow-[0_8px_28px_-10px_rgba(124,58,237,0.16)] hover:shadow-[0_16px_36px_-10px_rgba(124,58,217,0.25)]'
                    : 'border-slate-200/80 shadow-[0_4px_18px_-8px_rgba(15,23,42,0.08)] hover:border-purple-300 hover:shadow-[0_14px_30px_-10px_rgba(124,58,237,0.16)]',
                'hover:-translate-y-0.5',
                variant === 'compact' ? 'w-52 sm:w-56 shrink-0' : 'w-full'
            )}
        >
            {/* Book / Product Showcase Frame */}
            <div className="relative h-36 sm:h-48 px-3 sm:px-4 pt-9 sm:pt-8 pb-2 flex items-center justify-center rounded-t-2xl bg-gradient-to-b from-[#FAF8FF] to-white overflow-hidden">
                {/* Flush Editorial Corner Ribbon */}
                {resolvedBadge ? (() => {
                    const BadgeIcon = resolvedBadge.icon;
                    return (
                        <span
                            className={cn(
                                'is-badge-sheen absolute top-0 right-0 z-20 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1 rounded-bl-xl text-[10px] font-bold uppercase tracking-wider shadow-sm transition-all duration-300 group-hover:px-3.5',
                                resolvedBadge.cls
                            )}
                        >
                            <BadgeIcon className={cn('w-3 h-3 shrink-0', resolvedBadge.iconCls)} />
                            <span>{resolvedBadge.label}</span>
                        </span>
                    );
                })() : discountPct ? (
                    <span className="is-badge-sheen absolute top-0 right-0 z-20 whitespace-nowrap inline-flex items-center px-2.5 py-1 rounded-bl-xl bg-[#B91C1C] text-white text-[10px] font-bold uppercase tracking-wider shadow-sm">
                        -{discountPct}% OFF
                    </span>
                ) : null}

                <img
                    src={coverSrc}
                    srcSet={coverSrcSet}
                    sizes="(max-width: 640px) 46vw, 240px"
                    alt={product.title}
                    className="max-h-full max-w-full w-auto h-auto object-contain drop-shadow-[0_10px_18px_rgba(30,27,75,0.16)] group-hover:scale-105 transition-transform duration-300"
                    loading={priority ? 'eager' : 'lazy'}
                    decoding="async"
                />

                {isLowStock && (
                    <span className="absolute bottom-2 left-2.5 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[9.5px] font-bold">
                        Only {product.stock_quantity} left
                    </span>
                )}

                <button
                    type="button"
                    aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                    onClick={toggleWishlist}
                    className={cn(
                        'absolute top-2.5 left-2.5 sm:top-3 sm:left-3 w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-white/95 border border-slate-200 flex items-center justify-center text-slate-400 hover:text-rose-500 hover:border-rose-200 transition-all shadow-sm z-10',
                        isWishlisted ? 'opacity-100' : 'opacity-100 lg:opacity-0 lg:group-hover:opacity-100'
                    )}
                >
                    <Heart className={cn('w-3.5 h-3.5', isWishlisted && 'fill-rose-500 text-rose-500')} />
                </button>
            </div>

            {/* Card Body */}
            <div className="p-3 sm:p-4 pt-2 flex flex-col flex-1">
                <div className="flex items-center justify-between gap-2">
                    <span
                        className={cn(
                            'px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold truncate max-w-[75%]',
                            isTealTag ? 'bg-teal-50 text-teal-700' : 'bg-[#F3EEFF] text-[#7C3AED]'
                        )}
                    >
                        {pillLabel}
                    </span>

                    {product.avgRating ? (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 shrink-0 tabular-nums">
                            <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                            {Number(product.avgRating).toFixed(1)}
                        </span>
                    ) : null}
                </div>

                <h3 className="mt-2.5 text-[14.5px] sm:text-[15px] font-bold text-[#0F172A] leading-snug line-clamp-2 group-hover:text-[#6D28D9] transition-colors">
                    {product.title}
                </h3>

                {cleanDescription ? (
                    <p className="mt-1 text-[11.5px] text-slate-500 leading-snug line-clamp-2">
                        {cleanDescription}
                    </p>
                ) : (
                    <p className="mt-1 text-[11.5px] text-slate-500 leading-snug">
                        {product.type === 'digital' ? 'Instant Digital Download · Licensed PDF' : 'Printed Study Volume · Tracked Delivery'}
                    </p>
                )}

                {/* Dual / Formatted Price Row + CTA */}
                <div className="mt-auto pt-3 space-y-2.5">
                    <div className="flex items-baseline gap-2 tabular-nums">
                        <span className="text-[18px] font-extrabold text-[#0F172A]">{primaryPrice}</span>
                        {product.discount_price ? (
                            <span className="text-xs text-slate-400 line-through font-medium">
                                {formatPrice(product.discount_price)}
                            </span>
                        ) : (
                            companionPrice && (
                                <span className="text-xs text-slate-400 font-medium">{companionPrice}</span>
                            )
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={(e) => onAddToCart(product, e)}
                        disabled={isSoldOut}
                        className={cn(
                            'w-full h-9 rounded-xl font-semibold text-[11px] sm:text-xs whitespace-nowrap transition-colors duration-200 flex items-center justify-center gap-1.5',
                            isSoldOut
                                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                : isAdded
                                    ? 'bg-emerald-500 text-white'
                                    : 'bg-[#7C3AED] hover:bg-[#1E1B4B] text-white shadow-sm shadow-purple-500/20 hover:shadow-md hover:shadow-indigo-950/20 active:scale-[0.98]'
                        )}
                    >
                        {isSoldOut ? (
                            'Sold Out'
                        ) : isAdded ? (
                            <>
                                <Check className="w-3.5 h-3.5" /> Added to Cart
                            </>
                        ) : (
                            <>
                                <ShoppingCart className="w-3.5 h-3.5" /> Add to Cart
                            </>
                        )}
                    </button>
                </div>
            </div>
        </article>
    );
}
