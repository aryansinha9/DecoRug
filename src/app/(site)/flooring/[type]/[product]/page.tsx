import type { Metadata } from "next";
import { SurfaceProductPage } from "@/components/site/surfaces";
import { getCurrentUser } from "@/lib/auth/session";
import { getSurfaceProduct } from "@/lib/catalogue/surfaces";

export async function generateMetadata({ params }: PageProps<"/flooring/[type]/[product]">): Promise<Metadata> {
  const { type, product } = await params;
  const p = await getSurfaceProduct("FLOORING", product);
  if (!p) return {};
  return {
    title: p.seoTitle || [p.name, p.colourName, p.type?.name].filter(Boolean).join(" · "),
    description: p.seoDescription || p.bestFor || undefined,
    alternates: { canonical: `/flooring/${type}/${p.slug}` },
  };
}

export default async function FlooringProductPage({ params, searchParams }: PageProps<"/flooring/[type]/[product]">) {
  const { type, product } = await params;
  const preview = (await searchParams).preview === "1" && !!(await getCurrentUser());
  return <SurfaceProductPage category="FLOORING" typeSlug={type} slug={product} preview={preview} />;
}
