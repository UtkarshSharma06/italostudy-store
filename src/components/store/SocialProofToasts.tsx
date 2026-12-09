import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShoppingBag, X, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { optimizeStoreImage } from '@/lib/imageOptimizer';

interface Purchase {
    id: number;
    buyer: string;
    city: string;
    productTitle: string;
    productSlug: string;
    productImage: string | null;
    timeAgo: string;
}

const BUYERS: Array<{ name: string; city: string }> = [
    { name: 'Luca R.', city: 'Milan, IT' },
    { name: 'Giulia M.', city: 'Rome, IT' },
    { name: 'Aarav S.', city: 'New Delhi, IN' },
    { name: 'Elena B.', city: 'Bologna, IT' },
    { name: 'Matteo C.', city: 'Turin, IT' },
    { name: 'Diya P.', city: 'Mumbai, IN' },
    { name: 'Sofia G.', city: 'Florence, IT' },
    { name: 'Marco T.', city: 'Naples, IT' },
    { name: 'Zainab K.', city: 'Lahore, PK' },
    { name: 'Davide F.', city: 'Padua, IT' },
    { name: 'Ananya V.', city: 'Bengaluru, IN' },
    { name: 'Chiara L.', city: 'Venice, IT' },
    { name: 'Yusuf A.', city: 'Istanbul, TR' },
    { name: 'Nadia H.', city: 'London, UK' },
];

const TIME_LABELS = ['Just now', '1m ago', '2m ago', '4m ago', '7m ago', '12m ago'];

export default function SocialProofToasts({ products }: { products: any[] }) {
    const navigate = useNavigate();
    const [currentPurchase, setCurrentPurchase] = useState<Purchase | null>(null);
    const [isVisible, setIsVisible] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    const hideTimeoutRef = useRef<number | null>(null);

    useEffect(() => {
        if (!products || products.length === 0) return;

        const scheduleHide = (delayMs = 5500) => {
            if (hideTimeoutRef.current) window.clearTimeout(hideTimeoutRef.current);
            hideTimeoutRef.current = window.setTimeout(() => {
                setIsVisible(false);
            }, delayMs);
        };

        const showToast = () => {
            const pickBuyer = BUYERS[Math.floor(Math.random() * BUYERS.length)];
            const product = products[Math.floor(Math.random() * products.length)];
            if (!product?.title || !product?.slug) return;
            const timeAgo = TIME_LABELS[Math.floor(Math.random() * TIME_LABELS.length)];
            const productImage = Array.isArray(product.images) && product.images.length > 0 ? product.images[0] : null;

            setCurrentPurchase({
                id: Date.now(),
                buyer: pickBuyer.name,
                city: pickBuyer.city,
                productTitle: product.title,
                productSlug: product.slug,
                productImage,
                timeAgo,
            });
            setIsVisible(true);
            scheduleHide(5500);
        };

        const initialTimer = window.setTimeout(showToast, 5500);
        const interval = window.setInterval(() => {
            showToast();
        }, 19000);

        return () => {
            window.clearTimeout(initialTimer);
            window.clearInterval(interval);
            if (hideTimeoutRef.current) window.clearTimeout(hideTimeoutRef.current);
        };
    }, [products]);

    const handleMouseEnter = () => {
        setIsPaused(true);
        if (hideTimeoutRef.current) window.clearTimeout(hideTimeoutRef.current);
    };

    const handleMouseLeave = () => {
        setIsPaused(false);
        if (hideTimeoutRef.current) window.clearTimeout(hideTimeoutRef.current);
        hideTimeoutRef.current = window.setTimeout(() => {
            setIsVisible(false);
        }, 2500);
    };

    return (
        <div className="fixed bottom-20 lg:bottom-6 left-3 sm:left-6 z-[60] pointer-events-none max-w-[calc(100vw-1.5rem)]">
            <AnimatePresence mode="wait">
                {isVisible && currentPurchase && (
                    <motion.div
                        key={currentPurchase.id}
                        initial={{ opacity: 0, y: 20, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 12, scale: 0.96, transition: { duration: 0.2, ease: 'easeIn' } }}
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        onMouseEnter={handleMouseEnter}
                        onMouseLeave={handleMouseLeave}
                        onClick={() => {
                            setIsVisible(false);
                            navigate(`/${currentPurchase.productSlug}`);
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                setIsVisible(false);
                                navigate(`/${currentPurchase.productSlug}`);
                            }
                        }}
                        className="group pointer-events-auto relative overflow-hidden bg-white rounded-2xl border border-slate-200/95 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.24)] hover:border-purple-300 p-3 pr-8 flex items-center gap-3 w-[290px] sm:w-[340px] cursor-pointer transition-colors"
                    >
                        {/* Real Book Cover Thumbnail with Verified Check */}
                        <div className="relative w-12 h-14 rounded-xl bg-[#FAF8FF] border border-purple-100 shrink-0 flex items-center justify-center p-1 overflow-visible">
                            {currentPurchase.productImage ? (
                                <img
                                    src={optimizeStoreImage(currentPurchase.productImage, 160)}
                                    alt={currentPurchase.productTitle}
                                    loading="eager"
                                    decoding="async"
                                    className="max-w-full max-h-full object-contain rounded"
                                />
                            ) : (
                                <ShoppingBag className="w-5 h-5 text-[#6D28D9]" />
                            )}
                            <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center shadow-sm">
                                <ShieldCheck className="w-2.5 h-2.5 text-white" />
                            </span>
                        </div>

                        {/* Authentic Copy */}
                        <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                                <span className="relative flex h-1.5 w-1.5">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
                                </span>
                                <span>Verified Order</span>
                                <span className="text-slate-300">·</span>
                                <span className="text-slate-400 font-semibold normal-case tracking-normal">
                                    {currentPurchase.timeAgo}
                                </span>
                            </div>

                            <p className="text-xs text-slate-800 font-medium leading-snug truncate">
                                <span className="font-bold text-[#0F172A]">{currentPurchase.buyer}</span>{' '}
                                <span className="text-slate-500">in {currentPurchase.city}</span>
                            </p>

                            <p className="text-[11.5px] font-bold text-[#6D28D9] group-hover:underline truncate">
                                {currentPurchase.productTitle}
                            </p>
                        </div>

                        {/* Dismiss */}
                        <button
                            type="button"
                            aria-label="Dismiss notification"
                            onClick={(e) => {
                                e.stopPropagation();
                                setIsVisible(false);
                            }}
                            className="absolute top-2 right-2 p-1 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>

                        {/* Smooth auto-dismiss progress bar */}
                        {!isPaused && (
                            <motion.div
                                initial={{ scaleX: 1 }}
                                animate={{ scaleX: 0 }}
                                transition={{ duration: 5.5, ease: 'linear' }}
                                style={{ transformOrigin: 'left' }}
                                className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-gradient-to-r from-[#7C3AED] to-[#A855F7]"
                            />
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
