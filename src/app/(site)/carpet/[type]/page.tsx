import type { Metadata } from "next";
import { TypePage } from "@/components/site/surfaces";
import { getTypePage } from "@/lib/catalogue/surfaces";

export async function generateMetadata({ params }: PageProps<"/carpet/[type]">): Promise<Metadata> {
  const data = await getTypePage("CARPET", (await params).type);
  if (!data) return {};
  const t = data.type;
  return {
    title: t.seoTitle || `${t.name} carpet in Castle Hill`,
    description: t.seoDescription || t.tagline || undefined,
    alternates: { canonical: `/carpet/${t.slug}` },
  };
}

export default async function CarpetTypePage({ params, searchParams }: PageProps<"/carpet/[type]">) {
  return <TypePage category="CARPET" slug={(await params).type} sp={await searchParams} />;
}
