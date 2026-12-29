"use client";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, UserCheck, X } from "lucide-react";
import { Avatar } from "./Shell";
import type { Profile } from "@/lib/model";
import { message } from "@/lib/model";
const client = async () => (await import("@/lib/browser")).browser();
export function Portrait({ profile }: { profile: Profile }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        aria-label="View profile photo"
        disabled={!profile.avatar_path}
        onClick={() => dialog.current?.showModal()}
      >
        <Avatar profile={profile} size={112} />
      </button>
      <dialog className="photo-modal" ref={dialog}>
        <button
          className="icon-btn"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <Avatar profile={profile} size={440} />
      </dialog>
    </>
  );
}
export function Follow({
  me,
  target,
  following,
  count,
}: {
  me: string;
  target: string;
  following: boolean;
  count: number;
}) {
  const [active, toggle] = useState(following),
    [busy, set] = useState(false),
    [error, warn] = useState("");
  const router = useRouter();
  async function change() {
    if (!me) {
      router.push("/login?next=" + encodeURIComponent(location.pathname));
      return;
    }
    set(true);
    warn("");
    try {
      const db = await client();
      const result = active
        ? await db
            .from("follows")
            .delete()
            .eq("follower_id", me)
            .eq("following_id", target)
        : await db
            .from("follows")
            .insert({ follower_id: me, following_id: target });
      if (result.error) throw result.error;
      toggle(!active);
      router.refresh();
    } catch (e) {
      warn(message(e));
    } finally {
      set(false);
    }
  }
  return (
    <>
      {me !== target && (
        <button
          className={"button " + (active ? "secondary" : "primary")}
          disabled={busy}
          onClick={change}
          title={count + " followers"}
        >
          {active ? <UserCheck size={17} /> : <UserPlus size={17} />}
          {active ? "Following" : "Follow"}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
