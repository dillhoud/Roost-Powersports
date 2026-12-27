import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "../AccountForms";

export const metadata: Metadata = { title: "Reset your dealer password", robots: { index: false } };

export default function ForgotPage() {
  return (
    <div className="mx-auto max-w-sm px-4 py-20">
      <div className="eyebrow text-brand-400">Dealer portal</div>
      <h1 className="font-display mt-2 text-4xl font-bold uppercase italic tracking-tight text-white">Forgot password</h1>
      <p className="mt-3 text-sm text-zinc-400">We&apos;ll email you a link to choose a new one. Staff logins work too.</p>
      <ForgotForm />
      <p className="mt-6 text-sm text-zinc-500"><Link href="/dealer/login" className="font-semibold text-brand-400 hover:underline">Back to log in</Link></p>
    </div>
  );
}
