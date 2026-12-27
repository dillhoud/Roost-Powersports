import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentBuyer, safeNext } from "@/lib/buyer-auth";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function BuyerLogin({ searchParams }: { searchParams: Promise<{ next?: string; expired?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await currentBuyer()) redirect(next);
  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Sign in</h1>
      <p className="mt-2 text-sm text-zinc-400">Save listings, watch their prices, and get emailed when new machines match your searches.</p>
      {sp.expired && <p className="mt-4 rounded-sm border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">That sign-in link has expired or was already used. Request a new one below.</p>}
      <div className="card mt-6 p-5"><LoginForm next={next} /></div>
    </div>
  );
}
