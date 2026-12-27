import type { Instrumentation } from "next";

/**
 * Server errors are already in Vercel's logs; this also keeps a short record in the database so
 * Admin → System shows them without opening Vercel. Query strings are dropped (they can hold
 * reset or sign-in tokens). Never throws.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.DATABASE_URL) return;
  try {
    const message = (err instanceof Error ? `${err.name}: ${err.message}` : String(err)).slice(0, 1000);
    const digest = typeof err === "object" && err !== null && "digest" in err ? String((err as { digest: unknown }).digest).slice(0, 100) : "";
    const { prisma } = await import("./lib/db");
    await prisma.errorLog.create({ data: { message, digest, path: request.path.split("?")[0].slice(0, 300), kind: context.routeType } });
  } catch {
    // Logging must never cause a second failure.
  }
};
