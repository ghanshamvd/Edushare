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
export default function Inbox({
  me,
  people,
  target,
  initial,
  thread,
}: {
  me: string;
  people: Profile[];
  target: Profile | null;
  initial: Message[];
  thread: Message[];
}) {
  const [messages, setMessages] = useState(thread),
    [recent, setRecent] = useState(initial),
    [list, update] = useState(people),
    [q, search] = useState(""),
    [filter, setFilter] = useState(false),
    [busy, set] = useState(false),
    [error, notify] = useState("");
  const box = useRef<HTMLDivElement>(null),
    router = useRouter(),
    peer = target?.id;
  const bottom = useRef(true);
  useEffect(() => {
    if (box.current && bottom.current)
      box.current.scrollTop = box.current.scrollHeight;
  }, [messages]);
  useEffect(() => {
    let live = true,
      waiting = false;
    async function refresh() {
      if (waiting || document.hidden) return;
      waiting = true;
      try {
        const db = await client();
        const [inbox, chat] = await Promise.all([
          db
            .from("messages")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(250),
          peer
            ? db
                .from("messages")
                .select("*")
                .or("sender_id.eq." + peer + ",recipient_id.eq." + peer)
                .order("created_at", { ascending: false })
                .limit(150)
            : Promise.resolve(null),
        ]);
        if (inbox.error || chat?.error) throw inbox.error || chat?.error;
        if (!live) return;
        const data = inbox.data as Message[];
        if (
          peer &&
          data.some(
            (m) => m.recipient_id === me && m.sender_id === peer && !m.read_at,
          )
        ) {
          await db.rpc("mark_as_read", { peer });
        }
        const ids = [
          ...new Set(
            data.map((m) =>
              m.sender_id === me ? m.recipient_id : m.sender_id,
            ),
          ),
        ];
        const missing = ids.filter((id) => !list.some((p) => p.id === id));
        if (missing.length) {
          const { data: extra } = await db
            .from("profiles")
            .select("*")
            .in("id", missing);
          if (live && extra) update((old) => [...old, ...extra]);
        }
        if (live) {
          setRecent(data);
          if (chat) setMessages((chat.data as Message[]).reverse());
        }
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
  }, [me, peer, list]);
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
        .select()
        .single();
      if (error) throw error;
      form.reset();
      bottom.current = true;
      setMessages((old) => [...old.filter((m) => m.id !== data.id), data]);
      setRecent((old) => [data, ...old.filter((m) => m.id !== data.id)]);
      if (target && !list.some((p) => p.id === peer))
        update((old) => [target, ...old]);
    } catch (e) {
      notify(message(e));
    } finally {
      set(false);
    }
  }
  const chats = list
    .map((p) => {
      const items = recent.filter(
        (m) => m.sender_id === p.id || m.recipient_id === p.id,
      );
      return {
        p,
        last: items[0],
        unread:
          p.id === peer
            ? 0
            : items.filter((m) => !m.read_at && m.recipient_id === me).length,
      };
    })
    .filter(
      ({ p, unread }) =>
        (!filter || unread > 0) &&
        (p.full_name + " " + p.username)
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) =>
      (b.last?.created_at || "").localeCompare(a.last?.created_at || ""),
    );
  return (
    <section className={"inbox " + (peer ? "thread-open" : "")}>
      <aside>
        <h1>Messages</h1>
        <label className="find-chat">
          <Search size={17} />
          <input
            type="search"
            placeholder="Search conversations"
            aria-label="Search conversations"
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
        {chats.map(({ p, last, unread }) => (
          <Link
            key={p.id}
            href={"/messages?to=" + p.username}
            className={"buddy " + (peer === p.id ? "current" : "")}
          >
            <Avatar profile={p} size={42} />
            <div>
              <strong>{p.full_name || p.username}</strong>
              <span>{last?.content || "Start a conversation"}</span>
            </div>
            {unread > 0 && <b>{unread}</b>}
          </Link>
        ))}
        {!chats.length && (
          <p className="muted">No matching chats. Start one from a profile.</p>
        )}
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
