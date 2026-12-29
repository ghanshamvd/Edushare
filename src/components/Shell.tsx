"use client";
import "../app/community.css";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Compass,
  Bookmark,
  CloudUpload,
  FolderOpen,
  MessageSquare,
  Settings,
  Sun,
  Moon,
  Menu,
  X,
  Search,
  Plus,
  LogOut,
  Bell,
  History,
  ShieldCheck,
  ArrowUpRight,
} from "lucide-react";
import { useEffect, useState } from "react";
import { startNavigation } from "./Navigation";
const getClient = async () => (await import("@/lib/browser")).browser();
import { avatarUrl, type Profile } from "@/lib/model";
export function Avatar({
  profile,
  size = 32,
}: {
  profile: Partial<Profile> | null;
  size?: number;
}) {
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, fontSize: size * 0.35 }}
    >
      {profile?.avatar_path ? (
        <Image
          unoptimized
          src={avatarUrl(profile.avatar_path)}
          alt=""
          width={size}
          height={size}
        />
      ) : (
        (profile?.full_name || profile?.username || "U")
          .slice(0, 2)
          .toUpperCase()
      )}
    </span>
  );
}
export function Logo() {
  return (
    <Link href="/" className="logo">
      <span className="logo-mark">
        <BookOpen size={22} strokeWidth={2.6} />
      </span>
      <span>
        edu<span className="accent">share</span>
        <small>RESOURCE LIBRARY</small>
      </span>
    </Link>
  );
}
export default function Shell({
  children,
  profile,
  signedIn,
  admin = false,
}: {
  children: React.ReactNode;
  profile: Profile | null;
  signedIn: boolean;
  admin?: boolean;
}) {
  const path = usePathname(),
    router = useRouter();
  const [account, menu] = useState(false);
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "dark");
  }, []);
  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    localStorage.setItem("edu-theme", next ? "dark" : "light");
  }
  async function logout() {
    try {
      const { error } = await (await getClient()).auth.signOut();
      if (error) throw error;
      menu(false);
      startNavigation();
      router.replace("/");
      router.refresh();
    } catch {
      setNotice("Unable to sign out. Try again.");
    }
  }
  const navigation = [
    { href: "/", label: "Discover", icon: Compass },
    { href: "/explore", label: "Explore resources", icon: Search },
    { href: "/saved", label: "Saved resources", icon: Bookmark },
    { href: "/my-uploads", label: "My uploads", icon: FolderOpen },
    { href: "/history", label: "Download history", icon: History },
    { href: "/messages", label: "Messages", icon: MessageSquare },
    { href: "/notifications", label: "Notifications", icon: Bell },
    ...(admin
      ? [{ href: "/admin", label: "Moderation", icon: ShieldCheck }]
      : []),
  ];
  return (
    <div className="layout">
      {open && (
        <button
          className="overlay"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={"sidebar " + (open ? "shown" : "")}>
        <div className="side-head">
          <Logo />
          <button
            className="icon-btn mobile-only"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        <div className="side-nav">
          <div className="nav-label">LIBRARY</div>
          {navigation.slice(0, 2).map((n) => (
            <Link
              key={n.href}
              onClick={() => setOpen(false)}
              className={"nav-item " + (path === n.href ? "active" : "")}
              href={n.href}
            >
              <n.icon size={19} />
              {n.label}
            </Link>
          ))}
          <div className="nav-label spaced">YOUR WORKSPACE</div>
          {navigation.slice(2).map((n) => (
            <Link
              key={n.href}
              onClick={() => setOpen(false)}
              className={"nav-item " + (path === n.href ? "active" : "")}
              href={
                signedIn ? n.href : "/login?next=" + encodeURIComponent(n.href)
              }
            >
              <n.icon size={18} />
              {n.label}
            </Link>
          ))}
        </div>
        <div className="side-bottom">
          <Link href="/upload" className="button primary wide">
            <CloudUpload size={18} /> Share a resource
          </Link>
          {signedIn && profile ? (
            <Link
              href={"/profile/" + profile.username}
              className="side-profile"
            >
              <Avatar profile={profile} size={38} />
              <span>
                <strong>{profile.full_name || profile.username}</strong>
                <small>My profile</small>
              </span>
              <ArrowUpRight size={16} />
            </Link>
          ) : (
            <p className="side-note">A place to learn from one another.</p>
          )}
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button
            className="icon-btn mobile-only"
            aria-label="Open menu"
            onClick={() => setOpen(true)}
          >
            <Menu size={23} />
          </button>
          <Link href="/" className="mobile-brand">
            <BookOpen size={20} /> edushare
          </Link>
          <form className="top-search" action="/explore">
            <Search size={19} />
            <input
              name="q"
              aria-label="Search resources"
              placeholder="Search notes, subjects, papers…"
            />
            <kbd>Enter</kbd>
          </form>
          <div className="top-actions">
            <button
              className="icon-btn"
              aria-label="Toggle light and dark mode"
              onClick={toggle}
            >
              <Sun className="sun-icon" size={20} />
              <Moon className="moon-icon" size={20} />
            </button>
            {signedIn ? (
              <>
                <Link
                  className="icon-btn hide-small"
                  aria-label="Notifications"
                  href="/notifications"
                >
                  <Bell size={21} />
                </Link>
                <Link className="button primary hide-small" href="/upload">
                  <Plus size={17} /> Upload
                </Link>
                <div
                  className="account-wrap"
                  onKeyDown={(e) => {
                    if (e.key === "Escape") menu(false);
                  }}
                >
                  <button
                    className="account-toggle"
                    aria-label="Account menu"
                    aria-expanded={account}
                    onClick={() => menu(!account)}
                  >
                    <Avatar profile={profile} size={37} />
                  </button>
                  {account && (
                    <>
                      <button
                        className="dismiss-menu"
                        aria-label="Close account menu"
                        onClick={() => menu(false)}
                      />
                      <div className="account-drop" onClick={() => menu(false)}>
                        {profile && (
                          <Link href={"/profile/" + profile.username}>
                            <Avatar profile={profile} />
                            <span>My profile</span>
                          </Link>
                        )}
                        <Link href="/settings">
                          <Settings size={18} /> Personal info & settings
                        </Link>
                        <button onClick={logout}>
                          <LogOut size={18} /> Logout
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link prefetch={true} href="/login" className="button quiet">
                  Sign in
                </Link>
                <Link href="/signup" className="button primary">
                  Join free
                </Link>
              </>
            )}
          </div>
        </header>
        {notice && (
          <div role="alert" className="notice">
            {notice}
          </div>
        )}
        <main className="content">{children}</main>
        <footer>
          <span>© EduShare</span>
          <div>
            <Link href="/about">About</Link>
            <Link href="/contact">Contact us</Link>
            <a
              href="https://www.linkedin.com/in/ghanshamvd/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Developed by Ghansham Deore ↗
            </a>
            <Link href="/policy">Community & privacy</Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
