import type { Metadata } from "next";
import Link from "next/link";
import { ProcessSteps, SurfaceRange } from "@/components/site/surfaces";
import { Breadcrumbs, FaqList, Img, NextStep } from "@/components/site/ui";
import { getPublishedSurfaces, getTypes } from "@/lib/catalogue/surfaces";
import { CARPET_LIFESTYLE, CARPET_ROOMS, COLOURS, labelFor } from "@/lib/constants";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "Carpet in Castle Hill — comfort, warmth and style underfoot",
  description: "Carpet advice by room and lifestyle, from kids and pets to luxury softness. Feel the samples at our Castle Hill showroom.",
  alternates: { canonical: "/carpet" },
};

export default async function CarpetPage({ searchParams }: PageProps<"/carpet">) {
  const sp = await searchParams;
  const [types, products, faqs, guides] = await Promise.all([
    getTypes("CARPET"),
    getPublishedSurfaces("CARPET"),
    db.faq.findMany({ where: { published: true, topic: "CARPET", typeId: null }, orderBy: { sortOrder: "asc" }, take: 8 }),
    db.guide.findMany({ where: { published: true, section: "CARPET" }, orderBy: { sortOrder: "asc" }, select: { slug: true, title: true, summary: true } }),
  ]);
  // Only offer lifestyle cards that at least one product's data supports.
  const lifestyles = CARPET_LIFESTYLE.filter((l) => products.some((p) => p.lifestyle.includes(l.value)));
  const roomsWithStock = CARPET_ROOMS.filter((r) => products.some((p) => p.rooms.includes(r.value)));
  const coloursPresent = COLOURS.filter((c) => products.some((p) => p.colours.includes(c.value)));
  const howTo = guides.find((g) => g.slug === "choosing-carpet-by-room") ?? guides[0];

  return (
    <div className="container-page">
      <Breadcrumbs items={[{ label: "Carpet" }]} siteUrl={env.siteUrl} />
      {/* 1. Hero */}
      <section className="grid gap-6 md:grid-cols-2 md:items-center">
        <div>
          <h1>Comfort, warmth and style underfoot.</h1>
          <p className="mt-2 muted">Find a carpet that feels right and lasts — then come in and feel the difference.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/quote?interest=carpet" className="btn-primary">
              Get a Quote
            </Link>
            <Link href="/visit" className="btn">
              Visit Us
            </Link>
          </div>
        </div>
        <Img src={null} alt="Close-up of soft carpet texture" priority />
      </section>

      {/* 2. By room */}
      <section className="section" aria-labelledby="by-room">
        <h2 id="by-room">Carpet by room</h2>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {roomsWithStock.map((r) => (
            <li key={r.value}>
              <Link href={`/carpet?room=${r.value}#range`} className="panel block no-underline">
                {r.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 3. By lifestyle — linked only to products whose data supports it */}
      {lifestyles.length > 0 && (
        <section className="section" aria-labelledby="by-lifestyle">
          <h2 id="by-lifestyle">Carpet by lifestyle</h2>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {lifestyles.map((l) => (
              <li key={l.value}>
                <Link href={`/carpet?lifestyle=${l.value}#range`} className="panel block no-underline">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 4. Types */}
      <section className="section" aria-labelledby="types">
        <h2 id="types">Carpet types</h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-3">
          {types.map((t) => (
            <li key={t.id} className="card p-4">
              <h3>
                <Link href={`/carpet/${t.slug}`}>{t.name}</Link>
              </h3>
              {t.feelsLike && <p className="mt-1 text-sm">Feels: {t.feelsLike}</p>}
              {t.whereItSuits && <p className="text-sm muted">Suits: {t.whereItSuits}</p>}
            </li>
          ))}
        </ul>
      </section>

      {/* 5. Browse the range */}
      <section className="section" id="range" aria-labelledby="range-h">
        <h2 id="range-h" className="mb-3">
          Browse the range
        </h2>
        <SurfaceRange category="CARPET" items={products} sp={sp} basePath="/carpet" extended />
      </section>

      {/* 6. How to choose */}
      {howTo && (
        <section className="section">
          <h2>How to choose carpet</h2>
          <p className="mt-1 muted">Feel vs durability, colour and light, and why underlay matters.</p>
          <ul className="mt-3 list-disc space-y-1 pl-5">
            {guides.map((g) => (
              <li key={g.slug}>
                <Link href={`/guides/${g.slug}`}>{g.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 7. Colours and textures */}
      {coloursPresent.length > 0 && (
        <section className="section" aria-labelledby="colours">
          <h2 id="colours">Colours and textures</h2>
          <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
            {coloursPresent.map((c) => (
              <li key={c.value}>
                <Link href={`/carpet?colour=${c.value}#range`} className="block no-underline">
                  <Img src={null} alt={`${c.label} carpet swatches`} ratio="aspect-square" />
                  <span className="mt-1 block text-sm">{labelFor(COLOURS, c.value)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 8. Installation */}
      <ProcessSteps title="How carpet installation works" steps={["Measure", "Quote", "Choose", "Install", "Care"]} />

      {/* 9. FAQs */}
      <FaqList faqs={faqs} heading="Carpet questions" />

      {/* 10. Quote and visit */}
      <NextStep title="Come in and feel the samples" text="Softness and texture are best judged underfoot.">
        <Link href="/quote?interest=carpet" className="btn-primary">
          Get a Quote
        </Link>
        <Link href="/visit" className="btn">
          Plan your visit
        </Link>
      </NextStep>
    </div>
  );
}
