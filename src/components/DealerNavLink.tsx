"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

const HINT = "roost_dealer_ui=1";
const subscribe = () => () => {};
const signedIn = () => document.cookie.split("; ").includes(HINT);

/** "For dealers", or "Dealer dashboard" when a dealer is logged in on this browser. */
export function DealerNavLink({ className, onClick }: { className: string; onClick?: () => void }) {
  const dealer = useSyncExternalStore(subscribe, signedIn, () => false);
  return (
    <Link href={dealer ? "/dealer" : "/dealers/join"} className={className} onClick={onClick}>
      {dealer ? "Dealer dashboard" : "For dealers"}
    </Link>
  );
}
