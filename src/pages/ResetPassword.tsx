import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import SEOHead from '@/components/SEOHead';
import StoreHeader from '@/components/store/StoreHeader';
import StoreFooter from '@/components/store/StoreFooter';

export default function ResetPassword() {
    const [password, setPassword] = useState('');
    const [again, setAgain] = useState('');
    const [busy, setBusy] = useState(false);
    const navigate = useNavigate();

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (password.length < 6) {
            toast.error('Use at least 6 characters.');
            return;
        }
        if (password !== again) {
            toast.error('The two passwords are different.');
            return;
        }
        setBusy(true);
        try {
            const { error } = await supabase.auth.updateUser({ password });
            if (error) {
                toast.error(error.message);
            } else {
                toast.success('Your new password is saved.');
                navigate('/auth');
            }
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="s">
            <SEOHead title="New password | ItaloStudy Store" description="Set a new password for your ItaloStudy account." noIndex />
            <StoreHeader />
            <main>
                <div className="s-mid">
                    <h1>Set a new password</h1>
                    <p className="s-m" style={{ marginBottom: 26 }}>At least 6 characters.</p>
                    <form onSubmit={submit}>
                        <label className="s-f">New password
                            <input className="s-in" type="password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                        </label>
                        <label className="s-f">The same password again
                            <input className="s-in" type="password" required autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
                        </label>
                        <button type="submit" className="s-btn full" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
                    </form>
                </div>
            </main>
            <StoreFooter />
        </div>
    );
}
