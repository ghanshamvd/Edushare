"use client";
import { useRouter } from "next/navigation";
const getClient = async () => (await import("@/lib/browser")).browser();
export function MarkRead({ id }: { id: string }) {
  const router = useRouter();
  return (
    <button
      className="button quiet"
      onClick={async () => {
        const { error } = await (
          await getClient()
        )
          .from("notifications")
          .update({ is_read: true })
          .eq("id", id);
        if (error) alert(error.message);
        else router.refresh();
      }}
    >
      Mark read
    </button>
  );
}
export function Moderate({
  id,
  resourceId,
}: {
  id: string;
  resourceId: string | null;
}) {
  const router = useRouter();
  async function resolve(remove: boolean) {
    if (
      !confirm(
        remove ? "Remove the reported resource?" : "Mark this report reviewed?",
      )
    )
      return;
    const db = await getClient();
    const { error } = await db.rpc("moderate_report", {
      report_id: id,
      remove_resource: remove,
    });
    if (error) alert(error.message);
    else router.refresh();
  }
  return (
    <div className="inline">
      <button className="button secondary" onClick={() => resolve(false)}>
        Dismiss
      </button>
      {resourceId && (
        <button className="button danger" onClick={() => resolve(true)}>
          Remove
        </button>
      )}
    </div>
  );
}
