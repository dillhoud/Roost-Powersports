import { NextResponse } from "next/server";
import { recordEvent } from "@/lib/analytics";
import { CLIENT_EVENTS, type EventName } from "@/lib/analytics-events";
import { throttled } from "@/lib/throttle";
import { hasDb, prisma } from "@/lib/db";

/** Browser usage events (sent with navigator.sendBeacon). Unknown names and oversized bodies are dropped. */
export async function POST(req: Request) {
  const text = await req.text();
  if (text.length > 4000) return new NextResponse(null, { status: 413 });
  let body: { name?: string; path?: string; listingId?: string; dealerId?: string; session?: string; props?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  if (!CLIENT_EVENTS.includes(body.name as EventName)) return new NextResponse(null, { status: 400 });
  if (!hasDb) return new NextResponse(null, { status: 204 });
  if (await throttled("events", 300)) return new NextResponse(null, { status: 429 });
  // The dealer an event counts for is decided here, never by the browser: from the listing when
  // there is one, otherwise only if that dealer exists (showroom views). Dealers see these counts.
  const listingId = typeof body.listingId === "string" ? body.listingId.slice(0, 40) : null;
  let dealerId: string | null = null;
  if (listingId) {
    const l = await prisma.listing.findUnique({ where: { id: listingId }, select: { dealerId: true } }).catch(() => null);
    if (!l) return new NextResponse(null, { status: 204 });
    dealerId = l.dealerId;
  } else if (typeof body.dealerId === "string") {
    dealerId = (await prisma.dealer.findUnique({ where: { id: body.dealerId.slice(0, 40) }, select: { id: true } }).catch(() => null))?.id ?? null;
  }
  const props = body.props && typeof body.props === "object" && !Array.isArray(body.props) ? (body.props as Record<string, string | number | boolean | string[]>) : {};
  await recordEvent(body.name as EventName, {
    path: typeof body.path === "string" ? body.path : "",
    listingId,
    dealerId,
    session: typeof body.session === "string" ? body.session : "",
    props,
  });
  return new NextResponse(null, { status: 204 });
}
