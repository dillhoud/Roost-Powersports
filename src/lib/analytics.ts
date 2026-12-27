import "server-only";
import { hasDb, prisma } from "./db";
import type { EventName } from "./analytics-events";

export interface EventData {
  path?: string;
  listingId?: string | null;
  dealerId?: string | null;
  session?: string;
  props?: Record<string, string | number | boolean | string[]>;
}

/** Records one usage event. Never throws: counting must not break a page or a form. */
export async function recordEvent(name: EventName, d: EventData = {}) {
  if (!hasDb) return;
  await prisma.analyticsEvent
    .create({
      data: {
        name,
        path: (d.path ?? "").slice(0, 300),
        listingId: d.listingId?.slice(0, 40) || null,
        dealerId: d.dealerId?.slice(0, 40) || null,
        session: (d.session ?? "").slice(0, 40),
        props: d.props ?? {},
      },
    })
    .catch((e) => console.error("Analytics write failed", e));
}
