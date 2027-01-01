import { Routes, Route, useLocation } from "react-router-dom";
import LaunchAnnouncementBar from "./components/store/LaunchAnnouncementBar";
import { Toaster } from "sonner";
import { Analytics } from "@vercel/analytics/react";
import Store from "./pages/Store";
import AllProducts from "./pages/AllProducts";
import MyOrders from "./pages/MyOrders";
import ProductDetail from "./pages/ProductDetail";
import Auth from "./pages/Auth";
import PaymentCallback from "./pages/PaymentCallback";
import ResetPassword from "./pages/ResetPassword";
import Wishlist from "./pages/Wishlist";
import Checkout from "./pages/Checkout";
import StoreBlog from "./pages/StoreBlog";
import StoreBlogPost from "./pages/StoreBlogPost";
import GuidePage from "./pages/GuidePage";

import { useState, useEffect } from "react";
import { supabase } from "./integrations/supabase/client";

function MaintenanceScreen() {
  return (
    <div className="s">
      <main className="s-w s-empty">
        <img src="/logo.webp" alt="ItaloStudy" style={{ height: 32, marginBottom: 40 }} />
        <h1>The store is closed for a short while</h1>
        <p className="s-m">We’re updating the books. Your orders are safe. If you need something now, write to <a className="s-ln" href="mailto:info@italostudy.com">info@italostudy.com</a>.</p>
      </main>
    </div>
  );
}

function App() {
  const location = useLocation();
  const [isMaintenance, setIsMaintenance] = useState<boolean>(false);
  const hideLaunchBar = ['/auth', '/store/auth', '/payment/callback', '/store/payment/callback', '/reset-password', '/store/reset-password'].includes(location.pathname);

  useEffect(() => {
    async function checkMaintenance() {
      try {
        const { data } = await supabase
          .from('system_settings')
          .select('value')
          .eq('key', 'store_config')
          .maybeSingle();
        
        const config = data?.value as any;
        if (config?.maintenance_mode) {
          setIsMaintenance(true);
        } else {
          setIsMaintenance(false);
        }
      } catch (e) {
        setIsMaintenance(false);
      }
    }
    checkMaintenance();
  }, []);

  if (isMaintenance) {
    return <MaintenanceScreen />;
  }

  return (
    <>
      {!hideLaunchBar && <LaunchAnnouncementBar />}
      <Routes>
        <Route path="/" element={<Store />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/payment/callback" element={<PaymentCallback />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/products" element={<AllProducts />} />
        <Route path="/wishlist" element={<Wishlist />} />
        <Route path="/orders" element={<MyOrders />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/blog" element={<StoreBlog />} />
        <Route path="/blog/:slug" element={<StoreBlogPost />} />
        <Route path="/guide" element={<GuidePage />} />
        <Route path="/guide/:slug" element={<GuidePage />} />
        <Route path="/:slug" element={<ProductDetail />} />
        
        {/* Support legacy /store prefix if needed, or redirect */}
        <Route path="/store" element={<Store />} />
        <Route path="/store/auth" element={<Auth />} />
        <Route path="/store/payment/callback" element={<PaymentCallback />} />
        <Route path="/store/reset-password" element={<ResetPassword />} />
        <Route path="/store/products" element={<AllProducts />} />
        <Route path="/store/wishlist" element={<Wishlist />} />
        <Route path="/store/orders" element={<MyOrders />} />
        <Route path="/store/checkout" element={<Checkout />} />
        <Route path="/store/blog" element={<StoreBlog />} />
        <Route path="/store/blog/:slug" element={<StoreBlogPost />} />
        <Route path="/store/:slug" element={<ProductDetail />} />
      </Routes>
      <Toaster position="top-center" richColors />
      <Analytics />
    </>
  );
}

export default App;
