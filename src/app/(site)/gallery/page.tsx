import type { Metadata } from "next";
import Link from "next/link";
import type { ProductCategory } from "@prisma/client";
import { Breadcrumbs, Img, NextStep, PageHeader } from "@/components/site/ui";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "Project gallery — real installs",
  description: "Real flooring, carpet and rug projects from around Sydney's Hills District.",
  alternates: { canonical: "/gallery" },
};

const CATS: { key: ProductCategory; label: string }[] = [
  { key: "FLOORING", label: "Flooring" },
  { key: "CARPET", label: "Carpet" },
  { key: "RUG", label: "Rugs" },
];

export default async function GalleryPage({ searchParams }: PageProps<"/gallery">) {
  const sp = await searchParams;
  const cat = CATS.find((c) => c.key === String(sp.category ?? "").toUpperCase())?.key;
  const projects = await db.galleryProject.findMany({
    where: { published: true, ...(cat && { category: cat }) },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return (
    <div className="container-page pb-10">
      <Breadcrumbs items={[{ label: "Project gallery" }]} siteUrl={env.siteUrl} />
      <PageHeader title="Project gallery" intro="Real installs by the Castle Hill team." />
      <nav className="mb-6 flex flex-wrap gap-2" aria-label="Filter projects">
        <Link href="/gallery" className={`chip no-underline ${!cat ? "border-foreground" : ""}`}>
          All
        </Link>
        {CATS.map((c) => (
          <Link key={c.key} href={`/gallery?category=${c.key.toLowerCase()}`} className={`chip no-underline ${cat === c.key ? "border-foreground" : ""}`}>
            {c.label}
          </Link>
        ))}
      </nav>
      {projects.length === 0 ? (
        <p className="panel">Project photos are coming soon.</p>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => {
            const images = (Array.isArray(p.images) ? p.images : []) as { url: string; alt?: string }[];
            return (
              <li key={p.id}>
                <Img src={images[0]?.url} alt={images[0]?.alt ?? p.title} />
                <h2 className="mt-2 text-base">{p.title}</h2>
                <p className="text-sm muted">{[p.suburb, CATS.find((c) => c.key === p.category)?.label].filter(Boolean).join(" · ")}</p>
                {p.description && <p className="mt-1 text-sm">{p.description}</p>}
              </li>
            );
          })}
        </ul>
      )}
      <NextStep title="Planning a project?" text="Send us your plans and photos.">
        <Link href="/quote" className="btn-primary">
          Get a Quote
        </Link>
      </NextStep>
    </div>
  );
}
