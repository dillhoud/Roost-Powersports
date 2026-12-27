"use client";

import { useActionState } from "react";
import { ConfirmButton } from "@/components/ConfirmButton";
import { keepForm } from "@/lib/keep-form";
import { addStaff, updateStaff, type TeamState } from "../../actions";

function Result({ s }: { s: TeamState }) {
  if (s.error) return <p role="alert" className="text-sm text-red-400">{s.error}</p>;
  if (!s.ok) return null;
  return (
    <div role="status" className="text-sm text-emerald-300">
      {s.ok}
      {s.tempPassword && (
        <p className="mt-2 rounded-sm border border-emerald-500/30 bg-emerald-500/10 p-3 text-zinc-200">
          Temporary password for <b>{s.forEmail}</b>: <code className="select-all font-mono text-white">{s.tempPassword}</code>
          <span className="mt-1 block text-xs text-zinc-400">Shown once. Give it to them in person or by phone; they sign in at /dealer/login and should change it under Settings.</span>
        </p>
      )}
    </div>
  );
}

export function AddStaff({ roles }: { roles: { id: string; label: string }[] }) {
  const [s, action, pending] = useActionState<TeamState, FormData>(addStaff, {});
  return (
    <form action={action} onSubmit={keepForm(action)} className="card space-y-4 p-5">
      <h2 className="font-semibold text-white">Add a person</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block"><span className="label">Work email</span><input name="email" type="email" required className="field" /></label>
        <label className="block"><span className="label">Name</span><input name="name" className="field" /></label>
        <label className="block">
          <span className="label">Role</span>
          <select name="role" defaultValue={roles.at(-1)?.id} className="field">{roles.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
        </label>
      </div>
      <Result s={s} />
      <button disabled={pending} className="btn-primary disabled:opacity-60">{pending ? "Adding…" : "Add"}</button>
    </form>
  );
}

export function StaffControls({ id, role, active, roles }: { id: string; role: string; active: boolean; roles: { id: string; label: string }[] }) {
  const [s, action, pending] = useActionState<TeamState, FormData>(updateStaff, {});
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <form action={action} className="flex gap-1.5">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="op" value="role" />
          <select name="role" defaultValue={role} aria-label="Role" className="field py-1 text-xs">{roles.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
          <button disabled={pending} className="qbtn">Change</button>
        </form>
        {[[active ? "pause" : "unpause", active ? "Pause" : "Unpause"], ["reset", "Reset password"], ["remove", "Remove"]].map(([op, label]) => (
          <form key={op} action={action}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="op" value={op} />
            {op === "remove" ? (
              <ConfirmButton disabled={pending} message="Remove this person's login?" confirmLabel="Yes, remove" className="qbtn border-red-500/40 text-red-300">{label}</ConfirmButton>
            ) : (
              <button disabled={pending} className="qbtn">{label}</button>
            )}
          </form>
        ))}
      </div>
      <Result s={s} />
    </div>
  );
}
