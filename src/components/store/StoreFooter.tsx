import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { appLink } from './StoreHeader';

export default function StoreFooter() {
    const { user, session } = useAuth() as any;
    return (
        <footer className="s-ft">
            <div className="s-w">
                <div className="cols">
                    <div>
                        <img src="/logo.webp" alt="ItaloStudy" />
                        <p style={{ maxWidth: 320 }}>
                            Books and mock tests in English for the CEnT-S, the IMAT and the Bocconi test. We are an independent
                            publisher, not CISIA, MUR or Bocconi.
                        </p>
                    </div>
                    <div>
                        <h3>Store</h3>
                        <ul>
                            <li><Link to="/products">All books and tests</Link></li>
                            <li><Link to="/orders">My books</Link></li>
                            <li><Link to="/wishlist">Saved for later</Link></li>
                            <li><Link to="/blog">Blog</Link></li>
                            <li><a href="/guide">Exam guides</a></li>
                        </ul>
                    </div>
                    <div>
                        <h3>ItaloStudy</h3>
                        <ul>
                            <li><a href="https://italostudy.com">italostudy.com</a></li>
                            <li><a href={appLink(user, session)} target="_blank" rel="noopener noreferrer">Practice app</a></li>
                            <li><a href="https://italostudy.com/resources">Free PDFs</a></li>
                        </ul>
                    </div>
                    <div>
                        <h3>Help</h3>
                        <ul>
                            <li><a href="https://italostudy.com/contact">Contact</a></li>
                            <li><a href="https://italostudy.com/refund">Refund policy</a></li>
                            <li><a href="https://italostudy.com/privacy">Privacy</a></li>
                            <li><a href="https://italostudy.com/terms">Terms</a></li>
                            <li><a href="mailto:info@italostudy.com">info@italostudy.com</a></li>
                        </ul>
                    </div>
                </div>
                <p className="end">© {new Date().getFullYear()} ITALOSTUDY PRIVATE LIMITED, owner of the ItaloStudy Store</p>
            </div>
        </footer>
    );
}
