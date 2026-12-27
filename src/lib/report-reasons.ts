export const REPORT_REASONS = [
  { id: "wrong", label: "Inaccurate listing (price, photos or details are wrong)" },
  { id: "correction", label: "Correction request: something should be fixed" },
  { id: "sold", label: "Sold or no longer available" },
  { id: "duplicate", label: "Duplicate: listed more than once" },
  { id: "scam", label: "Suspected fraud or scam" },
  { id: "offensive", label: "Inappropriate content" },
  { id: "other", label: "Something else" },
] as const;

/** Reasons where we need the visitor to say what's wrong. */
export const REASONS_NEEDING_DETAILS = new Set(["wrong", "correction", "other"]);

export const REPORT_STATUSES = [
  { id: "new", label: "New" },
  { id: "under_review", label: "Under review" },
  { id: "resolved", label: "Resolved" },
  { id: "dismissed", label: "Dismissed" },
] as const;
export type ReportStatusId = (typeof REPORT_STATUSES)[number]["id"];
/** Reports still needing attention. */
export const OPEN_REPORT = ["new", "under_review"] as const;

export const reportReasonLabel = (id: string) => REPORT_REASONS.find((r) => r.id === id)?.label ?? id;

export const CONTACT_TOPICS = [
  { id: "buyer", label: "Buying / a listing" },
  { id: "dealer", label: "I'm a dealer" },
  { id: "privacy", label: "Privacy or my data" },
  { id: "other", label: "Something else" },
] as const;

export const contactTopicLabel = (id: string) => CONTACT_TOPICS.find((t) => t.id === id)?.label ?? id;
