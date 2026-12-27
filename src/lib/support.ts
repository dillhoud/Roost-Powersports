/** Dealer feedback and help requests from the portal. Pure: shared by forms, actions, admin and tests. */

export const SUPPORT_KINDS = [
  { id: "bug", label: "Report a problem", placeholder: "What did you do, what happened, and what did you expect? Which unit or page?" },
  { id: "feature", label: "Request a feature", placeholder: "What would make Roost more useful for your dealership?" },
  { id: "feedback", label: "Suggest an improvement", placeholder: "Something that works but could be better, or is confusing." },
  { id: "help", label: "Ask for help", placeholder: "What are you trying to do, and what's getting in the way?" },
  { id: "call", label: "Request an onboarding call", placeholder: "Anything you'd like us to cover? (optional)" },
] as const;
export type SupportKind = (typeof SUPPORT_KINDS)[number]["id"];
export const supportKind = (v: unknown): SupportKind | null => SUPPORT_KINDS.find((k) => k.id === v)?.id ?? null;
export const supportLabel = (v: string) => SUPPORT_KINDS.find((k) => k.id === v)?.label ?? v;

export const FEEDBACK_STATUSES = [
  { id: "new", label: "New", dealer: "Received" },
  { id: "reviewing", label: "Reviewing", dealer: "Being reviewed" },
  { id: "planned", label: "Planned", dealer: "Planned" },
  { id: "in_progress", label: "In progress", dealer: "In progress" },
  { id: "completed", label: "Completed", dealer: "Done" },
  { id: "declined", label: "Declined", dealer: "Not planned" },
] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number]["id"];
export const OPEN_STATUSES: FeedbackStatus[] = ["new", "reviewing", "planned", "in_progress"];
export const isFeedbackStatus = (v: unknown): v is FeedbackStatus => FEEDBACK_STATUSES.some((s) => s.id === v);
export const statusLabel = (v: string, forDealer = false) => {
  const s = FEEDBACK_STATUSES.find((x) => x.id === v);
  return s ? (forDealer ? s.dealer : s.label) : v;
};

export const FEEDBACK_CATEGORIES = [
  { id: "bug", label: "Bug" },
  { id: "data", label: "Data problem" },
  { id: "question", label: "Dealer question" },
  { id: "feature", label: "Feature request" },
  { id: "content", label: "Content correction" },
  { id: "account", label: "Account problem" },
] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number]["id"];
export const isCategory = (v: unknown): v is FeedbackCategory => FEEDBACK_CATEGORIES.some((c) => c.id === v);
export const categoryLabel = (v: string) => FEEDBACK_CATEGORIES.find((c) => c.id === v)?.label ?? "Uncategorised";

/** Starting category from what the dealer picked; Roost re-files it in triage. */
export function defaultCategory(kind: SupportKind): FeedbackCategory {
  return kind === "bug" ? "bug" : kind === "feature" || kind === "feedback" ? "feature" : "question";
}

export const PRIORITIES = [
  { id: "urgent", label: "Urgent", rank: 0 },
  { id: "high", label: "High", rank: 1 },
  { id: "normal", label: "Normal", rank: 2 },
  { id: "low", label: "Low", rank: 3 },
] as const;
export type Priority = (typeof PRIORITIES)[number]["id"];
export const isPriority = (v: unknown): v is Priority => PRIORITIES.some((p) => p.id === v);
export const priorityRank = (v: string) => PRIORITIES.find((p) => p.id === v)?.rank ?? 2;

/** Parts of Roost a request can be about (the dealer can also type their own). */
export const FEATURE_AREAS = ["Inventory", "Adding or editing a unit", "Photos", "CSV upload", "Leads", "Analytics", "Showroom page", "Settings", "Team and logins", "Featured placement", "Buyer search and listings", "Other"] as const;

export interface SupportInput {
  kind: SupportKind;
  message: string;
  phone: string;
  preferredTime: string;
  page: string;
  feature: string;
  category: FeedbackCategory;
}

/** Server-side checks for the portal feedback form. */
export function readSupport(get: (k: string) => string): { error: string } | SupportInput {
  const kind = supportKind(get("kind"));
  if (!kind) return { error: "Choose what this is about." };
  const message = get("message").trim().slice(0, 5000);
  const phone = get("phone").trim().slice(0, 40);
  const preferredTime = get("preferredTime").trim().slice(0, 120);
  if (kind === "call" && !/\d{3}.*\d{4}/.test(phone)) return { error: "Add a phone number we can call." };
  if (kind !== "call" && message.length < 5) return { error: "Please write a few words." };
  const page = get("page").trim();
  const feature = get("feature").replace(/\s+/g, " ").trim().slice(0, 120);
  return { kind, message, phone, preferredTime, page: page.startsWith("/dealer") ? page.slice(0, 200) : "", feature, category: defaultCategory(kind) };
}

/**
 * Who can see a request: Roost admins, and within the dealership the person who sent it plus
 * owners and managers. Never another dealership.
 */
export function canSeeRequest(r: { dealerId: string; actor: string }, viewer: { dealerId: string; email: string; seesAll: boolean }): boolean {
  if (r.dealerId !== viewer.dealerId) return false;
  return viewer.seesAll || r.actor.toLowerCase() === viewer.email.toLowerCase();
}
