"use client";
import "../app/activity.css";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Download,
  Eye,
  Heart,
  X,
  ChevronRight,
  LockKeyhole,
} from "lucide-react";
import { Avatar } from "./Shell";
import type { Profile } from "@/lib/model";
type Kind = "likes" | "downloads" | "views" | "followers" | "following";
type Person = { event_time: string; has_more: boolean } & Pick<
  Profile,
  "id" | "username" | "full_name" | "avatar_path"
>;
const names = {
  likes: "Likes",
  downloads: "Downloads",
  views: "Views",
  followers: "Followers",
  following: "Following",
};
function People({
  subject,
  kind,
  total,
  locked,
  children,
}: {
  subject: string;
  kind: Kind;
  total: number | null;
  locked?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const run = useRef(0);
  const [people, setPeople] = useState<Person[]>([]),
    [busy, setBusy] = useState(false),
    [more, setMore] = useState(false),
    [failed, setFailed] = useState(false);
  async function fetchPage(offset: number) {
    const token = ++run.current;
    setBusy(true);
    setFailed(false);
    try {
      const db = (await import("@/lib/browser")).browser();
      const { data, error } = await db.rpc("activity_page", {
        subject,
        kind,
        before_time: offset ? people.at(-1)?.event_time : null,
        before_id: offset ? people.at(-1)?.id : null,
      });
      if (error) throw error;
      if (token !== run.current) return;
      const rows = data as Person[];
      setMore(!!rows[0]?.has_more);
      setPeople((old) => [
        ...new Map(
          [...(offset ? old : []), ...rows].map((p) => [p.id, p]),
        ).values(),
      ]);
    } catch {
      if (token === run.current) setFailed(true);
    } finally {
      if (token === run.current) setBusy(false);
    }
  }
  function show() {
    setPeople([]);
    setMore(false);
    ref.current?.showModal();
    if (!locked) void fetchPage(0);
  }
  return (
    <>
      <button
        className="number-trigger"
        type="button"
        aria-label={names[kind] + ": " + (total ?? "–")}
        aria-haspopup="dialog"
        onClick={show}
      >
        {children}
        {locked && <LockKeyhole size={12} />}
      </button>
      <dialog
        className="people-pop"
        aria-label={names[kind]}
        ref={ref}
        onClose={() => {
          run.current++;
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) ref.current?.close();
        }}
      >
        <div className="people-body">
          <div className="people-head">
            <h2>{names[kind]}</h2>
            <button
              className="icon-btn"
              aria-label="Close list"
              onClick={() => ref.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
          {locked ? (
            <p>{locked}</p>
          ) : (
            <div className="people-scroll">
              {people.map((person) => (
                <Link
                  className="person-row"
                  key={person.id}
                  href={"/profile/" + person.username}
                  onClick={() => ref.current?.close()}
                >
                  <Avatar profile={person} size={44} />
                  <span>
                    <b>{person.full_name || person.username}</b>
                    <small>@{person.username}</small>
                  </span>
                  <ChevronRight size={17} />
                </Link>
              ))}
              {busy ? (
                <p role="status">Loading people…</p>
              ) : failed ? (
                <p role="alert">
                  Could not load this list.{" "}
                  <button
                    className="text-button"
                    onClick={() => fetchPage(people.length)}
                  >
                    Retry
                  </button>
                </p>
              ) : more ? (
                <button
                  className="button secondary wide"
                  onClick={() => fetchPage(people.length)}
                >
                  Show more
                </button>
              ) : !people.length ? (
                <p>
                  No {kind === "following" ? "accounts followed" : kind} yet.
                </p>
              ) : null}
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
export function ProfileStats({
  id,
  uploads,
  followers,
  following,
}: {
  id: string;
  uploads: number | null;
  followers: number | null;
  following: number | null;
}) {
  return (
    <div className="member-stats">
      <a href="#uploads">
        <b>{uploads ?? "–"}</b>Uploads
      </a>
      <People subject={id} kind="followers" total={followers}>
        <b>{followers ?? "–"}</b>Followers
      </People>
      <People subject={id} kind="following" total={following}>
        <b>{following ?? "–"}</b>Following
      </People>
    </div>
  );
}
export function ResourceStats({
  id,
  initial,
  likes,
  downloads,
  own,
  verified,
}: {
  id: string;
  initial: number;
  likes: number;
  downloads: number;
  own: boolean;
  verified: boolean;
}) {
  const [views, setViews] = useState(initial);
  useEffect(() => {
    if (!verified) return;
    let current = true;
    void (async () => {
      const db = (await import("@/lib/browser")).browser();
      const { data } = await db.rpc("open_resource", { subject: id });
      if (current && typeof data === "number") setViews(data);
    })().catch(() => {});
    return () => {
      current = false;
    };
  }, [id, verified, initial]);
  const restricted =
    own && verified
      ? undefined
      : "Only the uploader can see the names behind this count.";
  return (
    <>
      <div className="resource-stats">
        {(
          [
            ["downloads", downloads, Download],
            ["likes", likes, Heart],
            ["views", views, Eye],
          ] as const
        ).map(([kind, n, Icon]) => (
          <People
            key={kind}
            subject={id}
            kind={kind}
            total={n}
            locked={
              kind === "likes"
                ? verified
                  ? undefined
                  : "Sign in with a verified account to see who liked this resource."
                : restricted
            }
          >
            <Icon size={16} />
            <span>
              {n} {n === 1 ? kind.slice(0, -1) : kind}
            </span>
          </People>
        ))}
      </div>
      <small className="activity-note">
        {own
          ? "Views and downloads count unique verified accounts."
          : "The uploader can see who views or requests a download. Verified members can see likes."}
      </small>
    </>
  );
}
