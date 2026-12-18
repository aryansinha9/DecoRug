import type { Metadata } from "next";
import Link from "next/link";
import { CardGrid, RugCard } from "@/components/site/cards";
import { FinderResultActions } from "@/components/site/FinderResultActions";
import { Breadcrumbs } from "@/components/site/ui";
import { getPublishedRugs } from "@/lib/catalogue/rugs";
import { env } from "@/lib/env";
import { decodeAnswers, describeAnswers, findRugs } from "@/lib/finder";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Your rug matches", robots: { index: false } };

export default async function FinderResultsPage({ searchParams }: PageProps<"/rugs/finder/results">) {
  const answers = decodeAnswers(await searchParams);
  const [rugs, settings] = await Promise.all([getPublishedRugs(), getSettings()]);
  const result = findRugs(rugs, answers);
  const summary = describeAnswers(answers);

  return (
    <div className="container-page pb-12">
      <Breadcrumbs items={[{ label: "Rugs", href: "/rugs" }, { label: "Rug Finder", href: "/rugs/finder" }, { label: "Your matches" }]} siteUrl={env.siteUrl} />
      <h1>Your matches</h1>
      {summary.length > 0 && <p className="mt-1 text-sm muted">{summary.join(" · ")}</p>}

      {!result.exact && result.matches.length > 0 && (
        <p className="panel mt-4 text-sm">
          {result.exactCount > 0
            ? `${result.exactCount === 1 ? "The first rug matches" : `The first ${result.exactCount} rugs match`} everything you picked. The rest are close alternatives`
            : "Nothing matched every answer, so these are the closest"}
          {result.relaxed.length ? ` (not matching your ${result.relaxed.join(" or ")})` : ""}.{" "}
          <Link href="/contact">Ask our team</Link> — we may have something that isn&apos;t online yet.
        </p>
      )}

      {result.matches.length === 0 ? (
        <div className="panel mt-6">
          <p>We couldn&apos;t find a match online. Our team can help — we may have something in store.</p>
          <div className="mt-3 flex gap-2">
            <Link href="/contact" className="btn-primary">
              Ask our team
            </Link>
            <Link href="/rugs" className="btn">
              Browse all rugs
            </Link>
          </div>
        </div>
      ) : (
        <>
          <FinderResultActions items={result.matches.map((m) => ({ productId: m.rug.id, variantId: m.matchingSizes.length === 1 ? m.matchingSizes[0] : null }))} />
          <div className="mt-6">
            <CardGrid cols={3}>
              {result.matches.map((m) => (
                <RugCard key={m.rug.id} rug={m.rug} priceDisplay={settings.priceDisplay} highlight={m.matched.length ? `Matches: ${m.matched.join(", ")}` : undefined} />
              ))}
            </CardGrid>
          </div>
        </>
      )}

      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/rugs/finder" className="btn">
          Start again
        </Link>
        <Link href="/visit" className="btn">
          Visit the showroom
        </Link>
      </div>
    </div>
  );
}
