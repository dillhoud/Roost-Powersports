import "server-only";
import { createHmac } from "node:crypto";
import { signaturesMatch } from "./passwords";

/** Signed links in alert emails that pause one saved search without signing in. */
const key = () => `roost-alerts:${process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD}`;
export const alertSig = (searchId: string) => createHmac("sha256", key()).update(searchId).digest("base64url").slice(0, 32);
export const verifyAlertLink = (searchId: string, sig: string) => Boolean(searchId && sig) && signaturesMatch(alertSig(searchId), sig);
