import Link from "next/link";
import { redirect } from "next/navigation";
import { currentDealer, dealerLoginEnabled } from "@/lib/dealer-auth";
import { LoginForm } from "./LoginForm";

export default async function DealerLoginPage({ searchParams }: { searchParams: Promise<{ next?: string; expired?: string; reset?: string }> }) {
  if (await currentDealer()) redirect("/dealer");
  const sp = await searchParams;
  const next = sp.next ?? "";
  return (
    <div className="mx-auto max-w-sm px-4 py-20">
      <div className="eyebrow text-brand-400">Dealer portal</div>
      <h1 className="font-display mt-2 text-4xl font-bold uppercase italic tracking-tight text-white">Log in</h1>
      {sp.reset && <p role="status" className="mt-3 rounded-sm border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">Password changed. Log in with your new password.</p>}
      {sp.expired && !sp.reset && <p role="status" className="mt-3 rounded-sm border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">Your session ended. Please log in again.</p>}
      {next && !sp.expired && <p className="mt-3 text-sm text-zinc-400">The dealer portal is for Roost dealers. Log in to continue.</p>}
      {dealerLoginEnabled() ? (
        <LoginForm next={next} />
      ) : (
        <p className="mt-4 text-sm text-zinc-400">Dealer accounts aren&apos;t switched on yet. Check back soon.</p>
      )}
      <p className="mt-6 text-sm text-zinc-500">
        Not on Roost yet? <Link href="/dealers/join" className="font-semibold text-brand-400 hover:underline">List your inventory</Link>
      </p>
      <p className="mt-2 text-sm"><Link href="/dealer/forgot" className="text-zinc-400 underline hover:text-white">Forgot your password?</Link></p>
    </div>
  );
}
