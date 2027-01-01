import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./lib/auth.tsx";
import { CurrencyProvider } from "./hooks/useCurrencyContext";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import "./index.css";
import "./styles/store.css";

const rootEl = document.getElementById("root")!;
const isGuidePage = /^\/guide(\/|$)/.test(window.location.pathname);

// createRoot clears the server HTML, so keep the guide body for GuidePage to render.
const ssrGuide = isGuidePage ? rootEl.querySelector('#ssr-store-content.gx') : null;
if (ssrGuide) {
    window.__SSR_GUIDE__ = {
        path: window.location.pathname.replace(/\/+$/, ''),
        html: ssrGuide.outerHTML,
    };
}

const app = (
    <BrowserRouter>
        <HelmetProvider>
            <AuthProvider>
                <CurrencyProvider>
                    <App />
                </CurrencyProvider>
            </AuthProvider>
        </HelmetProvider>
    </BrowserRouter>
);

// The server HTML is a plain summary for crawlers, not this app's markup, so it is
// replaced rather than hydrated: hydration can never match and only logs errors.
createRoot(rootEl).render(app);
