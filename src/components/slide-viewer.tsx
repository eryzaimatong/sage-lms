"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Icon } from "./icon";

type Source = { kind: "pdf"; url: string } | { kind: "office"; url: string };

/** In-browser presentation viewer. PDFs render with pdf.js; PowerPoint files use Microsoft's Office web viewer. */
export function SlideViewer({ source, notes, downloadUrl, fileName }: { source: Source; notes: string[]; downloadUrl: string | null; fileName: string }) {
  if (source.kind === "office") return <OfficeViewer url={source.url} notes={notes} downloadUrl={downloadUrl} fileName={fileName} />;
  return <PdfViewer url={source.url} notes={notes} downloadUrl={downloadUrl} fileName={fileName} />;
}

function PdfViewer({ url, notes, downloadUrl, fileName }: { url: string; notes: string[]; downloadUrl: string | null; fileName: string }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stageWidth, setStageWidth] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        const doc = await pdfjs.getDocument({ url }).promise;
        if (!cancelled) setPdf(doc);
      } catch {
        if (!cancelled) setError("The slides couldn't be loaded. Refresh the page, or download the file instead.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [url]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setStageWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!pdf || !canvasRef.current || !stageWidth) return;
    let cancelled = false;
    let task: { cancel: () => void } | null = null;
    (async () => {
      const p = await pdf.getPage(page);
      if (cancelled) return;
      const base = p.getViewport({ scale: 1 });
      const scale = stageWidth / base.width;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vp = p.getViewport({ scale: scale * dpr });
      const canvas = canvasRef.current!;
      canvas.width = vp.width;
      canvas.height = vp.height;
      canvas.style.aspectRatio = `${base.width} / ${base.height}`;
      const render = p.render({ canvasContext: canvas.getContext("2d")!, viewport: vp });
      task = render;
      await render.promise.catch(() => {});
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdf, page, stageWidth]);

  const total = pdf?.numPages ?? 0;
  const go = useCallback((n: number) => setPage(Math.min(Math.max(1, n), total || 1)), [total]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.target as HTMLElement)?.closest("input, textarea, select")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        setPage((p) => Math.min(p + 1, total || 1));
      }
      if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        setPage((p) => Math.max(p - 1, 1));
      }
      if (e.key === "Home") setPage(1);
      if (e.key === "End" && total) setPage(total);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [total]);

  function fullscreen() {
    stageRef.current?.requestFullscreen?.().catch(() => {});
  }

  return (
    <div className="grid items-start gap-[18px] min-[1180px]:grid-cols-[180px_minmax(0,1fr)_280px]">
      <ol className="flex gap-2.5 overflow-x-auto pb-1.5 min-[1180px]:grid min-[1180px]:max-h-[calc(100dvh-200px)] min-[1180px]:overflow-y-auto min-[1180px]:pr-1 max-[1180px]:order-2" aria-label="Slides">
        {pdf &&
          Array.from({ length: total }, (_, i) => (
            <li key={i} className="flex-none">
              <button type="button" onClick={() => go(i + 1)} aria-current={page === i + 1} className="grid w-[150px] grid-cols-[18px_1fr] items-start gap-2 text-left min-[1180px]:w-full">
                <span className="pt-1 font-mono text-[11px] text-ink-3">{i + 1}</span>
                <Thumb pdf={pdf} n={i + 1} active={page === i + 1} />
              </button>
            </li>
          ))}
      </ol>

      <div className="grid min-w-0 gap-3">
        <div ref={stageRef} className="relative w-full overflow-hidden rounded-md border border-line bg-surface-2 shadow-card [&:fullscreen]:grid [&:fullscreen]:place-items-center [&:fullscreen]:bg-black">
          {error ? (
            <p className="grid aspect-video place-items-center p-6 text-center text-ink-2">{error}</p>
          ) : (
            <>
              {!pdf && <div className="aspect-video animate-pulse bg-surface-2" aria-label="Loading slides" />}
              <canvas ref={canvasRef} className={`block w-full ${pdf ? "" : "hidden"}`} />
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5 rounded-sm border border-line bg-surface px-2.5 py-2">
          <button type="button" onClick={() => go(page - 1)} disabled={page <= 1} aria-label="Previous slide" className="grid size-[38px] place-items-center rounded-sm border border-line text-ink-2 hover:text-ink disabled:opacity-40">
            <Icon name="chevron" className="rotate-90" />
          </button>
          <span className="px-1.5 font-mono text-[13px] text-ink-2" aria-live="polite">
            {String(page).padStart(2, "0")} / {String(total || 0).padStart(2, "0")}
          </span>
          <button type="button" onClick={() => go(page + 1)} disabled={!total || page >= total} aria-label="Next slide" className="grid size-[38px] place-items-center rounded-sm border border-line text-ink-2 hover:text-ink disabled:opacity-40">
            <Icon name="chevron" className="-rotate-90" />
          </button>
          <div className="h-1.5 min-w-[80px] flex-1 overflow-hidden rounded-full border border-line bg-surface-2">
            <i className="block h-full rounded-full bg-gradient-to-r from-jade to-glow transition-[width]" style={{ width: total ? `${(page / total) * 100}%` : 0 }} />
          </div>
          <button type="button" onClick={fullscreen} aria-label="Present full screen" className="grid size-[38px] place-items-center rounded-sm border border-line text-ink-2 hover:text-ink">
            <Icon name="expand" />
          </button>
        </div>
      </div>

      <aside className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3.5 max-[1180px]:order-3">
        <section className="rounded-md border border-line bg-surface p-5">
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.09em] text-ink-3">Speaker notes · slide {page}</p>
          <p className="whitespace-pre-line text-[13.5px] text-ink-2">{notes[page - 1]?.trim() || "No notes for this slide."}</p>
        </section>
        {downloadUrl && <DownloadCard url={downloadUrl} fileName={fileName} />}
        <p className="px-1 text-[12.5px] text-ink-3">Use ← and → to move between slides.</p>
      </aside>
    </div>
  );
}

