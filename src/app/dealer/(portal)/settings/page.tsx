import Link from "next/link";
import { requireMember } from "@/lib/dealer-auth";
import { prisma } from "@/lib/db";
import { parseHours } from "@/lib/dealer-hours";
import { can, roleLabel } from "@/lib/dealer-roles";
import { removeLocation } from "../../actions";
import { sendTestLead } from "../../onboarding-actions";
import { asOnboarding } from "@/lib/onboarding";
import { AddLocation, SettingsForms } from "./SettingsForms";

const PLAN_LABEL: Record<string, string> = { trial: "Beta (free)", starter: "Starter", dealer: "Dealer", enterprise: "Enterprise" };

export default async function DealerSettings({ searchParams }: { searchParams: Promise<{ leadtest?: string }> }) {
  const m = await requireMember();
  const sp = await searchParams;
  const tested = asOnboarding(m.dealer.onboarding).leadTestedAt;
  const d = m.dealer;
  const canBusiness = can(m.role, "business");
  const locations = await prisma.dealerLocation.findMany({ where: { dealerId: d.id }, orderBy: { name: "asc" } });
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Settings</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Signed in as {m.email} ({roleLabel(m.role)}).{" "}
          {!canBusiness && "Only the owner can change business details, locations and the plan."}
        </p>
      </div>
      <SettingsForms
        d={{
          name: d.name,
          phone: d.phone,
          website: d.website,
          street: d.street,
          city: d.city,
          province: d.province,
          postalCode: d.postalCode,
          nearestCity: d.nearestCity,
          leadEmail: d.leadEmail,
          about: d.about,
          financing: d.financing,
          delivery: d.delivery,
          publicEmail: d.publicEmail,
          logoUrl: d.logoUrl,
          hours: parseHours(d.hours),
          tradeIns: d.tradeIns,
          leadCc: d.leadCc,
          defaultPriceType: d.defaultPriceType,
        }}
        dealerId={d.id}
        uploadsEnabled={Boolean(process.env.BLOB_READ_WRITE_TOKEN)}
        canBusiness={canBusiness}
        canPrefs={can(m.role, "preferences")}
        loginEmail={d.email}
      />

      {can(m.role, "preferences") && (
        <section id="lead-test" className="card scroll-mt-20 p-6">
          <h2 className="font-semibold text-white">Test your lead emails</h2>
          <p className="mt-1 text-sm text-zinc-500">
            Sends a clearly marked test to {[...new Set([d.leadEmail || d.email, ...d.leadCc])].join(", ")}. No lead is created.
            {tested && ` Last successful test: ${tested.slice(0, 10)}.`}
          </p>
          {sp.leadtest && <p role="status" className={`mt-2 text-sm ${sp.leadtest === "ok" ? "text-emerald-300" : "text-amber-300"}`}>{sp.leadtest === "ok" ? "Sent. Check those inboxes, and spam folders." : sp.leadtest === "wait" ? "Several tests this hour already. Wait a bit." : "It couldn't be sent. Check the addresses above."}</p>}
          <form action={sendTestLead} className="mt-3"><input type="hidden" name="back" value="settings" /><button className="btn-ghost">Send test lead</button></form>
        </section>
      )}

      <section id="locations" className="card scroll-mt-20 p-6">
        <h2 className="font-semibold text-white">Locations</h2>
        <p className="mt-1 text-sm text-zinc-500">Extra lots or stores. Your main address is above. Units can be placed at a location when you edit them.</p>
        <ul className="mt-3 divide-y divide-carbon-800 text-sm">
          <li className="py-2 text-zinc-300">{d.name} <span className="text-zinc-500">· {d.city}, {d.province} (main)</span></li>
          {locations.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="text-zinc-300">{x.name} <span className="text-zinc-500">· {[x.street, x.city, `${x.province} ${x.postalCode}`.trim()].filter(Boolean).join(", ")}{x.phone ? ` · ${x.phone}` : ""}</span></span>
              {canBusiness && (
                <form action={removeLocation}>
                  <input type="hidden" name="id" value={x.id} />
                  <button className="text-xs text-zinc-500 underline hover:text-white">Remove</button>
                </form>
              )}
            </li>
          ))}
        </ul>
        {canBusiness && <AddLocation />}
      </section>

      <section className="card p-6 text-sm">
        <h2 className="font-semibold text-white">Plan</h2>
        <p className="mt-1 text-zinc-400">
          {PLAN_LABEL[d.plan] ?? d.plan}. Roost is free for dealers during the beta; nothing is billed. <Link href="/dealers/plans" className="text-brand-400 hover:underline">See plans</Link>
        </p>
      </section>
    </div>
  );
}
