import { useState, useEffect, type MouseEvent } from "react";
import { useLocation } from "react-router-dom";
import StoreHeader from "@/components/store/StoreHeader";
import StoreFooter from "@/components/store/StoreFooter";

declare global {
  interface Window {
    __SSR_GUIDE__?: { path: string; html: string };
  }
}

const normalise = (path: string) => path.replace(/\/+$/, "");

export default function GuidePage() {
  const { pathname } = useLocation();
  const path = normalise(pathname);
  const [guide, setGuide] = useState(() => (window.__SSR_GUIDE__?.path === path ? window.__SSR_GUIDE__ : null));
  const [failed, setFailed] = useState(false);

  // Client-side navigation has no server HTML in the page, so fetch it instead of reloading.
  useEffect(() => {
    if (guide?.path === path) return;
    let cancelled = false;
    setFailed(false);
    fetch(path)
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error(String(res.status)))))
      .then((text) => {
        const doc = new DOMParser().parseFromString(text, "text/html");
        const content = doc.querySelector("#ssr-store-content.gx");
        if (!content) throw new Error("Guide content missing");
        if (cancelled) return;
        document.title = doc.title;
        setGuide({ path, html: content.outerHTML });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => { cancelled = true; };
  }, [path, guide]);

  useEffect(() => {
    if (!document.querySelector('link[href="/guides/guide.css"]')) {
      for (const href of [
        "/guides/guide.css",
        "https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800;900&display=swap",
      ]) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = href;
        document.head.appendChild(link);
      }
    }
  }, []);

  const ready = guide?.path === path;

  useEffect(() => {
    if (ready && window.location.hash) {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    }
  }, [ready]);

  const handleClick = (e: MouseEvent<HTMLDivElement>) => {
    const button = (e.target as HTMLElement).closest("[data-guide-expand]");
    if (!button) return;
    const rows = Array.from(button.closest("[data-guide-toc]")!.querySelectorAll("details"));
    const open = rows.some((row) => !row.open);
    rows.forEach((row) => { row.open = open; });
    button.querySelector("span")!.textContent = open ? "Collapse All" : "Expand All";
  };

  return (
    <div className="gx-page min-h-screen">
      <div className="s" style={{ display: "contents" }}><StoreHeader /></div>
      {ready ? (
        <div onClick={handleClick} dangerouslySetInnerHTML={{ __html: guide!.html }} />
      ) : (
        <div className="min-h-[60vh] flex items-center justify-center p-8 text-center text-slate-600">
          {failed ? (
            <p>
              This guide could not be loaded. <a href="/guide" className="text-[#4a22c4] font-semibold underline">See all guides</a>
            </p>
          ) : (
            <p>Loading guide…</p>
          )}
        </div>
      )}
      <div className="s" style={{ display: "contents" }}><StoreFooter /></div>
    </div>
  );
}
