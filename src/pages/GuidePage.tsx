import { useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";

export default function GuidePage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  useEffect(() => {
    const ssrContent = document.getElementById("ssr-store-content");
    if (ssrContent) return;
    window.location.href = `/guide/${slug || ""}`;
  }, [slug, navigate]);

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center">
      <div className="text-white/60 text-sm">Loading guide...</div>
    </div>
  );
}
