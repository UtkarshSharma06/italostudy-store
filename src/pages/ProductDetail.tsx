import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import SEOHead from '@/components/SEOHead';
import Keep from '@/components/store/Keep';
import StoreHeader from '@/components/store/StoreHeader';
import StoreFooter from '@/components/store/StoreFooter';
import GlobalPlusPassCallout from '@/components/store/GlobalPlusPassCallout';
import { BookCard } from '@/components/store/BookCard';
import Cover from '@/components/store/Cover';
import Description from '@/components/store/Description';
import Faq from '@/components/store/Faq';
import Gallery from '@/components/store/Gallery';
import Reviews, { type Review } from '@/components/store/Reviews';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { taxRate, useCart, useProducts, type StoreProduct } from '@/lib/cart';
import { useWishlist } from '@/lib/wishlist';
import { canonicalUrl, examOf, relatedProducts as sameExamProducts } from '@/lib/store-seo';
import {
    BOOKS, EXAMS, bookOf, isMock, packOf, practiceText, productFaqs, productHeading, sampleUrl, separatePrice, setExamOf, slugOf,
} from '@/lib/store-books';

interface Product extends StoreProduct {
    whats_included?: string[];
    seo_title?: string;
    seo_description?: string;
    seo_keywords?: string[];
    faqs?: { question: string; answer: string }[];
    canonical_url?: string;
    sale_ends_at?: string | null;
}

const NUMBER = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const ORDER = Object.keys(BOOKS);

