import "server-only";
import { Prisma } from "@prisma/client";
import { hasDb, prisma } from "./db";

/**
 * Records an important action (who did what to which record). Never pass passwords, tokens or
 * buyer contact details in `details`. Logging failures never block the action itself.
 */
export async function audit(actor: string, action: string, target: { type?: string; id?: string; dealerId?: string | null; details?: Record<string, unknown> } = {}) {
  if (!hasDb) return;
  try {
    await prisma.auditLog.create({
      data: {
        actor: actor.slice(0, 200),
        action,
        targetType: target.type ?? "",
        targetId: target.id ?? "",
        dealerId: target.dealerId ?? null,
        details: (target.details ?? {}) as Prisma.InputJsonValue,
      },
    });
  } catch (e) {
    console.error("[audit] failed", action, e);
  }
}
