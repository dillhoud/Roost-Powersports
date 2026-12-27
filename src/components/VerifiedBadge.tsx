/** Shown wherever a dealer is named, once Roost has verified them. */
export function VerifiedBadge({ size = "sm" }: { size?: "sm" | "md" }) {
  return (
    <span
      title="Roost has checked this is a real, licensed dealership."
      className={`inline-flex items-center gap-1 rounded-sm border border-sky-400/40 bg-sky-400/10 font-bold uppercase tracking-wider text-sky-300 ${size === "md" ? "px-2 py-1 text-xs" : "px-1.5 py-0.5 text-[10px]"}`}
    >
      <svg viewBox="0 0 16 16" className={size === "md" ? "h-3.5 w-3.5" : "h-3 w-3"} aria-hidden fill="currentColor">
        <circle cx="8" cy="8" r="8" />
        <path d="M6.8 11.2L3.9 8.3l1.1-1.1 1.8 1.8 4.2-4.2 1.1 1.1z" fill="#0a0a0b" />
      </svg>
      Verified dealer
    </span>
  );
}
