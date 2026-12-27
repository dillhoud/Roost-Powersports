/** Kinds of message a dealer can send Roost from the portal. */
export const SUPPORT_KINDS = [
  { id: "help", label: "I need help", placeholder: "What are you trying to do, and what's getting in the way?" },
  { id: "bug", label: "Something's broken", placeholder: "What did you do, what happened, and what did you expect? Which unit or page?" },
  { id: "feature", label: "Feature request", placeholder: "What would make Roost more useful for your dealership?" },
  { id: "feedback", label: "General feedback", placeholder: "Anything you like, don't like, or find confusing." },
  { id: "call", label: "Book a setup or demo call", placeholder: "Anything you'd like us to cover? (optional)" },
] as const;
export type SupportKind = (typeof SUPPORT_KINDS)[number]["id"];
export const supportKind = (v: unknown): SupportKind | null => SUPPORT_KINDS.find((k) => k.id === v)?.id ?? null;
export const supportLabel = (v: string) => SUPPORT_KINDS.find((k) => k.id === v)?.label ?? v;

/** Server-side checks for the portal support form. */
export function readSupport(get: (k: string) => string): { error: string } | { kind: SupportKind; message: string; phone: string; preferredTime: string; page: string } {
  const kind = supportKind(get("kind"));
  if (!kind) return { error: "Choose what this is about." };
  const message = get("message").trim().slice(0, 5000);
  const phone = get("phone").trim().slice(0, 40);
  const preferredTime = get("preferredTime").trim().slice(0, 120);
  if (kind === "call" && !/\d{3}.*\d{4}/.test(phone)) return { error: "Add a phone number we can call." };
  if (kind !== "call" && message.length < 5) return { error: "Please write a few words." };
  const page = get("page").trim();
  return { kind, message, phone, preferredTime, page: page.startsWith("/dealer") ? page.slice(0, 200) : "" };
}
