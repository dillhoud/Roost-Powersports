/** Photo upload checks shared by the browser (fast feedback) and the upload route (enforced). */

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/heic", "image/heif"] as const;
export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
export const MAX_LOGO_BYTES = 5 * 1024 * 1024;
const EXT = /\.(jpe?g|png|webp|avif|heic|heif)$/i;

/** A friendly reason the file can't be uploaded, or null if it's fine. */
export function imageFileProblem(f: { name: string; type: string; size: number }, maxBytes = MAX_PHOTO_BYTES): string | null {
  const typeOk = (IMAGE_TYPES as readonly string[]).includes(f.type.toLowerCase()) || (!f.type && EXT.test(f.name));
  if (!typeOk) return `${f.name} isn't a photo Roost can use. Use JPG, PNG, WebP or HEIC.`;
  if (f.size === 0) return `${f.name} is empty.`;
  if (f.size > maxBytes) return `${f.name} is ${(f.size / 1024 / 1024).toFixed(0)} MB. The limit is ${maxBytes / 1024 / 1024} MB.`;
  return null;
}

/** Upload paths the server accepts: listings/<dealerId>/<name>.<image ext> or logos/<dealerId>/... */
export function safeUploadPath(pathname: string, dealerId: string): "listing" | "logo" | null {
  if (pathname.includes("..") || pathname.includes("\\") || pathname.length > 200 || !EXT.test(pathname)) return null;
  const rest = (p: string) => pathname.startsWith(p) && /^[a-zA-Z0-9._-]+$/.test(pathname.slice(p.length));
  if (rest(`listings/${dealerId}/`)) return "listing";
  if (rest(`logos/${dealerId}/`)) return "logo";
  return null;
}

/** Turns errors from the upload library into something a dealer can act on. */
export function uploadErrorMessage(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/session|log ?in|401/i.test(m)) return "Your login expired. Log in again, then retry.";
  if (/not allowed|403/i.test(m)) return "Your role can't upload these photos.";
  if (/too many|429/i.test(m)) return "Lots of uploads just now. Wait a minute and retry.";
  if (/size|too large|exceed/i.test(m)) return "That file is too large.";
  if (/content.?type|type/i.test(m)) return "That file type isn't allowed. Use JPG, PNG, WebP or HEIC.";
  if (/network|fetch|offline|timeout/i.test(m)) return "The connection dropped. Check your signal and retry.";
  return "The upload didn't go through. Please retry.";
}

/**
 * Is this a spreadsheet saved as CSV (or tab/semicolon text)? Catches the common mistakes:
 * uploading the .xlsx itself, a PDF, or a photo. Returns a friendly reason, or null.
 */
export function csvFileProblem(name: string, head: Uint8Array): string | null {
  if (/\.(xlsx?|xlsm|numbers|ods)$/i.test(name) || (head[0] === 0x50 && head[1] === 0x4b)) {
    return "That's an Excel/Numbers file. In your spreadsheet choose File → Save As (or Download) → CSV, then upload the .csv.";
  }
  if (head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46) return "That's a PDF. Export your inventory as a CSV from your dealer system or spreadsheet.";
  if (head.includes(0)) return "That file isn't text. Upload a CSV (comma-separated) file.";
  if (name && !/\.(csv|txt|tsv)$/i.test(name)) return "Upload a .csv file (a spreadsheet saved as CSV).";
  return null;
}

export const MAX_SCREENSHOT_BYTES = 2 * 1024 * 1024;

/** A screenshot's real type from its first bytes (the browser's claim isn't trusted), or null. */
export function screenshotType(head: Uint8Array): "image/png" | "image/jpeg" | "image/webp" | null {
  if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) return "image/png";
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "image/jpeg";
  const ascii = (a: number, b: number) => String.fromCharCode(...head.slice(a, b));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}
