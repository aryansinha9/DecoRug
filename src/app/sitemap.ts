import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { surfaceHref } from "@/lib/catalogue/surfaces";

// Built per request so new products appear immediately (and builds never need the database).
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = env.siteUrl;
  const [products, collections, types, guides, pages] = await Promise.all([
    db.product.findMany({ where: { status: "PUBLISHED" }, select: { slug: true, category: true, updatedAt: true, type: { select: { slug: true } } } }),
    db.collection.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } }),
    db.productType.findMany({ where: { published: true }, select: { slug: true, category: true, updatedAt: true } }),
    db.guide.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } }),
    db.page.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } }),
  ]);
  const fixed = ["", "/rugs", "/rugs/finder", "/flooring", "/carpet", "/visit", "/quote", "/guides", "/faqs", "/contact", "/gallery"];
  return [
    ...fixed.map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.8 })),
    ...collections.map((c) => ({ url: `${base}/rugs/collections/${c.slug}`, lastModified: c.updatedAt, priority: 0.7 })),
    ...types.map((t) => ({ url: `${base}/${t.category === "FLOORING" ? "flooring" : "carpet"}/${t.slug}`, lastModified: t.updatedAt, priority: 0.7 })),
    ...products.map((p) => ({
      url: `${base}${p.category === "RUG" ? `/rugs/${p.slug}` : surfaceHref(p.category, p.type?.slug, p.slug)}`,
      lastModified: p.updatedAt,
      priority: 0.6,
    })),
    ...guides.map((g) => ({ url: `${base}/guides/${g.slug}`, lastModified: g.updatedAt, priority: 0.5 })),
    ...pages.map((p) => ({ url: `${base}/policies/${p.slug}`, lastModified: p.updatedAt, priority: 0.2 })),
  ];
}
