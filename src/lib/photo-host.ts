/** Shared by server and browser code: is this photo already in Roost's own storage? */

/** Vercel Blob public URLs look like https://<store>.public.blob.vercel-storage.com/… */
export const BLOB_HOST_SUFFIX = ".public.blob.vercel-storage.com";

export function isStoredPhoto(url: string) {
  if (url.startsWith("/uploads/") || url.startsWith("/img/")) return true;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname.endsWith(BLOB_HOST_SUFFIX);
  } catch {
    return false;
  }
}