export default function ProductDetail({ isMobileView: _isMobileView = false }: { isMobileView?: boolean }) {
    const { slug } = useParams();
    const navigate = useNavigate();
    const { formatPrice } = useCurrency();
    const { cart, add, switchToSet } = useCart();
    const { has, toggle } = useWishlist();
    const all = useProducts();

    const [product, setProduct] = useState<Product | null>(null);
    const [categoryName, setCategoryName] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [reviews, setReviews] = useState<Review[]>([]);
    /** What the Buy button buys: this page's product, its set, or one book of the set. */
    const [pick, setPick] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        const load = async () => {
            setIsLoading(true);
            setReviews([]);
            const cleanSlug = decodeURIComponent(slug || '').trim();
            const { data } = await (supabase.from('store_products' as any) as any)
                .select('*, store_categories(name)')
                .in('slug', [cleanSlug, ` ${cleanSlug}`])
                .limit(1)
                .maybeSingle();
            if (!active) return;
            setProduct(data || null);
            setCategoryName(data?.store_categories?.name || '');
            setPick(data?.id || null);
            setIsLoading(false);
            window.scrollTo(0, 0);
            if (!data) return;

            try {
                const viewed = JSON.parse(localStorage.getItem('italostudy_recently_viewed') || '[]');
                localStorage.setItem(
                    'italostudy_recently_viewed',
                    JSON.stringify([data.id, ...viewed.filter((id: string) => id !== data.id)].slice(0, 6))
                );
            } catch {
                // storage can be blocked
            }

            const { data: approved } = await (supabase.from('store_reviews' as any) as any)
                .select('*')
                .eq('product_id', data.id)
                .eq('is_approved', true)
                .order('created_at', { ascending: false });
            if (active && approved) setReviews(approved);
        };
        load();
        return () => {
            active = false;
        };
    }, [slug]);

    if (isLoading || !product) {
        return (
            <div className="s">
                <StoreHeader />
                <main>
                    <div className="s-w" style={{ minHeight: '80vh' }}>
                        {isLoading ? (
                            <div className="s-p" aria-busy="true">
                                <div className="s-gal" style={{ cursor: 'default' }} />
                                <p className="s-m">Loading…</p>
                            </div>
                        ) : (
                            <div className="s-empty">
                                <SEOHead title="Product Not Found | ItaloStudy Store" description="The requested study material could not be found." noIndex />
                                <h1>We couldn’t find this book</h1>
                                <p className="s-m">The link may be old, or the book is no longer sold.</p>
                                <Link className="s-btn" to="/">See all books</Link>
                            </div>
                        )}
                    </div>
                </main>
                <StoreFooter />
            </div>
        );
    }

    const list = (all || []) as Product[];
    const title = product.title.replace(/\s+/g, ' ').trim();
    const key = examOf(product) as keyof typeof EXAMS | null;
    const exam = key ? EXAMS[key] : null;
    const book = bookOf(product);
    const setOfExam = setExamOf(product);
    const sample = sampleUrl(product);
    const soldOut = product.stock_quantity === 0;
    const images = product.images?.length ? product.images : ['https://store.italostudy.com/square.png'];
    const plainDescription = (product.description || '').replace(/<[^>]*>?/gm, '').trim();
    const faqs = productFaqs(product);
    const averageRating = reviews.length ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1) : null;

    // Everything inside this product, if it is a set, in the order of the test.
    const inside = (product.bundle_items || [])
        .map((id) => list.find((p) => p.id === id))
        .filter((p): p is Product => !!p)
        .sort((a, b) => ORDER.indexOf(slugOf(a)) - ORDER.indexOf(slugOf(b)));
    const apart = separatePrice(product, list);
    const saving = apart - Number(product.price);

    // The set this book belongs to. The complete set of the exam comes first.
    const bigger = product.is_bundle
        ? null
        : list
            .filter((p) => p.is_bundle && p.stock_quantity !== 0 && p.bundle_items?.includes(product.id))
            .sort((a, b) => (b.bundle_items?.length || 0) - (a.bundle_items?.length || 0))[0] || null;
    const biggerApart = separatePrice(bigger, list);
    const biggerExam = setExamOf(bigger);
    const biggerName = biggerExam?.setName || (bigger && packOf(bigger) ? `CEnT-S ${packOf(bigger)!.name}` : bigger?.title.trim()) || '';
    const biggerCount = bigger?.bundle_items?.length || 0;

    const canPickOne = Boolean(setOfExam) && inside.length > 1;
    const onePrices = inside.map((p) => Number(p.price));
    const single = canPickOne ? inside.find((p) => p.id === pick) : undefined;
    const chosen: Product = single || (bigger && pick === bigger.id ? bigger : product);
    const chosenInCart = cart.some((item) => item.id === chosen.id);
    const tax = taxRate(chosen);

    const openCart = () => window.dispatchEvent(new Event('open-cart'));
    const putInCart = () => {
        if (chosenInCart) return true;
        if (chosen.stock_quantity === 0) {
            toast.error('This one is sold out at the moment.');
            return false;
        }
        if (chosen.is_bundle) {
            switchToSet(chosen);
            return true;
        }
        return add([chosen]);
    };
    const buyNow = () => putInCart() && navigate('/checkout');

    // Suggestions follow the settings of the product in the admin panel.
    const meta = product.metadata || {};
    const wanted: string[] = Array.isArray(meta.upsell_product_ids) ? meta.upsell_product_ids : [];
    const insideIds = new Set(product.bundle_items || []);
    const others = meta.show_bundle_addons === 'disabled'
        ? []
        : wanted.length
            ? wanted.map((id) => list.find((p) => p.id === id)).filter((p): p is Product => !!p && p.id !== product.id)
            : (sameExamProducts(product, list, 100) as Product[]).filter((p) => !insideIds.has(p.id)).slice(0, 8);

    const page = book?.page || (inside.length ? bookOf(inside[0])?.page : undefined);
    const heading = productHeading(product);
    const lead = setOfExam
        ? setOfExam.setText
        : book && exam
            ? `${book.inTest} of the ${exam.total} questions in the ${exam.name} are on this part. ${book.pages} pages, ${practiceText(book)}, every answer explained.`
            : packOf(product)
                ? `${packOf(product)!.text}, with answers and explanations.`
                : '';
    const perQuestion = setOfExam?.practice ? (Number(product.price) / setOfExam.practice) * 100 : 0;
    const saleEnds = product.sale_ends_at && new Date(product.sale_ends_at).getTime() > Date.now() ? new Date(product.sale_ends_at) : null;

    return (
        <div className="s s-haspad">
            <SEOHead
                title={product.seo_title || product.title}
                description={product.seo_description || plainDescription || `Buy ${title} on ItaloStudy Store.`}
                image={images[0]}
                type="product"
                canonicalUrl={canonicalUrl(product.canonical_url, `/${slugOf(product)}`)}
                keywords={[...(product.seo_keywords || []), product.title, 'italostudy store', 'study guide pdf']}
                breadcrumbs={[
                    { name: 'ItaloStudy Store', item: '/' },
                    { name: 'All Products', item: '/products' },
                    { name: product.title, item: `/${slugOf(product)}` },
                ]}
                faqs={faqs}
                productData={{
                    name: product.title,
                    description: product.seo_description || plainDescription || product.title,
                    image: images,
                    price: product.price,
                    currency: 'EUR',
                    availability: soldOut ? 'out_of_stock' : 'in_stock',
                    sku: product.id,
                    mpn: slugOf(product),
                    category: categoryName || 'Exam Preparation Books',
                    productType: product.type,
                    saleEndsAt: product.sale_ends_at,
                    avgRating: averageRating,
                    reviews: reviews as any,
                }}
            />
            <StoreHeader />
            <main>
                <div className="s-w">
                    <nav className="s-crumb" aria-label="Breadcrumb">
                        <Link to="/">Store</Link><span>/</span>
                        {exam ? <Link to={`/#${exam.key}`}>{exam.name} books</Link> : <Link to="/products">All books</Link>}
                        <span className="last">/</span><span className="last">{title}</span>
                    </nav>

                    <div className="s-p">
                        <Gallery product={product} page={page} coverOf={book ? product : inside[0]} />
                        <div>
                            {exam && <p className="s-sm s-m">{exam.name} 2027</p>}
                            <h1><Keep>{heading}</Keep></h1>
                            {lead && <p className="lead">{lead}</p>}

                            {canPickOne && (
                                <div role="radiogroup" aria-label="What do you want to buy?">
                                    <button type="button" role="radio" aria-checked={!single} className="s-op" onClick={() => setPick(product.id)}>
                                        <i />
                                        <span>
                                            <b>The set of {NUMBER[inside.length] || inside.length}</b>
                                            {saving > 0 && <span className="s-sm s-m">{formatPrice(apart)} one at a time. You save {formatPrice(saving)}.</span>}
                                        </span>
                                        <span className="e"><b className="s-n">{formatPrice(product.price)}</b></span>
                                    </button>
                                    <button type="button" role="radio" aria-checked={Boolean(single)} className="s-op" onClick={() => !single && setPick(inside[0].id)}>
                                        <i />
                                        <span>
                                            <b>Just one book</b>
                                            <span className="s-sm s-m">{single ? bookOf(single)?.name : 'For one weak subject'}</span>
                                        </span>
                                        <span className="e"><b className="s-n">{formatPrice(single ? single.price : Math.min(...onePrices))}</b></span>
                                    </button>
                                    {single && (
                                        <label className="s-f">Which one?
                                            <select className="s-in" value={single.id} onChange={(e) => setPick(e.target.value)}>
                                                {inside.map((p) => <option key={p.id} value={p.id}>{bookOf(p)?.name || p.title.trim()}</option>)}
                                            </select>
                                        </label>
                                    )}
                                </div>
                            )}

                            {bigger && (
                                <div role="radiogroup" aria-label="What do you want to buy?">
                                    <button type="button" role="radio" aria-checked={chosen === product} className="s-op" onClick={() => setPick(product.id)}>
                                        <i />
                                        <span><b>{book ? 'This book' : 'This pack'}</b><span className="s-sm s-m">{book ? book.name : packOf(product)?.text || title}</span></span>
                                        <span className="e"><b className="s-n">{formatPrice(product.price)}</b></span>
                                    </button>
                                    <button type="button" role="radio" aria-checked={chosen === bigger} className="s-op" onClick={() => setPick(bigger.id)}>
                                        <i />
                                        <span>
                                            <b>{biggerName}</b>
                                            <span className="s-sm s-m">
                                                {biggerApart > Number(bigger.price)
                                                    ? `${formatPrice(biggerApart)} one at a time. You save ${formatPrice(biggerApart - Number(bigger.price))}.`
                                                    : `${biggerCount} products in one`}
                                            </span>
                                        </span>
                                        <span className="e"><b className="s-n">{formatPrice(bigger.price)}</b></span>
                                    </button>
                                </div>
                            )}

                            {!canPickOne && !bigger && (
                                <p className="s-price s-n" style={{ marginBottom: 14 }}>
                                    {formatPrice(product.price)}
                                    {saving > 0 && <span className="s-sm s-m" style={{ display: 'block', fontWeight: 400, letterSpacing: 0, marginTop: 4 }}>{formatPrice(apart)} if you buy the packs one at a time. You save {formatPrice(saving)}.</span>}
                                </p>
                            )}

                            {tax > 0 && <p className="s-sm s-m" style={{ margin: '4px 0 12px' }}>Plus {tax}% tax at checkout: {formatPrice(Number(chosen.price) * (1 + tax / 100))} in total.</p>}
                            {saleEnds && <p className="s-sm s-m" style={{ margin: '4px 0 12px' }}>This price ends on {saleEnds.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.</p>}

                            <button type="button" className="s-btn big full" disabled={chosen.stock_quantity === 0} onClick={buyNow}>
                                {chosen.stock_quantity === 0 ? 'Sold out' : `Buy now for ${formatPrice(chosen.price)}`}
                            </button>
                            {sample ? (
                                <a className="s-btn two full" style={{ marginTop: 10 }} href={sample} target="_blank" rel="noopener noreferrer">Read free pages first</a>
                            ) : null}
                            <p style={{ display: 'flex', gap: 24, marginTop: 16, flexWrap: 'wrap' }}>
                                {chosen.stock_quantity !== 0 && (
                                    <button type="button" className="s-ln" onClick={() => putInCart() && openCart()}>{chosenInCart ? 'In your cart' : 'Add to cart'}</button>
                                )}
                                <button type="button" className="s-ln q" onClick={() => toggle(product)}>{has(product.id) ? 'Saved for later' : 'Save for later'}</button>
                            </p>

                            <p className="s-sm s-m" style={{ marginTop: 18 }}>
                                {product.type === 'physical'
                                    ? 'A printed book, sent by post with a tracking number.'
                                    : `You pay once and it opens right away in My books. Digital books can’t be refunded after you open or download them${sample ? ', so have a look at the free pages first' : ''}.`}
                            </p>
                            {perQuestion > 0 && perQuestion < 10 && !single && (
                                <p className="s-sm" style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--s-line)' }}>
                                    That is less than {formatPrice(Math.ceil(perQuestion) / 100)} for each explained question.
                                </p>
                            )}
                            <GlobalPlusPassCallout productId={product.id} className="mt-4 pt-4 border-t border-[#e3e1e8]" />
                        </div>
                    </div>

                    {setOfExam && inside.length > 0 && (
                        <section>
                            <h2 className="s-h3" style={{ marginBottom: 22 }}>What’s in the set</h2>
                            <table className="s-tbl">
                                <thead>
                                    <tr><td style={{ width: 68 }} /><td>Book</td><td>In the test</td><td className="hide">Pages</td><td className="hide">Practice</td><td /></tr>
                                </thead>
                                <tbody>
                                    {inside.map((p) => {
                                        const facts = bookOf(p);
                                        const free = sampleUrl(p);
                                        return (
                                            <tr key={p.id}>
                                                <td><span style={{ display: 'block', width: 46 }}><Cover product={p} sizes="46px" alt="" /></span></td>
                                                <th scope="row"><Link className="nm" to={`/${slugOf(p)}`}>{facts?.name || p.title.trim()}</Link></th>
                                                <td>{facts ? `${facts.inTest} of ${setOfExam.total}` : ''}</td>
                                                <td className="hide">{facts?.pages}</td>
                                                <td className="hide">{facts ? practiceText(facts).replace(' practice questions', '') : ''}</td>
                                                <td>{free && <a className="s-ln" href={free} target="_blank" rel="noopener noreferrer" aria-label={`Free pages of ${facts?.name || p.title}`}>Sample</a>}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </section>
                    )}

                    {!setOfExam && inside.length > 0 && (
                        <section>
                            <h2 className="s-h3" style={{ marginBottom: 22 }}>What’s in it</h2>
                            <ul className="s-list">
                                {inside.map((p) => (
                                    <li key={p.id}>
                                        <Cover product={p} sizes="62px" alt="" />
                                        <div className="mid">
                                            <Link className="nm" to={`/${slugOf(p)}`}>{packOf(p) ? `CEnT-S ${packOf(p)!.name}` : p.title.trim()}</Link>
                                            {packOf(p) && <p className="s-sm s-m">{packOf(p)!.text}</p>}
                                        </div>
                                        <div className="end"><b className="s-n">{formatPrice(p.price)}</b></div>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}

                    {!inside.length && Boolean(product.whats_included?.length) && (
                        <section>
                            <h2 className="s-h3" style={{ marginBottom: 22 }}>{isMock(product) ? 'What’s in the pack' : 'What’s in the book'}</h2>
                            <ul className="s-list">
                                {product.whats_included!.map((item) => <li key={item}>{item.replace(/^[•✓✅\-*]\s*/, '')}</li>)}
                            </ul>
                        </section>
                    )}

                    {exam && (setOfExam || book) && (
                        <div className="s-fit">
                            <div>
                                <h2>{setOfExam ? 'Get the set if' : 'Get this book if'}</h2>
                                <ul>
                                    {setOfExam && exam.key !== 'bocconi' && <li>You’re starting from zero, or it’s been years since you did science.</li>}
                                    {setOfExam && exam.key === 'bocconi' && <li>You haven’t seen this kind of test before.</li>}
                                    {setOfExam && <li>You want one source for each part and not ten websites.</li>}
                                    {book && <li>{book.name} is where you lose most of your points.</li>}
                                    {book && <li>You want to learn a topic and practise it on the next page.</li>}
                                    {setOfExam && <li>You need theory and practice in the same place.</li>}
                                    {book && <li>Your other subjects are already fine.</li>}
                                </ul>
                            </div>
                            <div>
                                <h2>Don’t get it if</h2>
                                <ul>
                                    {setOfExam && <li>Only one subject is weak. Buy that book on its own.</li>}
                                    {book && bigger && <li>Most subjects are weak. <Link className="s-ln" to={`/${slugOf(bigger)}`}>The set</Link> is the better deal then.</li>}
                                    <li>You already have good books. Start with what’s free: <a className="s-ln" href={exam.free.href}>{exam.free.text}</a>.</li>
                                    <li>You want a printed book. {setOfExam ? 'These are PDFs.' : 'This is a PDF.'}</li>
                                </ul>
                            </div>
                        </div>
                    )}

                    {plainDescription && (
                        <section className="s-sec">
                            <h2 className="s-h3">{setOfExam ? 'About the books' : isMock(product) ? 'About the tests' : 'About the book'}</h2>
                            {heading !== title && <p style={{ fontWeight: 600, marginBottom: 6 }}>{title}</p>}
                            <Description raw={product.description} />
                            {!setOfExam && inside.length > 0 && Boolean(product.whats_included?.length) && (
                                <div className="s-txt"><ul>{product.whats_included!.map((item) => <li key={item}>{item.replace(/^[•✓✅\-*]\s*/, '')}</li>)}</ul></div>
                            )}
                        </section>
                    )}

                    <section className="s-sec">
                        <h2 className="s-h3">Before you buy</h2>
                        <Faq items={faqs} />
                    </section>

                    <Reviews productId={product.id} reviews={reviews} />

                    {others.length > 0 && (
                        <section className="s-sec">
                            <h2 className="s-h3">{wanted.length && meta.bundle_section_title ? meta.bundle_section_title : exam ? `More for the ${exam.name}` : 'More from the store'}</h2>
                            <div className="s-grid" style={{ marginTop: 28 }}>
                                {others.map((p) => <BookCard key={p.id} product={p} />)}
                            </div>
                        </section>
                    )}
                </div>
            </main>
            <StoreFooter />
            <div className="s-stick">
                <button type="button" className="s-btn full" disabled={chosen.stock_quantity === 0} onClick={buyNow}>
                    {chosen.stock_quantity === 0 ? 'Sold out' : `Buy now for ${formatPrice(chosen.price)}`}
                </button>
                <p className="s-m">{tax > 0 ? `Plus ${tax}% tax. ` : ''}One payment.{product.type === 'digital' ? ' Opens right away.' : ''}</p>
            </div>
        </div>
    );
}
