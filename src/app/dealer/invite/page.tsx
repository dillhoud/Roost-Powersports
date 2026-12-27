import type { Metadata } from "next";
import Link from "next/link";
import { markOpened, peekToken } from "@/lib/auth-tokens";
import { hasDb, prisma } from "@/lib/db";
import { InviteForm } from "../AccountForms";

export const metadata: Metadata = { title: "Set up your Roost dealer account", robots: { index: false }, referrer: "no-referrer" };

export default async function InvitePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? "";
  const t = hasDb ? await peekToken("invite", token) : null;
  const dealer = t?.dealerId ? await prisma.dealer.findUnique({ where: { id: t.dealerId }, select: { name: true, email: true, status: true } }) : null;
  const ok = dealer && ["invited", "approved", "beta", "active"].includes(dealer.status);
  if (ok && t) await markOpened(t.id);
  return (
    <div className="mx-auto max-w-md px-4 py-20">
      <div className="eyebrow text-brand-400">Dealer beta</div>
      <h1 className="font-display mt-2 text-4xl font-bold uppercase italic tracking-tight text-white">{ok ? `Welcome, ${dealer.name}` : "Invitation"}</h1>
      {ok ? (
        <>
          <p className="mt-3 text-sm text-zinc-400">Choose a password to finish setting up your dealer account. Next, a short checklist walks you through your profile, inventory and first listing.</p>
          <InviteForm token={token} email={dealer.email} />
        </>
      ) : (
        <p role="alert" className="mt-4 text-sm text-zinc-300">
          This invitation has expired or was already used. If you&apos;ve set your password, <Link href="/dealer/login" className="font-semibold text-brand-400 hover:underline">log in</Link>. Otherwise{" "}
          <Link href="/contact?topic=dealer" className="font-semibold text-brand-400 hover:underline">ask Roost for a new one</Link>.
        </p>
      )}
    </div>
  );
}
