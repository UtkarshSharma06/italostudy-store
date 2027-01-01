import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import SEOHead from '@/components/SEOHead';
import Keep from '@/components/store/Keep';
import StoreHeader from '@/components/store/StoreHeader';
import StoreFooter from '@/components/store/StoreFooter';
import { optimizeStoreImage } from '@/lib/imageOptimizer';
import { PAGE_META } from '@/lib/store-seo';

interface Category { id: string; name: string; slug: string }
interface Post {
    id: string;
    title: string;
    slug: string;
    excerpt: string | null;
    featured_image: string | null;
    alt_text: string | null;
    published_at: string | null;
    created_at: string;
    store_blog_categories: Category | null;
}

const GUIDES = [
    ['/guide/cent-s-preparation-guide-2027', 'CEnT-S preparation guide 2027'],
    ['/guide/imat-preparation-guide-2027', 'IMAT preparation guide 2027'],
    ['/guide/bocconi-entrance-exam-guide-2027', 'Bocconi entrance exam guide 2027'],
    ['/guide/til-i-exam-preparation-guide-2027', 'TIL-I preparation guide 2027'],
    ['/guide/cent-s-vs-imat-comparison-2027', 'CEnT-S or IMAT: how they differ'],
];

const day = (date: string) => new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export default function StoreBlog() {
    const [posts, setPosts] = useState<Post[] | null>(null);
    const [category, setCategory] = useState('');
    const [email, setEmail] = useState('');
    const [sent, setSent] = useState<'' | 'busy' | 'done' | 'failed'>('');

    useEffect(() => {
        (supabase.from('store_blog_posts' as any) as any)
            .select('id, title, slug, excerpt, featured_image, alt_text, published_at, created_at, store_blog_categories ( id, name, slug )')
            .eq('status', 'published')
            .order('published_at', { ascending: false, nullsFirst: false })
            .then(({ data }: any) => setPosts(data || []));
    }, []);

    const list = posts || [];
    const categories = [...new Map(list.filter((p) => p.store_blog_categories).map((p) => [p.store_blog_categories!.slug, p.store_blog_categories!])).values()];
    const shown = list.filter((p) => !category || p.store_blog_categories?.slug === category);

    const subscribe = async (e: React.FormEvent) => {
        e.preventDefault();
        setSent('busy');
        const { error } = await (supabase as any).from('marketing_leads').insert({ email: email.trim(), source: 'store_blog_newsletter' });
        setSent(error ? 'failed' : 'done');
    };

    return (
        <div className="s">
            <SEOHead title={PAGE_META.blog.title} description={PAGE_META.blog.description} url="https://store.italostudy.com/blog" />
            <StoreHeader />
            <main>
                <div className="s-w" style={{ padding: '48px 0 96px' }}>
                    <h1 style={{ fontSize: 'clamp(36px, 5vw, 60px)', letterSpacing: '-.042em', maxWidth: 820, marginBottom: 16 }}><Keep>{PAGE_META.blog.h1}</Keep></h1>
                    <p className="s-m" style={{ fontSize: 19, maxWidth: 640, marginBottom: 36 }}>What is in each book, which ones you need for your test, and questions you can try before you buy.</p>

                    {categories.length > 1 && (
                        <div className="s-chips" style={{ marginBottom: 32 }}>
                            <button type="button" aria-pressed={!category} onClick={() => setCategory('')}>All</button>
                            {categories.map((c) => <button key={c.slug} type="button" aria-pressed={category === c.slug} onClick={() => setCategory(c.slug)}>{c.name}</button>)}
                        </div>
                    )}

                    {posts === null && <p className="s-m" style={{ minHeight: 360 }}>Loading…</p>}
                    <div className="s-posts">
                        {shown.map((post, i) => (
                            <article key={post.id}>
                                {post.featured_image && (
                                    <Link to={`/blog/${post.slug}`} tabIndex={-1} aria-hidden="true">
                                        <img src={optimizeStoreImage(post.featured_image, 900)} alt="" width={900} height={506} loading={i === 0 ? 'eager' : 'lazy'} />
                                    </Link>
                                )}
                                <h2><Link to={`/blog/${post.slug}`}><Keep>{post.title}</Keep></Link></h2>
                                {post.excerpt && <p className="s-m">{post.excerpt}</p>}
                                <p className="s-sm s-m" style={{ marginTop: 10 }}>{day(post.published_at || post.created_at)}</p>
                            </article>
                        ))}
                    </div>

                    <section className="s-two" style={{ paddingBottom: 0 }}>
                        <div>
                            <h2 className="s-h3">Exam guides</h2>
                            <ul className="s-list">
                                {GUIDES.map(([href, label]) => <li key={href}><a className="nm" href={href}>{label}</a></li>)}
                            </ul>
                        </div>
                        <div>
                            <h2 className="s-h3">New books by email</h2>
                            <p className="s-m" style={{ marginBottom: 18 }}>We write when a new book or test comes out. Nothing else.</p>
                            {sent === 'done' ? <p role="status">Done. You’ll hear from us.</p> : (
                                <form onSubmit={subscribe} style={{ display: 'flex', gap: 10 }}>
                                    <input className="s-in" style={{ marginTop: 0 }} type="email" required aria-label="Email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                                    <button type="submit" className="s-btn" style={{ flex: 'none' }} disabled={sent === 'busy'}>Sign up</button>
                                </form>
                            )}
                            {sent === 'failed' && <p role="alert" className="s-sm" style={{ marginTop: 10 }}>That didn’t work. Please try again.</p>}
                        </div>
                    </section>
                </div>
            </main>
            <StoreFooter />
        </div>
    );
}
