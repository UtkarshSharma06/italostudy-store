import { useState, useEffect, useRef, useCallback, type InputHTMLAttributes } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { DodoPayments } from 'dodopayments-checkout';
import { toast } from 'sonner';
import SEOHead from '@/components/SEOHead';
import StoreHeader from '@/components/store/StoreHeader';
import StoreFooter from '@/components/store/StoreFooter';
import { CartLines, SetOfferBox } from '@/components/store/CartLines';
import Ready from '@/components/store/Ready';
import { CountryDialSelect, CountryDropdown, findCountryByPhone } from '@/components/store/CountryPickers';
import { countries as ALL_COUNTRIES } from '@/lib/countries';
import { useCart, type CartItem } from '@/lib/cart';

type CheckoutStep = 'details' | 'payment' | 'confirm';

export default function Checkout() {
    const navigate = useNavigate();
    const { user, loading: authLoading, syncCart, signInWithGoogle } = useAuth() as any;
    const {
        detectedCountry,
        isIndianIp,
        isLoading: isCurrencyLoading,
        formatPrice,
    } = useCurrency();

    const { cart } = useCart();
    const [bought, setBought] = useState<CartItem[]>([]);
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
    const [codeOpen, setCodeOpen] = useState(false);
    const [isValidating, setIsValidating] = useState(false);
    const [appliedCoupon, setAppliedCoupon] = useState<any>(null);

    // Product pricing/tax/stock metadata
    const [cartTaxes, setCartTaxes] = useState<Record<string, number>>({});
    const [cartPrices, setCartPrices] = useState<Record<string, number>>({});
    // No order may be created before these are known: the total would change right after.
    const [profileReady, setProfileReady] = useState(false);
    const ratesReady = cart.every((item) => cartTaxes[item.id] !== undefined);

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
        if (cart.length > 0) {
            const productIds = cart.map((item) => item.id);
            supabase
                .from('store_products' as any)
                .select('id, price, gst_percentage')
                .in('id', productIds)
                .then(({ data }) => {
                    if (!data) return;
                    const taxes: Record<string, number> = {};
                    const prices: Record<string, number> = {};
                    data.forEach((p: any) => {
                        taxes[p.id] = p.gst_percentage !== null ? Number(p.gst_percentage) : 18;
                        prices[p.id] = Number(p.price);
                    });
                    setCartTaxes(taxes);
                    setCartPrices(prices);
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
        loadProfile().finally(() => setProfileReady(true));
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

    const priceOf = (item: CartItem) => cartPrices[item.id] ?? item.price;
    const subtotal = cart.reduce((sum, item) => sum + priceOf(item) * item.quantity, 0);
    const taxAmount = cart.reduce((sum, item) => {
        const rate = cartTaxes[item.id] !== undefined ? cartTaxes[item.id] / 100 : 0.18;
        return sum + priceOf(item) * item.quantity * rate;
    }, 0);
    const discountAmount = appliedCoupon
        ? appliedCoupon.discount_type === 'percent'
            ? subtotal * (appliedCoupon.discount_value / 100)
            : appliedCoupon.discount_value
        : 0;
    const total = Math.max(0, subtotal + taxAmount - discountAmount);
    const hasPhysical = cart.some((i) => i.type === 'physical');
    const isIndianUser = isIndianIp;
    /** PDFs need no address, so paying is the only step. */
    const atPayment = step === 'payment' || (step === 'details' && !hasPhysical);
    const cartKey = cart.map((i) => `${i.id}:${i.quantity}`).join(',');

    // A code with a minimum order stops counting when the cart gets smaller.
    useEffect(() => {
        if (appliedCoupon && ratesReady && Number(appliedCoupon.min_order_amount || 0) > subtotal) {
            setAppliedCoupon(null);
            toast.error('The code no longer applies to this cart.');
        }
    }, [appliedCoupon, ratesReady, subtotal]);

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
                toast.error('This code doesn’t exist or has ended.');
                setAppliedCoupon(null);
            } else if (data.valid_until && new Date(data.valid_until).getTime() <= Date.now()) {
                toast.error('This code has ended.');
                setAppliedCoupon(null);
            } else if (data.max_uses !== null && data.max_uses !== undefined && Number(data.used_count || 0) >= Number(data.max_uses)) {
                toast.error('This code has been used up.');
                setAppliedCoupon(null);
            } else if (data.min_order_amount > subtotal) {
                toast.error(`This code works from ${formatPrice(data.min_order_amount)}.`);
                setAppliedCoupon(null);
            } else {
                setAppliedCoupon(data);
                toast.success('Code added.');
            }
        } catch {
            toast.error('We couldn’t check the code. Try again.');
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
            toast.error(`We couldn’t confirm the payment. Don’t pay again: write to info@italostudy.com with order ${createdOrderId.substring(0, 8)}.`);
            setIsPlacing(false);
            return;
        } else if (data?.error) {
            toast.error(`We couldn’t confirm the payment (${data.error}). Don’t pay again: write to info@italostudy.com with order ${createdOrderId.substring(0, 8)}.`);
            setIsPlacing(false);
            return;
        }
        proceedToConfirm(createdOrderId);
    };

    const proceedToConfirm = (id: string) => {
        setOrderId(id);
        setBought(cart);
        // Also empties the copy in the profile, or the books would come back at the next login.
        localStorage.setItem('italostudy_cart', '[]');
        window.dispatchEvent(new Event('cart-updated'));
        syncCart([]);
        setStep('confirm');
        setIsPlacing(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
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
                name: 'ItaloStudy Store',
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
                theme: { color: '#5a2fd0' },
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
        if (!user || cart.length === 0 || !ratesReady || storeMode !== 'live' || isIndianUser || !gateways?.dodo?.enabled) return;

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
                            setDodoError('The payment form timed out. Load it again to go on.');
                            break;
                        case 'checkout.error':
                            setDodoLoading(false);
                            setDodoError((event.data?.message as string) || 'The payment form didn’t load.');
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
            setDodoError(err?.message || 'The payment form didn’t load.');
            dodoMountedKeyRef.current = null;
        }
    }, [user?.id, cart, storeMode, isIndianUser, gateways, total, appliedCoupon?.id, dialCountryCode, hasPhysical, ratesReady, country, userProfile, fullPhone]);

    // Load the payment form as soon as it is clear what to pay.
    const canMount = storeMode === 'live' && !isIndianUser && !isCurrencyLoading && Boolean(gateways?.dodo?.enabled)
        && Boolean(user?.id) && profileReady && ratesReady && cart.length > 0 && atPayment && total > 0;
    useEffect(() => {
        if (canMount) mountDodoInlineFrame(false);
        else if (step !== 'confirm') closeDodoFrame();
    }, [canMount, total, appliedCoupon?.id, cartKey]);

    const handleContinueToPayment = async () => {
        if (!user) {
            sessionStorage.setItem('post_login_redirect', '/checkout');
            navigate('/auth');
            return;
        }
        if (hasPhysical) {
            if (!billingName.trim() || !billingPhone.trim() || !country.trim() || !address.trim() || !city.trim() || !stateRegion.trim() || !pincode.trim()) {
                toast.error('Please fill in the whole address.');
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

    const field = (
        label: string,
        value: string,
        set: (v: string) => void,
        extra: InputHTMLAttributes<HTMLInputElement> = {}
    ) => (
        <label className="s-f">{label}
            <input className="s-in" value={value} onChange={(e) => set(e.target.value)} {...extra} />
        </label>
    );

    const useDodo = storeMode === 'live' && !isIndianUser;

    if (step === 'confirm') {
        return (
            <div className="s">
                <SEOHead title="Order ready | ItaloStudy Store" description="Your ItaloStudy order." noIndex />
                <StoreHeader />
                <main><Ready bought={bought} orderId={orderId} /></main>
                <StoreFooter />
            </div>
        );
    }

    return (
        <div className="s s-grey">
            <SEOHead title="Checkout | ItaloStudy Store" description="Complete your order at ItaloStudy Store." noIndex />
            <StoreHeader />
            <main>
                {cart.length === 0 ? (
                    <div className="s-w">
                        <div className="s-empty">
                            <h1>Your cart is empty</h1>
                            <p className="s-m">Pick your test and you’ll see the books for it.</p>
                            <button type="button" className="s-btn" onClick={() => navigate('/')}>See the books</button>
                        </div>
                    </div>
                ) : (
                    <div className="s-w s-c">
                        <section className="s-bx">
                            <h1>{cart.length === 1 ? 'Your order' : 'Your books'}</h1>
                            <CartLines locked={isPlacing} />
                            <SetOfferBox />
                        </section>

                        <section className="s-bx">
                            <h2 style={{ fontSize: 28, marginBottom: 20 }}>{hasPhysical && !atPayment ? 'Where should we send it?' : 'Pay'}</h2>

                            {!user && !authLoading && (
                                <div style={{ paddingBottom: 8 }}>
                                    <p className="s-m" style={{ marginBottom: 16 }}>Log in first, so the books go to your account and you can open them on any device.</p>
                                    <button
                                        type="button"
                                        className="s-btn two full"
                                        onClick={async () => {
                                            const { error } = await signInWithGoogle(`${window.location.origin}/checkout`);
                                            if (error) toast.error(error.message);
                                        }}
                                    >Continue with Google</button>
                                    <button
                                        type="button"
                                        className="s-btn two full"
                                        style={{ marginTop: 10 }}
                                        onClick={() => {
                                            sessionStorage.setItem('post_login_redirect', '/checkout');
                                            navigate('/auth');
                                        }}
                                    >Use my email</button>
                                </div>
                            )}

                            {user && hasPhysical && !atPayment && (
                                <form onSubmit={(e) => { e.preventDefault(); handleContinueToPayment(); }}>
                                    {field('Full name', billingName, setBillingName, { required: true, autoComplete: 'name' })}
                                    <div className="s-f">
                                        <span id="phone-label">Phone, for the courier</span>
                                        <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
                                            <CountryDialSelect
                                                value={billingDialCode}
                                                selectedCode={billingDialCountryCode}
                                                onChange={(dial, entry) => {
                                                    setBillingDialCode(dial);
                                                    setBillingDialCountryCode(entry.code);
                                                }}
                                            />
                                            <input className="s-in" style={{ marginTop: 0 }} type="tel" required aria-labelledby="phone-label" autoComplete="tel-national" value={billingPhone} onChange={(e) => setBillingPhone(e.target.value)} />
                                        </div>
                                    </div>
                                    <div className="s-f">
                                        <span style={{ display: 'block', marginBottom: 6 }}>Country</span>
                                        <CountryDropdown value={country} onChange={(name, entry) => handleCountryChange(name, entry)} placeholder="Choose a country" />
                                    </div>
                                    {field('Street and house number', address, setAddress, { required: true, autoComplete: 'address-line1' })}
                                    {field('Apartment, floor (optional)', addressLine2, setAddressLine2, { autoComplete: 'address-line2' })}
                                    {field('City', city, setCity, { required: true, autoComplete: 'address-level2' })}
                                    {field('State or province', stateRegion, setStateRegion, { required: true, autoComplete: 'address-level1' })}
                                    {field('Postcode', pincode, setPincode, { required: true, autoComplete: 'postal-code' })}
                                    <button type="submit" className="s-btn big full">Go to payment</button>
                                </form>
                            )}

                            {user && atPayment && (
                                <p className="s-sm s-m" style={{ marginBottom: 6 }}>
                                    {hasPhysical ? `To ${billingName}, ${address}, ${city}. ` : `The books go to ${userProfile.email || user.email}. `}
                                    {hasPhysical && <button type="button" className="s-ln q" onClick={() => setStep('details')}>Change</button>}
                                </p>
                            )}

                            {(atPayment || !user) && (
                                <>
                                    <hr className="s-hr" />
                                    {(taxAmount > 0.004 || discountAmount > 0) && ratesReady && (
                                        <div className="s-n">
                                            <div className="s-row"><span>Books</span><span>{formatPrice(subtotal)}</span></div>
                                            {taxAmount > 0.004 && <div className="s-row"><span>Tax</span><span>{formatPrice(taxAmount)}</span></div>}
                                            {discountAmount > 0 && (
                                                <div className="s-row">
                                                    <span>Code {appliedCoupon.code} <button type="button" className="s-ln q" onClick={() => setAppliedCoupon(null)}>Remove</button></span>
                                                    <span>−{formatPrice(discountAmount)}</span>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                    <div className="s-tot">
                                        <span>
                                            Total
                                            {!appliedCoupon && !codeOpen && (
                                                <button type="button" className="s-ln s-sm" style={{ display: 'block', marginTop: 2 }} onClick={() => setCodeOpen(true)}>Add a code</button>
                                            )}
                                        </span>
                                        <b className="s-n">{ratesReady ? formatPrice(total) : '…'}</b>
                                    </div>
                                    {codeOpen && !appliedCoupon && (
                                        <form
                                            style={{ display: 'flex', gap: 10, marginBottom: 18 }}
                                            onSubmit={(e) => { e.preventDefault(); validateCoupon(); }}
                                        >
                                            <input className="s-in" style={{ marginTop: 0 }} aria-label="Discount code" autoFocus autoCapitalize="characters" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} />
                                            <button type="submit" className="s-btn two small" style={{ minHeight: 54 }} disabled={isValidating || !couponCode.trim()}>{isValidating ? '…' : 'Add'}</button>
                                        </form>
                                    )}
                                </>
                            )}

                            {user && atPayment && (
                                <>
                                    {useDodo && total > 0 && !isCurrencyLoading ? (
                                        <div ref={dodoFrameContainerRef}>
                                            {isPlacing && <p role="status" style={{ padding: '24px 0' }}>Checking your payment. Please keep this page open.</p>}
                                            {dodoLoading && !dodoError && !isPlacing && <p className="s-m" role="status" style={{ padding: '24px 0' }}>Loading the payment form…</p>}
                                            {dodoError && (
                                                <div style={{ padding: '8px 0 16px' }} role="alert">
                                                    <p style={{ marginBottom: 14 }}>{dodoError}</p>
                                                    <button type="button" className="s-btn full" onClick={() => mountDodoInlineFrame(true)}>Load it again</button>
                                                    {dodoCheckoutUrl && <p style={{ marginTop: 14 }}><a className="s-ln" href={dodoCheckoutUrl}>Pay on a separate page</a></p>}
                                                </div>
                                            )}
                                            <div id="dodo-checkout-frame" style={{ minHeight: dodoFrameReady ? 420 : 0, display: isPlacing ? 'none' : undefined }} />
                                            {storeMode === 'live' && gateways && !gateways?.dodo?.enabled && <p>Card payment is switched off right now. Write to <a className="s-ln" href="mailto:info@italostudy.com">info@italostudy.com</a> and we’ll help.</p>}
                                        </div>
                                    ) : (
                                        <button
                                            type="button"
                                            className="s-btn big full"
                                            disabled={isPlacing || isCurrencyLoading || !ratesReady || !profileReady}
                                            onClick={placeOrder}
                                        >
                                            {isPlacing ? 'One moment…' : total > 0 ? `Pay ${formatPrice(total)}` : 'Get it for free'}
                                        </button>
                                    )}
                                    {isIndianUser && total > 0 && <p className="s-sm s-m" style={{ marginTop: 14 }}>UPI, cards and net banking, through Razorpay.</p>}
                                </>
                            )}

                            <p className="s-sm s-m" style={{ marginTop: 16 }}>
                                {hasPhysical ? 'One payment, nothing renews.' : 'Everything opens right after you pay. One payment, nothing renews. No refund once a book has been opened or downloaded.'}
                                {' '}<a className="s-ln q" href="https://italostudy.com/refund" target="_blank" rel="noopener noreferrer">Refund policy</a>
                            </p>
                        </section>
                    </div>
                )}
            </main>
            <StoreFooter />
        </div>
    );
}
