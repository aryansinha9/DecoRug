import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RugMobileBar } from "@/components/site/client-bits";
import { rugStyleLine } from "@/components/site/cards";
import { Gallery } from "@/components/site/Gallery";
import { RugPurchasePanel } from "@/components/site/RugPurchasePanel";
import { Breadcrumbs, FaqList, Img, JsonLd, Markdown, StockBadge } from "@/components/site/ui";
import { VisitPrompt } from "@/components/site/VisitPrompt";
import { getPublishedRugs, getRugPage, similarRugs } from "@/lib/catalogue/rugs";
import {
  COLOURS,
  LIFESTYLE,
  PILE_HEIGHTS,
  RUG_MATERIALS,
  RUG_ROOMS,
  RUG_SHAPES,
  labelFor,
  labelsFor,
} from "@/lib/constants";
import { env } from "@/lib/env";
import { formatPrice, telHref } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { getCurrentUser } from "@/lib/auth/session";

export async function generateMetadata({ params }: PageProps<"/rugs/[slug]">): Promise<Metadata> {
  const data = await getRugPage((await params).slug);
  if (!data) return {};
  const { rug } = data;
  return {
    title: data.seoTitle || `${rug.name} rug — ${rugStyleLine(rug)}`,
    description:
      data.seoDescription ||
      `${rug.name}: ${rugStyleLine(rug)} rug in ${rug.variants.map((v) => v.label).join(", ")}. See it in person at Decorug Castle Hill.`,
    alternates: { canonical: `/rugs/${rug.slug}` },
    openGraph: { images: rug.images[0] && !rug.images[0].url.endsWith(".svg") ? [rug.images[0].url] : undefined },
  };
}

function AdviceBlock({ title, body, fallback }: { title: string; body?: string; fallback: React.ReactNode }) {
  return (
    <section className="border-t border-border py-5">
      <h2 className="text-lg">{title}</h2>
      <div className="mt-2 text-sm">{body ? <Markdown>{body}</Markdown> : fallback}</div>
    </section>
  );
}

