import { Link } from 'react-router-dom';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { doubles, setOffer, useCart, useProducts, type CartItem } from '@/lib/cart';
import { bookOf, packOf, practiceText, setExamOf, slugOf } from '@/lib/store-books';
import Cover from './Cover';

const EXAM_LABEL = { 'cent-s': 'CEnT-S', imat: 'IMAT', bocconi: 'Bocconi' } as const;

/** Name, price and number of pages of everything in the bag. */
export function CartLines({ onNavigate, locked = false }: { onNavigate?: () => void; locked?: boolean }) {
    const { cart, remove, setQuantity } = useCart();
    const products = useProducts();
    const { formatPrice } = useCurrency();
    const twice = doubles(cart, products);

    const describe = (item: CartItem) => {
        const product = products?.find((p) => p.id === item.id) || null;
        const book = bookOf(product);
        const exam = setExamOf(product);
        const pack = packOf(product);
        if (book) return { name: `${EXAM_LABEL[book.exam]}: ${book.name}`, text: `${book.pages} pages, ${practiceText(book)}`, product };
        if (exam) return { name: exam.setName, text: `${product?.bundle_items?.length || ''} books, PDF`, product };
        if (pack) return { name: `CEnT-S ${pack.name}`, text: pack.text, product };
        return { name: item.title, text: item.type === 'physical' ? 'Printed, sent by post' : 'PDF', product };
    };

    return (
        <>
            {cart.map((item) => {
                const { name, text, product } = describe(item);
                const double = twice.some((d) => d.id === item.id);
                return (
                    <div className="s-it" key={item.id}>
                        <Cover product={product || { title: item.title, image: item.image }} sizes="66px" alt="" />
                        <div className="mid">
                            {product ? (
                                <Link className="nm" to={`/${slugOf(product)}`} onClick={onNavigate}>{name}</Link>
                            ) : (
                                <span className="nm">{name}</span>
                            )}
                            <span className="s-sm s-m s-n">{double ? 'Already part of your set. You can remove it.' : text}</span>
                            {!locked && (
                                <div className="s-sm" style={{ display: 'flex', gap: 18, marginTop: 4 }}>
                                    {(item.type === 'physical' || item.quantity > 1) && (
                                        <span style={{ display: 'inline-flex', gap: 12 }}>
                                            <button type="button" aria-label={`One less of ${name}`} disabled={item.quantity <= 1} onClick={() => setQuantity(item.id, item.quantity - 1)}>−</button>
                                            <span className="s-n">{item.quantity}</span>
                                            <button
                                                type="button"
                                                aria-label={`One more of ${name}`}
                                                disabled={item.type !== 'physical'}
                                                onClick={() => setQuantity(item.id, item.quantity + 1)}
                                            >+</button>
                                        </span>
                                    )}
                                    <button type="button" className="s-ln q" aria-label={`Remove ${name}`} onClick={() => remove(item.id)}>Remove</button>
                                </div>
                            )}
                        </div>
                        <b className="s-n">{formatPrice((product?.price ?? item.price) * item.quantity)}</b>
                    </div>
                );
            })}
        </>
    );
}

const NUMBERS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];

/** Shown when the rest of a set costs less than the missing books would on their own. */
export function SetOfferBox() {
    const { cart, switchToSet } = useCart();
    const products = useProducts();
    const { formatPrice } = useCurrency();
    const offer = setOffer(cart, products);
    if (!offer) return null;
    const { set, missing, extra, missingPrice } = offer;
    const n = missing.length;
    const what = n === 1 ? 'the last book' : `the other ${NUMBERS[n] || n}`;
    const apart = n === 1 ? 'On its own it costs' : `Bought separately, these ${NUMBERS[n] || n} cost`;
    return (
        <div className="s-up">
            <div className="fan" style={{ width: 88 + (Math.min(n, 3) - 1) * 38 }} aria-hidden="true">
                {missing.slice(0, 3).map((p, i) => (
                    <span key={p.id} style={{ left: `${i * 38}px`, zIndex: i }}><Cover product={p} sizes="88px" alt="" /></span>
                ))}
            </div>
            <div>
                <h2>{extra > 0 ? `Add ${what} for ${formatPrice(extra)}` : extra < 0 ? `The full set costs ${formatPrice(-extra)} less` : 'The full set costs the same'}</h2>
                <p className="s-m">You’d have the full set for {formatPrice(set.price)}. {apart} {formatPrice(missingPrice)}.</p>
                <button type="button" className="s-btn two small" onClick={() => switchToSet(set)}>Switch to the full set</button>
            </div>
        </div>
    );
}
