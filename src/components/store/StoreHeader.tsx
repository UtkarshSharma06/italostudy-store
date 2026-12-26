import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import {
    ShoppingCart,
    Search,
    X,
    User as UserIcon,
    Menu,
    BookOpen,
    ClipboardList,
    Heart,
    ExternalLink,
    Package,
    Zap,
    LogIn,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { optimizeStoreImage } from '@/lib/imageOptimizer';

interface StoreHeaderProps {
    user: any;
    session: any;
    cartCount: number;
    isCartOpen: boolean;
    setIsCartOpen: (open: boolean) => void;
    navigate: (path: string) => void;
    searchQuery?: string;
    setSearchQuery?: (query: string) => void;
    setIsMobileMenuOpen?: (open: boolean) => void;
    variant?: 'default' | 'guides';
}

export default function StoreHeader({
    user,
    session,
    cartCount,
    setIsCartOpen,
    navigate,
    searchQuery: externalSearchQuery,
    setSearchQuery: externalSetSearchQuery,
    setIsMobileMenuOpen,
    variant = 'default',
}: StoreHeaderProps) {
    const location = useLocation();
    const { formatPrice } = useCurrency();
    const [localSearchQuery, setLocalSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [internalMobileMenuOpen, setInternalMobileMenuOpen] = useState(false);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const searchContainerRef = useRef<HTMLDivElement>(null);

    const openMobileNav = () => {
        if (setIsMobileMenuOpen) setIsMobileMenuOpen(true);
        else setInternalMobileMenuOpen(true);
    };

    useEffect(() => {
        if (!isSearchOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsSearchOpen(false);
            }
        };
        const onClickOutside = (e: MouseEvent) => {
            if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
                setIsSearchOpen(false);
            }
        };
        window.addEventListener('keydown', onKey);
        document.addEventListener('mousedown', onClickOutside);
        return () => {
            window.removeEventListener('keydown', onKey);
            document.removeEventListener('mousedown', onClickOutside);
        };
    }, [isSearchOpen]);

    const query = externalSearchQuery !== undefined ? externalSearchQuery : localSearchQuery;
    const setQuery = externalSetSearchQuery || setLocalSearchQuery;

    useEffect(() => {
        if (isSearchOpen) {
            searchInputRef.current?.focus();
        }
    }, [isSearchOpen]);

    useEffect(() => {
        if (!query.trim()) {
            setSearchResults([]);
            return;
        }

        const fetchResults = async () => {
            setIsSearching(true);
            const { data } = await (supabase.from('store_products' as any) as any)
                .select('id, title, slug, price, images, type')
                .eq('is_active', true)
                .ilike('title', `%${query}%`)
                .limit(5);

            if (data) setSearchResults(data);
            setIsSearching(false);
        };

        const timeoutId = setTimeout(fetchResults, 300);
        return () => clearTimeout(timeoutId);
    }, [query]);

    const handleAccountClick = () => {
        if (user) {
            navigate('/orders');
        } else {
            sessionStorage.setItem('post_login_redirect', window.location.pathname);
            navigate('/auth');
        }
    };

    const isGuides = variant === 'guides';

    return (
        <header className={isGuides ? 'gx-head' : "bg-white/95 backdrop-blur-md border-b border-slate-100 sticky top-0 z-40 shrink-0"}>
            <div className={isGuides ? 'gx-head__in' : "max-w-[92rem] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 h-16 flex items-center justify-between gap-4"}>
                {/* Brand Logo */}
                {isGuides ? (
                    <Link to="/" className="gx-logo">
                        <BookOpen size={40} />
                        <span>ItaloStudy<em>Store</em></span>
                    </Link>
                ) : (
                <Link to="/" className="flex items-center shrink-0">
                    <img
                        src="/logo.webp"
                        alt="italostudy"
                        className="h-7 sm:h-8 w-auto object-contain"
                        width={140}
                        height={40}
                        loading="eager"
                    />
                </Link>
                )}

                {/* Center Navigation Links: Book Store pages + ItaloStudy Prep + Free Resources */}
                {isGuides ? (
                    <nav className="gx-nav" aria-label="Store">
                        <Link to="/products">Books</Link>
                        <Link to="/products?q=mock">Mock Tests</Link>
                        <a href="https://italostudy.com/courses">Video Courses</a>
                        <a href="/guide" className="is-active">Guides</a>
                        <Link to="/products?q=bundle">Bundles</Link>
                        <a href="https://italostudy.com/about">About</a>
                    </nav>
                ) : (
                <nav className="hidden lg:flex items-center gap-3 xl:gap-5 text-[13px] xl:text-[13.5px] font-medium text-slate-700 whitespace-nowrap">
                    <Link
                        to="/"
                        className={cn(
                            'px-3.5 py-1.5 rounded-full transition-colors',
                            location.pathname === '/'
                                ? 'bg-[#F3EEFF] text-[#6D28D9] font-semibold'
                                : 'hover:text-[#6D28D9]'
                        )}
                    >
                        Book Store
                    </Link>
                    <Link
                        to="/products"
                        className={cn(
                            'px-3.5 py-1.5 rounded-full transition-colors',
                            location.pathname === '/products'
                                ? 'bg-[#F3EEFF] text-[#6D28D9] font-semibold'
                                : 'hover:text-[#6D28D9]'
                        )}
                    >
                        All Products
                    </Link>
                    <Link
                        to="/blog"
                        className={cn(
                            'px-3.5 py-1.5 rounded-full transition-colors',
                            location.pathname.startsWith('/blog') || location.pathname.startsWith('/store/blog')
                                ? 'bg-[#F3EEFF] text-[#6D28D9] font-semibold'
                                : 'hover:text-[#6D28D9]'
                        )}
                    >
                        Blog
                    </Link>
                    <a
                        href="/guide"
                        className={cn(
                            'px-3.5 py-1.5 rounded-full transition-colors',
                            location.pathname.startsWith('/guide')
                                ? 'bg-[#F3EEFF] text-[#6D28D9] font-semibold'
                                : 'hover:text-[#6D28D9]'
                        )}
                    >
                        Guides
                    </a>
                    <Link
                        to="/orders"
                        className={cn(
                            'px-3.5 py-1.5 rounded-full transition-colors',
                            location.pathname === '/orders'
                                ? 'bg-[#F3EEFF] text-[#6D28D9] font-semibold'
                                : 'hover:text-[#6D28D9]'
                        )}
                    >
                        My Orders
                    </Link>
                    <a
                        href={
                            user && session
                                ? `https://app.italostudy.com/#access_token=${session.access_token}&refresh_token=${session.refresh_token}&type=signup`
                                : 'https://app.italostudy.com'
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:text-[#6D28D9] transition-colors"
                    >
                        ItaloStudy Prep <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                    </a>
                    <a
                        href="https://italostudy.com/resources"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:text-[#6D28D9] transition-colors"
                    >
                        Free Resources <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                    </a>
                </nav>
                )}

                {/* Right Utility Icons: Search, Wishlist, Cart, Account */}
                <div className={isGuides ? 'gx-head__tools' : "flex items-center gap-1.5 sm:gap-3 shrink-0"}>
                    {/* Search toggle / bar */}
                    <div ref={searchContainerRef} className="relative">
                        {isSearchOpen || query ? (
                            <div className="fixed sm:static inset-x-0 top-0 h-16 sm:h-9 px-4 sm:px-0 bg-white sm:bg-transparent z-50 sm:z-auto flex items-center gap-2 border-b sm:border-b-0 border-slate-100">
                                <div className="flex items-center bg-slate-50 border border-purple-200 rounded-full pl-3.5 pr-2 h-10 sm:h-9 w-full sm:w-64 transition-all">
                                    <Search className="w-4 h-4 text-[#6D28D9] shrink-0 mr-2" />
                                    <input
                                        ref={searchInputRef}
                                        type="text"
                                        placeholder="Search books & mock tests..."
                                        value={query}
                                        onFocus={() => setIsSearchOpen(true)}
                                        onChange={(e) => { setQuery(e.target.value); setIsSearchOpen(true); }}
                                        className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
                                    />
                                    <button
                                        type="button"
                                        aria-label="Close search"
                                        onClick={() => {
                                            setQuery('');
                                            setIsSearchOpen(false);
                                        }}
                                        className="p-1 rounded-full hover:bg-slate-200 text-slate-500"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <button
                                type="button"
                                aria-label="Search store"
                                onClick={() => setIsSearchOpen(true)}
                                className={isGuides ? 'gx-round' : "w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-700 transition-colors"}
                            >
                                <Search className={isGuides ? 'w-[21px] h-[21px]' : "w-[18px] h-[18px]"} />
                            </button>
                        )}

                        {/* Search Results Popover */}
                        {isSearchOpen && query && (
                            <div className="fixed sm:absolute top-16 sm:top-full inset-x-3 sm:inset-x-auto sm:right-0 sm:mt-2 sm:w-80 bg-white rounded-2xl shadow-2xl border border-purple-100 overflow-hidden z-50 max-h-[70vh] overflow-y-auto">
                                {isSearching ? (
                                    <div className="p-4 text-center text-xs text-slate-400 font-semibold animate-pulse">
                                        Searching books...
                                    </div>
                                ) : searchResults.length > 0 ? (
                                    <div className="p-1.5 space-y-1">
                                        {searchResults.map((p) => (
                                            <Link
                                                key={p.id}
                                                to={`/${p.slug}`}
                                                onClick={() => {
                                                    setQuery('');
                                                    setIsSearchOpen(false);
                                                }}
                                                className="flex items-center gap-3 p-2 rounded-xl hover:bg-purple-50/70 transition-colors group"
                                            >
                                                <div className="w-10 h-10 rounded-lg bg-slate-50 border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center p-1">
                                                    {p.images?.[0] ? (
                                                        <img
                                                            src={optimizeStoreImage(p.images[0], 160)}
                                                            alt=""
                                                            loading="lazy"
                                                            decoding="async"
                                                            className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                                                        />
                                                    ) : (
                                                        <BookOpen className="w-4 h-4 text-purple-400" />
                                                    )}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <h4 className="text-xs font-bold text-slate-900 truncate">
                                                        {p.title}
                                                    </h4>
                                                    <p className="text-[11px] font-semibold text-[#6D28D9]">
                                                        {formatPrice(p.price)}
                                                    </p>
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="p-4 text-center text-xs text-slate-400">
                                        No matching items for &ldquo;{query}&rdquo;
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Wishlist */}
                    {!isGuides && <Link
                        to="/wishlist"
                        aria-label="Wishlist"
                        className="hidden sm:flex w-9 h-9 rounded-full hover:bg-slate-100 items-center justify-center text-slate-700 hover:text-rose-500 transition-colors"
                    >
                        <Heart className="w-[18px] h-[18px]" />
                    </Link>}

                    {/* Orders shortcut on tablet/mobile when signed in */}
                    {user && !isGuides && (
                        <Link
                            to="/orders"
                            aria-label="My Orders"
                            className="lg:hidden w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-700"
                        >
                            <ClipboardList className="w-[18px] h-[18px]" />
                        </Link>
                    )}

                    {/* Cart Button matching mockup */}
                    <button
                        type="button"
                        aria-label="Open cart"
                        onClick={() => setIsCartOpen(true)}
                        className={isGuides ? 'gx-round' : "w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-700 transition-colors relative"}
                    >
                        <ShoppingCart className={isGuides ? 'w-[21px] h-[21px]' : "w-[18px] h-[18px]"} />
                        {isGuides ? (
                            <b>{cartCount > 9 ? '9+' : cartCount}</b>
                        ) : (
                            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#4C1D95] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm">
                                {cartCount > 9 ? '9+' : cartCount}
                            </span>
                        )}
                    </button>

                    {/* Profile Avatar Circle matching mockup */}
                    <button
                        type="button"
                        aria-label={user ? 'My Orders & Library' : 'Sign in'}
                        title={user ? 'My Orders & Library' : 'Sign in'}
                        onClick={handleAccountClick}
                        className={isGuides ? 'gx-signin' : "w-9 h-9 rounded-full bg-[#2E294E] hover:bg-[#4C1D95] text-white flex items-center justify-center transition-colors shadow-sm"}
                    >
                        <UserIcon className={isGuides ? 'w-[18px] h-[18px]' : "w-4 h-4"} />
                        {isGuides && <span>{user ? 'My Orders' : 'Sign In'}</span>}
                    </button>

                    {/* Mobile Menu Toggle */}
                    <button
                        type="button"
                        aria-label="Open menu"
                        onClick={openMobileNav}
                        className={isGuides ? 'gx-round gx-menu' : "lg:hidden p-2 rounded-xl hover:bg-slate-100 text-slate-700"}
                    >
                        <Menu className="w-5 h-5" />
                    </button>
                </div>
            </div>

            {/* Built-in Mobile Navigation Drawer rendered via portal to escape header backdrop-blur stacking context */}
            {typeof document !== 'undefined' && createPortal(
                <AnimatePresence>
                    {!setIsMobileMenuOpen && internalMobileMenuOpen && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 z-[10000] bg-slate-900/50 backdrop-blur-sm lg:hidden"
                            onClick={() => setInternalMobileMenuOpen(false)}
                        >
                        <motion.div
                            initial={{ x: '100%' }}
                            animate={{ x: 0 }}
                            exit={{ x: '100%' }}
                            transition={{ type: 'spring', damping: 28, stiffness: 260 }}
                            className="absolute right-0 top-0 bottom-0 w-72 max-w-[85vw] bg-white shadow-2xl p-6 space-y-5 overflow-y-auto"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                                <span className="font-bold text-base text-[#0F172A]">Book Store</span>
                                <button
                                    type="button"
                                    aria-label="Close menu"
                                    onClick={() => setInternalMobileMenuOpen(false)}
                                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="space-y-1">
                                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 px-2 mb-2">
                                    Book Store
                                </p>
                                <button
                                    type="button"
                                    onClick={() => { navigate('/'); setInternalMobileMenuOpen(false); }}
                                    className="w-full text-left px-3 py-2.5 rounded-xl font-semibold text-sm text-slate-700 hover:bg-purple-50 hover:text-[#6D28D9] transition-colors flex items-center gap-3"
                                >
                                    <BookOpen className="w-4 h-4 text-[#6D28D9]" /> Book Store
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { navigate('/products'); setInternalMobileMenuOpen(false); }}
                                    className="w-full text-left px-3 py-2.5 rounded-xl font-semibold text-sm text-slate-700 hover:bg-purple-50 hover:text-[#6D28D9] transition-colors flex items-center gap-3"
                                >
                                    <Package className="w-4 h-4 text-[#6D28D9]" /> All Products
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { navigate('/wishlist'); setInternalMobileMenuOpen(false); }}
                                    className="w-full text-left px-3 py-2.5 rounded-xl font-semibold text-sm text-slate-700 hover:bg-purple-50 hover:text-rose-600 transition-colors flex items-center gap-3"
                                >
                                    <Heart className="w-4 h-4 text-rose-500" /> Wishlist
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { navigate('/blog'); setInternalMobileMenuOpen(false); }}
                                    className="w-full text-left px-3 py-2.5 rounded-xl font-semibold text-sm text-slate-700 hover:bg-purple-50 hover:text-[#6D28D9] transition-colors flex items-center gap-3"
                                >
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 text-[#6D28D9]" aria-hidden="true">
                                        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                                        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                                    </svg>
                                    Blog
                                </button>
                                <a
                                    href="/guide"
                                    onClick={() => { setInternalMobileMenuOpen(false); }}
                                    className="w-full text-left px-3 py-2.5 rounded-xl font-semibold text-sm text-slate-700 hover:bg-purple-50 hover:text-[#6D28D9] transition-colors flex items-center gap-3"
                                >
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 text-[#6D28D9]" aria-hidden="true">
                                        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                                    </svg>
                                    Study Guides
                                </a>
                                <button
                                    type="button"
                                    onClick={() => { navigate('/orders'); setInternalMobileMenuOpen(false); }}
                                    className="w-full text-left px-3 py-2.5 rounded-xl font-semibold text-sm text-slate-700 hover:bg-purple-50 hover:text-[#6D28D9] transition-colors flex items-center gap-3"
                                >
                                    <ClipboardList className="w-4 h-4 text-[#6D28D9]" /> My Orders
                                </button>
                            </div>

                            <div className="space-y-1 pt-3 border-t border-slate-100">
                                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 px-2 mb-2">
                                    Study Portal
                                </p>
                                <a
                                    href={
                                        user && session
                                            ? `https://app.italostudy.com/#access_token=${session.access_token}&refresh_token=${session.refresh_token}&type=signup`
                                            : 'https://app.italostudy.com'
                                    }
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-full px-3 py-2.5 rounded-xl font-semibold text-sm text-slate-700 hover:bg-purple-50 hover:text-[#6D28D9] transition-colors flex items-center gap-3"
                                >
                                    <Zap className="w-4 h-4 text-[#6D28D9]" /> ItaloStudy Prep
                                </a>
                                <a
                                    href="https://italostudy.com/resources"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-full px-3 py-2.5 rounded-xl font-semibold text-sm text-slate-700 hover:bg-purple-50 hover:text-[#6D28D9] transition-colors flex items-center gap-3"
                                >
                                    <BookOpen className="w-4 h-4 text-[#6D28D9]" /> Free Resources
                                </a>
                            </div>

                            <div className="border-t border-slate-100 pt-4">
                                {user ? (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const url = session
                                                ? `https://app.italostudy.com/#access_token=${session.access_token}&refresh_token=${session.refresh_token}&type=signup`
                                                : 'https://app.italostudy.com';
                                            window.open(url, '_blank', 'noopener,noreferrer');
                                        }}
                                        className="w-full h-11 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white font-semibold text-xs uppercase tracking-wider"
                                    >
                                        Open Study Portal
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setInternalMobileMenuOpen(false);
                                            sessionStorage.setItem('post_login_redirect', location.pathname);
                                            navigate('/auth');
                                        }}
                                        className="w-full h-11 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                                    >
                                        <LogIn className="w-4 h-4" /> Sign In
                                    </button>
                                )}
                            </div>
                        </motion.div>
                    </motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}
        </header>
    );
}
