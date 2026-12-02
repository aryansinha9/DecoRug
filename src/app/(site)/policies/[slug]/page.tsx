import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Breadcrumbs, Markdown } from "@/components/site/ui";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { formatDate } from "@/lib/format";

const getPage = cache(async (slug: string) => {
  const p = await db.page.findUnique({ where: { slug } });
  return p && p.published ? p : null;
});

export async function generateMetadata({ params }: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const p = await getPage((await params).slug);
  return p ? { title: p.title, description: p.seoDescription ?? undefined, alternates: { canonical: `/policies/${p.slug}` } } : {};
}

export default async function PolicyPage({ params }: PageProps<"/policies/[slug]">) {
  const p = await getPage((await params).slug);
  if (!p) notFound();
  return (
    <div className="container-page max-w-3xl pb-10">
      <Breadcrumbs items={[{ label: p.title }]} siteUrl={env.siteUrl} />
      <h1>{p.title}</h1>
      <p className="mt-1 text-xs muted">Last updated {formatDate(p.updatedAt)}</p>
      <Markdown className="prose-content mt-6">{p.body}</Markdown>
    </div>
  );
}
