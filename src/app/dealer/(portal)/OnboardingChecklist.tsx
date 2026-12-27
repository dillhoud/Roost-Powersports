import Link from "next/link";
import type { onboardingProgress } from "@/lib/onboarding";
import { can, type Role } from "@/lib/dealer-roles";
import { reviewShowroom, sendTestLead, setChecklistHidden, skipStep } from "../onboarding-actions";

type Progress = ReturnType<typeof onboardingProgress>;

/** First-login setup checklist: progress, the next step highlighted, optional steps skippable, and dismissible. */
export function OnboardingChecklist({ p, role, recipients, why }: { p: Progress; role: Role; recipients: string[]; why?: string }) {
  if (p.dismissed) {
    return (
      <form action={setChecklistHidden} className="flex flex-wrap items-center gap-3 text-sm text-zinc-400">
        <input type="hidden" name="hide" value="0" />
        <span>Setup is {p.percent}% done.</span>
        <button className="font-semibold text-brand-400 hover:underline">Show the setup checklist</button>
      </form>
    );
  }
  return (
    <section aria-labelledby="setup-title" className="card border-brand-500/40 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="setup-title" className="font-semibold text-white">Get set up on Roost</h2>
          <p className="mt-0.5 text-sm text-zinc-400">{p.done} of {p.total} done. Each step takes a few minutes.</p>
          {p.next && why && (
            <p className="mt-1 text-sm text-zinc-300"><b className="text-white">Recommended next:</b> {p.next.label.toLowerCase()}. {why}</p>
          )}
        </div>
        <form action={setChecklistHidden}>
          <input type="hidden" name="hide" value="1" />
          <button className="text-xs text-zinc-500 underline hover:text-white">Hide for now</button>
        </form>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-carbon-800" role="progressbar" aria-valuenow={p.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Setup progress">
        <div className="h-full bg-brand-500 transition-all" style={{ width: `${p.percent}%` }} />
      </div>
      <ol className="mt-4 divide-y divide-carbon-800">
        {p.steps.map((s, i) => {
          const isNext = p.next?.id === s.id;
          const allowed = !s.perm || can(role, s.perm);
          return (
            <li key={s.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 ${isNext ? "-mx-2 rounded-sm bg-brand-500/10 px-2" : ""}`}>
              <span aria-hidden className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${s.done ? "bg-emerald-500/20 text-emerald-300" : "bg-carbon-800 text-zinc-400"}`}>{s.done ? "✓" : i + 1}</span>
              <div className="min-w-[11rem] flex-1">
                <div className={`text-sm font-semibold ${s.done ? "text-zinc-500 line-through decoration-zinc-600" : "text-white"}`}>
                  {s.label}
                  {s.optional && !s.done && <span className="ml-2 text-xs font-normal text-zinc-500">optional</span>}
                  {s.done && s.skipped && <span className="ml-2 text-xs font-normal text-zinc-500 no-underline">skipped</span>}
                  <span className="sr-only">{s.done ? " (done)" : ""}</span>
                </div>
                {!s.done && <p className="text-xs text-zinc-400">{s.explain}</p>}
              </div>
              {!s.done && allowed && (
                <div className="flex flex-wrap items-center gap-2">
                  {s.id === "showroom" ? (
                    <form action={reviewShowroom}><button className={isNext ? "btn-primary !py-1.5 text-xs" : "qbtn"}>Open my showroom</button></form>
                  ) : s.id === "notifications" ? (
                    <form action={sendTestLead}><button className={isNext ? "btn-primary !py-1.5 text-xs" : "qbtn"} title={`Goes to ${recipients.join(", ")}`}>Send test lead</button></form>
                  ) : (
                    <Link href={s.href} className={isNext ? "btn-primary !py-1.5 text-xs" : "qbtn"}>{isNext ? "Do this next" : "Go"}</Link>
                  )}
                  {s.id === "notifications" && <Link href="/dealer/settings" className="text-xs text-zinc-500 underline hover:text-white">Change recipients</Link>}
                  {s.optional && (
                    <form action={skipStep}><input type="hidden" name="step" value={s.id} /><button className="text-xs text-zinc-500 underline hover:text-white">Skip, it&apos;s just me</button></form>
                  )}
                </div>
              )}
              {!s.done && !allowed && <span className="text-xs text-zinc-500">Owner or manager</span>}
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-xs text-zinc-500">
        Stuck? <Link href="/dealer/help?kind=call" className="text-brand-400 hover:underline">Book a setup call</Link> or <Link href="/dealer/help" className="text-brand-400 hover:underline">ask us anything</Link>.
      </p>
    </section>
  );
}
