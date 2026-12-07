import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfCanvasViewerProps {
  data: ArrayBuffer;
  fileName: string;
}

const MIN_SCALE = 0.6;
const MAX_SCALE = 2.4;
const DEFAULT_SCALE = 1.15;

export function PdfCanvasViewer({ data, fileName }: PdfCanvasViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(DEFAULT_SCALE);
  const [loadingDoc, setLoadingDoc] = useState(true);
  const [renderingPage, setRenderingPage] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load PDF document from raw bytes (never uses iframe or browser PDF plugin)
  useEffect(() => {
    let cancelled = false;
    setLoadingDoc(true);
    setError(null);
    setPageNumber(1);
    setNumPages(0);

    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(data.slice(0)),
    });

    loadingTask.promise
      .then((doc) => {
        if (cancelled) {
          void loadingTask.destroy();
          return;
        }
        pdfDocRef.current = doc;
        setNumPages(doc.numPages);
        setLoadingDoc(false);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('PDF load error:', err);
        setError(
          'Unable to render this PDF inline. It may be password-protected or corrupted — you can still download it above.'
        );
        setLoadingDoc(false);
      });

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
      pdfDocRef.current = null;
      void loadingTask.destroy();
    };
  }, [data]);

  // Render active page onto high-DPI canvas
  useEffect(() => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas || loadingDoc || numPages === 0) return;

    let cancelled = false;
    setRenderingPage(true);

    if (renderTaskRef.current) {
      renderTaskRef.current.cancel();
      renderTaskRef.current = null;
    }

    const renderPage = async () => {
      try {
        const page = await doc.getPage(pageNumber);
        if (cancelled) return;

        const viewport = page.getViewport({ scale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const context = canvas.getContext('2d');
        if (!context) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        context.setTransform(dpr, 0, 0, dpr, 0, 0);

        const task = page.render({
          canvas,
          canvasContext: context,
          viewport,
        });
        renderTaskRef.current = task;
        await task.promise;

        if (!cancelled) {
          setRenderingPage(false);
        }
      } catch (err) {
        if (
          err &&
          typeof err === 'object' &&
          'name' in err &&
          (err as { name: string }).name === 'RenderingCancelledException'
        ) {
          return;
        }
        if (!cancelled) {
          console.error('PDF render error:', err);
          setError('Could not render this page. Try downloading the file instead.');
          setRenderingPage(false);
        }
      }
    };

    void renderPage();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
    };
  }, [pageNumber, scale, loadingDoc, numPages]);

  // Keyboard page navigation
  useEffect(() => {
    if (numPages <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setPageNumber((p) => Math.max(1, p - 1));
      } else if (e.key === 'ArrowRight') {
        setPageNumber((p) => Math.min(numPages, p + 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [numPages]);

  if (loadingDoc) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3 text-[#fcfaf7]/60">
        <Loader2 className="w-6 h-6 animate-spin text-[#d4ff3f]" />
        <p className="text-sm">Rendering PDF preview...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center max-w-sm py-10">
        <AlertCircle className="w-8 h-8 text-amber-400 mx-auto mb-3" />
        <p className="text-sm text-[#fcfaf7]/75 leading-relaxed">{error}</p>
      </div>
    );
  }

  const zoomPercent = Math.round(scale * 100);

  return (
    <div className="w-full h-full flex flex-col gap-3">
      {/* PDF Viewer Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#161619] border border-[#fcfaf7]/10 rounded-[4px] shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={pageNumber <= 1}
            onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
            aria-label="Previous page"
            className="p-1.5 text-[#fcfaf7]/70 hover:text-[#d4ff3f] hover:bg-white/[0.06] rounded-[4px] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="font-mono text-xs tabular-nums text-[#fcfaf7]/80 px-1.5 whitespace-nowrap">
            Page {pageNumber} / {numPages}
          </span>

          <button
            type="button"
            disabled={pageNumber >= numPages}
            onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
            aria-label="Next page"
            className="p-1.5 text-[#fcfaf7]/70 hover:text-[#d4ff3f] hover:bg-white/[0.06] rounded-[4px] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={scale <= MIN_SCALE}
            onClick={() => setScale((s) => Math.max(MIN_SCALE, Number((s - 0.2).toFixed(2))))}
            aria-label="Zoom out"
            className="p-1.5 text-[#fcfaf7]/70 hover:text-[#d4ff3f] hover:bg-white/[0.06] rounded-[4px] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <span className="font-mono text-xs tabular-nums text-[#fcfaf7]/70 w-12 text-center">
            {zoomPercent}%
          </span>

          <button
            type="button"
            disabled={scale >= MAX_SCALE}
            onClick={() => setScale((s) => Math.min(MAX_SCALE, Number((s + 0.2).toFixed(2))))}
            aria-label="Zoom in"
            className="p-1.5 text-[#fcfaf7]/70 hover:text-[#d4ff3f] hover:bg-white/[0.06] rounded-[4px] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setScale(DEFAULT_SCALE)}
            title="Reset zoom"
            aria-label="Reset zoom"
            className="p-1.5 text-[#fcfaf7]/55 hover:text-[#fcfaf7] hover:bg-white/[0.06] rounded-[4px] transition-colors cursor-pointer ml-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable High-DPI Canvas Viewport */}
      <div className="relative flex-1 min-h-[55vh] max-h-[65vh] overflow-auto bg-[#0b0b0d] border border-[#fcfaf7]/10 rounded-[4px] p-4 flex justify-center items-start">
        {renderingPage && (
          <div className="absolute top-3 right-3 z-10 px-2.5 py-1 bg-[#161619]/90 border border-[#fcfaf7]/15 rounded-[4px] flex items-center gap-1.5 font-mono text-[11px] text-[#fcfaf7]/70">
            <Loader2 className="w-3 h-3 animate-spin text-[#d4ff3f]" />
            Rendering
          </div>
        )}
        <canvas
          ref={canvasRef}
          aria-label={`PDF preview of ${fileName}, page ${pageNumber} of ${numPages}`}
          className="bg-white shadow-2xl rounded-[2px] max-w-none"
        />
      </div>
    </div>
  );
}
