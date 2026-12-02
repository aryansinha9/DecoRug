"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { PublicVariant } from "@/lib/catalogue/types";
import { formatPrice, relativeDays } from "@/lib/format";
import type { PriceDisplay } from "@/lib/settings";
import { STOCK_LABELS } from "@/lib/stock";
import { SaveButton, useHydrated } from "./client-bits";

/**
 * Size picker + price + stock + main actions (§6 "The first screen").
 * Choosing a size updates the price and stock status for that exact size and
 * carries it into Enquire, Save and Request delivery.
 */
export function RugPurchasePanel({
  productId,
  slug,
  variants,
  priceDisplay,
  minPriceCents,
  initialVariantId,
}: {
  productId: string;
  slug: string;
  variants: PublicVariant[];
  priceDisplay: PriceDisplay;
  minPriceCents: number | null;
  initialVariantId?: string;
}) {
  const hydrated = useHydrated();
  const [selectedId, setSelectedId] = useState<string | null>(
    variants.find((v) => v.id === initialVariantId)?.id ?? (variants.length === 1 ? variants[0].id : null),
  );
  const selected = useMemo(() => variants.find((v) => v.id === selectedId) ?? null, [variants, selectedId]);

  const price = (() => {
    if (priceDisplay === "NONE") return "Price on enquiry";
    if (priceDisplay === "FROM") return minPriceCents != null ? formatPrice(minPriceCents, { from: true }) : "Price on enquiry";
    if (selected) return selected.priceCents != null ? formatPrice(selected.priceCents) : "Price on enquiry";
    return minPriceCents != null ? formatPrice(minPriceCents, { from: variants.length > 1 }) : "Price on enquiry";
  })();

  const choose = (id: string) => {
    setSelectedId(id);
    const url = new URL(window.location.href);
    url.searchParams.set("size", id);
    window.history.replaceState(null, "", url);
  };

  const sizeParam = selected ? `?size=${selected.id}` : "";

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Choose a size</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup">
          {variants.map((v) => (
            <button
              key={v.id}
              type="button"
              role="radio"
              aria-checked={v.id === selectedId}
              onClick={() => choose(v.id)}
              className={`btn btn-sm ${v.id === selectedId ? "!bg-foreground !text-background" : ""} ${v.status === "OUT_OF_STOCK" ? "line-through opacity-60" : ""}`}
            >
              {v.label.replace(" cm", "")}
            </button>
          ))}
        </div>
      </fieldset>

      <div aria-live="polite" className="space-y-1">
        <p className="text-xl font-semibold">{price}</p>
        {selected ? (
          <p className="text-sm">
            <span className={`badge badge-${selected.status.toLowerCase()}`}>{STOCK_LABELS[selected.status]}</span>{" "}
            {hydrated && selected.status !== "ENQUIRE" && (
              <span className="text-xs muted">Checked {relativeDays(new Date(selected.stockCheckedAt))}</span>
            )}
          </p>
        ) : (
          <p className="text-sm muted">Choose a size to see availability.</p>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Link href={`/rugs/${slug}/enquire${sizeParam}`} className="btn-primary">
          Enquire about this rug
        </Link>
        <SaveButton productId={productId} variantId={selected?.id ?? null} category="RUG" />
        <Link
          href={`/rugs/request-delivery?items=${productId}${selected ? `:${selected.id}` : ""}`}
          className={`btn ${selected?.status === "OUT_OF_STOCK" ? "pointer-events-none opacity-50" : ""}`}
          aria-disabled={selected?.status === "OUT_OF_STOCK"}
        >
          Request delivery
        </Link>
      </div>
    </div>
  );
}
