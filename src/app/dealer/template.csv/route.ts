import { csvCell } from "@/lib/csv";
import { TEMPLATE_COLUMNS } from "@/lib/listing-input";

/** The inventory upload template, with one example row. */
export function GET() {
  const body = [TEMPLATE_COLUMNS.map((c) => csvCell(c[0])).join(","), TEMPLATE_COLUMNS.map((c) => csvCell(c[1])).join(",")].join("\r\n") + "\r\n";
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="roost-inventory-template.csv"',
    },
  });
}
