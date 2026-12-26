import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { url, key, configured } from "./config";
export const server = cache(async () => {
  if (!configured) return null;
  const jar = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        try {
          values.forEach(({ name, value, options }) =>
            jar.set(name, value, options),
          );
        } catch {
          /* middleware refreshes sessions */
        }
      },
    },
  });
});
export const session = cache(async () => {
  const db = await server();
  if (
    !db ||
    !(await cookies())
      .getAll()
      .some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"))
  )
    return { db, user: null };
  const {
    data: { user },
  } = await db.auth.getUser();
  return { db, user };
});
