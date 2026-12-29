"use client";
import dynamic from "next/dynamic";
function loading() {
  return (
    <div className="panel muted" role="status">
      Loading…
    </div>
  );
}
export const UploadForm = dynamic(
  () => import("./UploadForm").then((m) => m.UploadForm),
  { loading, ssr: false },
);
export const ResourceActions = dynamic(
  () => import("./Forms").then((m) => m.ResourceActions),
  { loading, ssr: false },
);
export const Comments = dynamic(
  () => import("./Forms").then((m) => m.Comments),
  { loading, ssr: false },
);
export const MarkRead = dynamic(
  () => import("./Moderation").then((m) => m.MarkRead),
  { loading, ssr: false },
);
export const Moderate = dynamic(
  () => import("./Moderation").then((m) => m.Moderate),
  { loading, ssr: false },
);
export const Portrait = dynamic(
  () => import("./Community").then((m) => m.Portrait),
  { loading, ssr: false },
);
export const Follow = dynamic(
  () => import("./Community").then((m) => m.Follow),
  { loading, ssr: false },
);
export const SettingsPanel = dynamic(
  () => import("./Settings").then((m) => m.SettingsPanel),
  { loading, ssr: false },
);
export const Contact = dynamic(
  () => import("./Contact").then((m) => m.Contact),
  { loading, ssr: false },
);
export const Inbox = dynamic(() => import("./Inbox"), { loading, ssr: false });
