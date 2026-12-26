import { NextResponse } from "next/server";
import { session } from "@/lib/server";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params,
    { db, user } = await session(),
    u = new URL(req.url);
  if (!db || !user)
    return NextResponse.redirect(
      new URL(
        "/login?next=" + encodeURIComponent("/resources/" + id),
        u.origin,
      ),
    );
  if (!user.email_confirmed_at)
    return NextResponse.json(
      { error: "Verify your email first." },
      { status: 403 },
    );
  const { data: r } = await db
    .from("resources")
    .select("file_path,file_name,file_type")
    .eq("id", id)
    .eq("published", true)
    .maybeSingle();
  if (!r)
    return NextResponse.json({ error: "Resource not found" }, { status: 404 });
  const preview = u.searchParams.get("preview") === "1";
  const { data, error } = await db.storage
    .from("resource-files")
    .createSignedUrl(
      r.file_path,
      120,
      preview ? {} : { download: r.file_name },
    );
  if (error || !data)
    return NextResponse.json(
      { error: "File is not available" },
      { status: 404 },
    );
  if (!preview) await db.rpc("record_download", { rid: id });
  return NextResponse.redirect(data.signedUrl, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
