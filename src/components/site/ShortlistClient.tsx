"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { removeFromShortlist, changeShortlistSize, shortlist, type ShortlistItem } from "@/lib/client/shortlist";
import { createLocalStore } from "@/lib/client/store";
import { compareStore, MAX_COMPARE } from "@/lib/client/compare";
import { formatPrice } from "@/lib/format";
import { STOCK_LABELS, type StockStatus } from "@/lib/stock";
import { ContactFields, EnquiryForm, Field, type FormAction } from "../forms/EnquiryForm";
import { useHydrated } from "./client-bits";

export type LookupProduct = {
  id: string;
  category: "RUG" | "FLOORING" | "CARPET";
  name: string;
  href: string;
  image: { url: string; alt: string } | null;
  subtitle: string;
  typeSlug?: string | null;
  variants: { id: string; label: string; sku: string; status: StockStatus; priceCents: number | null }[];
};

/** Finder answers kept on the device so they can travel with a shortlist. */
export const finderAnswersStore = createLocalStore<Record<string, unknown> | null>("dch.finder.v1", null, (v) =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : null,
);

const EMPTY = new Map<string, LookupProduct>();

export function useProducts(ids: string[]) {
  const [loaded, setLoaded] = useState<{ key: string; map: Map<string, LookupProduct> } | null>(null);
  const key = ids.slice().sort().join(",");
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    fetch(`/api/products?ids=${key}`)
      .then((r) => r.json())
      .then((d: { products: LookupProduct[] }) => {
        if (!cancelled) setLoaded({ key, map: new Map(d.products.map((p) => [p.id, p])) });
      })
      .catch(() => !cancelled && setLoaded({ key, map: new Map() }));
    return () => {
      cancelled = true;
    };
  }, [key]);
  if (!key) return EMPTY;
  return loaded?.key === key ? loaded.map : null;
}

export function ShortlistView({ action, token, compact = false }: { action: FormAction; token: string; compact?: boolean }) {
  const hydrated = useHydrated();
  const items = shortlist.useStore();
  const finder = finderAnswersStore.useStore();
  const products = useProducts(items.map((i) => i.productId));
  const compareIds = compareStore.useStore();

  const rows = useMemo(
    () =>
      items
        .map((i) => ({ item: i, product: products?.get(i.productId) }))
        .filter((r): r is { item: ShortlistItem; product: LookupProduct } => !!r.product),
    [items, products],
  );

  if (!hydrated || products === null) return <p className="py-8 muted">Loading your shortlist…</p>;

  if (!rows.length) {
    return (
      <div className="panel my-6">
        <p>Your shortlist is empty. Tap ♡ on any rug, floor or carpet to save it here — no account needed.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/rugs" className="btn-primary">
            Browse rugs
          </Link>
          <Link href="/rugs/finder" className="btn">
            Try the Rug Finder
          </Link>
        </div>
      </div>
    );
  }

  const rugRows = rows.filter((r) => r.product.category === "RUG");
  const surfaceRows = rows.filter((r) => r.product.category !== "RUG");
  const deliveryHref = `/rugs/request-delivery?items=${rugRows.map((r) => `${r.product.id}${r.item.variantId ? `:${r.item.variantId}` : ""}`).join(",")}`;
  const quoteHref = `/quote?products=${surfaceRows.map((r) => r.product.id).join(",")}`;

  return (
    <div className="space-y-8">
      <ul className="divide-y divide-border border-y border-border">
        {rows.map(({ item, product }) => {
          const v = product.variants.find((x) => x.id === item.variantId);
          return (
            <li key={`${item.productId}:${item.variantId}`} className="flex gap-4 py-4">
              <Link href={product.href} className="relative block aspect-square w-24 shrink-0 overflow-hidden bg-surface">
                {product.image && <Image src={product.image.url} alt={product.image.alt} fill sizes="96px" unoptimized={product.image.url.endsWith(".svg")} className="object-cover" />}
              </Link>
              <div className="flex flex-1 flex-col gap-1">
                <Link href={product.href} className="font-medium">
                  {product.name}
                </Link>
                <p className="text-xs muted">{product.subtitle}</p>
                {product.category === "RUG" && (
                  <label className="text-sm">
                    <span className="sr-only">Size</span>
                    <select className="input mt-1 w-auto" value={item.variantId ?? ""} onChange={(e) => changeShortlistSize(item.productId, item.variantId, e.target.value || null)}>
                      <option value="">Size not chosen</option>
                      {product.variants.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {v && (
                  <p className="text-xs">
                    <span className={`badge badge-${v.status.toLowerCase()}`}>{STOCK_LABELS[v.status]}</span>
                    {v.priceCents != null && <span className="ml-2">{formatPrice(v.priceCents)}</span>}
                  </p>
                )}
                <div className="flex flex-wrap gap-3 pt-1 text-sm">
                  <button type="button" className="btn-link" onClick={() => removeFromShortlist(item.productId, item.variantId)}>
                    Remove
                  </button>
                  {product.category === "RUG" && !compact && (
                    <button
                      type="button"
                      className="btn-link"
                      disabled={!compareIds.includes(product.id) && compareIds.length >= MAX_COMPARE}
                      onClick={() =>
                        compareStore.write(compareIds.includes(product.id) ? compareIds.filter((x) => x !== product.id) : [...compareIds, product.id])
                      }
                    >
                      {compareIds.includes(product.id) ? "Remove from compare" : "Compare"}
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {!compact && (
        <div className="flex flex-wrap gap-2">
          {rugRows.length > 0 && (
            <Link href={deliveryHref} className="btn">
              Request delivery for these rugs
            </Link>
          )}
          {surfaceRows.length > 0 && (
            <Link href={quoteHref} className="btn">
              Get a quote for flooring &amp; carpet
            </Link>
          )}
          {rugRows.length >= 2 && (
            <Link href={`/rugs/compare?ids=${rugRows.slice(0, 3).map((r) => r.product.id).join(",")}`} className="btn">
              Compare rugs
            </Link>
          )}
        </div>
      )}

      <section className="panel" id={compact ? undefined : "send-shortlist"} aria-labelledby="send-shortlist-h">
        <h2 id="send-shortlist-h">Send my shortlist to Decorug Castle Hill</h2>
        <p className="mt-1 text-sm muted">We&apos;ll check availability and can have these ready when you visit.</p>
        <div className="mt-4">
          <EnquiryForm action={action} token={token} submitLabel="Send my shortlist">
            {rows.map(({ item }) => (
              <input key={`${item.productId}:${item.variantId}`} type="hidden" name="item" value={`${item.productId}:${item.variantId ?? ""}`} />
            ))}
            {finder && <input type="hidden" name="finder" value={JSON.stringify(finder)} />}
            <ContactFields />
            <Field name="plannedVisit" label="When are you thinking of visiting?" placeholder="e.g. Saturday morning" />
            <Field name="message" label="Message" rows={3} />
          </EnquiryForm>
        </div>
      </section>
    </div>
  );
}
