"use client";
import { useEffect, useState } from "react";
import { AuthForm } from "./AuthForm";
export default function AuthPage({ mode }: { mode: string }) {
  const [next, setNext] = useState("/");
  const [error, setError] = useState("");
  useEffect(() => {
    setNext(new URLSearchParams(location.search).get("next") || "/");
    setError(new URLSearchParams(location.search).get("error") || "");
  }, []);
  return (
    <>
      <AuthForm mode={mode} next={next} />
      {error && (
        <div
          className="notice fixed inset-x-4 bottom-4 status error"
          role="alert"
        >
          {error}
        </div>
      )}
    </>
  );
}
