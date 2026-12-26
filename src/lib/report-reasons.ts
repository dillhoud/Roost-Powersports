export const REPORT_REASONS = [
  { id: "sold", label: "It's already sold" },
  { id: "wrong", label: "Price, photos or details are wrong" },
  { id: "scam", label: "Looks like a scam or fraud" },
  { id: "duplicate", label: "Listed more than once" },
  { id: "offensive", label: "Offensive or inappropriate" },
  { id: "other", label: "Something else" },
] as const;

export const reportReasonLabel = (id: string) => REPORT_REASONS.find((r) => r.id === id)?.label ?? id;

export const CONTACT_TOPICS = [
  { id: "buyer", label: "Buying / a listing" },
  { id: "dealer", label: "I'm a dealer" },
  { id: "privacy", label: "Privacy or my data" },
  { id: "other", label: "Something else" },
] as const;

export const contactTopicLabel = (id: string) => CONTACT_TOPICS.find((t) => t.id === id)?.label ?? id;
