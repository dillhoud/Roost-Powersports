import "server-only";
import { cache } from "react";
import { hasDb, prisma } from "./db";
import { DEFAULT_DISCLAIMERS, mergeDisclaimers, type Disclaimers } from "./disclaimers";

/** Once per request. Falls back to the defaults if the database is unavailable. */
export const getDisclaimers = cache(async (): Promise<Disclaimers> => {
  if (!hasDb) return DEFAULT_DISCLAIMERS;
  try {
    const row = await prisma.setting.findUnique({ where: { key: "disclaimers" } });
    return mergeDisclaimers(row?.value);
  } catch {
    return DEFAULT_DISCLAIMERS;
  }
});
