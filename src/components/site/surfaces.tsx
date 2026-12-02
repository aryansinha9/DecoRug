import Link from "next/link";
import { notFound } from "next/navigation";
import { SaveButton } from "@/components/site/client-bits";
import { CardGrid, SurfaceCard } from "@/components/site/cards";
import { Gallery } from "@/components/site/Gallery";
import { AutoSubmitForm } from "@/components/site/AutoSubmitForm";
import { Breadcrumbs, FaqList, Img, JsonLd, Markdown, NextStep } from "@/components/site/ui";
import { VisitPrompt } from "@/components/site/VisitPrompt";
import {
  filterSurfaces,
  getSurfaceProduct,
  getTypePage,
  parseSurfaceFilters,
  presentValues,
  SECTION_PATH,
  type SurfaceCategory,
  type SurfaceSummary,
} from "@/lib/catalogue/surfaces";
import { specFieldsFor } from "@/lib/catalogue/specs";
import { CARPET_LIFESTYLE, CARPET_ROOMS, COLOURS, FLOORING_ROOMS, PRICE_BANDS, PRICE_BAND_DESCRIPTIONS, labelFor, labelsFor } from "@/lib/constants";
import { env } from "@/lib/env";
import { formatPrice } from "@/lib/format";

export const SECTION_LABEL: Record<SurfaceCategory, string> = { FLOORING: "Flooring", CARPET: "Carpet" };

// ── Range grid with simple filters ─────────────────────────────────────────

export function SurfaceRange({
  category,
  items,
  sp,
  basePath,
  extended = false,
}: {
  category: SurfaceCategory;
  items: SurfaceSummary[];
  sp: Record<string, string | string[] | undefined>;
  basePath: string;
  extended?: boolean;
}) {
  const f = parseSurfaceFilters(sp);
  const results = filterSurfaces(items, f);
  const colours = presentValues(items, (p) => p.colours);
  const bands = presentValues(items, (p) => [p.priceBand]);
  const rooms = presentValues(items, (p) => p.rooms);
  const fibres = presentValues(items, (p) => [p.material?.toLowerCase() ?? null]);
  const piles = presentValues(items, (p) => [p.construction?.toLowerCase() ?? null]);
  const lifestyles = presentValues(items, (p) => p.lifestyle);
  const roomOptions = category === "CARPET" ? CARPET_ROOMS : FLOORING_ROOMS;

  const group = (name: string, label: string, values: string[], labelOf: (v: string) => string, selected: string[]) =>
    values.length > 1 || selected.length ? (
      <fieldset key={name}>
        <legend className="mb-1 text-sm font-medium">{label}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {values.map((v) => (
            <label key={v} className="flex min-h-8 items-center gap-2 text-sm">
              <input type="checkbox" name={name} value={v} defaultChecked={selected.includes(v)} />
              {labelOf(v)}
            </label>
          ))}
        </div>
      </fieldset>
    ) : null;

  const cap = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);

  return (
    <div>
      <AutoSubmitForm action={basePath} className="flex flex-wrap gap-6 border-y border-border py-3">
        {group("colour", "Colour", colours, (v) => labelFor(COLOURS, v), f.colour)}
        {group("band", "Price band", bands, (v) => `${labelFor(PRICE_BANDS, v)} ${PRICE_BAND_DESCRIPTIONS[v] ?? ""}`, f.band)}
        {extended && group("room", "Room", rooms, (v) => labelFor(roomOptions, v), f.room)}
        {extended && category === "CARPET" && group("fibre", "Fibre", fibres, cap, f.fibre)}
        {extended && category === "CARPET" && group("pile", "Feel / pile", piles, cap, f.pile)}
        {extended && category === "CARPET" && group("lifestyle", "Lifestyle", lifestyles, (v) => labelFor(CARPET_LIFESTYLE, v), f.lifestyle)}
        <noscript>
          <button className="btn btn-sm">Apply</button>
        </noscript>
      </AutoSubmitForm>
      <p className="py-3 text-sm">
        {results.length} {results.length === 1 ? "product" : "products"}
      </p>
      {results.length ? (
        <CardGrid>
          {results.map((p) => (
            <SurfaceCard key={p.id} product={p} />
          ))}
        </CardGrid>
      ) : (
        <div className="panel">
          <p>Nothing matches those filters.</p>
          <Link href={basePath} className="btn mt-3">
            Clear filters
          </Link>
        </div>
      )}
    </div>
  );
}