export default async function RugPage({ params, searchParams }: PageProps<"/rugs/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const preview = sp.preview === "1" && !!(await getCurrentUser());
  const [data, settings, all] = await Promise.all([getRugPage(slug, preview), getSettings(), getPublishedRugs()]);
  if (!data) notFound();
  const { rug, advice } = data;
  const similar = similarRugs(rug, all);
  const askUs = (topic: string) => (
    <p className="muted">
      We haven&apos;t recorded {topic} for this rug yet. <Link href={`/rugs/${rug.slug}/enquire`}>Ask us</Link> and we&apos;ll check.
    </p>
  );
  // With "from" pricing, exact per-size prices never leave the server.
  const variants = settings.priceDisplay === "FROM" ? rug.variants.map((v) => ({ ...v, priceCents: null })) : rug.variants;
  const sizeParam = typeof sp.size === "string" ? sp.size : undefined;

  const availability = { IN_STOCK: "InStock", LIMITED: "LimitedAvailability", ENQUIRE: "PreOrder", OUT_OF_STOCK: "OutOfStock" } as const;

  return (
    <div className="container-page pb-20 md:pb-0">
      <Breadcrumbs
        items={[{ label: "Rugs", href: "/rugs" }, { label: labelFor(COLOURS, rug.colours[0]) || "All", href: rug.colours[0] ? `/rugs?colour=${rug.colours[0]}` : "/rugs" }, { label: rug.name }]}
        siteUrl={env.siteUrl}
      />

      {data.status !== "PUBLISHED" && (
        <p className="mb-4 rounded border border-warning p-3 text-sm text-warning">Staff preview — this rug is {data.status.toLowerCase()} and not visible to customers.</p>
      )}
      {/* First screen */}
      <div className="grid gap-8 md:grid-cols-2">
        <Gallery images={rug.images} name={rug.name} />
        <div className="space-y-4">
          <div>
            <h1>{rug.name}</h1>
            <p className="mt-1 muted">{rugStyleLine(rug)}</p>
          </div>
          <RugPurchasePanel
            productId={rug.id}
            slug={rug.slug}
            variants={variants}
            priceDisplay={settings.priceDisplay}
            minPriceCents={rug.minPriceCents}
            initialVariantId={sizeParam}
          />
          <div className="panel">
            <VisitPrompt />
          </div>
          {rug.description && <Markdown className="prose-content text-sm">{rug.description}</Markdown>}
        </div>
      </div>

      {/* The page consults the customer */}
      <div className="mt-10 max-w-3xl">
        <AdviceBlock
          title="Where it works"
          body={advice.WHERE_IT_WORKS}
          fallback={rug.rooms.length ? <p>Suited to: {labelsFor(RUG_ROOMS, rug.rooms).join(", ").toLowerCase()}.</p> : askUs("room suitability")}
        />
        <AdviceBlock
          title="Choosing a size"
          body={advice.CHOOSING_SIZE}
          fallback={
            <p>
              Available in {rug.variants.map((v) => v.label).join(", ")}. Not sure which? Read our <Link href="/guides/rug-sizing-guide">sizing guide</Link> or try the{" "}
              <Link href="/rugs/finder">Rug Finder</Link>.
            </p>
          }
        />
        <AdviceBlock title="Colour pairing" body={advice.COLOUR_PAIRING} fallback={<p className="muted">Colours can look different on screen. Bring a photo of your room or a paint swatch to the showroom and we&apos;ll help.</p>} />
        <AdviceBlock
          title="Living with it"
          body={advice.LIVING_WITH_IT}
          fallback={rug.lifestyle.length ? <p>{labelsFor(LIFESTYLE, rug.lifestyle).join(" · ")}</p> : askUs("how this rug handles pets, kids or heavy traffic")}
        />
        <AdviceBlock title="Care" body={advice.CARE} fallback={rug.care ? <Markdown>{rug.care}</Markdown> : askUs("care instructions")} />

        <section className="border-t border-border py-5">
          <h2 className="text-lg">The details</h2>
          <table className="table mt-2">
            <tbody>
              {[
                ["Material", labelFor(RUG_MATERIALS, rug.material)],
                ["Construction", rug.construction],
                ["Pile", labelFor(PILE_HEIGHTS, rug.pileHeight)],
                ["Shape", labelFor(RUG_SHAPES, rug.shape)],
                ["Origin", data.origin],
                ["Colours", labelsFor(COLOURS, rug.colours).join(", ")],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <tr key={k}>
                    <th scope="row" className="w-40">
                      {k}
                    </th>
                    <td>{v}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          <table className="table mt-4">
            <thead>
              <tr>
                <th>Size</th>
                <th>Code</th>
                {settings.priceDisplay === "ALL" && <th>Price</th>}
                <th>Availability</th>
              </tr>
            </thead>
            <tbody>
              {rug.variants.map((v) => (
                <tr key={v.id}>
                  <td>{v.label}</td>
                  <td>{v.sku}</td>
                  {settings.priceDisplay === "ALL" && <td>{formatPrice(v.priceCents) ?? "On enquiry"}</td>}
                  <td>
                    <StockBadge status={v.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        {data.documents.length > 0 && (
          <section className="border-t border-border py-5">
            <h2 className="text-lg">Documents</h2>
            <ul className="mt-2 list-disc pl-5 text-sm">
              {data.documents.map((d) => (
                <li key={d.id}>
                  <a href={d.url} target="_blank" rel="noopener">
                    {d.title}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <FaqList faqs={data.faqs} heading="Questions about this rug" />

      {similar.length > 0 && (
        <section className="section" aria-labelledby="similar">
          <h2 id="similar">Similar rugs</h2>
          <ul className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
            {similar.map(({ rug: r, difference }) => (
              <li key={r.id}>
                <Link href={`/rugs/${r.slug}`} className="block no-underline">
                  <Img src={r.images[0]?.url} alt={r.images[0]?.alt ?? r.name} />
                  <p className="mt-2 font-medium">{r.name}</p>
                  <p className="text-xs muted">{difference}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="panel my-8 flex flex-wrap items-center justify-between gap-3">
        <p>Want to see it before you decide?</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/visit" className="btn">
            Visit Us
          </Link>
          <Link href={`/rugs/${rug.slug}/enquire`} className="btn-primary">
            Enquire
          </Link>
        </div>
      </section>

      <RugMobileBar phoneHref={telHref(settings.phone)} enquireHref={`/rugs/${rug.slug}/enquire`} productId={rug.id} />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: rug.name,
          description: rug.description ?? undefined,
          brand: rug.brand ? { "@type": "Brand", name: rug.brand } : undefined,
          image: rug.images.filter((i) => !i.url.endsWith(".svg")).map((i) => (i.url.startsWith("http") ? i.url : `${env.siteUrl}${i.url}`)),
          sku: rug.variants[0]?.sku,
          material: rug.material ?? undefined,
          // Offers only when prices are public — never invent a price.
          offers:
            settings.priceDisplay === "ALL"
              ? rug.variants
                  .filter((v) => v.priceCents != null)
                  .map((v) => ({
                    "@type": "Offer",
                    sku: v.sku,
                    name: v.label,
                    price: (v.priceCents! / 100).toFixed(2),
                    priceCurrency: "AUD",
                    availability: `https://schema.org/${availability[v.status]}`,
                    url: `${env.siteUrl}/rugs/${rug.slug}?size=${v.id}`,
                  }))
              : undefined,
        }}
      />
    </div>
  );
}
