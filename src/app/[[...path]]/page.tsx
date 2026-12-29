import Quotes from "@/components/Quotes";
import { ProfileStats, ResourceStats } from "@/components/Activity";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  FlaskConical,
  Code2,
  Layers3,
  Briefcase,
  Download,
  Grid2X2,
  List,
  Filter,
  UploadCloud,
  Lock,
  MessageSquare,
  Search,
  ChevronLeft,
  ChevronRight,
  Bell,
  ArrowUpRight,
} from "lucide-react";
import Shell, { Avatar } from "@/components/Shell";
import { Cards, FileIcon } from "@/components/Cards";
import {
  UploadForm,
  ResourceActions,
  Comments,
  MarkRead,
  Moderate,
  Portrait,
  Follow,
  SettingsPanel,
  Contact,
  Inbox,
} from "@/components/Panels";
import { Reader, Thumbnail } from "@/components/Preview";
import { session } from "@/lib/server";
import {
  categories,
  formats,
  resourceSelect,
  size,
  date,
  type Resource,
  type Profile,
  type Comment,
  type Message,
} from "@/lib/model";
export const dynamic = "force-dynamic";
type Query = Record<string, string | string[] | undefined>;
const str = (v: string | string[] | undefined) =>
  typeof v === "string" ? v : "";
import { windowFor, commentFields, messageFields } from "@/lib/pages";
const fields = "has_preview,id,title,file_type,created_at";
function Pager({
  nav,
  href = (cursor) => "?cursor=" + encodeURIComponent(cursor),
}: {
  nav: { prev: string; next: string };
  href?: (token: string) => string;
}) {
  if (!nav.prev && !nav.next) return null;
  return (
    <div className="pagination">
      {nav.prev && (
        <Link
          prefetch={false}
          className="button secondary"
          href={href(nav.prev)}
        >
          <ChevronLeft size={16} />
          Previous
        </Link>
      )}
      {nav.next && (
        <Link
          prefetch={false}
          className="button secondary"
          href={href(nav.next)}
        >
          Next
          <ChevronRight size={16} />
        </Link>
      )}
    </div>
  );
}
const cardSelect =
  fields +
  ",profiles!resources_user_id_fkey(id,username,full_name,avatar_path)";
