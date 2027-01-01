import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import SEOHead from '@/components/SEOHead';
import StoreHeader from '@/components/store/StoreHeader';
import StoreFooter from '@/components/store/StoreFooter';
import Ready from '@/components/store/Ready';
import { useAuth } from '@/lib/auth';
import { readCart, type CartItem } from '@/lib/cart';

type Stage = 'verifying' | 'success' | 'failed';

export default function PaymentCallback() {
    const [searchParams] = useSearchParams();
    const { user, syncCart } = useAuth() as any;
    const [stage, setStage] = useState<Stage>('verifying');
    const [errorMsg, setErrorMsg] = useState('');
    const [charged, setCharged] = useState(true);
    const [bought, setBought] = useState<CartItem[]>([]);
    const emptied = useRef(false);

    const orderId = searchParams.get('order_id');
    const paymentId = searchParams.get('payment_id');
    const dodoStatus = searchParams.get('status');

    useEffect(() => {
        const run = async () => {
            if (dodoStatus && dodoStatus !== 'succeeded') {
                setCharged(false);
                setErrorMsg(dodoStatus === 'cancelled' ? 'You cancelled the payment, so nothing was charged.' : 'Your bank or card didn’t accept the payment.');
                setStage('failed');
                return;
            }
            await new Promise((r) => setTimeout(r, 1500));
            try {
                if (!orderId) throw new Error('The order number is missing.');

                let verified: any = null;
                let lastMessage = '';
                for (let attempt = 0; attempt < 3; attempt++) {
                    const { data, error } = await supabase.functions.invoke('verify-dodo-payment', {
                        body: { transaction_id: orderId, payment_id: paymentId },
                    });
                    if (error) throw new Error(error.message || 'The payment check isn’t answering.');
                    if (!data) throw new Error('The payment check isn’t answering.');
                    if (data.error) throw new Error(data.error);
                    if (data.success) {
                        verified = data;
                        break;
                    }
                    lastMessage = data.message || '';
                    if (!data.pending) break;
                    await new Promise((r) => setTimeout(r, 2000));
                }
                if (!verified) throw new Error(lastMessage || 'The payment isn’t confirmed yet.');

                const storeOrderId = verified.store_order_id || sessionStorage.getItem('dodo_pending_store_order_id');
                if (storeOrderId) {
                    try {
                        await supabase.functions.invoke('finalize-store-order', {
                            body: { store_order_id: storeOrderId, payment_id: paymentId || orderId, gateway: 'dodo' },
                        });
                    } catch (e) {
                        console.error('finalize-store-order invoke error:', e);
                    }
                    sessionStorage.removeItem('dodo_pending_store_order_id');
                }
                setBought((prev) => (prev.length ? prev : readCart()));
                localStorage.setItem('italostudy_cart', '[]');
                window.dispatchEvent(new Event('cart-updated'));
                setStage('success');
            } catch (err: any) {
                setErrorMsg(err.message || 'We couldn’t confirm the payment.');
                setStage('failed');
            }
        };
        run();
    }, [orderId, paymentId, dodoStatus]);

    // The profile keeps a copy of the cart. It is emptied once the login has loaded.
    useEffect(() => {
        if (stage !== 'success' || !user || emptied.current) return;
        emptied.current = true;
        syncCart([]);
    }, [stage, user, syncCart]);

    return (
        <div className="s">
            <SEOHead title="Payment | ItaloStudy Store" description="Your ItaloStudy order." noIndex />
            <StoreHeader />
            <main>
                {stage === 'success' && <Ready bought={bought} orderId={orderId} />}
                {stage === 'verifying' && (
                    <div className="s-w s-empty" role="status">
                        <h1>Checking your payment</h1>
                        <p className="s-m">This takes a few seconds. Please keep this page open.</p>
                    </div>
                )}
                {stage === 'failed' && (
                    <div className="s-w s-empty" role="alert">
                        <h1>{charged ? 'We couldn’t confirm the payment' : 'The payment didn’t go through'}</h1>
                        <p className="s-m">{errorMsg}</p>
                        {charged && (
                            <p>
                                If your bank shows a charge, don’t pay again. Look in <Link className="s-ln" to="/orders">My books</Link> first, and if
                                nothing is there write to <a className="s-ln" href="mailto:info@italostudy.com">info@italostudy.com</a>
                                {orderId ? <> with this number: {orderId}</> : null}.
                            </p>
                        )}
                        <Link className="s-btn" to="/checkout">Back to checkout</Link>
                    </div>
                )}
            </main>
            <StoreFooter />
        </div>
    );
}
