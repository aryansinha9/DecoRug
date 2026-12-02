import type { Metadata } from "next";
import Link from "next/link";
import { CardGrid, RugCard, SurfaceCard } from "@/components/site/cards";
import { Breadcrumbs } from "@/components/site/ui";
import { applyFilters, parseFilters } from "@/lib/catalogue/filters";
import { getPublishedRugs } from "@/lib/catalogue/rugs";
import { getPublishedSurfaces, type SurfaceSummary } from "@/lib/catalogue/surfaces";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

function surfaceMatches(p: SurfaceSummary, terms: string[]) {
  const hay = [p.name, p.brand, p.colourName, p.type?.name, p.material, p.construction, p.bestFor, p.feelsLike, ...p.colours, ...p.rooms, p.category]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return terms.every((t) => hay.includes(t) || hay.includes(t.replace(/s$/, "")));
}

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 100);
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const [settings, rugs, flooring, carpet, guides] = q
    ? await Promise.all([
        getSettings(),
        getPublishedRugs(),
        getPublishedSurfaces("FLOORING"),
        getPublishedSurfaces("CARPET"),
        db.guide.findMany({
          where: {
            published: true,
            OR: terms.map((t) => ({ OR: [{ title: { contains: t, mode: "insensitive" as const } }, { summary: { contains: t, mode: "insensitive" as const } }] })),
          },
          take: 6,
          select: { slug: true, title: true, summary: true },
        }),
      ])
    : [await getSettings(), [], [], [], []];

  const rugResults = q ? applyFilters(rugs, parseFilters({ q })) : [];
  const surfaceResults = [...flooring, ...carpet].filter((p) => surfaceMatches(p, terms));
  const total = rugResults.length + surfaceResults.length + guides.length;

  return (
    <div className="container-page pb-10">
      <Breadcrumbs items={[{ label: "Search" }]} siteUrl={env.siteUrl} />
      <h1>Search</h1>
      <form action="/search" className="mt-4 flex max-w-xl gap-2" role="search">
        <label htmlFor="search-q" className="sr-only">
          Search rugs, flooring and carpet
        </label>
        <input id="search-q" type="search" name="q" defaultValue={q} className="input" placeholder="e.g. grey wool rug, hybrid oak" autoFocus />
        <button className="btn-primary">Search</button>
      </form>

      {q && (
        <p className="mt-4 text-sm" aria-live="polite">
          {total} {total === 1 ? "result" : "results"} for “{q}”
        </p>
      )}

      {rugResults.length > 0 && (
        <section className="section">
          <h2 className="mb-4">Rugs</h2>
          <CardGrid>
            {rugResults.slice(0, 12).map((r) => (
              <RugCard key={r.id} rug={r} priceDisplay={settings.priceDisplay} />
            ))}
          </CardGrid>
          {rugResults.length > 12 && (
            <Link href={`/rugs?q=${encodeURIComponent(q)}`} className="btn mt-4">
              See all {rugResults.length} rugs
            </Link>
          )}
        </section>
      )}
      {surfaceResults.length > 0 && (
        <section className="section">
          <h2 className="mb-4">Flooring and carpet</h2>
          <CardGrid>
            {surfaceResults.slice(0, 12).map((p) => (
              <SurfaceCard key={p.id} product={p} />
            ))}
          </CardGrid>
        </section>
      )}
      {guides.length > 0 && (
        <section className="section">
          <h2>Guides</h2>
          <ul className="mt-3 space-y-2">
            {guides.map((g) => (
              <li key={g.slug}>
                <Link href={`/guides/${g.slug}`}>{g.title}</Link>
                {g.summary && <p className="text-sm muted">{g.summary}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {q && total === 0 && (
        <div className="panel mt-6">
          <p>Nothing found for “{q}”.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/rugs/finder" className="btn-primary">
              Try the Rug Finder
            </Link>
            <Link href="/contact" className="btn">
              Ask our team
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
