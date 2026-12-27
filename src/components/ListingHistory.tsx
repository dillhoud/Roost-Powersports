import type { ListingEvent, ListingStatus } from "@prisma/client";
import { STATUS_LABEL } from "@/lib/listing-status";

const ACTION: Record<string, string> = {
  created: "Created",
  edited: "Edited",
  published: "Published",
  submitted: "Submitted for review",
  approved: "Approved by Roost",
  rejected: "Rejected by Roost",
  status: "Status changed",
  hidden: "Hidden by Roost",
  unhidden: "Shown again by Roost",
};
const ACTOR: Record<string, string> = { dealer: "Dealer", admin: "Roost", import: "Spreadsheet" };
const label = (s: string) => STATUS_LABEL[s as ListingStatus] ?? s;

/** A listing's history, newest first. Used on the dealer edit page and the admin listing page. */
export function History({ events }: { events: ListingEvent[] }) {
  return (
    <ol className="mt-3 space-y-2 text-sm">
      {events.map((e) => (
        <li key={e.id} className="flex flex-wrap gap-x-3 border-b border-carbon-800 pb-2 last:border-0">
          <time className="w-32 shrink-0 tabular-nums text-zinc-500" dateTime={e.createdAt.toISOString()}>
            {e.createdAt.toISOString().slice(0, 16).replace("T", " ")}
          </time>
          <span className="text-zinc-200">
            {ACTION[e.action] ?? e.action}
            {e.fromStatus && e.toStatus && e.fromStatus !== e.toStatus && (
              <span className="text-zinc-500"> · {label(e.fromStatus)} → {label(e.toStatus)}</span>
            )}
            {!e.fromStatus && e.toStatus && <span className="text-zinc-500"> · {label(e.toStatus)}</span>}
            <span className="text-zinc-500"> · {ACTOR[e.actor] ?? e.actor}</span>
            {e.note && <span className="block text-xs text-zinc-400">{e.note}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
