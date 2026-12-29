import Link from "next/link";
import {
  FileText,
  FileType,
  Presentation,
  Image as ImageIcon,
  ArrowUpRight,
} from "lucide-react";
import { Avatar } from "./Shell";
import { isImage, type Resource } from "@/lib/model";
import { Thumbnail } from "./Preview";
export function FileIcon({ type }: { type: string }) {
  const Icon = isImage(type)
    ? ImageIcon
    : type.startsWith("ppt")
      ? Presentation
      : type.startsWith("doc")
        ? FileType
        : FileText;
  return (
    <span
      className={
        "file-icon " +
        (isImage(type)
          ? "image"
          : type.startsWith("ppt")
            ? "ppt"
            : type.startsWith("doc")
              ? "doc"
              : "pdf")
      }
    >
      <Icon size={20} />
    </span>
  );
}
export function Cards({
  resources,
  list = false,
  verified = false,
  posts = false,
}: {
  resources: Resource[];
  list?: boolean;
  verified?: boolean;
  posts?: boolean;
}) {
  return resources.length ? (
    <div className={"shelf " + (list ? "rows " : "") + (posts ? "posts" : "")}>
      {resources.map((r) => (
        <article key={r.id} className="tile">
          <Link href={"/resources/" + r.id} className="open-tile">
            <header>
              <FileIcon type={r.file_type} />
              <strong title={r.title}>{r.title}</strong>
              <small>{r.file_type.toUpperCase()}</small>
            </header>
            <Thumbnail
              id={r.id}
              type={r.file_type}
              ready={r.has_preview}
              verified={verified}
              key={r.id + String(r.has_preview)}
            />
          </Link>
          {!posts && r.profiles && (
            <Link className="author" href={"/profile/" + r.profiles.username}>
              <Avatar profile={r.profiles} size={25} />
              <span>{r.profiles.full_name || r.profiles.username}</span>
              <ArrowUpRight size={15} />
            </Link>
          )}
        </article>
      ))}
    </div>
  ) : (
    <div className="empty">
      <FileText />
      <h3>No resources yet</h3>
      <Link className="button primary" href="/upload">
        Share a resource
      </Link>
    </div>
  );
}
