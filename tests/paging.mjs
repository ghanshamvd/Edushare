import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { createClient } from "@supabase/supabase-js";
const js = ts.transpileModule(
  readFileSync(new URL("../src/lib/pages.ts", import.meta.url), "utf8"),
  {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;
const { windowFor, older } = await import(
  "data:text/javascript;base64," + Buffer.from(js).toString("base64")
);
const row = {
  created_at: "2026-12-29T10:20:30.012345+00:00",
  id: "12345678-1234-4234-8234-123456789012",
  like_count: 10,
};
const home = windowFor().read([row], 25);
assert.equal(home.next, older(row));
const seen = [];
const db = createClient("https://local.invalid", "fake-test-key", {
  global: {
    fetch: async (url) => {
      seen.push(new URL(url).searchParams);
      return new Response("[]", { status: 200 });
    },
  },
});
for (const [token, col] of [
  [home.next, "created_at"],
  [home.next.replace("next", "prev"), "created_at"],
  [windowFor("", "like_count").read([row], 30).next, "like_count"],
]) {
  const page = windowFor(token, col);
  assert(page.valid);
  await page.apply(db.from("resources").select("id," + col));
  const params = seen.at(-1);
  assert.equal(params.get("limit"), "20");
  const prev = token.startsWith("prev"),
    op = prev ? "gt" : "lt",
    dir = prev ? "asc" : "desc";
  assert.equal(params.get("order"), col + "." + dir + ",id." + dir);
  assert.equal(
    params.get("or"),
    "(" +
      col +
      "." +
      op +
      "." +
      row[col] +
      ",and(" +
      col +
      ".eq." +
      row[col] +
      ",id." +
      op +
      "." +
      row.id +
      "))",
  );
}
assert(!windowFor("next~x,foo~" + row.id).valid);
const re = new RegExp(
  JSON.parse(readFileSync(".next/server/middleware-manifest.json")).middleware[
    "/"
  ].matchers[0].regexp,
);
for (const asset of [
  "/edu-pdf.worker.min.mjs",
  "/icon.svg",
  "/fonts/main.woff2",
  "/_next/static/a.js",
  "/_next/image",
  "/photo.jpeg",
])
  assert(!re.test(asset), asset);
for (const page of ["/messages", "/api/files/" + row.id, "/upload"])
  assert(re.test(page), page);
console.log("PASS cursor requests and compiled asset matcher");
