import "server-only";
import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { sizeKey, sizeLabel } from "@/lib/format";
import { sizeGroup } from "@/lib/sizing";
import { getSettings, type Settings } from "@/lib/settings";
import { bestStatus, stockStatus } from "@/lib/stock";
import type { PublicVariant, RugSummary } from "./types";

export const rugInclude = {
  variants: { where: { active: true }, orderBy: [{ sortOrder: "asc" }, { widthCm: "asc" }, { lengthCm: "asc" }] },
  images: { orderBy: { sortOrder: "asc" } },
} satisfies Prisma.ProductInclude;

type RugRow = Prisma.ProductGetPayload<{ include: typeof rugInclude }>;

export function toPublicVariants(row: RugRow, settings: Settings, now = new Date()): PublicVariant[] {
  return row.variants
    .map((v) => ({
      id: v.id,
      sku: v.sku,
      key: sizeKey(v),
      sizeGroup: sizeGroup(v, row.shape).key,
      label: sizeLabel(v),
      widthCm: v.widthCm,
      lengthCm: v.lengthCm,
      priceCents: settings.priceDisplay === "NONE" ? null : v.priceCents,
      status: stockStatus(v, settings.stockRules, now),
      stockCheckedAt: v.stockCheckedAt.toISOString(),
    }))
    .filter((v) => settings.showOutOfStock || v.status !== "OUT_OF_STOCK");
}

export function toRugSummary(row: RugRow, settings: Settings, now = new Date()): RugSummary {
  const variants = toPublicVariants(row, settings, now);
  const prices = variants.map((v) => v.priceCents).filter((p): p is number => p != null);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    range: row.range,
    description: row.description,
    styles: row.styles,
    colours: row.colours,
    rooms: row.rooms,
    material: row.material,
    construction: row.construction,
    shape: row.shape,
    pileHeight: row.pileHeight,
    patterned: row.patterned,
    tone: row.tone,
    naturalLook: row.naturalLook,
    lifestyle: row.lifestyle,
    care: row.care,
    featured: row.featured,
    sortOrder: row.sortOrder,
    publishedAt: (row.publishedAt ?? row.createdAt).toISOString(),
    images: row.images.map((i) => ({ url: i.url, alt: i.alt || row.name, kind: i.kind })),
    variants,
    status: bestStatus(variants.map((v) => v.status)),
    minPriceCents: prices.length ? Math.min(...prices) : null,
  };
}

/**
 * Every published rug with its public sizes. One query, cached per request,
 * shared by the catalogue, collections, homepage, Finder and Compare.
 */
export const getPublishedRugs = cache(async (): Promise<RugSummary[]> => {
  const [rows, settings] = await Promise.all([
    db.product.findMany({ where: { category: "RUG", status: "PUBLISHED" }, include: rugInclude }),
    getSettings(),
  ]);
  const now = new Date();
  return rows.map((r) => toRugSummary(r, settings, now)).filter((r) => r.variants.length > 0);
});

export async function getFeaturedRugs(limit = 8) {
  const rugs = await getPublishedRugs();
  return rugs
    .filter((r) => r.featured)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .slice(0, limit);
}

export async function getRugsByIds(ids: string[]) {
  const rugs = await getPublishedRugs();
  const map = new Map(rugs.map((r) => [r.id, r]));
  return ids.map((id) => map.get(id)).filter((r): r is RugSummary => !!r);
}

export const getRugPage = cache(async (slug: string, preview = false) => {
  const [row, settings] = await Promise.all([
    db.product.findUnique({
      where: { category_slug: { category: "RUG", slug } },
      include: {
        ...rugInclude,
        advice: { where: { approved: true } },
        documents: true,
        faqs: { where: { published: true }, orderBy: { sortOrder: "asc" } },
      },
    }),
    getSettings(),
  ]);
  if (!row || (row.status !== "PUBLISHED" && !preview)) return null;
  return {
    status: row.status,
    rug: toRugSummary(row, settings),
    advice: Object.fromEntries(row.advice.map((a) => [a.kind, a.body])) as Partial<Record<string, string>>,
    documents: row.documents,
    faqs: row.faqs,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    origin: row.origin,
  };
});

/**
 * 3–4 alternatives with one line on how each differs (§6 "Similar rugs").
 * Similarity: shared styles, colours and rooms; the difference line is derived
 * from recorded attributes only, so it never invents anything.
 */
export function similarRugs(target: RugSummary, all: RugSummary[], limit = 4) {
  const score = (r: RugSummary) =>
    r.styles.filter((s) => target.styles.includes(s)).length * 3 +
    r.colours.filter((c) => target.colours.includes(c)).length * 2 +
    r.rooms.filter((c) => target.rooms.includes(c)).length +
    (r.material && r.material === target.material ? 1 : 0) +
    (r.status === "OUT_OF_STOCK" ? -5 : 0);

  return all
    .filter((r) => r.id !== target.id)
    .map((r) => ({ rug: r, score: score(r) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ rug }) => ({ rug, difference: describeDifference(target, rug) }));
}

const PILE_ORDER = { LOW: 0, MEDIUM: 1, HIGH: 2 } as Record<string, number>;
const TONE_ORDER = { light: 0, mid: 1, dark: 2 } as Record<string, number>;

export function describeDifference(a: RugSummary, b: RugSummary): string {
  const parts: string[] = [];
  if (a.pileHeight && b.pileHeight && a.pileHeight !== b.pileHeight) {
    parts.push(PILE_ORDER[b.pileHeight] > PILE_ORDER[a.pileHeight] ? "Higher pile" : "Lower pile");
  }
  if (a.tone && b.tone && a.tone !== b.tone) {
    parts.push(TONE_ORDER[b.tone] > TONE_ORDER[a.tone] ? "darker" : "lighter");
  }
  if (a.patterned != null && b.patterned != null && a.patterned !== b.patterned) {
    parts.push(b.patterned ? "patterned" : "plain");
  }
  if (b.material && b.material !== a.material) parts.push(b.material);
  if (a.minPriceCents != null && b.minPriceCents != null && a.minPriceCents !== b.minPriceCents) {
    parts.push(b.minPriceCents < a.minPriceCents ? "lower price" : "higher price");
  }
  if (!parts.length) {
    const newStyle = b.styles.find((s) => !a.styles.includes(s));
    if (newStyle) parts.push(`more ${newStyle}`);
  }
  if (!parts.length) return "A similar look";
  const text = parts.slice(0, 3).join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
