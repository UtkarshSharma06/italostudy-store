import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { useCart, useProducts } from '@/lib/cart';
import { slugOf } from '@/lib/store-books';
import CartOverlay from './CartOverlay';
import Cover from './Cover';

const TESTS = [
    ['CEnT-S', '/#cent-s'],
    ['IMAT', '/#imat'],
    ['Bocconi', '/#bocconi'],
    ['Mock tests', '/#mock-tests'],
    ['Free samples', '/#free-samples'],
] as const;

/** The practice app signs people in with the session they already have here. */
export function appLink(user: any, session: any) {
    return user && session
        ? `https://app.italostudy.com/#access_token=${session.access_token}&refresh_token=${session.refresh_token}&type=signup`
        : 'https://app.italostudy.com';
}

export default function StoreHeader() {
    const { user, session } = useAuth() as any;
    const { formatPrice } = useCurrency();
    const { count } = useCart();
    const products = useProducts();
    const location = useLocation();
    const navigate = useNavigate();

    const [finding, setFinding] = useState(false);
    const [query, setQuery] = useState('');
    const [menu, setMenu] = useState(false);
    const [cartOpen, setCartOpen] = useState(false);
    const input = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (finding) input.current?.focus();
    }, [finding]);

    useEffect(() => {
        setMenu(false);
        setFinding(false);
        setQuery('');
    }, [location.pathname, location.hash, location.search]);

    useEffect(() => {
        const openCart = () => setCartOpen(true);
        window.addEventListener('open-cart', openCart);
        return () => window.removeEventListener('open-cart', openCart);
    }, []);

    useEffect(() => {
        if (!finding && !menu) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            setFinding(false);
            setMenu(false);
        };
        window.addEventListener('keydown', onKey);
        if (menu) document.body.style.overflow = 'hidden';
        return () => {
            window.removeEventListener('keydown', onKey);
            document.body.style.overflow = '';
        };
    }, [finding, menu]);

    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const found = words.length
        ? (products || []).filter((p) => words.every((w) => p.title.toLowerCase().includes(w))).slice(0, 6)
        : [];

    const login = () => {
        setMenu(false);
        sessionStorage.setItem('post_login_redirect', location.pathname);
        navigate('/auth');
    };

    return (
        <header className="s-hd">
            <div className="s-w row">
                <Link to="/" aria-label="ItaloStudy Store, home">
                    <img className="logo" src="/logo.webp" alt="ItaloStudy" width={140} height={40} />
                </Link>
                {TESTS.map(([label, to]) => (
                    <Link key={to} to={to} className="desk">{label}</Link>
                ))}
                <div className="r">
                    <button type="button" aria-expanded={finding} onClick={() => setFinding((v) => !v)}>
                        {finding ? 'Close' : 'Search'}
                    </button>
                    {user ? (
                        <Link to="/orders" className="desk">My books</Link>
                    ) : (
                        <button type="button" className="desk" onClick={login}>Log in</button>
                    )}
                    <button type="button" onClick={() => setCartOpen(true)}>
                        Cart{count > 0 ? ` (${count})` : ''}
                    </button>
                    <button type="button" className="mob" aria-expanded={menu} onClick={() => setMenu(true)}>Menu</button>
                </div>
            </div>

            {finding && (
                <div className="s-find">
                    <form
                        className="s-w"
                        role="search"
                        onSubmit={(e) => {
                            e.preventDefault();
                            if (query.trim()) navigate(`/products?q=${encodeURIComponent(query.trim())}`);
                        }}
                    >
                        <input
                            ref={input}
                            type="search"
                            aria-label="Search books and mock tests"
                            placeholder="Biology, IMAT, mock tests…"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                        />
                        {words.length > 0 && products && (
                            found.length > 0 ? (
                                <ul>
                                    {found.map((p) => (
                                        <li key={p.id}>
                                            <Link to={`/${slugOf(p)}`}>
                                                <span style={{ width: 38, flex: 'none' }}><Cover product={p} sizes="38px" alt="" /></span>
                                                {p.title.trim()}
                                                <b className="s-n">{formatPrice(p.price)}</b>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="s-m" style={{ marginTop: 14 }}>
                                    Nothing with that name. <Link className="s-ln" to="/products">See all books and tests</Link>
                                </p>
                            )
                        )}
                    </form>
                </div>
            )}

            {menu && createPortal(
                <div className="s s-menu" role="dialog" aria-modal="true" aria-label="Menu">
                    <div className="top">
                        <img src="/logo.webp" alt="ItaloStudy" />
                        <button type="button" style={{ padding: 10 }} onClick={() => setMenu(false)}>Close</button>
                    </div>
                    <nav>
                        {TESTS.map(([label, to]) => (
                            <Link key={to} to={to} onClick={() => setMenu(false)}>{label}</Link>
                        ))}
                        {user ? <Link to="/orders">My books</Link> : <button type="button" onClick={login}>Log in</button>}
                    </nav>
                    <nav className="less" style={{ marginTop: 22 }}>
                        <Link to="/products">All books and tests</Link>
                        <Link to="/wishlist">Saved for later</Link>
                        <a href="/guide">Exam guides</a>
                        <Link to="/blog">Blog</Link>
                        <a href={appLink(user, session)} target="_blank" rel="noopener noreferrer">Practice app</a>
                        <a href="https://italostudy.com/resources" target="_blank" rel="noopener noreferrer">Free PDFs</a>
                    </nav>
                </div>,
                document.body
            )}

            <CartOverlay isOpen={cartOpen} onClose={() => setCartOpen(false)} />
        </header>
    );
}
