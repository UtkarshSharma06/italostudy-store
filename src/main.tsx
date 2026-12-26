import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./lib/auth.tsx";
import { CurrencyProvider } from "./hooks/useCurrencyContext";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import "./index.css";

const rootEl = document.getElementById("root")!;
const isGuidePage = window.location.pathname.startsWith('/guide');

if (isGuidePage && rootEl.querySelector('#ssr-store-content')) {
    // Guide pages are fully server-rendered static content — no React needed
} else {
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

    if (rootEl.hasChildNodes() && rootEl.querySelector('#ssr-store-content')) {
        hydrateRoot(rootEl, app);
    } else {
        createRoot(rootEl).render(app);
    }
}
