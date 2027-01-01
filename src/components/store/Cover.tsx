import type { CSSProperties } from 'react';
import { bookOf, isMock } from '@/lib/store-books';
import { buildCloudinarySrcSet, optimizeStoreImage } from '@/lib/imageOptimizer';
import { cn } from '@/lib/utils';

interface CoverProps {
    product: { slug?: string | null; title?: string | null; images?: string[] | null; is_bundle?: boolean | null; image?: string };
    className?: string;
    sizes?: string;
    eager?: boolean;
    alt?: string;
}

/** A book cover at its real proportions. Packs and sets have a square picture instead. */
export default function Cover({ product, className, sizes = '170px', eager = false, alt }: CoverProps) {
    const book = bookOf(product);
    const raw = book?.cover || product.images?.[0] || product.image || '/square.png';
    const square = !book && (Boolean(product.is_bundle) || isMock(product) || !product.slug);
    const local = raw.startsWith('/');
    return (
        <span
            className={cn('s-cw cv', book?.cover && 'spine', square && 'sq', className)}
            style={book?.cover ? ({ '--c': book.color } as CSSProperties) : undefined}
        >
            <img
                className="s-bk"
                src={local ? raw : optimizeStoreImage(raw, 480)}
                srcSet={local ? undefined : buildCloudinarySrcSet(raw, [320, 480, 640])}
                sizes={local ? undefined : sizes}
                alt={alt ?? String(product.title || '').trim()}
                width={book ? 480 : 480}
                height={square ? 480 : 687}
                loading={eager ? 'eager' : 'lazy'}
                decoding="async"
            />
        </span>
    );
}
