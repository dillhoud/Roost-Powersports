import "server-only";
import { cache } from "react";
import type { ResearchPage } from "@prisma/client";
import { getModel, type VehicleModel } from "@/data/catalog";
import { hasDb, prisma } from "./db";
import { latestPerListing, priceStats, type PriceStats } from "./price-intel";
import { recentObservations } from "./price-observe";

export type Source = { label: string; url: string; date: string };
export const RESEARCH_SECTIONS = [
  { id: "summary", label: "Summary" },
  { id: "strengths", label: "Strengths" },
  { id: "weaknesses", label: "Common weaknesses" },
  { id: "msrp", label: "New price (MSRP)" },
] as const;
export type SectionId = (typeof RESEARCH_SECTIONS)[number]["id"];

export interface Research {
  model: VehicleModel;
  bestUse: string;
  strengths: string[];
  weaknesses: string[];
  reliability: string;
  sources: Source[];
  checklist: string[];
  hidden: Set<string>;
  insufficientData: boolean;
  /** Reviewed by Roost against the sources listed. Until then, claims are labelled as unreviewed. */
  reviewedAt: Date | null;
  updatedAt: Date | null;
  /** Admin has edited this page (otherwise it's the catalog's starter text). */
  edited: boolean;
}

export function asSources(v: unknown): Source[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((s): s is Source => !!s && typeof s === "object" && typeof (s as Source).url === "string")
    .map((s) => ({ label: String(s.label ?? ""), url: s.url, date: String(s.date ?? "") }));
}

const rows = cache(async (): Promise<Map<string, ResearchPage>> => {
  if (!hasDb) return new Map();
  return new Map((await prisma.researchPage.findMany()).map((r) => [r.slug, r]));
});

function build(m: VehicleModel, r?: ResearchPage): Research {
  return {
    model: m,
    // Starter text from the catalog until an admin edits the page.
    bestUse: r?.bestUse || m.useCases.join(", "),
    strengths: r ? r.strengths : m.pros,
    weaknesses: r ? r.weaknesses : m.cons,
    reliability: r?.reliability ?? "",
    sources: asSources(r?.sources),
    checklist: r?.checklist ?? [],
    hidden: new Set(r?.hiddenSections ?? []),
    insufficientData: r?.insufficientData ?? false,
    reviewedAt: r?.reviewedAt ?? null,
    updatedAt: r?.contentUpdatedAt ?? null,
    edited: Boolean(r),
  };
}

export async function getResearch(slug: string): Promise<Research | null> {
  const m = getModel(slug);
  if (!m) return null;
  return build(m, (await rows()).get(slug));
}

export async function allResearch(models: VehicleModel[]) {
  const r = await rows();
  return models.map((m) => build(m, r.get(m.slug)));
}

/**
 * Typical asking price for a model from real listings: used/demo units, last 6 months, each
 * listing once at its latest price. null when there aren't enough to say.
 */
export async function typicalUsedAsking(slug: string): Promise<{ stats: PriceStats | null; count: number }> {
  const latest = latestPerListing(await recentObservations()).filter((o) => o.groupKey === `${slug}|used`);
  return { stats: priceStats(latest.map((o) => o.price)), count: latest.length };
}
