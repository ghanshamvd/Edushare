"use client";
import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function startNavigation() {
  window.dispatchEvent(new Event("edu:navigate"));
}

export default function Navigation() {
  const path = usePathname();
  const query = useSearchParams().toString();
  const [pending, setPending] = useState(false);
  useEffect(() => {
    let timer: number;
    function end() {
      window.clearTimeout(timer);
      setPending(false);
    }
    function start() {
      window.clearTimeout(timer);
      setPending(true);
      timer = window.setTimeout(end, 20000);
    }
    function click(event: MouseEvent) {
      if (
        event.button ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element ? event.target.closest("a") : null;
      if (!link || link.target || link.hasAttribute("download")) return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || url.pathname.startsWith("/api/"))
        return;
      if (url.pathname !== location.pathname || url.search !== location.search)
        start();
    }
    function submit(event: SubmitEvent) {
      if (
        event.target instanceof HTMLFormElement &&
        event.target.getAttribute("action") === "/explore"
      )
        start();
    }
    end();
    document.addEventListener("click", click, true);
    document.addEventListener("submit", submit, true);
    window.addEventListener("edu:navigate", start);
    window.addEventListener("pageshow", end);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", click, true);
      document.removeEventListener("submit", submit, true);
      window.removeEventListener("edu:navigate", start);
      window.removeEventListener("pageshow", end);
    };
  }, [path, query]);
  return pending ? (
    <div className="route-progress" role="status">
      <span className="sr-only">Loading page…</span>
    </div>
  ) : null;
}
