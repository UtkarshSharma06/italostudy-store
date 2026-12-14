import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import {
    ShoppingBag, Package, Monitor, ExternalLink,
    Clock, CheckCircle2, Truck, XCircle, RefreshCw,
    ChevronRight, LogIn, FileText, AlertCircle, Loader2, Lock, BookOpen, Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { toast } from 'sonner';
import CartOverlay from '@/components/store/CartOverlay';
import { StoreGridSkeleton } from '@/components/SkeletonLoader';
import StoreFooter from '@/components/store/StoreFooter';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { downloadStoreInvoice, formatInvoiceMoney } from '@/lib/invoiceGenerator';
import GlobalPlusPassCallout from '@/components/store/GlobalPlusPassCallout';

const SecurePdfReaderModal = lazy(() => import('@/components/store/SecurePdfReaderModal'));

interface OrderItem {
    id: string;
    quantity: number;
    unit_price: number;
    product: {
        id: string;
        title: string;
        slug: string;
        type: 'digital' | 'physical';
        images: string[];
        file_url: string | null;
        is_bundle?: boolean;
        bundle_items?: string[];
    };
}

interface Order {
    id: string;
    created_at: string;
    subtotal: number;
    tax_amount: number;
    discount_amount: number;
    total_amount: number;
    currency: string;
    status: 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';
    shipping_address: any;
    tracking_number: string | null;
    tracking_url: string | null;
    admin_notes: string | null;
    payment_method: string | null;
    regional_amount: number | null;
    regional_currency: string | null;
    order_items: OrderItem[];
    is_plan_order?: boolean;
    plan_id?: string;
    plan_name?: string;
    plan_expiry_date?: string | null;
    included_products?: any[];
}

const statusConfig: Record<string, { label: string; icon: any; color: string; bg: string }> = {
    pending:   { label: 'Pending',   icon: Clock,        color: 'text-amber-600',  bg: 'bg-amber-50 border-amber-200' },
    paid:      { label: 'Paid',      icon: CheckCircle2, color: 'text-indigo-600', bg: 'bg-indigo-50 border-indigo-200' },
    shipped:   { label: 'Shipped',   icon: Truck,        color: 'text-blue-600',   bg: 'bg-blue-50 border-blue-200' },
    delivered: { label: 'Delivered', icon: CheckCircle2, color: 'text-emerald-600',bg: 'bg-emerald-50 border-emerald-200' },
    cancelled: { label: 'Cancelled', icon: XCircle,      color: 'text-rose-600',   bg: 'bg-rose-50 border-rose-200' },
    refunded:  { label: 'Refunded',  icon: RefreshCw,    color: 'text-slate-600',  bg: 'bg-slate-50 border-slate-200' },
};

function OrderStatusTracker({ status, hasPhysical, hasDigital }: { status: string, hasPhysical: boolean, hasDigital: boolean }) {
    if (status === 'cancelled' || status === 'refunded') return null;

    if (!hasPhysical && hasDigital) {
        return (
            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                <div>
                    <p className="text-xs font-black text-emerald-800">Digital Access Granted</p>
                    <p className="text-[10px] text-emerald-600 font-medium mt-0.5">Your digital resources are ready to download.</p>
                </div>
            </div>
        );
    }

    const steps = [
        { key: 'processing', label: 'Processing', icon: Clock },
        { key: 'shipped', label: 'Shipped', icon: Truck },
        { key: 'delivered', label: 'Delivered', icon: CheckCircle2 }
    ];

    let activeIndex = 0;
    if (status === 'shipped') activeIndex = 1;
    if (status === 'delivered') activeIndex = 2;

    return (
        <div className="bg-white border border-slate-100 rounded-xl p-6">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-6">Order Progress</p>
            <div className="relative flex justify-between px-2">
                {/* Progress Line */}
                <div className="absolute top-4 left-8 right-8 h-1 bg-slate-100 -z-10 rounded-full" />
                <div 
                    className="absolute top-4 left-8 h-1 bg-indigo-600 -z-10 transition-all duration-700 ease-in-out rounded-full" 
                    style={{ width: `calc(${(activeIndex / (steps.length - 1)) * 100}% - 32px)` }}
                />

                {steps.map((step, index) => {
                    const isCompleted = index <= activeIndex;
                    const isActive = index === activeIndex;
                    const StepIcon = step.icon;

                    return (
                        <div key={step.key} className="flex flex-col items-center gap-2 z-10 w-16">
                            <div className={cn(
                                "w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all duration-500",
                                isCompleted ? "bg-indigo-600 border-indigo-600 text-white" : "bg-white border-slate-200 text-slate-300",
                                isActive && "ring-4 ring-indigo-50 scale-110"
                            )}>
                                <StepIcon className="w-4 h-4" />
                            </div>
                            <span className={cn(
                                "text-[9px] font-black uppercase tracking-widest text-center leading-tight mt-1 transition-colors duration-500",
                                isCompleted ? "text-slate-800" : "text-slate-400"
                            )}>{step.label}</span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default function MyOrders({ isMobileView: _isMobileView = false }: { isMobileView?: boolean }) {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const targetOrderParam = searchParams.get('order');
    const targetProductParam = searchParams.get('product');
    const { user, profile } = useAuth() as any;
    const { formatPrice } = useCurrency();

    const [orders,     setOrders]     = useState<Order[]>([]);
    const [isLoading,  setIsLoading]  = useState(true);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [cartCount,  setCartCount]  = useState(0);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [generatingId, setGeneratingId] = useState<string | null>(null);
    const [linkError, setLinkError] = useState<string | null>(null);
    const [bundleProducts, setBundleProducts] = useState<Record<string, any>>({});
    const [readerState, setReaderState] = useState<{
        isOpen: boolean;
        isFetching: boolean;
        title: string;
        pdfBytes: Uint8Array | null;
        watermarkLabel: string;
        pdfAlreadyWatermarked: boolean;
    }>({
        isOpen: false,
        isFetching: false,
        title: '',
        pdfBytes: null,
        watermarkLabel: '',
        pdfAlreadyWatermarked: false,
    });
    const pdfCacheRef = useRef<Map<string, {
        title: string;
        pdfBytes: Uint8Array;
        watermarkLabel: string;
        pdfAlreadyWatermarked: boolean;
    }>>(new Map());
    const downloadAbortRef = useRef<AbortController | null>(null);

    const refreshCartCount = useCallback(() => {
        try {
            const cart = JSON.parse(localStorage.getItem('italostudy_cart') || '[]');
            setCartCount(cart.reduce((s: number, i: any) => s + i.quantity, 0));
        } catch { setCartCount(0); }
    }, []);

    useEffect(() => {
        refreshCartCount();
        window.addEventListener('cart-updated', refreshCartCount);
        return () => window.removeEventListener('cart-updated', refreshCartCount);
    }, [refreshCartCount]);

    useEffect(() => {
        if (!user) return;
        fetchOrders();
    }, [user, profile?.selected_plan, profile?.subscription_expiry_date]);

    // Preload reader chunk & pdf.js worker once orders exist so opening is instant
    useEffect(() => {
        if (orders.length > 0) {
            void import('@/components/store/SecurePdfReaderModal');
        }
    }, [orders.length]);

    const fetchOrders = async () => {
        setIsLoading(true);
        const { data, error } = await (supabase
            .from('store_orders' as any) as any)
            .select(`
                *,
                order_items:store_order_items (
                    id, quantity, unit_price,
                    product:store_products ( id, title, slug, type, images, download_url, is_bundle, bundle_items )
                )
            `)
            .eq('user_id', user.id)
            .in('status', ['paid', 'shipped', 'delivered'])
            .order('created_at', { ascending: false });

        if (error) {
            setIsLoading(false);
            return;
        }

        const ordersData: Order[] = (data as any) || [];

        // Fetch bundle items if any
        const allBundleItemIds = new Set<string>();
        ordersData.forEach((order: any) => {
            order.order_items?.forEach((item: any) => {
                if (item.product?.is_bundle && item.product?.bundle_items) {
                    item.product.bundle_items.forEach((id: string) => allBundleItemIds.add(id));
                }
            });
        });

        if (allBundleItemIds.size > 0) {
            const { data: bData } = await (supabase
                .from('store_products' as any) as any)
                .select('id, title, slug, type, images, download_url')
                .in('id', Array.from(allBundleItemIds));

            if (bData) {
                const bundleMap: Record<string, any> = {};
                (bData as any).forEach((p: any) => { bundleMap[p.id] = p; });
                setBundleProducts(bundleMap);
            }
        }

        // Load Global Plus / plan-included books directly from fresh profile + transactions + pricing_plans
        const planOrdersList: Order[] = [];
        try {
            const [{ data: pricingSetting }, { data: planTxns }, { data: freshProfile }] = await Promise.all([
                (supabase.from('system_settings') as any)
                    .select('value')
                    .eq('key', 'pricing_plans')
                    .maybeSingle(),
                (supabase.from('transactions') as any)
                    .select('id, plan_id, amount, currency, payment_method, status, created_at')
                    .eq('user_id', user.id)
                    .eq('status', 'completed')
                    .order('created_at', { ascending: false }),
                (supabase.from('profiles') as any)
                    .select('id, selected_plan, subscription_tier, subscription_expiry_date, updated_at')
                    .eq('id', user.id)
                    .maybeSingle(),
            ]);

            const effectiveProfile = freshProfile || profile;
            const allPlans: any[] = Array.isArray((pricingSetting?.value as any)?.plans)
                ? (pricingSetting?.value as any).plans
                : [];
            const planMap = new Map<string, any>(allPlans.map((p: any) => [p.id, p]));

            // Collect all product IDs referenced by any qualifying plan
            const relevantPlanIds = new Set<string>();
            const activePlanId = effectiveProfile?.selected_plan;
            const expiryOk =
                !effectiveProfile?.subscription_expiry_date ||
                new Date(effectiveProfile.subscription_expiry_date).getTime() > Date.now();

            if (activePlanId && !['explorer', 'free', ''].includes(activePlanId) && expiryOk) {
                const activePlan = planMap.get(activePlanId);
                if (activePlanId === 'global_plus' || (activePlan?.includedProductIds?.length ?? 0) > 0) {
                    relevantPlanIds.add(activePlanId);
                }
            }
            (planTxns || []).forEach((t: any) => {
                if (!t?.plan_id) return;
                const p = planMap.get(t.plan_id);
                if (t.plan_id === 'global_plus' || (p?.includedProductIds?.length ?? 0) > 0) {
                    relevantPlanIds.add(t.plan_id);
                }
            });

            if (relevantPlanIds.size > 0) {
                const allIncludedIds = new Set<string>();
                relevantPlanIds.forEach((pid) => {
                    const p = planMap.get(pid);
                    (p?.includedProductIds || []).forEach((id: string) => allIncludedIds.add(id));
                });

                const directMap = new Map<string, any>();
                const childIds: string[] = [];

                if (allIncludedIds.size > 0) {
                    const { data: pRows } = await (supabase.from('store_products' as any) as any)
                        .select('id, title, slug, type, images, is_bundle, bundle_items')
                        .in('id', Array.from(allIncludedIds));

                    (pRows || []).forEach((pr: any) => {
                        directMap.set(pr.id, pr);
                        if (pr.is_bundle && Array.isArray(pr.bundle_items)) {
                            pr.bundle_items.forEach((cid: string) => childIds.push(cid));
                        }
                    });
                }

                const childMap = new Map<string, any>();
                if (childIds.length > 0) {
                    const { data: cRows } = await (supabase.from('store_products' as any) as any)
                        .select('id, title, slug, type, images')
                        .in('id', childIds);
                    (cRows || []).forEach((cr: any) => childMap.set(cr.id, cr));
                }

                const resolveBooksForPlan = (pid: string): any[] => {
                    const p = planMap.get(pid);
                    const ids: string[] = Array.isArray(p?.includedProductIds) ? p.includedProductIds : [];
                    const list: any[] = [];
                    const seen = new Set<string>();
                    ids.forEach((id) => {
                        const pr = directMap.get(id);
                        if (!pr) return;
                        if (pr.is_bundle && Array.isArray(pr.bundle_items)) {
                            pr.bundle_items.forEach((cid: string) => {
                                const child = childMap.get(cid);
                                if (child && !seen.has(child.id)) {
                                    seen.add(child.id);
                                    list.push(child);
                                }
                            });
                        } else if (!seen.has(pr.id)) {
                            seen.add(pr.id);
                            list.push(pr);
                        }
                    });
                    return list;
                };

                const matchedTxns = (planTxns || []).filter((t: any) => relevantPlanIds.has(t.plan_id));
                if (matchedTxns.length > 0) {
                    matchedTxns.forEach((txn: any) => {
                        const p = planMap.get(txn.plan_id);
                        const includedList = resolveBooksForPlan(txn.plan_id);
                        planOrdersList.push({
                            id: `GP-${txn.id}`,
                            created_at: txn.created_at || new Date().toISOString(),
                            subtotal: Number(txn.amount || 0),
                            tax_amount: 0,
                            discount_amount: 0,
                            total_amount: Number(txn.amount || 0),
                            currency: (txn.currency || 'EUR').toUpperCase(),
                            status: 'paid',
                            shipping_address: null,
                            tracking_number: null,
                            tracking_url: null,
                            admin_notes: null,
                            payment_method: txn.payment_method || 'SECURE GATEWAY',
                            regional_amount: null,
                            regional_currency: null,
                            order_items: [],
                            is_plan_order: true,
                            plan_id: txn.plan_id,
                            plan_name: p?.name || 'Global Plus',
                            plan_expiry_date: effectiveProfile?.subscription_expiry_date || null,
                            included_products: includedList,
                        });
                    });
                } else if (activePlanId && relevantPlanIds.has(activePlanId)) {
                    const p = planMap.get(activePlanId);
                    const includedList = resolveBooksForPlan(activePlanId);
                    if (includedList.length > 0 || activePlanId === 'global_plus') {
                        planOrdersList.push({
                            id: `GP-${user.id}`,
                            created_at: effectiveProfile?.updated_at || new Date().toISOString(),
                            subtotal: 0,
                            tax_amount: 0,
                            discount_amount: 0,
                            total_amount: 0,
                            currency: 'EUR',
                            status: 'paid',
                            shipping_address: null,
                            tracking_number: null,
                            tracking_url: null,
                            admin_notes: null,
                            payment_method: 'GLOBAL PLUS PASS',
                            regional_amount: null,
                            regional_currency: null,
                            order_items: [],
                            is_plan_order: true,
                            plan_id: activePlanId,
                            plan_name: p?.name || 'Global Plus',
                            plan_expiry_date: effectiveProfile?.subscription_expiry_date || null,
                            included_products: includedList,
                        });
                    }
                }
            }
        } catch (planErr) {
            console.error('Failed to resolve plan pass orders:', planErr);
        }

        const mergedOrders = [...planOrdersList, ...ordersData].sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        setOrders(mergedOrders);

        if (targetOrderParam && mergedOrders.some((o: any) => o.id === targetOrderParam)) {
            setExpandedId(targetOrderParam);
        } else if (targetProductParam) {
            const matchedOrder = mergedOrders.find((o: any) =>
                o.order_items?.some((it: any) =>
                    it.product?.id === targetProductParam ||
                    (Array.isArray(it.product?.bundle_items) && it.product.bundle_items.includes(targetProductParam))
                ) ||
                o.included_products?.some((pr: any) => pr.id === targetProductParam)
            );
            if (matchedOrder) setExpandedId(matchedOrder.id);
        }

        setIsLoading(false);
    };

    const handleSecureDownload = async (productId: string, productTitle?: string, orderId?: string) => {
        const cacheKey = `${orderId || 'latest'}:${productId}`;
        const cached = pdfCacheRef.current.get(cacheKey);
        const phoneStr = profile?.phone_number || user?.phone || '';
        const fallbackWm = `Licensed to ${user?.email || profile?.email || 'Buyer'}${phoneStr ? ` | ${phoneStr}` : ''}${orderId ? ` | Order #${orderId.slice(0, 8).toUpperCase()}` : ''}`;

        if (cached) {
            setReaderState({
                isOpen: true,
                isFetching: false,
                title: cached.title,
                pdfBytes: cached.pdfBytes,
                watermarkLabel: cached.watermarkLabel,
                pdfAlreadyWatermarked: cached.pdfAlreadyWatermarked,
            });
            return;
        }

        if (downloadAbortRef.current) {
            downloadAbortRef.current.abort();
        }
        const controller = new AbortController();
        downloadAbortRef.current = controller;

        setGeneratingId(productId);
        setLinkError(null);
        // Open reader modal immediately with progress indicator
        setReaderState({
            isOpen: true,
            isFetching: true,
            title: productTitle || 'Protected Book',
            pdfBytes: null,
            watermarkLabel: fallbackWm,
            pdfAlreadyWatermarked: false,
        });

        try {
            const { data: { session } } = await supabase.auth.getSession();
            const accessToken = session?.access_token;
            if (!accessToken) {
                setReaderState((s) => ({ ...s, isOpen: false, isFetching: false }));
                toast.error('Please sign in again to access your purchased book.');
                return;
            }

            const fnUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/store-download`;
            const res = await fetch(fnUrl, {
                method: 'POST',
                signal: controller.signal,
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ product_id: productId, order_id: orderId }),
            });

            if (!res.ok) {
                let actualError = 'Failed to open protected resource';
                try {
                    const errBody = await res.json();
                    if (errBody?.error) actualError = errBody.error;
                } catch { /* silent */ }

                setReaderState((s) => ({ ...s, isOpen: false, isFetching: false }));
                if (
                    actualError.toLowerCase().includes('expired') ||
                    actualError.toLowerCase().includes('piracy') ||
                    actualError.toLowerCase().includes('suspicious')
                ) {
                    setLinkError('Access restricted due to security check, mail us at info@italostudy.com');
                } else {
                    toast.error(`Access Error: ${actualError}`);
                }
                return;
            }

            const contentType = (res.headers.get('content-type') || '').toLowerCase();
            if (contentType.includes('application/pdf')) {
                const buffer = await res.arrayBuffer();
                let docTitle = productTitle || 'Protected Book';
                const hdrTitle = res.headers.get('x-document-title');
                if (hdrTitle) {
                    try { docTitle = decodeURIComponent(hdrTitle); } catch { docTitle = hdrTitle; }
                }
                let wmLabel = fallbackWm;
                const hdrWm = res.headers.get('x-watermark-label');
                if (hdrWm) {
                    try { wmLabel = decodeURIComponent(hdrWm); } catch { wmLabel = hdrWm; }
                }
                const pdfAlreadyWatermarked = res.headers.get('x-pdf-watermarked') === 'true';
                const bytes = new Uint8Array(buffer);

                pdfCacheRef.current.set(cacheKey, {
                    title: docTitle,
                    pdfBytes: bytes,
                    watermarkLabel: wmLabel,
                    pdfAlreadyWatermarked,
                });

                setReaderState({
                    isOpen: true,
                    isFetching: false,
                    title: docTitle,
                    pdfBytes: bytes,
                    watermarkLabel: wmLabel,
                    pdfAlreadyWatermarked,
                });
                return;
            }

            // Fallback for legacy JSON responses: never open a Supabase Storage URL or PDF in a new tab
            const data = await res.json().catch(() => null);
            if (!data?.url) {
                setReaderState((s) => ({ ...s, isOpen: false, isFetching: false }));
                toast.error(data?.error || 'Protected resource could not be loaded.');
                return;
            }

            const lowerUrl = String(data.url).toLowerCase();
            if (lowerUrl.includes('/storage/v1/object/') || lowerUrl.includes('.pdf')) {
                const fileRes = await fetch(data.url, { signal: controller.signal });
                if (!fileRes.ok) {
                    setReaderState((s) => ({ ...s, isOpen: false, isFetching: false }));
                    toast.error('Unable to load protected book. Please deploy the latest store-download Edge Function.');
                    return;
                }
                const bytes = new Uint8Array(await fileRes.arrayBuffer());
                pdfCacheRef.current.set(cacheKey, {
                    title: productTitle || 'Protected Book',
                    pdfBytes: bytes,
                    watermarkLabel: fallbackWm,
                    pdfAlreadyWatermarked: false,
                });
                setReaderState({
                    isOpen: true,
                    isFetching: false,
                    title: productTitle || 'Protected Book',
                    pdfBytes: bytes,
                    watermarkLabel: fallbackWm,
                    pdfAlreadyWatermarked: false,
                });
                return;
            }

            setReaderState((s) => ({ ...s, isOpen: false, isFetching: false }));
            window.open(data.url, '_blank', 'noopener,noreferrer');
        } catch (error: any) {
            if (error?.name === 'AbortError') return;
            const errorMessage = error instanceof Error ? error.message : String(error);
            console.error('Download error:', errorMessage);
            setReaderState((s) => ({ ...s, isOpen: false, isFetching: false }));
            toast.error('Failed to open book. Please try again.');
        } finally {
            setGeneratingId(null);
        }
    };

    // ── Invoice PDF (Identical across Store & Store Admin) ───────────────
    const downloadInvoice = (order: Order) => {
        const profileName =
            profile?.first_name || profile?.last_name
                ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim()
                : profile?.display_name;

        const customerName =
            order.shipping_address?.name || profileName || (user as any)?.display_name || 'Valued Customer';
        const customerPhone = order.shipping_address?.phone || profile?.phone_number || '';
        const customerEmail = (user as any)?.email || profile?.email || '';

        downloadStoreInvoice({
            id: order.id,
            created_at: order.created_at,
            subtotal: order.subtotal,
            tax_amount: order.tax_amount,
            discount_amount: order.discount_amount,
            total_amount: order.total_amount,
            currency: order.currency,
            regional_amount: order.regional_amount,
            regional_currency: order.regional_currency,
            payment_method: order.payment_method,
            shipping_address: order.shipping_address,
            order_items: order.order_items,
            bundleProducts,
            is_plan_order: order.is_plan_order,
            plan_id: order.plan_id,
            plan_name: order.plan_name,
            plan_expiry_date: order.plan_expiry_date,
            included_products: order.included_products,
            customer: {
                name: customerName,
                email: customerEmail,
                phone: customerPhone,
            },
        });
    };

    return (
        <div className="min-h-screen bg-[#f7f8fa] flex flex-col font-sans">

            <header className="bg-white border-b border-slate-100 sticky top-0 z-40 shadow-sm shrink-0">
                <div className="max-w-5xl mx-auto px-4 h-16 flex items-center gap-4">
                    <Link to="/" className="flex items-center gap-2.5 shrink-0">
                        <img src="/logo.webp" alt="Italostudy" className="h-8 md:h-9 w-auto object-contain" />
                        <div className="hidden sm:flex items-center gap-1.5">
                            <div className="w-px h-5 bg-slate-200" />
                            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#0f172a]">Store</span>
                        </div>
                    </Link>
                    <div className="flex-1" />
                    <div className="flex items-center gap-3">
                        <button onClick={() => setIsCartOpen(true)} className="flex flex-col items-center gap-0.5 text-slate-500 hover:text-[#0f172a] relative">
                            <div className="relative">
                                <ShoppingBag className="w-5 h-5" />
                                {cartCount > 0 && (
                                    <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-amber-500 text-white text-[9px] font-black flex items-center justify-center">
                                        {cartCount > 9 ? '9+' : cartCount}
                                    </span>
                                )}
                            </div>
                            <span className="hidden md:block text-[9px] font-black uppercase tracking-widest">My Bag</span>
                        </button>
                        {user ? (
                            <button onClick={() => window.open('https://app.italostudy.com/dashboard', '_blank', 'noopener,noreferrer')}
                                className="hidden md:flex items-center justify-center h-9 px-4 rounded-full bg-[#0f172a] text-white text-xs font-black uppercase tracking-widest">
                                Dashboard
                            </button>
                        ) : (
                            <button onClick={() => navigate('/auth')}
                                className="flex items-center justify-center gap-2 h-9 px-4 rounded-full bg-[#0f172a] text-white text-xs font-black uppercase tracking-widest">
                                <LogIn className="w-4 h-4" />
                                <span>Login</span>
                            </button>
                        )}
                    </div>
                </div>
                {/* Breadcrumb */}
                <div className="border-t border-slate-100">
                    <div className="max-w-5xl mx-auto px-4 flex items-center gap-2 h-9 text-[11px] font-semibold text-slate-400">
                        <Link to="/" className="hover:text-[#0f172a] transition-colors">Store</Link>
                        <ChevronRight className="w-3 h-3" />
                        <span className="text-[#0f172a] font-black">My Orders</span>
                    </div>
                </div>
            </header>

            <div className="flex-1 max-w-5xl mx-auto w-full px-4 py-8 space-y-6">
                <div className="flex items-center justify-between">
                    <h1 className="text-2xl font-black text-[#0f172a]">My Orders</h1>
                    <Link to="/products"
                        className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-[#0f172a] transition-colors flex items-center gap-1">
                        Browse Store <ChevronRight className="w-3 h-3" />
                    </Link>
                </div>

                {user && !isLoading && !orders.some((o) => o.is_plan_order) && (
                    <GlobalPlusPassCallout
                        variant="banner"
                        subtitle="Unlock all Store prep books, video batches, and unlimited mocks in a single 1-year pass."
                    />
                )}

                {/* ── Not logged in ─────────────────────────────── */}
                {!user && (
                    <div className="py-24 text-center space-y-4">
                        <LogIn className="w-16 h-16 mx-auto text-slate-200" />
                        <h2 className="text-xl font-black text-slate-900">Login to view your orders</h2>
                        <p className="text-slate-400 font-medium text-sm">Your orders and downloads appear here after purchase.</p>
                        <button onClick={() => navigate('/auth')}
                            className="h-11 px-6 rounded-xl bg-[#0f172a] text-white text-xs font-black uppercase tracking-widest hover:bg-slate-800 transition-colors">
                            Login Now →
                        </button>
                    </div>
                )}

                {/* ── Loading ───────────────────────────────────── */}
                {user && isLoading && (
                    <StoreGridSkeleton />
                )}

                {/* ── Empty ────────────────────────────────────── */}
                {user && !isLoading && orders.length === 0 && (
                    <div className="py-24 text-center space-y-4">
                        <Package className="w-16 h-16 mx-auto text-slate-200" />
                        <h2 className="text-xl font-black text-slate-900">No orders yet</h2>
                        <p className="text-slate-400 font-medium text-sm">Your purchases will appear here.</p>
                        <Link to="/products"
                            className="inline-flex h-11 px-6 rounded-xl bg-[#0f172a] text-white text-xs font-black uppercase tracking-widest items-center hover:bg-slate-800 transition-colors">
                            Start Shopping →
                        </Link>
                    </div>
                )}

                {/* ── Orders List ───────────────────────────────── */}
                {user && !isLoading && orders.length > 0 && (
                    <div className="space-y-4">
                        {orders.map(order => {
                            const statusConf = statusConfig[order.status] || statusConfig.pending;
                            const StatusIcon = statusConf.icon;
                            const isExpanded = expandedId === order.id;
                            const isPlanOrder = Boolean(order.is_plan_order);
                            const hasDigital = isPlanOrder || order.order_items?.some(i => i.product?.type === 'digital');
                            const hasPhysical = !isPlanOrder && order.order_items?.some(i => i.product?.type === 'physical');
                            const shortOrderId = order.id.replace(/^GP-/i, '').split('-')[0].toUpperCase();

                            return (
                                <motion.div
                                    key={order.id}
                                    layout
                                    className={cn(
                                        "bg-white rounded-2xl border overflow-hidden shadow-sm",
                                        isPlanOrder ? "border-amber-200/80" : "border-slate-100"
                                    )}
                                >
                                    {/* Order header row */}
                                    <div
                                        onClick={() => setExpandedId(isExpanded ? null : order.id)}
                                        className="w-full text-left px-6 py-5 flex flex-wrap items-center gap-4 cursor-pointer"
                                    >
                                        {/* Order ID */}
                                        <div className="shrink-0">
                                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Order</p>
                                            <p className="font-black text-[#0f172a] text-sm font-mono">
                                                #{isPlanOrder ? `GP-${shortOrderId}` : shortOrderId}
                                            </p>
                                        </div>

                                        {/* Date */}
                                        <div className="shrink-0">
                                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Date</p>
                                            <p className="text-sm font-bold text-slate-700">
                                                {format(new Date(order.created_at), 'dd MMM yyyy')}
                                            </p>
                                        </div>

                                        {/* Total */}
                                        <div className="shrink-0">
                                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Total</p>
                                            <p className="text-sm font-black text-[#0f172a]">
                                                {isPlanOrder
                                                    ? (order.total_amount > 0
                                                        ? formatInvoiceMoney(order.total_amount, order.currency)
                                                        : 'Pass Active')
                                                    : (order.regional_currency && order.regional_amount
                                                        ? formatPrice(order.regional_amount, order.regional_currency, order.regional_currency)
                                                        : formatPrice(order.total_amount))}
                                            </p>
                                        </div>

                                        {/* Status */}
                                        <span className={cn(
                                            "flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border",
                                            statusConf.bg, statusConf.color
                                        )}>
                                            <StatusIcon className="w-3 h-3" />
                                            {statusConf.label}
                                        </span>

                                        {/* Type & Plan pills */}
                                        <div className="flex gap-1.5 flex-wrap">
                                            {isPlanOrder && (
                                                <span className="flex items-center gap-1 px-2.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-800 text-[9px] font-black uppercase tracking-wider">
                                                    <Sparkles className="w-2.5 h-2.5" /> {order.plan_name || 'Global Plus'}
                                                </span>
                                            )}
                                            {hasDigital && (
                                                <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#0f172a] text-white text-[9px] font-black uppercase">
                                                    <Monitor className="w-2.5 h-2.5" /> Digital
                                                </span>
                                            )}
                                            {hasPhysical && (
                                                <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-black uppercase">
                                                    <Package className="w-2.5 h-2.5" /> Physical
                                                </span>
                                            )}
                                        </div>

                                        {/* Invoice */}
                                        <button
                                            onClick={e => { e.stopPropagation(); downloadInvoice(order); }}
                                            className="ml-auto flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-[#0f172a] transition-colors"
                                        >
                                            <FileText className="w-3.5 h-3.5" /> Invoice
                                        </button>

                                        <ChevronRight className={cn("w-4 h-4 text-slate-300 transition-transform", isExpanded && "rotate-90")} />
                                    </div>

                                    {/* ── Expanded content ──────────────────────── */}
                                    <AnimatePresence>
                                        {isExpanded && (
                                            <motion.div
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: 'auto', opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                className="overflow-hidden"
                                            >
                                                <div className="px-6 pb-6 space-y-5 border-t border-slate-50 pt-5">

                                                    {/* Status Tracker */}
                                                    <OrderStatusTracker status={order.status} hasPhysical={hasPhysical} hasDigital={hasDigital} />

                                                    {/* Plan-Included Books */}
                                                    {isPlanOrder ? (
                                                        <div className="space-y-3">
                                                            <div className="flex items-center justify-between gap-2 flex-wrap">
                                                                <p className="text-[10px] font-black uppercase tracking-widest text-amber-700">
                                                                    {order.plan_name || 'Global Plus'} — Included Store Books ({order.included_products?.length || 0})
                                                                </p>
                                                                {order.plan_expiry_date && !isNaN(Date.parse(order.plan_expiry_date)) && (
                                                                    <span className="text-[10px] font-bold text-slate-400">
                                                                        Pass valid until {format(new Date(order.plan_expiry_date), 'dd MMM yyyy')}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {(order.included_products || []).length === 0 ? (
                                                                <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-4">
                                                                    Your {order.plan_name || 'Global Plus'} pass is active. Any Store books linked to this plan will appear here.
                                                                </p>
                                                            ) : (
                                                                (order.included_products || []).map((prod: any) => (
                                                                    <div
                                                                        key={prod.id}
                                                                        className={cn(
                                                                            "flex items-center gap-4 rounded-xl p-3 border",
                                                                            targetProductParam === prod.id
                                                                                ? "border-indigo-400 bg-indigo-50/50 ring-2 ring-indigo-200"
                                                                                : "border-slate-100 bg-slate-50"
                                                                        )}
                                                                    >
                                                                        <div className="w-12 h-12 rounded-xl bg-white border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                                                                            {prod.images?.[0] ? (
                                                                                <img src={prod.images[0]} alt={prod.title} className="w-full h-full object-cover" />
                                                                            ) : (
                                                                                <BookOpen className="w-5 h-5 text-indigo-600" />
                                                                            )}
                                                                        </div>
                                                                        <div className="flex-1 min-w-0">
                                                                            <p className="text-sm font-bold text-slate-800 line-clamp-1">{prod.title}</p>
                                                                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                                                                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-black uppercase">
                                                                                    Global Plus
                                                                                </span>
                                                                                <span className="text-[10px] text-emerald-600 font-bold">
                                                                                    Included Free
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                        <button
                                                                            type="button"
                                                                            disabled={generatingId === prod.id}
                                                                            onClick={(e) => { e.stopPropagation(); handleSecureDownload(prod.id, prod.title); }}
                                                                            className={cn(
                                                                                "shrink-0 flex items-center gap-1.5 h-8 px-3 rounded-lg text-white text-[10px] font-black uppercase tracking-widest transition-all",
                                                                                generatingId === prod.id ? "bg-slate-300" : "bg-emerald-500 hover:bg-emerald-600"
                                                                            )}
                                                                        >
                                                                            {generatingId === prod.id ? (
                                                                                <><Loader2 className="w-3 h-3 animate-spin" /> Opening</>
                                                                            ) : (
                                                                                <><BookOpen className="w-3 h-3" /> Read Book</>
                                                                            )}
                                                                        </button>
                                                                    </div>
                                                                ))
                                                            )}
                                                        </div>
                                                    ) : (
                                                    /* Regular Store Order Items */
                                                    <div className="space-y-3">
                                                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Items in this order</p>
                                                        {order.order_items?.map(item => (
                                                            <div key={item.id} className="space-y-3">
                                                                <div className="flex items-center gap-4 bg-slate-50 rounded-xl p-3">
                                                                    <div className="w-12 h-12 rounded-xl bg-white border border-slate-100 overflow-hidden shrink-0">
                                                                        <img
                                                                            src={item.product?.images?.[0] || `https://placehold.co/80x80/f1f5f9/0f172a?text=P`}
                                                                            alt={item.product?.title}
                                                                            className="w-full h-full object-cover"
                                                                        />
                                                                    </div>
                                                                    <div className="flex-1 min-w-0">
                                                                        <p className="text-sm font-bold text-slate-800 line-clamp-1">{item.product?.title}</p>
                                                                        <p className="text-[10px] text-slate-400 font-medium">
                                                                            {item.quantity} × {formatPrice(item.unit_price)}
                                                                        </p>
                                                                    </div>
                                                                    <span className={cn(
                                                                        "shrink-0 flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-black uppercase",
                                                                        item.product?.type === 'digital' ? 'bg-[#0f172a] text-white' : 'bg-slate-100 text-slate-600'
                                                                    )}>
                                                                        {item.product?.type === 'digital' ? <Monitor className="w-2.5 h-2.5" /> : <Package className="w-2.5 h-2.5" />}
                                                                        {item.product?.type}
                                                                    </span>

                                                                    {/* Download button for digital */}
                                                                    {item.product?.type === 'digital' && (order.status === 'paid' || order.status === 'delivered') && (
                                                                        <div className="flex flex-col items-end gap-2 shrink-0">
                                                                            <button
                                                                                disabled={generatingId === item.product.id}
                                                                                onClick={(e) => { e.stopPropagation(); handleSecureDownload(item.product.id, item.product.title, order.id); }}
                                                                                className={cn(
                                                                                    "flex items-center gap-1.5 h-8 px-3 rounded-lg text-white text-[10px] font-black uppercase tracking-widest transition-all",
                                                                                    generatingId === item.product.id ? "bg-slate-300" : "bg-emerald-500 hover:bg-emerald-600"
                                                                                )}
                                                                            >
                                                                                {generatingId === item.product.id ? (
                                                                                    <><Loader2 className="w-3 h-3 animate-spin" /> Opening</>
                                                                                ) : (
                                                                                    <><BookOpen className="w-3 h-3" /> Read Book</>
                                                                                )}
                                                                            </button>
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                {/* Bundle Items Expansion */}
                                                                {item.product?.is_bundle && item.product?.bundle_items && (
                                                                    <div className="ml-8 pl-4 border-l-2 border-slate-100 space-y-2">
                                                                        <div className="flex items-center gap-2 mb-1">
                                                                            <Package className="w-3 h-3 text-slate-400" />
                                                                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Bundle Contents</p>
                                                                        </div>
                                                                        {item.product.bundle_items.map((bId: string) => {
                                                                            const bProd = bundleProducts[bId];
                                                                            if (!bProd) return null;
                                                                            return (
                                                                                <div key={bId} className="flex items-center gap-3 bg-white/50 rounded-xl p-2 border border-slate-50">
                                                                                    <div className="w-8 h-8 rounded-lg bg-white border border-slate-100 overflow-hidden shrink-0">
                                                                                        <img src={bProd.images?.[0]} alt="" className="w-full h-full object-cover" />
                                                                                    </div>
                                                                                    <div className="flex-1 min-w-0">
                                                                                        <p className="text-xs font-bold text-slate-700 line-clamp-1">{bProd.title}</p>
                                                                                    </div>
                                                                                    {bProd.type === 'digital' && (
                                                                                        <button
                                                                                            disabled={generatingId === bProd.id}
                                                                                            onClick={(e) => { e.stopPropagation(); handleSecureDownload(bProd.id, bProd.title, order.id); }}
                                                                                            className={cn(
                                                                                                "flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-white text-[9px] font-black uppercase tracking-widest transition-all",
                                                                                                generatingId === bProd.id ? "bg-slate-300" : "bg-indigo-500 hover:bg-indigo-600 shadow-sm"
                                                                                            )}
                                                                                        >
                                                                                            {generatingId === bProd.id ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Lock className="w-2.5 h-2.5" />}
                                                                                            Read
                                                                                        </button>
                                                                                    )}
                                                                                </div>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                )}
                                                                
                                                                {linkError && generatingId === null && (
                                                                    <p className="text-[9px] font-bold text-rose-500 text-right leading-tight px-3">
                                                                        {linkError}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>
                                                    )}

                                                    {/* Tracking info (physical) */}
                                                    {hasPhysical && (
                                                        <div className="space-y-2">
                                                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Shipping & Tracking</p>
                                                            {order.status === 'pending' || order.status === 'paid' ? (
                                                                <div className="flex items-start gap-3 bg-amber-50 border border-amber-100 rounded-xl p-4">
                                                                    <Clock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                                                                    <div>
                                                                        <p className="text-xs font-black text-amber-700">Processing your order</p>
                                                                        <p className="text-[10px] text-amber-600 mt-0.5">Your order is confirmed. Tracking info will appear here once shipped.</p>
                                                                    </div>
                                                                </div>
                                                            ) : order.tracking_url || order.tracking_number ? (
                                                                <div className="flex items-start gap-3 bg-blue-50 border border-blue-100 rounded-xl p-4">
                                                                    <Truck className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                                                                    <div className="flex-1">
                                                                        <p className="text-xs font-black text-blue-700">Your order is on the way!</p>
                                                                        {order.tracking_number && (
                                                                            <p className="text-[10px] text-blue-600 mt-0.5 font-mono">
                                                                                Tracking: {order.tracking_number}
                                                                            </p>
                                                                        )}
                                                                        {order.tracking_url && (
                                                                            <a
                                                                                href={order.tracking_url}
                                                                                target="_blank"
                                                                                rel="noopener noreferrer"
                                                                                className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-black text-blue-600 hover:text-blue-800 uppercase tracking-widest"
                                                                            >
                                                                                Track Package <ExternalLink className="w-3 h-3" />
                                                                            </a>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            ) : null}

                                                            {/* Shipping address */}
                                                            {order.shipping_address && Object.keys(order.shipping_address).length > 0 && (
                                                                <div className="bg-slate-50 rounded-xl p-4 text-xs text-slate-500 font-medium space-y-0.5">
                                                                    <p className="font-black text-slate-700">{order.shipping_address.name}</p>
                                                                    <p>{order.shipping_address.address}</p>
                                                                    <p>{order.shipping_address.city}, {order.shipping_address.country}</p>
                                                                    {order.shipping_address.phone && <p>{order.shipping_address.phone}</p>}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}

                                                    {/* Cancelled / Refunded notice */}
                                                    {(order.status === 'cancelled' || order.status === 'refunded') && (
                                                        <div className="flex items-start gap-3 bg-rose-50 border border-rose-100 rounded-xl p-4">
                                                            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                                                            <div>
                                                                <p className="text-xs font-black text-rose-700">
                                                                    Order {order.status === 'refunded' ? 'Refunded' : 'Cancelled'}
                                                                </p>
                                                                {order.admin_notes && (
                                                                    <p className="text-[10px] text-rose-600 mt-0.5">{order.admin_notes}</p>
                                                                )}
                                                                <p className="text-[10px] text-rose-500 mt-1">
                                                                    Contact info@italostudy.com for assistance.
                                                                </p>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Admin notes (non-cancelled) */}
                                                    {order.admin_notes && order.status !== 'cancelled' && order.status !== 'refunded' && (
                                                        <div className="bg-slate-50 border border-slate-100 rounded-xl p-4">
                                                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Note from Italostudy</p>
                                                            <p className="text-xs text-slate-600 font-medium">{order.admin_notes}</p>
                                                        </div>
                                                    )}
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </motion.div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Footer */}
            <StoreFooter />

            <CartOverlay isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />

            {readerState.isOpen && (
                <Suspense fallback={null}>
                    <SecurePdfReaderModal
                        isOpen={readerState.isOpen}
                        isFetching={readerState.isFetching}
                        onClose={() => {
                            if (downloadAbortRef.current) {
                                downloadAbortRef.current.abort();
                                downloadAbortRef.current = null;
                            }
                            setGeneratingId(null);
                            setReaderState({ isOpen: false, isFetching: false, title: '', pdfBytes: null, watermarkLabel: '', pdfAlreadyWatermarked: false });
                        }}
                        title={readerState.title}
                        pdfBytes={readerState.pdfBytes}
                        watermarkLabel={readerState.watermarkLabel}
                        pdfAlreadyWatermarked={readerState.pdfAlreadyWatermarked}
                    />
                </Suspense>
            )}
        </div>
    );
}
