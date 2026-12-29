"use client";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, UploadCloud } from "lucide-react";
import { startNavigation } from "./Navigation";
import {
  categories,
  formats,
  mime,
  message,
  isImage,
  size,
  type Resource,
} from "@/lib/model";
const getClient = async () => (await import("@/lib/browser")).browser();
import { Status } from "./Status";
export function UploadForm({
  userId,
  resource,
}: {
  userId: string;
  resource?: Resource;
}) {
  const router = useRouter(),
    input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [stage, setStage] = useState(""),
    [drag, setDrag] = useState(false);
  function choose(f: File | null) {
    setError("");
    if (!f) return;
    const ext = f.name.split(".").pop()?.toLowerCase() || "";
    if (
      !formats.includes(ext) ||
      f.size === 0 ||
      f.size > (isImage(ext) ? 5 : 20) * 1048576
    ) {
      setError(
        "Choose a supported file: documents up to 20 MB, images up to 5 MB.",
      );
      return;
    }
    setFile(f);
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (!resource && !file) {
      setError("Please select a file.");
      return;
    }
    const form = new FormData(e.currentTarget);
    const value = (n: string) => String(form.get(n) || "").trim();
    setBusy(true);
    let path = "";
    try {
      const db = await getClient();
      const payload = {
        title: value("title"),
        description: value("description"),
        category: value("category"),
        subject: value("subject"),
        course: value("course"),
        semester: value("semester"),
        university: value("university"),
        language: value("language"),
        tags: value("tags")
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean)
          .slice(0, 12),
      };
      let id = resource?.id;
      if (resource) {
        setStage("Saving changes…");
        const { error } = await db
          .from("resources")
          .update(payload)
          .eq("id", resource.id)
          .eq("user_id", userId);
        if (error) throw error;
      } else if (file) {
        setStage("Uploading file…");
        const ext = file.name.split(".").pop()!.toLowerCase();
        path = userId + "/" + crypto.randomUUID() + "." + ext;
        const { error } = await db.storage
          .from("resource-files")
          .upload(path, file, { contentType: mime[ext], upsert: false });
        if (error) {
          path = "";
          throw error;
        }
        setStage("Publishing resource…");
        const { data, error: dbError } = await db
          .from("resources")
          .insert({
            ...payload,
            user_id: userId,
            file_path: path,
            file_name: file.name,
            file_type: ext,
            file_size: file.size,
          })
          .select("id")
          .single();
        if (dbError) throw dbError;
        id = data.id;
        path = "";
        if (form.has("preview")) {
          setStage("Creating public preview…");
          try {
            const lib = await import("@/lib/preview");
            await lib.publishCover(data.id, await lib.cover(file, ext));
          } catch {
            alert(
              "Upload saved. The thumbnail could not be generated. You can retry on the resource page.",
            );
          }
        }
      }
      startNavigation();
      router.push("/resources/" + id);
    } catch (e) {
      if (path)
        await (await getClient()).storage.from("resource-files").remove([path]);
      setError(message(e));
    } finally {
      setBusy(false);
      setStage("");
    }
  }
  return (
    <form onSubmit={submit} className="panel form-stack upload-form">
      {!resource && (
        <>
          <div
            className={"dropzone " + (drag ? "drag" : "")}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              choose(e.dataTransfer.files[0] || null);
            }}
          >
            <UploadCloud size={34} />
            <strong>{file ? file.name : "Drag and drop your file"}</strong>
            <span>
              {file ? size(file.size) : "PDF, Word, PowerPoint or image"}
            </span>
            <button
              className="button secondary"
              type="button"
              onClick={() => input.current?.click()}
            >
              Choose file
            </button>
            <input
              ref={input}
              hidden
              type="file"
              accept={formats.map((x) => "." + x).join(",")}
              onChange={(e) => choose(e.target.files?.[0] || null)}
            />
            <small>Documents: 20 MB · Images: 5 MB</small>
          </div>
        </>
      )}
      <label>
        Resource title{" "}
        <input
          name="title"
          required
          minLength={3}
          maxLength={180}
          defaultValue={resource?.title}
          placeholder="e.g. Operating Systems — Process Scheduling"
        />
      </label>
      <label>
        Description
        <textarea
          name="description"
          required
          maxLength={3000}
          rows={4}
          defaultValue={resource?.description}
          placeholder="Describe what's inside and who will find it useful."
        />
      </label>
      <div className="field-grid">
        <label>
          Category
          <select
            name="category"
            defaultValue={resource?.category || categories[0]}
          >
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Subject
          <input
            name="subject"
            maxLength={100}
            defaultValue={resource?.subject}
            placeholder="e.g. Operating Systems"
          />
        </label>
        <label>
          Course / Branch
          <input
            name="course"
            maxLength={100}
            defaultValue={resource?.course}
            placeholder="e.g. B.Tech IT"
          />
        </label>
        <label>
          Semester
          <input
            name="semester"
            maxLength={30}
            defaultValue={resource?.semester}
            placeholder="e.g. Semester 6"
          />
        </label>
        <label>
          University / Board
          <input
            name="university"
            maxLength={100}
            defaultValue={resource?.university}
            placeholder="Optional"
          />
        </label>
        <label>
          Language
          <input
            name="language"
            maxLength={40}
            defaultValue={resource?.language || "English"}
          />
        </label>
      </div>
      <label>
        Tags
        <input
          name="tags"
          defaultValue={resource?.tags?.join(", ")}
          placeholder="notes, exam, algorithms (comma separated)"
          maxLength={300}
        />
      </label>
      {!resource && (
        <label className="check">
          <input type="checkbox" name="preview" defaultChecked /> Show a public
          first-page, text or image thumbnail. Check for personal information
          before publishing.
        </label>
      )}
      {!resource && (
        <label className="check">
          <input type="checkbox" required /> I have permission to share this
          material publicly.
        </label>
      )}
      <Status error={error} />
      <button className="button primary wide" disabled={busy}>
        {busy ? stage : resource ? "Save changes" : "Publish resource"}{" "}
        {!busy && <ArrowRight size={18} />}
      </button>
    </form>
  );
}
