"use client";
import "./cover.css";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  X,
  BookOpen,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { isImage, message } from "@/lib/model";
async function original(id: string, signal: AbortSignal) {
  const r = await fetch("/api/files/" + id + "?preview=1", { signal });
  if (!r.ok || r.headers.get("Content-Type")?.includes("text/html"))
    throw Error("Please sign in again.");
  return r.blob();
}

export function Thumbnail({
  id,
  type,
  ready,
  verified = false,
}: {
  id: string;
  type: string;
  ready?: boolean;
  verified?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null),
    [src, setSrc] = useState(""),
    [error, setError] = useState(false);
  useEffect(() => {
    const box = ref.current;
    if (!box || !ready) return;
    let active = true,
      url = "";
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        observer.disconnect();
        async function render() {
          if (!active) return;
          try {
            const db = (await import("@/lib/browser")).browser();
            const { data: blob, error } = await db.storage
              .from("edu-previews")
              .download(id + ".jpg");
            if (!blob || error) throw error || Error("No preview");
            if (active) {
              url = URL.createObjectURL(blob);
              setSrc(url);
            }
          } catch {
            if (active) setError(true);
          }
        }
        void render();
      },
      { rootMargin: "80px" },
    );
    observer.observe(box);
    return () => {
      active = false;
      observer.disconnect();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, ready]);
  return (
    <span className="thumb" ref={ref}>
      {src ? (
        <Image
          src={src}
          unoptimized
          width={640}
          height={840}
          alt="Resource preview"
        />
      ) : error || !ready ? (
        <span>
          <FileText size={32} />
          {verified
            ? type.toUpperCase() + " · Preview unavailable"
            : "Sign in to view file"}
        </span>
      ) : (
        <i className="shimmer" />
      )}
    </span>
  );
}
type ReaderProps = {
  id: string;
  type: string;
  owner: boolean;
  ready?: boolean;
};
export function Reader(props: ReaderProps) {
  const [opened, setOpened] = useState(false);
  const [published, setPublished] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const ready = props.ready || published;
  const label = "Open " + props.type.toUpperCase();
  if (opened)
    return (
      <FullReader
        {...props}
        ready={ready}
        onPublish={() => setPublished(true)}
        close={() => {
          setOpened(false);
          requestAnimationFrame(() =>
            button.current?.focus({ preventScroll: true }),
          );
        }}
      />
    );
  return (
    <section className="reader">
      <button
        ref={button}
        type="button"
        className="file-cover"
        aria-label={label}
        onClick={() => setOpened(true)}
      >
        <Thumbnail id={props.id} type={props.type} ready={ready} verified />
        <span className="button primary">
          <BookOpen size={18} />
          {label}
        </span>
      </button>
    </section>
  );
}
function FullReader({
  id,
  type,
  owner,
  ready,
  close,
  onPublish,
}: ReaderProps & { close: () => void; onPublish: () => void }) {
  const [blob, setBlob] = useState<Blob>(),
    [err, setErr] = useState(""),
    [src, setSrc] = useState(""),
    [pages, setPages] = useState<string[]>([]),
    [page, setPage] = useState(1),
    [count, setCount] = useState(1),
    [zoom, setZoom] = useState(100),
    [status, setStatus] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const [doc, setDoc] = useState<import("pdfjs-dist").PDFDocumentProxy>();
  useEffect(() => {
    let live = true,
      url = "";
    let destroy = () => {};
    const controller = new AbortController();
    // Skip a mount cancelled by Strict Mode before sending the request.
    Promise.resolve()
      .then(async () => {
        if (!live) return;
        if (type === "pdf") {
          const lib = await import("@/lib/preview");
          const d = await lib.pdf(
            "/api/files/" + id + "?preview=1",
            controller.signal,
          );
          if (!live) {
            await d.destroy();
            return;
          }
          destroy = () => void d.destroy();
          setDoc(d);
          setCount(d.numPages);
          return;
        }
        const f = await original(id, controller.signal);
        if (!live) return;
        setBlob(f);
        if (isImage(type)) {
          url = URL.createObjectURL(f);
          setSrc(url);
          return;
        }
        const lib = await import("@/lib/preview");
        const text = await lib.office(
          new Uint8Array(await f.arrayBuffer()),
          type,
        );
        if (!text.join("").trim()) throw Error("No readable text");
        if (live) {
          setPages(text);
          setCount(text.length);
        }
      })
      .catch(() => {
        if (live)
          setErr("Preview unavailable. Download the original to view it.");
      });
    return () => {
      live = false;
      controller.abort();
      destroy();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, type]);
  useEffect(() => {
    if (!doc) return;
    let live = true,
      stop = () => {};
    doc
      .getPage(page)
      .then(async (p) => {
        if (!canvas.current || !live) return;
        const scale = Math.min(
            1550 / p.getViewport({ scale: 1 }).width,
            2600 / p.getViewport({ scale: 1 }).height,
          ),
          viewport = p.getViewport({ scale });
        const c = canvas.current;
        c.width = viewport.width;
        c.height = viewport.height;
        const task = p.render({ canvas: c, viewport });
        stop = () => task.cancel();
        await task.promise;
      })
      .catch(() => {
        if (live) setErr("Unable to display page.");
      });
    return () => {
      live = false;
      stop();
    };
  }, [doc, page]);
  async function publish() {
    if (!blob && !doc) return;
    try {
      setStatus("Creating preview…");
      const lib = await import("@/lib/preview");
      await lib.publishCover(
        id,
        await lib.cover(
          blob ??
            new Blob([new Uint8Array(await doc!.getData())], {
              type: "application/pdf",
            }),
          type,
        ),
      );
      setStatus("Published");
      onPublish();
    } catch (e) {
      setStatus(message(e));
    }
  }
  return (
    <section className="reader">
      <div className="reader-tools">
        <button
          type="button"
          autoFocus
          className="icon-btn"
          aria-label="Close file"
          onClick={close}
        >
          <X size={19} />
        </button>
        <b>
          {type.toUpperCase()}{" "}
          {type.startsWith("doc") || type.startsWith("ppt")
            ? "· Text preview"
            : ""}
        </b>
        {count > 1 && (
          <>
            <button
              className="icon-btn"
              aria-label="Previous page"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft />
            </button>
            {page} / {count}
            <button
              className="icon-btn"
              aria-label="Next page"
              disabled={page >= count}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight />
            </button>
          </>
        )}
        <button
          className="icon-btn"
          aria-label="Zoom out"
          disabled={zoom <= 75}
          onClick={() => setZoom(zoom - 25)}
        >
          <ZoomOut />
        </button>
        {zoom}%
        <button
          className="icon-btn"
          aria-label="Zoom in"
          disabled={zoom >= 250}
          onClick={() => setZoom(zoom + 25)}
        >
          <ZoomIn />
        </button>
      </div>
      <div className="reader-window" key={page}>
        {err ? (
          <p>{err}</p>
        ) : (
          <div style={{ width: zoom + "%", margin: "auto" }}>
            {type === "pdf" && (
              <canvas
                ref={canvas}
                style={{ width: "100%", display: doc ? "block" : "none" }}
              />
            )}
            {src && (
              <Image
                unoptimized
                width={900}
                height={650}
                src={src}
                alt="Uploaded image"
                style={{ width: "100%", height: "auto" }}
              />
            )}
            {pages.length > 0 && (
              <div className="sheet" style={{ fontSize: zoom * 0.17 }}>
                {pages[page - 1]}
              </div>
            )}
            {!src && !pages.length && !doc && (
              <div role="status">Opening file…</div>
            )}
          </div>
        )}
      </div>
      {owner && (!ready || status === "Published") && (blob || doc) && !err && (
        <div className="reader-tools">
          <button
            className="button secondary"
            disabled={
              !!status && ["Creating preview…", "Published"].includes(status)
            }
            onClick={publish}
          >
            Publish public thumbnail
          </button>
          {status}
        </div>
      )}
    </section>
  );
}
