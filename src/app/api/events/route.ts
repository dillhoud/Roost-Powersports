import { NextResponse } from "next/server";
import { recordEvent } from "@/lib/analytics";
import { CLIENT_EVENTS, type EventName } from "@/lib/analytics-events";
import { throttled } from "@/lib/throttle";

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
  if (await throttled("events", 300)) return new NextResponse(null, { status: 429 });
  const props = body.props && typeof body.props === "object" && !Array.isArray(body.props) ? (body.props as Record<string, string | number | boolean | string[]>) : {};
  await recordEvent(body.name as EventName, {
    path: typeof body.path === "string" ? body.path : "",
    listingId: typeof body.listingId === "string" ? body.listingId : null,
    dealerId: typeof body.dealerId === "string" ? body.dealerId : null,
    session: typeof body.session === "string" ? body.session : "",
    props,
  });
  return new NextResponse(null, { status: 204 });
}
