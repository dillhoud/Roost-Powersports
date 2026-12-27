import Link from "next/link";
import { redirect } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";
import { daysAgo } from "@/lib/format";

export const metadata = { title: "System health" };
export const dynamic = "force-dynamic";

const when = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ");

/** Recent server errors, failed emails, failed imports and photo copies, and the settings they depend on. */
export default async function SystemHealth() {
  if (!hasDb) redirect("/admin");
  const d1 = daysAgo(1);
  const d7 = daysAgo(7);
  const dbMs = await dbLatency();
  const [errors, errors24, emails, emailFails7, emailTotal7, imports, photoFails, leadsUnsent] = await Promise.all([
    prisma.errorLog.findMany({ where: { createdAt: { gte: d7 } }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.errorLog.count({ where: { createdAt: { gte: d1 } } }),
    prisma.emailLog.findMany({ where: { ok: false, createdAt: { gte: d7 } }, orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.emailLog.count({ where: { ok: false, createdAt: { gte: d7 } } }),
    prisma.emailLog.count({ where: { createdAt: { gte: d7 } } }),
    prisma.importLog.findMany({ where: { status: { in: ["failed", "partial"] }, createdAt: { gte: d7 } }, orderBy: { createdAt: "desc" }, take: 20, include: { dealer: { select: { name: true } } } }),
    prisma.photoCopy.count({ where: { status: "failed" } }),
    prisma.lead.count({ where: { emailed: false, createdAt: { gte: d7 } } }),
  ]);
  const env: [string, boolean, string][] = [
    ["Database", true, `answered in ${dbMs} ms`],
    ["Email (RESEND_API_KEY, EMAIL_FROM)", Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM), "lead emails, invitations, password resets"],
    ["Admin alerts (ADMIN_EMAIL)", Boolean(process.env.ADMIN_EMAIL), "new applications, dealer requests"],
    ["Photo storage (BLOB_READ_WRITE_TOKEN)", Boolean(process.env.BLOB_READ_WRITE_TOKEN), "photo and logo uploads"],
    ["Scheduled jobs (CRON_SECRET)", Boolean(process.env.CRON_SECRET), "search alerts, featured expiry, photo copies"],
    ["Sessions (SESSION_SECRET)", (process.env.SESSION_SECRET ?? "").length >= 24, "dealer and admin logins"],
  ];
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">System health</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Last 7 days. Full logs are in Vercel → your project → Logs. Uptime monitors should check <code className="text-zinc-300">/api/health</code>. Backups and rollback: see docs/OPERATIONS.md.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Server errors (24 h)" value={errors24} bad={errors24 > 0} />
        <Tile label="Failed emails (7 d)" value={`${emailFails7} of ${emailTotal7}`} bad={emailFails7 > 0} />
        <Tile label="Leads not emailed (7 d)" value={leadsUnsent} bad={leadsUnsent > 0} sub="still in each dealer's inbox" />
        <Tile label="Photo copies failed" value={photoFails} bad={photoFails > 0} />
      </div>
      <section className="card p-5 text-sm">
        <h2 className="font-semibold text-white">Settings</h2>
        <ul className="mt-2 space-y-1">
          {env.map(([k, ok, why]) => (
            <li key={k} className="flex flex-wrap gap-x-2"><span className={ok ? "text-emerald-300" : "text-amber-300"}>{ok ? "✓" : "✗"}</span><b className="text-zinc-200">{k}</b><span className="text-zinc-500">· {why}</span></li>
          ))}
        </ul>
      </section>
      <Section title="Server errors" empty="No server errors recorded.">
        {errors.map((e) => (
          <li key={e.id} className="py-2">
            <div className="flex flex-wrap justify-between gap-2"><span className="font-mono text-xs text-white">{e.kind} {e.path}</span><time className="text-xs text-zinc-500">{when(e.createdAt)} UTC</time></div>
            <p className="break-words font-mono text-[11px] text-zinc-400">{e.message}{e.digest ? ` · digest ${e.digest}` : ""}</p>
          </li>
        ))}
      </Section>
      <Section title="Failed emails" empty="Every email went out.">
        {emails.map((e) => (
          <li key={e.id} className="flex flex-wrap justify-between gap-2 py-2">
            <span className="text-zinc-300"><span className="chip mr-2">{e.kind}</span>{e.subject} <span className="text-zinc-500">→ {e.to.replace(/^(.).*(@.*)$/, "$1…$2")}</span></span>
            <span className="text-xs text-red-300">{e.error || "failed"} · {when(e.createdAt)}</span>
          </li>
        ))}
      </Section>
      <Section title="Imports with problems" empty="No failed or partial imports.">
        {imports.map((i) => (
          <li key={i.id} className="flex flex-wrap justify-between gap-2 py-2">
            <span className="text-zinc-300"><Link href={`/admin/dealers/${i.dealerId}`} className="font-semibold text-white hover:text-brand-400">{i.dealer.name}</Link> · {i.fileName || "file"} · <span className={i.status === "failed" ? "text-red-300" : "text-amber-300"}>{i.status}</span> · {i.skipped} rows skipped</span>
            <span className="text-xs text-zinc-500">{i.note.slice(0, 120)} {when(i.createdAt)}</span>
          </li>
        ))}
      </Section>
    </div>
  );
}

async function dbLatency() {
  const t0 = Date.now();
  await prisma.$queryRaw`SELECT 1`;
  return Date.now() - t0;
}

function Tile({ label, value, bad, sub }: { label: string; value: number | string; bad: boolean; sub?: string }) {
  return (
    <div className={`card p-4 ${bad ? "border-amber-500/40" : ""}`}>
      <div className="eyebrow text-zinc-500">{label}</div>
      <div className={`mt-1 text-3xl font-bold tabular-nums ${bad ? "text-amber-300" : "text-white"}`}>{value}</div>
      {sub && <div className="text-xs text-zinc-500">{sub}</div>}
    </div>
  );
}

function Section({ title, empty, children }: { title: string; empty: string; children: React.ReactNode[] }) {
  return (
    <section className="card p-5 text-sm">
      <h2 className="font-semibold text-white">{title}</h2>
      {children.length ? <ul className="mt-2 divide-y divide-carbon-800">{children}</ul> : <p className="mt-1 text-zinc-500">{empty}</p>}
    </section>
  );
}
