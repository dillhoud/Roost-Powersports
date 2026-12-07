import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";
import { ConfirmButton } from "@/components/ConfirmButton";
import { deleteDealer } from "../../../dealer-actions";
import { DealerForm, ResetPassword } from "../DealerForm";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> };

export default async function AdminDealer({ params, searchParams }: Props) {
  if (!hasDb) redirect("/admin");
  const [{ id }, sp] = await Promise.all([params, searchParams]);

  if (id === "new") {
    // Optionally prefill from a dealer application.
    const app = sp.from ? await prisma.dealerApplication.findUnique({ where: { id: sp.from } }) : null;
    return (
      <div className="max-w-3xl">
        <Link href="/admin/dealers" className="text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-white">← Dealers</Link>
        <h1 className="font-display mt-2 text-4xl font-bold uppercase italic tracking-tight text-white">Add dealer</h1>
        <p className="mt-1 mb-6 text-sm text-zinc-500">Creates their login. You&apos;ll get a password to send them.</p>
        <DealerForm
          v={app ? { name: app.business, email: app.email, phone: app.phone, city: app.city, province: app.province, website: app.website, applicationId: app.id } : {}}
        />
      </div>
    );
  }

  const d = await prisma.dealer.findUnique({ where: { id } });
  if (!d) notFound();
  const [live, total, leads] = await Promise.all([
    prisma.listing.count({ where: { dealerId: id, status: { in: ["active", "pending"] } } }),
    prisma.listing.count({ where: { dealerId: id } }),
    prisma.lead.count({ where: { dealerId: id } }),
  ]);

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href="/admin/dealers" className="text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-white">← Dealers</Link>
        <h1 className="font-display mt-2 text-4xl font-bold uppercase italic tracking-tight text-white">{d.name}</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {live} live of {total} units · {leads} leads · last login {d.lastLoginAt ? d.lastLoginAt.toISOString().slice(0, 10) : "never"} ·{" "}
          <Link href={`/dealers/${d.slug}`} className="text-brand-400 hover:underline">public page ↗</Link> ·{" "}
          <Link href={`/admin/leads?dealer=${d.id}`} className="text-brand-400 hover:underline">their leads</Link>
        </p>
      </div>
      {/* Pass only form fields to the browser — never the password hash. */}
      <DealerForm
        v={{
          id: d.id,
          slug: d.slug,
          name: d.name,
          email: d.email,
          phone: d.phone,
          website: d.website,
          street: d.street,
          city: d.city,
          province: d.province,
          postalCode: d.postalCode,
          nearestCity: d.nearestCity,
          leadEmail: d.leadEmail,
          about: d.about,
          plan: d.plan,
          financing: d.financing,
          delivery: d.delivery,
          active: d.active,
        }}
      />
      <section className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h2 className="font-semibold text-white">Password</h2>
          <p className="text-sm text-zinc-500">Dealer forgot it? Make a new one to send them.</p>
        </div>
        <ResetPassword id={d.id} />
      </section>
      <form action={deleteDealer}>
        <input type="hidden" name="id" value={d.id} />
        <ConfirmButton message={`Delete ${d.name}, all ${total} of their units and their leads? To stop them temporarily, untick Active instead.`} className="text-xs font-bold uppercase tracking-wider text-red-400 hover:text-red-300">
          Delete dealer
        </ConfirmButton>
      </form>
    </div>
  );
}
