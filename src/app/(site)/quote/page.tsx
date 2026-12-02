import type { Metadata } from "next";
import Link from "next/link";
import { QuoteWizard } from "@/components/site/QuoteWizard";
import { Breadcrumbs } from "@/components/site/ui";
import { env } from "@/lib/env";
import { telHref } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { issueFormToken } from "@/lib/spam";
import { submitQuote } from "../actions";

export const metadata: Metadata = {
  title: "Get a quote for flooring or carpet",
  description: "Tell us about your flooring or carpet project. Upload plans and photos, give rough measurements, and we'll be in touch.",
  alternates: { canonical: "/quote" },
};

export default async function QuotePage({ searchParams }: PageProps<"/quote">) {
  const sp = await searchParams;
  const s = await getSettings();
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const interest = ["flooring", "carpet", "both"].includes(one("interest") ?? "") ? one("interest") : undefined;
  const productIds = (one("products") ?? "")
    .split(",")
    .filter((x) => /^[a-z0-9]{10,40}$/i.test(x))
    .slice(0, 10);

  return (
    <div className="container-page pb-12">
      <Breadcrumbs items={[{ label: "Get a Quote" }]} siteUrl={env.siteUrl} />
      <header className="mx-auto max-w-2xl pb-6">
        <h1>Get a quote</h1>
        <p className="mt-1 muted">
          About 3 minutes. Say “not sure” to anything. Looking for a rug? <Link href="/rugs">Enquire from any rug page</Link>.
        </p>
      </header>
      <QuoteWizard
        action={submitQuote}
        token={issueFormToken()}
        phone={s.phone}
        phoneHref={telHref(s.phone)}
        initial={{ interest, productType: one("productType")?.slice(0, 80), productIds }}
      />
    </div>
  );
}
