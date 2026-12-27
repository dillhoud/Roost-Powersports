/** Dealer pricing-validation enquiries (no payment of any kind). Pure: shared by the form, action and tests. */
import { PROVINCES } from "./provinces";

export const INTEREST_KINDS = [
  { id: "pricing", label: "Request pricing" },
  { id: "demo", label: "Request a demo" },
  { id: "feed", label: "Inventory feed info" },
  { id: "sales", label: "Contact sales" },
] as const;
export type InterestKind = (typeof INTEREST_KINDS)[number]["id"];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface InterestInput {
  kind: InterestKind;
  business: string;
  name: string;
  email: string;
  phone: string;
  province: string;
  units: string;
  dms: string;
  message: string;
}

/** Validates on the server. Anything that looks like card details is refused: Roost takes no payment. */
export function readInterest(get: (k: string) => string): { error: string } | InterestInput {
  const t = (k: string, max: number) => get(k).trim().slice(0, max);
  const kind = INTEREST_KINDS.find((k) => k.id === get("kind"))?.id;
  if (!kind) return { error: "Choose what you'd like." };
  const v: InterestInput = {
    kind,
    business: t("business", 120),
    name: t("name", 80),
    email: t("email", 200).toLowerCase(),
    phone: t("phone", 40),
    province: t("province", 2).toUpperCase(),
    units: t("units", 20),
    dms: t("dms", 80),
    message: t("message", 3000),
  };
  if (!v.business || !v.name) return { error: "Add your dealership and your name." };
  if (!EMAIL.test(v.email)) return { error: "Check your email address." };
  if (v.province && !PROVINCES.some(([c]) => c === v.province)) return { error: "Choose a province." };
  if (/\b(?:\d[ -]?){13,19}\b/.test(`${v.message} ${v.phone}`)) return { error: "Please don't send card or bank numbers. Roost doesn't take payment." };
  return v;
}
