"use client";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Mail,
  MessageCircle,
  UserPlus,
  UserCheck,
  LogOut,
  Camera,
  UserRound,
  Building2,
  GraduationCap,
  AtSign,
  AlignLeft,
  Phone,
  Calendar,
  Languages,
  X,
  RotateCw,
} from "lucide-react";
import { Avatar } from "./Shell";
import type { Profile } from "@/lib/model";
import { message, avatarUrl } from "@/lib/model";
import Cropper from "react-easy-crop";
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
export type Private = {
  gender?: string;
  phone?: string;
  birthday?: string;
  language?: string;
};
export function SettingsPanel({
  profile,
  email,
  personal,
}: {
  profile: Profile;
  email: string;
  personal: Private;
}) {
  const router = useRouter(),
    [status, notify] = useState(""),
    [busy, set] = useState(false),
    [source, show] = useState(""),
    [crop, move] = useState({ x: 0, y: 0 }),
    [zoom, scale] = useState(1),
    [rotation, rotate] = useState(0),
    [photo, savePhoto] = useState<Blob>(),
    [local, display] = useState("");
  const area = useRef<{
      x: number;
      y: number;
      width: number;
      height: number;
    } | null>(null),
    pick = useRef<HTMLInputElement>(null);
  useEffect(
    () => () => {
      if (source.startsWith("blob:")) URL.revokeObjectURL(source);
    },
    [source],
  );
  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    display(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  function edit(url: string) {
    move({ x: 0, y: 0 });
    rotate(0);
    scale(1);
    area.current = null;
    show(url);
  }
  async function apply() {
    try {
      const a = area.current;
      if (!a) throw Error("Wait for the photo to load.");
      const bitmap = await createImageBitmap(
        await (await fetch(source)).blob(),
      );
      const c = document.createElement("canvas");
      c.width = c.height = 640;
      const g = c.getContext("2d")!;
      g.fillStyle = "#fff";
      g.fillRect(0, 0, 640, 640);
      g.scale(640 / a.width, 640 / a.height);
      g.translate(
        (rotation % 180 ? bitmap.height : bitmap.width) / 2 - a.x,
        (rotation % 180 ? bitmap.width : bitmap.height) / 2 - a.y,
      );
      g.rotate((rotation * Math.PI) / 180);
      g.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
      bitmap.close();
      c.toBlob(
        (b) => {
          if (b) {
            savePhoto(b);
            show("");
            notify("Crop ready. Save changes to update your photo.");
          }
        },
        "image/jpeg",
        0.9,
      );
    } catch (e) {
      notify(message(e));
    }
  }
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    set(true);
    notify("");
    const f = new FormData(e.currentTarget),
      v = (k: string) => String(f.get(k) || "").trim();
    let path = "";
    try {
      const db = await client();
      const priv = await db
        .from("account_details")
        .upsert({
          user_id: profile.id,
          phone: v("phone"),
          language: v("language"),
          birthday: v("birthday") || null,
          gender: v("gender"),
        });
      if (priv.error) throw priv.error;
      if (photo) {
        path = profile.id + "/" + crypto.randomUUID() + ".jpg";
        const up = await db.storage
          .from("profile-photos")
          .upload(path, photo, { contentType: "image/jpeg" });
        if (up.error) throw up.error;
      }
      const result = await db
        .from("profiles")
        .update({
          full_name: v("full_name"),
          username: v("username"),
          bio: v("bio"),
          institution: v("institution"),
          education: v("education"),
          ...(path ? { avatar_path: path } : {}),
        })
        .eq("id", profile.id)
        .select("id")
        .single();
      if (result.error) throw result.error;
      if (path) {
        path = "";
        if (profile.avatar_path)
          await db.storage.from("profile-photos").remove([profile.avatar_path]);
        savePhoto(undefined);
        display("");
      }
      notify("Changes saved.");
      router.refresh();
    } catch (e) {
      if (path)
        await (await client()).storage.from("profile-photos").remove([path]);
      notify(message(e));
    } finally {
      set(false);
    }
  }
  return (
    <form className="personal" onSubmit={save}>
      <h1>Personal info</h1>
      <p>Public profile</p>
      <section>
        <div className="info-line">
          <Camera />
          <div>
            <b>Profile picture</b>
            <div className="action-row">
              <button
                className="text-button"
                type="button"
                onClick={() => pick.current?.click()}
              >
                Choose photo
              </button>
              {(local || profile.avatar_path) && (
                <button
                  className="text-button"
                  type="button"
                  onClick={() => edit(local || avatarUrl(profile.avatar_path))}
                >
                  Crop photo
                </button>
              )}
            </div>
          </div>
          {local ? (
            <span
              className="local-pic"
              style={{ backgroundImage: "url(" + local + ")" }}
            />
          ) : (
            <Avatar profile={profile} size={68} />
          )}
          <input
            ref={pick}
            type="file"
            hidden
            accept="image/png,image/webp,image/jpeg"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f && f.size <= 10485760) edit(URL.createObjectURL(f));
              else notify("Use a photo up to 10 MB.");
              e.target.value = "";
            }}
          />
        </div>
        {source && (
          <div className="crop-box">
            <div>
              <Cropper
                image={source}
                crop={crop}
                zoom={zoom}
                rotation={rotation}
                aspect={1}
                cropShape="round"
                onCropChange={move}
                onZoomChange={scale}
                onCropComplete={(_, p) => {
                  area.current = p;
                }}
              />
            </div>
            <input
              type="range"
              aria-label="Zoom photo"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => scale(+e.target.value)}
            />
            <div className="action-row">
              <button
                type="button"
                className="button secondary"
                onClick={() => rotate((rotation + 90) % 360)}
              >
                <RotateCw size={16} /> Rotate
              </button>
              <button type="button" className="button primary" onClick={apply}>
                Apply crop
              </button>
              <button
                type="button"
                className="button quiet"
                onClick={() => show("")}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
        {(
          [
            ["full_name", "Name", UserRound, 80],
            ["username", "Username", AtSign, 30],
            ["institution", "Institution", Building2, 120],
            ["education", "Education", GraduationCap, 120],
          ] as const
        ).map(([k, label, Icon, max]) => (
          <label className="info-line" key={k}>
            <Icon />
            <span>
              {label}
              <input
                name={k}
                required={k === "username" || k === "full_name"}
                maxLength={max}
                defaultValue={profile[k]}
                pattern={k === "username" ? "[a-zA-Z0-9_]{3,30}" : undefined}
              />
            </span>
          </label>
        ))}
        <label className="info-line">
          <AlignLeft />
          <span>
            Bio
            <textarea
              name="bio"
              rows={3}
              maxLength={500}
              defaultValue={profile.bio}
            />
          </span>
        </label>
      </section>
      <p>Private · Only visible to you</p>
      <section>
        <div className="info-line">
          <Mail />
          <span>
            Email<small>{email}</small>
          </span>
        </div>
        {(
          [
            ["phone", "Phone", Phone, "tel", 25],
            ["birthday", "Birthday", Calendar, "date", 10],
            ["gender", "Gender", UserRound, "text", 40],
            ["language", "Language", Languages, "text", 60],
          ] as const
        ).map(([k, label, Icon, type, max]) => (
          <label key={k} className="info-line">
            <Icon />
            <span>
              {label}
              <input
                name={k}
                type={type}
                maxLength={max}
                defaultValue={personal[k] || ""}
                placeholder="Optional"
              />
            </span>
          </label>
        ))}
      </section>
      {status && (
        <p className="status" role="status">
          {status}
        </p>
      )}
      <div className="action-row">
        <button className="button primary" disabled={busy || !!source}>
          {busy ? "Saving…" : "Save changes"}
        </button>
        <Link className="button secondary" href="/forgot-password">
          Reset password
        </Link>
        <button
          className="button quiet"
          type="button"
          onClick={async () => {
            const { error } = await (await client()).auth.signOut();
            if (error) notify(error.message);
            else location.assign("/");
          }}
        >
          <LogOut size={16} /> Logout
        </button>
      </div>
    </form>
  );
}
export function Contact() {
  const [status, notify] = useState(""),
    [busy, set] = useState(false);
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    set(true);
    try {
      const { error } = await (
        await client()
      )
        .from("feedback")
        .insert(Object.fromEntries(f));
      if (error) throw error;
      notify("Thank you. Your message has been submitted to EduShare.");
      form.reset();
    } catch (e) {
      notify(message(e));
    } finally {
      set(false);
    }
  }
  return (
    <div className="help-page">
      <div>
        <h1>Contact us</h1>
        <p>
          Need help with a file or have an idea for EduShare? Reach Ghansham
          Deore directly or leave a message.
        </p>
        <a
          href="https://wa.me/917841886091"
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle /> WhatsApp · 7841886091
        </a>
        <a href="mailto:ghansham123216@gmail.com">
          <Mail /> ghansham123216@gmail.com
        </a>
      </div>
      <form onSubmit={send} className="panel form-stack">
        <h2>Grievances & suggestions</h2>
        <label>
          Your name
          <input name="name" required maxLength={80} />
        </label>
        <label>
          Reply email
          <input name="email" required type="email" maxLength={254} />
        </label>
        <label>
          Topic
          <select name="kind">
            <option>Grievance</option>
            <option>Suggestion</option>
            <option>Question</option>
          </select>
        </label>
        <label>
          Message
          <textarea
            required
            name="body"
            minLength={8}
            maxLength={2000}
            rows={5}
            placeholder="Include the resource link if relevant."
          />
        </label>
        <small>Only EduShare admins can read your submission.</small>
        <button className="button primary" disabled={busy}>
          {busy ? "Sending…" : "Submit message"}
        </button>
        {status && <p role="status">{status}</p>}
      </form>
    </div>
  );
}
