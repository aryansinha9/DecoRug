"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteDocument, deleteImage, reorderImages, updateImage } from "@/app/dashboard/actions/products";
import { prepareImage } from "@/lib/client/upload";
import { ActionForm, Select, Text } from "./form";

const KINDS = ["FULL", "DETAIL", "EDGE", "ROOM", "SCALE", "INSTALLED", "SAMPLE", "OTHER"].map((k) => ({ value: k, label: k.charAt(0) + k.slice(1).toLowerCase() }));

export async function uploadMedia(files: File[], params: Record<string, string>) {
  const fd = new FormData();
  for (const f of files) fd.append("file", f.type.startsWith("image/") ? await prepareImage(f, 2400, 0.88) : f);
  const res = await fetch(`/api/dashboard/media?${new URLSearchParams(params)}`, { method: "POST", body: fd });
  const data = (await res.json()) as { files?: { url: string; id?: string }[]; error?: string };
  if (!res.ok) throw new Error(data.error ?? "Upload failed");
  return data.files ?? [];
}

type Img = { id: string; url: string; alt: string | null; kind: string };

/** Upload, drag to reorder, label and remove product photos (§13 "Photos (drag to reorder)"). */
export function PhotoManager({ productId, images, canEdit }: { productId: string; images: Img[]; canEdit: boolean }) {
  const router = useRouter();
  const [order, setOrder] = useState(images.map((i) => i.id));
  const [dragging, setDragging] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const byId = new Map(images.map((i) => [i.id, i]));
  // Keep local order in sync when the server list changes (upload/delete).
  const ids = images.map((i) => i.id).join();
  const [lastIds, setLastIds] = useState(ids);
  if (ids !== lastIds) {
    setLastIds(ids);
    setOrder(images.map((i) => i.id));
  }

  const persist = (next: string[]) => {
    setOrder(next);
    startTransition(async () => {
      await reorderImages(productId, next);
      router.refresh();
    });
  };

  const move = (id: string, dir: -1 | 1) => {
    const i = order.indexOf(id);
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    persist(next);
  };

  return (
    <div className="space-y-4">
      {canEdit && (
        <div>
          <label className="btn cursor-pointer">
            {busy ? "Uploading…" : "Upload photos"}
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="sr-only"
              disabled={busy}
              onChange={async (e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                if (!files.length) return;
                setBusy(true);
                setError(null);
                try {
                  await uploadMedia(files, { purpose: "product-image", productId });
                  router.refresh();
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Upload failed");
                } finally {
                  setBusy(false);
                }
              }}
            />
          </label>
          <p className="hint">Aim for at least 4: full rug, texture close-up, edge detail, styled room, and one with something for scale. First photo is the main image.</p>
          {error && <p className="field-error">{error}</p>}
        </div>
      )}
      {order.length === 0 && <p className="text-sm muted">No photos yet.</p>}
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {order.map((id, n) => {
          const img = byId.get(id);
          if (!img) return null;
          return (
            <li
              key={id}
              draggable={canEdit}
              onDragStart={() => setDragging(id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (!dragging || dragging === id) return;
                const next = order.filter((x) => x !== dragging);
                next.splice(next.indexOf(id), 0, dragging);
                setDragging(null);
                persist(next);
              }}
              className={`card p-2 ${dragging === id ? "opacity-50" : ""}`}
            >
              <div className="relative aspect-[4/3] cursor-move bg-surface">
                <Image src={img.url} alt={img.alt ?? ""} fill sizes="300px" unoptimized={img.url.endsWith(".svg")} className="object-cover" />
                {n === 0 && <span className="badge absolute left-1 top-1 bg-foreground text-background">Main</span>}
              </div>
              <ActionForm action={updateImage.bind(null, img.id)} submitLabel="Save" className="mt-2 space-y-2">
                <Text name="alt" label="Alt text" defaultValue={img.alt} />
                <Select name="kind" label="Shot" options={KINDS} defaultValue={img.kind} />
              </ActionForm>
              {canEdit && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-sm" onClick={() => move(id, -1)} disabled={n === 0} aria-label="Move earlier">
                    ←
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => move(id, 1)} disabled={n === order.length - 1} aria-label="Move later">
                    →
                  </button>
                  <button
                    type="button"
                    className="btn-danger btn-sm"
                    onClick={() =>
                      confirm("Remove this photo?") &&
                      startTransition(async () => {
                        await deleteImage(id);
                        router.refresh();
                      })
                    }
                  >
                    Remove
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function DocumentManager({ productId, documents }: { productId: string; documents: { id: string; title: string; url: string }[] }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  return (
    <div className="space-y-3">
      <ul className="space-y-1 text-sm">
        {documents.map((d) => (
          <li key={d.id} className="flex items-center gap-3">
            <a href={d.url} target="_blank" rel="noopener">
              {d.title}
            </a>
            <button
              type="button"
              className="btn-link text-danger"
              onClick={() =>
                confirm("Remove this document?") &&
                startTransition(async () => {
                  await deleteDocument(d.id);
                  router.refresh();
                })
              }
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-sm">
          Title
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Warranty (PDF)" />
        </label>
        <label className="btn cursor-pointer">
          {busy ? "Uploading…" : "Upload PDF"}
          <input
            type="file"
            accept="application/pdf"
            className="sr-only"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              setBusy(true);
              setError(null);
              try {
                await uploadMedia([f], { purpose: "product-document", productId, title: title || f.name });
                setTitle("");
                router.refresh();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Upload failed");
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
      </div>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

/** A URL field with an upload button — for type heroes, guide images, gallery photos. */
export function ImageUrlField({ name, label, defaultValue }: { name: string; label: string; defaultValue?: string | null }) {
  const [url, setUrl] = useState(defaultValue ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <label className="label" htmlFor={`img-${name}`}>
        {label}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input id={`img-${name}`} name={name} value={url} onChange={(e) => setUrl(e.target.value)} className="input flex-1" placeholder="Upload or paste an image URL" />
        <label className="btn btn-sm cursor-pointer">
          {busy ? "Uploading…" : "Upload"}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              setBusy(true);
              setError(null);
              try {
                const [file] = await uploadMedia([f], { purpose: "general" });
                setUrl(file.url);
              } catch (err) {
                setError(err instanceof Error ? err.message : "Upload failed");
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
      </div>
      {url && (
        <div className="relative mt-2 aspect-[4/3] w-40 bg-surface">
          <Image src={url} alt="" fill sizes="160px" unoptimized className="object-cover" />
        </div>
      )}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
