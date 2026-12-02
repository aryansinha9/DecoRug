import type { Metadata } from "next";
import { TypePage } from "@/components/site/surfaces";
import { getTypePage } from "@/lib/catalogue/surfaces";

export async function generateMetadata({ params }: PageProps<"/flooring/[type]">): Promise<Metadata> {
  const data = await getTypePage("FLOORING", (await params).type);
  if (!data) return {};
  const t = data.type;
  return {
    title: t.seoTitle || `${t.name} flooring in Castle Hill`,
    description: t.seoDescription || t.tagline || undefined,
    alternates: { canonical: `/flooring/${t.slug}` },
  };
}

export default async function FlooringTypePage({ params, searchParams }: PageProps<"/flooring/[type]">) {
  return <TypePage category="FLOORING" slug={(await params).type} sp={await searchParams} />;
}
