import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import StoreHeader from "@/components/store/StoreHeader";
import StoreFooter from "@/components/store/StoreFooter";
import { useAuth } from "@/lib/auth";

declare global {
  interface Window {
    __SSR_GUIDE_HTML__?: string;
  }
}

function getCart() {
  try {
    return JSON.parse(localStorage.getItem("italostudy_cart") || "[]");
  } catch { return []; }
}

export default function GuidePage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, session } = useAuth() as any;
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  const refreshCartCount = useCallback(() => {
    setCartCount(getCart().reduce((s: number, i: any) => s + i.quantity, 0));
  }, []);

  useEffect(() => {
    refreshCartCount();
  }, [refreshCartCount]);

  const ssrHtml = window.__SSR_GUIDE_HTML__;

  if (!ssrHtml) {
    window.location.href = `/guide/${slug || ""}`;
    return null;
  }

  return (
    <div className="min-h-screen bg-slate-950">
      <StoreHeader
        user={user}
        session={session}
        cartCount={cartCount}
        isCartOpen={isCartOpen}
        setIsCartOpen={setIsCartOpen}
        navigate={navigate}
      />
      <div dangerouslySetInnerHTML={{ __html: ssrHtml }} />
      <StoreFooter />
    </div>
  );
}