// ── Type page: the nine-part template (§8.2) ───────────────────────────────

export async function TypePage({ category, slug, sp }: { category: SurfaceCategory; slug: string; sp: Record<string, string | string[] | undefined> }) {
  const data = await getTypePage(category, slug);
  if (!data) notFound();
  const { type, products } = data;
  const base = SECTION_PATH[category];
  const quoteHref = `/quote?interest=${category.toLowerCase()}&productType=${encodeURIComponent(type.name)}`;

  return (
    <div className="container-page">
      <Breadcrumbs items={[{ label: SECTION_LABEL[category], href: base }, { label: type.name }]} siteUrl={env.siteUrl} />
      {/* 1. Hero */}
      <section className="grid gap-6 md:grid-cols-2 md:items-center">
        <div>
          <h1>{type.name}</h1>
          {type.tagline && <p className="mt-2 text-lg">{type.tagline}</p>}
          {type.feelsLike && <p className="mt-1 muted">Feels: {type.feelsLike}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={quoteHref} className="btn-primary">
              Get a quote
            </Link>
            <Link href="/visit" className="btn">
              See samples in store
            </Link>
          </div>
        </div>
        <Img src={type.heroImageUrl} alt={`${type.name} ${category === "CARPET" ? "carpet" : "flooring"} in a room`} priority />
      </section>

      <div className="mt-8 grid max-w-3xl gap-2">
        {[
          ["What is it?", type.whatIsIt],
          ["Benefits", type.benefits],
          ["What to consider", type.considerations],
          ["Where it suits", type.whereItSuits],
        ]
          .filter(([, body]) => body)
          .map(([title, body]) => (
            <section key={title} className="border-t border-border py-4">
              <h2 className="text-lg">{title}</h2>
              <Markdown className="prose-content mt-2 text-sm">{body}</Markdown>
            </section>
          ))}
        {type.whereItSuits && <p className="text-xs muted">Suitability always depends on each product&apos;s specifications.</p>}
      </div>

      {/* 6. Our range */}
      <section className="section" aria-labelledby="range">
        <h2 id="range" className="mb-3">
          Our {type.name.toLowerCase()} range
        </h2>
        <SurfaceRange category={category} items={products} sp={sp} basePath={`${base}/${type.slug}`} />
      </section>

      {/* 7. FAQs */}
      <FaqList faqs={type.faqs} heading={`${type.name}: common questions`} />

      {/* 8–9. Quote and samples */}
      <NextStep title={`Thinking about ${type.name.toLowerCase()}?`} text="Send us your plans for a quote, or come in and see the samples.">
        <Link href={quoteHref} className="btn-primary">
          Get a quote
        </Link>
        <Link href="/visit" className="btn">
          See samples in store
        </Link>
      </NextStep>
    </div>
  );
}

// ── Product page: customer-friendly top, technical bottom (§8.3 / §9.3) ────

export async function SurfaceProductPage({ category, typeSlug, slug, preview = false }: { category: SurfaceCategory; typeSlug: string; slug: string; preview?: boolean }) {
  const p = await getSurfaceProduct(category, slug, preview);
  if (!p || (p.type?.slug ?? "range") !== typeSlug) notFound();
  const base = SECTION_PATH[category];
  const specFields = specFieldsFor(category).filter((f) => p.specs[f.key]);
  const roomOptions = category === "CARPET" ? CARPET_ROOMS : FLOORING_ROOMS;
  const quoteHref = `/quote?interest=${category.toLowerCase()}&productType=${encodeURIComponent(p.type?.name ?? "")}&products=${p.id}`;
  const isCarpet = category === "CARPET";

  return (
    <div className="container-page pb-10">
      <Breadcrumbs
        items={[
          { label: SECTION_LABEL[category], href: base },
          ...(p.type ? [{ label: p.type.name, href: `${base}/${p.type.slug}` }] : []),
          { label: p.name },
        ]}
        siteUrl={env.siteUrl}
      />
      {p.status !== "PUBLISHED" && (
        <p className="mb-4 rounded border border-warning p-3 text-sm text-warning">Staff preview — this product is {p.status.toLowerCase()} and not visible to customers.</p>
      )}
      <div className="grid gap-8 md:grid-cols-2">
        <Gallery images={p.images.map((i) => ({ url: i.url, alt: i.alt || p.name }))} name={p.name} />
        <div className="space-y-4">
          <div>
            <h1>{p.name}</h1>
            <p className="mt-1 muted">{[p.brand, p.colourName, p.type?.name].filter(Boolean).join(" · ")}</p>
          </div>
          {p.feelsLike && (
            <p>
              <strong>Feels like:</strong> {p.feelsLike}
            </p>
          )}
          {(p.bestFor || p.rooms.length > 0) && (
            <p>
              <strong>Best for:</strong> {p.bestFor || labelsFor(roomOptions, p.rooms).join(", ")}
            </p>
          )}
          {p.lifestyle.length > 0 && <p className="text-sm">{labelsFor(CARPET_LIFESTYLE, p.lifestyle).join(" · ")}</p>}
          <p className="text-sm muted">
            {p.priceFromCents
              ? `${formatPrice(p.priceFromCents, { from: true })}${p.priceUnit ? ` per ${p.priceUnit}` : ""} · final price depends on your measure`
              : p.priceBand
                ? `Price band: ${labelFor(PRICE_BANDS, p.priceBand)} (${PRICE_BAND_DESCRIPTIONS[p.priceBand]}) · quoted after a measure`
                : "Quoted after a measure"}
          </p>
          {p.sampleInStore && <p className="text-sm">✓ {isCarpet ? "Feel it in our showroom" : "Sample available in showroom"}</p>}
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Link href={quoteHref} className="btn-primary">
              Get a Quote
            </Link>
            <SaveButton productId={p.id} category={category} />
            <Link href="/visit" className="btn">
              Visit
            </Link>
          </div>
          <div className="panel">
            <VisitPrompt lead={isCarpet ? "Feel the difference underfoot at Castle Hill" : "See the boards at Castle Hill"} />
          </div>
          {p.description && <Markdown className="prose-content text-sm">{p.description}</Markdown>}
        </div>
      </div>

      {p.advice.length > 0 && (
        <div className="mt-8 max-w-3xl">
          {p.advice.map((a) => (
            <section key={a.id} className="border-t border-border py-4">
              <Markdown className="prose-content text-sm">{a.body}</Markdown>
            </section>
          ))}
        </div>
      )}

      {/* Technical half, for detail-checkers */}
      <section className="section max-w-3xl" aria-labelledby="specs">
        <h2 id="specs">Specifications</h2>
        {specFields.length ? (
          <table className="table mt-3">
            <tbody>
              {specFields.map((f) => (
                <tr key={f.key}>
                  <th scope="row" className="w-48">
                    {f.label}
                  </th>
                  <td className="whitespace-pre-line">{p.specs[f.key]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mt-2 text-sm muted">Full specifications are available in store. Ask us for the product data sheet.</p>
        )}
        {p.documents.length > 0 && (
          <ul className="mt-4 list-disc pl-5 text-sm">
            {p.documents.map((d) => (
              <li key={d.id}>
                <a href={d.url} target="_blank" rel="noopener">
                  {d.title}
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <FaqList faqs={p.faqs} heading="Product questions" />

      <NextStep title="Ready to talk about your project?" text="Send us your plans and rough measurements, or come in and see the samples.">
        <Link href={quoteHref} className="btn-primary">
          Get a Quote
        </Link>
        <Link href="/visit" className="btn">
          Visit Us
        </Link>
      </NextStep>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: p.name,
          brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
          color: p.colourName ?? undefined,
          category: `${SECTION_LABEL[category]}${p.type ? ` > ${p.type.name}` : ""}`,
          image: p.images.filter((i) => !i.url.endsWith(".svg")).map((i) => (i.url.startsWith("http") ? i.url : `${env.siteUrl}${i.url}`)),
        }}
      />
    </div>
  );
}

// ── Process steps (§8.1 section 6, §9.1 section 8) ─────────────────────────

export function ProcessSteps({ steps, title }: { steps: string[]; title: string }) {
  return (
    <section className="section" aria-labelledby="process">
      <h2 id="process">{title}</h2>
      <ol className="mt-4 grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {steps.map((s, i) => (
          <li key={s} className="panel">
            <p className="text-xs muted">Step {i + 1}</p>
            <p className="mt-1 font-medium">{s}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
