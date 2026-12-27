/**
 * The new-dealer setup checklist. Each step is worked out from the dealer's real data, so it
 * can't be ticked off without doing it. Pure: the server loads the facts, tests call it directly.
 */
import type { Permission } from "./dealer-roles";

export interface OnboardingState {
  dismissedAt?: string;
  /** Steps the dealer chose to skip (only the optional ones). */
  skipped?: string[];
  showroomReviewedAt?: string;
  leadsConfirmedAt?: string;
  /** Last test lead email that went out successfully */
  leadTestedAt?: string;
  /** When each step was first seen complete: lets admin see where dealers stall. */
  done?: Record<string, string>;
}

export interface OnboardingFacts {
  about: string;
  hours: unknown;
  website: string;
  publicEmail: string;
  logoUrl: string;
  phone: string;
  street: string;
  postalCode: string;
  leadEmail: string;
  leadCc: string[];
  staff: number;
  listings: number;
  /** Units that have ever been live on Roost */
  published: number;
  /** A real lead email has been delivered to the mail service at least once */
  leadEmailed?: boolean;
  state: OnboardingState;
}

export const STEPS = [
  { id: "profile", label: "Complete your profile", explain: "A short \"about\", your hours and a website or public email.", href: "/dealer/settings", perm: "business", optional: false },
  { id: "logo", label: "Upload your logo", explain: "Shown on your showroom and every listing.", href: "/dealer/settings", perm: "business", optional: false },
  { id: "contact", label: "Add your location and phone", explain: "Your street address so buyers see where you are; extra lots go under Locations.", href: "/dealer/settings", perm: "business", optional: false },
  { id: "notifications", label: "Send yourself a test lead", explain: "Check lead emails reach the right inbox before a real buyer writes.", href: "/dealer/settings", perm: "preferences", optional: false },
  { id: "staff", label: "Add your staff", explain: "Their own logins, with only what their role needs.", href: "/dealer/team", perm: "manage_staff", optional: true },
  { id: "inventory", label: "Upload your inventory", explain: "A spreadsheet from your dealer system, or add units one by one.", href: "/dealer/upload", perm: "edit_listings", optional: false },
  { id: "showroom", label: "Review your showroom", explain: "See your public page the way buyers do.", href: "", perm: null, optional: false },
  { id: "publish", label: "Publish your first listing", explain: "Finish a draft and publish it (or send it for review).", href: "/dealer/inventory?tab=drafts", perm: "edit_listings", optional: false },
] as const satisfies readonly { id: string; label: string; explain: string; href: string; perm: Permission | null; optional: boolean }[];
export type StepId = (typeof STEPS)[number]["id"];

const hasHours = (h: unknown) => Array.isArray(h) && h.some(Boolean);

export function stepDone(id: StepId, f: OnboardingFacts): boolean {
  switch (id) {
    case "profile": return f.about.trim().length >= 40 && hasHours(f.hours) && Boolean(f.website || f.publicEmail);
    case "logo": return Boolean(f.logoUrl);
    case "contact": return Boolean(f.phone.trim() && f.street.trim() && f.postalCode.trim());
    case "notifications": return Boolean(f.state.leadTestedAt || f.leadEmailed);
    case "staff": return f.staff > 0 || Boolean(f.state.skipped?.includes("staff"));
    case "inventory": return f.listings > 0;
    case "showroom": return Boolean(f.state.showroomReviewedAt);
    case "publish": return f.published > 0;
  }
}

export function onboardingProgress(f: OnboardingFacts) {
  const steps = STEPS.map((s) => ({ ...s, done: stepDone(s.id, f), skipped: Boolean(f.state.skipped?.includes(s.id)) }));
  const done = steps.filter((s) => s.done).length;
  return {
    steps,
    done,
    total: steps.length,
    percent: Math.round((done / steps.length) * 100),
    complete: done === steps.length,
    next: steps.find((s) => !s.done) ?? null,
    dismissed: Boolean(f.state.dismissedAt),
  };
}

/** Steps newly complete since last recorded, stamped with `now` (for the "done" timeline). */
export function newlyDone(f: OnboardingFacts, now: Date): Record<string, string> | null {
  const prev = f.state.done ?? {};
  const add = STEPS.filter((s) => stepDone(s.id, f) && !prev[s.id]).map((s) => s.id);
  if (!add.length) return null;
  return { ...prev, ...Object.fromEntries(add.map((id) => [id, now.toISOString()])) };
}

/** Why each step matters, for the "recommended next" line. */
export const NEXT_WHY: Record<StepId, string> = {
  profile: "Buyers compare dealers, and a complete profile earns more enquiries.",
  logo: "Your logo shows on every listing, so buyers recognise you.",
  contact: "Search by distance needs your address.",
  notifications: "So you know the first real lead won't land in a spam folder.",
  staff: "Your team can answer leads without sharing your password.",
  inventory: "Nothing shows to buyers until your units are on Roost.",
  showroom: "Check your public page reads the way you want.",
  publish: "Your first live unit is what starts the leads.",
};

/** One sentence: the next step and why it matters, or null when setup is done. */
export function nextRecommendation(f: OnboardingFacts): { id: StepId; label: string; why: string; href: string } | null {
  const next = onboardingProgress(f).next;
  return next ? { id: next.id, label: next.label, why: NEXT_WHY[next.id], href: next.href } : null;
}

export const asOnboarding = (v: unknown): OnboardingState => (v && typeof v === "object" && !Array.isArray(v) ? (v as OnboardingState) : {});
