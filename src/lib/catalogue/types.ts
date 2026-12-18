import type { StockStatus } from "@/lib/stock";

/** A rug size as the public sees it. Never includes the stock count. */
export type PublicVariant = {
  id: string;
  sku: string;
  key: string; // "200x300"
  sizeGroup: string; // the store's size group: "200x290", "smaller", "runner"…
  label: string; // "200 × 300 cm"
  widthCm: number;
  lengthCm: number;
  priceCents: number | null; // null when prices are hidden or not set
  status: StockStatus;
  stockCheckedAt: string; // ISO
};

export type PublicImage = { url: string; alt: string; kind: string };

/** Everything the catalogue, filters, Finder, Compare and Shortlist need about a rug. */
export type RugSummary = {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  range: string | null;
  description: string | null;
  styles: string[];
  colours: string[];
  rooms: string[];
  material: string | null;
  construction: string | null;
  shape: string | null;
  pileHeight: string | null;
  patterned: boolean | null;
  tone: string | null;
  naturalLook: boolean | null;
  lifestyle: string[];
  care: string | null;
  featured: boolean;
  sortOrder: number;
  publishedAt: string | null;
  images: PublicImage[];
  variants: PublicVariant[];
  status: StockStatus;
  minPriceCents: number | null;
};
