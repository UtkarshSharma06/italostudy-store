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
                    <img src="/logo.webp" alt="ItaloStudy" className="h-7 w-auto object-contain" />
                    <span className="h-4 w-px bg-slate-200" />
                    <span className="text-xs font-bold uppercase tracking-widest text-[#6D28D9]">ItaloStudy Store</span>
                </div>

                {/* Store Navigation Links */}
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

                {/* Legal, Policy & Support Links (Merchant Center Compliance) */}
                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
                    <a
                        href="https://italostudy.com/refund"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#6D28D9] transition-colors"
                    >
                        Refund &amp; Return Policy
                    </a>
                    <a
                        href="https://italostudy.com/privacy"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#6D28D9] transition-colors"
                    >
                        Privacy Policy
                    </a>
                    <a
                        href="https://italostudy.com/terms"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#6D28D9] transition-colors"
                    >
                        Terms of Service
                    </a>
                    <a
                        href="https://italostudy.com/contact"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#6D28D9] transition-colors"
                    >
                        Contact Support
                    </a>
                    <a
                        href="mailto:info@italostudy.com"
                        className="hover:text-[#6D28D9] transition-colors"
                    >
                        info@italostudy.com
                    </a>
                </div>

                <div className="text-center space-y-1">
                    <p className="text-xs text-slate-500 font-medium">
                        © {new Date().getFullYear()} ITALOSTUDY PRIVATE LIMITED. All rights reserved.
                    </p>
                    <p className="text-[11px] text-slate-400">
                        ItaloStudy Store is owned and operated by ITALOSTUDY PRIVATE LIMITED · Support: info@italostudy.com
                    </p>
                </div>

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
