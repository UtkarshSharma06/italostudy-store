import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import SEOHead from '@/components/SEOHead';
import Keep from '@/components/store/Keep';
import StoreHeader from '@/components/store/StoreHeader';
import StoreFooter from '@/components/store/StoreFooter';
import GlobalPlusPassCallout from '@/components/store/GlobalPlusPassCallout';
import { BookCard } from '@/components/store/BookCard';
import { useProducts } from '@/lib/cart';
import { PAGE_META, examOf } from '@/lib/store-seo';
import { EXAMS, EXAM_ORDER, examShelf, slugOf } from '@/lib/store-books';

interface Category { id: string; name: string }
const label = (name: string) => name.replace(/cent-s/i, 'CEnT-S').replace(/mocks$/i, 'mock tests');
type Sort = 'default' | 'low' | 'high' | 'name';

export default function AllProducts() {
    const [params, setParams] = useSearchParams();
    const products = useProducts();
    const [categories, setCategories] = useState<Category[]>([]);
    const [sort, setSort] = useState<Sort>('default');

    const query = params.get('q') || '';
    const cat = params.get('cat') || '';

    useEffect(() => {
        (supabase.from('store_categories' as any) as any)
            .select('id, name')
            .order('name')
            .then(({ data }: any) => data && setCategories(data));
    }, []);

    const choose = (key: 'q' | 'cat', value: string) => {
        const next = new URLSearchParams(params);
        if (value) next.set(key, value);
        else next.delete(key);
        setParams(next, { replace: true });
    };

    const list = products || [];
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const filtered = list
        .filter((p) => !cat || p.category_id === cat)
        .filter((p) => {
            const text = `${p.title} ${p.description || ''}`.toLowerCase();
            return words.every((w) => text.includes(w));
        });
    if (sort === 'low') filtered.sort((a, b) => a.price - b.price);
    if (sort === 'high') filtered.sort((a, b) => b.price - a.price);
    if (sort === 'name') filtered.sort((a, b) => a.title.trim().localeCompare(b.title.trim()));

    const active = categories.find((c) => c.id === cat);
    const used = categories.filter((c) => list.some((p) => p.category_id === c.id));
    // Without a filter the page is ordered like the tests: set, books, mock tests.
    const plain = !cat && !query && sort === 'default';
    const groups = EXAM_ORDER.map((key) => {
        const { books, set, mocks, others } = examShelf(key, list, examOf);
        return { exam: EXAMS[key], items: [...(set ? [set] : []), ...books, ...others, ...mocks] };
    }).filter((g) => g.items.length);
    const loose = list.filter((p) => !examOf(p));

    return (
        <div className="s">
            <SEOHead
                title={active ? `${active.name} Resources` : PAGE_META.catalogue.title}
                description={active ? `All ItaloStudy books and mock tests in ${active.name}.` : PAGE_META.catalogue.description}
                canonicalUrl="https://store.italostudy.com/products"
                keywords={[active?.name || '', 'italostudy catalogue', 'all products', 'cent-s 2027 books']}
                breadcrumbs={[
                    { name: 'ItaloStudy Store', item: '/' },
                    { name: 'All Products', item: '/products' },
                ]}
                schemas={list.length > 0 ? [{
                    '@context': 'https://schema.org',
                    '@type': 'ItemList',
                    name: 'ItaloStudy Store Full Catalog',
                    numberOfItems: list.length,
                    itemListElement: list.slice(0, 30).map((p, idx) => ({
                        '@type': 'ListItem',
                        position: idx + 1,
                        url: `https://store.italostudy.com/${slugOf(p)}`,
                        name: p.title,
                    })),
                }] : []}
            />
            <StoreHeader />
            <main>
                <div className="s-w" style={{ padding: '48px 0 96px' }}>
                    <h1 style={{ fontSize: 'clamp(34px, 4.6vw, 56px)', letterSpacing: '-.042em', marginBottom: 26, maxWidth: 900 }}>
                        <Keep>{active ? label(active.name) : PAGE_META.catalogue.h1}</Keep>
                    </h1>
                    <div className="s-chips" style={{ marginBottom: 44 }}>
                        <button type="button" aria-pressed={!cat} onClick={() => choose('cat', '')}>All</button>
                        {used.map((c) => (
                            <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => choose('cat', c.id)}>{label(c.name)}</button>
                        ))}
                        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                            <option value="default">Sort by test</option>
                            <option value="low">Price, low to high</option>
                            <option value="high">Price, high to low</option>
                            <option value="name">Name</option>
                        </select>
                    </div>

                    {products === null && <p className="s-m" style={{ minHeight: 500 }}>Loading…</p>}

                    {query && (
                        <p style={{ marginBottom: 28 }}>
                            {filtered.length} {filtered.length === 1 ? 'result' : 'results'} for “{query}”. <button type="button" className="s-ln" onClick={() => choose('q', '')}>Clear</button>
                        </p>
                    )}

                    {plain ? (
                        <>
                            {groups.map(({ exam, items }, g) => (
                                <section key={exam.key} style={{ marginBottom: 72 }}>
                                    <h2 className="s-h3" style={{ marginBottom: 26 }}>{exam.name}</h2>
                                    <div className="s-grid">{items.map((p, i) => <BookCard key={p.id} product={p} eager={g === 0 && i < 4} />)}</div>
                                </section>
                            ))}
                            {loose.length > 0 && (
                                <section>
                                    <h2 className="s-h3" style={{ marginBottom: 26 }}>More</h2>
                                    <div className="s-grid">{loose.map((p) => <BookCard key={p.id} product={p} />)}</div>
                                </section>
                            )}
                        </>
                    ) : filtered.length > 0 ? (
                        <div className="s-grid">{filtered.map((p) => <BookCard key={p.id} product={p} />)}</div>
                    ) : products !== null && (
                        <p>Nothing matches. Try the name of a subject, or <Link className="s-ln" to="/">start with your test</Link>.</p>
                    )}

                    <GlobalPlusPassCallout variant="banner" className="mt-10" />
                </div>
            </main>
            <StoreFooter />
        </div>
    );
}
