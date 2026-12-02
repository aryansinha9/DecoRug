import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getPublishedRugs } from "@/lib/catalogue/rugs";
import { surfaceHref } from "@/lib/catalogue/surfaces";
import { getSettings } from "@/lib/settings";

/**
 * Public product lookup for device-stored lists (Shortlist, Compare tray).
 * Returns only public fields: never stock counts, and prices only when the
 * store shows them.
 */
export async function GET(req: NextRequest) {
  const ids = (req.nextUrl.searchParams.get("ids") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[a-z0-9]{10,40}$/i.test(s))
    .slice(0, 40);
  if (!ids.length) return NextResponse.json({ products: [] });

  const [rugs, settings, surfaces] = await Promise.all([
    getPublishedRugs(),
    getSettings(),
    db.product.findMany({
      where: { id: { in: ids }, category: { in: ["FLOORING", "CARPET"] }, status: "PUBLISHED" },
      include: { type: { select: { slug: true, name: true } }, images: { orderBy: { sortOrder: "asc" }, take: 1 } },
    }),
  ]);

  const products = [
    ...rugs
      .filter((r) => ids.includes(r.id))
      .map((r) => ({
        id: r.id,
        category: "RUG" as const,
        name: r.name,
        href: `/rugs/${r.slug}`,
        image: r.images[0] ?? null,
        status: r.status,
        variants: r.variants.map((v) => ({
          id: v.id,
          label: v.label,
          sku: v.sku,
          status: v.status,
          priceCents: settings.priceDisplay === "ALL" ? v.priceCents : null,
        })),
        subtitle: [r.material, r.styles[0]].filter(Boolean).join(" · "),
      })),
    ...surfaces.map((p) => ({
      id: p.id,
      category: p.category,
      name: p.name,
      href: surfaceHref(p.category as "FLOORING" | "CARPET", p.type?.slug, p.slug),
      image: p.images[0] ? { url: p.images[0].url, alt: p.images[0].alt ?? p.name } : null,
      status: null,
      variants: [],
      subtitle: [p.brand, p.colourName, p.type?.name].filter(Boolean).join(" · "),
      typeSlug: p.type?.slug ?? null,
    })),
  ];
  return NextResponse.json({ products }, { headers: { "Cache-Control": "no-store" } });
}
