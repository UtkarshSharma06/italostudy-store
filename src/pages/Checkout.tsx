import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { DodoPayments } from 'dodopayments-checkout';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import StoreHeader from '@/components/store/StoreHeader';
import StoreFooter from '@/components/store/StoreFooter';
import CartOverlay from '@/components/store/CartOverlay';
import {
    CountryDialSelect,
    CountryDropdown,
    findCountryByPhone,
} from '@/components/store/CountryPickers';
import { countries as ALL_COUNTRIES } from '@/lib/countries';
import SEOHead from '@/components/SEOHead';
import { optimizeStoreImage } from '@/lib/imageOptimizer';
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    BookOpen,
    Check,
    CreditCard,
    ExternalLink,
    Gift,
    Headphones,
    Info,
    Loader2,
    Lock,
    Mail,
    MapPin,
    Minus,
    Plus,
    RefreshCw,
    ShieldCheck,
    ShoppingBag,
    ShoppingCart,
    Tag,
    Trash2,
    User,
    Zap,
} from 'lucide-react';

interface CartItem {
    id: string;
    title: string;
    price: number;
    image: string;
    quantity: number;
    type: 'digital' | 'physical';
}

type CheckoutStep = 'details' | 'payment' | 'confirm';

function getCart(): CartItem[] {
    try {
        return JSON.parse(localStorage.getItem('italostudy_cart') || '[]');
    } catch {
        return [];
    }
}

function clearCartStorage() {
    localStorage.setItem('italostudy_cart', '[]');
    window.dispatchEvent(new Event('cart-updated'));
}

