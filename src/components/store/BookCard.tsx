import { Link } from 'react-router-dom';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { useCart, type StoreProduct } from '@/lib/cart';
import { useWishlist } from '@/lib/wishlist';
import { bookOf, packOf, practiceText, setExamOf, slugOf } from '@/lib/store-books';
import Keep from '@/components/store/Keep';
import Cover from './Cover';

/** One product in a grid: cover, title, price, Add and Save. */
export function BookCard({ product, eager = false }: { product: StoreProduct; eager?: boolean }) {
    const { formatPrice } = useCurrency();
    const { cart, add } = useCart();
    const { has, toggle } = useWishlist();
    const book = bookOf(product);
    const set = setExamOf(product);
    const title = product.title.replace(/\s+/g, ' ').trim();
    const text = book
        ? `${book.pages} pages, ${practiceText(book)}`
        : set ? `${product.bundle_items?.length} books in one set` : packOf(product)?.text || (product.type === 'physical' ? 'Printed book' : 'PDF');
    const inCart = cart.some((item) => item.id === product.id);
    const openCart = () => window.dispatchEvent(new Event('open-cart'));

    return (
        <article className="s-card">
            <Link className="pic" to={`/${slugOf(product)}`} tabIndex={-1} aria-hidden="true">
                <Cover product={product} sizes="(max-width: 720px) 45vw, 280px" eager={eager} alt="" />
            </Link>
            <h3><Link to={`/${slugOf(product)}`}><Keep>{title}</Keep></Link></h3>
            <p className="s-sm s-m s-n" style={{ marginTop: 4 }}>{text}</p>
            <p className="ft">
                <b className="s-n">{formatPrice(product.price)}</b>
                <span className="s-sm" style={{ display: 'flex', gap: 16 }}>
                    <button type="button" className="s-ln q" aria-label={`${has(product.id) ? 'Remove from saved' : 'Save'}: ${title}`} onClick={() => toggle(product)}>
                        {has(product.id) ? 'Saved' : 'Save'}
                    </button>
                    {product.stock_quantity === 0 ? <span className="s-m">Sold out</span> : (
                        <button type="button" className="s-ln" aria-label={`${inCart ? 'In cart' : 'Add'}: ${title}`} onClick={() => (inCart || add([product])) && openCart()}>
                            {inCart ? 'In cart' : 'Add'}
                        </button>
                    )}
                </span>
            </p>
        </article>
    );
}
