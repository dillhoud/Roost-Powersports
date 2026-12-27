import type { Metadata } from "next";
import Link from "next/link";
import { peekToken } from "@/lib/auth-tokens";
import { hasDb } from "@/lib/db";
import { ResetForm } from "../AccountForms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? "";
  const valid = hasDb && (await peekToken("reset", token));
  return (
    <div className="mx-auto max-w-sm px-4 py-20">
      <div className="eyebrow text-brand-400">Dealer portal</div>
      <h1 className="font-display mt-2 text-4xl font-bold uppercase italic tracking-tight text-white">New password</h1>
      {valid ? (
        <>
          <p className="mt-3 text-sm text-zinc-400">Choosing a new password logs out every other browser using this login.</p>
          <ResetForm token={token} />
        </>
      ) : (
        <p role="alert" className="mt-4 text-sm text-zinc-300">
          This link has expired or was already used. <Link href="/dealer/forgot" className="font-semibold text-brand-400 hover:underline">Ask for a new one</Link>.
        </p>
      )}
    </div>
  );
}