const icons = [
  Code2,
  Layers3,
  FlaskConical,
  BookOpen,
  Briefcase,
  GraduationCap,
];
function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children}
    </div>
  );
}
function Setup() {
  return (
    <div className="status warning">
      <strong>Connect your Supabase project</strong>
      <span>
        {" "}
        Add your project URL and public key in <code>.env.local</code>, then run{" "}
        <code>supabase/schema.sql</code>. The library will display real
        resources after setup.
      </span>
    </div>
  );
}
function NoData({ text }: { text: string }) {
  return (
    <div className="empty compact">
      <BookOpen size={24} />
      <p>{text}</p>
    </div>
  );
}
function ErrorBox() {
  return (
    <div className="status error">
      Unable to load data. Check your connection and database setup, then
      refresh.
    </div>
  );
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Query>;
}) {
  const [{ path = [] }, query] = await Promise.all([params, searchParams]);
  const [route = "", id = "", sub = ""] = path;
  const { db, user } = await session();
  const signedIn = !!user;
  const protectedRoutes = [
    "upload",
    "my-uploads",
    "saved",
    "history",
    "settings",
    "messages",
    "notifications",
    "admin",
    "dashboard",
  ];
  if ((protectedRoutes.includes(route) || sub === "edit") && !user)
    redirect(
      "/login?next=" +
        encodeURIComponent(
          "/" +
            path.join("/") +
            (route === "messages" && str(query.to)
              ? "?to=" + encodeURIComponent(str(query.to))
              : ""),
        ),
    );
  const uid = user?.id || "";
  const verified = !!user?.email_confirmed_at;
  // Start independent workspace lookups without holding up the data query.
  const workspace =
    user && db
      ? Promise.all([
          db.rpc("is_admin"),
          db
            .from("profiles")
            .select(
              route === "settings" ? "*" : "id,username,full_name,avatar_path",
            )
            .eq("id", uid)
            .maybeSingle(),
        ]).then(([role, p]) => ({
          admin: role.data === true,
          profile: p.data as Profile | null,
        }))
      : Promise.resolve({ admin: false, profile: null });
  let body: React.ReactNode;
  if (route === "" || route === "explore") {
    const q = str(query.q).trim().slice(0, 120),
      category = str(query.category),
      type = str(query.type),
      sort = str(query.sort) || "latest",
      lang = str(query.language),
      semester = str(query.semester),
      view = str(query.view),
      cursor = str(query.cursor);
    const col =
      sort === "downloads"
        ? "download_count"
        : sort === "likes"
          ? "like_count"
          : sort === "views"
            ? "view_count"
            : "created_at";
    const feed = windowFor(cursor, col);
    let nav = { prev: "", next: "" };
    let resources: Resource[] = [],
      count = 0,
      failed = false;
    if (db) {
      let result = db
        .from("resources")
        .select(cardSelect + (col === "created_at" ? "" : "," + col), {
          count: "exact",
        })
        .eq("published", true);
      if (q)
        result = result.textSearch("search_vector", q, {
          type: "websearch",
          config: "simple",
        });
      if (categories.includes(category))
        result = result.eq("category", category);
      if (formats.includes(type)) result = result.eq("file_type", type);
      if (lang) result = result.ilike("language", lang.slice(0, 40));
      if (semester) result = result.eq("semester", semester.slice(0, 30));
      const { data, error, count: total } = await feed.apply(result);
      const paged = feed.read(data, total);
      nav = paged;
      resources = paged.rows as unknown as Resource[];
      count = total || 0;
      failed = !!error;
    }
    const urlFor = (changes: Record<string, string>) => {
      const p = new URLSearchParams();
      Object.entries({
        q,
        category,
        type,
        sort,
        language: lang,
        semester,
        view,
        cursor,
        ...changes,
      }).forEach(([k, v]) => {
        if (v && v !== "latest") p.set(k, v);
      });
      return "/explore" + (p.size ? "?" + p.toString() : "");
    };
    body = (
      <>
        {route === "" && (
          <>
            <Quotes />
            <section className="categories">
              <div className="section-heading">
                <h2>Browse by subject</h2>
                <Link className="text-button" href="/explore">
                  All subjects <ArrowRight size={15} />
                </Link>
              </div>
              <div className="category-grid">
                {categories.slice(0, 6).map((c, i) => {
                  const Icon = icons[i];
                  return (
                    <Link
                      className={"category c" + i}
                      key={c}
                      href={urlFor({ category: c, cursor: "" })}
                    >
                      <span className="category-icon">
                        <Icon size={22} />
                      </span>
                      <strong>{c}</strong>
                      <ArrowUpRight size={15} />
                    </Link>
                  );
                })}
              </div>
            </section>
          </>
        )}
        {!db && <Setup />}
        <section>
          <div className="section-heading library-heading">
            <div>
              <h2>{q ? "Search results" : category || "Explore resources"}</h2>
              <p className="muted">
                {db && !failed
                  ? feed.valid
                    ? resources.length + " resources on this page"
                    : count + " published resource" + (count === 1 ? "" : "s")
                  : "Study notes, documents and research"}
              </p>
            </div>
            <div className="view-toggle">
              <Link
                aria-label="Grid view"
                className={view !== "list" ? "active" : ""}
                href={urlFor({ view: "grid" })}
              >
                <Grid2X2 size={19} />
              </Link>
              <Link
                aria-label="List view"
                className={view === "list" ? "active" : ""}
                href={urlFor({ view: "list" })}
              >
                <List size={20} />
              </Link>
            </div>
          </div>
          <form className="filters" action="/explore">
            <div className="filter-search">
              <Search size={18} />
              <input
                name="q"
                defaultValue={q}
                placeholder="Search the library"
                aria-label="Search library"
              />
            </div>
            <select
              aria-label="Category"
              name="category"
              defaultValue={category}
            >
              <option value="">All subjects</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select aria-label="File format" name="type" defaultValue={type}>
              <option value="">All file types</option>
              {formats.map((t) => (
                <option value={t} key={t}>
                  {t.toUpperCase()}
                </option>
              ))}
            </select>
            <select aria-label="Sort" name="sort" defaultValue={sort}>
              <option value="latest">Latest uploads</option>
              <option value="downloads">Most downloaded</option>
              <option value="likes">Most liked</option>
              <option value="views">Most viewed</option>
            </select>
            <input
              className="filter-extra"
              name="semester"
              defaultValue={semester}
              placeholder="Semester"
              aria-label="Semester"
            />
            <input
              className="filter-extra"
              name="language"
              defaultValue={lang}
              placeholder="Language"
              aria-label="Language"
            />
            <input name="view" type="hidden" value={view} />
            <button className="button primary">
              <Filter size={16} /> Apply
            </button>
            {(q || category || type || lang || semester) && (
              <Link className="button quiet" href="/explore">
                Clear
              </Link>
            )}
          </form>
          {failed ? (
            <ErrorBox />
          ) : (
            <Cards
              verified={verified}
              resources={resources}
              list={view === "list"}
            />
          )}
          <Pager nav={nav} href={(cursor) => urlFor({ cursor })} />
        </section>
      </>
    );
  } else if (route === "resources" && id && path.length <= 3) {
    if (!db) notFound();
    const { data: r } = await db
      .from("resources")
      .select(resourceSelect)
      .eq("id", id)
      .maybeSingle();
    if (!r) notFound();
    const resource = r as unknown as Resource;
    const own = uid === resource.user_id;
    if (sub === "edit") {
      if (!own) notFound();
      body = (
        <>
          <Heading
            title="Edit resource"
            description="Update the information attached to your resource."
          />
          <UploadForm userId={uid} resource={resource} />
        </>
      );
    } else if (sub) {
      notFound();
    } else {
      const [commentResult, savedResult, likedResult] = await Promise.all([
        windowFor().apply(
          db
            .from("comments")
            .select(commentFields, { count: "exact" })
            .eq("resource_id", id),
        ),
        user
          ? db
              .from("bookmarks")
              .select("resource_id")
              .eq("resource_id", id)
              .eq("user_id", uid)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        user
          ? db
              .from("likes")
              .select("resource_id")
              .eq("resource_id", id)
              .eq("user_id", uid)
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      body = (
        <>
          <Link href="/explore" className="back-link">
            ← Back to resources
          </Link>
          <div className="detail-layout">
            <div>
              {verified ? (
                <Reader
                  key={id}
                  id={id}
                  type={resource.file_type}
                  owner={own}
                  ready={resource.has_preview}
                />
              ) : (
                <div className="panel guest-preview">
                  <Thumbnail
                    id={id}
                    type={resource.file_type}
                    ready={resource.has_preview}
                  />
                  <Link
                    className="button primary"
                    href={"/login?next=/resources/" + id}
                  >
                    Sign in for full access
                  </Link>
                </div>
              )}
              <article className="panel detail">
                <div className="inline">
                  <FileIcon type={resource.file_type} />
                  <span className="format">
                    {resource.file_type.toUpperCase()}
                  </span>
                  <span className="muted">{size(resource.file_size)}</span>
                </div>
                <p className="eyebrow">{resource.category}</p>
                <h1>{resource.title}</h1>
                <p className="detail-description">{resource.description}</p>
                <ResourceStats
                  key={id}
                  id={id}
                  verified={verified}
                  own={own}
                  initial={resource.view_count}
                  downloads={resource.download_count}
                  likes={resource.like_count}
                />
                <div className="tags">
                  {resource.tags?.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
                <ResourceActions
                  resource={resource}
                  signedIn={verified}
                  own={own}
                  saved={!!savedResult.data}
                  liked={!!likedResult.data}
                />
              </article>
              {commentResult.error ? (
                <ErrorBox />
              ) : (
                <Comments
                  total={commentResult.count ?? 0}
                  key={
                    id +
                    "-" +
                    commentResult.count +
                    "-" +
                    commentResult.data?.[0]?.id
                  }
                  resourceId={id}
                  comments={(commentResult.data || []) as unknown as Comment[]}
                  userId={verified ? uid : undefined}
                />
              )}
            </div>
            <aside className="detail-side">
              <section className="panel">
                <h3>Download resource</h3>
                <p className="muted break">{resource.file_name}</p>
                <a
                  href={
                    verified
                      ? "/api/files/" + id
                      : "/login?next=" + encodeURIComponent("/resources/" + id)
                  }
                  className="button primary wide"
                >
                  <Download size={18} />
                  {verified ? "Download file" : "Sign in to download"}
                </a>
                <p className="hint">
                  <Lock size={14} /> Verified accounts only
                </p>
              </section>
              <section className="panel">
                <h3>Shared by</h3>
                {resource.profiles && (
                  <>
                    <Link
                      className="author"
                      href={"/profile/" + resource.profiles.username}
                    >
                      <Avatar profile={resource.profiles} size={40} />
                      <strong>
                        {resource.profiles.full_name ||
                          resource.profiles.username}
                      </strong>
                    </Link>
                    {!own && (
                      <Link
                        className="button secondary wide"
                        href={"/messages?to=" + resource.profiles.username}
                      >
                        <MessageSquare size={16} /> Message contributor
                      </Link>
                    )}
                  </>
                )}
                <p className="muted">{date(resource.created_at)}</p>
              </section>
              <section className="panel">
                <h3>Resource details</h3>
                <dl>
                  {[
                    ["Subject", resource.subject],
                    ["Course", resource.course],
                    ["Semester", resource.semester],
                    ["University", resource.university],
                    ["Language", resource.language],
                  ]
                    .filter((x) => x[1])
                    .map(([label, val]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{val}</dd>
                      </div>
                    ))}
                </dl>
              </section>
            </aside>
          </div>
        </>
      );
    }
  } else if (route === "upload") {
    body = (
      <>
        <Heading
          title="Share a resource"
          description="Upload a document or image to help others learn."
        />
        <div className="narrow">
          {verified ? (
            <UploadForm userId={uid} />
          ) : (
            <div className="status warning">
              Verify your email address before uploading.
            </div>
          )}
        </div>
      </>
    );
  } else if (route === "profile" && id) {
    if (!db) notFound();
    const profilePage = windowFor(str(query.cursor));
    const { data: p, error } = await db
      .from("profiles")
      .select("id,username,avatar_path,bio,institution,education,full_name")
      .eq("username", id)
      .maybeSingle();
    if (error) throw new Error("Unable to load profile");
    if (!p) notFound();
    const other = p as Profile;
    const [posts, postTotal, followers, following, relation] =
      await Promise.all([
        profilePage.apply(
          db
            .from("resources")
            .select(fields, { count: "exact" })
            .eq("published", true)
            .eq("user_id", other.id),
        ),
        profilePage.valid
          ? db
              .from("resources")
              .select("id", { count: "exact", head: true })
              .eq("published", true)
              .eq("user_id", other.id)
          : null,
        db
          .from("follows")
          .select("*", { count: "exact", head: true })
          .eq("following_id", other.id),
        db
          .from("follows")
          .select("*", { count: "exact", head: true })
          .eq("follower_id", other.id),
        uid
          ? db
              .from("follows")
              .select("following_id")
              .eq("follower_id", uid)
              .eq("following_id", other.id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
    const postPage = profilePage.read(posts.data, posts.count);
    body = (
      <>
        <section className="member">
          <Portrait profile={other} />
          <div>
            <h1>{other.full_name || other.username}</h1>
            <small>@{other.username}</small>
            <ProfileStats
              id={other.id}
              uploads={postTotal?.count ?? posts.count}
              followers={followers.count}
              following={following.count}
            />
            <p>{other.bio}</p>
            <small>
              {[other.institution, other.education].filter(Boolean).join(" · ")}
            </small>
            <div className="action-row">
              {uid === other.id ? (
                <Link className="button secondary" href="/settings">
                  Edit profile
                </Link>
              ) : (
                <>
                  <Follow
                    key={other.id}
                    me={uid}
                    target={other.id}
                    following={!!relation.data}
                    count={followers.count || 0}
                  />
                  <Link
                    className="button secondary"
                    href={"/messages?to=" + other.username}
                  >
                    <MessageSquare size={16} /> Message
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>
        <div className="section-heading">
          <h2 id="uploads">Uploads</h2>
        </div>
        {posts.error ? (
          <ErrorBox />
        ) : (
          <Cards
            posts
            verified={verified}
            resources={postPage.rows as unknown as Resource[]}
          />
        )}
        <Pager
          nav={postPage}
          href={(c) => "?cursor=" + encodeURIComponent(c) + "#uploads"}
        />
      </>
    );
  } else if (route === "settings") {
    const [{ profile }, info] = await Promise.all([
      workspace,
      db!.from("account_details").select("*").eq("user_id", uid).maybeSingle(),
    ]);
    body = profile ? (
      <SettingsPanel
        profile={profile}
        email={user?.email || ""}
        personal={info.data || {}}
      />
    ) : (
      <ErrorBox />
    );
  } else if (route === "contact") {
    body = <Contact />;
  } else if (["my-uploads", "saved", "history", "dashboard"].includes(route)) {
    let nav = { prev: "", next: "" };
    let result: Resource[] = [],
      failed = false;
    if (db) {
      if (route === "saved" || route === "history") {
        const win = windowFor(str(query.cursor), "created_at", "resource_id");
        const r = await win.apply(
          db
            .from(route === "saved" ? "bookmarks" : "downloads")
            .select(
              "resource_id,created_at,resources!inner(" + cardSelect + ")",
              { count: "exact" },
            )
            .eq("user_id", uid),
        );
        const items = win.read(r.data, r.count);
        nav = items;
        result = items.rows.flatMap((x) => {
          const row = x as unknown as {
            resources: Resource | Resource[] | null;
          };
          return row.resources
            ? Array.isArray(row.resources)
              ? row.resources
              : [row.resources]
            : [];
        });
        failed = !!r.error;
      } else {
        const win = windowFor(str(query.cursor));
        const r = await win.apply(
          db
            .from("resources")
            .select(cardSelect, { count: "exact" })
            .eq("user_id", uid),
        );
        const items = win.read(r.data, r.count);
        nav = items;
        result = items.rows as unknown as Resource[];
        failed = !!r.error;
      }
    }
    body = (
      <>
        <Heading
          title={
            route === "saved"
              ? "Saved resources"
              : route === "history"
                ? "Download history"
                : route === "dashboard"
                  ? "Your dashboard"
                  : "My uploads"
          }
          description={
            route === "saved"
              ? "Your personal learning library."
              : route === "history"
                ? "Files you have downloaded."
                : "Manage the resources you contribute."
          }
        >
          {["my-uploads", "dashboard"].includes(route) && (
            <Link className="button primary" href="/upload">
              <UploadCloud size={17} /> Upload resource
            </Link>
          )}
        </Heading>
        {failed ? (
          <ErrorBox />
        ) : (
          <>
            <Cards verified={verified} resources={result} />
            <Pager nav={nav} />
          </>
        )}
      </>
    );
  } else if (route === "messages") {
    if (!db || !user) notFound();
    const to = str(query.to);
    const [{ data: chats, error }, { data: other }] = await Promise.all([
      db.rpc("chat_page"),
      to
        ? db
            .from("profiles")
            .select("id,username,full_name,avatar_path")
            .eq("username", to)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    const target = other && other.id !== uid ? (other as Profile) : null;
    const thread = target
      ? await windowFor().apply(
          db
            .from("messages")
            .select(messageFields)
            .or("sender_id.eq." + target.id + ",recipient_id.eq." + target.id),
        )
      : null;
    body =
      error || thread?.error ? (
        <ErrorBox />
      ) : (
        <Inbox
          key={to}
          me={uid}
          initial={chats ?? []}
          target={target}
          thread={((thread?.data || []) as Message[]).reverse()}
        />
      );
  } else if (route === "notifications") {
    const win = windowFor(str(query.cursor));
    const notices = await win.apply(
      db!
        .from("notifications")
        .select("id,message,created_at,is_read,resource_id", { count: "exact" })
        .eq("user_id", uid),
    );
    const error = notices.error,
      noticePage = win.read(notices.data, notices.count),
      data = noticePage.rows;
    body = (
      <>
        <Heading
          title="Notifications"
          description="Updates from your EduShare activity."
        />
        <section className="panel">
          {error ? (
            <ErrorBox />
          ) : data?.length ? (
            data.map((n) => (
              <div className="notification" key={n.id}>
                <Bell size={20} />
                <div>
                  <strong>{n.message}</strong>
                  <small className="muted">{date(n.created_at)}</small>
                  {n.resource_id && (
                    <Link
                      className="accent"
                      href={"/resources/" + n.resource_id}
                    >
                      Open resource
                    </Link>
                  )}
                </div>
                {!n.is_read && <MarkRead id={n.id} />}
              </div>
            ))
          ) : (
            <NoData text="You're all caught up." />
          )}
        </section>
        <Pager nav={noticePage} />
      </>
    );
  } else if (route === "admin") {
    const { admin } = await workspace;
    if (!admin || !db) notFound();
    const { data, error } = await db
      .from("reports")
      .select("*")
      .eq("status", "pending")
      .order("created_at", { ascending: false });
    const feedback = await db
      .from("feedback")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    body = (
      <>
        <section className="panel">
          <h2>Contact inbox</h2>
          {feedback.error ? (
            <ErrorBox />
          ) : (
            feedback.data?.map((f) => (
              <article key={f.id} className="feedback-item">
                <strong>
                  {f.kind} · {f.name}
                </strong>{" "}
                <a
                  className="accent"
                  href={"mailto:" + encodeURIComponent(f.email)}
                >
                  {f.email}
                </a>
                <p>{f.body}</p>
              </article>
            ))
          )}
        </section>
        <Heading
          title="Moderation"
          description="Review reports and remove inappropriate resources."
        />
        <section className="panel">
          {error ? (
            <ErrorBox />
          ) : data?.length ? (
            data.map((r) => (
              <article key={r.id} className="notification">
                <div>
                  <strong>{r.reason}</strong>
                  <small className="muted">{date(r.created_at)}</small>
                  {r.resource_id && (
                    <Link
                      href={"/resources/" + r.resource_id}
                      className="accent"
                    >
                      View resource
                    </Link>
                  )}
                </div>
                <Moderate id={r.id} resourceId={r.resource_id} />
              </article>
            ))
          ) : (
            <NoData text="No pending reports." />
          )}
        </section>
      </>
    );
  } else if (route === "about" || route === "policy") {
    body = (
      <>
        <Heading
          title={
            route === "about"
              ? "About EduShare"
              : "Community, privacy & copyright"
          }
        />
        <section className="panel prose">
          <p>
            EduShare helps students, teachers and researchers discover and share
            study materials.
          </p>
          <h2>Share responsibly</h2>
          <p>
            Only upload material you created or have permission to distribute.
            Do not include private personal information or harmful files. Report
            content that violates these guidelines.
          </p>
          <h2>Privacy</h2>
          <p>
            Uploaders can see the accounts that open their resource pages or
            request downloads. Likes are visible to verified members. Follower
            and following lists are public. Public profiles and resource
            descriptions can be seen by anyone. Account emails are private.
            Private messages are accessible only to their participants. Avoid
            sharing confidential information in public posts.
          </p>
          <h2>Reporting</h2>
          <p>
            Use the Report button on a resource to notify moderators of
            inappropriate content or copyright concerns.
          </p>
        </section>
      </>
    );
  } else {
    notFound();
  }
  const { admin, profile } = await workspace;
  return (
    <Shell
      profile={profile as Profile | null}
      signedIn={signedIn}
      admin={admin}
    >
      {body}
    </Shell>
  );
}
