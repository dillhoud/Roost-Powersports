/** Dealer staff roles and what each can do. The dealership's own login is always the owner. */
export const ROLES = [
  { id: "owner", label: "Owner", explain: "Everything, including business details, locations and plan." },
  { id: "manager", label: "Manager", explain: "Listings, leads, staff and lead-email settings. Not business details or plan." },
  { id: "salesperson", label: "Salesperson", explain: "Sees and works leads. Can view inventory but not edit it." },
  { id: "inventory", label: "Inventory staff", explain: "Adds, edits and uploads listings. Doesn't see leads." },
  { id: "read_only", label: "Read-only", explain: "Can look at inventory, leads and analytics. Can't change anything." },
] as const;
export type Role = (typeof ROLES)[number]["id"];
export const roleLabel = (r: string) => ROLES.find((x) => x.id === r)?.label ?? r;

const PERMS = {
  edit_listings: ["owner", "manager", "inventory"],
  view_leads: ["owner", "manager", "salesperson", "read_only"],
  manage_leads: ["owner", "manager", "salesperson"],
  manage_staff: ["owner", "manager"],
  /** Lead recipients and new-listing defaults. */
  preferences: ["owner", "manager"],
  /** Business name, address, contact info, logo, hours, locations, plan. */
  business: ["owner"],
} as const satisfies Record<string, readonly Role[]>;
export type Permission = keyof typeof PERMS;

export const can = (role: Role, p: Permission) => (PERMS[p] as readonly Role[]).includes(role);

/** Roles a person can hand out. Owners can add managers; managers can add everyone below them. */
export function assignableRoles(actor: Role): Role[] {
  if (actor === "owner") return ["manager", "salesperson", "inventory", "read_only"];
  if (actor === "manager") return ["salesperson", "inventory", "read_only"];
  return [];
}

/** Whether `actor` may change or remove a staff member who has `target` role. */
export const canManage = (actor: Role, target: Role) => assignableRoles(actor).includes(target);
