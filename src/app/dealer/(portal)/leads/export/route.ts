import { currentMember } from "@/lib/dealer-auth";
import { can } from "@/lib/dealer-roles";
import { prisma } from "@/lib/db";
import { csvSafeCell } from "@/lib/csv";
import { leadSourceLabel } from "@/lib/lead-source";
import { parseRange, rangeStart } from "@/lib/analytics-range";

const STATUSES = ["new", "contacted", "in_progress", "sold", "closed", "spam"] as const;

/** The signed-in dealership's leads as a CSV (optionally one status and/or a date range). Lead viewers only. */
export async function GET(req: Request) {
  const m = await currentMember();
  if (!m) return new Response("Please log in.", { status: 401 });
  if (!can(m.role, "view_leads")) return new Response("Your role can't see leads.", { status: 403 });
  const url = new URL(req.url);
  const status = STATUSES.find((s) => s === url.searchParams.get("status"));
  const since = url.searchParams.get("range") ? rangeStart(parseRange(url.searchParams.get("range") ?? undefined)) : null;
  const leads = await prisma.lead.findMany({
    where: { dealerId: m.dealer.id, ...(status ? { status } : {}), ...(since ? { createdAt: { gte: since } } : {}) },
    include: { listing: { select: { year: true, make: true, model: true, trim: true, stockNumber: true, category: true } } },
    orderBy: { createdAt: "desc" },
    take: 10_000,
  });
  const header = ["Received", "Status", "First response", "Name", "Email", "Phone", "Prefers", "Best time", "Unit", "Stock #", "Type", "Source", "Wants financing", "Trade-in", "Message", "Notes"];
  const rows = leads.map((l) => [
    l.createdAt.toISOString(),
    l.status,
    l.respondedAt?.toISOString() ?? "",
    l.name,
    l.email,
    l.phone,
    l.preferredContact,
    l.bestTime,
    l.listing ? `${l.listing.year} ${l.listing.make} ${l.listing.model} ${l.listing.trim}`.trim() : "",
    l.listing?.stockNumber ?? "",
    l.listing?.category ?? "",
    leadSourceLabel(l.source),
    l.wantsFinancing ? "yes" : "no",
    l.tradeIn || (l.wantsTradeIn ? "yes" : ""),
    l.message,
    l.notes,
  ]);
  const body = "\uFEFF" + [header, ...rows].map((r) => r.map((c) => csvSafeCell(c)).join(",")).join("\r\n") + "\r\n";
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="roost-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
