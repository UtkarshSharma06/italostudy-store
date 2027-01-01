import { useCallback, useEffect, useState } from 'react';
import type { StoreProduct } from './cart';

export interface WishItem { id: string; title: string; price: number; image: string; slug: string; type: string }

const KEY = 'italostudy_wishlist';

const read = (): WishItem[] => {
    try {
        const list = JSON.parse(localStorage.getItem(KEY) || '[]');
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
};

/** Products saved for later, kept in this browser. */
export function useWishlist() {
    const [items, setItems] = useState<WishItem[]>(read);
    useEffect(() => {
        const load = () => setItems(read());
        window.addEventListener('wishlist-updated', load);
        window.addEventListener('storage', load);
        return () => {
            window.removeEventListener('wishlist-updated', load);
            window.removeEventListener('storage', load);
        };
    }, []);
    const toggle = useCallback((p: StoreProduct | WishItem) => {
        const list = read();
        const next = list.some((i) => i.id === p.id)
            ? list.filter((i) => i.id !== p.id)
            : [...list, {
                id: p.id,
                title: p.title,
                price: p.price,
                image: 'image' in p ? p.image : p.images?.[0] || '',
                slug: String(p.slug || '').trim(),
                type: p.type,
            }];
        localStorage.setItem(KEY, JSON.stringify(next));
        window.dispatchEvent(new Event('wishlist-updated'));
    }, []);
    const has = useCallback((id: string) => items.some((i) => i.id === id), [items]);
    return { items, toggle, has };
}
