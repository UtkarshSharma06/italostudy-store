import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { taxRate, useCart, useProducts } from '@/lib/cart';
import { CartLines, SetOfferBox } from './CartLines';

interface CartOverlayProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function CartOverlay({ isOpen, onClose }: CartOverlayProps) {
    const { cart } = useCart();
    const products = useProducts();
    const { formatPrice } = useCurrency();
    const navigate = useNavigate();
    const panel = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isOpen) return;
        const before = document.activeElement as HTMLElement | null;
        panel.current?.focus();
        document.body.style.overflow = 'hidden';
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => {
            document.body.style.overflow = '';
            window.removeEventListener('keydown', onKey);
            before?.focus?.();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen]);

    if (!isOpen) return null;

    const rows = cart.map((item) => {
        const product = products?.find((p) => p.id === item.id);
        const price = Number(product?.price ?? item.price) * item.quantity;
        return { price, tax: product ? (price * taxRate(product)) / 100 : 0 };
    });
    const subtotal = rows.reduce((sum, r) => sum + r.price, 0);
    const tax = rows.reduce((sum, r) => sum + r.tax, 0);

    const go = (to: string) => {
        onClose();
        navigate(to);
    };

    return createPortal(
        <div className="s-draw s" style={{ background: undefined }}>
            <div style={{ position: 'absolute', inset: 0 }} onClick={onClose} />
            <div className="in" role="dialog" aria-modal="true" aria-label="Cart" tabIndex={-1} ref={panel} style={{ outline: 0 }}>
                <div className="top">
                    <h2>{cart.length ? 'Your books' : 'Your cart is empty'}</h2>
                    <button type="button" style={{ padding: 10, fontWeight: 500 }} onClick={onClose}>Close</button>
                </div>
                {cart.length === 0 ? (
                    <div className="scroll">
                        <p className="s-m" style={{ margin: '6px 0 22px' }}>Not sure which book you need? Start with your test.</p>
                        <div style={{ display: 'grid', gap: 10 }}>
                            <button type="button" className="s-btn two full" onClick={() => go('/#cent-s')}>CEnT-S books</button>
                            <button type="button" className="s-btn two full" onClick={() => go('/#imat')}>IMAT books</button>
                            <button type="button" className="s-btn two full" onClick={() => go('/#bocconi')}>Bocconi books</button>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="scroll">
                            <CartLines onNavigate={onClose} />
                            <SetOfferBox />
                        </div>
                        <div className="foot">
                            <div className="s-tot">
                                <span>
                                    Total
                                    {tax > 0.004 && <span className="s-sm s-m" style={{ display: 'block' }}>{formatPrice(subtotal)} plus {formatPrice(tax)} tax</span>}
                                </span>
                                <b className="s-n">{formatPrice(subtotal + tax)}</b>
                            </div>
                            <button type="button" className="s-btn big full" onClick={() => go('/checkout')}>Go to payment</button>
                            <p className="s-sm s-m" style={{ marginTop: 12, textAlign: 'center' }}>You pay once. Nothing renews.</p>
                        </div>
                    </>
                )}
            </div>
        </div>,
        document.body
    );
}