export default function Checkout() {
    const navigate = useNavigate();
    const { user, session, loading: authLoading, syncCart } = useAuth() as any;
    const {
        detectedCountry,
        isIndianIp,
        isLoading: isCurrencyLoading,
        formatPrice,
    } = useCurrency();

    const [cart, setCart] = useState<CartItem[]>([]);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [step, setStep] = useState<CheckoutStep>('details');
    const [isPlacing, setIsPlacing] = useState(false);
    const [orderId, setOrderId] = useState<string | null>(null);

    // Logged-in user details
    const [userProfile, setUserProfile] = useState<{
        email: string;
        fullName: string;
        phone: string;
    }>({ email: '', fullName: '', phone: '' });
    const [dialCode, setDialCode] = useState(isIndianIp ? '+91' : '+39');
    const [dialCountryCode, setDialCountryCode] = useState(isIndianIp ? 'IN' : 'IT');
    const [phoneInput, setPhoneInput] = useState('');

    // Physical billing & delivery address (only when hasPhysical)
    const [billingName, setBillingName] = useState('');
    const [billingDialCode, setBillingDialCode] = useState(isIndianIp ? '+91' : '+39');
    const [billingDialCountryCode, setBillingDialCountryCode] = useState(isIndianIp ? 'IN' : 'IT');
    const [billingPhone, setBillingPhone] = useState('');
    const [address, setAddress] = useState('');
    const [addressLine2, setAddressLine2] = useState('');
    const [city, setCity] = useState('');
    const [stateRegion, setStateRegion] = useState('');
    const [pincode, setPincode] = useState('');

    // Country selection (all world countries)
    const [country, setCountry] = useState<string>(isIndianIp ? 'India' : 'Italy');
    const [hasManualCountry, setHasManualCountry] = useState(false);

    // Coupon state
    const [couponCode, setCouponCode] = useState('');
    const [isValidating, setIsValidating] = useState(false);
    const [appliedCoupon, setAppliedCoupon] = useState<any>(null);

    // Product pricing/tax/stock metadata
    const [cartTaxes, setCartTaxes] = useState<Record<string, number>>({});
    const [cartStocks, setCartStocks] = useState<Record<string, number>>({});
    const [cartOriginalPrices, setCartOriginalPrices] = useState<Record<string, number>>({});

    // Gateways & Store Mode
    const [storeMode, setStoreMode] = useState<'beta' | 'live'>('beta');
    const [gateways, setGateways] = useState<any>(null);
    const activeGateway: 'razorpay' | 'dodo' | 'beta' =
        storeMode === 'live' ? (isIndianIp ? 'razorpay' : 'dodo') : 'beta';

    // Embedded / inline checkout frame state
    const [dodoLoading, setDodoLoading] = useState(false);
    const [dodoFrameReady, setDodoFrameReady] = useState(false);
    const [dodoError, setDodoError] = useState<string | null>(null);
    const [dodoCheckoutUrl, setDodoCheckoutUrl] = useState<string | null>(null);
    const dodoMountedKeyRef = useRef<string | null>(null);
    const dodoMountGenRef = useRef(0);
    const activeStoreOrderRef = useRef<{
        id: string;
        signature: string;
        transactionId?: string | null;
        razorpayOrderId?: string | null;
        amountPaise?: number | null;
        keyId?: string | null;
        status?: string | null;
        totalAmount?: number | null;
    } | null>(null);
    const dodoFrameContainerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const load = () => setCart(getCart());
        load();
        window.addEventListener('cart-updated', load);
        return () => window.removeEventListener('cart-updated', load);
    }, []);

    useEffect(() => {
        if (cart.length > 0) {
            const productIds = cart.map((item) => item.id);
            supabase
                .from('store_products' as any)
                .select('id, gst_percentage, stock_quantity, discount_price')
                .in('id', productIds)
                .then(({ data }) => {
                    if (data) {
                        const taxes: Record<string, number> = {};
                        const stocks: Record<string, number> = {};
                        const originals: Record<string, number> = {};
                        data.forEach((p: any) => {
                            taxes[p.id] = p.gst_percentage !== null ? p.gst_percentage : 18;
                            stocks[p.id] = p.stock_quantity !== null ? p.stock_quantity : 999;
                            if (p.discount_price) originals[p.id] = Number(p.discount_price);
                        });
                        setCartTaxes(taxes);
                        setCartStocks(stocks);
                        setCartOriginalPrices(originals);
                    }
                });
        }
    }, [cart]);

    // Load authenticated user's profile strictly for logged-in user
    useEffect(() => {
        if (!user) return;
        const loadProfile = async () => {
            const { data } = await supabase
                .from('profiles')
                .select('email, first_name, last_name, display_name, phone_number')
                .eq('id', user.id)
                .maybeSingle();

            const fullName =
                [data?.first_name, data?.last_name].filter(Boolean).join(' ').trim() ||
                data?.display_name ||
                user.user_metadata?.full_name ||
                user.user_metadata?.display_name ||
                'Student';
            const email = data?.email || user.email || '';
            const rawPhone = (data?.phone_number || user.phone || user.user_metadata?.phone_number || '').trim();

            setUserProfile({ email, fullName, phone: rawPhone });
            setBillingName((prev) => prev || fullName);

            if (rawPhone) {
                const parsed = findCountryByPhone(rawPhone);
                if (parsed) {
                    setDialCode(parsed.country.dial);
                    setDialCountryCode(parsed.country.code);
                    setPhoneInput(parsed.local);
                    setBillingDialCode(parsed.country.dial);
                    setBillingDialCountryCode(parsed.country.code);
                    setBillingPhone((prev) => prev || parsed.local);
                } else {
                    setPhoneInput(rawPhone);
                    setBillingPhone((prev) => prev || rawPhone);
                }
            }
        };
        loadProfile();
    }, [user?.id]);

    useEffect(() => {
        // Warm Dodo SDK + TLS immediately on checkout mount before DB config resolves
        try {
            const envModeRaw = import.meta.env.VITE_DODO_ENVIRONMENT || 'live';
            const dodoMode: 'live' | 'test' = ['live_mode', 'live', 'production'].includes(envModeRaw) ? 'live' : 'test';
            DodoPayments.Initialize({ mode: dodoMode, displayType: 'inline' });
        } catch {
            /* silent prewarm */
        }
        loadStorePaymentConfig();
        return () => {
            try {
                DodoPayments.Checkout.close();
            } catch {
                /* silent */
            }
        };
    }, []);

    // Sync default billing country & dial code from detected IP (without overwriting saved profile phone or manual choice)
    useEffect(() => {
        if (isCurrencyLoading || !detectedCountry) return;
        const matched = ALL_COUNTRIES.find(
            (c) => c.code.toUpperCase() === detectedCountry.toUpperCase()
        );
        if (!matched) return;

        if (!hasManualCountry) {
            setCountry(matched.name);
        }
        if (!userProfile.phone && !phoneInput) {
            setDialCode(matched.dial);
            setDialCountryCode(matched.code);
        }
        if (!hasManualCountry && !userProfile.phone && !billingPhone) {
            setBillingDialCode(matched.dial);
            setBillingDialCountryCode(matched.code);
        }
    }, [detectedCountry, isCurrencyLoading, hasManualCountry, userProfile.phone]);

    const loadPaymentScripts = (cfg?: any) => {
        const c = cfg || gateways;
        if (!c) return;
        if (c.razorpay?.enabled && !document.querySelector('script[src*="razorpay"]')) {
            const s = document.createElement('script');
            s.src = 'https://checkout.razorpay.com/v1/checkout.js';
            s.async = true;
            document.body.appendChild(s);
        }
    };

    const loadStorePaymentConfig = async () => {
        try {
            const [cfgRes, gwRes] = await Promise.all([
                supabase
                    .from('system_settings')
                    .select('value')
                    .eq('key', 'store_config')
                    .maybeSingle(),
                (supabase as any).rpc('get_payment_config'),
            ]);

            const storeConfig = cfgRes.data?.value as any;
            const mode = storeConfig?.mode || 'beta';
            setStoreMode(mode);

            if (mode === 'live') {
                const gwData = gwRes.data;
                if (gwData) {
                    const storeGateways = storeConfig?.gateways || {};
                    const filtered: any = {};
                    // Regional checkout rule: Razorpay (India IP) & Dodo Payments (International IP)
                    for (const key of ['razorpay', 'dodo']) {
                        if (gwData[key]?.enabled && storeGateways[key]) {
                            filtered[key] = gwData[key];
                        }
                    }
                    setGateways(filtered);
                    loadPaymentScripts(filtered);
                }
            } else {
                setGateways(null);
            }
        } catch (e) {
            console.error('Failed to load store payment config:', e);
        }
    };

    const handleCountryChange = (selectedCountryName: string, entry: { code: string; dial: string }) => {
        setHasManualCountry(true);
        setCountry(selectedCountryName);
        setBillingDialCode(entry.dial);
        setBillingDialCountryCode(entry.code);
    };

    const updateQuantity = (id: string, delta: number) => {
        const updated = cart.map((item) => {
            if (item.id === id) {
                const maxStock = cartStocks[id] ?? 999;
                const newQty = Math.max(1, Math.min(item.quantity + delta, maxStock));
                if (newQty === item.quantity && delta > 0) {
                    toast.error(`Only ${maxStock} in stock`);
                }
                return { ...item, quantity: newQty };
            }
            return item;
        });
        setCart(updated);
        localStorage.setItem('italostudy_cart', JSON.stringify(updated));
        if (user) syncCart(updated);
        else window.dispatchEvent(new Event('cart-updated'));
    };

    const removeItem = (id: string) => {
        const updated = cart.filter((item) => item.id !== id);
        setCart(updated);
        localStorage.setItem('italostudy_cart', JSON.stringify(updated));
        if (user) syncCart(updated);
        else window.dispatchEvent(new Event('cart-updated'));
    };

    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const originalAnchorTotal = cart.reduce((sum, item) => {
        const orig = cartOriginalPrices[item.id];
        return sum + (orig && orig > item.price ? orig : item.price) * item.quantity;
    }, 0);
    const taxAmount = cart.reduce((sum, item) => {
        const rate = cartTaxes[item.id] !== undefined ? cartTaxes[item.id] / 100 : 0.18;
        return sum + item.price * item.quantity * rate;
    }, 0);
    const discountAmount = appliedCoupon
        ? appliedCoupon.discount_type === 'percent'
            ? subtotal * (appliedCoupon.discount_value / 100)
            : appliedCoupon.discount_value
        : 0;
    const total = Math.max(0, subtotal + taxAmount - discountAmount);
    const hasPhysical = cart.some((i) => i.type === 'physical');
    const isIndianUser = isIndianIp;
    const catalogDiscountSavings = Math.max(0, originalAnchorTotal - subtotal);
    const totalSavings = catalogDiscountSavings + discountAmount;
    const savingsPct =
        originalAnchorTotal > 0 && totalSavings > 0
            ? Math.round((totalSavings / (originalAnchorTotal + taxAmount)) * 100)
            : null;
    const fullPhone = phoneInput.trim()
        ? phoneInput.trim().startsWith('+')
            ? phoneInput.trim()
            : `${dialCode}${phoneInput.trim()}`
        : userProfile.phone;

    const validateCoupon = async () => {
        if (!couponCode.trim()) return;
        setIsValidating(true);
        try {
            const { data, error } = await (supabase.from('store_coupons' as any) as any)
                .select('*')
                .eq('code', couponCode.toUpperCase().trim())
                .eq('is_active', true)
                .single();

            if (error || !data) {
                toast.error('Invalid or expired coupon code.');
                setAppliedCoupon(null);
            } else if (data.valid_until && new Date(data.valid_until).getTime() <= Date.now()) {
                toast.error('This coupon code has expired.');
                setAppliedCoupon(null);
            } else if (data.max_uses !== null && data.max_uses !== undefined && Number(data.used_count || 0) >= Number(data.max_uses)) {
                toast.error('This coupon has reached its usage limit.');
                setAppliedCoupon(null);
            } else if (data.min_order_amount > subtotal) {
                toast.error(`Min order of ${formatPrice(data.min_order_amount)} required for this coupon.`);
                setAppliedCoupon(null);
            } else {
                setAppliedCoupon(data);
                toast.success('Coupon applied!');
            }
        } catch {
            toast.error('Coupon validation failed.');
        } finally {
            setIsValidating(false);
        }
    };

    const finalizeOrder = async (
        createdOrderId: string,
        txnId: string,
        gateway = 'razorpay',
        razorpayProof?: {
            razorpay_payment_id?: string;
            razorpay_order_id?: string;
            razorpay_signature?: string;
        }
    ) => {
        const { data, error } = await supabase.functions.invoke('finalize-store-order', {
            body: {
                store_order_id: createdOrderId,
                payment_id: txnId,
                gateway,
                ...razorpayProof,
            },
        });
        if (error) {
            toast.error('Payment verification failed: ' + (error.message || 'Please contact support with Ref: ' + createdOrderId.substring(0, 8)));
            setIsPlacing(false);
            return;
        } else if (data?.error) {
            toast.error('Payment verification issue: ' + data.error);
            setIsPlacing(false);
            return;
        }
        proceedToConfirm(createdOrderId);
    };

    const proceedToConfirm = (id: string) => {
        setOrderId(id);
        clearCartStorage();
        setCart([]);
        setStep('confirm');
        setIsPlacing(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        toast.success('Order placed successfully!');
    };

    const handleRazorpay = async (orderSession: {
        store_order_id: string;
        key_id?: string | null;
        razorpay_order_id?: string | null;
        amount_paise?: number | null;
    }) => {
        try {
            const keyId = orderSession.key_id || gateways?.razorpay?.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID;
            if (!keyId || !orderSession.razorpay_order_id || !orderSession.amount_paise) {
                throw new Error('Razorpay order initialization incomplete.');
            }
            if (!(window as any).Razorpay) {
                throw new Error('Razorpay SDK is still loading. Please wait a moment and try again.');
            }
            const options = {
                key: keyId,
                order_id: orderSession.razorpay_order_id,
                amount: orderSession.amount_paise,
                currency: 'INR',
                name: 'Italostudy Store',
                description: `Order #${orderSession.store_order_id.substring(0, 8)}`,
                prefill: {
                    name: userProfile.fullName,
                    email: userProfile.email,
                    contact: fullPhone,
                },
                handler: async (response: any) => {
                    await finalizeOrder(orderSession.store_order_id, response.razorpay_payment_id, 'razorpay', {
                        razorpay_payment_id: response.razorpay_payment_id,
                        razorpay_order_id: response.razorpay_order_id || orderSession.razorpay_order_id || undefined,
                        razorpay_signature: response.razorpay_signature,
                    });
                },
                modal: { ondismiss: () => setIsPlacing(false) },
                theme: { color: '#6D28D9' },
            };
            const rzp = new (window as any).Razorpay(options);
            rzp.open();
        } catch (e: any) {
            toast.error(e.message || 'Razorpay initialization failed');
            setIsPlacing(false);
        }
    };

    const closeDodoFrame = useCallback(() => {
        dodoMountGenRef.current += 1;
        try {
            if (DodoPayments.Checkout.isOpen()) {
                DodoPayments.Checkout.close();
            }
        } catch {
            /* silent */
        }
        dodoMountedKeyRef.current = null;
        setDodoLoading(false);
        setDodoFrameReady(false);
        setDodoError(null);
    }, []);

    const buildShippingAddress = () =>
        hasPhysical
            ? {
                name: billingName.trim() || userProfile.fullName,
                email: userProfile.email,
                phone: billingPhone.trim()
                    ? billingPhone.trim().startsWith('+')
                        ? billingPhone.trim()
                        : `${billingDialCode}${billingPhone.trim()}`
                    : fullPhone,
                whatsapp: fullPhone,
                address: address.trim(),
                address_line_2: addressLine2.trim() || undefined,
                city: city.trim(),
                state: stateRegion.trim(),
                pincode: pincode.trim(),
                country: country.trim(),
            }
            : {
                name: userProfile.fullName,
                email: userProfile.email,
                phone: fullPhone,
                country,
            };

    const getOrCreateStoreOrder = async (gatewayTag: 'RAZORPAY' | 'DODO' | 'BETA') => {
        if (!user) throw new Error('Please sign in to continue.');

        const signature = `${user.id}:${total.toFixed(2)}:${appliedCoupon?.id || 'none'}:${gatewayTag}:${hasPhysical}:${country}:${cart
            .map((i) => `${i.id}:${i.quantity}`)
            .join(',')}`;

        if (activeStoreOrderRef.current?.signature === signature) {
            return activeStoreOrderRef.current;
        }

        const { data, error } = await supabase.functions.invoke('create-store-order', {
            body: {
                items: cart.map((i) => ({ product_id: i.id, quantity: i.quantity })),
                coupon_code: appliedCoupon?.code || null,
                gateway: gatewayTag.toLowerCase(),
                country_code: detectedCountry || dialCountryCode,
                shipping_address: buildShippingAddress(),
            },
        });

        if (error) throw new Error(error.message || 'Failed to create order.');
        if (data?.error) throw new Error(data.error);
        if (!data?.store_order_id) throw new Error('Invalid response from order service.');

        const sessionRecord = {
            id: data.store_order_id as string,
            signature,
            transactionId: (data.transaction_id as string | undefined) || null,
            razorpayOrderId: (data.razorpay_order_id as string | undefined) || null,
            amountPaise: (data.amount_paise as number | undefined) || null,
            keyId: (data.key_id as string | undefined) || null,
            status: (data.status as string | undefined) || 'pending',
            totalAmount: (data.total_amount as number | undefined) ?? total,
        };
        activeStoreOrderRef.current = sessionRecord;
        return sessionRecord;
    };

    const mountDodoInlineFrame = useCallback(async (forceRefresh = false) => {
        if (!user || cart.length === 0 || storeMode !== 'live' || isIndianUser || !gateways?.dodo?.enabled) return;

        const mountKey = `${total.toFixed(2)}-${appliedCoupon?.id || 'none'}-${country}-${cart.map((i) => `${i.id}:${i.quantity}`).join(',')}`;
        const existingIframe = document.getElementById('dodo-checkout-frame')?.querySelector('iframe');
        if (!forceRefresh && dodoMountedKeyRef.current === mountKey && existingIframe) return;

        const mountGen = dodoMountGenRef.current + 1;
        dodoMountGenRef.current = mountGen;

        const wasOpen = (() => {
            try {
                return DodoPayments.Checkout.isOpen();
            } catch {
                return false;
            }
        })();
        if (wasOpen) {
            try {
                DodoPayments.Checkout.close();
            } catch {
                /* silent */
            }
            // Wait slightly longer than Dodo SDK's internal 100ms close cleanup
            await new Promise((r) => setTimeout(r, 140));
            if (mountGen !== dodoMountGenRef.current) return;
        }

        dodoMountedKeyRef.current = mountKey;
        setDodoLoading(true);
        setDodoError(null);
        setDodoFrameReady(false);

        try {
            const orderSession = await getOrCreateStoreOrder('DODO');
            const createdOrderId = orderSession.id;
            sessionStorage.setItem('dodo_pending_store_order_id', createdOrderId);

            if (orderSession.status === 'paid') {
                if (mountGen !== dodoMountGenRef.current) return;
                proceedToConfirm(createdOrderId);
                return;
            }

            const txnId = orderSession.transactionId;
            if (!txnId) throw new Error('Could not initialize payment transaction.');

            const { data: edgeData, error: edgeError } = await (supabase as any).functions.invoke(
                'create-dodo-order',
                {
                    body: {
                        transactionId: txnId,
                        gatewayPlanId: 'pdt_0Nts4YSKSnHeFawTB2QfY',
                        currency: 'EUR',
                        storeOrderId: createdOrderId,
                        billingCountry:
                            detectedCountry && detectedCountry !== 'IN'
                                ? detectedCountry
                                : dialCountryCode && dialCountryCode !== 'IN'
                                    ? dialCountryCode
                                    : 'IT',
                        originUrl: window.location.origin,
                    },
                }
            );
            if (edgeError) throw edgeError;
            if (edgeData?.error) throw new Error(edgeData.error);
            if (!edgeData?.checkout_url) throw new Error('Could not initialize Dodo payment session.');

            if (mountGen !== dodoMountGenRef.current) return;
            setDodoCheckoutUrl(edgeData.checkout_url);

            const envModeRaw = edgeData.mode || import.meta.env.VITE_DODO_ENVIRONMENT || 'test';
            const dodoMode: 'live' | 'test' = ['live_mode', 'live', 'production'].includes(envModeRaw)
                ? 'live'
                : 'test';

            const completeInPage = async (paymentIdFromEvent?: string) => {
                try {
                    DodoPayments.Checkout.close();
                } catch {
                    /* silent */
                }
                setIsPlacing(true);
                try {
                    for (let attempt = 0; attempt < 2; attempt++) {
                        const { data: verifyData } = await supabase.functions.invoke('verify-dodo-payment', {
                            body: {
                                transaction_id: txnId,
                                payment_id: paymentIdFromEvent,
                            },
                        });
                        if (verifyData?.success) {
                            sessionStorage.removeItem('dodo_pending_store_order_id');
                            proceedToConfirm(createdOrderId);
                            return;
                        }
                        if (!verifyData?.pending) break;
                        await new Promise((r) => setTimeout(r, 1500));
                    }
                } catch {
                    /* fallback to callback route below */
                }
                navigate(`/payment/callback?order_id=${txnId}`);
            };

            DodoPayments.Initialize({
                mode: dodoMode,
                displayType: 'inline',
                onEvent: (event: any) => {
                    if (mountGen !== dodoMountGenRef.current) return;
                    switch (event.event_type) {
                        case 'checkout.opened':
                        case 'checkout.form_ready':
                        case 'checkout.payment_page_opened':
                            setDodoLoading(false);
                            setDodoFrameReady(true);
                            break;
                        case 'checkout.resize':
                            if (Number(event.data?.height || 0) > 100) {
                                setDodoLoading(false);
                                setDodoFrameReady(true);
                            }
                            break;
                        case 'checkout.status':
                            if (event.data?.status === 'succeeded') {
                                completeInPage(event.data?.payment_id as string | undefined);
                            }
                            break;
                        case 'checkout.redirect':
                            completeInPage(event.data?.payment_id as string | undefined);
                            break;
                        case 'checkout.link_expired':
                            setDodoLoading(false);
                            setDodoFrameReady(false);
                            setDodoError('Checkout session expired. Click below to reload a fresh payment frame.');
                            break;
                        case 'checkout.error':
                            setDodoLoading(false);
                            setDodoError((event.data?.message as string) || 'Unable to load embedded payment frame.');
                            break;
                        case 'checkout.closed':
                            setDodoLoading(false);
                            break;
                    }
                },
            });

            const hostEl = document.getElementById('dodo-checkout-frame');
            if (!hostEl) throw new Error('Embedded checkout container not found.');
            hostEl.innerHTML = '';

            await DodoPayments.Checkout.open({
                checkoutUrl: edgeData.checkout_url,
                elementId: 'dodo-checkout-frame',
                options: {
                    showTimer: false,
                    showSecurityBadge: true,
                    compactFooter: true,
                    fontSize: 'md',
                    fontWeight: 'medium',
                    payButtonText: `Pay ${formatPrice(total, 'EUR', 'EUR')}`,
                },
            });

            // Fallback reveal if embedded page renders before form_ready event fires
            setTimeout(() => {
                if (mountGen !== dodoMountGenRef.current) return;
                if (document.getElementById('dodo-checkout-frame')?.querySelector('iframe')) {
                    setDodoLoading(false);
                    setDodoFrameReady(true);
                }
            }, 1200);
        } catch (err: any) {
            if (mountGen !== dodoMountGenRef.current) return;
            console.error('Dodo inline frame error:', err);
            setDodoLoading(false);
            setDodoFrameReady(false);
            setDodoError(err?.message || 'Could not start embedded Dodo checkout.');
            dodoMountedKeyRef.current = null;
        }
    }, [user?.id, cart, storeMode, isIndianUser, gateways, total, appliedCoupon?.id, dialCountryCode, hasPhysical]);

    // Pre-mount Dodo frame cleanly once ready for international live checkout so switching Details <-> Payment is instant & browser tabs never reload it
    useEffect(() => {
        if (storeMode === 'live' && !isIndianUser && !isCurrencyLoading && gateways?.dodo?.enabled && user?.id && cart.length > 0) {
            mountDodoInlineFrame(false);
        } else if (cart.length === 0 || isIndianUser || storeMode !== 'live') {
            closeDodoFrame();
        }
    }, [storeMode, isIndianUser, isCurrencyLoading, !!gateways?.dodo?.enabled, total, appliedCoupon?.id, user?.id, cart.length]);

    const handleContinueToPayment = async () => {
        if (!user) {
            sessionStorage.setItem('post_login_redirect', '/checkout');
            navigate('/auth');
            return;
        }
        if (hasPhysical) {
            if (!billingName.trim() || !billingPhone.trim() || !country.trim() || !address.trim() || !city.trim() || !stateRegion.trim() || !pincode.trim()) {
                toast.error('Please fill in all required billing address fields.');
                return;
            }
        }
        if (activeStoreOrderRef.current?.id && activeStoreOrderRef.current?.status === 'pending') {
            supabase.functions
                .invoke('create-store-order', {
                    body: {
                        action: 'update_address',
                        store_order_id: activeStoreOrderRef.current.id,
                        shipping_address: buildShippingAddress(),
                    },
                })
                .then(() => { });
        }
        setStep('payment');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const placeOrder = async () => {
        if (!user) {
            sessionStorage.setItem('post_login_redirect', '/checkout');
            navigate('/auth');
            return;
        }
        if (cart.length === 0) {
            toast.error('Your cart is empty.');
            return;
        }
        if (storeMode === 'live' && isCurrencyLoading) {
            toast.error('Detecting your region for payment options. Please wait a moment.');
            return;
        }

        if (storeMode === 'live') {
            if (activeGateway === 'razorpay' && !gateways?.razorpay?.enabled) {
                toast.error('Razorpay is currently unavailable. Please contact support.');
                return;
            }
            if (activeGateway === 'dodo' && !gateways?.dodo?.enabled) {
                toast.error('Dodo Payments is currently unavailable. Please contact support.');
                return;
            }
        }

        if (storeMode === 'live' && !isIndianUser && total > 0) {
            await mountDodoInlineFrame(true);
            return;
        }

        setIsPlacing(true);
        try {
            if (storeMode === 'live') {
                const orderSession = await getOrCreateStoreOrder('RAZORPAY');
                if (orderSession.status === 'paid') {
                    proceedToConfirm(orderSession.id);
                    return;
                }
                await handleRazorpay({
                    store_order_id: orderSession.id,
                    key_id: orderSession.keyId,
                    razorpay_order_id: orderSession.razorpayOrderId,
                    amount_paise: orderSession.amountPaise,
                });
                return;
            }

            const orderSession = await getOrCreateStoreOrder('BETA');
            proceedToConfirm(orderSession.id);
        } catch (err: any) {
            toast.error(err?.message || 'Failed to place order.');
            setIsPlacing(false);
        }
    };

    const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
    const activeStepIdx = step === 'details' ? 1 : step === 'payment' ? 2 : 3;

    return (
        <div className="min-h-screen bg-[#F8F7FC] text-[#0F172A] flex flex-col font-sans overflow-x-clip">
            <SEOHead
                title="Checkout | ItaloStudy Store"
                description="Complete your secure order at ItaloStudy Store."
                noIndex
            />

            <StoreHeader
                user={user}
                session={session}
                cartCount={cartCount}
                isCartOpen={isCartOpen}
                setIsCartOpen={setIsCartOpen}
                navigate={navigate}
            />

            <main className="flex-1 max-w-[74rem] mx-auto w-full px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-6">
                {/* Top Title + 3-Step Indicator */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <Link
                            to="/"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] hover:text-[#4C1D95] transition-colors"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" /> Back to Book Store
                        </Link>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
                            Checkout
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-500">
                            Complete your purchase and access your study editions immediately.
                        </p>
                    </div>

                    {/* 3-Step Stepper */}
                    <div className="flex items-center gap-2 sm:gap-4 self-start md:self-center">
                        {[
                            { num: 1, label: 'Details' },
                            { num: 2, label: 'Payment' },
                            { num: 3, label: 'Confirmation' },
                        ].map((s, idx) => (
                            <div key={s.num} className="flex items-center gap-2 sm:gap-3">
                                <div className="flex flex-col items-center gap-1">
                                    <span
                                        className={cn(
                                            'w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center transition-all',
                                            activeStepIdx > s.num
                                                ? 'bg-emerald-500 text-white'
                                                : activeStepIdx === s.num
                                                    ? 'bg-[#7C3AED] text-white shadow-md shadow-purple-500/25'
                                                    : 'bg-white border border-slate-200 text-slate-400'
                                        )}
                                    >
                                        {activeStepIdx > s.num ? <Check className="w-4 h-4" /> : s.num}
                                    </span>
                                    <span
                                        className={cn(
                                            'text-[11px] font-semibold',
                                            activeStepIdx >= s.num ? 'text-[#0F172A]' : 'text-slate-400'
                                        )}
                                    >
                                        {s.label}
                                    </span>
                                </div>
                                {idx < 2 && (
                                    <div
                                        className={cn(
                                            'w-10 sm:w-16 h-0.5 rounded-full -mt-4',
                                            activeStepIdx > s.num ? 'bg-emerald-400' : 'bg-slate-200'
                                        )}
                                    />
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Auth Gate if not logged in */}
                {!authLoading && !user && step !== 'confirm' ? (
                    <div className="bg-white rounded-2xl border border-purple-100 shadow-sm p-8 sm:p-12 text-center max-w-xl mx-auto my-8 space-y-4">
                        <div className="w-14 h-14 rounded-2xl bg-[#F3EEFF] text-[#6D28D9] flex items-center justify-center mx-auto">
                            <Lock className="w-6 h-6" />
                        </div>
                        <h2 className="text-xl font-bold text-[#0F172A]">Sign in to complete checkout</h2>
                        <p className="text-sm text-slate-500 max-w-sm mx-auto">
                            Your books and digital downloads are licensed directly to your ItaloStudy account. Sign in to continue with your saved bag ({cartCount} {cartCount === 1 ? 'item' : 'items'}).
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                sessionStorage.setItem('post_login_redirect', '/checkout');
                                navigate('/auth');
                            }}
                            className="h-11 px-7 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white text-sm font-semibold shadow-lg shadow-purple-500/25 hover:brightness-105 transition-all"
                        >
                            Sign In to Account →
                        </button>
                    </div>
                ) : step === 'confirm' ? (
                    /* Confirmation View */
                    <div className="bg-white rounded-2xl border border-purple-100 shadow-sm p-8 sm:p-12 text-center max-w-xl mx-auto my-6 space-y-5">
                        <motion.div
                            initial={{ scale: 0.8, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto text-emerald-600"
                        >
                            <Check className="w-8 h-8 stroke-[3]" />
                        </motion.div>
                        <div className="space-y-1.5">
                            <h2 className="text-2xl font-extrabold text-[#0F172A]">Order Confirmed!</h2>
                            {orderId && (
                                <p className="text-xs font-bold text-[#6D28D9] uppercase tracking-wider">
                                    Order #{orderId.split('-')[0].toUpperCase()}
                                </p>
                            )}
                            <p className="text-sm text-slate-500 max-w-md mx-auto pt-1">
                                {hasPhysical
                                    ? 'Thank you! Your order is confirmed and can be tracked anytime inside My Orders.'
                                    : 'Your digital books are unlocked and ready in My Orders under your signed-in account.'}
                            </p>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                            <button
                                type="button"
                                onClick={() => navigate('/orders')}
                                className="h-11 px-6 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white text-sm font-semibold shadow-md shadow-purple-500/20"
                            >
                                Open My Orders &amp; Library →
                            </button>
                            <button
                                type="button"
                                onClick={() => navigate('/')}
                                className="h-11 px-6 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold"
                            >
                                Back to Book Store
                            </button>
                        </div>
                    </div>
                ) : cart.length === 0 ? (
                    /* Empty Cart View */
                    <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center max-w-lg mx-auto my-8 space-y-4">
                        <div className="w-14 h-14 rounded-2xl bg-purple-50 text-[#6D28D9] flex items-center justify-center mx-auto">
                            <ShoppingBag className="w-6 h-6" />
                        </div>
                        <h2 className="text-xl font-bold text-[#0F172A]">Your bag is empty</h2>
                        <p className="text-sm text-slate-500">Add a book or bundle to proceed to checkout.</p>
                        <button
                            type="button"
                            onClick={() => navigate('/products')}
                            className="h-10 px-6 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white text-sm font-semibold"
                        >
                            Browse Book Store
                        </button>
                    </div>
                ) : (
                    /* Main Two-Column Checkout Grid */
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        {/* ── LEFT COLUMN (wide Details form on Step 1, balanced 50/50 Payment card on Step 2) ── */}
                        <div className={cn('space-y-4', step === 'payment' ? 'lg:col-span-6' : 'lg:col-span-7')}>
                            {step === 'details' && (
                                <>
                                    {/* Card 1: Logged-In Account Details ONLY */}
                                    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-4">
                                        <div className="flex items-center gap-2.5">
                                            <User className="w-5 h-5 text-[#6D28D9]" />
                                            <h2 className="text-base font-bold text-[#0F172A]">Account Details</h2>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-stretch">
                                            <div className="sm:col-span-7 rounded-xl border-2 border-[#7C3AED] bg-white p-3.5 flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-full bg-[#F3EEFF] text-[#6D28D9] font-extrabold text-sm flex items-center justify-center shrink-0">
                                                    {userProfile.fullName?.[0]?.toUpperCase() || 'S'}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-sm font-bold text-[#0F172A] truncate">
                                                        {userProfile.fullName || 'Logged-in Student'}
                                                    </p>
                                                    <p className="text-xs text-slate-500 truncate">{userProfile.email}</p>
                                                    <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-600 mt-0.5">
                                                        <Check className="w-3 h-3" /> Signed-in account
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="sm:col-span-5 rounded-xl bg-[#F5F2FF] border border-purple-100 p-3.5 flex items-start gap-2.5">
                                                <User className="w-4 h-4 text-[#6D28D9] shrink-0 mt-0.5" />
                                                <div>
                                                    <p className="text-xs font-bold text-[#1E1B4B]">Access your library anytime</p>
                                                    <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                                                        Your purchase is linked automatically to your ItaloStudy account.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </section>

                                    {/* Card 2: Contact Information */}
                                    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-4">
                                        <div className="flex items-center gap-2.5">
                                            <Mail className="w-5 h-5 text-[#6D28D9]" />
                                            <h2 className="text-base font-bold text-[#0F172A]">Contact Information</h2>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-semibold text-[#0F172A]">
                                                    Email Address <span className="text-rose-500">*</span>
                                                </label>
                                                <input
                                                    type="email"
                                                    readOnly
                                                    value={userProfile.email}
                                                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700 font-medium focus:outline-none cursor-not-allowed"
                                                />
                                            </div>

                                            <div className="space-y-1.5">
                                                <label className="text-xs font-semibold text-[#0F172A]">
                                                    WhatsApp <span className="text-slate-400 font-normal">(Optional)</span>
                                                </label>
                                                <div className="flex rounded-xl border border-slate-200 bg-white focus-within:border-[#7C3AED] focus-within:ring-1 focus-within:ring-[#7C3AED]">
                                                    <CountryDialSelect
                                                        value={dialCode}
                                                        selectedCode={dialCountryCode}
                                                        onChange={(dial, entry) => {
                                                            setDialCode(dial);
                                                            setDialCountryCode(entry.code);
                                                        }}
                                                    />
                                                    <input
                                                        type="tel"
                                                        value={phoneInput}
                                                        onChange={(e) => setPhoneInput(e.target.value)}
                                                        placeholder="Phone number"
                                                        className="w-full h-11 px-3 text-sm text-[#0F172A] rounded-r-xl focus:outline-none"
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <p className="text-xs text-slate-500 flex items-center gap-1.5">
                                            <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                            We&apos;ll send your order confirmation and access details to this email.
                                        </p>
                                    </section>

                                    {/* Card 3: Full Billing Address (ONLY shown for Physical products) */}
                                    {hasPhysical && (
                                        <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-4">
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2.5">
                                                    <MapPin className="w-5 h-5 text-[#6D28D9]" />
                                                    <div>
                                                        <h2 className="text-base font-bold text-[#0F172A]">Billing Address</h2>
                                                        <p className="text-xs text-slate-500">
                                                            Required for printed volume dispatch &amp; courier delivery
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div className="space-y-1.5">
                                                    <label className="text-xs font-semibold text-[#0F172A]">
                                                        Recipient Full Name <span className="text-rose-500">*</span>
                                                    </label>
                                                    <input
                                                        value={billingName}
                                                        onChange={(e) => setBillingName(e.target.value)}
                                                        placeholder="Full name *"
                                                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                                                    />
                                                </div>

                                                <div className="space-y-1.5">
                                                    <label className="text-xs font-semibold text-[#0F172A]">
                                                        Delivery Phone Number <span className="text-rose-500">*</span>
                                                    </label>
                                                    <div className="flex rounded-xl border border-slate-200 bg-white focus-within:border-[#7C3AED] focus-within:ring-1 focus-within:ring-[#7C3AED]">
                                                        <CountryDialSelect
                                                            value={billingDialCode}
                                                            selectedCode={billingDialCountryCode}
                                                            onChange={(dial, entry) => {
                                                                setBillingDialCode(dial);
                                                                setBillingDialCountryCode(entry.code);
                                                            }}
                                                        />
                                                        <input
                                                            type="tel"
                                                            value={billingPhone}
                                                            onChange={(e) => setBillingPhone(e.target.value)}
                                                            placeholder="Courier contact number *"
                                                            className="w-full h-11 px-3 text-sm text-[#0F172A] rounded-r-xl focus:outline-none"
                                                        />
                                                    </div>
                                                </div>

                                                <div className="space-y-1.5 sm:col-span-2">
                                                    <label className="text-xs font-semibold text-[#0F172A]">
                                                        Country <span className="text-rose-500">*</span>
                                                    </label>
                                                    <CountryDropdown
                                                        value={country}
                                                        onChange={(name, entry) => handleCountryChange(name, entry)}
                                                        placeholder="Select billing & delivery country..."
                                                    />
                                                </div>

                                                <div className="space-y-1.5 sm:col-span-2">
                                                    <label className="text-xs font-semibold text-[#0F172A]">
                                                        Street Address &amp; House / Building No. <span className="text-rose-500">*</span>
                                                    </label>
                                                    <input
                                                        value={address}
                                                        onChange={(e) => setAddress(e.target.value)}
                                                        placeholder="e.g. Via Roma 24, Building B"
                                                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                                                    />
                                                </div>

                                                <div className="space-y-1.5 sm:col-span-2">
                                                    <label className="text-xs font-semibold text-[#0F172A]">
                                                        Apartment, Suite, Floor or Landmark <span className="text-slate-400 font-normal">(Optional)</span>
                                                    </label>
                                                    <input
                                                        value={addressLine2}
                                                        onChange={(e) => setAddressLine2(e.target.value)}
                                                        placeholder="Apartment 4B, Near Central Station"
                                                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                                                    />
                                                </div>

                                                <div className="space-y-1.5">
                                                    <label className="text-xs font-semibold text-[#0F172A]">
                                                        City / Town <span className="text-rose-500">*</span>
                                                    </label>
                                                    <input
                                                        value={city}
                                                        onChange={(e) => setCity(e.target.value)}
                                                        placeholder="City *"
                                                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                                                    />
                                                </div>

                                                <div className="space-y-1.5">
                                                    <label className="text-xs font-semibold text-[#0F172A]">
                                                        State / Province / Region <span className="text-rose-500">*</span>
                                                    </label>
                                                    <input
                                                        value={stateRegion}
                                                        onChange={(e) => setStateRegion(e.target.value)}
                                                        placeholder="State or Province *"
                                                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                                                    />
                                                </div>

                                                <div className="space-y-1.5 sm:col-span-2">
                                                    <label className="text-xs font-semibold text-[#0F172A]">
                                                        Postal / ZIP / PIN Code <span className="text-rose-500">*</span>
                                                    </label>
                                                    <input
                                                        value={pincode}
                                                        onChange={(e) => setPincode(e.target.value)}
                                                        placeholder="Postal or ZIP code *"
                                                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
                                                    />
                                                </div>
                                            </div>
                                        </section>
                                    )}

                                    {/* Card 4: Apply Offer */}
                                    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-3">
                                        <div className="flex items-center gap-2.5">
                                            <Tag className="w-5 h-5 text-[#6D28D9]" />
                                            <h2 className="text-base font-bold text-[#0F172A]">Apply Offer</h2>
                                        </div>
                                        <div className="flex gap-2.5">
                                            <input
                                                placeholder="Enter coupon code"
                                                value={couponCode}
                                                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                                                disabled={!!appliedCoupon}
                                                className="flex-1 h-11 px-4 rounded-xl border border-slate-200 bg-white text-sm font-medium uppercase focus:outline-none focus:border-[#7C3AED] disabled:bg-slate-50"
                                            />
                                            <button
                                                type="button"
                                                onClick={appliedCoupon ? () => setAppliedCoupon(null) : validateCoupon}
                                                disabled={isValidating || (!couponCode && !appliedCoupon)}
                                                className={cn(
                                                    'h-11 px-6 rounded-xl text-sm font-semibold border transition-colors shrink-0',
                                                    appliedCoupon
                                                        ? 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100'
                                                        : 'border-purple-200 bg-white hover:bg-purple-50 text-[#6D28D9]'
                                                )}
                                            >
                                                {isValidating ? (
                                                    <Loader2 className="w-4 h-4 animate-spin" />
                                                ) : appliedCoupon ? (
                                                    'Remove'
                                                ) : (
                                                    'Apply'
                                                )}
                                            </button>
                                        </div>
                                    </section>
                                </>
                            )}

                            {/* STEP 2: Region-Locked In-Page Checkout Frame (always kept mounted so switching Details <-> Payment never reloads Dodo) */}
                            <section
                                ref={dodoFrameContainerRef}
                                aria-hidden={step !== 'payment'}
                                className={
                                    step === 'payment'
                                        ? 'bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-4 w-full'
                                        : 'fixed -left-[9999px] top-0 w-[540px] opacity-0 pointer-events-none'
                                }
                            >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                                    <div className="flex items-center gap-3">
                                        <span className="w-9 h-9 rounded-xl bg-[#F3EEFF] text-[#6D28D9] flex items-center justify-center shrink-0">
                                            <Lock className="w-4 h-4" />
                                        </span>
                                        <div>
                                            <h2 className="text-base font-bold text-[#0F172A]">Payment Method</h2>
                                            <p className="text-xs text-slate-500">
                                                {storeMode === 'beta'
                                                    ? 'Beta mode: Orders unlock without payment'
                                                    : isCurrencyLoading
                                                        ? 'Detecting your region...'
                                                        : isIndianIp
                                                            ? `Secure payment in INR (${formatPrice(total, 'EUR', 'INR')}) via Razorpay.`
                                                            : `Secure and encrypted payment via Dodo Payments.`}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setStep('details')}
                                        className="text-xs font-semibold text-[#6D28D9] hover:underline shrink-0 self-end sm:self-center"
                                    >
                                        ← Edit Details
                                    </button>
                                </div>

                                {storeMode === 'live' && gateways && !isCurrencyLoading ? (
                                    <div className="space-y-4">
                                        {isIndianIp ? (
                                            gateways.razorpay?.enabled ? (
                                                <div className="space-y-2">
                                                    <div className="w-full p-5 rounded-2xl border-2 border-[#7C3AED] bg-[#FAF8FF] flex flex-col items-center justify-center gap-2.5">
                                                        <img src="/payments/razorpay.webp" alt="Razorpay" className="h-7 w-auto object-contain" />
                                                        <span className="text-xs font-semibold text-[#0F172A]">
                                                            Razorpay — UPI · Cards · NetBanking (INR)
                                                        </span>
                                                        <span className="text-[11px] font-medium text-slate-500">
                                                            Selected automatically for India ({detectedCountry})
                                                        </span>
                                                    </div>
                                                </div>
                                            ) : (
                                                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-800">
                                                        Razorpay is currently unavailable for India checkout. Please try again shortly or contact support.
                                                    </div>
                                                )
                                            ) : gateways.dodo?.enabled ? (
                                                <div className="space-y-4">
                                                    {dodoError && (
                                                        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 space-y-2.5">
                                                            <div className="flex items-start gap-2 font-medium">
                                                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                                                <span>{dodoError}</span>
                                                            </div>
                                                            <div className="flex flex-wrap gap-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => mountDodoInlineFrame(true)}
                                                                    className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 transition-colors"
                                                                >
                                                                    Retry Payment Form
                                                                </button>
                                                                {dodoCheckoutUrl && (
                                                                        <a
                                                                            href={dodoCheckoutUrl}
                                                                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 font-semibold hover:bg-rose-50"
                                                                        >
                                                                            Open Secure Checkout <ExternalLink className="w-3.5 h-3.5" />
                                                                        </a>
                                                                    )}
                                                                </div>
                                                            </div>
                                                    )}

                                                    <div className="relative bg-white overflow-hidden min-h-[380px]" style={{ colorScheme: 'light' }}>
                                                        {(dodoLoading || !dodoFrameReady) && !dodoError && (
                                                            <div className="relative z-10 py-2 bg-white space-y-3.5">
                                                                <div className="flex items-center justify-between">
                                                                    <span className="text-sm font-bold text-[#0F172A]">Pay with</span>
                                                                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#6D28D9]">
                                                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                                        <span>Loading secure checkout...</span>
                                                                    </div>
                                                                </div>

                                                                {/* Stripe-style crisp white loader matching Card | Google Pay */}
                                                                <div className="grid grid-cols-2 gap-2.5">
                                                                    <div className="h-11 rounded-xl border-2 border-[#7C3AED] bg-white flex items-center justify-center gap-2 text-xs font-semibold text-[#4C1D95]">
                                                                        <CreditCard className="w-4 h-4" /> Card
                                                                    </div>
                                                                    <div className="h-11 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-xs font-semibold text-slate-600">
                                                                        Google Pay
                                                                    </div>
                                                                </div>
                                                                <div className="space-y-2.5">
                                                                    <div className="h-10 rounded-xl border border-slate-200 bg-slate-50/60 animate-pulse" />
                                                                    <div className="grid grid-cols-2 gap-2.5">
                                                                        <div className="h-10 rounded-xl border border-slate-200 bg-slate-50/60 animate-pulse" />
                                                                        <div className="h-10 rounded-xl border border-slate-200 bg-slate-50/60 animate-pulse" />
                                                                    </div>
                                                                    <div className="h-10 rounded-xl border border-slate-200 bg-slate-50/60 animate-pulse" />
                                                                </div>
                                                                <div className="h-11 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white text-xs font-bold flex items-center justify-center gap-2 opacity-80">
                                                                    <Lock className="w-3.5 h-3.5" /> Pay {formatPrice(total, 'EUR', 'EUR')}
                                                                </div>
                                                            </div>
                                                        )}
                                                        <div
                                                            id="dodo-checkout-frame"
                                                            style={{ colorScheme: 'light' }}
                                                            className={cn(
                                                                'w-full bg-white transition-opacity duration-150',
                                                                dodoFrameReady
                                                                    ? 'relative opacity-100'
                                                                    : 'absolute inset-x-0 top-0 z-0 opacity-0 pointer-events-none'
                                                            )}
                                                        />
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-800">
                                                    Dodo Payments is currently unavailable for international checkout. Please try again shortly or contact support.
                                                </div>
                                            )}
                                        </div>
                                    ) : storeMode === 'live' ? (
                                        <div className="p-6 flex items-center justify-center gap-2 text-xs text-slate-500">
                                            <Loader2 className="w-5 h-5 animate-spin text-[#6D28D9]" />
                                            <span>Loading regional payment gateway...</span>
                                        </div>
                                    ) : (
                                        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
                                            <Check className="w-5 h-5 text-emerald-600 shrink-0" />
                                            <p className="text-xs font-semibold text-emerald-800">
                                                Beta Mode Active — click below to confirm and unlock your order immediately.
                                            </p>
                                        </div>
                                    )}
                                </section>
                            {step === 'payment' ? (
                                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm px-4 py-3.5 grid grid-cols-3 gap-3 w-full">
                                    <div className="flex items-start gap-2">
                                        <Zap className="w-4 h-4 text-[#6D28D9] shrink-0 mt-0.5" />
                                        <div className="min-w-0">
                                            <p className="text-[11px] font-bold text-[#0F172A] leading-tight">Instant Access</p>
                                            <p className="text-[10px] text-slate-500 leading-tight mt-0.5">Get your books immediately after payment</p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-2">
                                        <ShieldCheck className="w-4 h-4 text-[#6D28D9] shrink-0 mt-0.5" />
                                        <div className="min-w-0">
                                            <p className="text-[11px] font-bold text-[#0F172A] leading-tight">Secure Payment</p>
                                            <p className="text-[10px] text-slate-500 leading-tight mt-0.5">PCI DSS compliant and encrypted</p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-2">
                                        <Headphones className="w-4 h-4 text-[#6D28D9] shrink-0 mt-0.5" />
                                        <div className="min-w-0">
                                            <p className="text-[11px] font-bold text-[#0F172A] leading-tight">Need Help?</p>
                                            <p className="text-[10px] text-slate-500 leading-tight mt-0.5">Our support team is here for you</p>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="bg-white rounded-2xl border border-purple-100 shadow-sm p-4 sm:p-5 relative overflow-hidden w-full">
                                    <div className="flex items-center gap-2 mb-2.5">
                                        <ShieldCheck className="w-4 h-4 text-[#6D28D9]" />
                                        <h3 className="text-sm font-bold text-[#0F172A]">Why Buy from italostudy?</h3>
                                    </div>
                                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-slate-600 relative z-10 pr-4 sm:pr-24">
                                        {[
                                            'Exam-aligned study books & mock packs',
                                            'Detailed solutions and explanations',
                                            'Instant library access in My Orders',
                                            'Regular updates and improvements',
                                            'Trusted by 12,000+ aspirants',
                                        ].map((line, i) => (
                                            <li key={i} className="flex items-start gap-2">
                                                <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                                                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                                                </span>
                                                <span>{line}</span>
                                            </li>
                                        ))}
                                    </ul>

                                    <div className="hidden sm:flex absolute right-4 bottom-4 w-20 h-14 rounded-lg bg-gradient-to-br from-[#6D28D9] to-[#4C1D95] border-2 border-purple-200 items-center justify-center shadow-lg -rotate-3 pointer-events-none">
                                        <span className="w-7 h-7 rounded-full bg-white text-[#6D28D9] flex items-center justify-center">
                                            <Check className="w-4 h-4 stroke-[3]" />
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* ── RIGHT COLUMN: Balanced 50/50 Order Summary (Step 2) ── */}
                        <aside className={cn('lg:sticky lg:top-20', step === 'payment' ? 'lg:col-span-6' : 'lg:col-span-5')}>
                            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-4">
                                <div className="flex items-center justify-between gap-2 pb-1">
                                    <div className="flex items-center gap-2">
                                        <ShoppingCart className="w-4 h-4 text-[#6D28D9]" />
                                        <h2 className="text-lg font-bold text-[#0F172A]">Order Summary</h2>
                                    </div>
                                    <span className="px-2.5 py-0.5 rounded-full bg-[#F3EEFF] text-[#6D28D9] text-xs font-bold tabular-nums">
                                        {cartCount} {cartCount === 1 ? 'item' : 'items'}
                                    </span>
                                </div>

                                {/* Cart Items — compact rows so full list displays cleanly without scrolling */}
                                <div className="divide-y divide-slate-100">
                                    {cart.map((item) => (
                                        <div key={item.id} className="py-2.5 first:pt-0 flex items-center gap-3">
                                            <div className="w-12 h-12 rounded-xl bg-[#FAF8FF] border border-purple-100 overflow-hidden shrink-0 flex items-center justify-center p-1">
                                                <img
                                                    src={optimizeStoreImage(item.image, 160) || `https://placehold.co/80x80/F3EEFF/6D28D9?text=B`}
                                                    alt={item.title}
                                                    loading="lazy"
                                                    decoding="async"
                                                    className="max-w-full max-h-full object-contain"
                                                />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-start justify-between gap-3">
                                                    <h3 className="text-[13px] font-bold text-[#0F172A] leading-snug line-clamp-2">
                                                        {item.title}
                                                    </h3>
                                                    <span className="text-sm font-extrabold text-[#0F172A] tabular-nums shrink-0">
                                                        {formatPrice(item.price * item.quantity)}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2.5 mt-1">
                                                    <span className="text-[11px] text-slate-500">
                                                        {item.type === 'digital' ? 'Digital PDF Edition' : 'Printed Edition'}
                                                    </span>
                                                    <span className="text-slate-300">·</span>
                                                    <div className="inline-flex items-center rounded-md bg-[#F3EEFF] border border-purple-100 px-1 py-0.5 text-[10.5px] font-semibold text-[#6D28D9]">
                                                        <button
                                                            type="button"
                                                            onClick={() => updateQuantity(item.id, -1)}
                                                            className="p-0.5 hover:bg-purple-200/50 rounded"
                                                        >
                                                            <Minus className="w-2.5 h-2.5" />
                                                        </button>
                                                        <span className="px-1.5 tabular-nums">{item.quantity}</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => updateQuantity(item.id, 1)}
                                                            className="p-0.5 hover:bg-purple-200/50 rounded"
                                                        >
                                                            <Plus className="w-2.5 h-2.5" />
                                                        </button>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        aria-label="Remove item"
                                                        onClick={() => removeItem(item.id)}
                                                        className="text-slate-400 hover:text-rose-500 p-0.5"
                                                    >
                                                        <Trash2 className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Price Breakdown */}
                                <div className="pt-3 border-t border-slate-100 space-y-2 text-sm tabular-nums">
                                    <div className="flex justify-between text-slate-600">
                                        <span>Subtotal ({cartCount} {cartCount === 1 ? 'item' : 'items'})</span>
                                        <span className="font-semibold text-[#0F172A]">{formatPrice(subtotal)}</span>
                                    </div>
                                    <div className="flex justify-between text-slate-600">
                                        <span>Taxes (GST / VAT)</span>
                                        <span className="font-semibold text-[#0F172A]">{formatPrice(taxAmount)}</span>
                                    </div>
                                    {appliedCoupon && (
                                        <div className="flex justify-between text-emerald-600 font-semibold">
                                            <span>Discount ({appliedCoupon.code})</span>
                                            <span>−{formatPrice(discountAmount)}</span>
                                        </div>
                                    )}
                                </div>

                                {/* Total Payable */}
                                <div className="pt-3 border-t border-slate-200/80 flex items-baseline justify-between">
                                    <span className="text-base font-bold text-[#0F172A]">Total Payable</span>
                                    <span className="text-2xl font-extrabold text-[#6D28D9] tabular-nums">
                                        {isIndianUser
                                            ? formatPrice(total, 'EUR', 'INR')
                                            : formatPrice(total, 'EUR', 'EUR')}
                                    </span>
                                </div>

                                {totalSavings > 0 && (
                                    <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-emerald-700">
                                        <Gift className="w-4 h-4 shrink-0" />
                                        <span>
                                            You&apos;re saving {savingsPct ? `${savingsPct}% (` : ''}
                                            {formatPrice(totalSavings)}
                                            {savingsPct ? ')' : ''} with this order!
                                        </span>
                                    </div>
                                )}

                                {/* Primary Action Button (hidden/clean info strip on Step 2 when Dodo inline owns the Pay button) */}
                                {step === 'details' ? (
                                    <button
                                        type="button"
                                        onClick={handleContinueToPayment}
                                        className="w-full h-12 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] hover:brightness-105 text-white font-semibold text-sm shadow-lg shadow-purple-500/25 flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                                    >
                                        <Lock className="w-4 h-4" />
                                        <span>Proceed to Payment</span>
                                        <ArrowRight className="w-4 h-4" />
                                    </button>
                                ) : storeMode === 'live' && !isIndianUser && dodoFrameReady && !dodoError ? (
                                    <div className="rounded-xl bg-[#F3EEFF]/80 border border-purple-200/80 px-4 py-3 flex items-center gap-3">
                                        <span className="w-9 h-9 rounded-xl bg-white border border-purple-100 text-[#6D28D9] flex items-center justify-center shrink-0">
                                            <BookOpen className="w-4 h-4" />
                                        </span>
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-[#4C1D95]">ItaloStudy Instant Access</p>
                                            <p className="text-[11px] text-slate-600">
                                                {cartCount} {cartCount === 1 ? 'Item' : 'Items'} · Instant PDF &amp; library unlock after payment
                                            </p>
                                        </div>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={placeOrder}
                                        disabled={isPlacing || (storeMode === 'live' && !isIndianUser && dodoLoading)}
                                        className="w-full h-12 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] hover:brightness-105 text-white font-semibold text-sm shadow-lg shadow-purple-500/25 flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60"
                                    >
                                        {isPlacing || (storeMode === 'live' && !isIndianUser && dodoLoading) ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin" /> Processing...
                                            </>
                                        ) : isIndianUser && storeMode === 'live' ? (
                                            <>
                                                <Lock className="w-4 h-4" /> Pay {formatPrice(total, 'EUR', 'INR')} with Razorpay
                                            </>
                                        ) : !isIndianUser && storeMode === 'live' ? (
                                            <>
                                                <Lock className="w-4 h-4" /> Load Dodo Payment Frame
                                            </>
                                        ) : (
                                            <>
                                                <Lock className="w-4 h-4" /> Pay{' '}
                                                {formatPrice(
                                                    total,
                                                    'EUR',
                                                    storeMode === 'live' ? (isIndianIp ? 'INR' : 'EUR') : undefined
                                                )}{' '}
                                                Now
                                            </>
                                        )}
                                    </button>
                                )}

                                {step === 'details' && (
                                    <div className="pt-2 grid grid-cols-3 gap-2 border-t border-slate-100">
                                        <div className="flex items-start gap-1.5">
                                            <Zap className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                                            <div>
                                                <p className="text-[11px] font-bold text-[#0F172A] leading-tight">Instant Access</p>
                                                <p className="text-[10px] text-slate-400 leading-tight">after payment</p>
                                            </div>
                                        </div>
                                        <div className="flex items-start gap-1.5">
                                            <ShieldCheck className="w-4 h-4 text-[#6D28D9] shrink-0 mt-0.5" />
                                            <div>
                                                <p className="text-[11px] font-bold text-[#0F172A] leading-tight">Secure Payment</p>
                                                <p className="text-[10px] text-slate-400 leading-tight">
                                                    {isIndianUser ? 'INR · UPI · Cards' : 'EUR · Cards · Apple Pay'}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-start gap-1.5">
                                            <RefreshCw className="w-4 h-4 text-[#6D28D9] shrink-0 mt-0.5" />
                                            <div>
                                                <p className="text-[11px] font-bold text-[#0F172A] leading-tight">Watermarked PDF</p>
                                                <p className="text-[10px] text-slate-400 leading-tight">personal license</p>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </aside>
                    </div>
                )}
            </main>

            <StoreFooter />
            <CartOverlay isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
        </div >
    );
}
