import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./lib/auth.tsx";
import { CurrencyProvider } from "./hooks/useCurrencyContext";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import "./index.css";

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

if (!isGuidePage && rootEl.hasChildNodes() && rootEl.querySelector('#ssr-store-content')) {
    hydrateRoot(rootEl, app);
} else {
    createRoot(rootEl).render(app);
}
