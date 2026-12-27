/** A dealership's account lifecycle, set by Roost admins. Pure: used by pages, actions and tests. */
export const DEALER_STATUSES = [
  { id: "invited", label: "Invited", explain: "Invitation sent; they haven't set a password yet." },
  { id: "pending", label: "Pending", explain: "Waiting for Roost to approve. Can't log in." },
  { id: "approved", label: "Approved", explain: "Approved and can log in." },
  { id: "beta", label: "Beta", explain: "In the closed beta. Full access." },
  { id: "active", label: "Active", explain: "Full access." },
  { id: "inactive", label: "Inactive", explain: "Switched off. Can't log in; listings hidden." },
  { id: "suspended", label: "Suspended", explain: "Blocked by Roost. Can't log in; listings hidden." },
  { id: "rejected", label: "Rejected", explain: "Not accepted into the beta. Can't log in." },
] as const;
export type DealerStatusId = (typeof DEALER_STATUSES)[number]["id"];

export const isDealerStatus = (s: unknown): s is DealerStatusId => DEALER_STATUSES.some((x) => x.id === s);
export const dealerStatusLabel = (s: string) => DEALER_STATUSES.find((x) => x.id === s)?.label ?? s;

/** Statuses whose people can use the portal and whose listings can be public. */
const ACCESS: readonly DealerStatusId[] = ["approved", "beta", "active"];
export const statusHasAccess = (s: string) => (ACCESS as readonly string[]).includes(s);

/** What a person sees when their dealership's status stops them logging in. */
export function loginBlockedMessage(s: string): string | null {
  if (statusHasAccess(s)) return null;
  if (s === "invited") return "Finish setting up your account with the invitation link we emailed you, or ask Roost to send a new one.";
  if (s === "pending") return "Your dealership is waiting for approval. We'll email you when it's ready.";
  if (s === "suspended") return "This dealership's account is suspended. Contact Roost.";
  if (s === "rejected") return "This dealership wasn't accepted into the Roost beta. Contact Roost if you think that's a mistake.";
  return "This dealership's account is switched off. Contact Roost.";
}
