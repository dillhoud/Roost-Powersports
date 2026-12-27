import { requireMember } from "@/lib/dealer-auth";
import { prisma } from "@/lib/db";
import { ROLES, assignableRoles, canManage, roleLabel } from "@/lib/dealer-roles";
import { shortDate } from "@/lib/format";
import { AddStaff, StaffControls } from "./TeamForms";

export default async function TeamPage() {
  const m = await requireMember("manage_staff");
  const staff = await prisma.dealerUser.findMany({ where: { dealerId: m.dealer.id }, orderBy: [{ active: "desc" }, { createdAt: "asc" }] });
  const roles = assignableRoles(m.role).map((id) => ({ id, label: roleLabel(id) }));
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Team</h1>
        <p className="mt-1 text-sm text-zinc-500">Give your staff their own logins instead of sharing yours. Each person only gets what their role needs.</p>
      </div>

      <section className="card overflow-x-auto p-0">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="eyebrow border-b border-carbon-800 text-left text-zinc-500">
              <th className="p-3 font-semibold">Person</th>
              <th className="p-3 font-semibold">Role</th>
              <th className="p-3 font-semibold">Last login</th>
              <th className="p-3 font-semibold" />
            </tr>
          </thead>
          <tbody className="divide-y divide-carbon-800">
            <tr>
              <td className="p-3"><div className="font-medium text-zinc-200">{m.dealer.name}</div><div className="text-xs text-zinc-500">{m.dealer.email}</div></td>
              <td className="p-3 text-zinc-300">Owner</td>
              <td className="p-3 text-xs text-zinc-500">{m.dealer.lastLoginAt ? shortDate(m.dealer.lastLoginAt.toISOString().slice(0, 10)) : "—"}</td>
              <td className="p-3 text-xs text-zinc-600">Dealership login</td>
            </tr>
            {staff.map((u) => (
              <tr key={u.id} className={u.active ? "" : "opacity-60"}>
                <td className="p-3"><div className="font-medium text-zinc-200">{u.name || u.email}{!u.active && <span className="ml-2 text-xs text-amber-300">paused</span>}</div><div className="text-xs text-zinc-500">{u.email}</div></td>
                <td className="p-3 text-zinc-300">{roleLabel(u.role)}</td>
                <td className="p-3 text-xs text-zinc-500">{u.lastLoginAt ? shortDate(u.lastLoginAt.toISOString().slice(0, 10)) : "Never"}</td>
                <td className="p-3">{m.user?.id !== u.id && canManage(m.role, u.role) ? <StaffControls id={u.id} role={u.role} active={u.active} roles={roles} /> : <span className="text-xs text-zinc-600">{m.user?.id === u.id ? "You" : "Owner only"}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <AddStaff roles={roles} />

      <section className="card p-5 text-sm">
        <h2 className="font-semibold text-white">What each role can do</h2>
        <dl className="mt-3 space-y-2">
          {ROLES.map((r) => (
            <div key={r.id} className="grid gap-1 sm:grid-cols-[10rem_1fr]">
              <dt className="font-semibold text-zinc-200">{r.label}</dt>
              <dd className="text-zinc-400">{r.explain}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-zinc-600">No role can close the dealership&apos;s Roost account. Contact Roost for that.</p>
      </section>
    </div>
  );
}
