export const categories = [
  "Computer Science",
  "Engineering",
  "Science",
  "Research",
  "Business",
  "Humanities",
  "Medicine",
  "Other",
];
export const formats = [
  "pdf",
  "doc",
  "docx",
  "ppt",
  "pptx",
  "jpg",
  "jpeg",
  "png",
  "webp",
];
export const mime: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};
export type Profile = {
  id: string;
  username: string;
  full_name: string;
  avatar_path: string | null;
  bio: string;
  institution: string;
  education: string;
  created_at: string;
};
export type Resource = {
  has_preview?: boolean;
  id: string;
  user_id: string;
  title: string;
  description: string;
  file_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  category: string;
  subject: string;
  course: string;
  semester: string;
  university: string;
  language: string;
  tags: string[];
  download_count: number;
  view_count: number;
  like_count: number;
  created_at: string;
  profiles: Profile | null;
};
export type Comment = {
  id: string;
  user_id: string;
  resource_id: string;
  parent_id: string | null;
  content: string;
  created_at: string;
  profiles: Profile | null;
};
export type Message = {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  created_at: string;
  read_at: string | null;
};
export const resourceSelect =
  "*,profiles!resources_user_id_fkey(id,username,full_name,avatar_path)";
export function size(n: number) {
  return n >= 1048576
    ? (n / 1048576).toFixed(1) + " MB"
    : Math.max(1, Math.round(n / 1024)) + " KB";
}
export function date(v: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(v));
}
export function isImage(t: string) {
  return ["jpg", "jpeg", "png", "webp"].includes(t);
}
export function safeNext(v: string | null | undefined) {
  if (
    !v ||
    !v.startsWith("/") ||
    v.startsWith("//") ||
    /[\\\x00-\x20\x7f]/.test(v)
  )
    return "/";
  try {
    const parsed = new URL(v, "https://edushare.invalid");
    return parsed.origin === "https://edushare.invalid" &&
      !parsed.pathname.startsWith("//")
      ? parsed.pathname + parsed.search + parsed.hash
      : "/";
  } catch {
    return "/";
  }
}
export function message(e: unknown) {
  return e && typeof e === "object" && "message" in e
    ? String(e.message)
    : "Something went wrong. Please try again.";
}
export function avatarUrl(path: string | null | undefined) {
  return path
    ? process.env.NEXT_PUBLIC_SUPABASE_URL +
        "/storage/v1/object/public/profile-photos/" +
        path.split("/").map(encodeURIComponent).join("/")
    : "";
}
