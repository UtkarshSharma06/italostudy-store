import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';

export default function StoreFooter() {
    const { user } = useAuth();
    const navigate = useNavigate();

    return (
        <footer className="bg-white border-t border-slate-200/80 py-10 shrink-0">
            <div className="max-w-[92rem] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 flex flex-col items-center gap-6">
                {/* Logo & Store Label */}
                <div className="flex items-center gap-2.5">
                    <img src="/logo.webp" alt="italostudy" className="h-7 w-auto object-contain" />
                    <span className="h-4 w-px bg-slate-200" />
                    <span className="text-xs font-bold uppercase tracking-widest text-[#6D28D9]">Book Store</span>
                </div>

                {/* Nav Links */}
                <div className="flex flex-wrap items-center justify-center gap-6 text-xs font-semibold text-slate-600">
                    <Link to="/" className="hover:text-[#6D28D9] transition-colors">
                        Book Store
                    </Link>
                    <Link to="/products" className="hover:text-[#6D28D9] transition-colors">
                        All Products
                    </Link>
                    <Link to="/blog" className="hover:text-[#6D28D9] transition-colors">
                        Blog &amp; Guides
                    </Link>
                    <Link to="/wishlist" className="hover:text-[#6D28D9] transition-colors">
                        Wishlist
                    </Link>
                    {user && (
                        <button
                            type="button"
                            onClick={() => navigate('/orders')}
                            className="hover:text-[#6D28D9] transition-colors"
                        >
                            My Orders
                        </button>
                    )}
                    <a
                        href="https://italostudy.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#6D28D9] transition-colors"
                    >
                        italostudy.com
                    </a>
                </div>

                <p className="text-xs text-slate-400">
                    © {new Date().getFullYear()} ItaloStudy. All rights reserved.
                </p>

                {/* Payment Icons Row */}
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                    {['visa', 'mastercard', 'amex', 'paypal', 'applepay', 'googlepay', 'ideal', 'pix', 'upi', 'cashapp'].map(
                        (pm) => (
                            <img
                                key={pm}
                                src={`/payments/${pm}.webp`}
                                alt={pm}
                                className="h-7 w-auto object-contain opacity-90 hover:opacity-100 transition-opacity"
                            />
                        )
                    )}
                </div>
            </div>
        </footer>
    );
}
