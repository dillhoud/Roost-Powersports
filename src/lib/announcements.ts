/** Checks for an admin announcement to dealers. Pure: tested directly. */
import { isAudience, type Audience } from "./beta-stage";

export type Channel = "email" | "app" | "both";
export const CHANNELS: { id: Channel; label: string }[] = [
  { id: "both", label: "Email and in-app banner" },
  { id: "app", label: "In-app banner only" },
  { id: "email", label: "Email only" },
];

export interface AnnouncementInput {
  title: string;
  body: string;
  link: string;
  audience: Audience;
  channel: Channel;
  showDays: number;
  selected: string[];
  key: string;
}

export function readAnnouncement(get: (k: string) => string, getAll: (k: string) => string[]): { error: string } | AnnouncementInput {
  const title = get("title").replace(/\s+/g, " ").trim();
  const body = get("body").trim();
  const link = get("link").trim();
  const audience = get("audience");
  const channel = get("channel");
  const key = get("key").trim();
  if (title.length < 4 || title.length > 120) return { error: "Give it a title of 4 to 120 characters." };
  if (body.length < 10 || body.length > 4000) return { error: "Write a message of 10 to 4000 characters." };
  // A page on Roost, or a secure outside link. Nothing else (no javascript:, no plain http).
  if (link && !/^\/(?!\/)[^\s]*$/.test(link) && !/^https:\/\/[^\s/]+\.[^\s]+$/.test(link)) return { error: "The link must be a Roost page (starting with /) or an https:// address." };
  if (!isAudience(audience)) return { error: "Choose who it goes to." };
  if (!CHANNELS.some((c) => c.id === channel)) return { error: "Choose email, banner, or both." };
  if (!/^[\w-]{8,64}$/.test(key)) return { error: "The form expired. Reload the page and try again." };
  const selected = [...new Set(getAll("dealer").filter((x) => /^[\w-]{1,40}$/.test(x)))];
  if (audience === "selected" && selected.length === 0) return { error: "Tick at least one affected dealer." };
  const showDays = Math.min(60, Math.max(1, Math.round(Number(get("showDays")) || 14)));
  return { title, body: body.slice(0, 4000), link, audience, channel: channel as Channel, showDays, selected, key };
}
