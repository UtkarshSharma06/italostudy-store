import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { useCart, useProducts, type StoreProduct } from '@/lib/cart';
import { BOOKS, bookOf, EXAMS, packOf, practiceText, separatePrice, setExamOf, slugOf } from '@/lib/store-books';
import { CartLines, SetOfferBox } from './CartLines';
import Cover from './Cover';
import Keep from './Keep';

/** Left half of the checkout: what you are buying, and what it adds up to. */
export default function OrderPanel({ total, locked, children }: {
    /** Total as text. */
    total: string;
    locked: boolean;
    children: ReactNode;
}) {
    const { cart, remove } = useCart();
    const products = useProducts();
    const { formatPrice } = useCurrency();
    /** Phones show the order as one line until this is opened. */
    const [open, setOpen] = useState(false);

    const only = cart.length === 1 && cart[0].quantity === 1 ? cart[0] : null;
    const product = (only && products?.find((p) => p.id === only.id)) || null;
    const exam = setExamOf(product);
    const book = bookOf(product);
    const pack = packOf(product);
    const order = Object.keys(BOOKS);
    const members = exam
        ? ((product?.bundle_items || []).map((id) => products?.find((p) => p.id === id)).filter(Boolean) as StoreProduct[])
            .sort((a, b) => order.indexOf(slugOf(a)) - order.indexOf(slugOf(b)))
        : [];
    const wholeSet = exam && members.length > 1 && members.length === product?.bundle_items?.length;
    const saving = wholeSet && product ? separatePrice(product, products || []) - Number(product.price) : 0;

    const title = exam ? exam.setName
        : book ? `${EXAMS[book.exam].name}: ${book.name}`
            : pack ? `CEnT-S ${pack.name}`
                : only ? only.title : `${cart.reduce((sum, item) => sum + item.quantity, 0)} items`;
    const pictures = wholeSet ? members
        : product ? [product]
            : (cart.map((item) => products?.find((p) => p.id === item.id)).filter(Boolean) as StoreProduct[]);

    return (
        <section className="a" aria-label="Your order">
            <div className="top">
                <Link to="/" aria-label="ItaloStudy Store, home"><img className="logo" src="/logo.webp" alt="ItaloStudy" width={140} height={33} /></Link>
                <Link className="s-ln q" to="/">Back to the store</Link>
            </div>

            <button type="button" className="sum" aria-expanded={open} aria-controls="order-full" onClick={() => setOpen(!open)}>
                <span className="pile" aria-hidden="true">
                    {pictures.slice(0, 4).map((p, i) => <span key={p.id} style={{ zIndex: 4 - i }}><Cover product={p} sizes="50px" alt="" eager /></span>)}
                </span>
                <span className="tx">
                    <b>{title}</b>
                    <span className="s-m">{saving > 0 ? `You save ${formatPrice(saving)}. ` : ''}<u>{open ? 'Close' : 'Details'}</u></span>
                </span>
                <b className="am s-n">{total}</b>
            </button>

            <div id="order-full" className={open ? 'ord open' : 'ord'}>
                {only ? (
                    <>
                        {wholeSet ? (
                            <div className="cvs" style={{ gridTemplateColumns: `repeat(${members.length}, minmax(0, 1fr))` }} aria-hidden="true">
                                {members.map((p) => <Cover key={p.id} product={p} sizes="150px" alt="" eager />)}
                            </div>
                        ) : product && (
                            <div className={book ? 'one' : 'one sq'} aria-hidden="true"><Cover product={product} sizes="220px" alt="" eager /></div>
                        )}
                        <h1><Keep>{title}</Keep></h1>
                        <p className="s-m">
                            {wholeSet ? 'One for each part of the test. They open in My books right after you pay.'
                                : only.type === 'physical' ? 'Printed, sent by post.'
                                    : 'It opens in My books right after you pay.'}
                        </p>
                        <ul className="bill s-n">
                            {wholeSet ? members.map((p) => {
                                const facts = bookOf(p);
                                return (
                                    <li key={p.id}>
                                        <span>{facts?.name || p.title} {facts && <small>{facts.pages} pages, {practiceText(facts)}</small>}</span>
                                        <span>{formatPrice(p.price)}</span>
                                    </li>
                                );
                            }) : (
                                <li>
                                    <span>{book ? `${book.pages} pages, ${practiceText(book)}` : pack ? pack.text : only.type === 'physical' ? 'Printed book' : 'PDF'}</span>
                                    <span>{formatPrice(product?.price ?? only.price)}</span>
                                </li>
                            )}
                            {saving > 0 && <li className="save"><span>All {exam?.count} together</span><span>−{formatPrice(saving)}</span></li>}
                        </ul>
                    </>
                ) : (
                    <>
                        <h1>Your books</h1>
                        <CartLines locked={locked} />
                    </>
                )}
                {children}
                {!locked && <SetOfferBox />}
                {only && !locked && (
                    <button type="button" className="s-ln q s-sm rm" onClick={() => remove(only.id)}>Remove from the order</button>
                )}
            </div>
        </section>
    );
}
