"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { isImage, message } from "@/lib/model";
async function original(id: string) {
  const r = await fetch("/api/files/" + id + "?preview=1");
  if (!r.ok || r.headers.get("Content-Type")?.includes("text/html"))
    throw Error("Please sign in again.");
  return r.blob();
}
let queue = Promise.resolve();
export function Thumbnail({
  id,
  type,
  ready,
  verified = false,
  small = false,
}: {
  id: string;
  type: string;
  ready?: boolean;
  verified?: boolean;
  small?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null),
    [src, setSrc] = useState(""),
    [error, setError] = useState(false);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    let active = true,
      url = "";
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        observer.disconnect();
        async function render() {
          if (!active) return;
          try {
            let blob: Blob;
            if (ready) {
              const db = (await import("@/lib/browser")).browser();
              const { data, error } = await db.storage
                .from("edu-previews")
                .download(id + ".jpg");
              if (!data || error) throw error;
              blob = data;
            } else if (verified && small) {
              blob = await (
                await import("@/lib/preview")
              ).cover(await original(id), type);
            } else throw Error("No cover");
            if (active) {
              url = URL.createObjectURL(blob);
              setSrc(url);
            }
          } catch {
            if (active) setError(true);
          }
        }
        if (ready) void render();
        else queue = queue.then(render, render);
      },
      { rootMargin: "80px" },
    );
    observer.observe(box);
    return () => {
      active = false;
      observer.disconnect();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, type, ready, verified, small]);
  return (
    <div className="thumb" ref={ref}>
      {src ? (
        <Image
          src={src}
          unoptimized
          width={640}
          height={840}
          alt="Resource preview"
        />
      ) : error ? (
        <span>
          <FileText size={32} />
          {verified ? "Open to preview" : "Sign in to view file"}
        </span>
      ) : (
        <div className="shimmer" />
      )}
    </div>
  );
}
export function Reader({
  id,
  type,
  owner,
  ready,
}: {
  id: string;
  type: string;
  owner: boolean;
  ready?: boolean;
}) {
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
    original(id)
      .then(async (f) => {
        if (!live) return;
        setBlob(f);
        if (isImage(type)) {
          url = URL.createObjectURL(f);
          setSrc(url);
          return;
        }
        const lib = await import("@/lib/preview"),
          data = new Uint8Array(await f.arrayBuffer());
        if (type === "pdf") {
          const d = await lib.pdf(data);
          if (!live) {
            await d.destroy();
            return;
          }
          destroy = () => void d.destroy();
          setDoc(d);
          setCount(d.numPages);
        } else {
          const text = await lib.office(data, type);
          if (!text.join("").trim()) throw Error("No readable text");
          if (live) {
            setPages(text);
            setCount(text.length);
          }
        }
      })
      .catch(() => {
        if (live)
          setErr("Preview unavailable. Download the original to view it.");
      });
    return () => {
      live = false;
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
    if (!blob) return;
    try {
      setStatus("Creating preview…");
      const lib = await import("@/lib/preview");
      await lib.publishCover(id, await lib.cover(blob, type));
      setStatus("Published");
    } catch (e) {
      setStatus(message(e));
    }
  }
  return (
    <section className="reader">
      <div className="reader-tools">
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
      {owner && !ready && blob && !err && (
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
