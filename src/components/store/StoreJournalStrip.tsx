import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';

interface Post { id: string; title: string; slug: string; excerpt: string | null }

/** The three newest store articles. Nothing is shown while there are none. */
export default function StoreJournalStrip() {
    const [posts, setPosts] = useState<Post[]>([]);

    useEffect(() => {
        let active = true;
        (supabase as any)
            .from('store_blog_posts')
            .select('id, title, slug, excerpt')
            .eq('status', 'published')
            .order('published_at', { ascending: false })
            .limit(3)
            .then(({ data }: any) => active && Array.isArray(data) && setPosts(data));
        return () => {
            active = false;
        };
    }, []);

    if (!posts.length) return null;
    return (
        <section className="s-w" style={{ paddingBottom: 96 }}>
            <h2 className="s-h3" style={{ marginBottom: 22 }}>Read before you choose</h2>
            <ul className="s-list">
                {posts.map((post) => (
                    <li key={post.id}>
                        <div className="mid">
                            <Link className="nm" to={`/blog/${post.slug}`}>{post.title}</Link>
                            {post.excerpt && <p className="s-sm s-m">{post.excerpt}</p>}
                        </div>
                    </li>
                ))}
                <li><Link className="s-ln" to="/blog">All articles</Link><a className="s-ln" href="/guide">Exam guides</a></li>
            </ul>
        </section>
    );
}
