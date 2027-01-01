import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { useCart, type StoreProduct } from '@/lib/cart';
import { examOf } from '@/lib/store-seo';
import {
    EXAMS, bookOf, examShelf, separatePrice, slugOf, type ExamKey,
} from '@/lib/store-books';
import Cover from './Cover';

const WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];

/** One big card per test. Choosing one shows the books for it below. */
export function ExamCard({ exam, products, selected, onSelect }: {
    exam: ExamKey; products: StoreProduct[]; selected: boolean; onSelect: () => void;
}) {
    const { formatPrice } = useCurrency();
    const facts = EXAMS[exam];
    const { books, set, mocks } = examShelf(exam, products, examOf);
    const prices = books.map((b) => Number(b.price));
    const each = prices.length && prices.every((p) => p === prices[0]) ? `Books ${formatPrice(prices[0])} each` : prices.length ? `Books from ${formatPrice(Math.min(...prices))}` : '';
    const gap = books.length > 1 ? Math.min(61, 186 / (books.length - 1)) : 0;
    return (
        <button type="button" role="tab" id={`tab-${exam}`} aria-selected={selected} aria-controls={exam} className="s-ex" onClick={onSelect}>
            <span className="s-shelf" aria-hidden="true">
                {books.map((book, i) => (
                    <span key={book.id} style={{ left: i * gap, width: 142, zIndex: bookOf(book)?.cover ? i : 9 - i, '--i': i } as CSSProperties}>
                        <Cover product={book} sizes="142px" eager alt="" />
                    </span>
                ))}
            </span>
            <span className="bd">
                <span className="nm">{facts.name}</span>
                <span className="a s-sm">
                    {facts.total} questions in {facts.minutes} minutes
                    <span className="b s-m">{facts.when}</span>
                </span>
                <span className="pr s-sm">
                    <b className="b more">{books.length} {facts.kind}{mocks.length ? `, ${mocks.length} mock test packs` : ''}</b>
                    {each}{set ? <span>{each ? ', set of ' : 'Set of '}{WORD[books.length] || books.length} {formatPrice(set.price)}</span> : null}
                </span>
            </span>
        </button>
    );
}

/** The test as a strip of questions, and the book that belongs to each part. */
export function ExamShelf({ exam, products, hidden }: { exam: ExamKey; products: StoreProduct[]; hidden: boolean }) {
    const { formatPrice } = useCurrency();
    const { cart, add, switchToSet } = useCart();
    const facts = EXAMS[exam];
    const { books, set, others } = examShelf(exam, products, examOf);
    if (!books.length) return null;

    const inCart = (id: string) => cart.some((item) => item.id === id);
    const apart = separatePrice(set, products);
    const saving = set ? apart - Number(set.price) : 0;
    const openCart = () => window.dispatchEvent(new Event('open-cart'));

    // The strip only makes sense while every part of the test has its book.
    const asked = books.reduce((sum, b) => sum + bookOf(b)!.inTest, 0);
    const complete = asked === facts.total;
    const W = 1200;
    const gapPx = 3;
    const col = (W - (books.length - 1) * 28) / books.length;
    let x = 0;
    const lines = books.map((b, i) => {
        const w = ((W - gapPx * (books.length - 1)) * bookOf(b)!.inTest) / asked;
        const from = x + w / 2;
        x += w + gapPx;
        const to = i * (col + 28) + col / 2;
        return `M${from.toFixed(1)} 0 C${from.toFixed(1)} 50,${to.toFixed(1)} 40,${to.toFixed(1)} 90`;
    });

    return (
        <div id={exam} role="tabpanel" aria-labelledby={`tab-${exam}`} hidden={hidden}>
            <div className="top">
                <h2 className="s-h2">The {facts.name} has {facts.total} questions. There is a book for each part.</h2>
                <a className="s-ln" href="#free-samples" style={{ flex: 'none', paddingBottom: 8 }}>Read free sample pages</a>
            </div>
            {complete && (
                <div className="s-strip" aria-hidden="true">
                    <div className="s-seg s-n">
                        {books.map((b) => (
                            <span key={b.id} style={{ flex: `${bookOf(b)!.inTest} 1 0`, background: bookOf(b)!.color }}>{bookOf(b)!.inTest}</span>
                        ))}
                    </div>
                    <svg viewBox={`0 0 ${W} 90`} preserveAspectRatio="none">
                        {lines.map((d, i) => (
                            <path key={d} d={d} fill="none" stroke={bookOf(books[i])!.color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
                        ))}
                    </svg>
                </div>
            )}
            <div className="s-cols" style={{ gridTemplateColumns: `repeat(${books.length}, 1fr)` }}>
                {books.map((b) => {
                    const facts2 = bookOf(b)!;
                    const sold = b.stock_quantity === 0;
                    return (
                        <div className="s-col" key={b.id}>
                            <Link className="cv" to={`/${slugOf(b)}`} tabIndex={-1}><Cover product={b} sizes="(max-width: 720px) 62px, 168px" alt={b.title.trim()} /></Link>
                            <h3><span className="dot" style={{ background: facts2.color }} /><Link to={`/${slugOf(b)}`}>{facts2.name}</Link></h3>
                            <p className="s-sm s-m s-n">{facts2.inTest} of {facts.total} questions<br />{facts2.pages} pages, {facts2.practiceText || `${facts2.practice}${facts2.more ? '+' : ''} to practise`}</p>
                            <p className="s-bp">
                                <b className="s-n">{formatPrice(b.price)}</b>
                                {sold ? <span className="s-m">Sold out</span> : inCart(b.id) ? (
                                    <button type="button" className="s-ln" onClick={openCart}>In cart</button>
                                ) : (
                                    <button
                                        type="button"
                                        className="s-ln"
                                        aria-label={`Add ${facts.name} ${facts2.name}`}
                                        onClick={() => add([b]) && openCart()}
                                    >Add</button>
                                )}
                            </p>
                        </div>
                    );
                })}
            </div>
            {set && (
                <div className="s-set">
                    <div className="big s-n">{formatPrice(set.price)}</div>
                    <div>
                        <Link className="nm" to={`/${slugOf(set)}`}>{facts.setName}</Link>
                        <p>{saving > 0 ? `${formatPrice(apart)} if you buy them one at a time. You save ${formatPrice(saving)}.` : 'One book for each part of the test.'}</p>
                    </div>
                    {set.stock_quantity === 0 ? <span style={{ marginLeft: 'auto' }}>Sold out</span> : (
                        <button
                            type="button"
                            className="s-btn"
                            onClick={() => {
                                if (!inCart(set.id)) {
                                    switchToSet(set);
                                    toast.success('The set is in your cart.');
                                }
                                openCart();
                            }}
                        >{inCart(set.id) ? 'In your cart' : 'Get the set'}</button>
                    )}
                </div>
            )}
            {others.length > 0 && (
                <ul className="s-list" style={{ marginTop: 48 }}>
                    {others.map((p) => (
                        <li key={p.id}>
                            <Cover product={p} sizes="62px" alt="" />
                            <div className="mid"><Link className="nm" to={`/${slugOf(p)}`}>{p.title.trim()}</Link></div>
                            <div className="end"><b className="s-n">{formatPrice(p.price)}</b></div>
                        </li>
                    ))}
                </ul>
            )}
            <p className="s-note">
                Want to try the test first? <a className="s-ln" href={facts.free.href}>{facts.free.text}</a>. You don’t have to buy anything.
            </p>
        </div>
    );
}
