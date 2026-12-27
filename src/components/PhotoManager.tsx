"use client";

import { imageFileProblem, uploadErrorMessage } from "@/lib/upload-check";
import { Photo } from "./Photo";
import { useEffect, useRef, useState } from "react";

/**
 * Edits a listing's photo list: upload from the device (when Vercel Blob is set up), paste
 * links, reorder, remove. The first photo is the cover. Submits as a hidden "photos" field,
 * one URL per line.
 */
export function PhotoManager({
  initial,
  dealerId,
  uploadsEnabled,
  onChange,
}: {
  initial: string[];
  dealerId: string;
  uploadsEnabled: boolean;
  /** Told the photo list whenever it changes (the listing form's completeness meter uses it). */
  onChange?: (photos: string[]) => void;
}) {
  const [photos, setPhotos] = useState<string[]>(initial);
  const [busy, setBusy] = useState<string | null>(null);
  /** Upload progress of the current file, 0–100. */
  const [pct, setPct] = useState(0);
  useEffect(() => onChange?.(photos), [photos, onChange]);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const { upload } = await import("@vercel/blob/client");
    const list = Array.from(files).slice(0, 40 - photos.length);
    for (const [n, file] of list.entries()) {
      setBusy(`Uploading ${n + 1} of ${list.length}`);
      setPct(0);
      const problem = imageFileProblem(file);
      if (problem) {
        setError(problem);
        continue;
      }
      try {
        const body = await shrink(file);
        let safe = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/\.(heic|png|webp|avif)$/i, ".jpg");
        if (!/\.(jpe?g|png|webp|avif|heic|heif)$/i.test(safe)) safe = `${safe || "photo"}.jpg`;
        const blob = await upload(`listings/${dealerId}/${safe}`, body, {
          access: "public",
          handleUploadUrl: "/api/dealer/photos",
          contentType: body.type || file.type,
          onUploadProgress: (e) => setPct(Math.round(e.percentage)),
        });
        // Show each photo as soon as it's up, so a long batch visibly makes progress.
        setPhotos((p) => [...p, blob.url]);
      } catch (e) {
        setError(`Couldn't upload ${file.name}. ${uploadErrorMessage(e)}`);
      }
    }
    setBusy(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function addLink() {
    const urls = link.split(/[\s|;]+/).filter((u) => /^https?:\/\/\S+$/i.test(u));
    if (!urls.length) return setError("Paste a full link starting with https://");
    setPhotos((p) => [...p, ...urls].slice(0, 40));
    setLink("");
    setError(null);
  }

  const move = (i: number, d: number) =>
    setPhotos((p) => {
      const j = i + d;
      if (j < 0 || j >= p.length) return p;
      const next = [...p];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <div>
      <input type="hidden" name="photos" value={photos.join("\n")} />
      {photos.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {photos.map((p, i) => (
            <li key={p + i} className="overflow-hidden rounded-sm border border-carbon-700 bg-carbon-950">
              <div className="relative aspect-[4/3]">
                <Photo src={p} alt="" sizes="200px" />
                {i === 0 && <span className="absolute left-1 top-1 rounded-sm bg-brand-500 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">Cover</span>}
              </div>
              <div className="flex justify-between gap-1 p-1 text-xs">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="px-2 py-1 text-zinc-400 hover:text-white disabled:opacity-30" aria-label="Move earlier">←</button>
                {i !== 0 && <button type="button" onClick={() => setPhotos((ps) => [p, ...ps.filter((_, k) => k !== i)])} className="px-1 py-1 text-zinc-400 hover:text-white">Make cover</button>}
                <button type="button" onClick={() => setPhotos((ps) => ps.filter((_, k) => k !== i))} className="px-2 py-1 text-red-400 hover:text-red-300" aria-label="Remove photo">✕</button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === photos.length - 1} className="px-2 py-1 text-zinc-400 hover:text-white disabled:opacity-30" aria-label="Move later">→</button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-sm border border-dashed border-carbon-700 p-6 text-center text-sm text-zinc-500">No photos yet. Listings with photos get far more enquiries.</p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        {uploadsEnabled ? (
          <label className={`btn-ghost relative cursor-pointer overflow-hidden ${busy ? "pointer-events-none" : ""}`} aria-busy={!!busy}>
            {busy && <span className="absolute inset-y-0 left-0 bg-brand-500/25 transition-[width]" style={{ width: `${pct}%` }} aria-hidden />}
            <span className="relative">{busy ? `${busy} · ${pct}%` : "Upload photos"}</span>
            <input ref={fileRef} type="file" accept="image/*" multiple className="sr-only" disabled={!!busy} onChange={(e) => onFiles(e.target.files)} />
          </label>
        ) : (
          <span className="text-xs text-zinc-500">Photo uploads switch on once a Blob store is connected. Until then, paste photo links.</span>
        )}
        <div className="flex min-w-64 flex-1 gap-2">
          <input value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addLink(); } }} placeholder="…or paste a photo link (https://…)" className="field" aria-label="Photo link" />
          <button type="button" onClick={addLink} className="btn-ghost">Add</button>
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </div>
  );
}

/** Scales big phone photos down to 2000px JPEG before upload. Falls back to the original file. */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.type === "image/jpeg" && file.size < 2_500_000) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((res) => canvas.toBlob((b) => res(b ?? file), "image/jpeg", 0.85));
  } catch {
    return file;
  }
}
