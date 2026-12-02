import type { Metadata } from "next";
import Link from "next/link";
import { SaveButton } from "@/components/site/client-bits";
import { CompareSync } from "@/components/site/CompareSync";
import { Breadcrumbs, Img, Markdown, PriceSummary, StockBadge } from "@/components/site/ui";
import { getRugsByIds, getRugPage } from "@/lib/catalogue/rugs";
import type { RugSummary } from "@/lib/catalogue/types";
import { COLOURS, LIFESTYLE, PILE_HEIGHTS, RUG_MATERIALS, RUG_STYLES, labelFor, labelsFor } from "@/lib/constants";
import { env } from "@/lib/env";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Compare rugs", robots: { index: false } };

export default async function ComparePage({ searchParams }: PageProps<"/rugs/compare">) {
  const sp = await searchParams;
  const ids = (typeof sp.ids === "string" ? sp.ids : "").split(",").filter(Boolean).slice(0, 3);
  const [rugs, settings] = await Promise.all([getRugsByIds(ids), getSettings()]);
  const pages = await Promise.all(rugs.map((r) => getRugPage(r.slug)));
  const living = (i: number) => pages[i]?.advice.LIVING_WITH_IT;

  const rows: [string, (r: RugSummary, i: number) => React.ReactNode][] = [
    ["Style", (r) => labelsFor(RUG_STYLES, r.styles).join(", ")],
    ["Colour", (r) => labelsFor(COLOURS, r.colours).join(", ")],
    ["Material", (r) => labelFor(RUG_MATERIALS, r.material)],
    ["Construction", (r) => r.construction],
    ["Pile", (r) => labelFor(PILE_HEIGHTS, r.pileHeight)],
    ["Sizes", (r) => r.variants.map((v) => v.label).join(", ")],
    ["Care", (r) => (r.care ? <Markdown className="text-sm">{r.care}</Markdown> : "Ask us")],
    ["Price", (r) => <PriceSummary minPriceCents={r.minPriceCents} display={settings.priceDisplay} hasMultiple={r.variants.length > 1} />],
    ["Availability", (r) => <StockBadge status={r.status} />],
    [
      "Living with it",
      (r, i) => (living(i) ? <Markdown className="text-sm">{living(i)!}</Markdown> : r.lifestyle.length ? labelsFor(LIFESTYLE, r.lifestyle).join(", ") : "Ask us"),
    ],
  ];

  return (
    <div className="container-page pb-10">
      <Breadcrumbs items={[{ label: "Rugs", href: "/rugs" }, { label: "Compare" }]} siteUrl={env.siteUrl} />
      <h1>Compare rugs</h1>
      <CompareSync ids={rugs.map((r) => r.id)} />
      {rugs.length < 2 ? (
        <div className="panel mt-6">
          <p>Tick “Compare” on up to three rugs to see them side by side.</p>
          <Link href="/rugs" className="btn-primary mt-3">
            Browse rugs
          </Link>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="table min-w-[600px] table-fixed">
            <thead>
              <tr>
                <th className="w-32" />
                {rugs.map((r) => (
                  <th key={r.id} scope="col" className="align-top">
                    <Link href={`/rugs/${r.slug}`} className="block font-medium text-foreground no-underline">
                      <Img src={r.images[0]?.url} alt={r.name} sizes="33vw" />
                      <span className="mt-2 block">{r.name}</span>
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, render]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  {rugs.map((r, i) => (
                    <td key={r.id}>{render(r, i) || "—"}</td>
                  ))}
                </tr>
              ))}
              <tr>
                <th scope="row" />
                {rugs.map((r) => (
                  <td key={r.id} className="space-y-2">
                    <SaveButton productId={r.id} category="RUG" className="btn btn-sm w-full" />
                    <Link href={`/rugs/${r.slug}/enquire`} className="btn-primary btn-sm w-full">
                      Enquire
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-6 text-sm muted">
        Colour and texture look different on screen. <Link href="/visit">See them side by side in the showroom.</Link>
      </p>
    </div>
  );
}
