import { createBrowserClient } from "@supabase/ssr";
import { url, key, configured } from "./config";
export function browser() {
  if (!configured) throw new Error("Connect Supabase using .env.local first.");
  return createBrowserClient(url, key);
}
