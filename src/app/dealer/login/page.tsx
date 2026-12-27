import Link from "next/link";
import { redirect } from "next/navigation";
import { currentDealer, dealerLoginEnabled } from "@/lib/dealer-auth";
import { LoginForm } from "./LoginForm";

export default async function DealerLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await currentDealer()) redirect("/dealer");
  const next = (await searchParams).next ?? "";
  return (
    <div className="mx-auto max-w-sm px-4 py-20">
      <div className="eyebrow text-brand-400">Dealer portal</div>
      <h1 className="font-display mt-2 text-4xl font-bold uppercase italic tracking-tight text-white">Log in</h1>
      {next && <p className="mt-3 text-sm text-zinc-400">The dealer portal is for Roost dealers. Log in to continue.</p>}
      {dealerLoginEnabled() ? (
        <LoginForm next={next} />
      ) : (
        <p className="mt-4 text-sm text-zinc-400">Dealer accounts aren&apos;t switched on yet. Check back soon.</p>
      )}
      <p className="mt-6 text-sm text-zinc-500">
        Not on Roost yet? <Link href="/dealers/join" className="font-semibold text-brand-400 hover:underline">List your inventory</Link>
      </p>
      <p className="mt-2 text-xs text-zinc-600">Forgot your password? Contact Roost and we&apos;ll reset it.</p>
    </div>
  );
}
