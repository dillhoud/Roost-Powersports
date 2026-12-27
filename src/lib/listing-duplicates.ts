/** Minimal listing shape for duplicate checks. */
export interface DupCandidate {
  id?: string;
  dealerId: string;
  year: number;
  make: string;
  model: string;
  trim: string;
  price: number;
  usage: number;
  vin: string | null;
  stockNumber: string | null;
  status: string;
}

export interface DupWarning {
  kind: "vin" | "stock" | "likely";
  message: string;
  /** The other listing, when it's in this dealer's inventory. */
  otherId?: string;
}

const CLOSED = new Set(["sold", "archived"]);
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const title = (o: DupCandidate) => `${o.year} ${o.make} ${o.model}${o.stockNumber ? ` (stock #${o.stockNumber})` : ""}`;

/**
 * Warnings for a listing against others: the same VIN anywhere on Roost, the same stock # in this
 * dealer's inventory, or a unit in this dealer's open inventory that looks like the same machine.
 * Warnings never block saving; the dealer decides.
 */
export function duplicateWarnings(c: DupCandidate, others: DupCandidate[]): DupWarning[] {
  const out: DupWarning[] = [];
  for (const o of others) {
    if (c.id && o.id === c.id) continue;
    const mine = o.dealerId === c.dealerId;
    if (c.vin && o.vin && c.vin.toUpperCase() === o.vin.toUpperCase() && c.vin.length >= 6) {
      out.push(
        mine
          ? { kind: "vin", message: `Same VIN as your ${title(o)}.`, otherId: o.id }
          : { kind: "vin", message: "Another dealer on Roost has a unit with this VIN. Check the VIN is right." },
      );
      continue;
    }
    if (!mine) continue;
    if (c.stockNumber && o.stockNumber && c.stockNumber.toLowerCase() === o.stockNumber.toLowerCase()) {
      out.push({ kind: "stock", message: `Stock # ${c.stockNumber} is already used by your ${o.year} ${o.make} ${o.model}.`, otherId: o.id });
      continue;
    }
    const same = o.year === c.year && norm(o.make) === norm(c.make) && norm(o.model) === norm(c.model) && norm(o.trim) === norm(c.trim);
    const close = Math.abs(o.price - c.price) <= Math.max(250, c.price * 0.02) || (c.usage > 0 && Math.abs(o.usage - c.usage) <= Math.max(10, c.usage * 0.02));
    if (same && close && !CLOSED.has(o.status)) out.push({ kind: "likely", message: `Looks like your ${title(o)}: same model, similar price or usage.`, otherId: o.id });
  }
  return out;
}
