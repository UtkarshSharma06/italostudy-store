import { Link } from 'react-router-dom';
import { useProducts, type CartItem, type StoreProduct } from '@/lib/cart';
import { examOf } from '@/lib/store-seo';
import { BOOKS, EXAMS, bookOf, isMock, slugOf, type ExamKey } from '@/lib/store-books';
import Cover from './Cover';

const NUMBER = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const ORDER = Object.keys(BOOKS);

/** After paying: where the books are, and what to do in the first week. */
export default function Ready({ bought, orderId }: { bought: CartItem[]; orderId?: string | null }) {
    const products = useProducts();
    const owned = bought.flatMap((item) => {
        const product = products?.find((p) => p.id === item.id);
        if (!product) return [];
        const inside = (product.bundle_items || []).map((id) => products!.find((p) => p.id === id)).filter((p): p is StoreProduct => !!p);
        return inside.length ? inside : [product];
    });
    const unique = [...new Map(owned.map((p) => [p.id, p])).values()].sort((a, b) => ORDER.indexOf(slugOf(a)) - ORDER.indexOf(slugOf(b)));
    const books = unique.filter((p) => bookOf(p));
    const printed = bought.length > 0 && bought.every((i) => i.type === 'physical');
    const exam = EXAMS[(examOf(books[0] || unique[0] || {}) || 'cent-s') as ExamKey];

    const heading = printed
        ? 'Your order is on its way'
        : books.length && books.length === unique.length
            ? books.length === 1 ? 'Your book is ready' : `Your ${NUMBER[books.length] || books.length} books are ready`
            : unique.length && unique.every(isMock) ? 'Your tests are ready' : 'Your order is ready';

    // Start with the book that carries the most questions.
    const first = [...books].sort((a, b) => bookOf(b)!.inTest - bookOf(a)!.inTest)[0];

    return (
        <div className="s-w">
            <div className="s-done">
                <div>
                    <h1>{heading}</h1>
                    <p className="s-m" style={{ fontSize: 20, marginBottom: 28 }}>
                        {printed
                            ? 'You’ll find the order and its tracking number in My books.'
                            : 'They are in My books, on every device you log in with. You can download the invoice there too.'}
                    </p>
                    <Link className="s-btn big" to="/orders">Open My books</Link>
                    {orderId && <p className="s-sm s-m" style={{ marginTop: 18 }}>Order number {orderId.slice(0, 8)}</p>}
                </div>
                {unique.length > 0 && (
                    <div className="pic" aria-hidden="true">
                        {unique.slice(0, 6).map((p, i) => (
                            <span key={p.id} style={{ left: `${6 + i * (unique.length > 4 ? 12 : 17)}%`, zIndex: 9 - i }}><Cover product={p} sizes="190px" alt="" /></span>
                        ))}
                    </div>
                )}
            </div>
            {!printed && unique.length > 0 && (
                <>
                    <h2 className="s-h3" style={{ marginBottom: 26 }}>Your first week</h2>
                    <div className="s-week">
                        {first ? (
                            <>
                                <div>
                                    <b>Today</b>
                                    <h3>{books.length > 1 ? `Start with ${bookOf(first)!.name.toLowerCase()}` : 'Read the first chapter'}</h3>
                                    <p className="s-m">{bookOf(first)!.inTest} of the {exam.total} questions are on this part{books.length > 1 ? ', more than on any other' : ''}.</p>
                                </div>
                                <div>
                                    <b>This week</b>
                                    <h3>One chapter, then its questions</h3>
                                    <p className="s-m">Do the exercises on the same day you read the chapter.</p>
                                </div>
                                <div>
                                    <b>At the weekend</b>
                                    <h3>See where you stand</h3>
                                    <p className="s-m">A free test shows you which chapter to open next. <a className="s-ln" href={exam.free.href}>{exam.free.text}</a></p>
                                </div>
                            </>
                        ) : (
                            <>
                                <div><b>Today</b><h3>Take the first test</h3><p className="s-m">Use a timer and don’t stop in the middle.</p></div>
                                <div><b>Tomorrow</b><h3>Read every explanation</h3><p className="s-m">Also for the questions you got right by guessing.</p></div>
                                <div><b>In a few days</b><h3>Take the next one</h3><p className="s-m">Study your weakest section first, then start the clock again.</p></div>
                            </>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}
