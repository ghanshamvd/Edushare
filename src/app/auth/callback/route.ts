import { NextResponse } from "next/server";
import { server } from "@/lib/server";
import { safeNext } from "@/lib/model";
export async function GET(req: Request) {
  const u = new URL(req.url),
    db = await server(),
    code = u.searchParams.get("code");
  if (db && code) {
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error)
      return NextResponse.redirect(
        new URL(safeNext(u.searchParams.get("next")), u.origin),
      );
  }
  return NextResponse.redirect(
    new URL("/login?error=Unable+to+verify+session", u.origin),
  );
}
