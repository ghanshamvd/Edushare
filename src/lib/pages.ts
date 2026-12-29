export const batch = 20;
type Column = "created_at" | "download_count" | "view_count" | "like_count";
type Key = "id" | "resource_id";
type Builder<T> = {
  or(filter: string): T;
  order(column: string, opts: { ascending: boolean }): T;
  limit(n: number): T;
};
// Preserve microseconds and order UUIDs explicitly when timestamps tie.
export function windowFor(
  token = "",
  column: Column = "created_at",
  key: Key = "id",
) {
  const [direction, value, id, extra] = token.split("~");
  const valid =
    extra === undefined &&
    (direction === "next" || direction === "prev") &&
    /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id) &&
    (column === "created_at"
      ? /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(
          value,
        ) && Number.isFinite(Date.parse(value))
      : /^\d{1,10}$/.test(value) && Number(value) <= 2147483647);
  const asc = valid && direction === "prev",
    op = asc ? "gt" : "lt";
  function apply<T extends Builder<T>>(query: T): T {
    if (valid)
      query = query.or(
        `${column}.${op}.${value},and(${column}.eq.${value},${key}.${op}.${id})`,
      );
    return query
      .order(column, { ascending: asc })
      .order(key, { ascending: asc })
      .limit(batch);
  }
  function read<T>(data: T[] | null, count: number | null) {
    const rows = [...(data || [])];
    if (asc) rows.reverse();
    const at = (row: T | undefined, dir: string) => {
      if (!row) return "";
      const r = row as Record<string, unknown>;
      return [dir, r[column], r[key]].join("~");
    };
    const more = (count ?? 0) > batch;
    return {
      rows,
      prev: (asc ? more : valid) ? at(rows[0], "prev") : "",
      next: (asc ? valid : more) ? at(rows.at(-1), "next") : "",
    };
  }
  return { apply, read, valid };
}
export const messageFields =
  "id,sender_id,recipient_id,created_at,content,read_at";
export const commentFields =
  "id,user_id,parent_id,created_at,content,profiles!comments_user_id_fkey(username,full_name,avatar_path)";
export function older(row: { created_at: string; id: string }) {
  return "next~" + row.created_at + "~" + row.id;
}
