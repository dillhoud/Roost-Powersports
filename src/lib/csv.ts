/**
 * Parses CSV text (RFC 4180: quoted fields, "" escapes, commas and newlines inside quotes,
 * CRLF or LF line endings, optional UTF-8 BOM). Skips completely empty lines.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
      continue;
    }
    if (c === '"' && field === "") quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((f) => f.trim() !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== "")) rows.push(row);
  return rows;
}

/** Rows as objects keyed by normalised header ("Stock #" → "stock"). */
export function csvRecords(text: string): { headers: string[]; records: Record<string, string>[] } {
  const [head, ...body] = parseCsv(text);
  if (!head) return { headers: [], records: [] };
  const headers = head.map(normalizeHeader);
  return {
    headers,
    records: body.map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim()]))),
  };
}

export function normalizeHeader(h: string) {
  return h.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/** Quotes a value for CSV output. */
export function csvCell(v: string | number) {
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * Like csvCell, for text other people typed (e.g. buyer messages): a leading = + - @ or tab could
 * run as a formula when the file is opened in Excel or Sheets, so it's prefixed with a quote.
 */
export function csvSafeCell(v: string | number) {
  const s = String(v);
  return csvCell(typeof v === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s);
}
