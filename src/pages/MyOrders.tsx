import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { toast } from 'sonner';
import SEOHead from '@/components/SEOHead';
import StoreHeader, { appLink } from '@/components/store/StoreHeader';
import StoreFooter from '@/components/store/StoreFooter';
import Cover from '@/components/store/Cover';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { downloadStoreInvoice, formatInvoiceMoney } from '@/lib/invoiceGenerator';
import GlobalPlusPassCallout from '@/components/store/GlobalPlusPassCallout';
import { examOf } from '@/lib/store-seo';
import { bookOf, packOf } from '@/lib/store-books';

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

export default function MyOrders({ isMobileView: _isMobileView = false }: { isMobileView?: boolean }) {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const targetOrderParam = searchParams.get('order');
    const targetProductParam = searchParams.get('product');
    const { user, session, profile, loading: authLoading } = useAuth() as any;
    const { formatPrice } = useCurrency();

    const [orders,     setOrders]     = useState<Order[]>([]);
    const [isLoading,  setIsLoading]  = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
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
        setLoadFailed(false);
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
            setLoadFailed(true);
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
            title: productTitle || 'Your book',
            pdfBytes: null,
            watermarkLabel: fallbackWm,
            pdfAlreadyWatermarked: false,
        });

        try {
            const { data: { session } } = await supabase.auth.getSession();
            const accessToken = session?.access_token;
            if (!accessToken) {
                setReaderState((s) => ({ ...s, isOpen: false, isFetching: false }));
                toast.error('Please log in again to open your book.');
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
                    setLinkError('Your access is on hold after a security check. Write to info@italostudy.com and we’ll look into it.');
                } else {
                    toast.error(`This book didn’t open: ${actualError}`);
                }
                return;
            }

            const contentType = (res.headers.get('content-type') || '').toLowerCase();
            if (contentType.includes('application/pdf')) {
                const buffer = await res.arrayBuffer();
                let docTitle = productTitle || 'Your book';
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
                toast.error(data?.error || 'The book didn’t load. Please try again.');
                return;
            }

            const lowerUrl = String(data.url).toLowerCase();
            if (lowerUrl.includes('/storage/v1/object/') || lowerUrl.includes('.pdf')) {
                const fileRes = await fetch(data.url, { signal: controller.signal });
                if (!fileRes.ok) {
                    setReaderState((s) => ({ ...s, isOpen: false, isFetching: false }));
                    toast.error('The book didn’t load. Please try again.');
                    return;
                }
                const bytes = new Uint8Array(await fileRes.arrayBuffer());
                pdfCacheRef.current.set(cacheKey, {
                    title: productTitle || 'Your book',
                    pdfBytes: bytes,
                    watermarkLabel: fallbackWm,
                    pdfAlreadyWatermarked: false,
                });
                setReaderState({
                    isOpen: true,
                    isFetching: false,
                    title: productTitle || 'Your book',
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
            toast.error('The book didn’t open. Please try again.');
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
            order.shipping_address?.name || profileName || (user as any)?.display_name || 'Customer';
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

    // Every PDF the student owns, once, newest order first.
    const shelf = new Map<string, { product: any; orderId?: string }>();
    orders.forEach((order) => {
        (order.included_products || []).forEach((p) => {
            if (p && !shelf.has(p.id)) shelf.set(p.id, { product: p });
        });
        (order.order_items || []).forEach((item) => {
            if (!item.product || item.product.type === 'physical') return;
            const inside = item.product.is_bundle && item.product.bundle_items?.length
                ? item.product.bundle_items.map((id) => bundleProducts[id]).filter(Boolean)
                : [item.product];
            inside.forEach((p: any) => {
                if (!shelf.has(p.id)) shelf.set(p.id, { product: p, orderId: order.id });
            });
        });
    });
    const owned = [...shelf.values()].sort((a, b) =>
        Number(b.product.id === targetProductParam) - Number(a.product.id === targetProductParam));
    const nameOf = (p: any) => {
        const label = { 'cent-s': 'CEnT-S', imat: 'IMAT', bocconi: 'Bocconi' }[examOf(p) || 'cent-s'];
        const known = bookOf(p) || packOf(p);
        return known ? `${label}: ${known.name}` : String(p.title || '').trim();
    };
    const hasPlan = orders.some((o) => o.is_plan_order);
    const day = (date: string) => new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

    const totalOf = (order: Order) => {
        if (order.is_plan_order) return order.total_amount > 0 ? formatInvoiceMoney(order.total_amount, order.currency) : 'Active';
        return order.regional_currency && order.regional_amount
            ? formatPrice(order.regional_amount, order.regional_currency, order.regional_currency)
            : formatPrice(order.total_amount);
    };
    const STATUS: Record<string, string> = { paid: 'Paid', shipped: 'Sent', delivered: 'Delivered' };

    return (
        <div className="s">
            <SEOHead title="My books | ItaloStudy Store" description="Your ItaloStudy books and orders." noIndex />
            <StoreHeader />
            <main>
                <div className="s-w" style={{ padding: '48px 0 96px' }}>
                    {!user && !authLoading ? (
                        <div className="s-empty">
                            <h1>My books</h1>
                            <p className="s-m">Log in with the account you used to buy. Your books open here.</p>
                            <button
                                type="button"
                                className="s-btn"
                                onClick={() => {
                                    sessionStorage.setItem('post_login_redirect', '/orders');
                                    navigate('/auth');
                                }}
                            >Log in</button>
                        </div>
                    ) : isLoading ? (
                        <div className="s-empty" aria-busy="true"><h1>My books</h1><p className="s-m">Loading…</p></div>
                    ) : loadFailed ? (
                        <div className="s-empty" role="alert">
                            <h1>My books</h1>
                            <p className="s-m">Your books didn’t load. They are safe, this is a connection problem.</p>
                            <button type="button" className="s-btn" onClick={fetchOrders}>Try again</button>
                        </div>
                    ) : orders.length === 0 ? (
                        <div className="s-empty">
                            <h1>No books yet</h1>
                            <p className="s-m">
                                Nothing was bought with {user.email}. If you paid with another account, log in with that one.
                            </p>
                            <Link className="s-btn" to="/">See the books</Link>
                            <GlobalPlusPassCallout className="mt-8" />
                        </div>
                    ) : (
                        <>
                            <h1 style={{ fontSize: 'clamp(38px, 5vw, 60px)', letterSpacing: '-.042em', marginBottom: 12 }}>My books</h1>
                            <p className="s-m" style={{ marginBottom: 36 }}>
                                Open a book to read it here or download your copy. {hasPlan && <>Your video courses and mock tests are in the <a className="s-ln" href={appLink(user, session)} target="_blank" rel="noopener noreferrer">practice app</a>.</>}
                            </p>
                            {linkError && <p role="alert" style={{ background: '#fdecec', borderRadius: 14, padding: '16px 20px', marginBottom: 28 }}>{linkError}</p>}

                            {owned.length > 0 && (
                                <div className="s-grid">
                                    {owned.map(({ product, orderId }) => (
                                        <article className="s-card" key={product.id}>
                                            <button
                                                type="button"
                                                className="pic"
                                                style={{ width: '100%', boxShadow: product.id === targetProductParam ? '0 0 0 2.5px var(--s-buy)' : undefined }}
                                                tabIndex={-1}
                                                aria-hidden="true"
                                                onClick={() => handleSecureDownload(product.id, product.title, orderId)}
                                            >
                                                <Cover product={product} sizes="(max-width: 720px) 45vw, 280px" alt="" />
                                            </button>
                                            <h2 style={{ fontSize: 18, letterSpacing: '-.02em', lineHeight: 1.22 }}>{nameOf(product)}</h2>
                                            <p className="ft">
                                                <button
                                                    type="button"
                                                    className="s-btn small full"
                                                    disabled={generatingId === product.id}
                                                    onClick={() => handleSecureDownload(product.id, product.title, orderId)}
                                                    aria-label={`Open ${nameOf(product)}`}
                                                >{generatingId === product.id ? 'Opening…' : 'Open'}</button>
                                            </p>
                                        </article>
                                    ))}
                                </div>
                            )}

                            <section className="s-sec">
                                <h2 className="s-h3" style={{ marginBottom: 20 }}>Orders</h2>
                                <ul className="s-list">
                                    {orders.map((order) => {
                                        const printed = order.order_items?.some((i) => i.product?.type === 'physical');
                                        const names = order.is_plan_order
                                            ? order.plan_name
                                            : (order.order_items || []).map((i) => `${String(i.product?.title || '').trim()}${i.quantity > 1 ? ` × ${i.quantity}` : ''}`).join(', ') || 'Store order';
                                        return (
                                            <li key={order.id} style={{ flexWrap: 'wrap', background: order.id === targetOrderParam ? 'var(--s-soft)' : undefined }}>
                                                <div className="mid" style={{ minWidth: 240 }}>
                                                    <p className="nm">{names}</p>
                                                    <p className="s-sm s-m s-n">
                                                        {day(order.created_at)}, number {order.id.slice(0, order.is_plan_order ? 11 : 8).toUpperCase()}
                                                        {printed ? `, ${(STATUS[order.status] || order.status).toLowerCase()}` : ''}
                                                        {order.is_plan_order && order.plan_expiry_date ? `, active until ${day(order.plan_expiry_date)}` : ''}
                                                    </p>
                                                    {printed && (order.tracking_url || order.tracking_number) && (
                                                        <p className="s-sm">
                                                            {order.tracking_number && <>Tracking number {order.tracking_number} </>}
                                                            {order.tracking_url && <a className="s-ln" href={order.tracking_url} target="_blank" rel="noopener noreferrer">Follow the parcel</a>}
                                                        </p>
                                                    )}
                                                    {order.admin_notes && <p className="s-sm" style={{ marginTop: 4 }}>{order.admin_notes}</p>}
                                                </div>
                                                <div className="end">
                                                    <b className="s-n">{totalOf(order)}</b>
                                                    <button type="button" className="s-ln" aria-label={`Invoice for ${names}`} onClick={() => downloadInvoice(order)}>Invoice</button>
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                                <p className="s-sm s-m" style={{ marginTop: 20 }}>
                                    Something missing? Write to <a className="s-ln" href="mailto:info@italostudy.com">info@italostudy.com</a> with the order number.
                                </p>
                                {!hasPlan && <GlobalPlusPassCallout variant="banner" className="mt-10" />}
                            </section>
                        </>
                    )}
                </div>
            </main>
            <StoreFooter />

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