function Thumb({ pdf, n, active }: { pdf: PDFDocumentProxy; n: number; active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const p = await pdf.getPage(n);
      if (cancelled || !ref.current) return;
      const base = p.getViewport({ scale: 1 });
      const vp = p.getViewport({ scale: 300 / base.width });
      ref.current.width = vp.width;
      ref.current.height = vp.height;
      await p.render({ canvasContext: ref.current.getContext("2d")!, viewport: vp }).promise.catch(() => {});
    })();
    return () => {
      cancelled = true;
    };
  }, [pdf, n]);
  return (
    <canvas
      ref={ref}
      className={`block w-full rounded-[7px] border-2 bg-surface-2 ${active ? "border-jade shadow-[0_0_0_3px_color-mix(in_srgb,var(--jade)_25%,transparent)]" : "border-line"}`}
    />
  );
}

function OfficeViewer({ url, notes, downloadUrl, fileName }: { url: string; notes: string[]; downloadUrl: string | null; fileName: string }) {
  return (
    <div className="grid items-start gap-[18px] min-[1180px]:grid-cols-[minmax(0,1fr)_300px]">
      <div className="overflow-hidden rounded-md border border-line bg-surface shadow-card">
        <iframe
          title={fileName}
          src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`}
          className="block aspect-[16/10] w-full"
          allowFullScreen
        />
      </div>
      <aside className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3.5">
        <section className="rounded-md border border-line bg-surface p-5">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.09em] text-ink-3">Speaker notes</p>
          {notes.some((n) => n.trim()) ? (
            <ol className="grid gap-2.5 text-[13.5px] text-ink-2">
              {notes.map((n, i) =>
                n.trim() ? (
                  <li key={i}>
                    <span className="mr-1.5 font-mono text-[11px] text-ink-3">{i + 1}</span>
                    {n}
                  </li>
                ) : null,
              )}
            </ol>
          ) : (
            <p className="text-[13.5px] text-ink-3">This presentation has no speaker notes.</p>
          )}
        </section>
        {downloadUrl && <DownloadCard url={downloadUrl} fileName={fileName} />}
        <p className="px-1 text-[12.5px] text-ink-3">Shown with Microsoft&apos;s Office viewer. Use its controls to move between slides.</p>
      </aside>
    </div>
  );
}

function DownloadCard({ url, fileName }: { url: string; fileName: string }) {
  return (
    <a href={url} download={fileName} className="flex items-center gap-3 rounded-md border border-line bg-surface p-4 hover:border-jade">
      <span className="grid size-[38px] flex-none place-items-center rounded-sm bg-jade-soft text-jade-strong">
        <Icon name="download" />
      </span>
      <span className="min-w-0">
        <b className="block truncate text-[13.5px]">{fileName}</b>
        <span className="text-xs text-ink-3">Download the original file</span>
      </span>
    </a>
  );
}
