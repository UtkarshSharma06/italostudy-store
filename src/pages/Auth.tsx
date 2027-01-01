import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import SEOHead from '@/components/SEOHead';
import StoreHeader from '@/components/store/StoreHeader';
import StoreFooter from '@/components/store/StoreFooter';
import { useAuth } from '@/lib/auth';

type Mode = 'login' | 'signup' | 'forgot';

const TEXT: Record<Mode, { title: string; lead: string; button: string }> = {
    login: { title: 'Log in', lead: 'Your books and orders are in your account. It is the same one you use in the practice app.', button: 'Log in' },
    signup: { title: 'Create an account', lead: 'Your books go to this account, so you can open them on any device.', button: 'Create account' },
    forgot: { title: 'New password', lead: 'We’ll send you a link to set a new one.', button: 'Send the link' },
};

export default function Auth() {
    const navigate = useNavigate();
    const { signIn, signUp, signInWithGoogle, resetPassword } = useAuth();
    const [mode, setMode] = useState<Mode>('login');
    const [busy, setBusy] = useState(false);
    const [visible, setVisible] = useState(false);
    const [note, setNote] = useState('');
    const [form, setForm] = useState({ email: '', password: '', displayName: '' });

    // The page that asked for the login.
    const redirectPath = sessionStorage.getItem('post_login_redirect') || '/';

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);
        setNote('');
        const email = form.email.trim();
        try {
            if (mode === 'login') {
                const { error } = await signIn(email, form.password);
                if (error) throw error;
                sessionStorage.removeItem('post_login_redirect');
                navigate(redirectPath);
            } else if (mode === 'signup') {
                const { error } = await signUp(email, form.password, form.displayName.trim());
                if (error) throw error;
                setNote(`We sent an email to ${email}. Press the link in it, then log in here.`);
                setMode('login');
            } else {
                const { error } = await resetPassword(email);
                if (error) throw error;
                setNote(`If ${email} has an account, the link is on its way. Look in spam too.`);
                setMode('login');
            }
        } catch (err: any) {
            toast.error(err.message || 'That didn’t work. Please try again.');
        } finally {
            setBusy(false);
        }
    };

    const google = async () => {
        const { error } = await signInWithGoogle(window.location.origin + redirectPath);
        if (error) toast.error(error.message || 'Google login didn’t work. Please try again.');
    };

    const text = TEXT[mode];
    return (
        <div className="s">
            <SEOHead title={`${text.title} | ItaloStudy Store`} description="Log in to your ItaloStudy account." noIndex />
            <StoreHeader />
            <main>
                <div className="s-mid">
                    <h1>{text.title}</h1>
                    <p className="s-m" style={{ marginBottom: 26 }}>{text.lead}</p>
                    {note && <p role="status" style={{ background: '#efeaff', borderRadius: 14, padding: '16px 18px', marginBottom: 22 }}>{note}</p>}

                    {mode !== 'forgot' && (
                        <>
                            <button type="button" className="s-btn two full" onClick={google}>Continue with Google</button>
                            <p className="s-sm s-m" style={{ textAlign: 'center', margin: '18px 0' }}>or use your email</p>
                        </>
                    )}

                    <form onSubmit={submit}>
                        {mode === 'signup' && (
                            <label className="s-f">Your name
                                <input className="s-in" required autoComplete="name" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
                            </label>
                        )}
                        <label className="s-f">Email
                            <input className="s-in" type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                        </label>
                        {mode !== 'forgot' && (
                            <>
                                <label className="s-f" style={{ marginBottom: 8 }}>Password
                                    <input
                                        className="s-in"
                                        type={visible ? 'text' : 'password'}
                                        required
                                        minLength={mode === 'signup' ? 6 : undefined}
                                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                                        value={form.password}
                                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                                    />
                                </label>
                                <p className="s-sm" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
                                    <button type="button" className="s-ln q" onClick={() => setVisible((v) => !v)}>{visible ? 'Hide password' : 'Show password'}</button>
                                    {mode === 'login' && <button type="button" className="s-ln q" onClick={() => setMode('forgot')}>Forgot it?</button>}
                                </p>
                            </>
                        )}
                        <button type="submit" className="s-btn full" disabled={busy}>{busy ? 'One moment…' : text.button}</button>
                    </form>

                    <p style={{ marginTop: 24 }}>
                        {mode === 'login' ? (
                            <>New here? <button type="button" className="s-ln" onClick={() => setMode('signup')}>Create an account</button></>
                        ) : (
                            <>Already have an account? <button type="button" className="s-ln" onClick={() => setMode('login')}>Log in</button></>
                        )}
                    </p>
                </div>
            </main>
            <StoreFooter />
        </div>
    );
}
