import type { PublicVariant, RugSummary } from "@/lib/catalogue/types";
import { sizeGroup } from "@/lib/sizing";

let n = 0;
export function variant(p: Partial<PublicVariant> = {}): PublicVariant {
  const w = p.widthCm ?? 200;
  const l = p.lengthCm ?? 300;
  return {
    id: `v${++n}`,
    sku: `SKU-${n}`,
    key: `${w}x${l}`,
    sizeGroup: sizeGroup({ widthCm: w, lengthCm: l }).key,
    label: `${w} × ${l} cm`,
    widthCm: w,
    lengthCm: l,
    priceCents: 100000,
    status: "IN_STOCK",
    stockCheckedAt: new Date().toISOString(),
    ...p,
  };
}

export function rug(p: Partial<RugSummary> = {}): RugSummary {
  const variants = p.variants ?? [variant()];
  return {
    id: `r${++n}`,
    slug: `rug-${n}`,
    name: `Rug ${n}`,
    brand: null,
    range: null,
    description: null,
    styles: ["modern"],
    colours: ["grey"],
    rooms: ["living"],
    material: "wool",
    construction: null,
    shape: "RECTANGLE",
    pileHeight: "LOW",
    patterned: false,
    tone: "mid",
    naturalLook: null,
    lifestyle: [],
    care: null,
    featured: false,
    sortOrder: 0,
    publishedAt: new Date().toISOString(),
    images: [],
    status: "IN_STOCK",
    minPriceCents: Math.min(...variants.map((v) => v.priceCents ?? Infinity)),
    ...p,
    variants,
  };
}
