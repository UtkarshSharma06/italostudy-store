import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import SEOHead from '@/components/SEOHead';
import StoreHeader from '@/components/store/StoreHeader';
import StoreFooter from '@/components/store/StoreFooter';
import StoreJournalStrip from '@/components/store/StoreJournalStrip';
import GlobalPlusPassCallout from '@/components/store/GlobalPlusPassCallout';
import Cover from '@/components/store/Cover';
import Faq from '@/components/store/Faq';
import { ExamCard, ExamShelf } from '@/components/store/ExamPicker';
import { useCart, useProducts, type StoreProduct } from '@/lib/cart';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { PAGE_META, STORE_FAQS, examOf } from '@/lib/store-seo';
import {
    EXAMS, EXAM_ORDER, MOCK_LADDER, bookOf, examShelf, isMock, packOf, sampleUrl, slugOf, type ExamKey,
} from '@/lib/store-books';

const CHOICE = 'italostudy_store_exam';
const isExam = (value: string | null): value is ExamKey => EXAM_ORDER.includes(value as ExamKey);

const STEPS = [
    ['Foundation', '#17875a', 90], ['Builder', '#0f7488', 142], ['Exam level', '#5a2fd0', 194], ['Advanced', '#a85608', 246], ['Peak', '#c22f3a', 298],
] as const;

