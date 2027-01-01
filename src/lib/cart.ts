import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';

export interface StoreProduct {
    id: string;
    title: string;
    slug: string;
    description: string | null;
    price: number;
    discount_price: number | null;
    type: 'digital' | 'physical';
    images: string[] | null;
    category_id: string | null;
    stock_quantity: number | null;
    is_bundle?: boolean | null;
    bundle_items?: string[] | null;
    sample_url?: string | null;
    gst_percentage?: number | null;
    badge_label?: string | null;
    metadata?: Record<string, any> | null;
}

export interface CartItem {
    id: string;
    title: string;
    price: number;
    image: string;
    quantity: number;
    type: 'digital' | 'physical';
}

const KEY = 'italostudy_cart';

export function readCart(): CartItem[] {
    try {
        const cart = JSON.parse(localStorage.getItem(KEY) || '[]');
        return Array.isArray(cart) ? cart : [];
    } catch {
        return [];
    }
}

const stockOf = (p: StoreProduct) =>
    !p.stock_quantity && p.stock_quantity !== 0 ? 999 : Number(p.stock_quantity);

const toItem = (p: StoreProduct): CartItem => ({
    id: p.id,
    title: p.title.replace(/\s+/g, ' ').trim(),
    price: p.price,
    image: p.images?.[0] || '',
    quantity: 1,
    type: p.type,
});

/** The bag: kept in the browser, and in the profile once someone is logged in. */
export function useCart() {
    const { user, syncCart } = useAuth() as any;
    const [cart, setCart] = useState<CartItem[]>(readCart);

    useEffect(() => {
        const load = () => setCart(readCart());
        load();
        window.addEventListener('cart-updated', load);
        window.addEventListener('storage', load);
        return () => {
            window.removeEventListener('cart-updated', load);
            window.removeEventListener('storage', load);
        };
    }, []);

    const save = useCallback((next: CartItem[]) => {
        localStorage.setItem(KEY, JSON.stringify(next));
        window.dispatchEvent(new Event('cart-updated'));
        if (user) syncCart(next);
    }, [user, syncCart]);

    /** Returns false if nothing could be added. A PDF is only ever needed once. */
    const add = useCallback((products: StoreProduct[]) => {
        const next = readCart();
        let ok = false;
        for (const product of products) {
            const stock = stockOf(product);
            if (stock < 1) {
                toast.error('This one is sold out at the moment.');
                continue;
            }
            const existing = next.find((item) => item.id === product.id);
            if (!existing) next.push(toItem(product));
            else if (product.type === 'physical') {
                if (existing.quantity >= stock) {
                    toast.error(`Only ${stock} left.`);
                    continue;
                }
                existing.quantity += 1;
            }
            ok = true;
        }
        if (ok) save(next);
        return ok;
    }, [save]);

    /** Puts the set in the bag and takes out the single books that are part of it. */
    const switchToSet = useCallback((set: StoreProduct) => {
        const inside = new Set(set.bundle_items || []);
        const next = readCart().filter((item) => !inside.has(item.id) && item.id !== set.id);
        save([toItem(set), ...next]);
    }, [save]);

    const remove = useCallback((id: string) => save(readCart().filter((item) => item.id !== id)), [save]);

    const setQuantity = useCallback((id: string, quantity: number) => {
        save(readCart().map((item) => (item.id === id ? { ...item, quantity: Math.max(1, quantity) } : item)));
    }, [save]);

    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    return { cart, count, add, switchToSet, remove, setQuantity };
}

let productsPromise: Promise<StoreProduct[]> | null = null;
let productsCache: StoreProduct[] | null = null;

export function loadProducts(): Promise<StoreProduct[]> {
    if (!productsPromise) {
        productsPromise = (supabase.from('store_products' as any) as any)
            .select('*')
            .eq('is_active', true)
            .order('created_at', { ascending: false })
            .then(({ data, error }: any) => {
                if (error || !Array.isArray(data)) {
                    productsPromise = null;
                    return [];
                }
                productsCache = data;
                return data;
            });
    }
    return productsPromise!;
}

/** Every active product, loaded once per visit. null while loading. */
export function useProducts() {
    const [products, setProducts] = useState<StoreProduct[] | null>(productsCache);
    useEffect(() => {
        let active = true;
        loadProducts().then((list) => active && setProducts(list));
        return () => {
            active = false;
        };
    }, []);
    return products;
}

/** Tax rate the checkout adds on top of the price, in percent. Same rule as create-store-order. */
export const taxRate = (p: { gst_percentage?: number | null } | null | undefined) =>
    p?.gst_percentage === null || p?.gst_percentage === undefined ? 18 : Number(p.gst_percentage);

export interface SetOffer {
    set: StoreProduct;
    have: StoreProduct[];
    missing: StoreProduct[];
    extra: number;
    missingPrice: number;
}

/** If the bag holds some books of a set: what the whole set would cost on top. */
export function setOffer(cart: CartItem[], products: StoreProduct[] | null): SetOffer | null {
    if (!products) return null;
    const ids = new Set(cart.map((item) => item.id));
    const offers = products
        .filter((p) => p.is_bundle && (p.bundle_items?.length || 0) >= 3 && !ids.has(p.id) && stockOf(p) > 0)
        .map((set) => {
            const books = (set.bundle_items || [])
                .map((id) => products.find((p) => p.id === id))
                .filter((p): p is StoreProduct => !!p);
            const have = books.filter((p) => ids.has(p.id));
            const missing = books.filter((p) => !ids.has(p.id));
            const sum = (list: StoreProduct[]) => list.reduce((total, p) => total + Number(p.price), 0);
            return {
                set,
                have,
                missing,
                extra: Number(set.price) - sum(have),
                missingPrice: sum(missing),
                whole: books.length === set.bundle_items?.length,
            };
        })
        .filter((o) => o.whole && o.have.length > 0 && o.extra < o.missingPrice)
        .sort((a, b) => b.have.length - a.have.length);
    return offers[0] || null;
}

/** Books in the bag that are already part of a set in the same bag. */
export function doubles(cart: CartItem[], products: StoreProduct[] | null): CartItem[] {
    if (!products) return [];
    const inside = new Set(
        cart.flatMap((item) => products.find((p) => p.id === item.id && p.is_bundle)?.bundle_items || [])
    );
    return cart.filter((item) => inside.has(item.id));
}

