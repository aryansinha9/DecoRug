import type { Metadata } from "next";
import Link from "next/link";
import { CardGrid, SurfaceCard } from "@/components/site/cards";
import { ProcessSteps } from "@/components/site/surfaces";
import { Breadcrumbs, FaqList, Img, NextStep } from "@/components/site/ui";
import { getFeaturedSurfaces, getTypes } from "@/lib/catalogue/surfaces";
import { FLOORING_ROOMS } from "@/lib/constants";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "Flooring in Castle Hill — hybrid, laminate, vinyl & timber",
  description: "The right flooring starts with the right advice. Compare flooring types in plain English, then see samples at our Castle Hill showroom.",
  alternates: { canonical: "/flooring" },
};

/** Flooring process (§8.1). Steps 3 and 5 depend on decision #6 (who measures and installs). */
const FLOORING_PROCESS = ["Tell us about your project", "Visit the showroom and see samples", "Measure and quote", "Choose your product", "Installation", "Aftercare advice"];

export default async function FlooringPage() {
  const [types, featured, faqs, guides] = await Promise.all([
    getTypes("FLOORING"),
    getFeaturedSurfaces("FLOORING", 6),
    db.faq.findMany({ where: { published: true, topic: "FLOORING", typeId: null }, orderBy: { sortOrder: "asc" }, take: 8 }),
    db.guide.findMany({ where: { published: true, section: "FLOORING" }, orderBy: { sortOrder: "asc" }, take: 6, select: { slug: true, title: true } }),
  ]);
  const comparable = types.filter((t) => t.compareLook || t.compareWater);

  return (
    <div className="container-page">
      <Breadcrumbs items={[{ label: "Flooring" }]} siteUrl={env.siteUrl} />
      {/* 1. Hero */}
      <section className="grid gap-6 md:grid-cols-2 md:items-center">
        <div>
          <h1>The right flooring starts with the right advice.</h1>
          <p className="mt-2 muted">Understand your options, see real samples, and get a quote built around your home.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/quote?interest=flooring" className="btn-primary">
              Get a Quote
            </Link>
            <Link href="/visit" className="btn">
              Visit Us
            </Link>
          </div>
        </div>
        <Img src={null} alt="An installed timber-look floor" priority />
      </section>

      {/* 2. Types we actually stock */}
      <section className="section" aria-labelledby="types">
        <h2 id="types">Flooring types</h2>
        <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
          {types.map((t) => (
            <Link key={t.id} href={`/flooring/${t.slug}`} className="card block no-underline">
              <Img src={t.heroImageUrl} alt={t.name} />
              <div className="p-3">
                <h3>{t.name} →</h3>
                {t.tagline && <p className="mt-1 text-sm muted">{t.tagline}</p>}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Which flooring is right for me? */}
      {comparable.length > 1 && (
        <section className="section" aria-labelledby="compare">
          <h2 id="compare">Which flooring is right for me?</h2>
          <p className="mt-1 text-sm muted">A general guide. Every product is different, so always check its specifications.</p>
          <div className="mt-4 overflow-x-auto">
            <table className="table min-w-[640px]">
              <thead>
                <tr>
                  <th />
                  {comparable.map((t) => (
                    <th key={t.id} scope="col">
                      <Link href={`/flooring/${t.slug}`}>{t.name}</Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ["Look", "compareLook"],
                    ["Feel", "compareFeel"],
                    ["Water tolerance", "compareWater"],
                    ["Comfort", "compareComfort"],
                    ["Price band", "comparePrice"],
                    ["Best rooms", "compareRooms"],
                  ] as const
                ).map(([label, key]) => (
                  <tr key={key}>
                    <th scope="row">{label}</th>
                    {comparable.map((t) => (
                      <td key={t.id}>{t[key] ?? "—"}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 4. By room */}
      <section className="section" aria-labelledby="rooms">
        <h2 id="rooms">Flooring by room</h2>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {FLOORING_ROOMS.map((r) => (
            <li key={r.value}>
              <Link href={`/guides/choosing-flooring-room-by-room`} className="panel block no-underline">
                {r.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 5. Featured products */}
      {featured.length > 0 && (
        <section className="section" aria-labelledby="featured">
          <h2 id="featured" className="mb-4">
            Featured flooring
          </h2>
          <CardGrid cols={3}>
            {featured.map((p) => (
              <SurfaceCard key={p.id} product={p} />
            ))}
          </CardGrid>
        </section>
      )}

      {/* 6. Process */}
      <ProcessSteps title="How our flooring process works" steps={FLOORING_PROCESS} />

      {guides.length > 0 && (
        <section className="section">
          <h2>Flooring guides</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5">
            {guides.map((g) => (
              <li key={g.slug}>
                <Link href={`/guides/${g.slug}`}>{g.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 7. FAQs */}
      <FaqList faqs={faqs} heading="Flooring questions" />

      {/* 9. Quote and visit */}
      <NextStep title="Bring your plans in, or send them to us" text="Upload plans and photos with your quote request — or bring them to the showroom.">
        <Link href="/quote?interest=flooring" className="btn-primary">
          Get a Quote
        </Link>
        <Link href="/visit#what-to-bring" className="btn">
          What to bring
        </Link>
      </NextStep>
    </div>
  );
}
