import type { Metadata } from "next";
import Link from "next/link";
import type { GuideSection } from "@prisma/client";
import { Breadcrumbs, PageHeader } from "@/components/site/ui";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "Buying guides — rugs, flooring and carpet",
  description: "Plain-English guides to choosing rugs, flooring and carpet: sizing, comparisons, costs, measuring and care.",
  alternates: { canonical: "/guides" },
};

const SECTIONS: { key: GuideSection; label: string }[] = [
  { key: "RUGS", label: "Rugs" },
  { key: "FLOORING", label: "Flooring" },
  { key: "CARPET", label: "Carpet" },
  { key: "GENERAL", label: "Measuring and planning" },
];

export default async function GuidesPage({ searchParams }: PageProps<"/guides">) {
  const sp = await searchParams;
  const filter = typeof sp.section === "string" ? sp.section.toUpperCase() : null;
  const guides = await db.guide.findMany({
    where: { published: true },
    orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
    select: { slug: true, title: true, summary: true, section: true },
  });
  const sections = SECTIONS.filter((s) => !filter || s.key === filter);

  return (
    <div className="container-page pb-10">
      <Breadcrumbs items={[{ label: "Guides" }]} siteUrl={env.siteUrl} />
      <PageHeader title="Guides" intro="Everything we'd tell you in the showroom, written down." />
      <nav aria-label="Guide sections" className="mb-6 flex flex-wrap gap-2">
        <Link href="/guides" className={`chip no-underline ${!filter ? "border-foreground" : ""}`}>
          All
        </Link>
        {SECTIONS.map((s) => (
          <Link key={s.key} href={`/guides?section=${s.key.toLowerCase()}`} className={`chip no-underline ${filter === s.key ? "border-foreground" : ""}`}>
            {s.label}
          </Link>
        ))}
      </nav>
      {sections.map((s) => {
        const list = guides.filter((g) => g.section === s.key);
        if (!list.length) return null;
        return (
          <section key={s.key} className="mb-10">
            <h2>{s.label}</h2>
            <ul className="mt-3 grid gap-4 sm:grid-cols-2">
              {list.map((g) => (
                <li key={g.slug} className="card p-4">
                  <h3>
                    <Link href={`/guides/${g.slug}`}>{g.title}</Link>
                  </h3>
                  {g.summary && <p className="mt-1 text-sm muted">{g.summary}</p>}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
