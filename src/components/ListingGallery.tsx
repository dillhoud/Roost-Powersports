"use client";

import { useState } from "react";

/** Dealer photos: a large image with arrows and a thumbnail strip. Plain <img> so any photo host works. */
export function ListingGallery({ photos, alt }: { photos: string[]; alt: string }) {
  const [i, setI] = useState(0);
  const go = (d: number) => setI((n) => (n + d + photos.length) % photos.length);
  return (
    <div className="card overflow-hidden">
      <div className="relative aspect-[4/3] bg-carbon-950 sm:aspect-[16/10]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photos[i]} alt={`${alt} — photo ${i + 1} of ${photos.length}`} className="h-full w-full object-contain" />
        {photos.length > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className="absolute left-2 top-1/2 -translate-y-1/2 rounded-sm bg-black/60 px-3 py-2 text-lg text-white hover:bg-black/80">‹</button>
            <button type="button" onClick={() => go(1)} aria-label="Next photo" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm bg-black/60 px-3 py-2 text-lg text-white hover:bg-black/80">›</button>
            <span className="absolute bottom-2 right-2 rounded-sm bg-black/60 px-2 py-0.5 text-xs text-white">{i + 1} / {photos.length}</span>
          </>
        )}
      </div>
      {photos.length > 1 && (
        <div className="flex gap-2 overflow-x-auto border-t border-carbon-800 p-2">
          {photos.map((p, n) => (
            <button key={p + n} type="button" onClick={() => setI(n)} aria-label={`Show photo ${n + 1}`} className={`h-16 w-24 shrink-0 overflow-hidden rounded-sm border-2 ${n === i ? "border-brand-500" : "border-transparent opacity-70 hover:opacity-100"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
