import type { ListingStatus } from "@prisma/client";

export type { ListingStatus };

export const STATUS_LABEL: Record<ListingStatus, string> = {
  draft: "Draft",
  pending_review: "In review",
  published: "Published",
  paused: "Paused",
  pending_sale: "Sale pending",
  sold: "Sold",
  archived: "Archived",
  rejected: "Rejected",
};

export const STATUS_TONE: Record<ListingStatus, string> = {
  draft: "border-carbon-700 text-zinc-300",
  pending_review: "border-sky-400/40 bg-sky-400/10 text-sky-300",
  published: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  paused: "border-carbon-700 text-zinc-400",
  pending_sale: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  sold: "border-carbon-700 text-zinc-400",
  archived: "border-carbon-700 text-zinc-500",
  rejected: "border-red-500/40 bg-red-500/10 text-red-300",
};

/** In public search (pending sale stays visible, tagged "Sale pending"). */
export const SEARCHABLE: ListingStatus[] = ["published", "pending_sale"];
/** Reachable by direct link on the public site (sold units show as sold). */
export const PUBLIC_PAGE: ListingStatus[] = ["published", "pending_sale", "sold"];

export const isSearchable = (s: string) => (SEARCHABLE as string[]).includes(s);

/**
 * What a dealer can do from each status. "publish" goes live for verified dealers and to
 * Roost's review queue for everyone else (see publishTarget).
 */
export type DealerOp = "publish" | "pause" | "pending" | "onsale" | "sold" | "archive" | "unarchive" | "withdraw";

const DEALER_OPS: Record<ListingStatus, DealerOp[]> = {
  draft: ["publish", "archive"],
  pending_review: ["withdraw", "archive"],
  published: ["pause", "pending", "sold", "archive"],
  paused: ["publish", "sold", "archive"],
  pending_sale: ["onsale", "sold", "archive"],
  sold: ["unarchive", "archive"],
  archived: ["unarchive"],
  rejected: ["publish", "archive"],
};

export const dealerOps = (s: ListingStatus) => DEALER_OPS[s];

export const OP_LABEL: Record<DealerOp, string> = {
  publish: "Publish",
  pause: "Pause",
  pending: "Mark sale pending",
  onsale: "Back on sale",
  sold: "Mark sold",
  archive: "Archive",
  unarchive: "Move to drafts",
  withdraw: "Withdraw from review",
};

/** Where an op takes a listing. Publish depends on whether the dealer is verified. */
export function opTarget(op: DealerOp, verified: boolean): ListingStatus {
  switch (op) {
    case "publish":
      return verified ? "published" : "pending_review";
    case "pause":
      return "paused";
    case "pending":
      return "pending_sale";
    case "onsale":
      return "published";
    case "sold":
      return "sold";
    case "archive":
      return "archived";
    case "unarchive":
    case "withdraw":
      return "draft";
  }
}

export const STATUSES = Object.keys(STATUS_LABEL) as ListingStatus[];
