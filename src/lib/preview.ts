import { isImage } from "./model";
const decode = (b: Uint8Array, enc = "utf-8") => new TextDecoder(enc).decode(b);
export async function office(data: Uint8Array, ext: string) {
  if (data[0] === 80 && data[1] === 75) {
    const { unzipSync } = await import("fflate");
    let budget = 24 * 1024 * 1024;
    const files = unzipSync(data, {
      filter: (f) => {
        if (!/^(word\/document|ppt\/slides\/slide\d+)\.xml$/.test(f.name))
          return false;
        if ((budget -= f.originalSize) < 0) throw Error("Document too complex");
        return true;
      },
    });
    return Object.keys(files)
      .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
      .map((key) => {
        const xml = new DOMParser().parseFromString(
          decode(files[key]),
          "application/xml",
        );
        return Array.from(xml.getElementsByTagNameNS("*", "p"))
          .map((p) =>
            Array.from(p.getElementsByTagNameNS("*", "t"))
              .map((t) => t.textContent)
              .join(""),
          )
          .filter(Boolean)
          .join("\n");
      })
      .filter(Boolean);
  }
  const cfb = await import("cfb");
  const doc = cfb.read(data, { type: "array" });
  const content = cfb.find(
    doc,
    ext === "doc" ? "WordDocument" : "PowerPoint Document",
  )?.content;
  if (!content) throw Error("Unsupported format");
  const b = new Uint8Array(content);
  const v = new DataView(b.buffer);
  if (ext === "doc") {
    // Read Word's piece table, including non-contiguous ANSI and UTF-16 runs.
    const table = cfb.find(
      doc,
      v.getUint16(10, true) & 512 ? "1Table" : "0Table",
    )?.content;
    if (table && b.length > 426) {
      const t = new Uint8Array(table),
        view = new DataView(t.buffer);
      let n = v.getUint32(418, true);
      while (t[n] === 1) n += 3 + view.getUint16(n + 1, true);
      if (t[n] === 2) {
        const count = (view.getUint32(n + 1, true) - 4) / 12;
        n += 5;
        let text = "";
        if (count > 0 && count < 50000 && n + 12 * count + 4 <= t.length) {
          for (let i = 0; i < count && text.length < 500000; i++) {
            const len =
              view.getUint32(n + 4 * i + 4, true) -
              view.getUint32(n + 4 * i, true);
            const raw = view.getUint32(n + 4 * (count + 1) + 8 * i + 2, true),
              ansi = raw & 0x40000000;
            const pos = (raw & 0x3fffffff) / (ansi ? 2 : 1);
            if (len > 0 && len < 1000000)
              text += decode(
                b.subarray(pos, pos + len * (ansi ? 1 : 2)),
                ansi ? "windows-1252" : "utf-16le",
              );
          }
          return [text.replace(/[\r\u0007]/g, "\n").replace(/[^\S\n]+/g, " ")];
        }
      }
    }
    const start = v.getUint32(24, true),
      end = v.getUint32(28, true);
    return [decode(b.subarray(start, end), "utf-16le")];
  }
  const parts: string[] = [];
  for (let i = 0; i + 8 <= b.length && parts.length < 3000; i++) {
    const tag = v.getUint16(i + 2, true),
      len = v.getUint32(i + 4, true);
    if (
      (tag === 4000 || tag === 4008) &&
      len &&
      len < 100000 &&
      i + 8 + len <= b.length
    ) {
      const s = decode(
        b.subarray(i + 8, i + 8 + len),
        tag === 4000 ? "utf-16le" : "windows-1252",
      );
      if (s.trim()) parts.push(s);
      i += 7 + len;
    }
  }
  return [parts.join("\n")].filter(Boolean);
}
let workerInitialized = false;
export function ensurePdfWorker(lib: typeof import("pdfjs-dist")) {
  if (typeof window === "undefined" || workerInitialized) return;
  lib.GlobalWorkerOptions.workerSrc = "/edu-pdf.worker.min.mjs";
  workerInitialized = true;
}
export async function pdf(input: Uint8Array | string, signal?: AbortSignal) {
  const lib = await import("pdfjs-dist");
  signal?.throwIfAborted();
  ensurePdfWorker(lib);
  const task = lib.getDocument({
    ...(typeof input === "string"
      ? {
          url: input,
          rangeChunkSize: 262144,
          disableAutoFetch: true,
          disableStream: true,
        }
      : { data: input }),
    isEvalSupported: false,
    useSystemFonts: true,
  });
  const cancel = () => void task.destroy();
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    return await task.promise;
  } finally {
    signal?.removeEventListener("abort", cancel);
  }
}
export async function cover(blob: Blob, type: string) {
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d")!;
  canvas.width = 640;
  canvas.height = 840;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 640, 840);
  if (isImage(type)) {
    const bitmap = await createImageBitmap(blob);
    canvas.height = Math.max(
      1,
      Math.min(1100, Math.round((640 * bitmap.height) / bitmap.width)),
    );
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 640, canvas.height);
    ctx.drawImage(bitmap, 0, 0, 640, (640 * bitmap.height) / bitmap.width);
    bitmap.close();
  } else {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (type === "pdf") {
      const doc = await pdf(bytes);
      try {
        const page = await doc.getPage(1);
        const viewport = page.getViewport({
          scale: 640 / page.getViewport({ scale: 1 }).width,
        });
        canvas.height = Math.min(1100, Math.ceil(viewport.height));
        await page.render({ canvas, viewport }).promise;
      } finally {
        await doc.destroy();
      }
    } else {
      const first = (await office(bytes, type))[0];
      if (!first?.trim()) throw Error("No text");
      const slide = type.startsWith("ppt");
      if (slide) {
        canvas.height = 360;
        ctx.fillStyle = "#eef6f2";
        ctx.fillRect(0, 0, 640, 360);
      }
      let y = 55;
      for (const para of first.split(/\r?\n/).slice(0, 80)) {
        if (!para.trim()) continue;
        ctx.fillStyle = y === 55 ? "#123c33" : "#263537";
        ctx.font = y === 55 ? "bold 32px Arial" : "22px Arial";
        let line = "";
        for (const word of para.slice(0, 2000).split(/\s+/)) {
          if (line && ctx.measureText(line + " " + word).width > 556) {
            ctx.fillText(line, 42, y, 556);
            y += 32;
            line = "";
          }
          line += (line ? " " : "") + word;
        }
        ctx.fillText(line, 42, y, 556);
        y += 40;
        if (y > canvas.height) break;
      }
    }
  }
  return new Promise<Blob>((ok, no) =>
    canvas.toBlob(
      (b) => (b ? ok(b) : no(Error("Canvas unavailable"))),
      "image/jpeg",
      0.81,
    ),
  );
}
export async function publishCover(id: string, blob: Blob) {
  const db = (await import("./browser")).browser();
  const { error } = await db.storage
    .from("edu-previews")
    .upload(id + ".jpg", blob, {
      contentType: "image/jpeg",
      cacheControl: "3600",
    });
  if (error && String(error.statusCode) !== "409") throw error;
  const r = await db
    .from("resources")
    .update({ has_preview: true })
    .eq("id", id);
  if (r.error) throw r.error;
}
