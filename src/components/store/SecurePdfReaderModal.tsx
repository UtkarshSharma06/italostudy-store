import { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Maximize2,
  ShieldAlert,
  ShieldCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface SecurePdfReaderModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  pdfBytes: Uint8Array | null;
  watermarkLabel: string;
  pdfAlreadyWatermarked?: boolean;
  isFetching?: boolean;
}

export default function SecurePdfReaderModal({
  isOpen,
  onClose,
  title,
  pdfBytes,
  watermarkLabel,
  pdfAlreadyWatermarked = false,
  isFetching = false,
}: SecurePdfReaderModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [scale, setScale] = useState(1.1);
  const [basePageWidth, setBasePageWidth] = useState(595);
  const [isLoadingDoc, setIsLoadingDoc] = useState(false);
  const [isRenderingPage, setIsRenderingPage] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  // Sync page input field when pageNumber changes
  useEffect(() => {
    setPageInput(String(pageNumber));
  }, [pageNumber]);

  const computeFitScale = useCallback((pageWidthPt: number) => {
    const viewportW = scrollAreaRef.current?.clientWidth || window.innerWidth;
    const horizontalPadding = window.innerWidth < 640 ? 24 : 80;
    const targetMaxWidth = Math.min(820, Math.max(280, viewportW - horizontalPadding));
    const fit = targetMaxWidth / Math.max(1, pageWidthPt);
    return Math.max(0.65, Math.min(1.6, Number(fit.toFixed(2))));
  }, []);

  // Load PDF bytes from memory (never via shareable URL)
  useEffect(() => {
    if (!isOpen || !pdfBytes || pdfBytes.byteLength === 0) return;

    let cancelled = false;
    setIsLoadingDoc(true);
    setRenderError(null);
    setPageNumber(1);

    const dataCopy = new Uint8Array(pdfBytes);
    const loadingTask = pdfjsLib.getDocument({
      data: dataCopy,
      useSystemFonts: true,
      isEvalSupported: false,
    });

    loadingTask.promise
      .then(async (doc) => {
        if (cancelled) {
          doc.destroy().catch(() => {});
          return;
        }
        pdfDocRef.current = doc;
        setNumPages(doc.numPages);

        // Compute ideal initial fit-width scale from page 1 dimensions
        try {
          const firstPage = await doc.getPage(1);
          const vp1 = firstPage.getViewport({ scale: 1 });
          if (!cancelled) {
            setBasePageWidth(vp1.width);
            setScale(computeFitScale(vp1.width));
          }
        } catch {
          // keep default scale
        }

        if (!cancelled) {
          setIsLoadingDoc(false);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('PDF load error:', err);
        setRenderError('Unable to load this book. Please try again or contact support.');
        setIsLoadingDoc(false);
      });

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
      if (pdfDocRef.current) {
        pdfDocRef.current.destroy().catch(() => {});
        pdfDocRef.current = null;
      }
      setNumPages(0);
    };
  }, [isOpen, pdfBytes, computeFitScale]);

  // Render active page onto HiDPI canvas
  const renderPage = useCallback(async () => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas || pageNumber < 1 || pageNumber > doc.numPages) return;

    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {
        // ignore
      }
    }

    setIsRenderingPage(true);
    try {
      const page = await doc.getPage(pageNumber);
      const viewport = page.getViewport({ scale });
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const task = page.render({
        canvasContext: ctx,
        viewport,
      });
      renderTaskRef.current = task;
      await task.promise;
    } catch (err: any) {
      if (err?.name !== 'RenderingCancelledException') {
        console.error('Page render error:', err);
      }
    } finally {
      setIsRenderingPage(false);
    }
  }, [pageNumber, scale]);

  useEffect(() => {
    if (!isOpen || isLoadingDoc || numPages === 0) return;
    renderPage();
  }, [isOpen, isLoadingDoc, numPages, renderPage]);

  // Lock background scroll & keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === 'INPUT') {
        if (e.key === 'Escape') onClose();
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        setPageNumber((p) => Math.min(numPages || p, p + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setPageNumber((p) => Math.max(1, p - 1));
      } else if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, numPages, onClose]);

  useEffect(() => {
    scrollAreaRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pageNumber]);

  const handlePageJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(pageInput, 10);
    if (!isNaN(parsed) && numPages > 0) {
      setPageNumber(Math.max(1, Math.min(numPages, parsed)));
    } else {
      setPageInput(String(pageNumber));
    }
  };

  // Download the server-watermarked PDF bytes directly (never exposes Supabase Storage URL)
  const handleDownloadWatermarkedPdf = () => {
    if (!pdfBytes || pdfBytes.byteLength === 0 || isDownloading) return;
    setIsDownloading(true);
    try {
      const safeBytes = new Uint8Array(pdfBytes);
      const blob = new Blob([safeBytes], { type: 'application/pdf' });
      const objectUrl = URL.createObjectURL(blob);

      const cleanTitle = (title || 'ItaloStudy-Book')
        .replace(/\|.*$/, '')
        .trim()
        .replace(/[^a-zA-Z0-9._ -]+/g, '')
        .replace(/\s+/g, '-');

      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `${cleanTitle || 'ItaloStudy-Book'}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      window.setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
        setIsDownloading(false);
      }, 1500);
    } catch (err) {
      console.error('Watermarked PDF download failed:', err);
      setIsDownloading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[120] bg-[#EEF0F4] flex flex-col text-slate-900"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Clean Editorial Reader Toolbar */}
      <header className="shrink-0 h-14 px-3 sm:px-5 bg-white border-b border-slate-200/90 flex items-center justify-between gap-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        {/* Left: Back & Book Title */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-2.5 rounded-lg text-slate-600 hover:text-slate-950 hover:bg-slate-100 transition-colors inline-flex items-center gap-1.5 text-xs font-semibold shrink-0"
            title="Back to My Orders"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden md:inline">Orders</span>
          </button>

          <div className="h-4 w-px bg-slate-200 hidden sm:block shrink-0" />

          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 truncate leading-tight">
              {title}
            </h2>
            <p className="text-[11px] text-slate-500 truncate hidden sm:flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-600 shrink-0" />
              <span className="truncate">{watermarkLabel}</span>
            </p>
          </div>
        </div>

        {/* Center: Page Jumper + Zoom Controls */}
        {numPages > 0 && (
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="flex items-center bg-slate-100/90 border border-slate-200/80 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                disabled={pageNumber <= 1}
                className="w-7 h-7 rounded-md inline-flex items-center justify-center text-slate-700 hover:bg-white hover:shadow-xs disabled:opacity-35 disabled:pointer-events-none transition-all"
                title="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <form onSubmit={handlePageJumpSubmit} className="inline-flex items-center px-1.5 gap-1">
                <input
                  type="text"
                  inputMode="numeric"
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ''))}
                  onBlur={handlePageJumpSubmit}
                  aria-label="Current page"
                  className="w-9 h-6 text-center text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-indigo-500/30 tabular-nums"
                />
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  / {numPages}
                </span>
              </form>

              <button
                type="button"
                onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
                disabled={pageNumber >= numPages}
                className="w-7 h-7 rounded-md inline-flex items-center justify-center text-slate-700 hover:bg-white hover:shadow-xs disabled:opacity-35 disabled:pointer-events-none transition-all"
                title="Next page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="hidden lg:flex items-center bg-slate-100/90 border border-slate-200/80 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setScale((s) => Math.max(0.6, Number((s - 0.12).toFixed(2))))}
                className="w-7 h-7 rounded-md inline-flex items-center justify-center text-slate-700 hover:bg-white transition-all"
                title="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-semibold text-slate-700 w-11 text-center tabular-nums">
                {Math.round(scale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setScale((s) => Math.min(2.4, Number((s + 0.12).toFixed(2))))}
                className="w-7 h-7 rounded-md inline-flex items-center justify-center text-slate-700 hover:bg-white transition-all"
                title="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setScale(computeFitScale(basePageWidth))}
                className="px-2 h-7 rounded-md inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-white transition-all"
                title="Fit to screen"
              >
                <Maximize2 className="w-3 h-3" />
                Fit
              </button>
            </div>
          </div>
        )}

        {/* Right: Download Watermarked PDF + Close */}
        <div className="flex items-center gap-2 shrink-0 flex-1 justify-end">
          <button
            type="button"
            onClick={handleDownloadWatermarkedPdf}
            disabled={!pdfBytes || isLoadingDoc || isDownloading}
            className="h-9 px-3.5 rounded-lg bg-[#0f172a] hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-xs"
            title="Download your licensed watermarked PDF"
          >
            {isDownloading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">Download PDF</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center justify-center transition-colors"
            aria-label="Close reader"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Studio Paper Workspace */}
      <div
        ref={scrollAreaRef}
        className="flex-1 overflow-auto px-3 py-5 sm:px-8 sm:py-7 flex justify-center items-start"
      >
        {(isFetching || isLoadingDoc) ? (
          <div className="m-auto flex flex-col items-center gap-3 text-slate-600">
            <Loader2 className="w-7 h-7 animate-spin text-[#6D28D9]" />
            <p className="text-xs font-semibold tracking-wide text-slate-600">
              {isFetching ? 'Preparing your watermarked copy…' : 'Rendering pages…'}
            </p>
          </div>
        ) : renderError ? (
          <div className="m-auto max-w-md bg-white border border-slate-200 rounded-2xl p-6 text-center shadow-sm space-y-3">
            <ShieldAlert className="w-8 h-8 text-rose-500 mx-auto" />
            <p className="text-sm font-semibold text-slate-900">{renderError}</p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#0f172a] hover:bg-slate-800 text-white text-xs font-semibold"
            >
              Back to My Orders
            </button>
          </div>
        ) : (
          <div className="relative inline-block bg-white shadow-[0_8px_28px_rgba(15,23,42,0.10)] ring-1 ring-slate-200/90">
            <canvas
              ref={canvasRef}
              onContextMenu={(e) => e.preventDefault()}
              className="block max-w-full h-auto"
            />

            {/* Only render client diagonal fallback if PDF exceeded server watermark limit (>45MB) */}
            {!pdfAlreadyWatermarked && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden flex items-center justify-center"
              >
                <span className="rotate-[-30deg] text-xs sm:text-sm font-semibold tracking-wide text-slate-900/[0.13] px-6 text-center select-none">
                  {watermarkLabel}
                </span>
              </div>
            )}

            {isRenderingPage && (
              <div className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-white/95 border border-slate-200 text-slate-700 text-[11px] font-medium shadow-xs flex items-center gap-1.5">
                <Loader2 className="w-3 h-3 animate-spin" />
                Loading
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
