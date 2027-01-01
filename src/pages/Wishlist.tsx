import { Link } from 'react-router-dom';
import SEOHead from '@/components/SEOHead';
import StoreHeader from '@/components/store/StoreHeader';
import StoreFooter from '@/components/store/StoreFooter';
import Cover from '@/components/store/Cover';
import { BookCard } from '@/components/store/BookCard';
import { useProducts } from '@/lib/cart';
import { useWishlist } from '@/lib/wishlist';

export default function Wishlist() {
    const { items, toggle } = useWishlist();
    const products = useProducts();
    const gone = products ? items.filter((i) => !products.some((p) => p.id === i.id)) : [];

    return (
        <div className="s">
            <SEOHead title="Saved for later | ItaloStudy Store" description="Books you saved in the ItaloStudy Store." noIndex />
            <StoreHeader />
            <main>
                <div className="s-w" style={{ padding: '48px 0 96px' }}>
                    {items.length === 0 ? (
                        <div className="s-empty">
                            <h1>Nothing saved yet</h1>
                            <p className="s-m">Press Save on a book and it will wait for you here, in this browser.</p>
                            <Link className="s-btn" to="/">See the books</Link>
                        </div>
                    ) : (
                        <>
                            <h1 style={{ fontSize: 'clamp(36px, 5vw, 56px)', letterSpacing: '-.042em', marginBottom: 36 }}>Saved for later</h1>
                            <div className="s-grid">
                                {items.map((item) => {
                                    const product = products?.find((p) => p.id === item.id);
                                    return product ? <BookCard key={item.id} product={product} /> : null;
                                })}
                            </div>
                            {gone.length > 0 && (
                                <ul className="s-list" style={{ marginTop: 40 }}>
                                    {gone.map((item) => (
                                        <li key={item.id}>
                                            <Cover product={{ title: item.title, image: item.image }} sizes="62px" alt="" />
                                            <div className="mid"><p className="nm">{item.title}</p><p className="s-sm s-m">No longer sold</p></div>
                                            <button type="button" className="s-ln q" onClick={() => toggle(item)}>Remove</button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </>
                    )}
                </div>
            </main>
            <StoreFooter />
        </div>
    );
}
