"use client";

import Image from "next/image";
import { useRef, useState } from "react";

type GalleryImage = { url: string; alt: string };

/** Main image, thumbnails, and tap-to-zoom in a native <dialog>. */
export function Gallery({ images, name }: { images: GalleryImage[]; name: string }) {
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  if (!images.length) {
    return <div className="flex aspect-[4/3] items-center justify-center bg-surface text-sm muted">Photos coming soon</div>;
  }
  const current = images[Math.min(index, images.length - 1)];
  const unopt = (u: string) => u.endsWith(".svg");

  return (
    <div>
      <button type="button" className="relative block aspect-[4/3] w-full cursor-zoom-in overflow-hidden bg-surface" onClick={() => dialog.current?.showModal()} aria-label={`Zoom: ${current.alt}`}>
        <Image src={current.url} alt={current.alt} fill priority sizes="(max-width: 768px) 100vw, 50vw" unoptimized={unopt(current.url)} className="object-cover" />
      </button>
      {images.length > 1 && (
        <ul className="mt-2 grid grid-cols-5 gap-2" aria-label={`${name} photos`}>
          {images.map((img, i) => (
            <li key={img.url}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-current={i === index}
                aria-label={img.alt}
                className={`relative block aspect-square w-full overflow-hidden border ${i === index ? "border-foreground" : "border-transparent"}`}
              >
                <Image src={img.url} alt="" fill sizes="80px" unoptimized={unopt(img.url)} className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <dialog ref={dialog} className="m-auto h-[90vh] w-[95vw] max-w-5xl bg-background p-0 backdrop:bg-black/70" onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
        <div className="relative h-full w-full">
          <Image src={current.url} alt={current.alt} fill sizes="95vw" unoptimized={unopt(current.url)} className="object-contain" />
          <button type="button" className="btn absolute right-2 top-2 bg-background" onClick={() => dialog.current?.close()}>
            Close
          </button>
          {images.length > 1 && (
            <div className="absolute inset-x-0 bottom-2 flex justify-center gap-2">
              <button type="button" className="btn bg-background" onClick={() => setIndex((index - 1 + images.length) % images.length)}>
                Previous
              </button>
              <button type="button" className="btn bg-background" onClick={() => setIndex((index + 1) % images.length)}>
                Next
              </button>
            </div>
          )}
        </div>
      </dialog>
    </div>
  );
}
