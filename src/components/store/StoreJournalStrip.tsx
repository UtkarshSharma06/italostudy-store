import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { optimizeStoreImage } from '@/lib/imageOptimizer';

interface JournalTeaserPost {
    id: string;
    title: string;
    slug: string;
    excerpt: string | null;
    featured_image: string | null;
    reading_time_minutes: number | null;
    published_at: string | null;
    category?: { name: string } | null;
}

export default function StoreJournalStrip() {
    const [posts, setPosts] = useState<JournalTeaserPost[]>([]);

    useEffect(() => {
        let active = true;
        const loadLatestPosts = async () => {
            try {
                const { data } = await (supabase as any)
                    .from('store_blog_posts')
                    .select('id, title, slug, excerpt, featured_image, reading_time_minutes, published_at, category:store_blog_categories(name)')
                    .eq('status', 'published')
                    .order('published_at', { ascending: false })
                    .limit(3);

                if (active && Array.isArray(data) && data.length > 0) {
                    setPosts(data);
                }
            } catch {
                // Non-critical strip if migration hasn't run yet
            }
        };
        loadLatestPosts();
        return () => {
            active = false;
        };
    }, []);

    return (
        <section className="space-y-5 pt-4 border-t border-slate-200/70">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.18em] text-[#6D28D9] mb-1">
                        <BookOpen className="w-3.5 h-3.5" />
                        Editorial Journal
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                        Latest Study Guides &amp; Book Breakdowns
                    </h2>
                </div>
                <Link
                    to="/blog"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6D28D9] hover:text-[#5B21B6] transition-colors shrink-0"
                >
                    Explore All Articles
                    <ArrowRight className="w-3.5 h-3.5" />
                </Link>
            </div>

            {posts.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {posts.map((post) => (
                        <Link
                            key={post.id}
                            to={`/blog/${post.slug}`}
                            className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-sm hover:shadow-md hover:border-purple-200 transition-all flex flex-col"
                        >
                            {post.featured_image ? (
                                <div className="aspect-[16/9] bg-slate-100 overflow-hidden">
                                    <img
                                        src={optimizeStoreImage(post.featured_image, 640)}
                                        alt={post.title}
                                        loading="lazy"
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                    />
                                </div>
                            ) : (
                                <div className="aspect-[16/9] bg-gradient-to-br from-purple-50 to-slate-100 flex items-center justify-center">
                                    <BookOpen className="w-8 h-8 text-purple-300" />
                                </div>
                            )}
                            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                                <div className="space-y-1.5">
                                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        <span className="text-[#6D28D9]">{post.category?.name || 'Study Guide'}</span>
                                        <span>·</span>
                                        <span className="inline-flex items-center gap-1">
                                            <Clock className="w-3 h-3" />
                                            {post.reading_time_minutes || 5} min
                                        </span>
                                    </div>
                                    <h3 className="text-sm font-black text-slate-900 group-hover:text-[#6D28D9] transition-colors line-clamp-2 leading-snug">
                                        {post.title}
                                    </h3>
                                    {post.excerpt && (
                                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                                            {post.excerpt}
                                        </p>
                                    )}
                                </div>
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#6D28D9]">
                                    Read Article <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                                </span>
                            </div>
                        </Link>
                    ))}
                </div>
            ) : (
                <Link
                    to="/blog"
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-[#F8F5FF] via-white to-[#F5F3FF] border border-purple-100 rounded-2xl p-5 hover:border-purple-200 transition-colors"
                >
                    <div className="space-y-1">
                        <p className="text-sm font-black text-slate-900">Read the Italostudy Store Editorial Journal</p>
                        <p className="text-xs text-slate-600">
                            Free IMAT &amp; CENT-S study roadmaps, book walkthroughs, and admissions strategies curated by top scorers.
                        </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6D28D9] text-white text-xs font-bold shrink-0 self-start sm:self-auto">
                        Visit Store Blog <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                </Link>
            )}
        </section>
    );
}
