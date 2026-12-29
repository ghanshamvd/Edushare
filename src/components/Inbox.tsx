"use client";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, MessageSquare, Search, Send } from "lucide-react";
import { Avatar } from "./Shell";
import { type Profile, type Message, message, date } from "@/lib/model";
const client = async () => (await import("@/lib/browser")).browser();
function clock(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
import { windowFor, older, batch, messageFields } from "@/lib/pages";
import "./inbox.css";
type Chat = Pick<Profile, "id" | "username" | "full_name" | "avatar_path"> & {
  last_id: string;
  excerpt: string;
  created_at: string;
  unread: number;
  has_more: boolean;
};
function merge<T extends { id: string }>(first: T[], rest: T[]) {
  const seen = new Set(first.map((row) => row.id));
  return [...first, ...rest.filter((row) => !seen.has(row.id))];
}
export default function Inbox({
  me,
  target,
  initial,
  thread,
}: {
  me: string;
  target: Profile | null;
  initial: Chat[];
  thread: Message[];
}) {
  const [messages, setMessages] = useState(thread),
    [recent, setRecent] = useState(initial),
    [q, search] = useState(""),
    [filter, setFilter] = useState(false),
    [busy, set] = useState(false),
    [pending, loading] = useState(false),
    [hasOlder, setOlder] = useState(thread.length === batch),
    [hasMore, setMore] = useState(!!initial[0]?.has_more),
    [error, notify] = useState("");
  const box = useRef<HTMLDivElement>(null),
    router = useRouter(),
    peer = target?.id;
  const bottom = useRef(true),
    anchor = useRef(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (anchor.current) {
      el.scrollTop = el.scrollHeight - anchor.current;
      anchor.current = 0;
    } else if (bottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);
  async function more(chat: boolean) {
    if (pending) return;
    loading(true);
    notify("");
    try {
      const db = await client();
      if (chat && peer && messages.length) {
        const { data, error } = await windowFor(older(messages[0])).apply(
          db
            .from("messages")
            .select(messageFields)
            .or("sender_id.eq." + peer + ",recipient_id.eq." + peer),
        );
        if (error) throw error;
        const rows = (data || []) as Message[];
        if (box.current)
          anchor.current = box.current.scrollHeight - box.current.scrollTop;
        bottom.current = false;
        setOlder(rows.length === batch);
        setMessages((old) => merge(rows.reverse(), old));
      } else {
        const end = recent.at(-1);
        if (!end) return;
        const { data, error } = await db.rpc("chat_page", {
          before_time: end.created_at,
          before_id: end.last_id,
        });
        if (error) throw error;
        const rows = (data || []) as Chat[];
        setRecent((old) => merge(old, rows));
        setMore(!!rows[0]?.has_more);
      }
    } catch (e) {
      notify(message(e));
    } finally {
      loading(false);
    }
  }
  useEffect(() => {
    let live = true,
      waiting = false;
    async function refresh() {
      if (waiting || document.hidden) return;
      waiting = true;
      try {
        const db = await client();
        const [inbox, chat] = await Promise.all([
          db.rpc("chat_page"),
          peer
            ? windowFor().apply(
                db
                  .from("messages")
                  .select(messageFields)
                  .or("sender_id.eq." + peer + ",recipient_id.eq." + peer),
              )
            : null,
        ]);
        if (inbox.error || chat?.error) throw inbox.error || chat?.error;
        if (!live) return;
        const rows = (inbox.data || []) as Chat[];
        setRecent((old) => merge(rows, old));
        if (chat) {
          const fresh = (chat.data || []) as Message[];
          if (fresh.some((m) => m.recipient_id === me && !m.read_at))
            await db.rpc("mark_as_read", { peer });
          if (live)
            setMessages((old) =>
              merge(fresh, old).sort(
                (a, b) =>
                  a.created_at.localeCompare(b.created_at) ||
                  a.id.localeCompare(b.id),
              ),
            );
        }
        if (live) notify((e) => (e.startsWith("Unable to refresh") ? "" : e));
      } catch {
        if (live) notify("Unable to refresh. Retrying automatically…");
      } finally {
        waiting = false;
      }
    }
    if (peer) void client().then((db) => db.rpc("mark_as_read", { peer }));
    const timer = setInterval(refresh, 8000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [peer, me]);
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!peer || busy) return;
    const form = e.currentTarget,
      content = String(new FormData(form).get("message") || "").trim();
    if (!content) return;
    set(true);
    notify("");
    try {
      const db = await client();
      const { data, error } = await db
        .from("messages")
        .insert({ sender_id: me, recipient_id: peer, content })
        .select(messageFields)
        .single();
      if (error) throw error;
      form.reset();
      bottom.current = true;
      setMessages((old) => [...old.filter((m) => m.id !== data.id), data]);
      if (target)
        setRecent((old) =>
          merge(
            [
              {
                ...target,
                unread: 0,
                last_id: data.id,
                created_at: data.created_at,
                excerpt: content.slice(0, 96),
                has_more: false,
              },
            ],
            old,
          ),
        );
    } catch (e) {
      notify(message(e));
    } finally {
      set(false);
    }
  }
  const chats = recent
    .map((p) => ({ p, unread: p.id === peer ? 0 : p.unread }))
    .filter(
      ({ p, unread }) =>
        (!filter || unread > 0) &&
        (p.full_name + " " + p.username)
          .toLowerCase()
          .includes(q.toLowerCase()),
    );
  return (
    <section className={"inbox " + (peer ? "thread-open" : "")}>
      <aside>
        <h1>Messages</h1>
        <label className="find-chat">
          <Search size={17} />
          <input
            type="search"
            placeholder="Search loaded chats"
            aria-label="Search loaded chats"
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <div className="action-row">
          {["All", "Unread"].map((s, i) => (
            <button
              key={s}
              onClick={() => setFilter(!!i)}
              className={"button " + (filter === !!i ? "selected" : "quiet")}
            >
              {s}
            </button>
          ))}
        </div>
        {chats.map(({ p, unread }) => (
          <Link
            key={p.id}
            href={"/messages?to=" + p.username}
            className={"buddy " + (peer === p.id ? "current" : "")}
          >
            <Avatar profile={p} size={42} />
            <div>
              <strong>{p.full_name || p.username}</strong>
              <span>{p.excerpt || "Start a conversation"}</span>
            </div>
            {unread > 0 && <b>{unread}</b>}
          </Link>
        ))}
        {!chats.length && (
          <p className="muted">No matching chats. Start one from a profile.</p>
        )}
        {hasMore && (
          <button
            className="button secondary wide"
            onClick={() => more(false)}
            disabled={pending}
          >
            More chats
          </button>
        )}
        {!peer && error && <p role="status">{error}</p>}
      </aside>
      {target ? (
        <section className="thread">
          <header>
            <button
              className="icon-btn return-chat"
              aria-label="Back to chats"
              onClick={() => router.push("/messages")}
            >
              <ArrowLeft />
            </button>
            <Link className="author" href={"/profile/" + target.username}>
              <Avatar profile={target} size={42} />
              <span>{target.full_name || target.username}</span>
            </Link>
          </header>
          <div
            className="thread-log"
            ref={box}
            onScroll={(e) => {
              const el = e.currentTarget;
              bottom.current =
                el.scrollHeight - el.scrollTop - el.clientHeight < 60;
            }}
          >
            {hasOlder && (
              <button
                className="button secondary"
                disabled={pending}
                onClick={() => more(true)}
              >
                Older messages
              </button>
            )}
            {messages.map((m, i) => (
              <div key={m.id}>
                {(!i ||
                  date(messages[i - 1].created_at) !== date(m.created_at)) && (
                  <small className="day">{date(m.created_at)}</small>
                )}
                <div className={"note " + (m.sender_id === me ? "out" : "")}>
                  <p>{m.content}</p>
                  <small suppressHydrationWarning>
                    {clock(m.created_at)}{" "}
                    {m.sender_id === me && (m.read_at ? "· Read" : "· Sent")}
                  </small>
                </div>
              </div>
            ))}
            {!messages.length && (
              <span className="day">Start the conversation</span>
            )}
          </div>
          {error && <div role="status">{error}</div>}
          <form onSubmit={send}>
            <textarea
              aria-label="Message"
              name="message"
              rows={1}
              disabled={busy}
              placeholder="Write a message…"
              maxLength={3000}
              required
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <button
              className="button primary"
              disabled={busy}
              aria-label="Send message"
            >
              <Send size={19} />
            </button>
          </form>
        </section>
      ) : (
        <div className="empty">
          <MessageSquare size={38} />
          <h2>Your inbox</h2>
          <p>Choose a chat or message someone from their profile.</p>
        </div>
      )}
    </section>
  );
}
