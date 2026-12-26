import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./lib/auth.tsx";
import { CurrencyProvider } from "./hooks/useCurrencyContext";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import "./index.css";

const rootEl = document.getElementById("root")!;
const isGuidePage = window.location.pathname.startsWith('/guide');

// For guide pages: capture SSR content before React clears it
if (isGuidePage) {
    const ssrEl = rootEl.querySelector('#ssr-store-content');
    if (ssrEl) {
        window.__SSR_GUIDE_HTML__ = ssrEl.parentElement === rootEl
            ? rootEl.innerHTML
            : ssrEl.outerHTML;
    }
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
