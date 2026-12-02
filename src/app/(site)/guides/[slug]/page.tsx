import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Breadcrumbs, JsonLd, Markdown, NextStep } from "@/components/site/ui";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { formatDate } from "@/lib/format";

const getGuide = cache(async (slug: string) => {
  const g = await db.guide.findUnique({ where: { slug } });
  return g && g.published ? g : null;
});

export async function generateMetadata({ params }: PageProps<"/guides/[slug]">): Promise<Metadata> {
  const g = await getGuide((await params).slug);
  if (!g) return {};
  return { title: g.seoTitle || g.title, description: g.seoDescription || g.summary || undefined, alternates: { canonical: `/guides/${g.slug}` } };
}

const NEXT: Record<string, { label: string; href: string }[]> = {
  RUGS: [
    { label: "Try the Rug Finder", href: "/rugs/finder" },
    { label: "Browse rugs", href: "/rugs" },
  ],
  FLOORING: [
    { label: "Get a flooring quote", href: "/quote?interest=flooring" },
    { label: "Explore flooring", href: "/flooring" },
  ],
  CARPET: [
    { label: "Get a carpet quote", href: "/quote?interest=carpet" },
    { label: "Explore carpet", href: "/carpet" },
  ],
  GENERAL: [
    { label: "Get a Quote", href: "/quote" },
    { label: "Visit Us", href: "/visit" },
  ],
};

export default async function GuidePage({ params }: PageProps<"/guides/[slug]">) {
  const g = await getGuide((await params).slug);
  if (!g) notFound();
  const related = await db.guide.findMany({
    where: { published: true, section: g.section, id: { not: g.id } },
    orderBy: { sortOrder: "asc" },
    take: 4,
    select: { slug: true, title: true },
  });
  const [primary, secondary] = NEXT[g.section];

  return (
    <div className="container-page pb-10">
      <Breadcrumbs items={[{ label: "Guides", href: "/guides" }, { label: g.title }]} siteUrl={env.siteUrl} />
      <article className="max-w-3xl">
        <h1>{g.title}</h1>
        {g.summary && <p className="mt-2 text-lg muted">{g.summary}</p>}
        <p className="mt-1 text-xs muted">Updated {formatDate(g.updatedAt)}</p>
        <Markdown className="prose-content mt-6">{g.body}</Markdown>
      </article>
      <NextStep title="Next step" text="Questions? We're happy to help in store or on the phone.">
        <Link href={primary.href} className="btn-primary">
          {primary.label}
        </Link>
        <Link href={secondary.href} className="btn">
          {secondary.label}
        </Link>
      </NextStep>
      {related.length > 0 && (
        <section>
          <h2>Related guides</h2>
          <ul className="mt-2 list-disc pl-5">
            {related.map((r) => (
              <li key={r.slug}>
                <Link href={`/guides/${r.slug}`}>{r.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <JsonLd
        data={{ "@context": "https://schema.org", "@type": "Article", headline: g.title, description: g.summary ?? undefined, dateModified: g.updatedAt.toISOString() }}
      />
    </div>
  );
}