function MockSection({ products }: { products: StoreProduct[] }) {
    const { formatPrice } = useCurrency();
    const { add } = useCart();
    const ladder = products.find((p) => slugOf(p) === MOCK_LADDER);
    const packs = products.filter((p) => isMock(p) && p !== ladder).sort((a, b) => a.price - b.price);
    if (!ladder && !packs.length) return null;
    return (
        <section id="mock-tests">
            {ladder && (
                <div className="s-w s-lad">
                    <div>
                        <h2 className="s-h3">Then test yourself, one step harder each time</h2>
                        <p className="s-m">
                            The CEnT-S Mock Ladder is five full tests of 65 questions, with the real section times. The first is gentle.
                            The last is harder than the exam. Every answer is explained.
                        </p>
                        <p className="s-price s-n" style={{ margin: '0 0 20px', fontSize: 34 }}>{formatPrice(ladder.price)}</p>
                        <div style={{ display: 'flex', gap: 22, alignItems: 'center', flexWrap: 'wrap' }}>
                            <button type="button" className="s-btn" disabled={ladder.stock_quantity === 0} onClick={() => add([ladder]) && window.dispatchEvent(new Event('open-cart'))}>
                                {ladder.stock_quantity === 0 ? 'Sold out' : 'Get the five tests'}
                            </button>
                            <Link className="s-ln" to={`/${slugOf(ladder)}`}>What’s inside</Link>
                        </div>
                    </div>
                    <div className="s-steps" aria-hidden="true">
                        {STEPS.map(([name, color, height], i) => (
                            <div key={name} style={{ height, background: color }}><b>{i + 1}</b><span>{name}</span></div>
                        ))}
                    </div>
                </div>
            )}
            {packs.length > 0 && (
                <div className="s-w" style={{ paddingTop: 64 }}>
                    <h3 style={{ fontSize: 24, marginBottom: 6 }}>More mock tests</h3>
                    <p className="s-m" style={{ marginBottom: 16 }}>These packs follow the CEnT-S as it was until October 2026: five sections and 55 questions. They are good for speed and extra questions. For the new test with 65 questions, take the Mock Ladder.</p>
                    <ul className="s-list">
                        {packs.map((p) => {
                            const pack = packOf(p);
                            return (
                                <li key={p.id}>
                                    <Cover product={p} sizes="62px" alt="" />
                                    <div className="mid">
                                        <Link className="nm" to={`/${slugOf(p)}`}>{pack ? `CEnT-S ${pack.name}` : p.title.trim()}</Link>
                                        {pack && <p className="s-sm s-m">{pack.text}</p>}
                                    </div>
                                    <div className="end">
                                        <b className="s-n">{formatPrice(p.price)}</b>
                                        <button type="button" className="s-ln" aria-label={`Add ${p.title.trim()}`} disabled={p.stock_quantity === 0} onClick={() => add([p]) && window.dispatchEvent(new Event('open-cart'))}>
                                            {p.stock_quantity === 0 ? 'Sold out' : 'Add'}
                                        </button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}
        </section>
    );
}

export default function Store() {
    const products = useProducts();
    const location = useLocation();
    const [exam, setExam] = useState<ExamKey>(() => {
        const fromUrl = window.location.hash.slice(1);
        if (isExam(fromUrl)) return fromUrl;
        const saved = localStorage.getItem(CHOICE);
        return isExam(saved) ? saved : 'cent-s';
    });

    const choose = (key: ExamKey) => {
        setExam(key);
        localStorage.setItem(CHOICE, key);
    };

    // Menu links such as /#imat choose the test and go to its books.
    useEffect(() => {
        const id = location.hash.slice(1);
        if (!id || !products) return;
        if (isExam(id)) choose(id);
        const timer = setTimeout(() => {
            document.getElementById(isExam(id) ? 'books' : id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
        return () => clearTimeout(timer);
    }, [location.key, location.hash, products]);

    const list = products || [];
    const shelf = useMemo(() => examShelf(exam, list, examOf), [exam, list]);
    const samples = [...shelf.books, ...(shelf.set ? [shelf.set] : [])].filter((p) => sampleUrl(p));
    const pages = shelf.books.map((b) => bookOf(b)!.page);
    const loose = list.filter((p) => !examOf(p) && !isMock(p));

    return (
        <div className="s">
            <SEOHead
                title={PAGE_META.home.title}
                description={PAGE_META.home.description}
                canonicalUrl="https://store.italostudy.com/"
                keywords={['cent-s 2027 books', 'cent-s mock test book', 'imat 2027 preparation books', 'cisia english test science books', 'italostudy store']}
                faqs={STORE_FAQS}
                schemas={list.length > 0 ? [{
                    '@context': 'https://schema.org',
                    '@type': 'ItemList',
                    name: 'ItaloStudy Store Featured Study Resources',
                    numberOfItems: list.length,
                    itemListElement: list.slice(0, 20).map((p, idx) => ({
                        '@type': 'ListItem',
                        position: idx + 1,
                        url: `https://store.italostudy.com/${slugOf(p)}`,
                        name: p.title,
                    })),
                }] : []}
            />
            <StoreHeader />
            <main>
                <section className="s-hero">
                    <div className="s-w">
                        <h1>{PAGE_META.home.h1}</h1>
                        <h2 className="q">Which test are you taking?</h2>
                        <p className="l">Pick one. You’ll see the books for that test and nothing else.</p>
                        <div className="s-g3" role="tablist" aria-label="Tests">
                            {EXAM_ORDER.map((key) => (
                                <ExamCard
                                    key={key}
                                    exam={key}
                                    products={list}
                                    selected={exam === key}
                                    onSelect={() => {
                                        choose(key);
                                        if (window.innerWidth <= 720) document.getElementById('books')?.scrollIntoView({ behavior: 'smooth' });
                                    }}
                                />
                            ))}
                        </div>
                    </div>
                </section>

                <section className="s-test" id="books">
                    <div className="s-w">
                        {products === null && <p className="s-m" style={{ minHeight: 420 }}>Loading the books…</p>}
                        {products !== null && !list.length && (
                            <p>The books didn’t load. Check your connection and <button type="button" className="s-ln" onClick={() => window.location.reload()}>try again</button>.</p>
                        )}
                        {EXAM_ORDER.map((key) => <ExamShelf key={key} exam={key} products={list} hidden={exam !== key} />)}
                    </div>
                </section>

                {samples.length > 0 && (
                    <section className="s-look" id="free-samples">
                        <div className="s-w">
                            <div className="t">
                                <h2 className="s-h2">Look inside before you pay</h2>
                                <p>Every {EXAMS[exam].name} book has free pages you can read now. No email, no account.</p>
                                <ul>
                                    {samples.map((p) => (
                                        <li key={p.id}>
                                            <a className="s-ln" href={sampleUrl(p)!} target="_blank" rel="noopener noreferrer">
                                                {bookOf(p)?.name || 'The whole set'}
                                            </a>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                            <div className="pics" aria-hidden="true">
                                {pages[0] && <img className="s-pg p1" src={pages[0]} alt="" width={470} height={665} loading="lazy" />}
                                {pages[1] && <img className="s-pg p2" src={pages[1]} alt="" width={470} height={665} loading="lazy" />}
                            </div>
                        </div>
                    </section>
                )}

                <MockSection products={list} />

                {loose.length > 0 && (
                    <section className="s-w" style={{ paddingTop: 84 }}>
                        <h2 className="s-h3" style={{ marginBottom: 20 }}>Also in the store</h2>
                        <ul className="s-list">
                            {loose.map((p) => (
                                <li key={p.id}>
                                    <Cover product={p} sizes="62px" alt="" />
                                    <div className="mid"><Link className="nm" to={`/${slugOf(p)}`}>{p.title.trim()}</Link></div>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                <section className="s-w s-two">
                    <div>
                        <h2 className="s-h3">What happens after you pay</h2>
                        <dl className="s-dl">
                            <div><dt>Opens right away</dt><dd>Your book is in My books as soon as the payment goes through.</dd></div>
                            <div><dt>You pay once</dt><dd>No subscription. Nothing renews.</dd></div>
                            <div><dt>Read it anywhere</dt><dd>Read online, or download a PDF with your name on it.</dd></div>
                            <div><dt>Refunds</dt><dd>A digital book can’t be refunded once you’ve opened or downloaded it, so read the free pages first. <a className="s-ln q" href="https://italostudy.com/refund">Refund policy</a></dd></div>
                        </dl>
                    </div>
                    <div>
                        <h2 className="s-h3">Questions people ask</h2>
                        <Faq items={STORE_FAQS} />
                        <GlobalPlusPassCallout variant="banner" className="mt-8" />
                    </div>
                </section>

                <StoreJournalStrip />
            </main>
            <StoreFooter />
        </div>
    );
}
