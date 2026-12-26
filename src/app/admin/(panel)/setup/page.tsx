import { goLiveChecks, TEST_RUN, type Check } from "@/lib/go-live";
import { sendTestEmail } from "../../setup-actions";
import { Flash } from "../ui";

export const dynamic = "force-dynamic";

const PILL: Record<Check["state"], [string, string]> = {
  done: ["Done", "bg-emerald-500/15 text-emerald-400"],
  todo: ["To do", "bg-amber-500/15 text-amber-300"],
  optional: ["Optional", "bg-carbon-700 text-zinc-400"],
};

export default async function GoLive({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { settings, content } = await goLiveChecks();
  const required = [...settings, ...content].filter((c) => c.state !== "optional");
  const done = required.filter((c) => c.state === "done").length;
  const emailReady = settings.find((c) => c.id === "email")?.state === "done";

  return (
    <div className="max-w-4xl space-y-10">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Go live</h1>
        <p className="mt-1 text-sm text-zinc-500">
          What&apos;s set up and what&apos;s left before you invite dealers. This page reads your live settings each time you open it. It only shows whether each one is set, never its value.
        </p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-carbon-800" aria-hidden>
          <div className="h-full bg-emerald-500" style={{ width: `${Math.round((done / Math.max(required.length, 1)) * 100)}%` }} />
        </div>
        <p className="mt-2 text-sm text-zinc-300">
          <b className="text-white">{done}</b> of {required.length} done
        </p>
        <Flash sp={sp} />
      </div>

      <Section title="Settings in Vercel" checks={settings}>
        <form action={sendTestEmail} className="mt-4 flex flex-wrap items-center gap-3 border-t border-carbon-800 pt-4">
          <button className="btn-ghost disabled:opacity-50" disabled={!emailReady}>
            Send a test email
          </button>
          <span className="text-xs text-zinc-500">{emailReady ? "Sends to your notification email (ADMIN_EMAIL)." : "Available once lead emails are set up."}</span>
        </form>
      </Section>

      {content.length > 0 && <Section title="Content" checks={content} />}

      <section className="card p-6">
        <h2 className="font-semibold text-white">Test run as a pretend dealer</h2>
        <p className="mt-1 text-sm text-zinc-500">Do this once the settings above are done, before telling real dealers. About 15 minutes.</p>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-zinc-300">
          {TEST_RUN.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function Section({ title, checks, children }: { title: string; checks: Check[]; children?: React.ReactNode }) {
  return (
    <section className="card p-6">
      <h2 className="font-semibold text-white">{title}</h2>
      <ul className="mt-2 divide-y divide-carbon-800">
        {checks.map((c) => (
          <li key={c.id} className="py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-zinc-100">{c.title}</span>
              <span className={`rounded-sm px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${PILL[c.state][1]}`}>{PILL[c.state][0]}</span>
            </div>
            <p className="mt-1 text-sm text-zinc-400">{c.status}</p>
            {c.state !== "done" && c.steps && (
              <details className="mt-2 text-sm" open={c.state === "todo"}>
                <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-brand-400">How to set it up</summary>
                <p className="mt-2 text-xs text-zinc-500">{c.why}</p>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-zinc-300">
                  {c.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </details>
            )}
          </li>
        ))}
      </ul>
      {children}
    </section>
  );
}
