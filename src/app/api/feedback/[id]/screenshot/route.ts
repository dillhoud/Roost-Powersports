import { isAdmin } from "@/lib/auth";
import { currentMember } from "@/lib/dealer-auth";
import { can } from "@/lib/dealer-roles";
import { hasDb, prisma } from "@/lib/db";
import { canSeeRequest } from "@/lib/support";

/**
 * A feedback screenshot, only for Roost admins and the people at that dealership who can see
 * the request. Everyone else gets the same 404, so ids can't be probed.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!hasDb) return notFound();
  const req = await prisma.supportRequest.findUnique({ where: { id }, select: { dealerId: true, actor: true, attachment: { select: { mime: true, data: true } } } });
  if (!req?.attachment) return notFound();
  let allowed = await isAdmin();
  if (!allowed) {
    const m = await currentMember();
    allowed = Boolean(m && canSeeRequest(req, { dealerId: m.dealer.id, email: m.email, seesAll: can(m.role, "manage_staff") }));
  }
  if (!allowed) return notFound();
  return new Response(req.attachment.data, {
    headers: {
      "Content-Type": req.attachment.mime,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
      "Content-Disposition": "inline",
    },
  });
}
