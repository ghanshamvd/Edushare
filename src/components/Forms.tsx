"use client";
import { useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  UploadCloud,
  Send,
  Trash2,
  Share2,
  Bookmark,
  Heart,
  Flag,
} from "lucide-react";
import { startNavigation } from "./Navigation";
const getClient = async () => (await import("@/lib/browser")).browser();
import { configured } from "@/lib/config";
import {
  categories,
  formats,
  mime,
  message,
  safeNext,
  isImage,
  size,
  type Resource,
  type Comment,
  date,
} from "@/lib/model";
import { Avatar, Logo } from "./Shell";
function Status({ error, success }: { error: string; success?: string }) {
  return (
    <>
      {error && (
        <div className="status error" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="status success" role="status">
          {success}
        </div>
      )}
    </>
  );
}
export function AuthForm({
  mode,
  next,
  error: initialError,
}: {
  mode: string;
  next?: string;
  error?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(initialError || ""),
    [success, setSuccess] = useState("");
  const signup = mode === "signup",
    forgot = mode === "forgot-password",
    reset = mode === "reset-password";
  const destination = safeNext(next);
  async function run(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") || ""),
      password = String(f.get("password") || "");
    try {
      const db = await getClient();
      if (signup) {
        const { data, error } = await db.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: String(f.get("name") || "") },
            emailRedirectTo:
              location.origin +
              "/auth/callback?next=" +
              encodeURIComponent(destination),
          },
        });
        if (error) throw error;
        if (data.session) {
          startNavigation();
          router.replace(destination);
        } else
          setSuccess(
            "Check your inbox and verify your email before signing in.",
          );
      } else if (forgot) {
        const { error } = await db.auth.resetPasswordForEmail(email, {
          redirectTo: location.origin + "/auth/callback?next=/reset-password",
        });
        if (error) throw error;
        setSuccess(
          "If the email is registered, check your inbox for the reset link.",
        );
      } else if (reset) {
        const { error } = await db.auth.updateUser({ password });
        if (error) throw error;
        startNavigation();
        router.replace("/");
      } else {
        const { error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw error;
        startNavigation();
        router.replace(destination);
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function google() {
    setError("");
    setBusy(true);
    try {
      const { error } = await (
        await getClient()
      ).auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo:
            location.origin +
            "/auth/callback?next=" +
            encodeURIComponent(destination),
        },
      });
      if (error) throw error;
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  }
  return (
    <div className="auth-layout">
      <div className="auth-visual">
        <Logo />
        <div>
          <div className="visual-books">
            <span />
            <span />
            <span />
          </div>
          <h2>Good ideas deserve to be shared.</h2>
          <p>
            Discover resources from fellow students, teachers and researchers.
            Build your own learning library.
          </p>
        </div>
        <span>EduShare · Learn together</span>
      </div>
      <div className="auth-body">
        <div className="auth-box">
          <Link href="/" className="back-link">
            ← Back to library
          </Link>
          <h1>
            {signup
              ? "Create your account"
              : forgot
                ? "Reset your password"
                : reset
                  ? "Choose a new password"
                  : "Welcome back"}
          </h1>
          <p className="muted">
            {signup
              ? "Start building your learning library."
              : forgot
                ? "We'll send a password reset link to your email."
                : reset
                  ? "Enter a strong new password."
                  : "Sign in to download, contribute and connect."}
          </p>
          {!configured && (
            <div className="status warning">
              Supabase is not configured. Follow the setup guide in README.md.
            </div>
          )}
          <form onSubmit={run} className="form-stack">
            {signup && (
              <label>
                Full name
                <input
                  name="name"
                  required
                  maxLength={80}
                  autoComplete="name"
                  placeholder="Your name"
                />
              </label>
            )}
            {!reset && (
              <label>
                Email address
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                />
              </label>
            )}
            {!forgot && (
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  required
                  minLength={signup || reset ? 8 : 1}
                  autoComplete={
                    signup || reset ? "new-password" : "current-password"
                  }
                  placeholder={
                    signup || reset ? "At least 8 characters" : "Your password"
                  }
                />
              </label>
            )}
            {mode === "login" && (
              <Link className="accent align-right" href="/forgot-password">
                Forgot password?
              </Link>
            )}
            <Status error={error} success={success} />
            <button
              aria-busy={busy}
              disabled={busy || !configured}
              className="button primary wide"
            >
              {busy
                ? "Please wait…"
                : signup
                  ? "Create account"
                  : forgot
                    ? "Send reset link"
                    : reset
                      ? "Update password"
                      : "Sign in"}
              <ArrowRight size={18} />
            </button>
          </form>
          {!forgot && !reset && (
            <>
              <div className="or">or</div>
              <button
                className="button secondary wide"
                aria-busy={busy}
                disabled={busy || !configured}
                onClick={google}
              >
                <span className="google-g">G</span> Continue with Google
              </button>
              <p className="auth-switch">
                {signup ? "Already have an account?" : "New to EduShare?"}{" "}
                <Link
                  className="accent"
                  href={
                    (signup ? "/login" : "/signup") +
                    "?next=" +
                    encodeURIComponent(destination)
                  }
                >
                  {signup ? "Sign in" : "Create account"}
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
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
export function ResourceActions({
  resource,
  signedIn,
  own,
  saved,
  liked,
}: {
  resource: Resource;
  signedIn: boolean;
  own: boolean;
  saved: boolean;
  liked: boolean;
}) {
  const router = useRouter(),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(""),
    [busy, setBusy] = useState(false);
  const base = "/resources/" + resource.id;
  async function act(kind: string) {
    if (!signedIn) {
      router.push("/login?next=" + encodeURIComponent(base));
      return;
    }
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const db = await getClient();
      const {
        data: { user },
      } = await db.auth.getUser();
      if (!user) throw new Error("Sign in first.");
      if (kind === "delete") {
        if (!confirm("Permanently delete this resource?")) return;
        if (resource.has_preview)
          await db.storage.from("edu-previews").remove([resource.id + ".jpg"]);
        const { error } = await db
          .from("resources")
          .delete()
          .eq("id", resource.id);
        if (error) throw error;
        const { error: storageError } = await db.storage
          .from("resource-files")
          .remove([resource.file_path]);
        if (storageError) {
          setError(
            "Resource removed, but file cleanup failed: " +
              storageError.message,
          );
          return;
        }
        router.push("/my-uploads");
      } else if (kind === "report") {
        const reason = prompt(
          "Why are you reporting this resource? (Copyright, spam, inappropriate content, etc.)",
        );
        if (!reason?.trim()) return;
        const { error } = await db
          .from("reports")
          .insert({
            reporter_id: user.id,
            resource_id: resource.id,
            reason: reason.slice(0, 500),
          });
        if (error) throw error;
        setSuccess("Report submitted.");
      } else {
        const table = kind === "save" ? "bookmarks" : "likes",
          active = kind === "save" ? saved : liked;
        const res = active
          ? await db
              .from(table)
              .delete()
              .eq("user_id", user.id)
              .eq("resource_id", resource.id)
          : await db
              .from(table)
              .insert({ user_id: user.id, resource_id: resource.id });
        if (res.error) throw res.error;
      }
      router.refresh();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function share() {
    try {
      if (navigator.share)
        await navigator.share({ title: resource.title, url: location.href });
      else {
        await navigator.clipboard.writeText(location.href);
        setSuccess("Link copied.");
      }
    } catch {
      setError("Copy the link from your browser address bar.");
    }
  }
  return (
    <>
      <div className="action-row">
        <button
          disabled={busy}
          className={"button secondary " + (saved ? "selected" : "")}
          onClick={() => act("save")}
        >
          <Bookmark size={17} />
          {saved ? "Saved" : "Save"}
        </button>
        <button
          disabled={busy}
          className={"button secondary " + (liked ? "selected" : "")}
          onClick={() => act("like")}
        >
          <Heart size={17} />
          {liked ? "Liked" : "Like"}
        </button>
        <button className="button secondary" onClick={share}>
          <Share2 size={17} /> Share
        </button>
        <button
          className="button quiet"
          disabled={busy}
          onClick={() => act("report")}
        >
          <Flag size={16} /> Report
        </button>
        {own && (
          <>
            <Link className="button secondary" href={base + "/edit"}>
              Edit
            </Link>
            <button
              className="button danger"
              disabled={busy}
              onClick={() => act("delete")}
            >
              <Trash2 size={17} /> Delete
            </button>
          </>
        )}
      </div>
      <Status error={error} success={success} />
    </>
  );
}
export function Comments({
  comments,
  resourceId,
  userId,
}: {
  comments: Comment[];
  resourceId: string;
  userId?: string;
}) {
  const router = useRouter(),
    [error, setError] = useState(""),
    [reply, setReply] = useState<string | null>(null),
    [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!userId) return;
    const form = e.currentTarget,
      content = String(new FormData(form).get("comment") || "").trim();
    if (!content) return;
    setBusy(true);
    try {
      const { error } = await (
        await getClient()
      )
        .from("comments")
        .insert({
          resource_id: resourceId,
          user_id: userId,
          content,
          parent_id: reply,
        });
      if (error) throw error;
      form.reset();
      setReply(null);
      router.refresh();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: string) {
    try {
      const { error } = await (
        await getClient()
      )
        .from("comments")
        .delete()
        .eq("id", id);
      if (error) throw error;
      router.refresh();
    } catch (e) {
      setError(message(e));
    }
  }
  return (
    <section className="panel comments">
      <h2>
        Discussion <span className="muted">({comments.length})</span>
      </h2>
      {userId ? (
        <form className="form-stack" onSubmit={submit}>
          {reply && (
            <div className="inline">
              Replying to comment{" "}
              <button
                type="button"
                className="button quiet"
                onClick={() => setReply(null)}
              >
                Cancel
              </button>
            </div>
          )}
          <textarea
            rows={3}
            name="comment"
            required
            maxLength={2000}
            placeholder="Ask a question or share feedback…"
          />
          <Status error={error} />
          <button className="button primary align-right" disabled={busy}>
            <Send size={16} /> Post comment
          </button>
        </form>
      ) : (
        <p className="muted">
          <Link
            className="accent"
            href={"/login?next=/resources/" + resourceId}
          >
            Sign in
          </Link>{" "}
          to join the discussion.
        </p>
      )}
      {comments.map((c) => (
        <div className={"comment " + (c.parent_id ? "reply" : "")} key={c.id}>
          <Avatar profile={c.profiles} />
          <div>
            <strong>
              {c.profiles?.full_name || c.profiles?.username || "Member"}
            </strong>{" "}
            <small className="muted">{date(c.created_at)}</small>
            <p>{c.content}</p>
            {userId && (
              <button className="text-button" onClick={() => setReply(c.id)}>
                Reply
              </button>
            )}
            {userId === c.user_id && (
              <button className="text-button" onClick={() => remove(c.id)}>
                Delete
              </button>
            )}
          </div>
        </div>
      ))}
      {!comments.length && <p className="muted">No comments yet.</p>}
    </section>
  );
}
export function MarkRead({ id }: { id: string }) {
  const router = useRouter();
  return (
    <button
      className="button quiet"
      onClick={async () => {
        const { error } = await (
          await getClient()
        )
          .from("notifications")
          .update({ is_read: true })
          .eq("id", id);
        if (error) alert(error.message);
        else router.refresh();
      }}
    >
      Mark read
    </button>
  );
}
export function Moderate({
  id,
  resourceId,
}: {
  id: string;
  resourceId: string | null;
}) {
  const router = useRouter();
  async function resolve(remove: boolean) {
    if (
      !confirm(
        remove ? "Remove the reported resource?" : "Mark this report reviewed?",
      )
    )
      return;
    const db = await getClient();
    const { error } = await db.rpc("moderate_report", {
      report_id: id,
      remove_resource: remove,
    });
    if (error) alert(error.message);
    else router.refresh();
  }
  return (
    <div className="inline">
      <button className="button secondary" onClick={() => resolve(false)}>
        Dismiss
      </button>
      {resourceId && (
        <button className="button danger" onClick={() => resolve(true)}>
          Remove
        </button>
      )}
    </div>
  );
}
