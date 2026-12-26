import { NextResponse } from "next/server";
import { server } from "@/lib/server";
import { safeNext } from "@/lib/model";
import type { EmailOtpType } from "@supabase/supabase-js";
export async function GET(req: Request) {
  const u = new URL(req.url),
    db = await server(),
    hash = u.searchParams.get("token_hash"),
    type = u.searchParams.get("type");
  if (
    db &&
    hash &&
    type &&
    [
      "email",
      "signup",
      "recovery",
      "invite",
      "email_change",
      "magiclink",
    ].includes(type)
  ) {
    const { error } = await db.auth.verifyOtp({
      token_hash: hash,
      type: type as EmailOtpType,
    });
    if (!error)
      return NextResponse.redirect(
        new URL(safeNext(u.searchParams.get("next")), u.origin),
      );
  }
  return NextResponse.redirect(
    new URL("/login?error=Verification+link+expired+or+invalid", u.origin),
  );
}
