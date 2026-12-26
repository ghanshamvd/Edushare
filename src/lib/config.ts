export const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
export const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "";
export const configured =
  /^https?:\/\//.test(url) &&
  !url.includes("YOUR-") &&
  key.length > 20 &&
  !key.includes("YOUR-");
