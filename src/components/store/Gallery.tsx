import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { optimizeStoreImage } from '@/lib/imageOptimizer';
import type { StoreProduct } from '@/lib/cart';
import Cover from './Cover';

interface GalleryProps {
    product: StoreProduct;
    /** A real inside page, shown next to the cover. */
    page?: string;
    coverOf?: StoreProduct;
}

/** Cover with a real page first, then every picture added in the admin panel. */
export default function Gallery({ product, page, coverOf }: GalleryProps) {
    const pictures = Array.isArray(product.images) ? product.images.filter(Boolean) : [];
    const scene = Boolean(page);
    const count = pictures.length + (scene ? 1 : 0);
    const [active, setActive] = useState(0);
    const [zoom, setZoom] = useState(false);

    useEffect(() => setActive(0), [product.id]);

    useEffect(() => {
        if (!zoom) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setZoom(false);
            if (e.key === 'ArrowRight') setActive((i) => (i + 1) % count);
            if (e.key === 'ArrowLeft') setActive((i) => (i - 1 + count) % count);
        };
        window.addEventListener('keydown', onKey);
        document.body.style.overflow = 'hidden';
        return () => {
            window.removeEventListener('keydown', onKey);
            document.body.style.overflow = '';
        };
    }, [zoom, count]);

    const showScene = scene && active === 0;
    const current = pictures[active - (scene ? 1 : 0)];
    const title = product.title.trim();

    return (
        <div>
            <button type="button" className="s-gal" aria-label="Make the picture bigger" onClick={() => setZoom(true)}>
                {showScene ? (
                    <>
                        <img className="s-pg pg" src={page} alt={`A page from ${title}`} width={900} height={1273} fetchPriority="high" />
                        <Cover product={coverOf || product} sizes="240px" eager alt={title} />
                    </>
                ) : (
                    <img className="one" src={optimizeStoreImage(current || '/square.png', 1000, 'auto:best')} alt={title} />
                )}
            </button>
            {count > 1 && (
                <div className="s-th">
                    {Array.from({ length: count }, (_, i) => {
                        const src = scene && i === 0 ? page! : optimizeStoreImage(pictures[i - (scene ? 1 : 0)], 200);
                        return (
                            <button key={i} type="button" aria-label={`Picture ${i + 1} of ${count}`} aria-current={i === active} onClick={() => setActive(i)}>
                                <img src={src} alt="" loading="lazy" />
                            </button>
                        );
                    })}
                </div>
            )}
            {zoom && createPortal(
                <div
                    className="s"
                    role="dialog"
                    aria-modal="true"
                    aria-label={title}
                    style={{ position: 'fixed', inset: 0, zIndex: 9999, minHeight: 0, background: '#fff' }}
                >
                    <div style={{ display: 'flex', gap: 24, justifyContent: 'flex-end', padding: '14px 24px', fontWeight: 500 }}>
                        {count > 1 && <button type="button" style={{ padding: 10 }} onClick={() => setActive((i) => (i - 1 + count) % count)}>Previous</button>}
                        {count > 1 && <button type="button" style={{ padding: 10 }} onClick={() => setActive((i) => (i + 1) % count)}>Next</button>}
                        <button type="button" autoFocus style={{ padding: 10 }} onClick={() => setZoom(false)}>Close</button>
                    </div>
                    <div style={{ flex: 1, overflow: 'auto', textAlign: 'center', padding: '0 20px 30px' }}>
                        <img
                            src={showScene ? page : optimizeStoreImage(current || '/square.png', 1600, 'auto:best')}
                            alt={title}
                            style={{ margin: '0 auto', maxWidth: 'min(900px, 100%)', boxShadow: '0 0 0 1px #0001' }}
                        />
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
