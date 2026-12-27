import type { DealerVerification } from "@prisma/client";

const STYLE: Record<DealerVerification, [string, string]> = {
  verified: ["Verified", "border-sky-400/40 bg-sky-400/10 text-sky-300"],
  pending: ["Checking", "border-amber-500/40 bg-amber-500/10 text-amber-300"],
  unverified: ["Not verified", "border-carbon-700 text-zinc-400"],
};

export function VerificationTag({ status }: { status: DealerVerification }) {
  const [label, cls] = STYLE[status];
  return <span className={`chip ${cls}`}>{label}</span>;
}
