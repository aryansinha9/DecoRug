"use client";

import { createLocalStore } from "./store";
import { track } from "./track";

export type ShortlistItem = {
  productId: string;
  variantId: string | null;
  category: "RUG" | "FLOORING" | "CARPET";
  addedAt: number;
};

const MAX_ITEMS = 30;

function validate(v: unknown): ShortlistItem[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter(
      (x): x is ShortlistItem =>
        !!x &&
        typeof x === "object" &&
        typeof (x as ShortlistItem).productId === "string" &&
        ["RUG", "FLOORING", "CARPET"].includes((x as ShortlistItem).category),
    )
    .map((x) => ({ ...x, variantId: typeof x.variantId === "string" ? x.variantId : null }))
    .slice(0, MAX_ITEMS);
}

export const shortlist = createLocalStore<ShortlistItem[]>("dch.shortlist.v1", [], validate);

const same = (a: { productId: string; variantId: string | null }, productId: string, variantId: string | null) =>
  a.productId === productId && (a.variantId ?? null) === (variantId ?? null);

export function isSaved(items: ShortlistItem[], productId: string, variantId: string | null = null) {
  return items.some((i) => (variantId === null ? i.productId === productId : same(i, productId, variantId)));
}

export function addToShortlist(item: Omit<ShortlistItem, "addedAt">) {
  shortlist.update((items) => {
    if (items.some((i) => same(i, item.productId, item.variantId))) return items;
    // Saving a specific size replaces a size-less save of the same rug.
    const rest = items.filter((i) => !(i.productId === item.productId && i.variantId === null && item.variantId));
    return [...rest, { ...item, addedAt: Date.now() }].slice(-MAX_ITEMS);
  });
  track("shortlist_add", item.productId);
}

export function removeFromShortlist(productId: string, variantId: string | null = null) {
  shortlist.update((items) =>
    items.filter((i) => (variantId === null ? i.productId !== productId : !same(i, productId, variantId))),
  );
}

export function changeShortlistSize(productId: string, from: string | null, to: string | null) {
  shortlist.update((items) => items.map((i) => (same(i, productId, from) ? { ...i, variantId: to } : i)));
}

export function clearShortlist() {
  shortlist.write([]);
}
