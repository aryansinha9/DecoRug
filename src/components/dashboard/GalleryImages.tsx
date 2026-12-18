"use client";

import Image from "next/image";
import { useState } from "react";
import { UploadError, uploadMedia } from "./media";

export function GalleryImages({ initial }: { initial: { url: string; alt?: string }[] }) {
  const [images, setImages] = useState(initial.map((i) => ({ url: i.url, alt: i.alt ?? "" })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <fieldset>
      <legend className="label">Photos</legend>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {images.map((img, i) => (
          <li key={img.url} className="card p-2">
            <div className="relative aspect-[4/3] bg-surface">
              <Image src={img.url} alt={img.alt} fill sizes="200px" unoptimized className="object-cover" />
            </div>
            <input type="hidden" name="imageUrl" value={img.url} />
            <input name="imageAlt" value={img.alt} onChange={(e) => setImages((x) => x.map((y, n) => (n === i ? { ...y, alt: e.target.value } : y)))} placeholder="Alt text" className="input mt-2 text-xs" />
            <button type="button" className="btn-link mt-1 text-xs text-danger" onClick={() => setImages((x) => x.filter((_, n) => n !== i))}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      <label className="btn btn-sm mt-3 cursor-pointer">
        {busy ? "Uploading…" : "Upload photos"}
        <input
          type="file"
          multiple
          accept="image/*"
          className="sr-only"
          onChange={async (e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (!files.length) return;
            setBusy(true);
            setError(null);
            try {
              const uploaded = await uploadMedia(files, { purpose: "general" });
              setImages((x) => [...x, ...uploaded.map((u) => ({ url: u.url, alt: "" }))]);
            } catch (err) {
              // Keep the photos that did upload.
              if (err instanceof UploadError) setImages((x) => [...x, ...err.files.map((u) => ({ url: u.url, alt: "" }))]);
              setError(err instanceof Error ? err.message : "Upload failed");
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
      <p className="hint">Remember to save after uploading.</p>
      {error && <p className="field-error">{error}</p>}
    </fieldset>
  );
}
