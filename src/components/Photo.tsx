import Image from "next/image";
import { isStoredPhoto } from "@/lib/photo-host";

/**
 * A listing photo that fills its (relatively positioned) parent. Photos in our own storage get
 * resized thumbnails via next/image; links still pointing at a dealer's site (not copied yet,
 * or storage not set up) fall back to a plain image.
 */
export function Photo({ src, alt, sizes, className = "object-cover", priority }: { src: string; alt: string; sizes: string; className?: string; priority?: boolean }) {
  if (isStoredPhoto(src)) {
    return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={className} />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} decoding="async" className={`absolute inset-0 h-full w-full ${className}`} />;
}
