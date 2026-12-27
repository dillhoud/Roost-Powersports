"use client";

import { useRef, useState } from "react";

/** Logo: upload a file (when photo storage is set up) or paste a link. Submits as `logoUrl`. */
export function LogoField({ initial, dealerId, uploadsEnabled }: { initial: string; dealerId: string; uploadsEnabled: boolean }) {
  const [url, setUrl] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setError("That file is over 5 MB. Try a smaller logo.");
    setError(null);
    setBusy(true);
    try {
      const { upload } = await import("@vercel/blob/client");
      const safe = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-");
      const blob = await upload(`logos/${dealerId}/${safe}`, file, { access: "public", handleUploadUrl: "/api/dealer/photos", contentType: file.type });
      setUrl(blob.url);
    } catch (e) {
      setError(`Couldn't upload the logo: ${(e as Error).message}`);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div>
      <span className="label">Logo</span>
      <input type="hidden" name="logoUrl" value={url} />
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-carbon-700 bg-white p-1.5">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="Your logo" className="max-h-full max-w-full object-contain" onError={() => setError("That logo link didn't load. Check it opens in your browser.")} />
          ) : (
            <span className="text-center text-[10px] font-semibold uppercase text-zinc-400">No logo</span>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          {uploadsEnabled && (
            <div className="flex flex-wrap gap-2">
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
              <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="btn-ghost disabled:opacity-60">
                {busy ? "Uploading…" : url ? "Replace logo" : "Upload logo"}
              </button>
              {url && <button type="button" onClick={() => setUrl("")} className="text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-white">Remove</button>}
            </div>
          )}
          <input
            value={url}
            onChange={(e) => { setUrl(e.target.value.trim()); setError(null); }}
            placeholder={uploadsEnabled ? "…or paste a link to your logo (https://)" : "Paste a link to your logo (https://)"}
            className="field"
          />
        </div>
      </div>
      <span className="mt-1 block text-xs text-zinc-600">A square or wide logo on a plain background works best. Shown on your dealer page.</span>
      {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
    </div>
  );
}
