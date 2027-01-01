import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';

export interface Review { id: string; rating: number; user_name: string | null; title: string | null; body: string | null; created_at: string }

/** Approved reviews, and a form for people who are logged in. New ones wait for approval. */
export default function Reviews({ productId, reviews }: { productId: string; reviews: Review[] }) {
    const { user } = useAuth() as any;
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [form, setForm] = useState({ rating: 5, title: '', body: '' });
    const [shown, setShown] = useState(6);

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (!user) return;
        setBusy(true);
        try {
            const { error } = await (supabase.from('store_reviews' as any) as any).insert({
                product_id: productId,
                user_id: user.id,
                user_name: user.user_metadata?.full_name || 'Student',
                rating: form.rating,
                title: form.title,
                body: form.body,
                is_approved: false,
            });
            if (error) throw error;
            toast.success('Thank you. Your review will appear once we have read it.');
            setOpen(false);
            setForm({ rating: 5, title: '', body: '' });
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setBusy(false);
        }
    };

    if (!reviews.length && !user) return null;
    const average = reviews.length ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0;

    return (
        <section className="s-sec">
            <h2 className="s-h3">Reviews</h2>
            {reviews.length > 0 && <p style={{ marginBottom: 20 }}>{average.toFixed(1)} out of 5, from {reviews.length} {reviews.length === 1 ? 'student' : 'students'}</p>}
            {reviews.length > 0 && (
                <ul className="s-list" style={{ marginBottom: 20 }}>
                    {reviews.slice(0, shown).map((r) => (
                        <li key={r.id} style={{ display: 'block' }}>
                            <p><b>{r.title || `${r.rating} out of 5`}</b></p>
                            {r.body && <p className="s-m">{r.body}</p>}
                            <p className="s-sm s-m" style={{ marginTop: 6 }}>
                                {r.user_name || 'Student'}, {r.rating} out of 5, {new Date(r.created_at).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
                            </p>
                        </li>
                    ))}
                </ul>
            )}
            {reviews.length > shown && <p style={{ marginBottom: 20 }}><button type="button" className="s-ln" onClick={() => setShown((n) => n + 6)}>Show more reviews</button></p>}
            {user && !open && <button type="button" className="s-btn two small" onClick={() => setOpen(true)}>Write a review</button>}
            {user && open && (
                <form onSubmit={submit} style={{ maxWidth: 560 }}>
                    <label className="s-f">Your rating
                        <select className="s-in" value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}>
                            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} out of 5</option>)}
                        </select>
                    </label>
                    <label className="s-f">Title
                        <input className="s-in" required maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                    </label>
                    <label className="s-f">What helped you, and what didn’t?
                        <textarea className="s-in" required rows={5} style={{ height: 'auto', padding: '12px 16px' }} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
                    </label>
                    <button type="submit" className="s-btn small" disabled={busy}>{busy ? 'Sending…' : 'Send review'}</button>
                </form>
            )}
        </section>
    );
}
