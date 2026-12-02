import type { Metadata } from "next";
import { SurfaceProductPage } from "@/components/site/surfaces";
import { getCurrentUser } from "@/lib/auth/session";
import { getSurfaceProduct } from "@/lib/catalogue/surfaces";

export async function generateMetadata({ params }: PageProps<"/carpet/[type]/[product]">): Promise<Metadata> {
  const { type, product } = await params;
  const p = await getSurfaceProduct("CARPET", product);
  if (!p) return {};
  return {
    title: p.seoTitle || [p.name, p.colourName, p.type?.name].filter(Boolean).join(" · "),
    description: p.seoDescription || p.bestFor || undefined,
    alternates: { canonical: `/carpet/${type}/${p.slug}` },
  };
}

export default async function CarpetProductPage({ params, searchParams }: PageProps<"/carpet/[type]/[product]">) {
  const { type, product } = await params;
  const preview = (await searchParams).preview === "1" && !!(await getCurrentUser());
  return <SurfaceProductPage category="CARPET" typeSlug={type} slug={product} preview={preview} />;
}
