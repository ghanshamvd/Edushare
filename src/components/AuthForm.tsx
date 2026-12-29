"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { startNavigation } from "./Navigation";
import { configured } from "@/lib/config";
import { message, safeNext } from "@/lib/model";
import { Logo } from "./Shell";
const getClient = async () => (await import("@/lib/browser")).browser();
import { Status } from "./Status";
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
