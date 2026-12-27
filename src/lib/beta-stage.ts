/**
 * Where a dealer is in the closed beta, worked out from real data (never stored, so it can't
 * drift). Separate from the access status admins set; "inactive" and "rejected" come from that.
 * Pure: tested directly.
 */

export const BETA_STAGES = [
  { id: "invited", label: "Invited", explain: "Invitation sent, link not opened yet" },
  { id: "opened", label: "Opened", explain: "Opened the invitation link, hasn't set a password" },
  { id: "profile_incomplete", label: "Profile incomplete", explain: "Registered; profile, logo or location still missing" },
  { id: "registered", label: "Registered", explain: "Registered and profile done; no inventory yet" },
  { id: "inventory_uploaded", label: "Inventory uploaded", explain: "Has units, none published yet" },
  { id: "first_published", label: "First listing published", explain: "Has published; setup not finished or no live units" },
  { id: "active", label: "Active", explain: "Live units, setup finished, used the portal in the last 30 days" },
  { id: "inactive", label: "Inactive", explain: "Switched off or suspended, or no portal visit in 30 days" },
  { id: "rejected", label: "Rejected", explain: "Not accepted into the beta" },
] as const;
export type BetaStage = (typeof BETA_STAGES)[number]["id"];
export const betaStageLabel = (s: string) => BETA_STAGES.find((x) => x.id === s)?.label ?? s;
export const isBetaStage = (s: unknown): s is BetaStage => BETA_STAGES.some((x) => x.id === s);

export interface StageInput {
  status: string;
  registered: boolean;
  inviteOpened: boolean;
  /** Profile, logo and location steps all done */
  profileDone: boolean;
  setupComplete: boolean;
  listings: number;
  /** Units ever published */
  everPublished: number;
  /** Units live now */
  live: number;
  lastSeenAt: Date | null;
  now: Date;
}

const INACTIVE_DAYS = 30;

export function betaStage(d: StageInput): BetaStage {
  if (d.status === "rejected") return "rejected";
  if (d.status === "inactive" || d.status === "suspended") return "inactive";
  if (!d.registered) return d.inviteOpened ? "opened" : "invited";
  const idle = !d.lastSeenAt || d.now.getTime() - d.lastSeenAt.getTime() > INACTIVE_DAYS * 86_400_000;
  if (idle) return "inactive";
  if (d.everPublished > 0) return d.live > 0 && d.setupComplete ? "active" : "first_published";
  if (d.listings > 0) return "inventory_uploaded";
  return d.profileDone ? "registered" : "profile_incomplete";
}

export type InviteState = "none" | "pending" | "opened" | "accepted" | "expired" | "replaced";

/** The latest invitation's state, for admin. */
export function inviteState(t: { usedAt: Date | null; openedAt: Date | null; expiresAt: Date; supersededAt: Date | null } | null, now: Date): InviteState {
  if (!t) return "none";
  if (t.usedAt) return "accepted";
  if (t.supersededAt) return "replaced";
  if (t.expiresAt <= now) return "expired";
  return t.openedAt ? "opened" : "pending";
}

/** One dealer's beta facts, loaded once and used by the dashboard, filters and announcements. */
export interface BetaRow {
  id: string;
  status: string;
  hasAccess: boolean;
  registeredAt: Date | null;
  listings: number;
  everPublished: number;
  live: number;
  leads7: number;
  leads30: number;
  failedImports30: number;
  setupComplete: boolean;
  stage: BetaStage;
}

export const SEGMENTS = [
  { id: "invited", label: "Invited, not registered" },
  { id: "incomplete", label: "Onboarding incomplete" },
  { id: "unpublished", label: "No published inventory" },
  { id: "no_leads", label: "Inventory but no leads (30 d)" },
  { id: "recent_leads", label: "Recent leads (7 d)" },
  { id: "import_failures", label: "Import failures (30 d)" },
  { id: "inactive", label: "Inactive" },
] as const;
export type Segment = (typeof SEGMENTS)[number]["id"];
export const isSegment = (v: unknown): v is Segment => SEGMENTS.some((s) => s.id === v);

export function inSegment(r: BetaRow, s: Segment): boolean {
  switch (s) {
    case "invited": return r.stage === "invited" || r.stage === "opened";
    case "incomplete": return r.hasAccess && Boolean(r.registeredAt) && !r.setupComplete;
    case "unpublished": return r.hasAccess && Boolean(r.registeredAt) && r.everPublished === 0;
    case "no_leads": return r.hasAccess && r.live > 0 && r.leads30 === 0;
    case "recent_leads": return r.leads7 > 0;
    case "import_failures": return r.failedImports30 > 0;
    case "inactive": return r.stage === "inactive";
  }
}

export const AUDIENCES = [
  { id: "all", label: "All dealers", explain: "Every dealership that can log in" },
  { id: "new", label: "New dealers", explain: "Registered in the last 30 days" },
  { id: "inventory", label: "Dealers with inventory", explain: "Have at least one unit on Roost" },
  { id: "unpublished", label: "Dealers who haven't published", explain: "Registered but never published a unit" },
  { id: "selected", label: "Affected dealers", explain: "Only the dealerships you tick below" },
] as const;
export type Audience = (typeof AUDIENCES)[number]["id"];
export const isAudience = (v: unknown): v is Audience => AUDIENCES.some((a) => a.id === v);

/** Who an announcement goes to. Only dealerships that can log in; never invited, rejected or switched-off ones. */
export function inAudience(r: BetaRow, a: Audience, selected: ReadonlySet<string>, now: Date): boolean {
  if (!r.hasAccess) return false;
  switch (a) {
    case "all": return true;
    case "new": return Boolean(r.registeredAt && now.getTime() - r.registeredAt.getTime() <= 30 * 86_400_000);
    case "inventory": return r.listings > 0;
    case "unpublished": return Boolean(r.registeredAt) && r.everPublished === 0;
    case "selected": return selected.has(r.id);
  }
}
