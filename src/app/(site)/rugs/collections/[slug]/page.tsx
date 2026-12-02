import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { RugCatalogue } from "@/components/site/RugCatalogue";
import { Breadcrumbs } from "@/components/site/ui";
import { collectionBase } from "@/lib/catalogue/collections";
import { parseFilters } from "@/lib/catalogue/filters";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

const getCollection = cache(async (slug: string) => {
  const c = await db.collection.findUnique({ where: { slug } });
  return c && c.published ? c : null;
});

export async function generateMetadata({ params }: PageProps<"/rugs/collections/[slug]">): Promise<Metadata> {
  const c = await getCollection((await params).slug);
  if (!c) return {};
  return {
    title: c.seoTitle || `${c.name}`,
    description: c.seoDescription || c.intro || undefined,
    alternates: { canonical: `/rugs/collections/${c.slug}` },
  };
}

export default async function CollectionPage({ params, searchParams }: PageProps<"/rugs/collections/[slug]">) {
  const { slug } = await params;
  const c = await getCollection(slug);
  if (!c) notFound();
  const sp = await searchParams;
  const base = collectionBase(c.filters);
  const filters = parseFilters(sp, base);
  const page = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1;

  return (
    <div className="container-page">
      <Breadcrumbs items={[{ label: "Rugs", href: "/rugs" }, { label: c.name }]} siteUrl={env.siteUrl} />
      <header className="pb-4">
        <h1>{c.name}</h1>
        {c.intro && <p className="mt-2 max-w-2xl muted">{c.intro}</p>}
      </header>
      <RugCatalogue filters={filters} base={base} basePath={`/rugs/collections/${c.slug}`} page={page} />
    </div>
  );
}
