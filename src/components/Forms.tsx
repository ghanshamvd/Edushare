"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Send, Trash2, Share2, Bookmark, Heart, Flag } from "lucide-react";
import { message, type Resource, type Comment, date } from "@/lib/model";
import { Avatar } from "./Shell";
const getClient = async () => (await import("@/lib/browser")).browser();
import { Status } from "./Status";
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
        const { error } = await db.from("reports").insert({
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
import { windowFor, older, commentFields } from "@/lib/pages";
export function Comments({
  comments: initial,
  total,
  resourceId,
  userId,
}: {
  comments: Comment[];
  total: number;
  resourceId: string;
  userId?: string;
}) {
  const router = useRouter(),
    [error, setError] = useState(""),
    [reply, setReply] = useState<string | null>(null),
    [busy, setBusy] = useState(false);
  const [comments, show] = useState(initial);
  async function more() {
    const last = comments.at(-1);
    if (!last || busy) return;
    setBusy(true);
    setError("");
    try {
      const db = await getClient();
      const { data, error } = await windowFor(older(last)).apply(
        db.from("comments").select(commentFields).eq("resource_id", resourceId),
      );
      if (error) throw error;
      show((prev) => [...prev, ...(data as unknown as Comment[])]);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!userId) return;
    const form = e.currentTarget,
      content = String(new FormData(form).get("comment") || "").trim();
    if (!content) return;
    setBusy(true);
    try {
      const { error } = await (await getClient()).from("comments").insert({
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
        Discussion <span className="muted">({total})</span>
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
      {comments.length < total && comments.length > 0 && (
        <button className="button secondary" disabled={busy} onClick={more}>
          Older comments
        </button>
      )}
      {!userId && error && <p role="alert">{error}</p>}
      {!comments.length && <p className="muted">No comments yet.</p>}
    </section>
  );
}
