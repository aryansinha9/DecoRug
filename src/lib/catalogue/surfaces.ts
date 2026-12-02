import "server-only";
import { cache } from "react";
import type { Prisma, ProductCategory } from "@prisma/client";
import { db } from "@/lib/db";
import { readSpecs } from "./specs";

/** Flooring and carpet share one model and one set of queries. */
export type SurfaceCategory = Extract<ProductCategory, "FLOORING" | "CARPET">;

export const SECTION_PATH: Record<SurfaceCategory, string> = { FLOORING: "/flooring", CARPET: "/carpet" };

const surfaceInclude = {
  type: { select: { slug: true, name: true } },
  images: { orderBy: { sortOrder: "asc" }, take: 2 },
} satisfies Prisma.ProductInclude;

type SurfaceRow = Prisma.ProductGetPayload<{ include: typeof surfaceInclude }>;

export type SurfaceSummary = {
  id: string;
  slug: string;
  category: SurfaceCategory;
  name: string;
  brand: string | null;
  colourName: string | null;
  colours: string[];
  rooms: string[];
  lifestyle: string[];
  material: string | null;
  construction: string | null;
  bestFor: string | null;
  feelsLike: string | null;
  priceBand: string | null;
  priceFromCents: number | null;
  priceUnit: string | null;
  featured: boolean;
  type: { slug: string; name: string } | null;
  image: { url: string; alt: string } | null;
  href: string;
};

export function surfaceHref(category: SurfaceCategory, typeSlug: string | undefined | null, slug: string) {
  return `${SECTION_PATH[category]}/${typeSlug ?? "range"}/${slug}`;
}

function toSummary(row: SurfaceRow): SurfaceSummary {
  const category = row.category as SurfaceCategory;
  return {
    id: row.id,
    slug: row.slug,
    category,
    name: row.name,
    brand: row.brand,
    colourName: row.colourName,
    colours: row.colours,
    rooms: row.rooms,
    lifestyle: row.lifestyle,
    material: row.material,
    construction: row.construction,
    bestFor: row.bestFor,
    feelsLike: row.feelsLike,
    priceBand: row.priceBand,
    priceFromCents: row.priceFromCents,
    priceUnit: row.priceUnit,
    featured: row.featured,
    type: row.type,
    image: row.images[0] ? { url: row.images[0].url, alt: row.images[0].alt || row.name } : null,
    href: surfaceHref(category, row.type?.slug, row.slug),
  };
}

export const getPublishedSurfaces = cache(async (category: SurfaceCategory) => {
  const rows = await db.product.findMany({
    where: { category, status: "PUBLISHED" },
    include: surfaceInclude,
    orderBy: [{ featured: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
  });
  return rows.map(toSummary);
});

export async function getFeaturedSurfaces(category: SurfaceCategory, limit = 6) {
  const all = await getPublishedSurfaces(category);
  const featured = all.filter((p) => p.featured);
  return (featured.length ? featured : all).slice(0, limit);
}

export const getTypes = cache(async (category: SurfaceCategory) =>
  db.productType.findMany({
    where: { category, published: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: { where: { status: "PUBLISHED" } } } } },
  }),
);

export const getTypePage = cache(async (category: SurfaceCategory, slug: string) => {
  const type = await db.productType.findUnique({
    where: { category_slug: { category, slug } },
    include: { faqs: { where: { published: true }, orderBy: { sortOrder: "asc" } } },
  });
  if (!type || !type.published) return null;
  const products = (await getPublishedSurfaces(category)).filter((p) => p.type?.slug === slug);
  return { type, products };
});

export const getSurfaceProduct = cache(async (category: SurfaceCategory, slug: string, preview = false) => {
  const row = await db.product.findUnique({
    where: { category_slug: { category, slug } },
    include: {
      type: true,
      images: { orderBy: { sortOrder: "asc" } },
      documents: true,
      advice: { where: { approved: true } },
      faqs: { where: { published: true }, orderBy: { sortOrder: "asc" } },
    },
  });
  if (!row || (row.status !== "PUBLISHED" && !preview)) return null;
  return { ...row, specs: readSpecs(row.specs) };
});

// ── Simple range filters for type pages and the carpet range ───────────────

export type SurfaceFilters = {
  colour: string[];
  band: string[];
  room: string[];
  fibre: string[];
  pile: string[];
  lifestyle: string[];
};

export function parseSurfaceFilters(sp: Record<string, string | string[] | undefined>): SurfaceFilters {
  const list = (k: string) =>
    ([] as string[])
      .concat(sp[k] ?? [])
      .flatMap((v) => v.split(","))
      .filter(Boolean);
  return {
    colour: list("colour"),
    band: list("band"),
    room: list("room"),
    fibre: list("fibre"),
    pile: list("pile"),
    lifestyle: list("lifestyle"),
  };
}

export function filterSurfaces(items: SurfaceSummary[], f: SurfaceFilters) {
  const any = (values: string[], selected: string[]) => !selected.length || values.some((v) => selected.includes(v));
  return items.filter(
    (p) =>
      any(p.colours, f.colour) &&
      any(p.priceBand ? [p.priceBand] : [], f.band) &&
      any(p.rooms, f.room) &&
      any(p.material ? [p.material.toLowerCase()] : [], f.fibre) &&
      any(p.construction ? [p.construction.toLowerCase()] : [], f.pile) &&
      f.lifestyle.every((l) => p.lifestyle.includes(l)),
  );
}

/** Distinct values present in a list, so filters only offer options that exist. */
export function presentValues(items: SurfaceSummary[], pick: (p: SurfaceSummary) => (string | null)[]) {
  return Array.from(new Set(items.flatMap(pick).filter((v): v is string => !!v))).sort();
}
